"use client";

import { Button } from "@/components/ui/button";
import { useState, useEffect, useCallback, useRef } from "react";
import { DocumentGridSkeleton } from "@/components/ui/page-loader";
import { FileText, Upload, Loader2, Trash2, Eye } from "lucide-react";

interface DocumentItem {
  id: string;
  name: string;
  size: number;
  type: string;
  status: string;
  created_at: string;
}

const FILE_TYPE_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "text/plain": "TXT",
  "text/markdown": "MD",
  "text/x-markdown": "MD",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
};

const STATUS_BADGE_STYLES: Record<string, string> = {
  processing:
    "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800",
  ready:
    "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
};

const DEFAULT_STATUS_STYLE =
  "bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800";

function formatDocumentType(mimeType: string, fileName: string): string {
  const normalized = mimeType?.split(";")[0].trim().toLowerCase();
  if (normalized && FILE_TYPE_LABELS[normalized]) {
    return FILE_TYPE_LABELS[normalized];
  }
  const ext = fileName.split(".").pop()?.trim().toUpperCase();
  if (ext && ext.length <= 6 && ext !== fileName.toUpperCase()) {
    return ext;
  }
  return "FILE";
}

function formatFileSize(bytes?: number): string {
  if (typeof bytes !== "number" || Number.isNaN(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatIngestedDate(dateString: string): string {
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  const badgeStyle = STATUS_BADGE_STYLES[normalized] ?? DEFAULT_STATUS_STYLE;
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : "Unknown";

  return (
    <span
      className={`${badgeStyle} inline-flex items-center whitespace-nowrap text-[10px] font-semibold px-2.5 py-0.5 rounded-full`}
    >
      {label}
    </span>
  );
}

function DocumentActions({
  doc,
  deleting,
  onDelete,
}: {
  doc: DocumentItem;
  deleting: boolean;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="inline-flex items-center gap-2 whitespace-nowrap">
      <button
        type="button"
        className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors"
        onClick={() => alert(`View chunks for ${doc.name}`)}
      >
        <Eye className="h-3.5 w-3.5 shrink-0" />
        <span>View Chunks</span>
      </button>
      <button
        type="button"
        disabled={deleting}
        className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors disabled:opacity-50"
        onClick={() => onDelete(doc.id)}
      >
        {deleting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
        ) : (
          <Trash2 className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{deleting ? "Deleting..." : "Delete"}</span>
      </button>
    </div>
  );
}

async function loadDocuments(): Promise<DocumentItem[]> {
  const response = await fetch("/api/documents");
  if (!response.ok) {
    throw new Error("Failed to fetch documents");
  }
  const data = await response.json();
  return (data.documents as DocumentItem[]) || [];
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      const docs = await loadDocuments();
      setDocuments(docs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred");
      console.error("Error fetching documents:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadDocuments()
      .then((docs) => {
        if (!cancelled) setDocuments(docs);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "An unknown error occurred");
          console.error("Error fetching documents:", err);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error || "Upload failed");
      }

      // Refresh documents list
      await fetchDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred");
      console.error("Error uploading file:", err);
    } finally {
      e.target.value = "";
      setUploading(false);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this document?")) {
      return;
    }

    setDeletingId(id);
    setError(null);
    try {
      const response = await fetch(`/api/documents?id=${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error || "Failed to delete document");
      }

      // Refresh documents list
      await fetchDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred");
      console.error("Error deleting document:", err);
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return <DocumentGridSkeleton />;
  }

  return (
    <div className="space-y-6 sm:space-y-8 min-w-0">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold font-display text-neutral-900 dark:text-white">
            Knowledge Documents
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Sync text files, Markdown files, or crawl websites to teach your AI bot.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Button
            className="bg-brand-600 hover:bg-brand-700 text-white w-full sm:w-auto px-4 h-9"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Ingesting...</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                <span>Ingest File</span>
              </>
            )}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            id="file-input"
            accept=".pdf,.txt,.md,.docx"
            className="hidden"
            onChange={handleFileUpload}
            disabled={uploading}
          />
        </div>
      </div>

      {/* Upload Status */}
      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/50 border-l-4 border-rose-400 dark:border-rose-600 text-rose-700 dark:text-rose-300 p-4 rounded-r-lg text-sm">
          <p>{error}</p>
        </div>
      )}

      {/* Documents List */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-sm transition-colors">
        <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
          <h3 className="font-semibold text-sm text-neutral-900 dark:text-white">
            Ingested Sources ({documents.length})
          </h3>
        </div>

        {documents.length === 0 ? (
          <div className="text-center py-12 px-4 text-sm text-neutral-500 dark:text-neutral-400">
            No documents uploaded yet. Click &quot;Ingest File&quot; to get started.
          </div>
        ) : (
          <>
            {/* Mobile Stacked Card View (< 768px / md) */}
            <div className="md:hidden divide-y divide-neutral-200 dark:divide-neutral-800">
              {documents.map((doc) => (
                <div key={doc.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 shrink-0 mt-0.5">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p
                          className="text-sm font-medium text-neutral-900 dark:text-white break-words line-clamp-2"
                          title={doc.name}
                        >
                          {doc.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold text-[10px]">
                            {formatDocumentType(doc.type, doc.name)}
                          </span>
                          <span>{formatFileSize(doc.size)}</span>
                          <span aria-hidden="true">•</span>
                          <span>{formatIngestedDate(doc.created_at)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <StatusBadge status={doc.status} />
                    </div>
                  </div>

                  <div className="flex items-center justify-end pt-2 border-t border-neutral-100 dark:border-neutral-800/70">
                    <DocumentActions
                      doc={doc}
                      deleting={deletingId === doc.id}
                      onDelete={handleDeleteDocument}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Tablet & Desktop Table View (>= 768px / md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 dark:bg-neutral-950 text-[10px] uppercase font-bold tracking-wider text-neutral-500 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800">
                    <th className="px-4 lg:px-6 py-3">Source Name</th>
                    <th className="px-4 lg:px-6 py-3 whitespace-nowrap">Type</th>
                    <th className="px-4 lg:px-6 py-3 whitespace-nowrap">Ingested At</th>
                    <th className="px-4 lg:px-6 py-3 whitespace-nowrap">Status</th>
                    <th className="px-4 lg:px-6 py-3 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 text-xs">
                  {documents.map((doc) => (
                    <tr
                      key={doc.id}
                      className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/40 transition-colors"
                    >
                      <td className="px-4 lg:px-6 py-3.5 font-medium text-neutral-900 dark:text-white max-w-[220px] lg:max-w-[300px] xl:max-w-sm">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="h-4 w-4 text-neutral-400 dark:text-neutral-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate" title={doc.name}>
                              {doc.name}
                            </p>
                            <p className="text-[11px] font-normal text-neutral-500 dark:text-neutral-400">
                              {formatFileSize(doc.size)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 lg:px-6 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold text-[10px]">
                          {formatDocumentType(doc.type, doc.name)}
                        </span>
                      </td>
                      <td className="px-4 lg:px-6 py-3.5 text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                        {formatIngestedDate(doc.created_at)}
                      </td>
                      <td className="px-4 lg:px-6 py-3.5 whitespace-nowrap">
                        <StatusBadge status={doc.status} />
                      </td>
                      <td className="px-4 lg:px-6 py-3.5 text-right whitespace-nowrap">
                        <DocumentActions
                          doc={doc}
                          deleting={deletingId === doc.id}
                          onDelete={handleDeleteDocument}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
