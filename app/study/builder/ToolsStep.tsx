"use client";

import { useState } from "react";
import {
  LARGE_GENERATION_CONFIRM_THRESHOLD,
  MAX_STUDY_ITEMS,
  STUDY_COUNT_AUTO,
  STUDY_COUNT_PRESETS,
  type StudyCountValue,
} from "@/lib/study/limits";
import styles from "../study.module.css";

type ToolsStepProps = {
  includeVocabulary: boolean;
  includeDefinitions: boolean;
  includeFlashcards: boolean;
  includeQuiz: boolean;
  vocabCount: StudyCountValue;
  definitionCount: StudyCountValue;
  flashcardCount: StudyCountValue;
  quizCount: StudyCountValue;
  quizMultipleChoice: boolean;
  quizTrueFalse: boolean;
  quizShortAnswer: boolean;
  onToggle: (
    key:
      | "includeVocabulary"
      | "includeDefinitions"
      | "includeFlashcards"
      | "includeQuiz",
    value: boolean,
  ) => void;
  onCountChange: (
    key: "vocabCount" | "definitionCount" | "flashcardCount" | "quizCount",
    value: StudyCountValue,
  ) => void;
  onQuizTypeChange: (
    key: "quizMultipleChoice" | "quizTrueFalse" | "quizShortAnswer",
    value: boolean,
  ) => void;
  onBack: () => void;
  onContinue: () => void;
  onCancel: () => void;
};

type CountKey =
  | "vocabCount"
  | "definitionCount"
  | "flashcardCount"
  | "quizCount";

const TOOLS = [
  {
    key: "includeFlashcards" as const,
    countKey: "flashcardCount" as const,
    title: "Flashcards",
    description: "Test one important idea at a time.",
  },
  {
    key: "includeVocabulary" as const,
    countKey: "vocabCount" as const,
    title: "Vocabulary",
    description: "Important terms with clear definitions.",
  },
  {
    key: "includeDefinitions" as const,
    countKey: "definitionCount" as const,
    title: "Key Definitions",
    description: "Major concepts and why they matter.",
  },
  {
    key: "includeQuiz" as const,
    countKey: "quizCount" as const,
    title: "Quiz",
    description:
      "Practice with multiple-choice, true-or-false, and short-answer questions.",
  },
];

function CountPicker({
  value,
  onChange,
  label,
}: {
  value: StudyCountValue;
  onChange: (value: StudyCountValue) => void;
  label: string;
}) {
  const isPreset =
    typeof value === "number" &&
    (STUDY_COUNT_PRESETS as readonly number[]).includes(value);
  const isAuto = value === STUDY_COUNT_AUTO;
  const isCustom = typeof value === "number" && !isPreset;
  const [customOpen, setCustomOpen] = useState(isCustom);
  const [customText, setCustomText] = useState(
    isCustom ? String(value) : "",
  );
  const [customError, setCustomError] = useState<string | null>(null);

  function selectPreset(option: number) {
    setCustomOpen(false);
    setCustomError(null);
    onChange(option);
  }

  function selectAuto() {
    setCustomOpen(false);
    setCustomError(null);
    onChange(STUDY_COUNT_AUTO);
  }

  function openCustom() {
    setCustomOpen(true);
    if (!isCustom) {
      setCustomText("");
      setCustomError(null);
    }
  }

  function onCustomChange(raw: string) {
    setCustomText(raw);
    if (raw.trim() === "") {
      setCustomError(null);
      return;
    }
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > MAX_STUDY_ITEMS) {
      setCustomError(`Enter a whole number from 1 to ${MAX_STUDY_ITEMS}.`);
      return;
    }
    setCustomError(null);
    onChange(n);
  }

  return (
    <div className={styles.countPicker}>
      <div
        className={styles.quantityRow}
        role="group"
        aria-label={`${label} count`}
      >
        {STUDY_COUNT_PRESETS.map((option) => (
          <button
            key={option}
            type="button"
            className={`${styles.quantityChip} ${
              !customOpen && value === option ? styles.quantityChipOn : ""
            }`}
            onClick={() => selectPreset(option)}
          >
            {option}
          </button>
        ))}
        <button
          type="button"
          className={`${styles.quantityChip} ${
            !customOpen && isAuto ? styles.quantityChipOn : ""
          }`}
          onClick={selectAuto}
        >
          As many as needed
        </button>
        <button
          type="button"
          className={`${styles.quantityChip} ${
            customOpen ? styles.quantityChipOn : ""
          }`}
          onClick={openCustom}
        >
          Custom
        </button>
      </div>
      {customOpen ? (
        <div className={styles.customCountReveal}>
          <label className={styles.customCountField}>
            <span className={styles.customCountLabel}>How many?</span>
            <input
              className={styles.customCountInput}
              type="number"
              min={1}
              max={MAX_STUDY_ITEMS}
              inputMode="numeric"
              value={customText}
              placeholder={`1–${MAX_STUDY_ITEMS}`}
              aria-invalid={Boolean(customError)}
              onChange={(e) => onCustomChange(e.target.value)}
            />
          </label>
          {customError ? (
            <p className={styles.errorText} role="alert">
              {customError}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function ToolsStep({
  includeVocabulary,
  includeDefinitions,
  includeFlashcards,
  includeQuiz,
  vocabCount,
  definitionCount,
  flashcardCount,
  quizCount,
  quizMultipleChoice,
  quizTrueFalse,
  quizShortAnswer,
  onToggle,
  onCountChange,
  onQuizTypeChange,
  onBack,
  onContinue,
  onCancel,
}: ToolsStepProps) {
  const selected = {
    includeVocabulary,
    includeDefinitions,
    includeFlashcards,
    includeQuiz,
  };
  const counts: Record<CountKey, StudyCountValue> = {
    vocabCount,
    definitionCount,
    flashcardCount,
    quizCount,
  };
  const hasOne =
    includeVocabulary ||
    includeDefinitions ||
    includeFlashcards ||
    includeQuiz;
  const quizTypesOk =
    !includeQuiz || quizMultipleChoice || quizTrueFalse || quizShortAnswer;
  const canContinue = hasOne && quizTypesOk;

  function handleContinue() {
    const numeric = [vocabCount, definitionCount, flashcardCount, quizCount]
      .filter((v): v is number => typeof v === "number")
      .filter((_, index) =>
        [
          includeVocabulary,
          includeDefinitions,
          includeFlashcards,
          includeQuiz,
        ][index],
      );
    const large = numeric.some((n) => n > LARGE_GENERATION_CONFIRM_THRESHOLD);
    if (large) {
      const ok = window.confirm(
        "This is a large study set and may take a little longer to generate. Continue?",
      );
      if (!ok) return;
    }
    onContinue();
  }

  return (
    <section className={styles.builderStep}>
      <h1 className={styles.pageTitle}>What should we create?</h1>
      <p className={styles.pageLead}>
        Choose at least one study tool. Larger sets generate in safe batches and
        combine into one resource (max {MAX_STUDY_ITEMS} per tool).
      </p>

      <div className={styles.toolRows}>
        {TOOLS.map((tool) => {
          const isOn = selected[tool.key];
          const count = counts[tool.countKey];
          return (
            <div
              key={tool.key}
              className={`${styles.toolRow} ${isOn ? styles.toolRowOn : ""}`}
            >
              <button
                type="button"
                className={styles.toolRowToggle}
                aria-pressed={isOn}
                onClick={() => onToggle(tool.key, !isOn)}
              >
                <span className={styles.toolRowCheck} aria-hidden="true">
                  {isOn ? "✓" : ""}
                </span>
                <span>
                  <span className={styles.toolRowTitle}>{tool.title}</span>
                  <span className={styles.toolRowText}>
                    {tool.description}
                    {tool.key === "includeQuiz" ? (
                      <>
                        {" "}
                        If you pick only one type, every question will use that
                        form.
                      </>
                    ) : null}
                  </span>
                </span>
              </button>
              {isOn ? (
                <CountPicker
                  label={tool.title}
                  value={count}
                  onChange={(value) => onCountChange(tool.countKey, value)}
                />
              ) : null}
              {isOn && tool.key === "includeQuiz" ? (
                <div
                  className={styles.quantityRow}
                  role="group"
                  aria-label="Quiz question types"
                >
                  {(
                    [
                      {
                        key: "quizMultipleChoice" as const,
                        label: "Multiple Choice",
                        on: quizMultipleChoice,
                      },
                      {
                        key: "quizTrueFalse" as const,
                        label: "True or False",
                        on: quizTrueFalse,
                      },
                      {
                        key: "quizShortAnswer" as const,
                        label: "Short Answer",
                        on: quizShortAnswer,
                      },
                    ] as const
                  ).map((type) => (
                    <button
                      key={type.key}
                      type="button"
                      className={`${styles.quantityChip} ${
                        type.on ? styles.quantityChipOn : ""
                      }`}
                      aria-pressed={type.on}
                      onClick={() => onQuizTypeChange(type.key, !type.on)}
                    >
                      {type.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {includeQuiz && !quizTypesOk ? (
        <p className={styles.errorText} role="alert">
          Choose at least one quiz question type.
        </p>
      ) : null}

      <div className={styles.stepActions}>
        <button type="button" className={styles.textButton} onClick={onCancel}>
          Cancel
        </button>
        <div className={styles.stepActionsRight}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={onBack}
          >
            Back
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={!canContinue}
            onClick={handleContinue}
          >
            Continue
          </button>
        </div>
      </div>
    </section>
  );
}
