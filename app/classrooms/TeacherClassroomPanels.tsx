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
    default:
      return type;
  }
}

function AssignmentList({
  title,
  items,
}: {
  title: string;
  items: Assignment[];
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
                <p className={styles.rowTitle}>{assignment.title}</p>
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
          <AssignmentList title="Draft" items={drafts} />
          <AssignmentList title="Published" items={published} />
          <AssignmentList title="Archived" items={archived} />
        </>
      ) : null}
    </div>
  );
}

/** Teacher Student Work tab — review UI lands in a later stage. */
export function StudentWorkPanel({ members }: { members: ClassroomMember[] }) {
  return (
    <div className={styles.panel}>
      <h2 className={styles.panelTitle}>Student Work</h2>
      <p className={styles.panelLead}>
        Review classroom assignments, quizzes, flashcards, Study Sets, and Tutor
        sessions for students in this classroom only.
      </p>

      {members.length === 0 ? (
        <p className={styles.empty}>
          No students have joined yet. Share the join code from Overview.
        </p>
      ) : (
        <>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Select a student</span>
            <select className={styles.select} defaultValue="" disabled>
              <option value="">Choose a student</option>
              {members.map((member) => (
                <option key={member.id} value={member.studentProfileId}>
                  {member.displayName}
                  {member.grade != null ? ` · Grade ${member.grade}` : ""}
                </option>
              ))}
            </select>
          </label>
          <p className={styles.hint}>
            Detailed Student Work opens once assignments are published and
            students begin submitting.
          </p>
        </>
      )}
    </div>
  );
}

/** Live Classroom tab — Realtime game is a later phase. */
export function LivePanel() {
  return (
    <div className={styles.panel}>
      <h2 className={styles.panelTitle}>Live Classroom</h2>
      <p className={styles.panelLead}>
        Run real-time learning games where students answer from their devices.
      </p>
      <button type="button" className={styles.primaryButton} disabled>
        Create Live Session
      </button>
      <p className={styles.hint} style={{ marginTop: "var(--space-3)" }}>
        Live sessions with Realtime answers and leaderboards are coming soon.
        This tab is ready for that feature.
      </p>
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
  return (
    <>
      <DetailItem
        label="Active assignments"
        value={String(activeAssignmentCount)}
      />
      <p className={styles.hint} style={{ marginTop: "var(--space-3)" }}>
        Recent classroom activity will appear here after students complete
        assignments.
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
