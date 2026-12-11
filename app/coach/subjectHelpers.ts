/**
 * Subject performance for Personal Coach.
 * Reuses calculateEstimatedKnowledge per Study Set; averages sets with evidence.
 */

import { calculateEstimatedKnowledge } from "../study/studyProgress";
import { SUBJECTS } from "../study/labels";
import type { StudySet, Subject } from "../study/types";

export type SubjectEvidenceConfidence = "low" | "moderate" | "strong";

export type SubjectPerformance = {
  subject: Subject;
  percentage: number | null;
  studySetCount: number;
  evidenceSetCount: number;
  evidenceItemCount: number;
  quizAttemptCount: number;
  confidence: SubjectEvidenceConfidence;
  hasEnoughEvidence: boolean;
};

function countRatedItems(set: StudySet): number {
  const progress = set.itemProgress;
  if (!progress) return 0;
  return (
    Object.keys(progress.flashcards ?? {}).length +
    Object.keys(progress.vocabulary ?? {}).length +
    Object.keys(progress.keyDefinitions ?? {}).length
  );
}

const SUBJECT_VALUES = SUBJECTS.map((item) => item.value);

export function calculateSubjectPerformance(
  studySets: StudySet[]
): SubjectPerformance[] {
  return SUBJECT_VALUES.map((subject) => {
    const sets = studySets.filter((set) => set.subject === subject);
    const knowledgeScores: number[] = [];
    let evidenceItemCount = 0;
    let quizAttemptCount = 0;
    let evidenceSetCount = 0;

    for (const set of sets) {
      const estimated = calculateEstimatedKnowledge(set);
      const rated = countRatedItems(set);
      const attempts = set.quizAttempts?.length ?? 0;
      evidenceItemCount += rated;
      quizAttemptCount += attempts;
      if (estimated.hasAnyEvidence && estimated.percentage != null) {
        knowledgeScores.push(estimated.percentage);
        evidenceSetCount += 1;
      }
    }

    const percentage =
      knowledgeScores.length > 0
        ? Math.round(
            knowledgeScores.reduce((sum, value) => sum + value, 0) /
              knowledgeScores.length
          )
        : null;

    const hasEnoughEvidence =
      quizAttemptCount >= 1 || evidenceItemCount >= 5;

    let confidence: SubjectEvidenceConfidence = "low";
    if (quizAttemptCount >= 2 && evidenceItemCount >= 8) confidence = "strong";
    else if (quizAttemptCount >= 1 || evidenceItemCount >= 5) {
      confidence = "moderate";
    }

    return {
      subject,
      percentage,
      studySetCount: sets.length,
      evidenceSetCount,
      evidenceItemCount,
      quizAttemptCount,
      confidence,
      hasEnoughEvidence,
    };
  });
}

export function getStrongestSubjects(
  performances: SubjectPerformance[],
  limit = 3
): SubjectPerformance[] {
  return performances
    .filter(
      (item) =>
        item.hasEnoughEvidence &&
        item.percentage != null &&
        item.studySetCount > 0
    )
    .sort((a, b) => (b.percentage ?? 0) - (a.percentage ?? 0))
    .slice(0, limit);
}

export type AttentionSubject = SubjectPerformance & {
  reason: "needs-attention" | "not-enough-practice";
};

export function getSubjectsNeedingAttention(
  performances: SubjectPerformance[],
  limit = 3
): AttentionSubject[] {
  const needsWork: AttentionSubject[] = performances
    .filter(
      (item) =>
        item.hasEnoughEvidence &&
        item.percentage != null &&
        item.percentage < 75
    )
    .map((item) => ({ ...item, reason: "needs-attention" as const }))
    .sort((a, b) => (a.percentage ?? 100) - (b.percentage ?? 100));

  const notEnough: AttentionSubject[] = performances
    .filter(
      (item) =>
        item.studySetCount > 0 &&
        !item.hasEnoughEvidence
    )
    .map((item) => ({ ...item, reason: "not-enough-practice" as const }))
    .sort((a, b) => b.studySetCount - a.studySetCount);

  return [...needsWork, ...notEnough].slice(0, limit);
}
