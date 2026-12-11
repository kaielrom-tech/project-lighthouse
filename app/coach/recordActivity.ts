/**
 * Detect meaningful Study Set changes and turn them into LearningActivity entries.
 * Does not modify Study Set content or scores.
 */

import type { ItemProgress, StudySet } from "../study/types";
import type { CoachStore, LearningActivityType } from "./types";
import { appendLearningActivity } from "./storage";

function countNewOrChangedRatings(
  prev: Record<string, ItemProgress> | undefined,
  next: Record<string, ItemProgress> | undefined
): { count: number; latestAt: string | null } {
  const before = prev ?? {};
  const after = next ?? {};
  let count = 0;
  let latestAt: string | null = null;
  for (const [id, entry] of Object.entries(after)) {
    const prior = before[id];
    if (
      !prior ||
      prior.rating !== entry.rating ||
      prior.reviewedAt !== entry.reviewedAt
    ) {
      count += 1;
      if (!latestAt || entry.reviewedAt > latestAt) latestAt = entry.reviewedAt;
    }
  }
  return { count, latestAt };
}

export function recordActivitiesFromStudySetChange(
  store: CoachStore,
  previous: StudySet | null,
  next: StudySet
): CoachStore {
  let updated = store;

  if (!previous) {
    return appendLearningActivity(updated, {
      studySetId: next.id,
      studySetTitle: next.title,
      subject: next.subject,
      type: "study-set-created",
      occurredAt: next.createdAt || new Date().toISOString(),
    });
  }

  const ratingSections: Array<{
    type: LearningActivityType;
    prev: Record<string, ItemProgress> | undefined;
    curr: Record<string, ItemProgress> | undefined;
  }> = [
    {
      type: "flashcard-rating",
      prev: previous.itemProgress?.flashcards,
      curr: next.itemProgress?.flashcards,
    },
    {
      type: "vocabulary-rating",
      prev: previous.itemProgress?.vocabulary,
      curr: next.itemProgress?.vocabulary,
    },
    {
      type: "definition-rating",
      prev: previous.itemProgress?.keyDefinitions,
      curr: next.itemProgress?.keyDefinitions,
    },
  ];

  for (const section of ratingSections) {
    const { count, latestAt } = countNewOrChangedRatings(
      section.prev,
      section.curr
    );
    if (count > 0 && latestAt) {
      updated = appendLearningActivity(updated, {
        studySetId: next.id,
        studySetTitle: next.title,
        subject: next.subject,
        type: section.type,
        occurredAt: latestAt,
        itemCount: count,
      });
    }
  }

  const prevAttemptIds = new Set(
    (previous.quizAttempts ?? []).map((attempt) => attempt.id)
  );
  for (const attempt of next.quizAttempts ?? []) {
    if (prevAttemptIds.has(attempt.id)) continue;
    updated = appendLearningActivity(updated, {
      studySetId: next.id,
      studySetTitle: next.title,
      subject: next.subject,
      type: attempt.mode === "missed" ? "quiz-retried" : "quiz-completed",
      occurredAt: attempt.completedAt,
      quizPercentage: attempt.percentage,
      quizAttemptId: attempt.id,
      itemCount: attempt.questionIds.length,
    });
  }

  return updated;
}
