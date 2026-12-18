"use client";

import React, { useState, useEffect, useRef, useSyncExternalStore } from "react";
import { Send, RotateCcw, X, Bot, FileText, Sparkles } from "lucide-react";
import type { PublicWidgetConfig } from "@/lib/widget-utils";
import { siteConfig } from "@/config/site";

interface CitationSource {
  documentId: string;
  documentName: string;
  snippet?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: CitationSource[];
  isError?: boolean;
}

interface WidgetChatClientProps {
  config: PublicWidgetConfig;
  isPreview?: boolean;
  onClosePreview?: () => void;
}

function getStorageKey(widgetId: string) {
  return `ftchat_widget_v1_${widgetId}`;
}

function getVisitorKey() {
  return "ftchat_visitor_id";
}

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(getVisitorKey());
    if (existing) return existing;
    const created = `v_${crypto.randomUUID()}`;
    window.localStorage.setItem(getVisitorKey(), created);
    return created;
  } catch {
    return `v_${Math.random().toString(36).slice(2)}`;
  }
}

export function WidgetChatClient({
  config,
  isPreview = false,
  onClosePreview,
}: WidgetChatClientProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: config.welcomeMessage,
    },
  ]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const visitorIdRef = useRef<string>("");
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const shouldInstantScrollRef = useRef<boolean>(false);

  const isDark = config.theme === "dark";
  const isEmbedded = useSyncExternalStore(
    () => () => {},
    () => window.parent !== window,
    () => false
  );
  const canClose = Boolean(onClosePreview) || (!isPreview && isEmbedded);

  const displayedMessages = messages.map((m) =>
    m.id === "welcome" ? { ...m, content: config.welcomeMessage } : m
  );

  // Restore conversation history for live widget
  useEffect(() => {
    if (isPreview) return;
    let cancelled = false;

    Promise.resolve().then(() => {
      if (cancelled) return;
      visitorIdRef.current = getOrCreateVisitorId();
      try {
        const saved = window.localStorage.getItem(getStorageKey(config.id));
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.sessionId) setSessionId(parsed.sessionId);
          if (Array.isArray(parsed?.messages) && parsed.messages.length > 0) {
            shouldInstantScrollRef.current = true;
            setMessages(parsed.messages);
          }
        }
      } catch {
        // Ignore storage access errors in strict privacy browsers
      }
    });

    return () => {
      cancelled = true;
    };
  }, [config.id, isPreview]);

  // Persist conversation history
  useEffect(() => {
    if (isPreview || messages.length <= 1) return;
    try {
      window.localStorage.setItem(
        getStorageKey(config.id),
        JSON.stringify({ sessionId, messages: messages.slice(-30) })
      );
    } catch {
      // Ignore storage errors
    }
  }, [config.id, isPreview, messages, sessionId]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    // Skip scrolling on initial load when only the welcome message is present
    if (messages.length <= 1 && !isSending) return;

    // Scroll only the message container so ancestor pages never jump
    if (shouldInstantScrollRef.current) {
      shouldInstantScrollRef.current = false;
      container.scrollTop = container.scrollHeight;
      return;
    }

    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isSending]);

  const handleResetChat = () => {
    setSessionId(null);
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content: config.welcomeMessage,
      },
    ]);
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = 0;
    }
    if (!isPreview) {
      try {
        window.localStorage.removeItem(getStorageKey(config.id));
      } catch {
        // Ignore
      }
    }
  };

  const handleClose = () => {
    if (onClosePreview) {
      onClosePreview();
      return;
    }
    if (typeof window !== "undefined" && window.parent !== window) {
      window.parent.postMessage(
        { type: "ftchat:close", widgetId: config.id },
        "*"
      );
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;

    const userMsgId = `u_${Date.now()}`;
    const assistantMsgId = `a_${Date.now()}`;

    const historyPayload = messages
      .filter((m) => m.id !== "welcome" && !m.isError && m.content.trim())
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setInput("");
    setIsSending(true);
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: trimmed },
      { id: assistantMsgId, role: "assistant", content: "" },
    ]);

    try {
      const activeVisitorId =
        visitorIdRef.current ||
        (!isPreview ? (visitorIdRef.current = getOrCreateVisitorId()) : "");

      const response = await fetch(
        `/api/widget/${encodeURIComponent(config.id)}/chat?stream=1`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            sessionId,
            visitorId: activeVisitorId || undefined,
            history: historyPayload,
          }),
        }
      );

      const contentType = response.headers.get("content-type") || "";

      if (!response.ok) {
        const errJson = await response.json().catch(() => null);
        throw new Error(errJson?.error || `Request failed (${response.status})`);
      }

      if (contentType.includes("text/event-stream") && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let currentEvent = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const rawLine of lines) {
            const line = rawLine.trimEnd();
            if (line.startsWith("event:")) {
              currentEvent = line.slice(6).trim();
            } else if (line.startsWith("data:")) {
              const dataStr = line.slice(5).trim();
              if (!dataStr) continue;
              try {
                const payload = JSON.parse(dataStr);
                if (currentEvent === "meta") {
                  if (payload.sessionId) setSessionId(payload.sessionId);
                  if (Array.isArray(payload.sources)) {
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, sources: payload.sources }
                          : m
                      )
                    );
                  }
                } else if (currentEvent === "token" && payload.text) {
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantMsgId
                        ? { ...m, content: m.content + payload.text }
                        : m
                    )
                  );
                } else if (currentEvent === "done") {
                  if (payload.sessionId) setSessionId(payload.sessionId);
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            content: payload.answer || m.content,
                            sources: payload.sources ?? m.sources,
                          }
                        : m
                    )
                  );
                } else if (currentEvent === "error") {
                  throw new Error(payload.message || "Streaming failed");
                }
              } catch (parseErr) {
                if (currentEvent === "error") throw parseErr;
              }
            }
          }
        }
      } else {
        const data = await response.json();
        if (data.sessionId) setSessionId(data.sessionId);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: data.answer || "I couldn't generate a response.",
                  sources: data.sources || [],
                }
              : m
          )
        );
      }
    } catch (err) {
      const errMessage =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? { ...m, content: errMessage, isError: true }
            : m
        )
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className={`flex flex-col h-full w-full overflow-hidden ${
        isDark ? "bg-neutral-950 text-neutral-100" : "bg-white text-neutral-900"
      }`}
    >
      {/* Header */}
      <header
        className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-3 sm:py-3.5 pt-[max(0.75rem,env(safe-area-inset-top))] text-white shrink-0 shadow-xs"
        style={{ backgroundColor: config.primaryColor }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <Bot className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold truncate leading-tight">
              {config.botName}
            </h1>
            <p className="text-[11px] text-white/80 flex items-center gap-1.5 leading-tight mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 inline-block shrink-0" />
              <span className="truncate">AI Assistant</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleResetChat}
            title="Start new conversation"
            aria-label="Start new conversation"
            className="h-9 w-9 sm:h-8 sm:w-8 flex items-center justify-center rounded-lg text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          {canClose && (
            <button
              type="button"
              onClick={handleClose}
              title="Close chat"
              aria-label="Close chat"
              className="h-9 w-9 sm:h-8 sm:w-8 flex items-center justify-center rounded-lg text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Message List */}
      <div
        ref={messagesContainerRef}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 sm:px-4 py-4 space-y-3.5 ${
          isDark ? "bg-neutral-950" : "bg-neutral-50"
        }`}
      >
        {displayedMessages.map((msg) => {
          const isUser = msg.role === "user";
          const isEmptyPending = !isUser && !msg.content && isSending;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm [@media(pointer:fine)]:text-[13px] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                  isUser
                    ? "text-white rounded-br-sm shadow-xs"
                    : msg.isError
                      ? isDark
                        ? "bg-rose-950/60 text-rose-200 border border-rose-800/70 rounded-bl-sm"
                        : "bg-rose-50 text-rose-700 border border-rose-200 rounded-bl-sm"
                      : isDark
                        ? "bg-neutral-900 text-neutral-100 border border-neutral-800 rounded-bl-sm"
                        : "bg-white text-neutral-800 border border-neutral-200/80 shadow-xs rounded-bl-sm"
                }`}
                style={isUser ? { backgroundColor: config.primaryColor } : undefined}
              >
                {isEmptyPending ? (
                  <div className="flex items-center gap-1 py-1 px-0.5" aria-label="Thinking">
                    <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60 animate-bounce [animation-delay:-0.2s]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60 animate-bounce [animation-delay:-0.1s]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60 animate-bounce" />
                  </div>
                ) : (
                  msg.content
                )}
              </div>

              {!isUser && msg.sources && msg.sources.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1 max-w-[85%] sm:max-w-[78%]">
                  {msg.sources.map((src) => (
                    <span
                      key={src.documentId}
                      title={src.snippet || src.documentName}
                      className={`inline-flex items-center gap-1 max-w-full px-2 py-0.5 rounded-md text-[10px] font-medium border ${
                        isDark
                          ? "bg-neutral-900 border-neutral-800 text-neutral-400"
                          : "bg-white border-neutral-200 text-neutral-600"
                      }`}
                    >
                      <FileText className="h-2.5 w-2.5 shrink-0 opacity-70" />
                      <span className="truncate max-w-[160px] sm:max-w-[220px]">{src.documentName}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Input Area */}
      <form
        onSubmit={handleSend}
        className={`p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t shrink-0 ${
          isDark
            ? "bg-neutral-900 border-neutral-800"
            : "bg-white border-neutral-200"
        }`}
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={config.placeholderText}
            disabled={isSending}
            maxLength={2000}
            className={`flex-1 min-w-0 rounded-xl px-3.5 py-2.5 text-base [@media(pointer:fine)]:text-[13px] border focus:outline-none focus:ring-2 transition-colors disabled:opacity-60 ${
              isDark
                ? "bg-neutral-950 border-neutral-800 text-white placeholder-neutral-500 focus:border-neutral-600 focus:ring-white/10"
                : "bg-neutral-50 border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:bg-white focus:border-neutral-400 focus:ring-black/5"
            }`}
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            aria-label="Send message"
            className="h-11 w-11 sm:h-10 sm:w-10 rounded-xl flex items-center justify-center text-white shrink-0 transition-opacity disabled:opacity-45 cursor-pointer"
            style={{ backgroundColor: config.primaryColor }}
          >
            <Send className="h-4 w-4" />
          </button>
        </div>

        {config.showBranding && (
          <div className="mt-2 flex items-center justify-center gap-1 text-[10px] text-neutral-400">
            <Sparkles className="h-2.5 w-2.5" />
            <span>Powered by {siteConfig.name}</span>
          </div>
        )}
      </form>
    </div>
  );
}
