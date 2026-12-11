/**
 * Study Set progress and estimated-knowledge helpers.
 *
 * Stored: item ratings + quiz attempts.
 * Derived: study progress %, section knowledge, overall estimated knowledge, confidence.
 */

import { calculateOverallKnowledge } from "./quizHelpers";
import type {
  ItemProgress,
  StudyConfidence,
  StudySet,
  StudySetItemProgress,
} from "./types";
import { emptyItemProgress } from "./types";

export const CONFIDENCE_SCORE: Record<StudyConfidence, number> = {
  review: 0,
  learning: 0.5,
  known: 1,
};

export const DEFAULT_KNOWLEDGE_WEIGHTS = {
  quiz: 0.5,
  flashcards: 0.25,
  vocabulary: 0.1,
  keyDefinitions: 0.15,
} as const;

export type KnowledgeSectionId =
  | "flashcards"
  | "vocabulary"
  | "keyDefinitions"
  | "quiz";

export type SectionKnowledge = {
  id: KnowledgeSectionId;
  label: string;
  available: number;
  ratedOrAttempted: number;
  percentage: number | null;
  hasEvidence: boolean;
  exists: boolean;
};

export type StudyProgressResult = {
  percentage: number | null;
  reviewed: number;
  total: number;
};

export type KnowledgeConfidence = "Low" | "Moderate" | "Strong";

export type EstimatedKnowledgeResult = {
  percentage: number | null;
  status: string | null;
  confidence: KnowledgeConfidence | null;
  confidenceNote: string | null;
  sections: SectionKnowledge[];
  hasAnyEvidence: boolean;
};

function pruneProgressMap(
  map: Record<string, ItemProgress>,
  validIds: Set<string>
): Record<string, ItemProgress> {
  const next: Record<string, ItemProgress> = {};
  for (const [id, entry] of Object.entries(map)) {
    if (validIds.has(id)) next[id] = entry;
  }
  return next;
}

/** Drop ratings whose items no longer exist in the study set. */
export function pruneItemProgress(studySet: StudySet): StudySetItemProgress {
  const progress = studySet.itemProgress ?? emptyItemProgress();
  return {
    flashcards: pruneProgressMap(
      progress.flashcards ?? {},
      new Set(studySet.flashcards.map((item) => item.id))
    ),
    vocabulary: pruneProgressMap(
      progress.vocabulary ?? {},
      new Set(studySet.vocabulary.map((item) => item.id))
    ),
    keyDefinitions: pruneProgressMap(
      progress.keyDefinitions ?? {},
      new Set(studySet.keyDefinitions.map((item) => item.id))
    ),
  };
}

export function setItemRating(
  studySet: StudySet,
  section: "flashcards" | "vocabulary" | "keyDefinitions",
  itemId: string,
  rating: StudyConfidence
): StudySet {
  const progress = pruneItemProgress(studySet);
  const entry: ItemProgress = {
    itemId,
    rating,
    reviewedAt: new Date().toISOString(),
  };
  return {
    ...studySet,
    itemProgress: {
      ...progress,
      [section]: {
        ...progress[section],
        [itemId]: entry,
      },
    },
    updatedAt: new Date().toISOString(),
  };
}

function uniqueQuizQuestionsAnswered(studySet: StudySet): Set<string> {
  const ids = new Set<string>();
  const valid = new Set((studySet.quizQuestions ?? []).map((q) => q.id));
  for (const attempt of studySet.quizAttempts ?? []) {
    for (const questionId of attempt.questionIds) {
      if (valid.has(questionId)) ids.add(questionId);
    }
  }
  return ids;
}

/**
 * Study Progress = coverage of the study set (not correctness).
 * reviewed / total trackable items * 100
 */
export function calculateStudyProgress(
  studySet: StudySet
): StudyProgressResult {
  const progress = pruneItemProgress(studySet);
  const flashTotal = studySet.flashcards.length;
  const vocabTotal = studySet.vocabulary.length;
  const defTotal = studySet.keyDefinitions.length;
  const quizTotal = studySet.quizQuestions.length;

  const flashReviewed = Object.keys(progress.flashcards).filter((id) =>
    studySet.flashcards.some((card) => card.id === id)
  ).length;
  const vocabReviewed = Object.keys(progress.vocabulary).filter((id) =>
    studySet.vocabulary.some((term) => term.id === id)
  ).length;
  const defReviewed = Object.keys(progress.keyDefinitions).filter((id) =>
    studySet.keyDefinitions.some((term) => term.id === id)
  ).length;
  const quizReviewed = uniqueQuizQuestionsAnswered(studySet).size;

  const total = flashTotal + vocabTotal + defTotal + quizTotal;
  if (total === 0) {
    return { percentage: null, reviewed: 0, total: 0 };
  }

  const reviewed = flashReviewed + vocabReviewed + defReviewed + quizReviewed;
  return {
    percentage: Math.round((reviewed / total) * 100),
    reviewed,
    total,
  };
}

function averageConfidence(
  ratings: ItemProgress[]
): number | null {
  if (ratings.length === 0) return null;
  const sum = ratings.reduce(
    (acc, item) => acc + CONFIDENCE_SCORE[item.rating],
    0
  );
  return Math.round((sum / ratings.length) * 100);
}

export function calculateSectionKnowledge(
  studySet: StudySet
): SectionKnowledge[] {
  const progress = pruneItemProgress(studySet);
  const quizKnowledge = calculateOverallKnowledge(studySet.quizAttempts ?? []);

  const flashRatings = Object.values(progress.flashcards);
  const vocabRatings = Object.values(progress.vocabulary);
  const defRatings = Object.values(progress.keyDefinitions);

  return [
    {
      id: "flashcards",
      label: "Flashcards",
      exists: studySet.flashcards.length > 0,
      available: studySet.flashcards.length,
      ratedOrAttempted: flashRatings.length,
      percentage: averageConfidence(flashRatings),
      hasEvidence: flashRatings.length > 0,
    },
    {
      id: "vocabulary",
      label: "Vocabulary",
      exists: studySet.vocabulary.length > 0,
      available: studySet.vocabulary.length,
      ratedOrAttempted: vocabRatings.length,
      percentage: averageConfidence(vocabRatings),
      hasEvidence: vocabRatings.length > 0,
    },
    {
      id: "keyDefinitions",
      label: "Key Definitions",
      exists: studySet.keyDefinitions.length > 0,
      available: studySet.keyDefinitions.length,
      ratedOrAttempted: defRatings.length,
      percentage: averageConfidence(defRatings),
      hasEvidence: defRatings.length > 0,
    },
    {
      id: "quiz",
      label: "Quiz",
      exists: studySet.quizQuestions.length > 0,
      available: studySet.quizQuestions.length,
      ratedOrAttempted: quizKnowledge.attempts,
      percentage: quizKnowledge.percentage,
      hasEvidence: quizKnowledge.attempts > 0,
    },
  ];
}

/**
 * Redistribute default weights across sections that have evidence.
 * Missing sections are omitted — never treated as 0%.
 */
export function normalizeKnowledgeWeights(
  sections: SectionKnowledge[]
): Record<KnowledgeSectionId, number> {
  const active = sections.filter((section) => section.hasEvidence);
  const weights: Record<KnowledgeSectionId, number> = {
    flashcards: 0,
    vocabulary: 0,
    keyDefinitions: 0,
    quiz: 0,
  };
  if (active.length === 0) return weights;

  let rawTotal = 0;
  for (const section of active) {
    rawTotal += DEFAULT_KNOWLEDGE_WEIGHTS[section.id];
  }
  if (rawTotal <= 0) return weights;

  for (const section of active) {
    weights[section.id] = DEFAULT_KNOWLEDGE_WEIGHTS[section.id] / rawTotal;
  }
  return weights;
}

function getKnowledgeStatusLabel(percentage: number): string {
  if (percentage >= 90) return "Strong Understanding";
  if (percentage >= 75) return "Good Understanding";
  if (percentage >= 60) return "Developing";
  return "Needs Review";
}

function calculateEvidenceCoverage(studySet: StudySet): number {
  const progress = calculateStudyProgress(studySet);
  if (progress.total === 0) return 0;
  return progress.reviewed / progress.total;
}

export function calculateKnowledgeConfidence(
  studySet: StudySet
): KnowledgeConfidence | null {
  const sections = calculateSectionKnowledge(studySet);
  const hasQuiz = sections.some((s) => s.id === "quiz" && s.hasEvidence);
  const hasAny = sections.some((s) => s.hasEvidence);
  if (!hasAny) return null;

  const coverage = calculateEvidenceCoverage(studySet);
  if (coverage >= 0.6 && hasQuiz) return "Strong";
  if (coverage >= 0.25 || hasQuiz) return "Moderate";
  return "Low";
}

/**
 * Estimated Knowledge combines section scores with redistributed weights.
 * Default when all present: Quiz 50%, Flashcards 25%, Vocabulary 10%, Key Definitions 15%.
 */
export function calculateEstimatedKnowledge(
  studySet: StudySet
): EstimatedKnowledgeResult {
  const sections = calculateSectionKnowledge(studySet).filter((s) => s.exists);
  const hasAnyEvidence = sections.some((s) => s.hasEvidence);

  if (!hasAnyEvidence) {
    return {
      percentage: null,
      status: null,
      confidence: null,
      confidenceNote: null,
      sections,
      hasAnyEvidence: false,
    };
  }

  const weights = normalizeKnowledgeWeights(sections);
  let weighted = 0;
  for (const section of sections) {
    if (!section.hasEvidence || section.percentage == null) continue;
    weighted += section.percentage * weights[section.id];
  }
  const percentage = Math.round(weighted);
  const confidence = calculateKnowledgeConfidence(studySet);

  return {
    percentage,
    status: getKnowledgeStatusLabel(percentage),
    confidence,
    confidenceNote: confidence
      ? `${confidence} confidence based on your current activity.`
      : null,
    sections,
    hasAnyEvidence: true,
  };
}

export function getSectionsNeedingReview(
  studySet: StudySet
): SectionKnowledge[] {
  return calculateSectionKnowledge(studySet).filter(
    (section) =>
      section.exists &&
      section.hasEvidence &&
      section.ratedOrAttempted >= 2 &&
      section.percentage != null &&
      section.percentage < 75
  );
}

export function countUnratedFlashcards(studySet: StudySet): number {
  const progress = pruneItemProgress(studySet);
  return studySet.flashcards.filter((card) => !progress.flashcards[card.id])
    .length;
}
