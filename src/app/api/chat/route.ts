import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { generateEmbedding } from "@/lib/document-processing";
import { generateChatCompletion } from "@/lib/llm";

interface MatchDocumentChunk {
  id: string;
  document_id: string;
  content: string;
}

export async function POST(request: Request) {
  try {
    const { message, sessionId } = await request.json();
    if (!message || typeof message !== "string") {
      return NextResponse.json(
        { error: "Valid message string is required" },
        { status: 400 }
      );
    }
    const msg = message.trim();

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("organization_id, approval_status")
      .eq("id", user.id)
      .single();

    if (profileError) throw profileError;
    if (!profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 400 });
    }
    if (profile.approval_status !== "approved") {
      return NextResponse.json(
        { error: "Account pending administrator approval", code: "APPROVAL_REQUIRED" },
        { status: 403 }
      );
    }

    const queryEmbedding = await generateEmbedding(msg, { taskType: "query" });
    const { data: chunksData, error: rpcError } = await supabase.rpc(
      "match_documents",
      {
        query_embedding: queryEmbedding,
        match_count: 4,
        org_id: profile.organization_id,
      }
    );

    if (rpcError) throw rpcError;
    const contextChunks = (chunksData || []) as MatchDocumentChunk[];

    const context = contextChunks
      .map((chunk) => `[Source: ${chunk.document_id}] ${chunk.content}`)
      .join("\n\n");

    const systemPrompt = `You are a helpful AI assistant. Answer the user's question based ONLY on the provided context.
If the context doesn't contain enough information to answer confidently, say you don't know.
Always cite your sources using [Source: document_id] format.

Context:
${context || "No matching documents found."}`;

    const answer = await generateChatCompletion({
      systemPrompt,
      userMessage: msg,
      temperature: 0.7,
      maxTokens: 1024,
    });

    let chatSessionId = sessionId;
    if (!chatSessionId) {
      const { data: session } = await supabase
        .from("chat_sessions")
        .insert({
          organization_id: profile.organization_id,
          visitor_id: crypto.randomUUID(),
          topic: msg.substring(0, 200),
          sentiment: "neutral",
        })
        .select()
        .single();
      chatSessionId = session?.id;
    }

    if (chatSessionId) {
      await supabase.from("chat_messages").insert([
        {
          chat_session_id: chatSessionId,
          organization_id: profile.organization_id,
          sender_type: "user",
          content: msg,
          tokens_used: Math.round(msg.split(/\s+/).length / 0.75),
          sources: [],
        },
        {
          chat_session_id: chatSessionId,
          organization_id: profile.organization_id,
          sender_type: "assistant",
          content: answer,
          tokens_used: Math.round(answer.split(/\s+/).length / 0.75),
          sources: contextChunks.map((chunk) => ({
            document_id: chunk.document_id,
            content: chunk.content.substring(0, 100) + "...",
          })),
        },
      ]);
    }

    return NextResponse.json({
      answer,
      sessionId: chatSessionId,
      sources: contextChunks.map((chunk) => ({
        documentId: chunk.document_id,
        snippet: chunk.content.substring(0, 150) + "...",
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "An unknown error occurred" },
      { status: 500 }
    );
  }
}
