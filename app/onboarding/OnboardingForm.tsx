"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import type { UserRole } from "@/lib/profile/types";
import styles from "./onboarding.module.css";

const GRADES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export default function OnboardingForm() {
  const router = useRouter();
  const [role, setRole] = useState<UserRole | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [grade, setGrade] = useState<number | "">("");
  const [schoolName, setSchoolName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!role || submitting) {
      return;
    }

    setSubmitting(true);
    setError(null);

    const body =
      role === "student"
        ? { role, displayName, grade }
        : { role, displayName, schoolName: schoolName || null };

    try {
      const response = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(payload?.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <p className={styles.eyebrow}>Project Lighthouse</p>
        <h1 className={styles.title}>Set up your Lighthouse profile</h1>
        <p className={styles.lead}>
          Choose how you&apos;ll use Project Lighthouse.
        </p>

        <div className={styles.roleGrid} role="group" aria-label="Choose your role">
          <button
            type="button"
            className={`${styles.roleCard} ${
              role === "student" ? styles.roleCardActive : ""
            }`}
            aria-pressed={role === "student"}
            onClick={() => setRole("student")}
          >
            <span className={styles.roleLabel}>Student</span>
            <span className={styles.roleCopy}>
              Use the AI Tutor, study tools, quizzes, and join classrooms.
            </span>
          </button>

          <button
            type="button"
            className={`${styles.roleCard} ${
              role === "teacher" ? styles.roleCardActive : ""
            }`}
            aria-pressed={role === "teacher"}
            onClick={() => setRole("teacher")}
          >
            <span className={styles.roleLabel}>Teacher</span>
            <span className={styles.roleCopy}>
              Create classrooms, assign learning activities, and guide student
              progress.
            </span>
          </button>
        </div>

        {role ? (
          <form className={styles.form} onSubmit={handleSubmit}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Display name</span>
              <input
                className={styles.input}
                name="displayName"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={60}
                required
                autoComplete="nickname"
                placeholder="How should we greet you?"
              />
            </label>

            {role === "student" ? (
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Grade</span>
                <select
                  className={styles.input}
                  name="grade"
                  value={grade}
                  onChange={(event) =>
                    setGrade(
                      event.target.value === ""
                        ? ""
                        : Number(event.target.value),
                    )
                  }
                  required
                >
                  <option value="">Select grade</option>
                  {GRADES.map((value) => (
                    <option key={value} value={value}>
                      Grade {value}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className={styles.field}>
                <span className={styles.fieldLabel}>
                  School or organization{" "}
                  <span className={styles.optional}>(optional)</span>
                </span>
                <input
                  className={styles.input}
                  name="schoolName"
                  value={schoolName}
                  onChange={(event) => setSchoolName(event.target.value)}
                  maxLength={120}
                  placeholder="School or organization name"
                />
              </label>
            )}

            {error ? <p className={styles.error}>{error}</p> : null}

            <button
              type="submit"
              className={styles.submit}
              disabled={submitting}
            >
              {submitting ? "Saving…" : "Finish Setup"}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
