"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "@/app/components/PageHeader";
import styles from "./classrooms.module.css";

const GRADES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export default function CreateClassroomForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState<number | "">("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/classrooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          subject: subject || null,
          grade: grade === "" ? null : grade,
          description: description || null,
        }),
      });

      const payload = (await response.json()) as {
        classroom?: { id: string };
        error?: string;
      };

      if (!response.ok || !payload.classroom) {
        setError(payload.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }

      router.replace(`/classrooms/${payload.classroom.id}`);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Create Classroom"
        description="Set up a new classroom and share the join code with students."
        backLabel="← Classrooms"
        onBack={() => router.push("/classrooms")}
      />

      <div className={styles.card}>
        <form onSubmit={handleSubmit}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Classroom name</span>
            <input
              className={styles.input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
              placeholder="e.g. 8th Grade Science"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Subject</span>
            <input
              className={styles.input}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={60}
              placeholder="e.g. Science"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Grade</span>
            <select
              className={styles.select}
              value={grade}
              onChange={(e) =>
                setGrade(
                  e.target.value === "" ? "" : Number(e.target.value),
                )
              }
            >
              <option value="">Select grade (optional)</option>
              {GRADES.map((value) => (
                <option key={value} value={value}>
                  Grade {value}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>
              Description <span className={styles.optional}>(optional)</span>
            </span>
            <textarea
              className={styles.textarea}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              placeholder="What will students learn in this classroom?"
            />
          </label>

          {error ? <p className={styles.error}>{error}</p> : null}

          <div className={styles.rowActions}>
            <Link className={styles.secondaryButton} href="/classrooms">
              Cancel
            </Link>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={submitting}
            >
              {submitting ? "Creating…" : "Create Classroom"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
