import type { Subject } from "../study/types";
import { createStudyId } from "../study/types";

/** Meaningful learning events used by Personal Coach. Limit: latest 500 overall. */
export const MAX_LEARNING_ACTIVITIES = 500;

export type LearningActivityType =
  | "flashcard-rating"
  | "vocabulary-rating"
  | "definition-rating"
  | "quiz-completed"
  | "quiz-retried"
  | "study-set-created";

export type LearningActivity = {
  id: string;
  studySetId: string;
  studySetTitle?: string;
  subject: Subject;
  type: LearningActivityType;
  occurredAt: string;
  /** Number of items included in this summary (ratings). */
  itemCount?: number;
  quizPercentage?: number;
  quizAttemptId?: string;
};

export type CoachStore = {
  version: 1;
  activities: LearningActivity[];
  /** True after one-time backfill from existing Study Set data. */
  backfilledFromStudySets: boolean;
};

export function emptyCoachStore(): CoachStore {
  return {
    version: 1,
    activities: [],
    backfilledFromStudySets: false,
  };
}

export function createActivityId(): string {
  return createStudyId("activity");
}
