/**
 * Study activity history for Personal Coach.
 *
 * Activity points (not academic scores):
 * - Rated flashcard / vocabulary / definition = 1 point each
 * - Completed quiz = 5 points
 * - Retried missed quiz = 3 points
 */

import type { LearningActivity } from "./types";
import { parseValidActivityDate } from "./streakHelpers";
import { toLocalDayKey } from "./storage";

export type HistoryPeriod = 7 | 30;

export type DayActivityBucket = {
  dayKey: string;
  label: string;
  activityPoints: number;
  itemsReviewed: number;
  quizzesCompleted: number;
  hasActivity: boolean;
};

export type StudyHistorySummary = {
  daysStudied: number;
  studySetsUsed: number;
  itemsReviewed: number;
  quizzesCompleted: number;
  days: DayActivityBucket[];
  maxPoints: number;
};

export function activityPoints(activity: LearningActivity): number {
  switch (activity.type) {
    case "flashcard-rating":
    case "vocabulary-rating":
    case "definition-rating":
      return activity.itemCount ?? 1;
    case "quiz-completed":
      return 5;
    case "quiz-retried":
      return 3;
    case "study-set-created":
      return 0;
    default:
      return 0;
  }
}

export function itemsReviewedCount(activity: LearningActivity): number {
  if (
    activity.type === "flashcard-rating" ||
    activity.type === "vocabulary-rating" ||
    activity.type === "definition-rating"
  ) {
    return activity.itemCount ?? 1;
  }
  if (
    activity.type === "quiz-completed" ||
    activity.type === "quiz-retried"
  ) {
    return activity.itemCount ?? 0;
  }
  return 0;
}

export function calculateStudyHistory(
  activities: LearningActivity[],
  period: HistoryPeriod,
  nowMs = Date.now()
): StudyHistorySummary {
  const days: DayActivityBucket[] = [];
  const studySetIds = new Set<string>();
  let itemsReviewed = 0;
  let quizzesCompleted = 0;
  let daysStudied = 0;
  let maxPoints = 0;

  for (let i = period - 1; i >= 0; i -= 1) {
    const date = new Date(nowMs - i * 24 * 60 * 60 * 1000);
    const dayKey = toLocalDayKey(date);
    days.push({
      dayKey,
      label: date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      activityPoints: 0,
      itemsReviewed: 0,
      quizzesCompleted: 0,
      hasActivity: false,
    });
  }

  const byKey = new Map(days.map((day) => [day.dayKey, day]));

  for (const activity of activities) {
    const date = parseValidActivityDate(activity.occurredAt, nowMs);
    if (!date) continue;
    const dayKey = toLocalDayKey(date);
    const bucket = byKey.get(dayKey);
    if (!bucket) continue;

    const points = activityPoints(activity);
    bucket.activityPoints += points;
    bucket.itemsReviewed += itemsReviewedCount(activity);
    if (
      activity.type === "quiz-completed" ||
      activity.type === "quiz-retried"
    ) {
      bucket.quizzesCompleted += 1;
      quizzesCompleted += 1;
    }
    if (points > 0 || activity.type === "study-set-created") {
      // study-set-created alone does not count as studied for streak/history days
    }
    if (points > 0) {
      bucket.hasActivity = true;
      studySetIds.add(activity.studySetId);
      itemsReviewed += itemsReviewedCount(activity);
    }
    maxPoints = Math.max(maxPoints, bucket.activityPoints);
  }

  for (const day of days) {
    if (day.hasActivity) daysStudied += 1;
  }

  return {
    daysStudied,
    studySetsUsed: studySetIds.size,
    itemsReviewed,
    quizzesCompleted,
    days,
    maxPoints: Math.max(maxPoints, 1),
  };
}
