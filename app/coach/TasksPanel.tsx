"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  CoachCategory,
  CoachPriority,
  CoachTask,
  CoachTaskStatus,
} from "@/lib/coach/types";
import { formatDueLabel } from "./date";
import styles from "./coach.module.css";

type TasksPanelProps = {
  localDate: string;
  onChanged: () => Promise<void>;
};

type TaskView = "today" | "upcoming" | "all" | "completed";

const EMPTY_FORM = {
  title: "",
  description: "",
  dueDate: "",
  dueTime: "",
  priority: "medium" as CoachPriority,
  estimatedMinutes: "",
  category: "personal" as CoachCategory,
  status: "todo" as CoachTaskStatus,
};

function toDueAt(dueDate: string, dueTime: string): string | null {
  if (!dueDate) return null;
  const time = dueTime || "23:59";
  const parsed = new Date(`${dueDate}T${time}:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export default function TasksPanel({ localDate, onChanged }: TasksPanelProps) {
  const [view, setView] = useState<TaskView>("today");
  const [tasks, setTasks] = useState<CoachTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/coach/tasks?date=${encodeURIComponent(localDate)}&view=${view}`,
      );
      const payload = (await response.json()) as {
        tasks?: CoachTask[];
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? "Unable to load tasks. Please retry.");
        setLoading(false);
        return;
      }
      setTasks(payload.tasks ?? []);
      setLoading(false);
    } catch {
      setError("Unable to load tasks. Check your connection and retry.");
      setLoading(false);
    }
  }, [localDate, view]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveTask(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const body = {
      title: form.title,
      description: form.description || null,
      dueAt: toDueAt(form.dueDate, form.dueTime),
      priority: form.priority,
      estimatedMinutes: form.estimatedMinutes
        ? Number(form.estimatedMinutes)
        : null,
      category: form.category,
      status: form.status,
    };

    const url = editingId ? `/api/coach/tasks/${editingId}` : "/api/coach/tasks";
    const method = editingId ? "PATCH" : "POST";
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(payload.error ?? "Could not save task.");
      return;
    }
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
    await load();
    await onChanged();
  }

  function startEdit(task: CoachTask) {
    const due = task.dueAt ? new Date(task.dueAt) : null;
    setEditingId(task.id);
    setShowForm(true);
    setForm({
      title: task.title,
      description: task.description ?? "",
      dueDate: due
        ? `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`
        : "",
      dueTime: due
        ? `${String(due.getHours()).padStart(2, "0")}:${String(due.getMinutes()).padStart(2, "0")}`
        : "",
      priority: task.priority,
      estimatedMinutes: task.estimatedMinutes?.toString() ?? "",
      category: task.category,
      status: task.status,
    });
  }

  async function setStatus(task: CoachTask, status: CoachTaskStatus) {
    const response = await fetch(`/api/coach/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setError(payload.error ?? "Could not update task.");
      return;
    }
    await load();
    await onChanged();
  }

  async function remove(task: CoachTask) {
    if (!window.confirm(`Delete “${task.title}”?`)) return;
    const response = await fetch(`/api/coach/tasks/${task.id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setError(payload.error ?? "Could not delete task.");
      return;
    }
    await load();
    await onChanged();
  }

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Tasks</h2>
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => {
            setEditingId(null);
            setForm(EMPTY_FORM);
            setShowForm(true);
          }}
        >
          New task
        </button>
      </div>

      <div className={styles.viewTabs}>
        {(
          [
            ["today", "Today"],
            ["upcoming", "Upcoming"],
            ["all", "All"],
            ["completed", "Completed"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`${styles.viewTab}${view === id ? ` ${styles.viewTabActive}` : ""}`}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <div className={styles.errorBanner} role="alert">
          <p>{error}</p>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => void load()}
          >
            Retry
          </button>
        </div>
      ) : null}

      {showForm ? (
        <form className={styles.formGrid} onSubmit={saveTask}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Title</span>
            <input
              className={styles.input}
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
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
          <div className={styles.formRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Due date</span>
              <input
                className={styles.input}
                type="date"
                value={form.dueDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, dueDate: e.target.value }))
                }
              />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Due time</span>
              <input
                className={styles.input}
                type="time"
                value={form.dueTime}
                onChange={(e) =>
                  setForm((f) => ({ ...f, dueTime: e.target.value }))
                }
              />
            </label>
          </div>
          <div className={styles.formRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Priority</span>
              <select
                className={styles.select}
                value={form.priority}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    priority: e.target.value as CoachPriority,
                  }))
                }
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Est. minutes</span>
              <input
                className={styles.input}
                type="number"
                min={1}
                max={1440}
                value={form.estimatedMinutes}
                onChange={(e) =>
                  setForm((f) => ({ ...f, estimatedMinutes: e.target.value }))
                }
              />
            </label>
          </div>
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
              <span className={styles.fieldLabel}>Status</span>
              <select
                className={styles.select}
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value as CoachTaskStatus,
                  }))
                }
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </label>
          </div>
          <div className={styles.rowActions}>
            <button type="submit" className={styles.primaryButton}>
              {editingId ? "Save changes" : "Create task"}
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {loading ? <p className={styles.muted}>Loading tasks…</p> : null}

      {!loading && tasks.length === 0 ? (
        <div className={styles.emptyInline}>
          <p className={styles.muted}>Nothing on your list yet.</p>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setShowForm(true)}
          >
            Create a task
          </button>
        </div>
      ) : null}

      <ul className={styles.itemList}>
        {tasks.map((task) => (
          <li key={task.id} className={styles.itemCard}>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={task.status === "completed"}
                onChange={() =>
                  void setStatus(
                    task,
                    task.status === "completed" ? "todo" : "completed",
                  )
                }
              />
              <span className={styles.focusMain}>
                <span
                  className={`${styles.focusTitle}${
                    task.status === "completed" ? ` ${styles.doneTitle}` : ""
                  }`}
                >
                  {task.title}
                </span>
                <span className={styles.focusMeta}>
                  {task.category} · {task.priority}
                  {task.estimatedMinutes != null
                    ? ` · ${task.estimatedMinutes}m`
                    : ""}
                  {formatDueLabel(task.dueAt)
                    ? ` · ${formatDueLabel(task.dueAt)}`
                    : ""}
                </span>
              </span>
            </label>
            <div className={styles.rowActions}>
              <button
                type="button"
                className={styles.ghostButton}
                onClick={() => startEdit(task)}
              >
                Edit
              </button>
              <button
                type="button"
                className={styles.ghostButton}
                onClick={() => void remove(task)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
