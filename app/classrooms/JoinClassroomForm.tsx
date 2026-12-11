"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "@/app/components/PageHeader";
import styles from "./classrooms.module.css";

export default function JoinClassroomForm() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState("");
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
      const response = await fetch("/api/classrooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ joinCode }),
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
        title="Join Classroom"
        description="Enter the 6-character code from your teacher."
        backLabel="← My Classrooms"
        onBack={() => router.push("/classrooms")}
      />

      <div className={styles.card}>
        <form onSubmit={handleSubmit}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Join code</span>
            <input
              className={styles.input}
              value={joinCode}
              onChange={(e) =>
                setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
              }
              maxLength={6}
              minLength={6}
              required
              placeholder="ABC123"
              autoComplete="off"
              style={{
                fontFamily: "ui-monospace, monospace",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
              }}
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
              {submitting ? "Joining…" : "Join Classroom"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
