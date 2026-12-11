import "server-only";

import OpenAI, { APIError } from "openai";

/**
 * OpenAI client for Cloudflare Workers / OpenNext.
 * Explicit native fetch avoids the SDK's node-fetch path, which fails with
 * "Connection error." on Workers.
 */
export function createOpenAIClient(apiKey: string): OpenAI {
  return new OpenAI({
    apiKey,
    fetch: globalThis.fetch,
  });
}

/** Safe production diagnostics — never logs keys, prompts, or file contents. */
export function logOpenAIApiError(label: string, error: unknown): void {
  const err = error instanceof Error ? error : new Error(String(error));
  const cause =
    err.cause instanceof Error
      ? err.cause.message
      : err.cause != null
        ? String(err.cause)
        : undefined;

  if (error instanceof APIError) {
    console.error(`${label}:`, {
      name: err.name,
      message: err.message,
      status: error.status,
      requestId: error.request_id ?? undefined,
      cause,
    });
    return;
  }

  console.error(`${label}:`, {
    name: err.name,
    message: err.message,
    cause,
  });
}
