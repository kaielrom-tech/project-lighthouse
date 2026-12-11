/**
 * Study streak helpers.
 *
 * A day counts as studied when at least one meaningful LearningActivity
 * occurs on that local calendar date. Future and invalid timestamps are ignored.
 */

import type { LearningActivity } from "./types";
import { toLocalDayKey } from "./storage";

export function parseValidActivityDate(
  iso: string,
  nowMs = Date.now()
): Date | null {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  if (ms > nowMs + 5 * 60 * 1000) return null;
  return new Date(ms);
}

/** Unique local calendar days with meaningful activity, ascending. */
export function getStudyDays(
  activities: LearningActivity[],
  nowMs = Date.now()
): string[] {
  const days = new Set<string>();
  for (const activity of activities) {
    const date = parseValidActivityDate(activity.occurredAt, nowMs);
    if (!date) continue;
    days.add(toLocalDayKey(date));
  }
  return [...days].sort();
}

/**
 * Current streak uses local calendar dates.
 * Continues through today; if the student has not studied today but studied
 * yesterday, the streak remains active through yesterday.
 * Missing one complete calendar day ends the streak.
 */
export function calculateCurrentStreak(
  activities: LearningActivity[],
  nowMs = Date.now()
): number {
  const days = getStudyDays(activities, nowMs);
  if (days.length === 0) return 0;

  const todayKey = toLocalDayKey(new Date(nowMs));
  const yesterdayKey = toLocalDayKey(new Date(nowMs - 24 * 60 * 60 * 1000));
  const daySet = new Set(days);

  let cursor: string;
  if (daySet.has(todayKey)) {
    cursor = todayKey;
  } else if (daySet.has(yesterdayKey)) {
    cursor = yesterdayKey;
  } else {
    return 0;
  }

  let streak = 0;
  while (daySet.has(cursor)) {
    streak += 1;
    cursor = shiftDayKey(cursor, -1);
  }
  return streak;
}

export function calculateLongestStreak(
  activities: LearningActivity[],
  nowMs = Date.now()
): number {
  const days = getStudyDays(activities, nowMs);
  if (days.length === 0) return 0;

  let longest = 1;
  let current = 1;
  for (let i = 1; i < days.length; i += 1) {
    const prev = days[i - 1];
    const next = days[i];
    if (shiftDayKey(prev, 1) === next) {
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 1;
    }
  }
  return longest;
}

export function countStudyDaysInLastN(
  activities: LearningActivity[],
  days: number,
  nowMs = Date.now()
): number {
  const studyDays = new Set(getStudyDays(activities, nowMs));
  let count = 0;
  for (let i = 0; i < days; i += 1) {
    const key = toLocalDayKey(new Date(nowMs - i * 24 * 60 * 60 * 1000));
    if (studyDays.has(key)) count += 1;
  }
  return count;
}

export function formatDayCount(count: number): string {
  return count === 1 ? "1 day" : `${count} days`;
}

function shiftDayKey(dayKey: string, deltaDays: number): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + deltaDays);
  return toLocalDayKey(date);
}
