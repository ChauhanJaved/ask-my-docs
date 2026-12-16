"use client";

import React, { useState } from "react";
import { MessageSquare, ExternalLink, Copy, Check, Code2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WidgetChatClient } from "@/components/widget/WidgetChatClient";
import type { PublicWidgetConfig } from "@/lib/widget-utils";
import { toast } from "sonner";

interface WidgetPreviewPanelProps {
  widgetId: string;
  config: PublicWidgetConfig;
  appOrigin: string;
  hasUnsavedChanges: boolean;
  docScopeLabel: string;
}

export function WidgetPreviewPanel({
  widgetId,
  config,
  appOrigin,
  hasUnsavedChanges,
  docScopeLabel,
}: WidgetPreviewPanelProps) {
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(true);

  const scriptSnippet = `<script src="${appOrigin}/widget.js" data-widget-id="${widgetId}" async></script>`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(scriptSnippet);
      setCopied(true);
      toast.success("Embed script copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy to clipboard.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Embed Code Card */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <Code2 className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
            <h3 className="font-semibold text-sm text-neutral-900 dark:text-white truncate">
              Install on Your Website
            </h3>
          </div>
          <a
            href={`/widget/${widgetId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline shrink-0"
          >
            <span>Test Page</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Paste this snippet before the closing <code className="px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[11px]">&lt;/body&gt;</code> tag on any page where you want this widget to appear.
        </p>

        <div className="relative bg-neutral-950 text-neutral-100 rounded-lg p-3 sm:p-3.5 font-mono text-[11px] leading-relaxed break-all overflow-x-auto border border-neutral-800">
          {scriptSnippet}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Knowledge scope: <strong className="text-neutral-700 dark:text-neutral-200">{docScopeLabel}</strong>
          </span>
          <Button
            type="button"
            size="sm"
            onClick={handleCopy}
            className="w-full sm:w-auto min-h-[38px] sm:min-h-0 bg-brand-600 hover:bg-brand-700 text-white text-xs shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Embed Script</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Live Interactive Preview */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
            <h3 className="font-semibold text-sm text-neutral-900 dark:text-white truncate">
              Live Interactive Preview
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white py-1 shrink-0 cursor-pointer"
          >
            {previewOpen ? "Collapse chat" : "Open chat"}
          </button>
        </div>

        {hasUnsavedChanges && (
          <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-300">
            Appearance updates live. Click <strong>Save Widget</strong> so chat replies use your updated document selection and prompt.
          </div>
        )}

        <div className="relative h-[460px] sm:h-[520px] xl:h-[540px] bg-gradient-to-br from-neutral-100 via-neutral-50 to-brand-50/40 dark:from-neutral-950 dark:via-neutral-900 dark:to-brand-950/20 p-3 sm:p-4 flex flex-col justify-between overflow-hidden">
          {/* Simulated host website backdrop */}
          <div className="space-y-3 opacity-50 pointer-events-none select-none">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <div className="ml-2 h-5 flex-1 max-w-[200px] rounded bg-neutral-200 dark:bg-neutral-800" />
            </div>
            <div className="h-6 w-2/3 rounded bg-neutral-200/80 dark:bg-neutral-800/80" />
            <div className="h-3 w-full rounded bg-neutral-200/60 dark:bg-neutral-800/60" />
            <div className="h-3 w-5/6 rounded bg-neutral-200/60 dark:bg-neutral-800/60" />
          </div>

          {/* Open Chat Window Preview */}
          {previewOpen && (
            <div
              className={`absolute bottom-18 sm:bottom-20 ${
                config.position === "bottom-left" ? "left-3 sm:left-4" : "right-3 sm:right-4"
              } w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] max-w-[350px] h-[360px] sm:h-[420px] xl:h-[430px] rounded-2xl overflow-hidden shadow-2xl border border-neutral-200 dark:border-neutral-800 z-10`}
            >
              <WidgetChatClient
                key={widgetId}
                config={config}
                isPreview={true}
                onClosePreview={() => setPreviewOpen(false)}
              />
            </div>
          )}

          {/* Simulated Launcher Button */}
          <div
            className={`flex ${
              config.position === "bottom-left" ? "justify-start" : "justify-end"
            }`}
          >
            <button
              type="button"
              onClick={() => setPreviewOpen((v) => !v)}
              aria-label="Toggle widget preview"
              className="h-12 w-12 rounded-full text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
              style={{ backgroundColor: config.primaryColor }}
            >
              <MessageSquare className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
