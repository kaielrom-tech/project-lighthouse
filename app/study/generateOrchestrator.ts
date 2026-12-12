"use client";

import {
  GENERATION_API_MAX_RETRIES,
  GENERATION_BATCH_SIZE,
  GENERATION_REPLACEMENT_MAX_ATTEMPTS,
  maxOpenAiCallsForCount,
  resolveStudyCount,
  type StudyCountValue,
} from "@/lib/study/limits";
import {
  flashcardKey,
  isDuplicateAgainstKeys,
  quizKey,
  termKey,
} from "@/lib/study/dedupe";
import type {
  ExplanationStyle,
  Flashcard,
  Grade,
  QuizQuestion,
  SourceType,
  StudyTerm,
  Subject,
} from "./types";

export type GenerateProgress = {
  phase: "starting" | "generating" | "finishing";
  kind: "vocabulary" | "keyDefinitions" | "flashcards" | "quiz" | "overall";
  label: string;
  /** Monotonic job-level accepted unique items (never decreases). */
  current: number;
  total: number;
  generationId: string;
};

export type OrchestratorCounts = {
  vocabulary: StudyCountValue;
  keyDefinitions: StudyCountValue;
  flashcards: StudyCountValue;
  quiz: StudyCountValue;
};

export type OrchestratorInclude = {
  vocabulary: boolean;
  keyDefinitions: boolean;
  flashcards: boolean;
  quiz: boolean;
};

export type OrchestratorResult = {
  title: string;
  vocabulary: StudyTerm[];
  keyDefinitions: StudyTerm[];
  flashcards: Flashcard[];
  quizQuestions: QuizQuestion[];
  warnings: string[];
  generationId: string;
};

/** Privacy-safe per-call trace (no source/secrets). */
export type GenerationCallTrace = {
  generationId: string;
  batchNumber: number;
  targetTotal: number;
  requestedNewCount: number;
  rawReturned: number;
  validReturned: number;
  duplicatesRemoved: number;
  acceptedNew: number;
  cumulativeAccepted: number;
  apiAttempt: number;
  replacementAttempt: number;
  reason: string;
  openaiCallIndex: number;
};

type ExistingPayload = {
  vocabulary?: Array<{ term: string; definition?: string }>;
  keyDefinitions?: Array<{ term: string; definition?: string }>;
  flashcards?: Array<{ front: string; back?: string }>;
  quizQuestions?: Array<{ question: string }>;
};

type Kind = "vocabulary" | "keyDefinitions" | "flashcards" | "quiz";

type GenerateApiResult = {
  title?: string;
  vocabulary?: StudyTerm[];
  keyDefinitions?: StudyTerm[];
  flashcards?: Flashcard[];
  quizQuestions?: QuizQuestion[];
  warnings?: string[];
  error?: string;
  filterReason?: string;
  diagnostics?: {
    validatedCounts?: {
      vocabulary?: number;
      keyDefinitions?: number;
      flashcards?: number;
      quiz?: number;
    };
    afterExistingFilterCounts?: {
      vocabulary?: number;
      keyDefinitions?: number;
      flashcards?: number;
      quiz?: number;
    };
    droppedAsExistingDuplicates?: {
      vocabulary?: number;
      keyDefinitions?: number;
      flashcards?: number;
      quiz?: number;
    };
  };
};

export function createGenerationId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `gen-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function kindLabel(kind: Kind): string {
  switch (kind) {
    case "vocabulary":
      return "vocabulary";
    case "keyDefinitions":
      return "key definitions";
    case "flashcards":
      return "flashcards";
    case "quiz":
      return "questions";
  }
}

function isTransientGenerateError(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("empty response") ||
    m.includes("not valid json") ||
    m.includes("timed out") ||
    m.includes("timeout") ||
    m.includes("rate limit") ||
    m.includes("429") ||
    m.includes("503") ||
    m.includes("502") ||
    m.includes("network") ||
    m.includes("fetch failed") ||
    m.includes("could not be turned into")
  );
}

function logCallTrace(trace: GenerationCallTrace): void {
  console.info("[study/orchestrator]", JSON.stringify(trace));
}

async function postGenerate(body: {
  sourceType: SourceType;
  sourceText: string;
  subject: Subject;
  grade: Grade;
  explanationStyle: ExplanationStyle;
  include: OrchestratorInclude;
  counts: Record<string, number>;
  quizTypes?: {
    multipleChoice: boolean;
    trueFalse: boolean;
    shortAnswer: boolean;
  };
  existingContent?: ExistingPayload;
  file?: File | null;
  files?: File[] | null;
  generationId: string;
  batchNumber: number;
}): Promise<GenerateApiResult> {
  const meta = {
    generationId: body.generationId,
    batchNumber: body.batchNumber,
  };

  let response: Response;
  const uploadFiles =
    body.files && body.files.length > 0
      ? body.files
      : body.file
        ? [body.file]
        : [];
  if (uploadFiles.length > 0) {
    const formData = new FormData();
    formData.append("sourceType", body.sourceType);
    formData.append("sourceText", body.sourceText);
    formData.append("subject", body.subject);
    formData.append("grade", body.grade);
    formData.append("explanationStyle", body.explanationStyle);
    formData.append("include", JSON.stringify(body.include));
    formData.append("counts", JSON.stringify(body.counts));
    formData.append("generationMeta", JSON.stringify(meta));
    if (body.quizTypes) {
      formData.append("quizTypes", JSON.stringify(body.quizTypes));
    }
    if (body.existingContent) {
      formData.append(
        "existingContent",
        JSON.stringify(body.existingContent),
      );
    }
    for (const upload of uploadFiles) {
      formData.append("attachment", upload, upload.name);
    }
    formData.append("attachmentFilename", uploadFiles[0]!.name);
    formData.append(
      "attachmentMimeType",
      uploadFiles[0]!.type || "application/pdf",
    );
    response = await fetch("/api/study/generate", {
      method: "POST",
      headers: {
        "x-generation-id": body.generationId,
        "x-batch-number": String(body.batchNumber),
      },
      body: formData,
    });
  } else {
    response = await fetch("/api/study/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-generation-id": body.generationId,
        "x-batch-number": String(body.batchNumber),
      },
      body: JSON.stringify({
        sourceType: body.sourceType,
        sourceText: body.sourceText,
        subject: body.subject,
        grade: body.grade,
        explanationStyle: body.explanationStyle,
        include: body.include,
        counts: body.counts,
        quizTypes: body.quizTypes,
        existingContent: body.existingContent,
        generationMeta: meta,
      }),
    });
  }

  const data = (await response.json()) as GenerateApiResult;
  if (!response.ok) {
    throw new Error(data.error ?? "Could not generate study content.");
  }
  return data;
}

function mergeTerms(
  existing: StudyTerm[],
  incoming: StudyTerm[],
): StudyTerm[] {
  const keys = existing.map((t) => termKey(t));
  const next = [...existing];
  for (const item of incoming) {
    const key = termKey(item);
    if (isDuplicateAgainstKeys(key, keys, "strong")) continue;
    keys.push(key);
    next.push(item);
  }
  return next;
}

function mergeFlashcards(
  existing: Flashcard[],
  incoming: Flashcard[],
): Flashcard[] {
  const keys = existing.map((c) => flashcardKey(c));
  const next = [...existing];
  for (const item of incoming) {
    const key = flashcardKey(item);
    if (isDuplicateAgainstKeys(key, keys, "strong")) continue;
    keys.push(key);
    next.push(item);
  }
  return next;
}

function mergeQuiz(
  existing: QuizQuestion[],
  incoming: QuizQuestion[],
): QuizQuestion[] {
  const keys = existing.map((q) => quizKey(q));
  const next = [...existing];
  for (const item of incoming) {
    const key = quizKey(item);
    if (isDuplicateAgainstKeys(key, keys, "strong")) continue;
    keys.push(key);
    next.push(item);
  }
  return next;
}

function pickIncoming(
  kind: Kind,
  data: GenerateApiResult,
): StudyTerm[] | Flashcard[] | QuizQuestion[] {
  if (kind === "vocabulary") return data.vocabulary ?? [];
  if (kind === "keyDefinitions") return data.keyDefinitions ?? [];
  if (kind === "flashcards") return data.flashcards ?? [];
  return data.quizQuestions ?? [];
}

function diagCount(
  data: GenerateApiResult,
  kind: Kind,
  field:
    | "validatedCounts"
    | "afterExistingFilterCounts"
    | "droppedAsExistingDuplicates",
): number {
  const block = data.diagnostics?.[field];
  if (!block) return 0;
  if (kind === "vocabulary") return block.vocabulary ?? 0;
  if (kind === "keyDefinitions") return block.keyDefinitions ?? 0;
  if (kind === "flashcards") return block.flashcards ?? 0;
  return block.quiz ?? 0;
}

type KindProgressEvent = {
  kind: Kind;
  accepted: number;
  target: number;
  retrying?: boolean;
  finishing?: boolean;
};

/**
 * Remaining-driven generation for ONE content kind.
 * Progress labels are owned by the parent job (not here).
 */
async function generateKindBatches(options: {
  generationId: string;
  kind: Kind;
  target: number;
  seed: StudyTerm[] | Flashcard[] | QuizQuestion[];
  base: {
    sourceType: SourceType;
    sourceText: string;
    subject: Subject;
    grade: Grade;
    explanationStyle: ExplanationStyle;
    quizTypes?: {
      multipleChoice: boolean;
      trueFalse: boolean;
      shortAnswer: boolean;
    };
    file?: File | null;
    files?: File[] | null;
  };
  onKindProgress?: (event: KindProgressEvent) => void;
}): Promise<{
  items: StudyTerm[] | Flashcard[] | QuizQuestion[];
  title: string;
  warnings: string[];
  traces: GenerationCallTrace[];
  openaiCalls: number;
}> {
  const { generationId, kind, target, base, onKindProgress } = options;
  let items = [...options.seed] as StudyTerm[] & Flashcard[] & QuizQuestion[];
  const warnings: string[] = [];
  const traces: GenerationCallTrace[] = [];
  let title = "";
  const startingCount = items.length;
  const missingAtStart = Math.max(0, target - startingCount);
  const maxCalls = maxOpenAiCallsForCount(missingAtStart);

  let openaiCallIndex = 0;
  let batchNumber = 0;
  let replacementAttempts = 0;
  let lastError: Error | null = null;

  const emitProgress = (opts?: { retrying?: boolean; finishing?: boolean }) => {
    onKindProgress?.({
      kind,
      accepted: Math.min(items.length, target),
      target,
      retrying: opts?.retrying,
      finishing: opts?.finishing,
    });
  };

  emitProgress();

  while (items.length < target && openaiCallIndex < maxCalls) {
    const remaining = target - items.length;
    const requestCount = Math.min(GENERATION_BATCH_SIZE, remaining);
    if (requestCount <= 0) break;

    batchNumber += 1;
    const include: OrchestratorInclude = {
      vocabulary: kind === "vocabulary",
      keyDefinitions: kind === "keyDefinitions",
      flashcards: kind === "flashcards",
      quiz: kind === "quiz",
    };
    const counts = {
      vocabulary: kind === "vocabulary" ? requestCount : 0,
      keyDefinitions: kind === "keyDefinitions" ? requestCount : 0,
      flashcards: kind === "flashcards" ? requestCount : 0,
      quiz: kind === "quiz" ? requestCount : 0,
    };
    const existingContent: ExistingPayload = {
      vocabulary:
        kind === "vocabulary"
          ? (items as StudyTerm[]).map((t) => ({
              term: t.term,
              definition: t.definition,
            }))
          : undefined,
      keyDefinitions:
        kind === "keyDefinitions"
          ? (items as StudyTerm[]).map((t) => ({
              term: t.term,
              definition: t.definition,
            }))
          : undefined,
      flashcards:
        kind === "flashcards"
          ? (items as Flashcard[]).map((c) => ({
              front: c.front,
              back: c.back,
            }))
          : undefined,
      quizQuestions:
        kind === "quiz"
          ? (items as QuizQuestion[]).map((q) => ({ question: q.question }))
          : undefined,
    };

    let acceptedThisLogicalBatch = 0;
    let apiAttempt = 0;
    let logicalDone = false;

    while (
      !logicalDone &&
      apiAttempt <= GENERATION_API_MAX_RETRIES &&
      openaiCallIndex < maxCalls
    ) {
      apiAttempt += 1;
      openaiCallIndex += 1;
      const before = items.length;

      emitProgress({ retrying: apiAttempt > 1 || replacementAttempts > 0 });

      try {
        const data = await postGenerate({
          ...base,
          include,
          counts,
          existingContent,
          quizTypes: kind === "quiz" ? base.quizTypes : undefined,
          generationId,
          batchNumber,
        });
        if (data.title) title = data.title;
        if (Array.isArray(data.warnings)) warnings.push(...data.warnings);

        const incoming = pickIncoming(kind, data);
        const rawReturned =
          diagCount(data, kind, "validatedCounts") || incoming.length;
        const afterFilter =
          diagCount(data, kind, "afterExistingFilterCounts") ||
          incoming.length;
        const duplicatesRemoved =
          diagCount(data, kind, "droppedAsExistingDuplicates") ||
          Math.max(0, rawReturned - afterFilter);

        if (kind === "vocabulary" || kind === "keyDefinitions") {
          items = mergeTerms(
            items as StudyTerm[],
            incoming as StudyTerm[],
          ) as typeof items;
        } else if (kind === "flashcards") {
          items = mergeFlashcards(
            items as Flashcard[],
            incoming as Flashcard[],
          ) as typeof items;
        } else {
          items = mergeQuiz(
            items as QuizQuestion[],
            incoming as QuizQuestion[],
          ) as typeof items;
        }

        if (items.length > target) {
          items = items.slice(0, target) as typeof items;
        }

        const acceptedNew = items.length - before;
        acceptedThisLogicalBatch += acceptedNew;

        const reason =
          acceptedNew > 0
            ? "accepted"
            : data.filterReason === "all_existing_duplicates"
              ? "all_duplicates"
              : incoming.length === 0
                ? "empty_payload"
                : "no_new_after_merge";

        const trace: GenerationCallTrace = {
          generationId,
          batchNumber,
          targetTotal: target,
          requestedNewCount: requestCount,
          rawReturned,
          validReturned: afterFilter,
          duplicatesRemoved,
          acceptedNew,
          cumulativeAccepted: items.length,
          apiAttempt,
          replacementAttempt: replacementAttempts,
          reason,
          openaiCallIndex,
        };
        traces.push(trace);
        logCallTrace(trace);
        emitProgress();
        logicalDone = true;
      } catch (error) {
        lastError =
          error instanceof Error ? error : new Error("Generation failed.");
        const transient = isTransientGenerateError(lastError.message);
        const trace: GenerationCallTrace = {
          generationId,
          batchNumber,
          targetTotal: target,
          requestedNewCount: requestCount,
          rawReturned: 0,
          validReturned: 0,
          duplicatesRemoved: 0,
          acceptedNew: 0,
          cumulativeAccepted: items.length,
          apiAttempt,
          replacementAttempt: replacementAttempts,
          reason: transient
            ? `api_error_transient:${lastError.message.slice(0, 80)}`
            : `api_error:${lastError.message.slice(0, 80)}`,
          openaiCallIndex,
        };
        traces.push(trace);
        logCallTrace(trace);
        emitProgress({ retrying: true });

        if (!transient || apiAttempt > GENERATION_API_MAX_RETRIES) {
          logicalDone = true;
        }
      }
    }

    if (items.length >= target) break;

    if (acceptedThisLogicalBatch === 0) {
      replacementAttempts += 1;
      if (replacementAttempts >= GENERATION_REPLACEMENT_MAX_ATTEMPTS) {
        break;
      }
      continue;
    }
  }

  emitProgress({ finishing: true });

  if (items.length === startingCount && target > startingCount) {
    throw (
      lastError ??
      new Error(`Could not generate ${kindLabel(kind)}. Please try again.`)
    );
  }

  if (items.length < target) {
    warnings.push(
      `We created ${items.length} of ${target} ${kindLabel(kind)}. You can use Add More for the rest.`,
    );
  }

  console.info(
    "[study/orchestrator:kind-summary]",
    JSON.stringify({
      generationId,
      kind,
      target,
      accepted: items.length,
      openaiCalls: openaiCallIndex,
      maxCalls,
      replacementAttempts,
      batchCount: batchNumber,
    }),
  );

  return { items, title, warnings, traces, openaiCalls: openaiCallIndex };
}

/**
 * ONE top-level generation job per user click.
 * Frontend is the sole batching owner; each API call is a single OpenAI request.
 */
export async function generateStudyContentBatched(options: {
  sourceType: SourceType;
  sourceText: string;
  subject: Subject;
  grade: Grade;
  explanationStyle: ExplanationStyle;
  include: OrchestratorInclude;
  counts: OrchestratorCounts;
  quizTypes: {
    multipleChoice: boolean;
    trueFalse: boolean;
    shortAnswer: boolean;
  };
  file?: File | null;
  files?: File[] | null;
  existing?: {
    vocabulary?: StudyTerm[];
    keyDefinitions?: StudyTerm[];
    flashcards?: Flashcard[];
    quizQuestions?: QuizQuestion[];
  };
  generationId?: string;
  onProgress?: (progress: GenerateProgress) => void;
}): Promise<OrchestratorResult> {
  const {
    include,
    counts,
    sourceText,
    onProgress,
    existing,
    quizTypes,
    generationId: providedId,
    ...base
  } = options;

  const generationId = providedId ?? createGenerationId();

  const resolved = {
    vocabulary: include.vocabulary
      ? resolveStudyCount(counts.vocabulary, sourceText, 10)
      : 0,
    keyDefinitions: include.keyDefinitions
      ? resolveStudyCount(counts.keyDefinitions, sourceText, 10)
      : 0,
    flashcards: include.flashcards
      ? resolveStudyCount(counts.flashcards, sourceText, 10)
      : 0,
    quiz: include.quiz ? resolveStudyCount(counts.quiz, sourceText, 10) : 0,
  };

  let vocabulary = [...(existing?.vocabulary ?? [])];
  let keyDefinitions = [...(existing?.keyDefinitions ?? [])];
  let flashcards = [...(existing?.flashcards ?? [])];
  let quizQuestions = [...(existing?.quizQuestions ?? [])];

  // Job-level accepted counts — never decrease, never reset when a kind starts.
  const acceptedByKind: Record<Kind, number> = {
    vocabulary: Math.min(vocabulary.length, resolved.vocabulary),
    keyDefinitions: Math.min(keyDefinitions.length, resolved.keyDefinitions),
    flashcards: Math.min(flashcards.length, resolved.flashcards),
    quiz: Math.min(quizQuestions.length, resolved.quiz),
  };

  const overallTarget =
    resolved.vocabulary +
    resolved.keyDefinitions +
    resolved.flashcards +
    resolved.quiz;

  const quizOnly =
    include.quiz &&
    !include.vocabulary &&
    !include.keyDefinitions &&
    !include.flashcards;

  let progressHighWater = quizOnly
    ? acceptedByKind.quiz
    : acceptedByKind.vocabulary +
      acceptedByKind.keyDefinitions +
      acceptedByKind.flashcards +
      acceptedByKind.quiz;

  const reportJobProgress = (opts?: {
    kind?: Kind | "overall";
    retrying?: boolean;
    finishing?: boolean;
    starting?: boolean;
  }) => {
    const kindAcceptedSum =
      acceptedByKind.vocabulary +
      acceptedByKind.keyDefinitions +
      acceptedByKind.flashcards +
      acceptedByKind.quiz;

    const displayTotal = quizOnly ? resolved.quiz : overallTarget;
    const displayCurrent = quizOnly ? acceptedByKind.quiz : kindAcceptedSum;
    progressHighWater = Math.max(progressHighWater, displayCurrent);

    let label: string;
    if (opts?.starting) {
      label = "Building your study set...";
    } else if (opts?.finishing) {
      label = quizOnly ? "Finishing your quiz..." : "Finishing your study set...";
    } else if (opts?.retrying) {
      label = `Still working... ${progressHighWater} / ${displayTotal}`;
    } else if (quizOnly) {
      label =
        progressHighWater === 0
          ? "Generating questions..."
          : `Generating questions... ${progressHighWater} / ${displayTotal}`;
    } else if (opts?.kind === "quiz") {
      label = `Generating questions... ${acceptedByKind.quiz} / ${resolved.quiz} · set ${progressHighWater} / ${displayTotal}`;
    } else {
      label = `Building your study set... ${progressHighWater} / ${displayTotal}`;
    }

    onProgress?.({
      phase: opts?.finishing
        ? "finishing"
        : opts?.starting
          ? "starting"
          : "generating",
      kind: opts?.kind ?? "overall",
      label,
      current: progressHighWater,
      total: displayTotal,
      generationId,
    });
  };

  console.info(
    "[study/orchestrator:job-start]",
    JSON.stringify({
      generationId,
      targets: resolved,
      overallTarget,
      quizOnly,
    }),
  );

  reportJobProgress({ starting: true });

  let title = "";
  const warnings: string[] = [];
  const shared = {
    ...base,
    sourceText,
    quizTypes,
  };

  const runKind = async (kind: Kind, target: number, seed: typeof vocabulary | typeof flashcards | typeof quizQuestions) => {
    if (target <= seed.length) return seed;
    const result = await generateKindBatches({
      generationId,
      kind,
      target,
      seed,
      base: shared,
      onKindProgress: (event) => {
        acceptedByKind[event.kind] = event.accepted;
        reportJobProgress({
          kind: event.kind,
          retrying: event.retrying,
          finishing: event.finishing,
        });
      },
    });
    acceptedByKind[kind] = Math.min(result.items.length, target);
    reportJobProgress({ kind });
    if (result.title) title = result.title;
    warnings.push(...result.warnings);
    return result.items;
  };

  if (resolved.vocabulary > vocabulary.length) {
    vocabulary = (await runKind(
      "vocabulary",
      resolved.vocabulary,
      vocabulary,
    )) as StudyTerm[];
  }
  if (resolved.keyDefinitions > keyDefinitions.length) {
    keyDefinitions = (await runKind(
      "keyDefinitions",
      resolved.keyDefinitions,
      keyDefinitions,
    )) as StudyTerm[];
  }
  if (resolved.flashcards > flashcards.length) {
    flashcards = (await runKind(
      "flashcards",
      resolved.flashcards,
      flashcards,
    )) as Flashcard[];
  }
  if (resolved.quiz > quizQuestions.length) {
    quizQuestions = (await runKind(
      "quiz",
      resolved.quiz,
      quizQuestions,
    )) as QuizQuestion[];
  }

  reportJobProgress({ finishing: true });

  console.info(
    "[study/orchestrator:job-end]",
    JSON.stringify({
      generationId,
      accepted: {
        vocabulary: vocabulary.length,
        keyDefinitions: keyDefinitions.length,
        flashcards: flashcards.length,
        quiz: quizQuestions.length,
      },
      targets: resolved,
    }),
  );

  return {
    title,
    vocabulary,
    keyDefinitions,
    flashcards,
    quizQuestions,
    warnings,
    generationId,
  };
}
