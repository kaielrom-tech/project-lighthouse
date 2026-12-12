"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Assignment } from "@/lib/assignment/types";
import type { Classroom, ClassroomMember } from "@/lib/classroom/types";
import styles from "./classrooms.module.css";

function formatType(type: Assignment["assignmentType"]): string {
  switch (type) {
    case "quiz":
      return "Quiz";
    case "flashcards":
      return "Flashcards";
    case "study_set":
      return "Study Set";
    case "ai_tutor":
      return "AI Tutor Task";
    case "short_answer":
      return "Written Assignment";
    case "game":
      return "Study Game";
    case "practice":
      return "Practice";
    default:
      return type;
  }
}

function AssignmentList({
  title,
  items,
  classroomId,
}: {
  title: string;
  items: Assignment[];
  classroomId: string;
}) {
  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      {items.length === 0 ? (
        <p className={styles.empty}>No {title.toLowerCase()} yet.</p>
      ) : (
        <div className={styles.list}>
          {items.map((assignment) => (
            <div key={assignment.id} className={styles.rowCard}>
              <div className={styles.rowMain}>
                <p className={styles.rowTitle}>
                  <Link href={`/classrooms/${classroomId}/assignments/${assignment.id}`}>
                    {assignment.title}
                  </Link>
                </p>
                <p className={styles.rowMeta}>
                  {[
                    formatType(assignment.assignmentType),
                    assignment.dueAt
                      ? `Due ${new Date(assignment.dueAt).toLocaleDateString()}`
                      : "No due date",
                    assignment.status,
                  ].join(" · ")}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** Teacher Assignments tab with working Create Assignment link. */
export function AssignmentsPanel({ classroomId }: { classroomId: string }) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch(
          `/api/classrooms/${classroomId}/assignments`,
        );
        const payload = (await response.json()) as {
          assignments?: Assignment[];
          error?: string;
        };
        if (!response.ok) {
          setError(payload.error ?? "Unable to load assignments.");
          setLoading(false);
          return;
        }
        setAssignments(payload.assignments ?? []);
        setLoading(false);
      } catch {
        setError("Unable to load assignments.");
        setLoading(false);
      }
    }
    void load();
  }, [classroomId]);

  const drafts = assignments.filter((a) => a.status === "draft");
  const published = assignments.filter((a) => a.status === "published");
  const archived = assignments.filter((a) => a.status === "archived");

  return (
    <div className={styles.panel}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.panelTitle}>Assignments</h2>
          <p className={styles.panelLead}>
            Create quizzes, flashcards, Study Sets, Tutor tasks, and written work
            for this classroom.
          </p>
        </div>
        <Link
          className={styles.primaryButton}
          href={`/classrooms/${classroomId}/assignments/new`}
        >
          + Create Assignment
        </Link>
      </div>

      {error ? <p className={styles.error}>{error}</p> : null}
      {loading ? <p className={styles.empty}>Loading assignments…</p> : null}

      {!loading && !error ? (
        <>
          <AssignmentList title="Draft" items={drafts} classroomId={classroomId} />
          <AssignmentList title="Published" items={published} classroomId={classroomId} />
          <AssignmentList title="Archived" items={archived} classroomId={classroomId} />
        </>
      ) : null}
    </div>
  );
}

type GradebookPayload = {
  students: Array<{ id: string; name: string }>;
  assignments: Assignment[];
  cells: Array<{
    studentProfileId: string;
    assignmentId: string;
    status: string;
    score: number | null;
    maxScore: number | null;
    feedback: string | null;
  }>;
};

export function StudentWorkPanel({
  members,
  classroomId,
}: {
  members: ClassroomMember[];
  classroomId: string;
}) {
  const [studentId, setStudentId] = useState("");
  const [gradebook, setGradebook] = useState<GradebookPayload | null>(null);
  const [sortKey, setSortKey] = useState<"name" | "score">("name");
  const [error, setError] = useState<string | null>(null);
  const [scoreDraft, setScoreDraft] = useState("");
  const [feedbackDraft, setFeedbackDraft] = useState("");
  const [assignmentId, setAssignmentId] = useState("");
  const [analytics, setAnalytics] = useState<{
    completionRate: number;
    averagePercentage: number | null;
    recommendations: string[];
    assignmentSummaries: Array<{ title: string; submitted: number; averagePercentage: number | null }>;
  } | null>(null);

  async function load() {
    const response = await fetch(`/api/classrooms/${classroomId}/gradebook`);
    const payload = (await response.json()) as GradebookPayload & { error?: string };
    if (!response.ok) {
      setError(payload.error ?? "Unable to load student work.");
      return;
    }
    setGradebook(payload);
    const analyticsResponse = await fetch(`/api/classrooms/${classroomId}/analytics`);
    if (analyticsResponse.ok) {
      setAnalytics(await analyticsResponse.json());
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classroomId]);

  const students = [...(gradebook?.students ?? [])].sort((a, b) => {
    if (sortKey === "name") return a.name.localeCompare(b.name);
    const score = (id: string) =>
      (gradebook?.cells ?? [])
        .filter((cell) => cell.studentProfileId === id && cell.score != null)
        .reduce((sum, cell) => sum + (cell.score ?? 0), 0);
    return score(b.id) - score(a.id);
  });

  return (
    <div className={styles.panel}>
      <h2 className={styles.panelTitle}>Student Work</h2>
      <p className={styles.panelLead}>
        Gradebook for this classroom only. Scores stay private to the teacher and
        the student who earned them.
      </p>
      {error ? <p className={styles.error}>{error}</p> : null}
      <div className={styles.rowActions}>
        <a className={styles.secondaryButton} href={`/api/classrooms/${classroomId}/gradebook/csv`}>
          Export CSV
        </a>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => setSortKey(sortKey === "name" ? "score" : "name")}
        >
          Sort by {sortKey === "name" ? "score" : "name"}
        </button>
      </div>

      {members.length === 0 ? (
        <p className={styles.empty}>No students have joined yet.</p>
      ) : (
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Filter student</span>
          <select
            className={styles.select}
            value={studentId}
            onChange={(event) => setStudentId(event.target.value)}
          >
            <option value="">All students</option>
            {members.map((member) => (
              <option key={member.id} value={member.studentProfileId}>
                {member.displayName}
              </option>
            ))}
          </select>
        </label>
      )}

      {gradebook ? (
        <div style={{ overflowX: "auto" }}>
          <table className={styles.membersTable}>
            <thead>
              <tr>
                <th>Student</th>
                {gradebook.assignments.map((assignment) => (
                  <th key={assignment.id}>{assignment.title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students
                .filter((student) => !studentId || student.id === studentId)
                .map((student) => (
                  <tr key={student.id}>
                    <td>{student.name}</td>
                    {gradebook.assignments.map((assignment) => {
                      const cell = gradebook.cells.find(
                        (item) =>
                          item.studentProfileId === student.id &&
                          item.assignmentId === assignment.id,
                      );
                      return (
                        <td key={assignment.id}>
                          {cell
                            ? cell.score != null
                              ? `${cell.score}/${cell.maxScore ?? ""}`
                              : cell.status
                            : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.empty}>Loading gradebook…</p>
      )}

      <h3 className={styles.sectionTitle}>Adjust a grade</h3>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Assignment</span>
        <select
          className={styles.select}
          value={assignmentId}
          onChange={(event) => setAssignmentId(event.target.value)}
        >
          <option value="">Choose assignment</option>
          {(gradebook?.assignments ?? []).map((assignment) => (
            <option key={assignment.id} value={assignment.id}>
              {assignment.title}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Score</span>
        <input
          className={styles.input}
          value={scoreDraft}
          onChange={(event) => setScoreDraft(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Feedback</span>
        <textarea
          className={styles.textarea}
          value={feedbackDraft}
          onChange={(event) => setFeedbackDraft(event.target.value)}
        />
      </label>
      <button
        type="button"
        className={styles.primaryButton}
        onClick={async () => {
          if (!studentId || !assignmentId) {
            setError("Choose a student and assignment first.");
            return;
          }
          const response = await fetch(`/api/classrooms/${classroomId}/gradebook`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              studentProfileId: studentId,
              assignmentId,
              score: scoreDraft,
              feedback: feedbackDraft,
              status: "completed",
            }),
          });
          if (!response.ok) {
            const payload = (await response.json()) as { error?: string };
            setError(payload.error ?? "Could not update grade.");
            return;
          }
          await load();
        }}
      >
        Save adjustment
      </button>

      {analytics ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Analytics</h3>
          <p className={styles.hint}>
            Completion {analytics.completionRate}% · Average score{" "}
            {analytics.averagePercentage ?? "—"}%
          </p>
          <p className={styles.hint}>
            Recommendations below are suggestions from classroom scores, not
            private coach or tutor data.
          </p>
          <ul>
            {analytics.assignmentSummaries.map((item) => (
              <li key={item.title}>
                {item.title}: {item.submitted} submissions
                {item.averagePercentage != null ? ` · ${item.averagePercentage}%` : ""}
              </li>
            ))}
            {analytics.recommendations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

type LiveSession = {
  id: string;
  title: string;
  session_code: string;
  status: string;
};

export function LivePanel({ classroomId }: { classroomId: string }) {
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [title, setTitle] = useState("Live review");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [mode, setMode] = useState("individual");
  const [showRankings, setShowRankings] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [state, setState] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const response = await fetch(`/api/classrooms/${classroomId}/live`);
    const payload = (await response.json()) as { sessions?: LiveSession[]; error?: string };
    if (!response.ok) {
      setError(payload.error ?? "Unable to load live sessions.");
      return;
    }
    setSessions(payload.sessions ?? []);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classroomId]);

  useEffect(() => {
    if (!activeId) return;
    const timer = window.setInterval(() => {
      void fetch(`/api/live/${activeId}`)
        .then((response) => response.json())
        .then((payload) => setState(payload));
    }, 2000);
    return () => window.clearInterval(timer);
  }, [activeId]);

  async function createSession() {
    const response = await fetch(`/api/classrooms/${classroomId}/live`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, topic, difficulty, mode, showRankings }),
    });
    const payload = (await response.json()) as { session?: LiveSession; error?: string };
    if (!response.ok || !payload.session) {
      setError(payload.error ?? "Could not create session.");
      return;
    }
    setActiveId(payload.session.id);
    await load();
  }

  async function patch(body: Record<string, unknown>) {
    if (!activeId) return;
    await fetch(`/api/live/${activeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  return (
    <div className={styles.panel}>
      <h2 className={styles.panelTitle}>Live Classroom</h2>
      <p className={styles.panelLead}>
        Students join with a session code. Results stay inside this classroom.
      </p>
      {error ? <p className={styles.error}>{error}</p> : null}
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Title</span>
        <input className={styles.input} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Topic</span>
        <input className={styles.input} value={topic} onChange={(e) => setTopic(e.target.value)} />
      </label>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Difficulty</span>
        <select
          className={styles.select}
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
        >
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </label>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Mode</span>
        <select className={styles.select} value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="individual">Individual</option>
          <option value="collaborative">Collaborative</option>
        </select>
      </label>
      <label className={styles.field}>
        <span>
          <input
            type="checkbox"
            checked={showRankings}
            onChange={(e) => setShowRankings(e.target.checked)}
          />{" "}
          Show optional rankings
        </span>
      </label>
      <button type="button" className={styles.primaryButton} onClick={() => void createSession()}>
        Create Live Session
      </button>

      <div className={styles.list} style={{ marginTop: "1rem" }}>
        {sessions.map((session) => (
          <button
            key={session.id}
            type="button"
            className={styles.rowCard}
            onClick={() => setActiveId(session.id)}
          >
            {session.title} · {session.session_code} · {session.status}
          </button>
        ))}
      </div>

      {state ? (
        <section className={styles.section}>
          <p>
            Code {String(state.sessionCode ?? "")} · {String(state.status ?? "")}
          </p>
          <div className={styles.rowActions}>
            <button type="button" className={styles.primaryButton} onClick={() => void patch({ status: "live" })}>
              Start
            </button>
            <button type="button" className={styles.secondaryButton} onClick={() => void patch({ status: "paused" })}>
              Pause
            </button>
            <button type="button" className={styles.secondaryButton} onClick={() => void patch({ status: "ended" })}>
              End
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() =>
                void patch({ currentIndex: Number(state.currentIndex ?? 0) + 1 })
              }
            >
              Next question
            </button>
          </div>
          <p className={styles.hint}>
            Participants:{" "}
            {Array.isArray(state.participants) ? state.participants.length : 0}
          </p>
          {Array.isArray(state.participants)
            ? (state.participants as Array<{ display_name: string; score: number; connected: boolean }>).map(
                (participant) => (
                  <p key={participant.display_name}>
                    {participant.display_name}: {participant.score}
                    {participant.connected ? "" : " (reconnecting)"}
                  </p>
                ),
              )
            : null}
          {Array.isArray(state.report)
            ? (state.report as Array<{ prompt: string; misses: number }>).map((item) => (
                <p key={item.prompt}>
                  Missed often: {item.prompt} ({item.misses})
                </p>
              ))
            : null}
        </section>
      ) : null}
    </div>
  );
}

export function OverviewExtras({
  classroom,
  activeAssignmentCount,
}: {
  classroom: Classroom;
  activeAssignmentCount: number;
}) {
  const [count, setCount] = useState(activeAssignmentCount);
  useEffect(() => {
    void fetch(`/api/classrooms/${classroom.id}/assignments`)
      .then((response) => response.json())
      .then((payload: { assignments?: Assignment[] }) => {
        setCount((payload.assignments ?? []).filter((item) => item.status === "published").length);
      })
      .catch(() => undefined);
  }, [classroom.id]);
  return (
    <>
      <DetailItem label="Active assignments" value={String(count)} />
      <p className={styles.hint} style={{ marginTop: "var(--space-3)" }}>
        Open Student Work for the gradebook, analytics, and written feedback.
        {classroom.subject ? ` Subject scope: ${classroom.subject}.` : ""}
      </p>
    </>
  );
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className={styles.detailItem}>
      <span className={styles.detailLabel}>{label}</span>
      <span className={styles.detailValue}>{value}</span>
    </div>
  );
}
