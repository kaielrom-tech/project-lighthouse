"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";
import {
  ACCEPT_UPLOAD_TYPES,
  MAX_FILE_BYTES,
  MAX_TOTAL_UPLOAD_BYTES,
  MAX_UPLOAD_FILES,
  fingerprintFile,
  formatUploadSize,
  resolveUploadMimeType,
} from "@/lib/uploads/limits";
import styles from "./MultiFileDropzone.module.css";

export type PendingUpload = {
  id: string;
  file: File;
  name: string;
  mimeType: string;
  size: number;
  previewUrl: string | null;
  status: "ready" | "error";
  error?: string;
};

type MultiFileDropzoneProps = {
  files: PendingUpload[];
  onChange: (files: PendingUpload[]) => void;
  disabled?: boolean;
  compact?: boolean;
  busy?: boolean;
};

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `f-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function appendPendingUploads(
  current: PendingUpload[],
  incoming: File[],
): { files: PendingUpload[]; error: string | null } {
  const next = [...current];
  const existing = new Set(next.map((item) => fingerprintFile(item.file)));
  let total = next.reduce((sum, item) => sum + item.size, 0);
  const problems: string[] = [];

  for (const file of incoming) {
    if (next.length >= MAX_UPLOAD_FILES) {
      problems.push(`You can attach up to ${MAX_UPLOAD_FILES} files.`);
      break;
    }
    const mime = resolveUploadMimeType(file);
    if (mime === "application/unsupported-office") {
      problems.push(`${file.name}: export Word or PowerPoint files as PDF first.`);
      continue;
    }
    if (!mime) {
      problems.push(`${file.name}: unsupported file type.`);
      continue;
    }
    if (file.size > MAX_FILE_BYTES) {
      problems.push(`${file.name}: must be 8 MB or smaller.`);
      continue;
    }
    const key = fingerprintFile(file);
    if (existing.has(key)) continue;
    if (total + file.size > MAX_TOTAL_UPLOAD_BYTES) {
      problems.push("Those files are too large together. Keep the total under 24 MB.");
      break;
    }
    existing.add(key);
    total += file.size;
    next.push({
      id: createId(),
      file,
      name: file.name || "attachment",
      mimeType: mime,
      size: file.size,
      previewUrl: mime.startsWith("image/") ? URL.createObjectURL(file) : null,
      status: "ready",
    });
  }

  return { files: next, error: problems[0] ?? null };
}

export default function MultiFileDropzone({
  files,
  onChange,
  disabled = false,
  compact = false,
  busy = false,
}: MultiFileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remaining = Math.max(0, MAX_UPLOAD_FILES - files.length);

  function addFiles(list: FileList | File[]) {
    const result = appendPendingUploads(files, Array.from(list));
    setError(result.error);
    onChange(result.files);
  }

  function removeFile(id: string) {
    const target = files.find((item) => item.id === id);
    if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
    onChange(files.filter((item) => item.id !== id));
    setError(null);
  }

  function onInput(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    if (event.dataTransfer.files?.length) addFiles(event.dataTransfer.files);
  }

  return (
    <div className={compact ? styles.compact : styles.wrap}>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT_UPLOAD_TYPES}
        className={styles.hidden}
        onChange={onInput}
        tabIndex={-1}
      />
      <div
        className={`${styles.drop} ${dragging ? styles.dropActive : ""}`}
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <button
          type="button"
          className={styles.choose}
          disabled={disabled || busy || files.length >= MAX_UPLOAD_FILES}
          onClick={() => inputRef.current?.click()}
          aria-label="Attach files"
          title="Attach PDF, images, or text files"
        >
          Attach files
        </button>
        <span className={styles.hint}>
          {files.length > 0
            ? `${files.length} attached · ${remaining} remaining`
            : `PDF, images, or text · up to ${MAX_UPLOAD_FILES}`}
        </span>
      </div>
      {files.length > 0 ? (
        <ul className={styles.list}>
          {files.map((item) => (
            <li key={item.id} className={styles.item}>
              {item.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.previewUrl} alt="" className={styles.thumb} />
              ) : (
                <span className={styles.badge} aria-hidden="true">
                  {item.name.split(".").pop()?.toUpperCase() ?? "FILE"}
                </span>
              )}
              <span className={styles.meta}>
                <span className={styles.name}>{item.name}</span>
                <span className={styles.size}>
                  {formatUploadSize(item.size)}
                  {busy
                    ? " · Processing…"
                    : item.status === "error"
                      ? " · Could not use this file"
                      : " · Ready"}
                </span>
              </span>
              <button
                type="button"
                className={styles.remove}
                onClick={() => removeFile(item.id)}
                disabled={busy}
                aria-label={`Remove ${item.name}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
