"use client";

import { FormEvent, useState } from "react";
import type {
  CoachRoutine,
  CoachRoutineCompletion,
  CoachTodaySnapshot,
  FocusItem,
} from "@/lib/coach/types";
import { formatDueLabel } from "./date";
import { isRoutineDueOnDate } from "@/lib/coach/prioritize";
import styles from "./coach.module.css";

type TodayPanelProps = {
  snapshot: CoachTodaySnapshot;
  localDate: string;
  routines: CoachRoutine[];
  completions: CoachRoutineCompletion[];
  onRefresh: () => Promise<void>;
  onOpenTasks: () => void;
  onOpenGoals: () => void;
  onOpenRoutines: () => void;
  onAskCoach: (message: string) => void;
};

const ASK_EXAMPLES = [
  "What should I work on first?",
  "Plan my afternoon.",
  "I have too much to do tonight.",
  "Help me stop procrastinating on this project.",
];

function typeLabel(type: FocusItem["type"]): string {
  switch (type) {
    case "school":
      return "School";
    case "goal":
      return "Goal";
    case "routine":
      return "Routine";
    default:
      return "Task";
  }
}

export default function TodayPanel({
  snapshot,
  localDate,
  routines,
  completions,
  onRefresh,
  onOpenTasks,
  onOpenGoals,
  onOpenRoutines,
  onAskCoach,
}: TodayPanelProps) {
  const [quickTitle, setQuickTitle] = useState("");
  const [askText, setAskText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const completedRoutineIds = new Set(completions.map((c) => c.routineId));
  const todaysRoutines = routines.filter((r) =>
    isRoutineDueOnDate(r, localDate),
  );

  async function quickAdd(event: FormEvent) {
    event.preventDefault();
    if (!quickTitle.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/coach/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: quickTitle.trim(),
          priority: "medium",
          category: "personal",
          status: "todo",
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "Could not add task.");
        setBusy(false);
        return;
      }
      setQuickTitle("");
      await onRefresh();
      setBusy(false);
    } catch {
      setError("Could not add task.");
      setBusy(false);
    }
  }

  async function toggleFocus(item: FocusItem) {
    setBusy(true);
    setError(null);
    try {
      if (item.type === "routine") {
        const done = completedRoutineIds.has(item.sourceId);
        const response = await fetch(
          `/api/coach/routines/${item.sourceId}/complete`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: localDate, completed: !done }),
          },
        );
        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          setError(payload.error ?? "Could not update routine.");
          setBusy(false);
          return;
        }
      } else if (item.type === "task" || item.type === "school") {
        const response = await fetch(`/api/coach/tasks/${item.sourceId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "completed" }),
        });
        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          setError(payload.error ?? "Could not update task.");
          setBusy(false);
          return;
        }
      } else {
        setBusy(false);
        onOpenGoals();
        return;
      }
      await onRefresh();
      setBusy(false);
    } catch {
      setError("Could not update item.");
      setBusy(false);
    }
  }

  const clear =
    snapshot.focus.length === 0 &&
    snapshot.tasksRemaining === 0 &&
    todaysRoutines.length === 0;

  return (
    <>
      <p className={styles.summary}>Here&apos;s what matters today.</p>

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Today&apos;s Focus</h2>
          <button type="button" className={styles.ghostButton} onClick={onOpenTasks}>
            All tasks
          </button>
        </div>
        {clear ? (
          <div className={styles.emptyInline}>
            <p className={styles.muted}>You&apos;re clear for now.</p>
            <button type="button" className={styles.secondaryButton} onClick={onOpenTasks}>
              Add a task
            </button>
          </div>
        ) : (
          <ul className={styles.focusList}>
            {snapshot.focus.map((item) => (
              <li key={item.id} className={styles.focusRow}>
                <label className={styles.checkRow}>
                  <input
                    type="checkbox"
                    checked={false}
                    disabled={busy || item.type === "goal"}
                    onChange={() => void toggleFocus(item)}
                    aria-label={`Complete ${item.title}`}
                  />
                  <span className={styles.focusMain}>
                    <span className={styles.focusTitle}>{item.title}</span>
                    <span className={styles.focusMeta}>
                      {typeLabel(item.type)}
                      {item.priority !== "medium"
                        ? ` · ${item.priority}`
                        : ""}
                      {formatDueLabel(item.dueAt)
                        ? ` · ${formatDueLabel(item.dueAt)}`
                        : ""}
                    </span>
                  </span>
                </label>
                <span className={`${styles.chip} ${styles[`prio_${item.priority}`]}`}>
                  {item.priority}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Quick Add</h2>
        <form className={styles.inlineForm} onSubmit={quickAdd}>
          <input
            className={styles.input}
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="What do you need to get done?"
            maxLength={160}
            disabled={busy}
          />
          <button
            type="submit"
            className={styles.primaryButton}
            disabled={busy || !quickTitle.trim()}
          >
            Add
          </button>
        </form>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Progress</h2>
        <div className={styles.statGrid}>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{snapshot.tasksCompletedToday}</span>
            <span className={styles.statLabel}>Tasks completed today</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{snapshot.tasksRemaining}</span>
            <span className={styles.statLabel}>Tasks remaining</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>
              {snapshot.routinesCompletedToday}/{snapshot.routinesDueToday}
            </span>
            <span className={styles.statLabel}>Routines today</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{snapshot.activeGoals}</span>
            <span className={styles.statLabel}>Active goals</span>
            <button type="button" className={styles.ghostButton} onClick={onOpenGoals}>
              View
            </button>
          </div>
        </div>
        {todaysRoutines.length > 0 ? (
          <button
            type="button"
            className={styles.secondaryButton}
            style={{ marginTop: "var(--space-4)" }}
            onClick={onOpenRoutines}
          >
            Today&apos;s routines
          </button>
        ) : null}
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Ask Coach</h2>
        <p className={styles.muted}>What do you need help figuring out?</p>
        <form
          className={styles.inlineForm}
          onSubmit={(e) => {
            e.preventDefault();
            if (!askText.trim()) return;
            onAskCoach(askText.trim());
            setAskText("");
          }}
        >
          <input
            className={styles.input}
            value={askText}
            onChange={(e) => setAskText(e.target.value)}
            placeholder="What should I work on first?"
            maxLength={500}
          />
          <button
            type="submit"
            className={styles.primaryButton}
            disabled={!askText.trim()}
          >
            Ask
          </button>
        </form>
        <div className={styles.exampleRow}>
          {ASK_EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className={styles.exampleChip}
              onClick={() => onAskCoach(example)}
            >
              {example}
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
