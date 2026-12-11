import type { LearningActivity } from "./types";
import { SUBJECT_LABELS } from "../study/labels";

export function describeActivity(activity: LearningActivity): string {
  const subject = SUBJECT_LABELS[activity.subject];
  const count = activity.itemCount ?? 1;
  switch (activity.type) {
    case "flashcard-rating":
      return `Reviewed ${count} ${subject} flashcard${count === 1 ? "" : "s"}`;
    case "vocabulary-rating":
      return `Rated ${count} ${subject} vocabulary term${count === 1 ? "" : "s"}`;
    case "definition-rating":
      return `Rated ${count} ${subject} key definition${count === 1 ? "" : "s"}`;
    case "quiz-completed":
      return `Completed a ${subject} quiz${
        activity.quizPercentage != null ? ` — ${activity.quizPercentage}%` : ""
      }`;
    case "quiz-retried":
      return `Retried ${count} missed question${count === 1 ? "" : "s"}`;
    case "study-set-created":
      return `Created a ${subject} Study Set`;
    default:
      return "Studied";
  }
}

export function formatRelativeDate(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  const diff = Date.now() - ms;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  try {
    return new Date(ms).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

export function getRecentActivities(
  activities: LearningActivity[],
  limit = 10
): LearningActivity[] {
  return [...activities]
    .filter((item) => {
      const ms = Date.parse(item.occurredAt);
      return !Number.isNaN(ms) && ms <= Date.now() + 5 * 60 * 1000;
    })
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, limit);
}
