import type {
  CoachCategory,
  CoachGoalStatus,
  CoachPriority,
  CoachTaskStatus,
} from "./types";

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const TITLE_MAX = 160;
const DESC_MAX = 2000;

const PRIORITIES: CoachPriority[] = ["low", "medium", "high"];
const CATEGORIES: CoachCategory[] = ["school", "personal", "sports", "other"];
const TASK_STATUSES: CoachTaskStatus[] = ["todo", "in_progress", "completed"];
const GOAL_STATUSES: CoachGoalStatus[] = ["active", "completed", "paused"];

function normalizeText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ");
}

function isPriority(value: unknown): value is CoachPriority {
  return typeof value === "string" && (PRIORITIES as string[]).includes(value);
}

function isCategory(value: unknown): value is CoachCategory {
  return typeof value === "string" && (CATEGORIES as string[]).includes(value);
}

function isTaskStatus(value: unknown): value is CoachTaskStatus {
  return (
    typeof value === "string" && (TASK_STATUSES as string[]).includes(value)
  );
}

function isGoalStatus(value: unknown): value is CoachGoalStatus {
  return (
    typeof value === "string" && (GOAL_STATUSES as string[]).includes(value)
  );
}

function parseOptionalDueAt(value: unknown): ValidationResult<string | null> {
  if (value == null || value === "") return { ok: true, data: null };
  if (typeof value !== "string") {
    return { ok: false, error: "Invalid due date." };
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, error: "Invalid due date." };
  }
  return { ok: true, data: parsed.toISOString() };
}

function parseOptionalDate(value: unknown): ValidationResult<string | null> {
  if (value == null || value === "") return { ok: true, data: null };
  if (typeof value !== "string") {
    return { ok: false, error: "Invalid date." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { ok: false, error: "Date must be YYYY-MM-DD." };
  }
  return { ok: true, data: value };
}

function parseOptionalMinutes(
  value: unknown,
): ValidationResult<number | null> {
  if (value == null || value === "") return { ok: true, data: null };
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 1440) {
    return {
      ok: false,
      error: "Estimated duration must be between 1 and 1440 minutes.",
    };
  }
  return { ok: true, data: n };
}

function parseDaysOfWeek(value: unknown): ValidationResult<number[]> {
  if (!Array.isArray(value) || value.length === 0) {
    return { ok: false, error: "Choose at least one day of the week." };
  }
  const days: number[] = [];
  for (const item of value) {
    const n = typeof item === "number" ? item : Number(item);
    if (!Number.isInteger(n) || n < 0 || n > 6) {
      return { ok: false, error: "Invalid day of week." };
    }
    if (!days.includes(n)) days.push(n);
  }
  days.sort((a, b) => a - b);
  return { ok: true, data: days };
}

function parsePreferredTime(
  value: unknown,
): ValidationResult<string | null> {
  if (value == null || value === "") return { ok: true, data: null };
  if (typeof value !== "string") {
    return { ok: false, error: "Invalid preferred time." };
  }
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(value)) {
    return { ok: false, error: "Preferred time must be HH:MM." };
  }
  return { ok: true, data: value.length === 5 ? `${value}:00` : value };
}

/** YYYY-MM-DD local calendar day from client. */
export function parseLocalDate(value: unknown): ValidationResult<string> {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { ok: false, error: "Provide today's date as YYYY-MM-DD." };
  }
  return { ok: true, data: value };
}

export type TaskInput = {
  title: string;
  description: string | null;
  dueAt: string | null;
  priority: CoachPriority;
  estimatedMinutes: number | null;
  category: CoachCategory;
  status: CoachTaskStatus;
};

export function validateTaskInput(
  input: unknown,
  partial = false,
): ValidationResult<Partial<TaskInput> & { title?: string }> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid task data." };
  }
  const body = input as Record<string, unknown>;
  const result: Partial<TaskInput> = {};

  if (!partial || body.title !== undefined) {
    const title = normalizeText(body.title);
    if (!title || title.length > TITLE_MAX) {
      return {
        ok: false,
        error: `Title must be between 1 and ${TITLE_MAX} characters.`,
      };
    }
    result.title = title;
  }

  if (!partial || body.description !== undefined) {
    const description = normalizeText(body.description);
    if (description.length > DESC_MAX) {
      return {
        ok: false,
        error: `Description must be at most ${DESC_MAX} characters.`,
      };
    }
    result.description = description || null;
  }

  if (!partial || body.dueAt !== undefined) {
    const due = parseOptionalDueAt(body.dueAt);
    if (!due.ok) return due;
    result.dueAt = due.data;
  }

  if (!partial || body.priority !== undefined) {
    if (!isPriority(body.priority)) {
      return { ok: false, error: "Choose a valid priority." };
    }
    result.priority = body.priority;
  }

  if (!partial || body.estimatedMinutes !== undefined) {
    const mins = parseOptionalMinutes(body.estimatedMinutes);
    if (!mins.ok) return mins;
    result.estimatedMinutes = mins.data;
  }

  if (!partial || body.category !== undefined) {
    if (!isCategory(body.category)) {
      return { ok: false, error: "Choose a valid category." };
    }
    result.category = body.category;
  }

  if (!partial || body.status !== undefined) {
    if (!isTaskStatus(body.status)) {
      return { ok: false, error: "Choose a valid status." };
    }
    result.status = body.status;
  }

  if (!partial) {
    return {
      ok: true,
      data: {
        title: result.title!,
        description: result.description ?? null,
        dueAt: result.dueAt ?? null,
        priority: result.priority ?? "medium",
        estimatedMinutes: result.estimatedMinutes ?? null,
        category: result.category ?? "personal",
        status: result.status ?? "todo",
      },
    };
  }

  return { ok: true, data: result };
}

export type GoalInput = {
  title: string;
  description: string | null;
  category: CoachCategory;
  targetDate: string | null;
  status: CoachGoalStatus;
  progress: number;
};

export function validateGoalInput(
  input: unknown,
  partial = false,
): ValidationResult<Partial<GoalInput> & { title?: string }> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid goal data." };
  }
  const body = input as Record<string, unknown>;
  const result: Partial<GoalInput> = {};

  if (!partial || body.title !== undefined) {
    const title = normalizeText(body.title);
    if (!title || title.length > TITLE_MAX) {
      return {
        ok: false,
        error: `Title must be between 1 and ${TITLE_MAX} characters.`,
      };
    }
    result.title = title;
  }

  if (!partial || body.description !== undefined) {
    const description = normalizeText(body.description);
    if (description.length > DESC_MAX) {
      return {
        ok: false,
        error: `Description must be at most ${DESC_MAX} characters.`,
      };
    }
    result.description = description || null;
  }

  if (!partial || body.category !== undefined) {
    if (!isCategory(body.category)) {
      return { ok: false, error: "Choose a valid category." };
    }
    result.category = body.category;
  }

  if (!partial || body.targetDate !== undefined) {
    const date = parseOptionalDate(body.targetDate);
    if (!date.ok) return date;
    result.targetDate = date.data;
  }

  if (!partial || body.status !== undefined) {
    if (!isGoalStatus(body.status)) {
      return { ok: false, error: "Choose a valid status." };
    }
    result.status = body.status;
  }

  if (!partial || body.progress !== undefined) {
    const n =
      typeof body.progress === "number"
        ? body.progress
        : Number(body.progress ?? 0);
    if (!Number.isInteger(n) || n < 0 || n > 100) {
      return { ok: false, error: "Progress must be 0–100." };
    }
    result.progress = n;
  }

  if (!partial) {
    return {
      ok: true,
      data: {
        title: result.title!,
        description: result.description ?? null,
        category: result.category ?? "personal",
        targetDate: result.targetDate ?? null,
        status: result.status ?? "active",
        progress: result.progress ?? 0,
      },
    };
  }

  return { ok: true, data: result };
}

export function validateMilestoneTitle(
  input: unknown,
): ValidationResult<{ title: string }> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid milestone data." };
  }
  const title = normalizeText((input as Record<string, unknown>).title);
  if (!title || title.length > TITLE_MAX) {
    return {
      ok: false,
      error: `Milestone title must be between 1 and ${TITLE_MAX} characters.`,
    };
  }
  return { ok: true, data: { title } };
}

export type RoutineInput = {
  name: string;
  description: string | null;
  daysOfWeek: number[];
  preferredTime: string | null;
  category: CoachCategory;
  active: boolean;
};

export function validateRoutineInput(
  input: unknown,
  partial = false,
): ValidationResult<Partial<RoutineInput> & { name?: string }> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid routine data." };
  }
  const body = input as Record<string, unknown>;
  const result: Partial<RoutineInput> = {};

  if (!partial || body.name !== undefined) {
    const name = normalizeText(body.name);
    if (!name || name.length > TITLE_MAX) {
      return {
        ok: false,
        error: `Name must be between 1 and ${TITLE_MAX} characters.`,
      };
    }
    result.name = name;
  }

  if (!partial || body.description !== undefined) {
    const description = normalizeText(body.description);
    if (description.length > DESC_MAX) {
      return {
        ok: false,
        error: `Description must be at most ${DESC_MAX} characters.`,
      };
    }
    result.description = description || null;
  }

  if (!partial || body.daysOfWeek !== undefined) {
    const days = parseDaysOfWeek(body.daysOfWeek);
    if (!days.ok) return days;
    result.daysOfWeek = days.data;
  }

  if (!partial || body.preferredTime !== undefined) {
    const time = parsePreferredTime(body.preferredTime);
    if (!time.ok) return time;
    result.preferredTime = time.data;
  }

  if (!partial || body.category !== undefined) {
    if (!isCategory(body.category)) {
      return { ok: false, error: "Choose a valid category." };
    }
    result.category = body.category;
  }

  if (!partial || body.active !== undefined) {
    result.active = body.active !== false;
  }

  if (!partial) {
    return {
      ok: true,
      data: {
        name: result.name!,
        description: result.description ?? null,
        daysOfWeek: result.daysOfWeek!,
        preferredTime: result.preferredTime ?? null,
        category: result.category ?? "personal",
        active: result.active ?? true,
      },
    };
  }

  return { ok: true, data: result };
}
