"use client";

import type { StudyConfidence } from "./types";
import styles from "./study.module.css";

type ConfidenceControlProps = {
  value?: StudyConfidence | null;
  onChange: (rating: StudyConfidence) => void;
  labels?: {
    review: string;
    learning: string;
    known: string;
  };
  ariaLabel?: string;
};

const DEFAULT_LABELS = {
  review: "Review",
  learning: "Learning",
  known: "Know It",
};

export default function ConfidenceControl({
  value = null,
  onChange,
  labels = DEFAULT_LABELS,
  ariaLabel = "Confidence rating",
}: ConfidenceControlProps) {
  const options: Array<{ key: StudyConfidence; label: string }> = [
    { key: "review", label: labels.review },
    { key: "learning", label: labels.learning },
    { key: "known", label: labels.known },
  ];

  return (
    <div
      className={styles.confidenceControl}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const pressed = value === option.key;
        return (
          <button
            key={option.key}
            type="button"
            className={`${styles.confidenceChip} ${
              pressed ? styles.confidenceChipOn : ""
            }`}
            aria-pressed={pressed}
            onClick={() => onChange(option.key)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
