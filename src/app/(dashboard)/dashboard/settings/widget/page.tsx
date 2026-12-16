"use client";

import React, { useState, useEffect, useCallback, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Plus,
  Save,
  Trash2,
  Loader2,
  FileText,
  Globe,
  ShieldCheck,
  Palette,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Search,
  X,
  Bot,
  SlidersHorizontal,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { canManageBotSettings, UserRole } from "@/lib/permissions";
import { siteConfig } from "@/config/site";
import {
  DEFAULT_WIDGET_SYSTEM_PROMPT,
  WIDGET_COLOR_PRESETS,
  WidgetPosition,
  WidgetTheme,
} from "@/lib/widget-utils";
import { WidgetPreviewPanel } from "@/components/widget/WidgetPreviewPanel";

interface WorkspaceDocument {
  id: string;
  name: string;
  source_type: string;
  mime_type: string | null;
  status: string;
  created_at: string;
}

interface WidgetItem {
  id: string;
  organization_id: string;
  name: string;
  bot_name: string;
  welcome_message: string;
  placeholder_text: string;
  primary_color: string;
  position: WidgetPosition;
  theme: WidgetTheme;
  system_prompt: string;
  use_all_documents: boolean;
  document_ids: string[];
  allowed_domains: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface WidgetQuota {
  planId: string;
  planName: string;
  used: number;
  limit: number; // -1 unlimited
  remaining: number | null;
  isExceeded: boolean;
}

interface WidgetFormState {
  name: string;
  bot_name: string;
  welcome_message: string;
  placeholder_text: string;
  primary_color: string;
  position: WidgetPosition;
  theme: WidgetTheme;
  system_prompt: string;
  use_all_documents: boolean;
  document_ids: string[];
  allowed_domains: string[];
  is_active: boolean;
}

function widgetToFormState(w: WidgetItem): WidgetFormState {
  return {
    name: w.name,
    bot_name: w.bot_name,
    welcome_message: w.welcome_message,
    placeholder_text: w.placeholder_text,
    primary_color: w.primary_color,
    position: w.position,
    theme: w.theme,
    system_prompt: w.system_prompt,
    use_all_documents: w.use_all_documents,
    document_ids: [...(w.document_ids || [])],
    allowed_domains: [...(w.allowed_domains || [])],
    is_active: w.is_active,
  };
}

function createEmptyFormState(index: number): WidgetFormState {
  return {
    name: index === 1 ? "Website Chatbot" : `Website Widget ${index}`,
    bot_name: siteConfig.defaultAssistantName,
    welcome_message: "Hi there! How can I help you today?",
    placeholder_text: "Ask a question...",
    primary_color: "#6366f1",
    position: "bottom-right",
    theme: "light",
    system_prompt: DEFAULT_WIDGET_SYSTEM_PROMPT,
    use_all_documents: true,
    document_ids: [],
    allowed_domains: [],
    is_active: true,
  };
}

export default function WidgetSettingsPage() {
  const [widgets, setWidgets] = useState<WidgetItem[]>([]);
  const [documents, setDocuments] = useState<WorkspaceDocument[]>([]);
  const [quota, setQuota] = useState<WidgetQuota | null>(null);
  const [removeBranding, setRemoveBranding] = useState<boolean>(false);
  const [role, setRole] = useState<UserRole | null>(null);

  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);
  const [form, setForm] = useState<WidgetFormState>(createEmptyFormState(1));

  const [docSearch, setDocSearch] = useState("");
  const [domainInput, setDomainInput] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"configure" | "preview">("configure");

  const appOrigin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => siteConfig.url
  );

  const applyLoadedPayload = useCallback(
    (
      data: {
        widgets?: WidgetItem[];
        documents?: WorkspaceDocument[];
        quota?: WidgetQuota | null;
        features?: { removeBranding?: boolean };
        role?: UserRole | null;
      },
      preferredWidgetId?: string | null
    ) => {
      const loadedWidgets: WidgetItem[] = data.widgets || [];
      setWidgets(loadedWidgets);
      setDocuments(data.documents || []);
      setQuota(data.quota || null);
      setRemoveBranding(Boolean(data.features?.removeBranding));
      setRole((data.role as UserRole) || null);

      if (loadedWidgets.length > 0) {
        const target =
          (preferredWidgetId &&
            loadedWidgets.find((w) => w.id === preferredWidgetId)) ||
          loadedWidgets[0];
        setSelectedWidgetId(target.id);
        setForm(widgetToFormState(target));
        setIsCreatingNew(false);
      } else {
        setSelectedWidgetId(null);
        setForm(createEmptyFormState(1));
        setIsCreatingNew(true);
      }
    },
    []
  );

  const loadWidgets = useCallback(
    async (preferredWidgetId?: string | null) => {
      setError(null);
      try {
        const res = await fetch("/api/widgets");
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Failed to load widgets");
        }
        applyLoadedPayload(data, preferredWidgetId);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load widgets");
      } finally {
        setLoading(false);
      }
    },
    [applyLoadedPayload]
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/api/widgets")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Failed to load widgets");
        }
        return data;
      })
      .then((data) => {
        if (!cancelled) {
          applyLoadedPayload(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load widgets");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applyLoadedPayload]);

  const canEdit = canManageBotSettings(role);
  const selectedWidget = useMemo(
    () => widgets.find((w) => w.id === selectedWidgetId) || null,
    [widgets, selectedWidgetId]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (isCreatingNew) return true;
    if (!selectedWidget) return false;
    const saved = widgetToFormState(selectedWidget);
    return JSON.stringify(saved) !== JSON.stringify(form);
  }, [form, isCreatingNew, selectedWidget]);

  const filteredDocuments = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter((d) => d.name.toLowerCase().includes(q));
  }, [documents, docSearch]);

  const readyDocs = useMemo(
    () => documents.filter((d) => d.status === "ready"),
    [documents]
  );

  const handleSelectWidget = (widget: WidgetItem) => {
    setIsCreatingNew(false);
    setSelectedWidgetId(widget.id);
    setForm(widgetToFormState(widget));
    setError(null);
  };

  const handleStartNewWidget = () => {
    if (quota?.isExceeded) {
      toast.error(
        `Your ${quota.planName} plan allows up to ${quota.limit} widget${quota.limit === 1 ? "" : "s"}. Upgrade to create more.`
      );
      return;
    }
    setIsCreatingNew(true);
    setSelectedWidgetId(null);
    setForm(createEmptyFormState(widgets.length + 1));
    setError(null);
    setMobileTab("configure");
  };

  const toggleDocument = (docId: string) => {
    if (!canEdit) return;
    setForm((prev) => {
      const exists = prev.document_ids.includes(docId);
      return {
        ...prev,
        document_ids: exists
          ? prev.document_ids.filter((id) => id !== docId)
          : [...prev.document_ids, docId],
      };
    });
  };

  const handleAddDomain = () => {
    if (!canEdit) return;
    let cleaned = domainInput.trim().toLowerCase();
    if (!cleaned) return;
    cleaned = cleaned.replace(/^https?:\/\//, "").split("/")[0] || "";
    if (!/^(\*\.)?[a-z0-9.-]+(:\d{1,5})?$/.test(cleaned)) {
      toast.error("Enter a valid domain like example.com, *.example.com, or localhost:3000");
      return;
    }
    if (!form.allowed_domains.includes(cleaned)) {
      setForm((prev) => ({
        ...prev,
        allowed_domains: [...prev.allowed_domains, cleaned],
      }));
    }
    setDomainInput("");
  };

  const handleRemoveDomain = (domain: string) => {
    if (!canEdit) return;
    setForm((prev) => ({
      ...prev,
      allowed_domains: prev.allowed_domains.filter((d) => d !== domain),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || saving) return;

    if (!form.use_all_documents && form.document_ids.length === 0) {
      toast.error("Select at least one document or switch to 'All workspace documents'.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (isCreatingNew || !selectedWidgetId) {
        const res = await fetch("/api/widgets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Failed to create widget");
        }
        toast.success(`Widget "${data.widget.name}" created.`);
        await loadWidgets(data.widget.id);
      } else {
        const res = await fetch(`/api/widgets/${selectedWidgetId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Failed to update widget");
        }
        toast.success("Widget settings saved.");
        await loadWidgets(data.widget.id);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save widget";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!canEdit || !selectedWidgetId || deleting) return;
    if (
      !window.confirm(
        `Delete "${selectedWidget?.name}"? Any website embedding this widget ID will stop working.`
      )
    ) {
      return;
    }

    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/widgets/${selectedWidgetId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to delete widget");
      }
      toast.success("Widget deleted.");
      await loadWidgets(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to delete widget";
      setError(msg);
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const docScopeLabel = form.use_all_documents
    ? `All ready documents (${readyDocs.length})`
    : `${form.document_ids.length} selected document${form.document_ids.length === 1 ? "" : "s"}`;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-neutral-500 dark:text-neutral-400 gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading widget settings...</span>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold font-display text-neutral-900 dark:text-white">
            Website Chatbot Widgets
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Create embeddable chat widgets, choose which documents each widget can access, and install on your site.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 lg:shrink-0">
          {quota && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
              <Sparkles className="h-3.5 w-3.5 text-brand-500 shrink-0" />
              <span>
                {quota.limit === -1
                  ? `${quota.used} widgets (Unlimited)`
                  : `${quota.used} / ${quota.limit} widgets (${quota.planName})`}
              </span>
            </span>
          )}

          {canEdit && (
            <Button
              type="button"
              onClick={handleStartNewWidget}
              disabled={Boolean(quota?.isExceeded)}
              className="w-full sm:w-auto bg-brand-600 hover:bg-brand-700 text-white text-xs min-h-[38px]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Widget</span>
            </Button>
          )}
        </div>
      </div>

      {/* Role notice */}
      {role === "member" && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-l-4 border-amber-500 p-4 rounded-r-md text-xs text-amber-800 dark:text-amber-300">
          You are logged in as a <strong>Member</strong>. Only workspace Owners and Admins can create, edit, or delete widgets. You can still view configuration and copy embed scripts.
        </div>
      )}

      {/* Quota Upsell Banner when widget limit is reached */}
      {quota?.isExceeded && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-brand-50/70 dark:bg-brand-950/30 border border-brand-200 dark:border-brand-800/70 rounded-xl px-4 py-3 text-xs text-brand-900 dark:text-brand-200">
          <span>
            You&apos;ve reached the {quota.limit}-widget limit on the <strong>{quota.planName}</strong> plan. Upgrade to Pro or Business to create separate widgets for different docs or websites.
          </span>
          <Link
            href="/dashboard/settings/billing"
            className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold whitespace-nowrap"
          >
            Upgrade Plan
          </Link>
        </div>
      )}

      {/* Widget Switcher Tabs */}
      {(widgets.length > 0 || isCreatingNew) && (
        <div className="flex flex-wrap items-center gap-2">
          {widgets.map((w) => {
            const active = !isCreatingNew && selectedWidgetId === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => handleSelectWidget(w)}
                className={`inline-flex items-center gap-2 max-w-full min-h-[38px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                  active
                    ? "bg-brand-50 dark:bg-brand-950/60 border-brand-300 dark:border-brand-700 text-brand-700 dark:text-brand-300 shadow-xs"
                    : "bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-neutral-300 dark:hover:border-neutral-700"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    w.is_active ? "bg-emerald-500" : "bg-neutral-400"
                  }`}
                />
                <span className="truncate max-w-[160px] sm:max-w-[220px]">{w.name}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 shrink-0">
                  {w.use_all_documents
                    ? "All docs"
                    : `${w.document_ids?.length || 0} doc${
                        w.document_ids?.length === 1 ? "" : "s"
                      }`}
                </span>
              </button>
            );
          })}

          {isCreatingNew && (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-dashed border-brand-400 bg-brand-50/50 dark:bg-brand-950/30 text-brand-700 dark:text-brand-300">
              <Plus className="h-3.5 w-3.5" />
              <span>New Widget (Unsaved)</span>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 border-l-4 border-l-rose-500 text-rose-700 dark:text-rose-300 p-4 rounded-lg text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Mobile & Tablet View Switcher */}
      <div
        role="tablist"
        aria-label="Widget editor views"
        className="xl:hidden grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "configure"}
          onClick={() => setMobileTab("configure")}
          className={`flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            mobileTab === "configure"
              ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
          <span>Configure</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "preview"}
          onClick={() => setMobileTab("preview")}
          className={`flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            mobileTab === "preview"
              ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs"
              : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
          }`}
        >
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span>Preview &amp; Install</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 xl:gap-8 items-start">
        {/* Left Column: Config Form */}
        <form
          onSubmit={handleSave}
          className={`${
            mobileTab === "configure" ? "block" : "hidden"
          } xl:block xl:col-span-7 space-y-5 sm:space-y-6 min-w-0`}
        >
          {/* 1. General Info */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
                <h2 className="font-semibold text-sm text-neutral-900 dark:text-white">
                  Widget Identity & Status
                </h2>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer min-h-[28px]">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  disabled={!canEdit}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, is_active: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
                />
                <span>Active</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label
                  htmlFor="widgetName"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Widget Label (Dashboard)
                </label>
                <input
                  id="widgetName"
                  type="text"
                  value={form.name}
                  disabled={!canEdit}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. Docs Support Bot"
                  className="w-full min-h-[40px] sm:min-h-0 bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white rounded-lg px-3 py-2 text-base [@media(pointer:fine)]:text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="botName"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Chatbot Display Name
                </label>
                <input
                  id="botName"
                  type="text"
                  value={form.bot_name}
                  disabled={!canEdit}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, bot_name: e.target.value }))
                  }
                  placeholder="e.g. Acme Help Assistant"
                  className="w-full min-h-[40px] sm:min-h-0 bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white rounded-lg px-3 py-2 text-base [@media(pointer:fine)]:text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60"
                />
              </div>
            </div>
          </section>

          {/* 2. Knowledge Base Document Scoping */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
                <h2 className="font-semibold text-sm text-neutral-900 dark:text-white">
                  Knowledge Base Access
                </h2>
              </div>
              <Link
                href="/dashboard/documents"
                className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline whitespace-nowrap"
              >
                Manage Documents →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() =>
                  setForm((prev) => ({ ...prev, use_all_documents: true }))
                }
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer disabled:opacity-60 ${
                  form.use_all_documents
                    ? "border-brand-500 bg-brand-50/70 dark:bg-brand-950/40 ring-1 ring-brand-500/30"
                    : "border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                    All workspace documents
                  </span>
                  {form.use_all_documents && (
                    <CheckCircle2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  )}
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                  Automatically uses every ready document in your workspace ({readyDocs.length} ready).
                </p>
              </button>

              <button
                type="button"
                disabled={!canEdit}
                onClick={() =>
                  setForm((prev) => ({ ...prev, use_all_documents: false }))
                }
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer disabled:opacity-60 ${
                  !form.use_all_documents
                    ? "border-brand-500 bg-brand-50/70 dark:bg-brand-950/40 ring-1 ring-brand-500/30"
                    : "border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                    Specific documents only
                  </span>
                  {!form.use_all_documents && (
                    <CheckCircle2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  )}
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                  Restrict this widget to only answer from selected docs ({form.document_ids.length} chosen).
                </p>
              </button>
            </div>

            {!form.use_all_documents && (
              <div className="space-y-3 pt-1">
                {documents.length === 0 ? (
                  <div className="text-center py-6 px-4 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 text-xs text-neutral-500 dark:text-neutral-400">
                    No documents uploaded yet.{" "}
                    <Link
                      href="/dashboard/documents"
                      className="text-brand-600 dark:text-brand-400 font-semibold hover:underline"
                    >
                      Upload a document first
                    </Link>
                    .
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="relative flex-1 min-w-0">
                        <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={docSearch}
                          onChange={(e) => setDocSearch(e.target.value)}
                          placeholder="Filter documents..."
                          className="w-full min-h-[38px] sm:min-h-0 pl-8 pr-3 py-1.5 text-base [@media(pointer:fine)]:text-xs rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                        />
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-3 text-xs sm:text-[11px] shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                document_ids: readyDocs.map((d) => d.id),
                              }))
                            }
                            className="text-brand-600 dark:text-brand-400 font-medium hover:underline py-1"
                          >
                            Select all ready
                          </button>
                          <span className="text-neutral-300 dark:text-neutral-700">|</span>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({ ...prev, document_ids: [] }))
                            }
                            className="text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 py-1"
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="max-h-60 sm:max-h-56 overflow-y-auto divide-y divide-neutral-200 dark:divide-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-800">
                      {filteredDocuments.map((doc) => {
                        const checked = form.document_ids.includes(doc.id);
                        return (
                          <label
                            key={doc.id}
                            className={`flex items-center justify-between gap-3 px-3.5 py-3 sm:py-2.5 text-xs cursor-pointer transition-colors ${
                              checked
                                ? "bg-brand-50/40 dark:bg-brand-950/20"
                                : "hover:bg-neutral-50 dark:hover:bg-neutral-800/40"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!canEdit}
                                onChange={() => toggleDocument(doc.id)}
                                className="h-4 w-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500 shrink-0"
                              />
                              <span className="truncate font-medium text-neutral-900 dark:text-white">
                                {doc.name}
                              </span>
                            </div>

                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                                doc.status === "ready"
                                  ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                  : doc.status === "processing"
                                    ? "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300"
                                    : "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              {doc.status}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* 3. Appearance & Prompt */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <Palette className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
              <h2 className="font-semibold text-sm text-neutral-900 dark:text-white">
                Appearance & Behavior
              </h2>
            </div>

            <div>
              <label
                htmlFor="welcomeMsg"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
              >
                Welcome Message
              </label>
              <textarea
                id="welcomeMsg"
                rows={2}
                value={form.welcome_message}
                disabled={!canEdit}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, welcome_message: e.target.value }))
                }
                className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white rounded-lg px-3 py-2 text-base [@media(pointer:fine)]:text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="min-w-0 sm:col-span-2 lg:col-span-1">
                <label
                  htmlFor="placeholderText"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Input Placeholder
                </label>
                <input
                  id="placeholderText"
                  type="text"
                  value={form.placeholder_text}
                  disabled={!canEdit}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, placeholder_text: e.target.value }))
                  }
                  className="w-full min-h-[40px] sm:min-h-0 bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white rounded-lg px-3 py-2 text-base [@media(pointer:fine)]:text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="widgetTheme"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Widget Theme
                </label>
                <select
                  id="widgetTheme"
                  value={form.theme}
                  disabled={!canEdit}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      theme: e.target.value as WidgetTheme,
                    }))
                  }
                  className="w-full min-h-[40px] sm:min-h-0 bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white rounded-lg px-3 py-2 text-base [@media(pointer:fine)]:text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60"
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="widgetPosition"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
                >
                  Launcher Position
                </label>
                <select
                  id="widgetPosition"
                  value={form.position}
                  disabled={!canEdit}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      position: e.target.value as WidgetPosition,
                    }))
                  }
                  className="w-full min-h-[40px] sm:min-h-0 bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white rounded-lg px-3 py-2 text-base [@media(pointer:fine)]:text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60"
                >
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                Accent Color
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                {WIDGET_COLOR_PRESETS.map((preset) => {
                  const selected =
                    form.primary_color.toLowerCase() === preset.value.toLowerCase();
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      disabled={!canEdit}
                      title={preset.label}
                      aria-label={`Select ${preset.label} color`}
                      onClick={() =>
                        setForm((prev) => ({ ...prev, primary_color: preset.value }))
                      }
                      className={`h-8 w-8 sm:h-7 sm:w-7 rounded-full border-2 transition-transform cursor-pointer disabled:opacity-60 ${
                        selected
                          ? "border-white dark:border-neutral-950 ring-2 ring-brand-500 scale-110"
                          : "border-transparent hover:scale-105"
                      }`}
                      style={{ backgroundColor: preset.value }}
                    />
                  );
                })}
                <label className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 sm:ml-1">
                  <input
                    type="color"
                    value={form.primary_color}
                    disabled={!canEdit}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, primary_color: e.target.value }))
                    }
                    className="h-8 w-9 sm:h-7 sm:w-8 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent cursor-pointer"
                  />
                  <span className="font-mono text-[11px]">{form.primary_color}</span>
                </label>
              </div>
            </div>

            <div>
              <label
                htmlFor="systemPrompt"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1"
              >
                AI System Instructions
              </label>
              <textarea
                id="systemPrompt"
                rows={3}
                value={form.system_prompt}
                disabled={!canEdit}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, system_prompt: e.target.value }))
                }
                className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white rounded-lg px-3 py-2 text-base [@media(pointer:fine)]:text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
              <span>
                {removeBranding
                  ? `White-label enabled: "Powered by ${siteConfig.name}" badge is hidden on your widget.`
                  : `Includes "Powered by ${siteConfig.name}" badge on your plan.`}
              </span>
              {!removeBranding && (
                <Link
                  href="/dashboard/settings/billing"
                  className="font-semibold text-brand-600 dark:text-brand-400 hover:underline whitespace-nowrap"
                >
                  Remove Branding →
                </Link>
              )}
            </div>
          </section>

          {/* 4. Allowed Domains */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <ShieldCheck className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
              <h2 className="font-semibold text-sm text-neutral-900 dark:text-white">
                Domain Allowlist (Security)
              </h2>
            </div>

            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Restrict which domains can embed and call this widget (e.g.{" "}
              <code className="px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">
                example.com
              </code>
              ,{" "}
              <code className="px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">
                *.example.com
              </code>
              ). Leave empty to allow any domain.
            </p>

            {canEdit && (
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1 min-w-0">
                  <Globe className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddDomain();
                      }
                    }}
                    placeholder="example.com or *.example.com"
                    className="w-full min-h-[40px] sm:min-h-0 pl-8 pr-3 py-2 text-base [@media(pointer:fine)]:text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddDomain}
                  className="text-xs h-10 sm:h-auto px-4 shrink-0 w-full sm:w-auto"
                >
                  Add
                </Button>
              </div>
            )}

            {form.allowed_domains.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {form.allowed_domains.map((domain) => (
                  <span
                    key={domain}
                    className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-full text-xs bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700"
                  >
                    <span className="break-all">{domain}</span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDomain(domain)}
                        aria-label={`Remove ${domain}`}
                        className="text-neutral-400 hover:text-rose-500 p-0.5 shrink-0"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 italic">
                Currently unrestricted (all websites can embed this widget).
              </p>
            )}
          </section>

          {/* Save / Delete Bar */}
          {canEdit && (
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
              {!isCreatingNew && selectedWidgetId ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                  disabled={deleting || saving}
                  className="w-full sm:w-auto min-h-[40px] sm:min-h-0 text-xs"
                >
                  {deleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>{deleting ? "Deleting..." : "Delete Widget"}</span>
                </Button>
              ) : (
                <div className="hidden sm:block" />
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
                {isCreatingNew && widgets.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleSelectWidget(widgets[0])}
                    className="w-full sm:w-auto min-h-[40px] sm:min-h-0 text-xs"
                  >
                    Cancel
                  </Button>
                )}
                <Button
                  type="submit"
                  disabled={saving || (!isCreatingNew && !hasUnsavedChanges)}
                  className="w-full sm:w-auto min-h-[42px] sm:min-h-0 bg-brand-600 hover:bg-brand-700 text-white text-xs px-5"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      <span>
                        {isCreatingNew ? "Create Widget" : "Save Widget"}
                      </span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </form>

        {/* Right Column: Embed Code & Live Preview */}
        <div
          className={`${
            mobileTab === "preview" ? "block" : "hidden"
          } xl:block xl:col-span-5 xl:sticky xl:top-6 min-w-0`}
        >
          {selectedWidgetId && !isCreatingNew ? (
            <WidgetPreviewPanel
              widgetId={selectedWidgetId}
              appOrigin={appOrigin}
              hasUnsavedChanges={hasUnsavedChanges}
              docScopeLabel={docScopeLabel}
              config={{
                id: selectedWidgetId,
                botName: form.bot_name || siteConfig.defaultAssistantName,
                welcomeMessage:
                  form.welcome_message || "Hi there! How can I help you today?",
                placeholderText: form.placeholder_text || "Ask a question...",
                primaryColor: form.primary_color,
                position: form.position,
                theme: form.theme,
                isActive: form.is_active,
                showBranding: !removeBranding,
              }}
            />
          ) : (
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-8 text-center space-y-3 shadow-sm">
              <div className="h-11 w-11 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center mx-auto">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Save to Generate Your Embed Script
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Choose your knowledge documents and customize the widget on the left, then click{" "}
                <strong>Create Widget</strong> to get your embed code and test it live.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
