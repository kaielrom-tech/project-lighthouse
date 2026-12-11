"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import type { UserProfile } from "@/lib/profile/types";
import styles from "./account.module.css";

const GRADES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

type AccountSettingsFormProps = {
  profile: UserProfile;
};

export default function AccountSettingsForm({
  profile,
}: AccountSettingsFormProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [grade, setGrade] = useState<number | "">(profile.grade ?? "");
  const [schoolName, setSchoolName] = useState(profile.schoolName ?? "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    const body =
      profile.role === "student"
        ? { displayName, grade }
        : { displayName, schoolName: schoolName || null };

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        profile?: UserProfile;
      } | null;

      if (!response.ok) {
        setError(payload?.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }

      if (payload?.profile) {
        setDisplayName(payload.profile.displayName);
        setGrade(payload.profile.grade ?? "");
        setSchoolName(payload.profile.schoolName ?? "");
      }

      setSuccess("Profile updated.");
      setSubmitting(false);
    } catch {
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <p className={styles.eyebrow}>Account</p>
        <h1 className={styles.title}>Profile settings</h1>
        <p className={styles.lead}>
          Update how you appear in Project Lighthouse. Your role cannot be
          changed.
        </p>

        <p className={styles.roleBadge}>
          {profile.role === "student" ? "Student" : "Teacher"}
        </p>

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
            />
          </label>

          {profile.role === "student" ? (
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
              />
            </label>
          )}

          {error ? <p className={styles.error}>{error}</p> : null}
          {success ? <p className={styles.success}>{success}</p> : null}

          <div className={styles.actions}>
            <Link className={styles.secondaryLink} href="/">
              Back to Lighthouse
            </Link>
            <button
              type="submit"
              className={styles.submit}
              disabled={submitting}
            >
              {submitting ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
