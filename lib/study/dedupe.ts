/**
 * Deterministic duplicate detection for study content batches.
 *
 * - "near"  — within a single AI response (aggressive cleanup)
 * - "strong"— across batches / against existing content (avoid wiping
 *             legitimate new items that share topic words)
 */

export function normalizeCompareKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function wordOverlapRatio(a: string, b: string): number {
  const aWords = new Set(a.split(" ").filter((w) => w.length > 2));
  const bWords = b.split(" ").filter((w) => w.length > 2);
  if (aWords.size < 4 || bWords.length < 4) return 0;
  const overlap = bWords.filter((w) => aWords.has(w)).length;
  return overlap / Math.min(aWords.size, bWords.length);
}

function containmentRatio(a: string, b: string): number {
  if (!(a.includes(b) || b.includes(a))) return 0;
  const shorter = Math.min(a.length, b.length);
  const longer = Math.max(a.length, b.length);
  return longer === 0 ? 0 : shorter / longer;
}

/** Aggressive: used to clean near-duplicates inside one batch response. */
export function isNearDuplicate(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (containmentRatio(a, b) >= 0.82) return true;
  return wordOverlapRatio(a, b) >= 0.78;
}

/**
 * Strict: used when comparing against previously accepted batches.
 * Prevents later partial batches (e.g. 21 of 71) from being emptied
 * just because new questions share subject vocabulary with earlier ones.
 */
export function isStrongDuplicate(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (containmentRatio(a, b) >= 0.92) return true;
  return wordOverlapRatio(a, b) >= 0.92;
}

export type DedupeMode = "near" | "strong";

export function isDuplicateAgainstKeys(
  candidateKey: string,
  existingKeys: Iterable<string>,
  mode: DedupeMode = "near",
): boolean {
  if (!candidateKey) return true;
  const check = mode === "strong" ? isStrongDuplicate : isNearDuplicate;
  for (const key of existingKeys) {
    if (check(candidateKey, key)) return true;
  }
  return false;
}

export function termKey(term: { term?: string; definition?: string }): string {
  return normalizeCompareKey(term.term ?? "");
}

export function flashcardKey(card: { front?: string; back?: string }): string {
  return normalizeCompareKey(card.front ?? "");
}

export function quizKey(question: { question?: string }): string {
  return normalizeCompareKey(question.question ?? "");
}
