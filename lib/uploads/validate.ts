import "server-only";

import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_FILE_BYTES,
  MAX_TOTAL_UPLOAD_BYTES,
  MAX_UPLOAD_FILES,
  resolveUploadMimeType,
} from "./limits";

export type UploadedAttachment = {
  buffer: Buffer;
  mimeType: string;
  filename: string;
  size: number;
  fingerprint: string;
  textContent?: string;
};

function sanitizeFilename(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[^\w.\- ()[\]]+/g, "_").trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, 180);
}

export async function validateUploadFiles(
  files: File[],
): Promise<
  | { ok: true; attachments: UploadedAttachment[] }
  | { ok: false; error: string; status: number }
> {
  if (files.length === 0) {
    return { ok: true, attachments: [] };
  }
  if (files.length > MAX_UPLOAD_FILES) {
    return {
      ok: false,
      error: `You can upload up to ${MAX_UPLOAD_FILES} files at once.`,
      status: 400,
    };
  }

  const attachments: UploadedAttachment[] = [];
  const seen = new Set<string>();
  let total = 0;

  for (const file of files) {
    const mimeType = resolveUploadMimeType(file) ?? file.type;
    if (mimeType === "application/unsupported-office") {
      return {
        ok: false,
        error: `"${file.name}" is a Word or PowerPoint file. Export it as a PDF and upload that instead.`,
        status: 400,
      };
    }
    if (!mimeType || !ALLOWED_UPLOAD_MIME_TYPES.has(mimeType)) {
      return {
        ok: false,
        error: `"${file.name}" is not a supported file. Use PDF, images, TXT, MD, or CSV.`,
        status: 400,
      };
    }
    if (file.size > MAX_FILE_BYTES) {
      return {
        ok: false,
        error: `"${file.name}" is larger than 8 MB.`,
        status: 413,
      };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.byteLength === 0) {
      return {
        ok: false,
        error: `Could not read "${file.name}". Try another file.`,
        status: 400,
      };
    }
    if (buffer.byteLength > MAX_FILE_BYTES) {
      return {
        ok: false,
        error: `"${file.name}" is larger than 8 MB.`,
        status: 413,
      };
    }

    total += buffer.byteLength;
    if (total > MAX_TOTAL_UPLOAD_BYTES) {
      return {
        ok: false,
        error: "Those files are too large together. Keep the total under 24 MB.",
        status: 413,
      };
    }

    const filename = sanitizeFilename(file.name, "attachment");
    const fingerprint = `${filename}:${buffer.byteLength}:${buffer.subarray(0, 32).toString("hex")}`;
    if (seen.has(fingerprint)) {
      continue;
    }
    seen.add(fingerprint);

    const isText =
      mimeType === "text/plain" ||
      mimeType === "text/markdown" ||
      mimeType === "text/csv";

    attachments.push({
      buffer,
      mimeType,
      filename,
      size: buffer.byteLength,
      fingerprint,
      textContent: isText ? buffer.toString("utf8").slice(0, 20000) : undefined,
    });
  }

  return { ok: true, attachments };
}
