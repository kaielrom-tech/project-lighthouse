"use client";

import { FormEvent, useState } from "react";
import type {
  CoachCategory,
  CoachRoutine,
  CoachRoutineCompletion,
} from "@/lib/coach/types";
import { isRoutineDueOnDate } from "@/lib/coach/prioritize";
import styles from "./coach.module.css";

type RoutinesPanelProps = {
  routines: CoachRoutine[];
  completions: CoachRoutineCompletion[];
  localDate: string;
  onChanged: () => Promise<void>;
};

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const EMPTY = {
  name: "",
  description: "",
  daysOfWeek: [1, 2, 3, 4, 5] as number[],
  preferredTime: "",
  category: "personal" as CoachCategory,
  active: true,
};

export default function RoutinesPanel({
  routines,
  completions,
  localDate,
  onChanged,
}: RoutinesPanelProps) {
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const completedIds = new Set(completions.map((c) => c.routineId));

  async function createRoutine(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const response = await fetch("/api/coach/routines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        description: form.description || null,
        daysOfWeek: form.daysOfWeek,
        preferredTime: form.preferredTime || null,
        category: form.category,
        active: form.active,
      }),
    });
    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(payload.error ?? "Could not create routine.");
      return;
    }
    setForm(EMPTY);
    setShowForm(false);
    await onChanged();
  }

  async function toggleComplete(routine: CoachRoutine) {
    const done = completedIds.has(routine.id);
    const response = await fetch(`/api/coach/routines/${routine.id}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: localDate, completed: !done }),
    });
    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setError(payload.error ?? "Could not update routine.");
      return;
    }
    await onChanged();
  }

  async function remove(routine: CoachRoutine) {
    if (!window.confirm(`Delete routine “${routine.name}”?`)) return;
    const response = await fetch(`/api/coach/routines/${routine.id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setError(payload.error ?? "Could not delete routine.");
      return;
    }
    await onChanged();
  }

  function toggleDay(day: number) {
    setForm((f) => {
      const has = f.daysOfWeek.includes(day);
      return {
        ...f,
        daysOfWeek: has
          ? f.daysOfWeek.filter((d) => d !== day)
          : [...f.daysOfWeek, day].sort((a, b) => a - b),
      };
    });
  }

  const dueToday = routines.filter((r) => isRoutineDueOnDate(r, localDate));

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Routines</h2>
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => setShowForm(true)}
        >
          New routine
        </button>
      </div>

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      {dueToday.length > 0 ? (
        <div className={styles.subBlock}>
          <h3 className={styles.subTitle}>Today</h3>
          <ul className={styles.itemList}>
            {dueToday.map((routine) => (
              <li key={routine.id} className={styles.itemCard}>
                <label className={styles.checkRow}>
                  <input
                    type="checkbox"
                    checked={completedIds.has(routine.id)}
                    onChange={() => void toggleComplete(routine)}
                  />
                  <span className={styles.focusMain}>
                    <span className={styles.focusTitle}>{routine.name}</span>
                    <span className={styles.focusMeta}>
                      {routine.category}
                      {routine.preferredTime
                        ? ` · ${routine.preferredTime.slice(0, 5)}`
                        : ""}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {showForm ? (
        <form className={styles.formGrid} onSubmit={createRoutine}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Name</span>
            <input
              className={styles.input}
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Pack school bag"
            />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Description (optional)</span>
            <textarea
              className={styles.textarea}
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              rows={2}
            />
          </label>
          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>Days</legend>
            <div className={styles.dayRow}>
              {DAY_LABELS.map((label, day) => (
                <label key={label} className={styles.dayChip}>
                  <input
                    type="checkbox"
                    checked={form.daysOfWeek.includes(day)}
                    onChange={() => toggleDay(day)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className={styles.formRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Preferred time</span>
              <input
                className={styles.input}
                type="time"
                value={form.preferredTime}
                onChange={(e) =>
                  setForm((f) => ({ ...f, preferredTime: e.target.value }))
                }
              />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Category</span>
              <select
                className={styles.select}
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    category: e.target.value as CoachCategory,
                  }))
                }
              >
                <option value="school">School</option>
                <option value="personal">Personal</option>
                <option value="sports">Sports</option>
                <option value="other">Other</option>
              </select>
            </label>
          </div>
          <div className={styles.rowActions}>
            <button type="submit" className={styles.primaryButton}>
              Create routine
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {routines.length === 0 ? (
        <div className={styles.emptyInline}>
          <p className={styles.muted}>
            Build a routine that makes your day easier.
          </p>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setShowForm(true)}
          >
            Create a routine
          </button>
        </div>
      ) : (
        <>
          <h3 className={styles.subTitle}>All routines</h3>
          <ul className={styles.itemList}>
            {routines.map((routine) => (
              <li key={routine.id} className={styles.itemCard}>
                <div className={styles.focusMain}>
                  <p className={styles.focusTitle}>{routine.name}</p>
                  <p className={styles.focusMeta}>
                    {routine.daysOfWeek.map((d) => DAY_LABELS[d]).join(" · ")}
                    {routine.active ? "" : " · inactive"}
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.ghostButton}
                  onClick={() => void remove(routine)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
