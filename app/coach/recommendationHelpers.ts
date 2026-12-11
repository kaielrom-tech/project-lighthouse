/**
 * Deterministic Personal Coach recommendations.
 * Priority: missed quiz review → low topics → low-knowledge sets →
 * unrated items → first quiz → continue / least-recent subject → create set.
 */

import { getMissedQuestionIds, getTopicsNeedingReview } from "../study/quizHelpers";
import {
  calculateEstimatedKnowledge,
  countUnratedFlashcards,
} from "../study/studyProgress";
import { SUBJECT_LABELS } from "../study/labels";
import type { StudySet, Subject } from "../study/types";

export type CoachActionTarget =
  | "overview"
  | "flashcards"
  | "vocabulary"
  | "definitions"
  | "quiz"
  | "progress"
  | "quiz-review";

export type CoachRecommendation = {
  id: string;
  title: string;
  reason: string;
  subject: Subject;
  studySetId: string;
  studySetTitle: string;
  actionLabel: string;
  target: CoachActionTarget;
  reviewQuestionIds?: string[];
  priority: number;
};

function unratedCount(
  set: StudySet,
  section: "vocabulary" | "keyDefinitions"
): number {
  const items =
    section === "vocabulary" ? set.vocabulary : set.keyDefinitions;
  const rated = new Set(
    Object.keys(set.itemProgress?.[section] ?? {})
  );
  return items.filter((item) => !rated.has(item.id)).length;
}

export function buildRecommendations(
  studySets: StudySet[],
  limit = 5
): CoachRecommendation[] {
  const recommendations: CoachRecommendation[] = [];
  const seen = new Set<string>();

  function add(rec: CoachRecommendation) {
    const key = `${rec.target}:${rec.studySetId}:${rec.actionLabel}`;
    if (seen.has(key)) return;
    seen.add(key);
    recommendations.push(rec);
  }

  const ordered = [...studySets].sort((a, b) =>
    (b.updatedAt ?? b.createdAt ?? "").localeCompare(
      a.updatedAt ?? a.createdAt ?? ""
    )
  );

  // Highest: retry missed questions from most recent quiz
  for (const set of ordered) {
    const attempts = [...(set.quizAttempts ?? [])].sort((a, b) =>
      b.completedAt.localeCompare(a.completedAt)
    );
    const latest = attempts[0];
    if (!latest) continue;
    const missed = latest.answers.filter(
      (answer) =>
        answer.outcome === "incorrect" || answer.outcome === "review"
    );
    if (missed.length === 0) continue;
    const ids = missed.map((answer) => answer.questionId);
    add({
      id: `retry-${set.id}-${latest.id}`,
      title: `Retry missed ${SUBJECT_LABELS[set.subject]} questions`,
      reason: `You missed ${missed.length} question${missed.length === 1 ? "" : "s"} in your latest ${SUBJECT_LABELS[set.subject]} quiz. Reviewing them now will strengthen the concepts that caused trouble.`,
      subject: set.subject,
      studySetId: set.id,
      studySetTitle: set.title,
      actionLabel: "Review Wrong Answers",
      target: "quiz-review",
      reviewQuestionIds: ids,
      priority: 100,
    });
  }

  // High: topics below 60%
  for (const set of ordered) {
    const topics = getTopicsNeedingReview(set).filter(
      (topic) => topic.percentage < 60 && topic.attempted >= 2
    );
    if (topics.length === 0) continue;
    const topic = topics[0];
    const missedIds = getMissedQuestionIds(set);
    if (missedIds.length === 0 || set.quizQuestions.length === 0) continue;
    add({
      id: `topic-${set.id}-${topic.topic}`,
      title: `Review ${topic.topic}`,
      reason: `${topic.topic} is at ${topic.percentage}% in ${set.title}. A short review can raise your estimated understanding.`,
      subject: set.subject,
      studySetId: set.id,
      studySetTitle: set.title,
      actionLabel: "Review Wrong Answers",
      target: "quiz-review",
      reviewQuestionIds: missedIds,
      priority: 90,
    });
  }

  // High: low knowledge sets with evidence
  for (const set of ordered) {
    const estimated = calculateEstimatedKnowledge(set);
    if (
      !estimated.hasAnyEvidence ||
      estimated.percentage == null ||
      estimated.percentage >= 75
    ) {
      continue;
    }
    const target: CoachActionTarget =
      set.quizQuestions.length > 0
        ? "quiz"
        : set.flashcards.length > 0
          ? "flashcards"
          : set.vocabulary.length > 0
            ? "vocabulary"
            : set.keyDefinitions.length > 0
              ? "definitions"
              : "overview";
    add({
      id: `low-knowledge-${set.id}`,
      title: `Continue ${set.title}`,
      reason: `Estimated knowledge is ${estimated.percentage}% for this ${SUBJECT_LABELS[set.subject]} set. Another focused session can help.`,
      subject: set.subject,
      studySetId: set.id,
      studySetTitle: set.title,
      actionLabel:
        target === "quiz"
          ? "Start Quiz"
          : target === "flashcards"
            ? "Continue Flashcards"
            : target === "vocabulary"
              ? "Review Vocabulary"
              : target === "definitions"
                ? "Review Key Definitions"
                : "Open Study Set",
      target,
      priority: 80,
    });
  }

  // Medium: unrated flashcards
  for (const set of ordered) {
    const unrated = countUnratedFlashcards(set);
    if (unrated === 0) continue;
    const rated = set.flashcards.length - unrated;
    add({
      id: `flash-${set.id}`,
      title: `Finish ${SUBJECT_LABELS[set.subject]} Flashcards`,
      reason: `You have rated ${rated} of ${set.flashcards.length} cards in ${set.title}.`,
      subject: set.subject,
      studySetId: set.id,
      studySetTitle: set.title,
      actionLabel: "Continue Flashcards",
      target: "flashcards",
      priority: 70,
    });
  }

  // Medium: unrated vocabulary
  for (const set of ordered) {
    const count = unratedCount(set, "vocabulary");
    if (count === 0) continue;
    add({
      id: `vocab-${set.id}`,
      title: `Review ${SUBJECT_LABELS[set.subject]} vocabulary`,
      reason: `${count} vocabulary term${count === 1 ? "" : "s"} in ${set.title} still need a confidence rating.`,
      subject: set.subject,
      studySetId: set.id,
      studySetTitle: set.title,
      actionLabel: "Review Vocabulary",
      target: "vocabulary",
      priority: 65,
    });
  }

  // Medium: unrated definitions
  for (const set of ordered) {
    const count = unratedCount(set, "keyDefinitions");
    if (count === 0) continue;
    add({
      id: `defs-${set.id}`,
      title: `Review key definitions`,
      reason: `${count} key definition${count === 1 ? "" : "s"} in ${set.title} still need a confidence rating.`,
      subject: set.subject,
      studySetId: set.id,
      studySetTitle: set.title,
      actionLabel: "Review Key Definitions",
      target: "definitions",
      priority: 60,
    });
  }

  // Medium: first quiz
  for (const set of ordered) {
    if ((set.quizQuestions?.length ?? 0) === 0) continue;
    if ((set.quizAttempts?.length ?? 0) > 0) continue;
    const estimated = calculateEstimatedKnowledge(set);
    add({
      id: `first-quiz-${set.id}`,
      title: `Take your first ${SUBJECT_LABELS[set.subject]} quiz`,
      reason: estimated.hasAnyEvidence
        ? `You have reviewed material in ${set.title} but have not tested your understanding yet.`
        : `${set.title} has quiz questions ready when you want to check your understanding.`,
      subject: set.subject,
      studySetId: set.id,
      studySetTitle: set.title,
      actionLabel: "Start Quiz",
      target: "quiz",
      priority: 55,
    });
  }

  // Lower: continue partially reviewed set
  for (const set of ordered) {
    const estimated = calculateEstimatedKnowledge(set);
    if (!estimated.hasAnyEvidence) continue;
    if (estimated.percentage != null && estimated.percentage >= 90) continue;
    add({
      id: `continue-${set.id}`,
      title: `Return to ${set.title}`,
      reason: `This ${SUBJECT_LABELS[set.subject]} set still has room to grow. A short session keeps your progress moving.`,
      subject: set.subject,
      studySetId: set.id,
      studySetTitle: set.title,
      actionLabel: "Open Study Set",
      target: "overview",
      priority: 40,
    });
  }

  // Lower: build new set when few exist
  if (studySets.length < 2) {
    const set = ordered[0];
    if (set) {
      add({
        id: `create-more-${set.id}`,
        title: "Build another Study Set",
        reason:
          "A second Study Set helps Personal Coach compare subjects and suggest clearer next steps.",
        subject: set.subject,
        studySetId: set.id,
        studySetTitle: set.title,
        actionLabel: "Open Study Tools",
        target: "overview",
        priority: 20,
      });
    }
  }

  return recommendations
    .sort((a, b) => b.priority - a.priority)
    .slice(0, limit);
}
