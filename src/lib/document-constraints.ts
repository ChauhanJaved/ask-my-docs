export const MAX_DOCUMENT_FILE_SIZE_MB = 10;
export const MAX_DOCUMENT_FILE_SIZE_BYTES = MAX_DOCUMENT_FILE_SIZE_MB * 1024 * 1024;
export const MAX_DOCUMENT_FILE_SIZE_LABEL = `${MAX_DOCUMENT_FILE_SIZE_MB} MB`;

export const SUPPORTED_DOCUMENT_EXTENSIONS = ["PDF", "TXT", "MD", "DOCX"] as const;
export const DOCUMENT_ACCEPT_ATTRIBUTE = ".pdf,.txt,.md,.docx";

export const EXTENSION_TO_MIME: Record<string, string> = {
  pdf: "application/pdf",
  txt: "text/plain",
  md: "text/markdown",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export const ALLOWED_DOCUMENT_MIME_TYPES = new Set<string>([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export type DocumentValidationErrorCode =
  | "EMPTY_FILE"
  | "UNSUPPORTED_TYPE"
  | "FILE_TOO_LARGE";

export type DocumentValidationResult =
  | { valid: true; mimeType: string }
  | { valid: false; code: DocumentValidationErrorCode; error: string };

export function formatFileSize(bytes?: number | null): string {
  if (typeof bytes !== "number" || Number.isNaN(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Resolves a canonical MIME type for an uploaded document file, falling back to
 * the filename extension when browsers report an empty or generic MIME type.
 */
export function resolveDocumentMimeType(
  file: Pick<File, "name" | "type">
): string | null {
  const normalizedType = (file.type || "").split(";")[0].trim().toLowerCase();
  if (ALLOWED_DOCUMENT_MIME_TYPES.has(normalizedType)) {
    return normalizedType === "text/x-markdown" ? "text/markdown" : normalizedType;
  }

  // Browsers on Windows often leave file.type empty or generic for .md/.txt files
  if (!normalizedType || normalizedType === "application/octet-stream") {
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    return EXTENSION_TO_MIME[ext] || null;
  }

  return null;
}

/**
 * Validates file type and per-file size limit identically on client and server.
 */
export function validateDocumentFile(
  file: Pick<File, "name" | "size" | "type">
): DocumentValidationResult {
  const resolvedMimeType = resolveDocumentMimeType(file);
  if (!resolvedMimeType) {
    return {
      valid: false,
      code: "UNSUPPORTED_TYPE",
      error: `Unsupported file type for "${file.name}". Supported formats: ${SUPPORTED_DOCUMENT_EXTENSIONS.join(", ")}.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      code: "EMPTY_FILE",
      error: `"${file.name}" is empty. Please upload a file with content.`,
    };
  }

  if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    return {
      valid: false,
      code: "FILE_TOO_LARGE",
      error: `"${file.name}" (${formatFileSize(file.size)}) exceeds the ${MAX_DOCUMENT_FILE_SIZE_LABEL} per-file size limit.`,
    };
  }

  return { valid: true, mimeType: resolvedMimeType };
}
