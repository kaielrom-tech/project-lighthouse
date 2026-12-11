"use client";

import { getKnowledgeStatusTone } from "./quizHelpers";
import {
  calculateEstimatedKnowledge,
  calculateStudyProgress,
  countUnratedFlashcards,
  getSectionsNeedingReview,
} from "./studyProgress";
import {
  calculateTopicKnowledge,
  getTopicsNeedingReview,
  summarizeAnswers,
} from "./quizHelpers";
import type { StudySet } from "./types";
import styles from "./study.module.css";

type ProgressViewProps = {
  studySet: StudySet;
  onBack: () => void;
  onOpenAttempt: (attemptId: string) => void;
  onStartQuiz: () => void;
  onReviewMissed: (questionIds?: string[]) => void;
  onOpenFlashcards: () => void;
  onOpenLearn: () => void;
  onOpenVocabulary: () => void;
  onOpenDefinitions: () => void;
};

const TONE_TEXT = {
  review: styles.knowledgeTone_review,
  developing: styles.knowledgeTone_developing,
  good: styles.knowledgeTone_good,
  strong: styles.knowledgeTone_strong,
  muted: styles.knowledgeTone_muted,
} as const;

const TONE_FILL = {
  review: styles.knowledgeFill_review,
  developing: styles.knowledgeFill_developing,
  good: styles.knowledgeFill_good,
  strong: styles.knowledgeFill_strong,
  muted: styles.knowledgeFill_muted,
} as const;

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function ProgressView({
  studySet,
  onBack,
  onOpenAttempt,
  onStartQuiz,
  onReviewMissed,
  onOpenFlashcards,
  onOpenLearn,
  onOpenVocabulary,
  onOpenDefinitions,
}: ProgressViewProps) {
  const attempts = [...(studySet.quizAttempts ?? [])].sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt)
  );
  const studyProgress = calculateStudyProgress(studySet);
  const estimated = calculateEstimatedKnowledge(studySet);
  const topics = calculateTopicKnowledge(studySet);
  const reviewTopics = getTopicsNeedingReview(studySet);
  const reviewSections = getSectionsNeedingReview(studySet);
  const unratedFlashcards = countUnratedFlashcards(studySet);
  const knowledgeTone = estimated.status
    ? getKnowledgeStatusTone(
        estimated.status as
          | "Needs Review"
          | "Developing"
          | "Good Understanding"
          | "Strong Understanding"
      )
    : "muted";

  function openSection(id: string) {
    if (id === "flashcards") onOpenFlashcards();
    else if (id === "vocabulary") onOpenVocabulary();
    else if (id === "keyDefinitions") onOpenDefinitions();
    else onStartQuiz();
  }

  return (
    <div className={styles.workspace}>
      <button type="button" className={styles.textButton} onClick={onBack}>
        ← Back to Study Set
      </button>
      <h1 className={styles.pageTitle}>Study Set Progress</h1>
      <p className={styles.pageLead}>
        Track how much you have reviewed and how well you understand this study
        set.
      </p>

      {!estimated.hasAnyEvidence && studyProgress.reviewed === 0 ? (
        <section className={styles.progressSection} aria-label="Get started">
          <h2 className={styles.progressSectionTitle}>
            Start studying to measure your understanding
          </h2>
          <p className={styles.mutedText}>
            Rate flashcards, vocabulary, and key definitions, or complete a quiz
            to build your progress.
          </p>
          <div className={styles.knowledgeReviewActions}>
            {studySet.flashcards.length > 0 && (
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={onOpenFlashcards}
              >
                Study Flashcards
              </button>
            )}
            {(studySet.vocabulary.length > 0 ||
              studySet.keyDefinitions.length > 0) && (
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={onOpenLearn}
              >
                Review Vocabulary
              </button>
            )}
            {(studySet.quizQuestions?.length ?? 0) > 0 && (
              <button
                type="button"
                className={styles.primaryButton}
                onClick={onStartQuiz}
              >
                Start Quiz
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          {(studyProgress.percentage != null ||
            (estimated.percentage != null && estimated.status)) && (
            <section
              className={styles.progressSummaryPanel}
              aria-label="Progress summary"
            >
              {studyProgress.percentage != null && (
                <div className={styles.knowledgeBlock}>
                  <h2 className={styles.progressSectionTitle}>Study Progress</h2>
                  <p className={styles.knowledgeOverviewScore}>
                    <span className={styles.knowledgeOverviewPct}>
                      {studyProgress.percentage}%
                    </span>
                    <span className={styles.mutedText}>reviewed</span>
                  </p>
                  <div
                    className={styles.quizProgressTrack}
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={studyProgress.percentage}
                    aria-label={`Study progress ${studyProgress.percentage}%`}
                  >
                    <div
                      className={`${styles.quizProgressFill} ${TONE_FILL.good}`}
                      style={{ width: `${studyProgress.percentage}%` }}
                    />
                  </div>
                  <p className={styles.mutedText}>
                    {studyProgress.reviewed} of {studyProgress.total} items
                    reviewed
                  </p>
                </div>
              )}

              {estimated.percentage != null && estimated.status && (
                <div className={styles.knowledgeBlock}>
                  <h2 className={styles.progressSectionTitle}>
                    Estimated Knowledge
                  </h2>
                  <p className={styles.knowledgeOverviewNote}>
                    Based on your quiz results and study ratings.
                  </p>
                  <p className={styles.knowledgeOverviewScore}>
                    <span className={styles.knowledgeOverviewPct}>
                      {estimated.percentage}%
                    </span>
                    <span
                      className={`${styles.knowledgeStatus} ${TONE_TEXT[knowledgeTone]}`}
                    >
                      {estimated.status}
                    </span>
                  </p>
                  <div
                    className={styles.quizProgressTrack}
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={estimated.percentage}
                    aria-label={`Estimated knowledge ${estimated.percentage}%`}
                  >
                    <div
                      className={`${styles.quizProgressFill} ${TONE_FILL[knowledgeTone]}`}
                      style={{ width: `${estimated.percentage}%` }}
                    />
                  </div>
                  {estimated.confidenceNote && (
                    <p className={styles.mutedText}>{estimated.confidenceNote}</p>
                  )}
                </div>
              )}
            </section>
          )}

          <section className={styles.progressSection}>
            <h2 className={styles.progressSectionTitle}>Section Breakdown</h2>
            <ul className={styles.progressRowList}>
              {estimated.sections.map((section) => {
                const tone =
                  section.percentage == null
                    ? "muted"
                    : getKnowledgeStatusTone(
                        section.percentage >= 90
                          ? "Strong Understanding"
                          : section.percentage >= 75
                            ? "Good Understanding"
                            : section.percentage >= 60
                              ? "Developing"
                              : "Needs Review"
                      );
                const detail = !section.hasEvidence
                  ? "Not started"
                  : section.id === "quiz"
                    ? `${section.ratedOrAttempted} attempt${section.ratedOrAttempted === 1 ? "" : "s"} · ${section.percentage}% estimated performance`
                    : `${section.ratedOrAttempted} of ${section.available} rated · ${section.percentage}% understanding`;

                return (
                  <li key={section.id} className={styles.progressRow}>
                    <div className={styles.progressRowMain}>
                      <div className={styles.progressRowHead}>
                        <span className={styles.progressRowTitle}>
                          {section.label}
                        </span>
                        <span className={styles.progressRowMeta}>{detail}</span>
                      </div>
                      {section.hasEvidence && section.percentage != null && (
                        <div
                          className={styles.quizProgressTrack}
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={section.percentage}
                          aria-label={`${section.label} ${section.percentage}%`}
                        >
                          <div
                            className={`${styles.quizProgressFill} ${TONE_FILL[tone]}`}
                            style={{ width: `${section.percentage}%` }}
                          />
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => openSection(section.id)}
                    >
                      {section.hasEvidence ? "Continue" : "Open"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className={styles.progressSection}>
            <h2 className={styles.progressSectionTitle}>Topic Knowledge</h2>
            <p className={styles.mutedText}>
              Based mainly on quiz questions with topic labels.
            </p>
            {topics.length === 0 ? (
              <p className={styles.mutedText}>Not enough quiz practice yet</p>
            ) : (
              <ul className={styles.progressRowList}>
                {topics.map((topic) => {
                  const tone = getKnowledgeStatusTone(topic.status);
                  return (
                    <li key={topic.topic} className={styles.progressTopicRow}>
                      <div className={styles.progressRowHead}>
                        <span className={styles.progressRowTitle}>
                          {topic.topic}
                        </span>
                        <span className={styles.progressRowMeta}>
                          {topic.correct}/{topic.attempted} · {topic.percentage}%
                          ·{" "}
                          <span
                            className={`${styles.knowledgeStatus} ${TONE_TEXT[tone]}`}
                          >
                            {topic.attempted < 2
                              ? "Not enough quiz practice yet"
                              : topic.status}
                          </span>
                        </span>
                      </div>
                      <div
                        className={styles.quizProgressTrack}
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={topic.percentage}
                        aria-label={`${topic.topic} ${topic.percentage}%`}
                      >
                        <div
                          className={`${styles.quizProgressFill} ${TONE_FILL[tone]}`}
                          style={{ width: `${topic.percentage}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={styles.progressSection}>
            <h2 className={styles.progressSectionTitle}>Topics to Review</h2>
            {reviewSections.length === 0 &&
            reviewTopics.length === 0 &&
            unratedFlashcards === 0 ? (
              <p className={styles.mutedText}>
                No topics need review right now.
              </p>
            ) : (
              <ul className={styles.progressRowList}>
                {unratedFlashcards > 0 && (
                  <li className={styles.progressRow}>
                    <div className={styles.progressRowMain}>
                      <span className={styles.progressRowTitle}>
                        Continue learning {unratedFlashcards} unrated flashcard
                        {unratedFlashcards === 1 ? "" : "s"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={onOpenFlashcards}
                    >
                      Study Flashcards
                    </button>
                  </li>
                )}
                {reviewSections.map((section) => (
                  <li key={section.id} className={styles.progressRow}>
                    <div className={styles.progressRowMain}>
                      <span className={styles.progressRowTitle}>
                        Review {section.label.toLowerCase()} ·{" "}
                        {section.percentage}%
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => openSection(section.id)}
                    >
                      Open {section.label}
                    </button>
                  </li>
                ))}
                {reviewTopics.map((topic) => (
                  <li key={topic.topic} className={styles.progressRow}>
                    <div className={styles.progressRowMain}>
                      <span className={styles.progressRowTitle}>
                        Practice missed questions about {topic.topic} ·{" "}
                        {topic.percentage}%
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => onReviewMissed()}
                    >
                      Review Wrong Answers
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.progressSection}>
            <h2 className={styles.progressSectionTitle}>Recent Quiz Attempts</h2>
            {attempts.length === 0 ? (
              <p className={styles.mutedText}>No quiz attempts yet.</p>
            ) : (
              <ul className={styles.toolList}>
                {attempts.slice(0, 20).map((attempt) => {
                  const summary = summarizeAnswers(attempt.answers);
                  return (
                    <li key={attempt.id}>
                      <button
                        type="button"
                        className={styles.toolListButton}
                        onClick={() => onOpenAttempt(attempt.id)}
                      >
                        <span className={styles.toolListCopy}>
                          <span className={styles.toolListTitle}>
                            {formatDate(attempt.completedAt)}
                          </span>
                          <span className={styles.toolListText}>
                            {attempt.percentage}% · {summary.correct} of{" "}
                            {attempt.questionIds.length} correct ·{" "}
                            {attempt.mode === "missed"
                              ? "Missed Questions"
                              : "Full Quiz"}
                          </span>
                        </span>
                        <span className={styles.toolListArrow}>
                          Open Results
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
