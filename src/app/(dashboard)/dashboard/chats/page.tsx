"use client";

import { useEffect, useState } from "react";
import { createBrowserSupabaseClient } from "@/utils/supabase/client";
import { ChatHistorySkeleton } from "@/components/ui/page-loader";

export default function ChatHistoryPage() {
  interface ChatMessage {
    id: string;
    senderType: string;
    content: string;
    tokens: number;
    sources: { document_id: string; document_name?: string }[];
    timestamp: string;
  }

  interface ChatSession {
    id: string;
    createdAt: string;
    topic: string | null;
    sentiment: string;
    widgetName: string | null;
    messages: ChatMessage[];
  }

  const [chats, setChats] = useState<ChatSession[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadChatHistory() {
      const supabase = createBrowserSupabaseClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("User not authenticated");
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('id', user.id)
        .single();

      if (profileError) throw profileError;
      if (!profile) {
        throw new Error("Profile not found");
      }

      const { data: sessions, error: sessionsError } = await supabase
        .from('chat_sessions')
        .select(`
          id,
          created_at,
          topic,
          sentiment,
          widgets ( name ),
          chat_messages (
            id,
            sender_type,
            content,
            tokens_used,
            sources,
            created_at
          )
        `)
        .eq('organization_id', profile.organization_id)
        .order('created_at', { ascending: false });

      if (sessionsError) throw sessionsError;

      type RawChatMessage = {
        id: string;
        sender_type: string;
        content: string;
        tokens_used: number;
        sources: string | { document_id: string; document_name?: string }[] | null;
        created_at: string;
      };

      type RawChatSession = {
        id: string;
        created_at: string;
        topic: string | null;
        sentiment: string;
        widgets: { name: string } | { name: string }[] | null;
        chat_messages: RawChatMessage[];
      };

      const parseSources = (
        raw: RawChatMessage['sources']
      ): { document_id: string; document_name?: string }[] => {
        if (Array.isArray(raw)) return raw;
        if (typeof raw === 'string' && raw.trim()) {
          try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        }
        return [];
      };

      return ((sessions || []) as unknown as RawChatSession[]).map((session) => {
        const widgetObj = Array.isArray(session.widgets) ? session.widgets[0] : session.widgets;
        return {
          id: session.id,
          createdAt: session.created_at,
          topic: session.topic,
          sentiment: session.sentiment,
          widgetName: widgetObj?.name || null,
          messages: (session.chat_messages || []).map((msg) => ({
            id: msg.id,
            senderType: msg.sender_type,
            content: msg.content,
            tokens: msg.tokens_used,
            sources: parseSources(msg.sources),
            timestamp: msg.created_at
          }))
        };
      });
    }

    loadChatHistory()
      .then((formatted) => {
        if (!cancelled) setChats(formatted);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "An unknown error occurred");
          console.error("Failed to fetch chat history:", err);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <ChatHistorySkeleton />;
  }

  if (error) {
    return (
      <div className="w-full max-w-6xl mx-auto">
        <div className="bg-rose-50 dark:bg-rose-950/50 border-l-4 border-rose-400 dark:border-rose-600 text-rose-700 dark:text-rose-300 p-4 rounded-r-lg">
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (chats.length === 0) {
    return (
      <div className="w-full max-w-6xl mx-auto flex min-h-[20vh] items-center justify-center">
        <div className="text-center space-y-2">
          <p className="text-neutral-900 dark:text-white font-semibold">No chat history yet</p>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">Start a conversation to see history here</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold font-display text-neutral-900 dark:text-white">Chat History</h1>
        <div className="text-sm text-neutral-500 dark:text-neutral-400">
          {chats.reduce((sum, chat) => sum + chat.messages.length, 0)} total messages
        </div>
      </div>

      <div className="space-y-4">
        {chats.map((chat: ChatSession) => (
          <div key={chat.id} className="border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden shadow-sm bg-white dark:bg-neutral-900 transition-colors">
            <div className="bg-neutral-50 dark:bg-neutral-950 px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-sm text-neutral-900 dark:text-white">
                  {chat.topic || 'Untitled Chat'}
                </h3>
                <div className="flex items-center space-x-2 text-xs">
                  {chat.widgetName && (
                    <span className="px-2 py-0.5 rounded-full font-medium bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-800">
                      {chat.widgetName}
                    </span>
                  )}
                  <span className={`px-2 py-0.5 rounded-full font-medium ${
                    chat.sentiment === 'positive' ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' :
                    chat.sentiment === 'negative' ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800' :
                    'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                  }`}>
                    {chat.sentiment}
                  </span>
                  <span className="text-neutral-400 dark:text-neutral-500">
                    • {new Date(chat.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 p-4">
              {chat.messages.map((msg: ChatMessage) => (
                <div key={msg.id} className={`flex ${msg.senderType === 'user' ? 'justify-end' : 'justify-start'} space-x-3`}>
                  <div className={`max-w-[70%] px-3.5 py-2.5 rounded-lg text-sm ${
                    msg.senderType === 'user'
                      ? 'bg-brand-600 text-white'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700'
                  }`}>
                    <p>{msg.content}</p>
                    {msg.sources.length > 0 && (
                      <div className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-1">
                        Sources: {msg.sources.map((s) => s.document_name || s.document_id).join(', ')}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
