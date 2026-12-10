import { NextResponse } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { generateEmbedding } from "@/lib/document-processing";
import {
  ChatTurn,
  generateChatCompletion,
  streamChatCompletion,
} from "@/lib/llm";
import {
  buildWidgetCorsHeaders,
  checkWidgetRateLimit,
  getClientIp,
  getCurrentBillingPeriodStart,
  getWidgetRuntimeContext,
  isWidgetOriginAllowed,
} from "@/lib/widget-utils";

interface MatchedChunk {
  id: string;
  document_id: string;
  chunk_index: number;
  content: string;
  token_count: number;
  similarity: number;
}

interface CitationSource {
  documentId: string;
  documentName: string;
  snippet: string;
}

function estimateTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 0.75));
}

function sanitizeHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns: ChatTurn[] = [];
  for (const item of raw.slice(-8)) {
    if (
      item &&
      typeof item === "object" &&
      ("role" in item && (item.role === "user" || item.role === "assistant")) &&
      "content" in item &&
      typeof item.content === "string" &&
      item.content.trim()
    ) {
      turns.push({
        role: item.role,
        content: item.content.trim().slice(0, 1500),
      });
    }
  }
  return turns;
}

async function resolveSessionId(
  admin: ReturnType<typeof createAdminClient>,
  organizationId: string,
  widgetId: string,
  visitorId: string,
  incomingSessionId: string | null,
  topicPreview: string
): Promise<string> {
  if (incomingSessionId) {
    const { data: existing } = await admin
      .from("chat_sessions")
      .select("id")
      .eq("id", incomingSessionId)
      .eq("organization_id", organizationId)
      .eq("widget_id", widgetId)
      .maybeSingle();

    if (existing?.id) {
      return existing.id;
    }
  }

  const { data: created, error } = await admin
    .from("chat_sessions")
    .insert({
      organization_id: organizationId,
      widget_id: widgetId,
      visitor_id: visitorId,
      topic: topicPreview.slice(0, 200),
      sentiment: "neutral",
    })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(error?.message || "Failed to create chat session");
  }

  return created.id;
}

async function persistConversationTurn(params: {
  admin: ReturnType<typeof createAdminClient>;
  sessionId: string;
  organizationId: string;
  userMessage: string;
  assistantAnswer: string;
  sources: CitationSource[];
}) {
  const { admin, sessionId, organizationId, userMessage, assistantAnswer, sources } =
    params;

  const userTokens = estimateTokens(userMessage);
  const assistantTokens = estimateTokens(assistantAnswer);

  await admin.from("chat_messages").insert([
    {
      chat_session_id: sessionId,
      organization_id: organizationId,
      sender_type: "user",
      content: userMessage,
      tokens_used: userTokens,
      sources: [],
    },
    {
      chat_session_id: sessionId,
      organization_id: organizationId,
      sender_type: "assistant",
      content: assistantAnswer,
      tokens_used: assistantTokens,
      sources: sources.map((s) => ({
        document_id: s.documentId,
        document_name: s.documentName,
        content: s.snippet,
      })),
    },
  ]);

  // Update monthly usage record
  const periodStart = getCurrentBillingPeriodStart();
  const { data: existingUsage } = await admin
    .from("usage_records")
    .select("id, messages_count, total_tokens")
    .eq("organization_id", organizationId)
    .eq("period_start", periodStart)
    .maybeSingle();

  if (existingUsage) {
    await admin
      .from("usage_records")
      .update({
        messages_count: existingUsage.messages_count + 1,
        total_tokens: existingUsage.total_tokens + userTokens + assistantTokens,
      })
      .eq("id", existingUsage.id);
  } else {
    await admin.from("usage_records").insert({
      organization_id: organizationId,
      period_start: periodStart,
      messages_count: 1,
      total_tokens: userTokens + assistantTokens,
    });
  }
}

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: buildWidgetCorsHeaders(request),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ widgetId: string }> }
) {
  const corsHeaders = buildWidgetCorsHeaders(request);

  try {
    const { widgetId } = await context.params;
    const runtime = await getWidgetRuntimeContext(widgetId);

    if (!runtime) {
      return NextResponse.json(
        { error: "Widget not found" },
        { status: 404, headers: corsHeaders }
      );
    }

    if (!runtime.widget.is_active) {
      return NextResponse.json(
        { error: "This chatbot widget is currently paused." },
        { status: 403, headers: corsHeaders }
      );
    }

    if (!isWidgetOriginAllowed(request, runtime.widget.allowed_domains)) {
      return NextResponse.json(
        { error: "This domain is not authorized to use this widget." },
        { status: 403, headers: corsHeaders }
      );
    }

    const clientIp = getClientIp(request);
    const rate = checkWidgetRateLimit(`widget:${widgetId}:${clientIp}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many messages. Please wait a moment and try again." },
        {
          status: 429,
          headers: {
            ...corsHeaders,
            "Retry-After": String(rate.retryAfterSeconds),
          },
        }
      );
    }

    const body = await request.json().catch(() => ({}));
    const rawMessage = body?.message;
    if (typeof rawMessage !== "string" || !rawMessage.trim()) {
      return NextResponse.json(
        { error: "A valid message string is required." },
        { status: 400, headers: corsHeaders }
      );
    }

    const userMessage = rawMessage.trim().slice(0, 2000);
    const visitorId =
      typeof body?.visitorId === "string" && body.visitorId.trim()
        ? body.visitorId.trim().slice(0, 128)
        : `anon_${crypto.randomUUID()}`;
    const incomingSessionId =
      typeof body?.sessionId === "string" && body.sessionId.trim()
        ? body.sessionId.trim()
        : null;
    const history = sanitizeHistory(body?.history);

    const admin = createAdminClient();

    // Enforce monthly message quota
    if (runtime.monthlyMessageLimit !== -1) {
      const periodStart = getCurrentBillingPeriodStart();
      const { data: usage } = await admin
        .from("usage_records")
        .select("messages_count")
        .eq("organization_id", runtime.widget.organization_id)
        .eq("period_start", periodStart)
        .maybeSingle();

      if ((usage?.messages_count ?? 0) >= runtime.monthlyMessageLimit) {
        return NextResponse.json(
          { error: "This assistant has reached its monthly message quota." },
          { status: 429, headers: corsHeaders }
        );
      }
    }

    // Strict per-widget document-scoped RAG retrieval
    let matchedChunks: MatchedChunk[] = [];
    const hasScopedEmptyDocs =
      runtime.documentIds !== null && runtime.documentIds.length === 0;

    if (!hasScopedEmptyDocs) {
      const queryEmbedding = await generateEmbedding(userMessage, {
        taskType: "query",
      });

      const { data: chunks, error: matchError } = await admin.rpc(
        "match_documents",
        {
          query_embedding: queryEmbedding,
          match_count: 5,
          org_id: runtime.widget.organization_id,
          doc_ids: runtime.documentIds,
        }
      );

      if (matchError) {
        throw new Error(`Knowledge retrieval failed: ${matchError.message}`);
      }
      matchedChunks = (chunks || []) as MatchedChunk[];
    }

    // Resolve human-readable document names for citations
    const uniqueDocIds = Array.from(
      new Set(matchedChunks.map((c) => c.document_id))
    );
    const docNameMap = new Map<string, string>();
    if (uniqueDocIds.length > 0) {
      const { data: docRows } = await admin
        .from("documents")
        .select("id, name")
        .eq("organization_id", runtime.widget.organization_id)
        .in("id", uniqueDocIds);

      for (const doc of docRows || []) {
        docNameMap.set(doc.id, doc.name);
      }
    }

    const sources: CitationSource[] = [];
    const seenSourceDocs = new Set<string>();
    for (const chunk of matchedChunks) {
      if (!seenSourceDocs.has(chunk.document_id)) {
        seenSourceDocs.add(chunk.document_id);
        sources.push({
          documentId: chunk.document_id,
          documentName: docNameMap.get(chunk.document_id) || "Document",
          snippet: chunk.content.slice(0, 160) + (chunk.content.length > 160 ? "..." : ""),
        });
      }
    }

    const contextBlock =
      matchedChunks.length > 0
        ? matchedChunks
            .map((chunk) => {
              const name = docNameMap.get(chunk.document_id) || "Document";
              return `[Document: ${name}]\n${chunk.content}`;
            })
            .join("\n\n---\n\n")
        : "NO MATCHING KNOWLEDGE BASE CONTEXT FOUND.";

    const fullSystemPrompt = `${runtime.widget.system_prompt}

Rules:
- Answer concisely and clearly using ONLY the provided context below.
- If the context says "NO MATCHING KNOWLEDGE BASE CONTEXT FOUND" or does not contain the answer, politely explain that you don't have that information in the provided documentation.
- Do not fabricate URLs, prices, policies, or facts not present in the context.

Context:
${contextBlock}`;

    const sessionId = await resolveSessionId(
      admin,
      runtime.widget.organization_id,
      runtime.widget.id,
      visitorId,
      incomingSessionId,
      userMessage
    );

    const url = new URL(request.url);
    const wantsStream =
      url.searchParams.get("stream") === "1" ||
      request.headers.get("accept")?.includes("text/event-stream");

    if (wantsStream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const sendEvent = (event: string, data: unknown) => {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
            );
          };

          let fullAnswer = "";
          try {
            sendEvent("meta", { sessionId, sources });

            for await (const chunk of streamChatCompletion({
              systemPrompt: fullSystemPrompt,
              userMessage,
              history,
            })) {
              fullAnswer += chunk;
              sendEvent("token", { text: chunk });
            }

            const finalAnswer =
              fullAnswer.trim() ||
              "I couldn't find an answer to that in the provided documents.";

            await persistConversationTurn({
              admin,
              sessionId,
              organizationId: runtime.widget.organization_id,
              userMessage,
              assistantAnswer: finalAnswer,
              sources,
            });

            sendEvent("done", { sessionId, sources, answer: finalAnswer });
          } catch (streamError) {
            console.error("Widget stream error:", streamError);
            sendEvent("error", {
              message:
                streamError instanceof Error
                  ? streamError.message
                  : "Failed to generate response.",
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          ...corsHeaders,
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    // Standard JSON response
    const answer = await generateChatCompletion({
      systemPrompt: fullSystemPrompt,
      userMessage,
      history,
    });

    await persistConversationTurn({
      admin,
      sessionId,
      organizationId: runtime.widget.organization_id,
      userMessage,
      assistantAnswer: answer,
      sources,
    });

    return NextResponse.json(
      {
        answer,
        sessionId,
        sources,
      },
      { headers: corsHeaders }
    );
  } catch (error) {
    console.error("POST /api/widget/[widgetId]/chat error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to process chat message",
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
