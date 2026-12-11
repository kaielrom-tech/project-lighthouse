"use client";

import { useMemo, useState } from "react";
import { SubjectIcon } from "../components/SubjectNav";
import AddMorePanel from "./AddMorePanel";
import ConfidenceControl from "./ConfidenceControl";
import { orderKeyDefinitions } from "./flashcardThemes";
import { setItemRating } from "./studyProgress";
import type { StudySet } from "./types";
import styles from "./study.module.css";

const PAGE_SIZE = 25;

type DefinitionsViewProps = {
  studySet: StudySet;
  onBack: () => void;
  onUpdate: (next: StudySet) => void;
};

export default function DefinitionsView({
  studySet,
  onBack,
  onUpdate,
}: DefinitionsViewProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return studySet.keyDefinitions;
    return studySet.keyDefinitions.filter((item) => {
      const haystack =
        `${item.term} ${item.definition} ${item.example ?? ""} ${item.whyItMatters ?? ""}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [search, studySet.keyDefinitions]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageItems = filtered.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  );

  return (
    <div className={`${styles.workspace} ${styles.readingWidth}`}>
      <button type="button" className={styles.textButton} onClick={onBack}>
        ← Back
      </button>
      <div className={styles.toolPageHeader}>
        <div className={styles.overviewTitleRow}>
          <SubjectIcon subject={studySet.subject} />
          <h1 className={styles.pageTitle}>Key Definitions</h1>
        </div>
        <p className={styles.toolPageSubtitle}>
          {studySet.title} · {studySet.keyDefinitions.length} concept
          {studySet.keyDefinitions.length === 1 ? "" : "s"}
        </p>
      </div>

      <div className={styles.addMoreSlot}>
        <AddMorePanel
          kind="keyDefinitions"
          sourceType={studySet.sourceType}
          sourceText={studySet.sourceText}
          subject={studySet.subject}
          grade={studySet.grade}
          explanationStyle={studySet.explanationStyle}
          existingVocabulary={studySet.vocabulary}
          existingKeyDefinitions={studySet.keyDefinitions}
          existingFlashcards={studySet.flashcards}
          existingQuiz={studySet.quizQuestions}
          onAdded={(payload) => {
            onUpdate({
              ...studySet,
              vocabulary: payload.vocabulary,
              keyDefinitions: orderKeyDefinitions(payload.keyDefinitions),
              flashcards: payload.flashcards,
              quizQuestions: payload.quizQuestions,
              updatedAt: new Date().toISOString(),
            });
          }}
        />
      </div>

      {studySet.keyDefinitions.length > 4 && (
        <div className={styles.searchRow}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Search</span>
            <input
              className={styles.textInput}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search concepts"
              aria-label="Search key definitions"
            />
          </label>
        </div>
      )}

      {filtered.length === 0 ? (
        <p className={styles.mutedText}>
          {studySet.keyDefinitions.length === 0
            ? "No key definitions yet."
            : "No concepts match your search."}
        </p>
      ) : (
        <div className={styles.definitionsList}>
          {pageItems.map((item) => (
            <article key={item.id} className={styles.definitionItem}>
              <h2 className={styles.conceptHeading}>{item.term}</h2>
              <p className={styles.conceptExplanation}>{item.definition}</p>
              {item.whyItMatters ? (
                <p className={styles.conceptWhy}>
                  <span className={styles.inlineLabel}>Why it matters</span>
                  {item.whyItMatters}
                </p>
              ) : null}
              {item.example ? (
                <p className={styles.conceptExample}>
                  <span className={styles.inlineLabel}>Example</span>
                  {item.example}
                </p>
              ) : null}
              <ConfidenceControl
                value={
                  studySet.itemProgress?.keyDefinitions?.[item.id]?.rating ??
                  null
                }
                ariaLabel={`Rate key definition ${item.term}`}
                labels={{
                  review: "Review",
                  learning: "Learning",
                  known: "Know It",
                }}
                onChange={(rating) => {
                  onUpdate(
                    setItemRating(
                      studySet,
                      "keyDefinitions",
                      item.id,
                      rating
                    )
                  );
                }}
              />
            </article>
          ))}
        </div>
      )}

      {filtered.length > PAGE_SIZE ? (
        <div className={styles.rowActions}>
          <button
            type="button"
            className={styles.secondaryButton}
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Previous
          </button>
          <span className={styles.mutedText}>
            Page {safePage + 1} of {pageCount}
          </span>
          <button
            type="button"
            className={styles.secondaryButton}
            disabled={safePage >= pageCount - 1}
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
