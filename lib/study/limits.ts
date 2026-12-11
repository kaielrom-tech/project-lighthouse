/**
 * Central limits for scalable study-content generation.
 * Change these here — do not scatter magic numbers in UI/API.
 */

/** Hard cap for a single study resource section (flashcards, quiz, etc.). */
export const MAX_STUDY_ITEMS = 250;

/** Max items requested from OpenAI in one generation call. */
export const GENERATION_BATCH_SIZE = 25;

/** Show confirmation when the student requests more than this many items. */
export const LARGE_GENERATION_CONFIRM_THRESHOLD = 100;

/** Preset chips shown when choosing how many study items to generate. */
export const STUDY_COUNT_PRESETS = [10, 30, 50] as const;

/** Add More presets (aligned with the main count selector). */
export const ADD_MORE_PRESETS = [10, 30, 50] as const;

/**
 * Max extra OpenAI calls after the primary remaining-sized batches,
 * used only to fill shortfalls (duplicates / short responses).
 * Does NOT re-generate already-accepted items.
 */
export const GENERATION_REPLACEMENT_MAX_ATTEMPTS = 3;

/**
 * Max retries for a single OpenAI call that failed for a transient reason
 * (empty response, malformed JSON, network/API error).
 * Not used for "some duplicates" — that is a replacement, not an API retry.
 */
export const GENERATION_API_MAX_RETRIES = 2;

/** @deprecated Use GENERATION_REPLACEMENT_MAX_ATTEMPTS */
export const GENERATION_REFILL_MAX_ROUNDS = GENERATION_REPLACEMENT_MAX_ATTEMPTS;

/** @deprecated Use GENERATION_API_MAX_RETRIES */
export const GENERATION_BATCH_MAX_RETRIES = GENERATION_API_MAX_RETRIES;

/** Sentinel for “As many as needed” in UI/API payloads. */
export const STUDY_COUNT_AUTO = "auto" as const;

export type StudyCountValue = number | typeof STUDY_COUNT_AUTO;

export function clampStudyCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_STUDY_ITEMS, Math.max(0, Math.round(value)));
}

/**
 * Estimate a sensible auto count from source size/diversity.
 * Prefers coverage over padding — not a hard formula for the model.
 */
export function estimateAutoStudyCount(sourceText: string): number {
  const text = sourceText.trim();
  if (!text) return 15;

  const words = text.split(/\s+/).filter(Boolean).length;
  const lines = text.split(/\n+/).filter((l) => l.trim().length > 0).length;
  const bullets = (text.match(/(^|\n)\s*([-•*]|\d+[.)])\s+/g) ?? []).length;

  // ~1 item per 40 words, boosted by list-like structure.
  let estimate = Math.round(
    words / 40 + bullets * 0.5 + Math.min(lines, 40) * 0.15,
  );
  estimate = Math.max(10, estimate);
  return clampStudyCount(Math.min(estimate, MAX_STUDY_ITEMS));
}

export function resolveStudyCount(
  value: StudyCountValue | null | undefined,
  sourceText: string,
  fallback = 10,
): number {
  if (value === STUDY_COUNT_AUTO) {
    return estimateAutoStudyCount(sourceText);
  }
  if (typeof value === "number") {
    return clampStudyCount(value);
  }
  return clampStudyCount(fallback);
}

/** Split a requested total into batch sizes of at most GENERATION_BATCH_SIZE. */
export function planGenerationBatches(total: number): number[] {
  const n = clampStudyCount(total);
  if (n <= 0) return [];
  const batches: number[] = [];
  let remaining = n;
  while (remaining > 0) {
    const size = Math.min(GENERATION_BATCH_SIZE, remaining);
    batches.push(size);
    remaining -= size;
  }
  return batches;
}

/**
 * Hard ceiling on OpenAI HTTP calls for one kind (quiz/flashcards/…).
 * Primary batches for the missing count + replacement attempts + API retry slack.
 */
export function maxOpenAiCallsForCount(missing: number): number {
  const n = clampStudyCount(missing);
  if (n <= 0) return 0;
  const primary = Math.ceil(n / GENERATION_BATCH_SIZE);
  return (
    primary + GENERATION_REPLACEMENT_MAX_ATTEMPTS + GENERATION_API_MAX_RETRIES
  );
}
