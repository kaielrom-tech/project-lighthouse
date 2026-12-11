"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./access.module.css";

type AccessGateFormProps = {
  nextPath: string;
};

export default function AccessGateForm({ nextPath }: AccessGateFormProps) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, next: nextPath }),
      });
      const payload = (await response.json()) as {
        error?: string;
        next?: string;
      };

      if (!response.ok) {
        setError(
          payload.error ?? "That access code is incorrect. Please try again.",
        );
        setSubmitting(false);
        return;
      }

      router.replace(payload.next ?? nextPath);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <label className={styles.field}>
        <span className={styles.label}>Access code</span>
        <input
          className={styles.input}
          type="password"
          name="access-code"
          autoComplete="off"
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value)}
          disabled={submitting}
          required
        />
      </label>

      {error ? <p className={styles.error}>{error}</p> : null}

      <button className={styles.submit} type="submit" disabled={submitting || !code.trim()}>
        {submitting ? "Checking…" : "Continue"}
      </button>
    </form>
  );
}
