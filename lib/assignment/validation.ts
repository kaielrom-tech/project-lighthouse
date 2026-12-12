import type {
  AssignmentStatus,
  AssignmentType,
  RequiredActivities,
} from "./types";

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const TITLE_MAX = 120;
const INSTRUCTIONS_MAX = 2000;
const DESCRIPTION_MAX = 500;

const ASSIGNMENT_TYPES: AssignmentType[] = [
  "quiz",
  "flashcards",
  "study_set",
  "ai_tutor",
  "short_answer",
  "game",
  "practice",
];

export function isAssignmentType(value: unknown): value is AssignmentType {
  return (
    typeof value === "string" &&
    (ASSIGNMENT_TYPES as string[]).includes(value)
  );
}

function normalizeText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ");
}

export type CreateAssignmentInput = {
  assignmentType: AssignmentType;
  title: string;
  description: string | null;
  instructions: string | null;
  dueAt: string | null;
  allowRetry: boolean;
  maxAttempts: number | null;
  status: Extract<AssignmentStatus, "draft" | "published">;
  starterPrompt: string | null;
  requiredActivities: RequiredActivities;
  /** Snapshot payload for classroom_content */
  contentPayload: Record<string, unknown>;
  contentTitle: string;
  sourceLocalId: string | null;
};

export function validateCreateAssignmentInput(
  input: unknown,
): ValidationResult<CreateAssignmentInput> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid assignment data." };
  }

  const body = input as Record<string, unknown>;

  if (!isAssignmentType(body.assignmentType)) {
    return { ok: false, error: "Choose a valid assignment type." };
  }

  const title = normalizeText(body.title);
  if (!title || title.length > TITLE_MAX) {
    return {
      ok: false,
      error: `Title must be between 1 and ${TITLE_MAX} characters.`,
    };
  }

  const description = normalizeText(body.description);
  if (description.length > DESCRIPTION_MAX) {
    return {
      ok: false,
      error: `Description must be at most ${DESCRIPTION_MAX} characters.`,
    };
  }

  const instructions = normalizeText(body.instructions);
  if (instructions.length > INSTRUCTIONS_MAX) {
    return {
      ok: false,
      error: `Instructions must be at most ${INSTRUCTIONS_MAX} characters.`,
    };
  }

  let dueAt: string | null = null;
  if (body.dueAt != null && body.dueAt !== "") {
    if (typeof body.dueAt !== "string") {
      return { ok: false, error: "Invalid due date." };
    }
    const parsed = new Date(body.dueAt);
    if (Number.isNaN(parsed.getTime())) {
      return { ok: false, error: "Invalid due date." };
    }
    dueAt = parsed.toISOString();
  }

  const status =
    body.status === "published" ? "published" : ("draft" as const);

  const allowRetry = body.allowRetry !== false;

  let maxAttempts: number | null = null;
  if (body.maxAttempts != null && body.maxAttempts !== "") {
    const n =
      typeof body.maxAttempts === "number"
        ? body.maxAttempts
        : Number(body.maxAttempts);
    if (!Number.isInteger(n) || n < 1 || n > 20) {
      return {
        ok: false,
        error: "Attempts allowed must be a whole number from 1 to 20.",
      };
    }
    maxAttempts = n;
  }

  const starterPrompt =
    typeof body.starterPrompt === "string"
      ? body.starterPrompt.trim().slice(0, 2000) || null
      : null;

  const requiredActivities: RequiredActivities =
    body.requiredActivities && typeof body.requiredActivities === "object"
      ? (body.requiredActivities as RequiredActivities)
      : {};

  const contentPayload =
    body.contentPayload && typeof body.contentPayload === "object"
      ? (body.contentPayload as Record<string, unknown>)
      : {};

  const contentTitle =
    normalizeText(body.contentTitle) || title;

  if (body.assignmentType === "quiz") {
    const questions = contentPayload.quizQuestions;
    if (!Array.isArray(questions) || questions.length === 0) {
      return {
        ok: false,
        error: "Add at least one quiz question before saving.",
      };
    }
  }

  if (body.assignmentType === "flashcards") {
    const cards = contentPayload.flashcards;
    if (!Array.isArray(cards) || cards.length === 0) {
      return {
        ok: false,
        error: "Add at least one flashcard before saving.",
      };
    }
  }

  if (body.assignmentType === "study_set") {
    const hasContent =
      (Array.isArray(contentPayload.vocabulary) &&
        contentPayload.vocabulary.length > 0) ||
      (Array.isArray(contentPayload.keyDefinitions) &&
        contentPayload.keyDefinitions.length > 0) ||
      (Array.isArray(contentPayload.flashcards) &&
        contentPayload.flashcards.length > 0) ||
      (Array.isArray(contentPayload.quizQuestions) &&
        contentPayload.quizQuestions.length > 0);
    if (!hasContent) {
      return {
        ok: false,
        error: "Select a Study Set with content before saving.",
      };
    }
  }

  const sourceLocalId =
    typeof body.sourceLocalId === "string" && body.sourceLocalId.trim()
      ? body.sourceLocalId.trim().slice(0, 120)
      : null;

  if (body.assignmentType === "short_answer") {
    if (!instructions) {
      return {
        ok: false,
        error: "Enter a written prompt/instructions for students.",
      };
    }
  }

  if (body.assignmentType === "game") {
    const definition = contentPayload.gameDefinition;
    const questions = contentPayload.quizQuestions;
    if (
      (!definition || typeof definition !== "object") &&
      (!Array.isArray(questions) || questions.length === 0) &&
      !instructions
    ) {
      return {
        ok: false,
        error: "Add game material, quiz questions, or instructions.",
      };
    }
  }

  if (body.assignmentType === "practice") {
    const questions = contentPayload.quizQuestions;
    if ((!Array.isArray(questions) || questions.length === 0) && !instructions) {
      return {
        ok: false,
        error: "Add practice questions or instructions.",
      };
    }
  }

  if (body.assignmentType === "ai_tutor") {
    if (!instructions && !starterPrompt) {
      return {
        ok: false,
        error: "Add instructions or a starter prompt for the Tutor task.",
      };
    }
  }

  return {
    ok: true,
    data: {
      assignmentType: body.assignmentType,
      title,
      description: description || null,
      instructions: instructions || null,
      dueAt,
      allowRetry,
      maxAttempts,
      status,
      starterPrompt,
      requiredActivities,
      contentPayload,
      contentTitle,
      sourceLocalId,
    },
  };
}
