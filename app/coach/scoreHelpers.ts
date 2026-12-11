/**
 * Cross–Study Set quiz score helpers for Personal Coach.
 */

import type { QuizAttempt, StudySet, Subject } from "../study/types";

export type QuizScorePoint = {
  attemptId: string;
  studySetId: string;
  studySetTitle: string;
  subject: Subject;
  completedAt: string;
  percentage: number;
  mode: QuizAttempt["mode"];
};

export type ScoreTrend =
  | "Improving"
  | "Steady"
  | "Needs attention"
  | "Not enough data";

export type QuizScoreSummary = {
  points: QuizScorePoint[];
  latest: number | null;
  best: number | null;
  average: number | null;
  attemptCount: number;
  trend: ScoreTrend;
};

export function collectQuizScorePoints(
  studySets: StudySet[],
  subjectFilter: "all" | Subject = "all"
): QuizScorePoint[] {
  const points: QuizScorePoint[] = [];
  for (const set of studySets) {
    if (subjectFilter !== "all" && set.subject !== subjectFilter) continue;
    for (const attempt of set.quizAttempts ?? []) {
      const ms = Date.parse(attempt.completedAt);
      if (Number.isNaN(ms) || ms > Date.now() + 5 * 60 * 1000) continue;
      points.push({
        attemptId: attempt.id,
        studySetId: set.id,
        studySetTitle: set.title,
        subject: set.subject,
        completedAt: attempt.completedAt,
        percentage: attempt.percentage,
        mode: attempt.mode,
      });
    }
  }
  return points.sort((a, b) => a.completedAt.localeCompare(b.completedAt));
}

/**
 * Trend compares average of latest 3 attempts vs previous 3.
 * Needs at least 4 attempts. ±4 = Steady, ±5 or more = Improving / Needs attention.
 */
export function calculateScoreTrend(points: QuizScorePoint[]): ScoreTrend {
  if (points.length < 4) return "Not enough data";
  const ordered = [...points].sort((a, b) =>
    a.completedAt.localeCompare(b.completedAt)
  );
  const latest = ordered.slice(-3);
  const previous = ordered.slice(-6, -3);
  if (previous.length < 3) return "Not enough data";

  const avg = (items: QuizScorePoint[]) =>
    items.reduce((sum, item) => sum + item.percentage, 0) / items.length;
  const delta = avg(latest) - avg(previous);
  if (delta >= 5) return "Improving";
  if (delta <= -5) return "Needs attention";
  return "Steady";
}

export function summarizeQuizScores(
  studySets: StudySet[],
  subjectFilter: "all" | Subject = "all"
): QuizScoreSummary {
  const points = collectQuizScorePoints(studySets, subjectFilter);
  if (points.length === 0) {
    return {
      points,
      latest: null,
      best: null,
      average: null,
      attemptCount: 0,
      trend: "Not enough data",
    };
  }
  const percentages = points.map((point) => point.percentage);
  return {
    points,
    latest: points[points.length - 1].percentage,
    best: Math.max(...percentages),
    average: Math.round(
      percentages.reduce((sum, value) => sum + value, 0) / percentages.length
    ),
    attemptCount: points.length,
    trend: calculateScoreTrend(points),
  };
}

/** Build SVG polyline points for a simple score chart (viewBox 0 0 100 40). */
export function buildScorePolyline(
  points: QuizScorePoint[]
): { polyline: string; markers: Array<{ cx: number; cy: number; point: QuizScorePoint }> } {
  if (points.length === 0) {
    return { polyline: "", markers: [] };
  }
  const markers = points.map((point, index) => {
    const cx =
      points.length === 1 ? 50 : (index / (points.length - 1)) * 100;
    const cy = 36 - (point.percentage / 100) * 32;
    return { cx, cy, point };
  });
  const polyline = markers.map((marker) => `${marker.cx},${marker.cy}`).join(" ");
  return { polyline, markers };
}
