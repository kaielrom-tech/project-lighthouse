/** Shared upload limits for Tutor and Study Tools. */

export const MAX_UPLOAD_FILES = 10;
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_TOTAL_UPLOAD_BYTES = 24 * 1024 * 1024;

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "text/plain",
  "text/markdown",
  "text/csv",
]);

export const ACCEPT_UPLOAD_TYPES =
  "application/pdf,image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,text/csv,.pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.csv,.docx,.pptx";

export function resolveUploadMimeType(file: {
  type: string;
  name: string;
}): string | null {
  if (ALLOWED_UPLOAD_MIME_TYPES.has(file.type)) return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf")) return "application/pdf";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  if (name.endsWith(".txt")) return "text/plain";
  if (name.endsWith(".md")) return "text/markdown";
  if (name.endsWith(".csv")) return "text/csv";
  if (name.endsWith(".docx") || name.endsWith(".pptx") || name.endsWith(".ppt") || name.endsWith(".doc")) {
    return "application/unsupported-office";
  }
  return null;
}

export function formatUploadSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function fingerprintFile(file: { name: string; size: number; lastModified?: number }): string {
  return `${file.name}:${file.size}:${file.lastModified ?? 0}`;
}
