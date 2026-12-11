"use client";

import { FormEvent, useState } from "react";
import type {
  CoachCategory,
  CoachGoal,
  CoachGoalStatus,
} from "@/lib/coach/types";
import styles from "./coach.module.css";

type GoalsPanelProps = {
  goals: CoachGoal[];
  onChanged: () => Promise<void>;
};

const EMPTY = {
  title: "",
  description: "",
  category: "personal" as CoachCategory,
  targetDate: "",
  status: "active" as CoachGoalStatus,
};

export default function GoalsPanel({ goals, onChanged }: GoalsPanelProps) {
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<string, string>>(
    {},
  );

  async function createGoal(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const response = await fetch("/api/coach/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        description: form.description || null,
        category: form.category,
        targetDate: form.targetDate || null,
        status: form.status,
        progress: 0,
      }),
    });
    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(payload.error ?? "Could not create goal.");
      return;
    }
    setForm(EMPTY);
    setShowForm(false);
    await onChanged();
  }

  async function setGoalStatus(goal: CoachGoal, status: CoachGoalStatus) {
    const response = await fetch(`/api/coach/goals/${goal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setError(payload.error ?? "Could not update goal.");
      return;
    }
    await onChanged();
  }

  async function removeGoal(goal: CoachGoal) {
    if (!window.confirm(`Delete goal “${goal.title}”?`)) return;
    const response = await fetch(`/api/coach/goals/${goal.id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setError(payload.error ?? "Could not delete goal.");
      return;
    }
    await onChanged();
  }

  async function addMilestone(goalId: string) {
    const title = (milestoneDrafts[goalId] ?? "").trim();
    if (!title) return;
    const response = await fetch(`/api/coach/goals/${goalId}/milestones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setError(payload.error ?? "Could not add milestone.");
      return;
    }
    setMilestoneDrafts((d) => ({ ...d, [goalId]: "" }));
    await onChanged();
  }

  async function toggleMilestone(
    goalId: string,
    milestoneId: string,
    completed: boolean,
  ) {
    const response = await fetch(
      `/api/coach/goals/${goalId}/milestones/${milestoneId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      },
    );
    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setError(payload.error ?? "Could not update milestone.");
      return;
    }
    await onChanged();
  }

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Goals</h2>
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => setShowForm(true)}
        >
          New goal
        </button>
      </div>

      {error ? <p className={styles.errorBanner}>{error}</p> : null}

      {showForm ? (
        <form className={styles.formGrid} onSubmit={createGoal}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Title</span>
            <input
              className={styles.input}
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Finish my science fair project"
            />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Description</span>
            <textarea
              className={styles.textarea}
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              rows={2}
            />
          </label>
          <div className={styles.formRow}>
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
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Target date</span>
              <input
                className={styles.input}
                type="date"
                value={form.targetDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, targetDate: e.target.value }))
                }
              />
            </label>
          </div>
          <div className={styles.rowActions}>
            <button type="submit" className={styles.primaryButton}>
              Create goal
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

      {goals.length === 0 ? (
        <div className={styles.emptyInline}>
          <p className={styles.muted}>What are you working toward?</p>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setShowForm(true)}
          >
            Create a goal
          </button>
        </div>
      ) : null}

      <ul className={styles.itemList}>
        {goals.map((goal) => (
          <li key={goal.id} className={styles.itemCardStacked}>
            <div className={styles.goalHeader}>
              <div>
                <p className={styles.focusTitle}>{goal.title}</p>
                <p className={styles.focusMeta}>
                  {goal.category} · {goal.status}
                  {goal.targetDate ? ` · target ${goal.targetDate}` : ""}
                </p>
              </div>
              <div className={styles.rowActions}>
                {goal.status !== "completed" ? (
                  <button
                    type="button"
                    className={styles.ghostButton}
                    onClick={() => void setGoalStatus(goal, "completed")}
                  >
                    Complete
                  </button>
                ) : null}
                {goal.status === "active" ? (
                  <button
                    type="button"
                    className={styles.ghostButton}
                    onClick={() => void setGoalStatus(goal, "paused")}
                  >
                    Pause
                  </button>
                ) : null}
                {goal.status === "paused" ? (
                  <button
                    type="button"
                    className={styles.ghostButton}
                    onClick={() => void setGoalStatus(goal, "active")}
                  >
                    Resume
                  </button>
                ) : null}
                <button
                  type="button"
                  className={styles.ghostButton}
                  onClick={() => void removeGoal(goal)}
                >
                  Delete
                </button>
              </div>
            </div>

            <div className={styles.progressTrack} aria-hidden="true">
              <div
                className={styles.progressFill}
                style={{ width: `${goal.progress}%` }}
              />
            </div>
            <p className={styles.focusMeta}>{goal.progress}% complete</p>

            <ul className={styles.milestoneList}>
              {goal.milestones.map((m) => (
                <li key={m.id}>
                  <label className={styles.checkRow}>
                    <input
                      type="checkbox"
                      checked={m.completed}
                      onChange={() =>
                        void toggleMilestone(goal.id, m.id, !m.completed)
                      }
                    />
                    <span
                      className={
                        m.completed ? styles.doneTitle : undefined
                      }
                    >
                      {m.title}
                    </span>
                  </label>
                </li>
              ))}
            </ul>

            <form
              className={styles.inlineForm}
              onSubmit={(e) => {
                e.preventDefault();
                void addMilestone(goal.id);
              }}
            >
              <input
                className={styles.input}
                placeholder="Add a milestone"
                value={milestoneDrafts[goal.id] ?? ""}
                onChange={(e) =>
                  setMilestoneDrafts((d) => ({
                    ...d,
                    [goal.id]: e.target.value,
                  }))
                }
              />
              <button type="submit" className={styles.secondaryButton}>
                Add
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
