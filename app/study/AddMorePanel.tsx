"use client";

import { FormEvent, useRef, useState } from "react";
import {
  ADD_MORE_PRESETS,
  clampStudyCount,
  estimateAutoStudyCount,
  LARGE_GENERATION_CONFIRM_THRESHOLD,
  MAX_STUDY_ITEMS,
} from "@/lib/study/limits";
import {
  createGenerationId,
  generateStudyContentBatched,
  type GenerateProgress,
} from "./generateOrchestrator";
import type {
  ExplanationStyle,
  Flashcard,
  Grade,
  QuizQuestion,
  SourceType,
  StudyTerm,
  Subject,
} from "./types";
import styles from "./study.module.css";

export type AddMoreKind =
  | "vocabulary"
  | "keyDefinitions"
  | "flashcards"
  | "quiz";

type AddMorePanelProps = {
  kind: AddMoreKind;
  sourceType: SourceType;
  sourceText: string;
  subject: Subject;
  grade: Grade;
  explanationStyle: ExplanationStyle;
  existingVocabulary: StudyTerm[];
  existingKeyDefinitions: StudyTerm[];
  existingFlashcards: Flashcard[];
  existingQuiz: QuizQuestion[];
  onAdded: (payload: {
    vocabulary: StudyTerm[];
    keyDefinitions: StudyTerm[];
    flashcards: Flashcard[];
    quizQuestions: QuizQuestion[];
    warnings: string[];
  }) => void;
};

type Mode = "preset" | "custom" | "fill";

const KIND_LABEL: Record<AddMoreKind, string> = {
  vocabulary: "vocabulary terms",
  keyDefinitions: "key definitions",
  flashcards: "flashcards",
  quiz: "quiz questions",
};

export default function AddMorePanel({
  kind,
  sourceType,
  sourceText,
  subject,
  grade,
  explanationStyle,
  existingVocabulary,
  existingKeyDefinitions,
  existingFlashcards,
  existingQuiz,
  onAdded,
}: AddMorePanelProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("preset");
  const [preset, setPreset] = useState(30);
  const [custom, setCustom] = useState("30");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const addLockRef = useRef(false);
  const activeAddIdRef = useRef<string | null>(null);

  const currentCount =
    kind === "vocabulary"
      ? existingVocabulary.length
      : kind === "keyDefinitions"
        ? existingKeyDefinitions.length
        : kind === "flashcards"
          ? existingFlashcards.length
          : existingQuiz.length;

  async function runAdd(event: FormEvent) {
    event.preventDefault();
    if (addLockRef.current || busy) return;
    addLockRef.current = true;

    let addAmount: number;
    if (mode === "fill") {
      addAmount = Math.max(10, estimateAutoStudyCount(sourceText));
    } else if (mode === "custom") {
      const n = Number(custom);
      if (!Number.isInteger(n) || n < 1 || n > MAX_STUDY_ITEMS) {
        addLockRef.current = false;
        setError(`Enter a number from 1 to ${MAX_STUDY_ITEMS}.`);
        return;
      }
      addAmount = n;
    } else {
      addAmount = preset;
    }

    const absoluteTarget = clampStudyCount(currentCount + addAmount);
    if (absoluteTarget <= currentCount) {
      addLockRef.current = false;
      setError(`This set already has the maximum of ${MAX_STUDY_ITEMS} items.`);
      return;
    }

    if (addAmount > LARGE_GENERATION_CONFIRM_THRESHOLD) {
      const ok = window.confirm(
        "This is a large study set and may take a little longer to generate. Continue?",
      );
      if (!ok) {
        addLockRef.current = false;
        return;
      }
    }

    const generationId = createGenerationId();
    activeAddIdRef.current = generationId;
    setBusy(true);
    setError(null);
    setProgress("Generating more items...");

    try {
      const result = await generateStudyContentBatched({
        sourceType,
        sourceText,
        subject,
        grade,
        explanationStyle,
        include: {
          vocabulary: kind === "vocabulary",
          keyDefinitions: kind === "keyDefinitions",
          flashcards: kind === "flashcards",
          quiz: kind === "quiz",
        },
        counts: {
          vocabulary: kind === "vocabulary" ? absoluteTarget : 0,
          keyDefinitions: kind === "keyDefinitions" ? absoluteTarget : 0,
          flashcards: kind === "flashcards" ? absoluteTarget : 0,
          quiz: kind === "quiz" ? absoluteTarget : 0,
        },
        quizTypes: {
          multipleChoice: true,
          trueFalse: true,
          shortAnswer: true,
        },
        existing: {
          vocabulary: existingVocabulary,
          keyDefinitions: existingKeyDefinitions,
          flashcards: existingFlashcards,
          quizQuestions: existingQuiz,
        },
        generationId,
        onProgress: (p: GenerateProgress) => {
          if (activeAddIdRef.current !== p.generationId) return;
          setProgress(p.label);
        },
      });

      if (activeAddIdRef.current !== generationId) return;

      onAdded({
        vocabulary: result.vocabulary,
        keyDefinitions: result.keyDefinitions,
        flashcards: result.flashcards,
        quizQuestions: result.quizQuestions,
        warnings: result.warnings,
      });
      setOpen(false);
      setProgress(null);
    } catch (err) {
      if (activeAddIdRef.current !== generationId) return;
      setError(
        err instanceof Error
          ? err.message
          : "Could not add more items. Please try again.",
      );
      setProgress(null);
    } finally {
      if (activeAddIdRef.current === generationId) {
        addLockRef.current = false;
        activeAddIdRef.current = null;
        setBusy(false);
      }
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        className={styles.secondaryButton}
        onClick={() => setOpen(true)}
      >
        Add More
      </button>
    );
  }

  return (
    <form className={styles.addMorePanel} onSubmit={runAdd}>
      <p className={styles.addMoreTitle}>Add more {KIND_LABEL[kind]}</p>
      <div className={styles.quantityRow}>
        {ADD_MORE_PRESETS.map((n) => (
          <button
            key={n}
            type="button"
            className={`${styles.quantityChip} ${
              mode === "preset" && preset === n ? styles.quantityChipOn : ""
            }`}
            onClick={() => {
              setMode("preset");
              setPreset(n);
            }}
            disabled={busy}
          >
            +{n}
          </button>
        ))}
        <button
          type="button"
          className={`${styles.quantityChip} ${
            mode === "custom" ? styles.quantityChipOn : ""
          }`}
          onClick={() => setMode("custom")}
          disabled={busy}
        >
          Custom
        </button>
        <button
          type="button"
          className={`${styles.quantityChip} ${
            mode === "fill" ? styles.quantityChipOn : ""
          }`}
          onClick={() => setMode("fill")}
          disabled={busy}
        >
          Fill missing concepts
        </button>
      </div>
      {mode === "custom" ? (
        <div className={styles.customCountReveal}>
          <label className={styles.customCountField}>
            <span className={styles.customCountLabel}>How many?</span>
            <input
              className={styles.customCountInput}
              type="number"
              min={1}
              max={MAX_STUDY_ITEMS}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder={`1–${MAX_STUDY_ITEMS}`}
              disabled={busy}
            />
          </label>
        </div>
      ) : null}
      {progress ? <p className={styles.loadingText}>{progress}</p> : null}
      {error ? (
        <p className={styles.errorText} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.rowActions}>
        <button
          type="button"
          className={styles.textButton}
          disabled={busy}
          onClick={() => setOpen(false)}
        >
          Cancel
        </button>
        <button type="submit" className={styles.primaryButton} disabled={busy}>
          {busy ? "Adding…" : "Generate"}
        </button>
      </div>
    </form>
  );
}
