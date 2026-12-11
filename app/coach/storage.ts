import type { StudySet } from "../study/types";
import type { CoachStore, LearningActivity, LearningActivityType } from "./types";
import {
  createActivityId,
  emptyCoachStore,
  MAX_LEARNING_ACTIVITIES,
} from "./types";

export const COACH_STORAGE_KEY = "project-lighthouse.coach.v1";

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

const ACTIVITY_TYPES = new Set<LearningActivityType>([
  "flashcard-rating",
  "vocabulary-rating",
  "definition-rating",
  "quiz-completed",
  "quiz-retried",
  "study-set-created",
]);

function sanitizeActivity(value: unknown): LearningActivity | null {
  if (!isObject(value)) return null;
  const type = value.type;
  if (typeof type !== "string" || !ACTIVITY_TYPES.has(type as LearningActivityType)) {
    return null;
  }
  if (typeof value.studySetId !== "string" || !value.studySetId) return null;
  if (typeof value.subject !== "string") return null;
  if (typeof value.occurredAt !== "string" || !value.occurredAt) return null;
  const occurredAtMs = Date.parse(value.occurredAt);
  if (Number.isNaN(occurredAtMs)) return null;
  // Ignore future-dated activity (more than a few minutes of clock skew).
  if (occurredAtMs > Date.now() + 5 * 60 * 1000) return null;

  const subject = value.subject as LearningActivity["subject"];
  const validSubjects = new Set([
    "math",
    "reading",
    "writing",
    "science",
    "history",
    "general",
  ]);
  if (!validSubjects.has(subject)) return null;

  return {
    id:
      typeof value.id === "string" && value.id
        ? value.id
        : createActivityId(),
    studySetId: value.studySetId,
    studySetTitle:
      typeof value.studySetTitle === "string"
        ? value.studySetTitle.slice(0, 120)
        : undefined,
    subject,
    type: type as LearningActivityType,
    occurredAt: new Date(occurredAtMs).toISOString(),
    itemCount:
      typeof value.itemCount === "number" && value.itemCount > 0
        ? Math.min(Math.round(value.itemCount), 500)
        : undefined,
    quizPercentage:
      typeof value.quizPercentage === "number" &&
      Number.isFinite(value.quizPercentage)
        ? Math.max(0, Math.min(100, Math.round(value.quizPercentage)))
        : undefined,
    quizAttemptId:
      typeof value.quizAttemptId === "string"
        ? value.quizAttemptId
        : undefined,
  };
}

export function sanitizeCoachStore(value: unknown): CoachStore {
  if (!isObject(value)) return emptyCoachStore();
  const activities = Array.isArray(value.activities)
    ? value.activities
        .map(sanitizeActivity)
        .filter((item): item is LearningActivity => Boolean(item))
        .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
        .slice(-MAX_LEARNING_ACTIVITIES)
    : [];

  return {
    version: 1,
    activities,
    backfilledFromStudySets: Boolean(value.backfilledFromStudySets),
  };
}

export function loadCoachStore(): CoachStore {
  if (typeof window === "undefined") return emptyCoachStore();
  try {
    const raw = window.localStorage.getItem(COACH_STORAGE_KEY);
    if (!raw) return emptyCoachStore();
    return sanitizeCoachStore(JSON.parse(raw));
  } catch {
    return emptyCoachStore();
  }
}

export function saveCoachStore(store: CoachStore): void {
  if (typeof window === "undefined") return;
  try {
    const sanitized = sanitizeCoachStore(store);
    window.localStorage.setItem(
      COACH_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        activities: sanitized.activities.slice(-MAX_LEARNING_ACTIVITIES),
        backfilledFromStudySets: sanitized.backfilledFromStudySets,
      })
    );
  } catch {
    // Ignore quota / private-mode failures.
  }
}

const RATING_MERGE_MS = 15 * 60 * 1000;

/**
 * Append or merge a meaningful activity.
 * Rating events for the same study set + type within 15 minutes are merged
 * so every card flip rating does not create a separate row.
 */
export function appendLearningActivity(
  store: CoachStore,
  activity: Omit<LearningActivity, "id"> & { id?: string }
): CoachStore {
  const next: LearningActivity = {
    ...activity,
    id: activity.id ?? createActivityId(),
  };
  const sanitized = sanitizeActivity(next);
  if (!sanitized) return store;

  const activities = [...store.activities];
  const isRating =
    sanitized.type === "flashcard-rating" ||
    sanitized.type === "vocabulary-rating" ||
    sanitized.type === "definition-rating";

  if (isRating) {
    const last = activities[activities.length - 1];
    if (
      last &&
      last.type === sanitized.type &&
      last.studySetId === sanitized.studySetId &&
      Math.abs(
        Date.parse(sanitized.occurredAt) - Date.parse(last.occurredAt)
      ) <= RATING_MERGE_MS
    ) {
      activities[activities.length - 1] = {
        ...last,
        occurredAt: sanitized.occurredAt,
        itemCount: (last.itemCount ?? 1) + (sanitized.itemCount ?? 1),
        studySetTitle: sanitized.studySetTitle ?? last.studySetTitle,
      };
      return {
        ...store,
        activities: activities.slice(-MAX_LEARNING_ACTIVITIES),
      };
    }
  }

  // Deduplicate quiz activities by attempt id.
  if (
    sanitized.quizAttemptId &&
    activities.some((item) => item.quizAttemptId === sanitized.quizAttemptId)
  ) {
    return store;
  }

  activities.push(sanitized);
  return {
    ...store,
    activities: activities.slice(-MAX_LEARNING_ACTIVITIES),
  };
}

/** One-time reconstruction from existing Study Set ratings and quiz attempts. */
export function backfillActivitiesFromStudySets(
  store: CoachStore,
  studySets: StudySet[]
): CoachStore {
  if (store.backfilledFromStudySets) return store;

  let next = { ...store, activities: [...store.activities] };

  for (const set of studySets) {
    next = appendLearningActivity(next, {
      studySetId: set.id,
      studySetTitle: set.title,
      subject: set.subject,
      type: "study-set-created",
      occurredAt: set.createdAt,
    });

    for (const [type, map] of [
      ["flashcard-rating", set.itemProgress?.flashcards ?? {}] as const,
      ["vocabulary-rating", set.itemProgress?.vocabulary ?? {}] as const,
      ["definition-rating", set.itemProgress?.keyDefinitions ?? {}] as const,
    ]) {
      const entries = Object.values(map);
      // Group by calendar day so backfill stays readable.
      const byDay = new Map<string, { count: number; latest: string }>();
      for (const entry of entries) {
        const ms = Date.parse(entry.reviewedAt);
        if (Number.isNaN(ms) || ms > Date.now() + 5 * 60 * 1000) continue;
        const day = toLocalDayKey(new Date(ms));
        const existing = byDay.get(day);
        if (!existing) {
          byDay.set(day, { count: 1, latest: entry.reviewedAt });
        } else {
          byDay.set(day, {
            count: existing.count + 1,
            latest:
              entry.reviewedAt > existing.latest
                ? entry.reviewedAt
                : existing.latest,
          });
        }
      }
      for (const group of byDay.values()) {
        next = appendLearningActivity(next, {
          studySetId: set.id,
          studySetTitle: set.title,
          subject: set.subject,
          type,
          occurredAt: group.latest,
          itemCount: group.count,
        });
      }
    }

    for (const attempt of set.quizAttempts ?? []) {
      next = appendLearningActivity(next, {
        studySetId: set.id,
        studySetTitle: set.title,
        subject: set.subject,
        type: attempt.mode === "missed" ? "quiz-retried" : "quiz-completed",
        occurredAt: attempt.completedAt,
        quizPercentage: attempt.percentage,
        quizAttemptId: attempt.id,
        itemCount: attempt.questionIds.length,
      });
    }
  }

  return {
    ...next,
    backfilledFromStudySets: true,
  };
}

export function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
