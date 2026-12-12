"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AssignmentType } from "@/lib/assignment/types";
import styles from "../../../classrooms.module.css";

const TYPES: {
  type: AssignmentType;
  name: string;
  description: string;
  icon: string;
}[] = [
  {
    type: "quiz",
    name: "Quiz",
    description:
      "Create or assign a quiz using multiple choice, true/false, or short answer.",
    icon: "Q",
  },
  {
    type: "flashcards",
    name: "Flashcards",
    description: "Assign a flashcard set for students to review.",
    icon: "F",
  },
  {
    type: "study_set",
    name: "Study Set",
    description: "Assign a complete Lighthouse Study Set.",
    icon: "S",
  },
  {
    type: "ai_tutor",
    name: "AI Tutor Task",
    description: "Give students a guided AI Tutor learning activity.",
    icon: "A",
  },
  {
    type: "short_answer",
    name: "Written Assignment",
    description: "Create a prompt students can respond to and submit.",
    icon: "W",
  },
  {
    type: "game",
    name: "Study Game",
    description: "Assign a trusted educational game built from class material.",
    icon: "G",
  },
  {
    type: "practice",
    name: "Practice",
    description: "Assign extra practice questions or a short practice task.",
    icon: "P",
  },
];

type CreateAssignmentTypePickerProps = {
  classroomId: string;
};

export default function CreateAssignmentTypePicker({
  classroomId,
}: CreateAssignmentTypePickerProps) {
  const router = useRouter();
  const [selected, setSelected] = useState<AssignmentType | null>(null);

  return (
    <>
      <div className={styles.sectionHeader}>
        <div>
          <p className={styles.sectionTitle}>Assignments</p>
          <h1 className={styles.panelTitle}>Create Assignment</h1>
          <p className={styles.panelLead}>
            Choose what you want your students to complete.
          </p>
        </div>
        <Link
          className={styles.secondaryButton}
          href={`/classrooms/${classroomId}`}
        >
          Cancel
        </Link>
      </div>

      <div className={styles.typeList}>
        {TYPES.map((item) => {
          const active = selected === item.type;
          return (
            <button
              key={item.type}
              type="button"
              className={`${styles.rowCard} ${styles.typeChoice}${
                active ? ` ${styles.typeChoiceOn}` : ""
              }`}
              aria-pressed={active}
              onClick={() => setSelected(item.type)}
            >
              <div className={styles.rowMain}>
                <p className={styles.rowTitle}>{item.name}</p>
                <p className={styles.rowMeta}>{item.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className={`${styles.rowActions} ${styles.typeActions}`}>
        <button
          type="button"
          className={styles.primaryButton}
          disabled={!selected}
          onClick={() => {
            if (!selected) return;
            router.push(
              `/classrooms/${classroomId}/assignments/new/${selected}`,
            );
          }}
        >
          Continue
        </button>
      </div>
    </>
  );
}
