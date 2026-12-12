"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Assignment, AssignmentProgress } from "@/lib/assignment/types";
import { validateGameDefinition } from "@/lib/games/validate";
import GamePlayer from "@/app/games/GamePlayer";
import { awardPetXp } from "@/lib/pets/client";
import styles from "../../../classrooms.module.css";

type Question = {
  id?: string;
  question?: string;
  choices?: string[];
  correctAnswer?: string;
};

type Card = { id?: string; front?: string; back?: string };

export default function StudentAssignmentView({
  classroomId,
  assignmentId,
}: {
  classroomId: string;
  assignmentId: string;
}) {
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [payload, setPayload] = useState<Record<string, unknown>>({});
  const [progress, setProgress] = useState<AssignmentProgress | null>(null);
  const [role, setRole] = useState<"teacher" | "student">("student");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [text, setText] = useState("");
  const [reviewed, setReviewed] = useState(0);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [playingGame, setPlayingGame] = useState(false);

  useEffect(() => {
    void fetch(`/api/classrooms/${classroomId}/assignments/${assignmentId}`)
      .then(async (response) => {
        const data = (await response.json()) as {
          assignment?: Assignment;
          payload?: Record<string, unknown>;
          progress?: AssignmentProgress | null;
          writtenSubmission?: string | null;
          role?: "teacher" | "student";
          error?: string;
        };
        if (!response.ok || !data.assignment) {
          setError(data.error ?? "Unable to load this assignment.");
          return;
        }
        setAssignment(data.assignment);
        setPayload(data.payload ?? {});
        setProgress(data.progress ?? null);
        setRole(data.role ?? "student");
        setText(data.writtenSubmission ?? "");
      })
      .catch(() => setError("Unable to load this assignment."));
  }, [classroomId, assignmentId]);

  async function submit(extra: Record<string, unknown> = {}) {
    setError(null);
    const questions = Array.isArray(payload.quizQuestions)
      ? (payload.quizQuestions as Question[])
      : [];
    const response = await fetch(
      `/api/classrooms/${classroomId}/assignments/${assignmentId}/submit`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: questions.map((question, index) => ({
            questionId: question.id ?? String(index),
            answer: answers[question.id ?? String(index)] ?? "",
          })),
          submissionText: text,
          reviewedCount: reviewed,
          ...extra,
        }),
      },
    );
    const data = (await response.json()) as {
      progress?: AssignmentProgress;
      error?: string;
    };
    if (!response.ok) {
      setError(data.error ?? "Could not submit.");
      return;
    }
    setProgress(data.progress ?? null);
    setMessage("Submitted.");
    void awardPetXp("assignment", 12);
  }

  if (error && !assignment) return <p className={styles.error}>{error}</p>;
  if (!assignment) return <p className={styles.empty}>Loading assignment…</p>;

  const questions = Array.isArray(payload.quizQuestions)
    ? (payload.quizQuestions as Question[])
    : [];
  const cards = Array.isArray(payload.flashcards) ? (payload.flashcards as Card[]) : [];
  const game = validateGameDefinition(payload.gameDefinition);

  return (
    <div className={styles.panel}>
      <p>
        <Link href={`/classrooms/${classroomId}`}>← Back to classroom</Link>
      </p>
      <h1 className={styles.panelTitle}>{assignment.title}</h1>
      <p className={styles.panelLead}>{assignment.instructions ?? assignment.description}</p>
      {assignment.dueAt ? (
        <p className={styles.hint}>Due {new Date(assignment.dueAt).toLocaleString()}</p>
      ) : null}
      {progress ? (
        <p className={styles.hint}>
          Status: {progress.status}
          {progress.score != null ? ` · Score ${progress.score}/${progress.maxScore ?? ""}` : ""}
          {progress.teacherFeedback ? ` · Feedback: ${progress.teacherFeedback}` : ""}
        </p>
      ) : null}

      {role === "teacher" ? (
        <p className={styles.hint}>Teacher preview. Students submit from this page.</p>
      ) : null}

      {(assignment.assignmentType === "quiz" ||
        assignment.assignmentType === "practice" ||
        assignment.assignmentType === "study_set") &&
        questions.map((question, index) => {
          const key = question.id ?? String(index);
          return (
            <label key={key} className={styles.field}>
              <span className={styles.fieldLabel}>{question.question}</span>
              {question.choices && question.choices.length > 0 ? (
                <select
                  className={styles.select}
                  value={answers[key] ?? ""}
                  onChange={(event) =>
                    setAnswers((current) => ({ ...current, [key]: event.target.value }))
                  }
                >
                  <option value="">Choose an answer</option>
                  {question.choices.map((choice) => (
                    <option key={choice} value={choice}>
                      {choice}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className={styles.input}
                  value={answers[key] ?? ""}
                  onChange={(event) =>
                    setAnswers((current) => ({ ...current, [key]: event.target.value }))
                  }
                />
              )}
            </label>
          );
        })}

      {assignment.assignmentType === "flashcards"
        ? cards.map((card, index) => {
            const key = card.id ?? String(index);
            return (
              <button
                key={key}
                type="button"
                className={styles.rowCard}
                onClick={() => {
                  setFlipped((current) => ({ ...current, [key]: !current[key] }));
                  setReviewed((count) => count + 1);
                }}
              >
                {flipped[key] ? card.back : card.front}
              </button>
            );
          })
        : null}

      {assignment.assignmentType === "short_answer" ||
      assignment.assignmentType === "ai_tutor" ? (
        <label className={styles.field}>
          <span className={styles.fieldLabel}>
            {assignment.assignmentType === "ai_tutor"
              ? "Notes from your tutor work"
              : "Your response"}
          </span>
          <textarea
            className={styles.textarea}
            rows={8}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
      ) : null}

      {assignment.assignmentType === "game" && game ? (
        playingGame ? (
          <GamePlayer
            definition={game}
            onExit={() => setPlayingGame(false)}
            onComplete={(score, maxScore) => {
              void submit({ score, maxScore });
              setPlayingGame(false);
            }}
          />
        ) : (
          <button type="button" className={styles.primaryButton} onClick={() => setPlayingGame(true)}>
            Play assigned game
          </button>
        )
      ) : null}

      {error ? <p className={styles.error}>{error}</p> : null}
      {message ? <p className={styles.success}>{message}</p> : null}

      {role === "student" && assignment.assignmentType !== "game" ? (
        <button type="button" className={styles.primaryButton} onClick={() => void submit()}>
          Submit
        </button>
      ) : null}
    </div>
  );
}
