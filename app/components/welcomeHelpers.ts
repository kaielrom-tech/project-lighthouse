/**
 * Welcome Hero helpers — reuse Coach activities and Study Set knowledge.
 * Does not change stored Study Set scores.
 */

import { toLocalDayKey } from "../coach/storage";
import {
  calculateCurrentStreak,
  getStudyDays,
  parseValidActivityDate,
} from "../coach/streakHelpers";
import type { LearningActivity } from "../coach/types";
import { calculateEstimatedKnowledge } from "../study/studyProgress";
import { calculateStudyProgress } from "../study/studyProgress";
import { getKnowledgeStatus } from "../study/quizHelpers";
import type { KnowledgeStatus } from "../study/quizHelpers";
import type { StudySet } from "../study/types";

const MEANINGFUL_TYPES = new Set([
  "flashcard-rating",
  "vocabulary-rating",
  "definition-rating",
  "quiz-completed",
  "quiz-retried",
]);

/** Exclude study-set creation and other non-study events. */
export function filterMeaningfulActivities(
  activities: LearningActivity[]
): LearningActivity[] {
  return activities.filter((item) => MEANINGFUL_TYPES.has(item.type));
}

export type StreakTier = {
  emoji: string;
  title: string;
  motivation: string;
};

export function getStreakTier(streak: number): StreakTier {
  if (streak <= 0) {
    return {
      emoji: "🌱",
      title: "Getting Started",
      motivation: "Every study session counts.",
    };
  }
  if (streak <= 2) {
    return {
      emoji: "🌱",
      title: "Getting Started",
      motivation: "Small progress every day leads to big results.",
    };
  }
  if (streak <= 6) {
    return {
      emoji: "🔥",
      title: "Building Momentum",
      motivation: "Keep the momentum going.",
    };
  }
  if (streak <= 13) {
    return {
      emoji: "🚀",
      title: "On a Roll",
      motivation: "You're building a great habit.",
    };
  }
  if (streak <= 29) {
    return {
      emoji: "⭐",
      title: "Consistent Learner",
      motivation: "You're building a great habit.",
    };
  }
  if (streak <= 59) {
    return {
      emoji: "💎",
      title: "Study Machine",
      motivation: "Keep the momentum going.",
    };
  }
  if (streak <= 99) {
    return {
      emoji: "🏆",
      title: "Knowledge Master",
      motivation: "Small progress every day leads to big results.",
    };
  }
  return {
    emoji: "🧠",
    title: "Lighthouse Legend",
    motivation: "You're building a great habit.",
  };
}

export type WeekDayMark = {
  dayKey: string;
  label: string;
  shortLabel: string;
  studied: boolean;
  isToday: boolean;
};

export function getLastSevenDayMarks(
  activities: LearningActivity[],
  nowMs = Date.now()
): WeekDayMark[] {
  const meaningful = filterMeaningfulActivities(activities);
  const studied = new Set(getStudyDays(meaningful, nowMs));
  const todayKey = toLocalDayKey(new Date(nowMs));
  const marks: WeekDayMark[] = [];

  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date(nowMs - i * 24 * 60 * 60 * 1000);
    const dayKey = toLocalDayKey(date);
    marks.push({
      dayKey,
      label: date.toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
      }),
      shortLabel: date.toLocaleDateString(undefined, { weekday: "narrow" }),
      studied: studied.has(dayKey),
      isToday: dayKey === todayKey,
    });
  }
  return marks;
}

/** Soft daily goal: 3 meaningful activity events (merged rating sessions count as 1). */
export const DAILY_ACTIVITY_GOAL = 3;

export type TodayGoalProgress = {
  completed: number;
  goal: number;
  percentage: number;
  remaining: number;
};

export function calculateTodayGoal(
  activities: LearningActivity[],
  nowMs = Date.now()
): TodayGoalProgress {
  const todayKey = toLocalDayKey(new Date(nowMs));
  const meaningful = filterMeaningfulActivities(activities);
  let completed = 0;
  for (const activity of meaningful) {
    const date = parseValidActivityDate(activity.occurredAt, nowMs);
    if (!date) continue;
    if (toLocalDayKey(date) === todayKey) completed += 1;
  }
  const goal = DAILY_ACTIVITY_GOAL;
  const percentage = Math.min(100, Math.round((completed / goal) * 100));
  return {
    completed,
    goal,
    percentage,
    remaining: Math.max(0, goal - completed),
  };
}

export type OverallKnowledgeSummary = {
  percentage: number | null;
  status: KnowledgeStatus | null;
  studySetCount: number;
};

/** Average Estimated Knowledge across Study Sets that already have evidence. */
export function calculateOverallEstimatedKnowledge(
  studySets: StudySet[]
): OverallKnowledgeSummary {
  const scores: number[] = [];
  for (const set of studySets) {
    const estimated = calculateEstimatedKnowledge(set);
    if (estimated.hasAnyEvidence && estimated.percentage != null) {
      scores.push(estimated.percentage);
    }
  }
  if (scores.length === 0) {
    return { percentage: null, status: null, studySetCount: studySets.length };
  }
  const percentage = Math.round(
    scores.reduce((sum, value) => sum + value, 0) / scores.length
  );
  return {
    percentage,
    status: getKnowledgeStatus(percentage),
    studySetCount: studySets.length,
  };
}

export type ContinueDestination =
  | { kind: "study-set"; setId: string }
  | { kind: "study-tools" }
  | { kind: "tutor" };

function isIncompleteSet(set: StudySet): boolean {
  const progress = calculateStudyProgress(set);
  if (progress.total === 0) return false;
  if (progress.percentage != null && progress.percentage < 100) return true;
  return false;
}

export function resolveContinueDestination(
  studySets: StudySet[]
): ContinueDestination {
  if (studySets.length === 0) return { kind: "tutor" };

  const ordered = [...studySets].sort((a, b) =>
    (b.updatedAt ?? b.createdAt ?? "").localeCompare(
      a.updatedAt ?? a.createdAt ?? ""
    )
  );

  const incomplete = ordered.find(isIncompleteSet);
  if (incomplete) return { kind: "study-set", setId: incomplete.id };

  if (ordered[0]) return { kind: "study-set", setId: ordered[0].id };

  return { kind: "study-tools" };
}

export function pickWelcomeGreeting(hasActivity: boolean): string {
  if (!hasActivity) return "Ready to keep learning?";
  const options = [
    "Welcome back!",
    "Ready to keep learning?",
    "Let's continue where you left off.",
  ];
  // Deterministic by local day so it stays stable during a session day.
  const day = toLocalDayKey(new Date());
  const index =
    day.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0) %
    options.length;
  return options[index];
}

export function formatStreakLabel(streak: number): string {
  if (streak <= 0) return "0 Day Streak";
  return streak === 1 ? "1 Day Streak" : `${streak} Day Streak`;
}

export function getWelcomeStreak(activities: LearningActivity[]): number {
  return calculateCurrentStreak(filterMeaningfulActivities(activities));
}
