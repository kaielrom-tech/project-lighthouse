"use client";

import { useState } from "react";
import { SubjectIcon } from "../components/SubjectNav";
import {
  GRADE_LABELS,
  STYLE_LABELS,
  SUBJECT_LABELS,
} from "./labels";
import { getKnowledgeStatusTone } from "./quizHelpers";
import {
  calculateEstimatedKnowledge,
  calculateStudyProgress,
} from "./studyProgress";
import type { StudySet } from "./types";
import styles from "./study.module.css";

export type OverviewToolId =
  | "learn"
  | "vocabulary"
  | "definitions"
  | "flashcards"
  | "quiz"
  | "progress";

type StudySetOverviewProps = {
  studySet: StudySet;
  warning?: string | null;
  successMessage?: string | null;
  onBack: () => void;
  onOpenTool: (tool: OverviewToolId) => void;
  onUpdate: (next: StudySet) => void;
  onDelete: () => void;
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

function ToolGlyph({ id }: { id: OverviewToolId }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  if (id === "flashcards") {
    return (
      <svg {...common}>
        <rect x="4" y="5" width="12" height="14" rx="2" />
        <path d="M10 5h6a2 2 0 0 1 2 2v12" />
      </svg>
    );
  }
  if (id === "vocabulary") {
    return (
      <svg {...common}>
        <path d="M5 5h8v14H5z" />
        <path d="M9 8h2M8 12h4M8 16h3" />
        <path d="M13 7h5v12h-5" />
      </svg>
    );
  }
  if (id === "definitions") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v5" />
        <path d="M12 16h.01" />
      </svg>
    );
  }
  if (id === "quiz") {
    return (
      <svg {...common}>
        <path d="M9 11l2 2 4-4" />
        <rect x="4" y="4" width="16" height="16" rx="2" />
      </svg>
    );
  }
  if (id === "progress") {
    return (
      <svg {...common}>
        <path d="M4 19V5" />
        <path d="M4 19h16" />
        <path d="M8 15v-4" />
        <path d="M12 15V8" />
        <path d="M16 15v-6" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  );
}

export default function StudySetOverview({
  studySet,
  warning,
  successMessage,
  onBack,
  onOpenTool,
  onUpdate,
  onDelete,
}: StudySetOverviewProps) {
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(studySet.title);

  const attemptCount = studySet.quizAttempts?.length ?? 0;
  const quizCount = studySet.quizQuestions?.length ?? 0;
  const studyProgress = calculateStudyProgress(studySet);
  const estimated = calculateEstimatedKnowledge(studySet);
  const knowledgeTone = estimated.status
    ? getKnowledgeStatusTone(
        estimated.status as
          | "Needs Review"
          | "Developing"
          | "Good Understanding"
          | "Strong Understanding"
      )
    : "muted";
  const latestQuiz =
    [...(studySet.quizAttempts ?? [])].sort((a, b) =>
      b.completedAt.localeCompare(a.completedAt)
    )[0] ?? null;

  const metaLine = [
    SUBJECT_LABELS[studySet.subject],
    GRADE_LABELS[studySet.grade],
    STYLE_LABELS[studySet.explanationStyle],
    studySet.sourceLabel?.trim() || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const groups: {
    id: OverviewToolId;
    title: string;
    description: string;
    summary: string;
    available: boolean;
  }[] = [
    {
      id: "flashcards",
      title: "Flashcards",
      description: "Practice recalling information one card at a time.",
      summary:
        studySet.flashcards.length > 0
          ? `${studySet.flashcards.length} cards`
          : "No flashcards yet",
      available: studySet.flashcards.length > 0,
    },
    {
      id: "vocabulary",
      title: "Vocabulary",
      description: "Review important terms and check your understanding.",
      summary:
        studySet.vocabulary.length > 0
          ? `${studySet.vocabulary.length} terms`
          : "No vocabulary yet",
      available: studySet.vocabulary.length > 0,
    },
    {
      id: "definitions",
      title: "Key Definitions",
      description: "Read the main ideas and why they matter.",
      summary:
        studySet.keyDefinitions.length > 0
          ? `${studySet.keyDefinitions.length} concepts`
          : "No definitions yet",
      available: studySet.keyDefinitions.length > 0,
    },
    {
      id: "quiz",
      title: "Quiz",
      description:
        "Test your knowledge with multiple choice, true or false, and short answer.",
      summary:
        quizCount > 0 ? `${quizCount} questions` : "No quiz questions yet",
      available: quizCount > 0,
    },
    {
      id: "progress",
      title: "Progress",
      description:
        "See study progress, estimated knowledge, and topics to review.",
      summary:
        estimated.hasAnyEvidence || (studyProgress.reviewed ?? 0) > 0
          ? "View detailed progress"
          : "Start studying to track progress",
      available:
        studySet.flashcards.length > 0 ||
        studySet.vocabulary.length > 0 ||
        studySet.keyDefinitions.length > 0 ||
        quizCount > 0 ||
        attemptCount > 0,
    },
  ];

  const visible = groups.filter((g) => g.available);
  const showProgressPanel =
    visible.some((g) => g.id !== "progress") || attemptCount > 0;

  return (
    <div className={styles.workspace}>
      <div
        className={styles.subjectAccentBar}
        data-subject={studySet.subject}
        aria-hidden="true"
      />

      <button type="button" className={styles.textButton} onClick={onBack}>
        ← Back
      </button>

      <section className={styles.overviewSummary} aria-label="Study summary">
        <div className={styles.overviewTitleRow}>
          <SubjectIcon subject={studySet.subject} />
          {renaming ? (
            <div className={styles.renameInline}>
              <input
                className={styles.textInput}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Study set title"
              />
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => {
                  const next = title.trim();
                  if (!next) return;
                  onUpdate({
                    ...studySet,
                    title: next,
                    updatedAt: new Date().toISOString(),
                  });
                  setRenaming(false);
                }}
              >
                Save
              </button>
              <button
                type="button"
                className={styles.textButton}
                onClick={() => {
                  setTitle(studySet.title);
                  setRenaming(false);
                }}
              >
                Cancel
              </button>
            </div>
          ) : (
            <h1 className={styles.pageTitle}>{studySet.title}</h1>
          )}
        </div>

        <p className={styles.overviewMetaLine}>{metaLine}</p>

        {!renaming && (
          <div className={styles.inlineActions}>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => setRenaming(true)}
            >
              Rename
            </button>
            <button
              type="button"
              className={styles.textButton}
              onClick={onDelete}
            >
              Delete
            </button>
          </div>
        )}
      </section>

      {successMessage && (
        <p className={styles.successBanner} role="status">
          {successMessage}
        </p>
      )}

      {warning && (
        <p className={styles.warningBanner} role="status">
          {warning}
        </p>
      )}

      {showProgressPanel && (
        <section
          className={styles.knowledgeOverview}
          aria-label="Progress summary"
        >
          {!estimated.hasAnyEvidence && studyProgress.reviewed === 0 ? (
            <>
              <h2 className={styles.knowledgeOverviewTitle}>
                Start studying to measure your understanding
              </h2>
              <p className={styles.mutedText}>
                Rate flashcards, vocabulary, and key definitions, or complete a
                quiz to build your progress.
              </p>
              <div className={styles.knowledgeReviewActions}>
                {studySet.flashcards.length > 0 && (
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => onOpenTool("flashcards")}
                  >
                    Study Flashcards
                  </button>
                )}
                {(studySet.vocabulary.length > 0 ||
                  studySet.keyDefinitions.length > 0) && (
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => onOpenTool("learn")}
                  >
                    Review Vocabulary
                  </button>
                )}
                {quizCount > 0 && (
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={() => onOpenTool("quiz")}
                  >
                    Start Quiz
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              {studyProgress.percentage != null && (
                <div className={styles.knowledgeBlock}>
                  <h2 className={styles.knowledgeOverviewTitle}>
                    Study Progress
                  </h2>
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

              {estimated.percentage != null && estimated.status ? (
                <div className={styles.knowledgeBlock}>
                  <h2 className={styles.knowledgeOverviewTitle}>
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
                  {latestQuiz && (
                    <p className={styles.mutedText}>
                      Latest quiz: {latestQuiz.percentage}%
                    </p>
                  )}
                </div>
              ) : null}

              <div className={styles.knowledgeOverviewFooter}>
                <button
                  type="button"
                  className={styles.textButton}
                  onClick={() => onOpenTool("progress")}
                >
                  View Progress →
                </button>
              </div>
            </>
          )}
        </section>
      )}

      <section className={styles.toolListSection} aria-label="Study tools">
        <h2 className={styles.overviewSectionTitle}>Study tools</h2>
        {visible.length === 0 ? (
          <p className={styles.mutedText}>
            This study set does not have any tools yet.
          </p>
        ) : (
          <ul className={styles.toolList}>
            {visible.map((tool) => (
              <li key={tool.id}>
                <button
                  type="button"
                  className={styles.toolListButton}
                  onClick={() => onOpenTool(tool.id)}
                >
                  <span className={styles.toolListIcon} aria-hidden="true">
                    <ToolGlyph id={tool.id} />
                  </span>
                  <span className={styles.toolListCopy}>
                    <span className={styles.toolListTitle}>{tool.title}</span>
                    <span className={styles.toolListText}>
                      {tool.description}
                    </span>
                    <span className={styles.toolListSummary}>{tool.summary}</span>
                  </span>
                  <span className={styles.toolListArrow} aria-hidden="true">
                    Open →
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
