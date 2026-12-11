"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PageHeader from "@/app/components/PageHeader";
import type { Classroom, ClassroomMember } from "@/lib/classroom/types";
import {
  AssignmentsPanel,
  LivePanel,
  OverviewExtras,
  StudentWorkPanel,
} from "./TeacherClassroomPanels";
import styles from "./classrooms.module.css";

const GRADES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

type TeacherTab =
  | "overview"
  | "assignments"
  | "students"
  | "student-work"
  | "live"
  | "settings";

const TEACHER_TABS: { id: TeacherTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "assignments", label: "Assignments" },
  { id: "students", label: "Students" },
  { id: "student-work", label: "Student Work" },
  { id: "live", label: "Live" },
  { id: "settings", label: "Settings" },
];

function isTeacherTab(value: string | null): value is TeacherTab {
  return TEACHER_TABS.some((item) => item.id === value);
}

type ClassroomDetailProps = {
  classroomId: string;
};

export default function ClassroomDetail({ classroomId }: ClassroomDetailProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [role, setRole] = useState<"teacher" | "student" | null>(null);
  const [teacherName, setTeacherName] = useState<string | null>(null);
  const [members, setMembers] = useState<ClassroomMember[]>([]);
  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState<TeacherTab>(
    isTeacherTab(initialTab) ? initialTab : "overview",
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  /** Real count once assignment APIs exist; Stage 1 keeps this honest at 0. */
  const [activeAssignmentCount] = useState(0);

  const loadClassroom = useCallback(async () => {
    const response = await fetch(`/api/classrooms/${classroomId}`);
    const payload = (await response.json()) as {
      classroom?: Classroom;
      role?: "teacher" | "student";
      teacherName?: string;
      error?: string;
    };
    if (!response.ok || !payload.classroom || !payload.role) {
      throw new Error(payload.error ?? "Unable to load classroom.");
    }
    setClassroom(payload.classroom);
    setRole(payload.role);
    setTeacherName(payload.teacherName ?? null);
  }, [classroomId]);

  const loadMembers = useCallback(async () => {
    const response = await fetch(`/api/classrooms/${classroomId}/members`);
    const payload = (await response.json()) as {
      members?: ClassroomMember[];
      error?: string;
    };
    if (!response.ok) {
      throw new Error(payload.error ?? "Unable to load students.");
    }
    setMembers(payload.members ?? []);
  }, [classroomId]);

  useEffect(() => {
    async function init() {
      try {
        await loadClassroom();
        setLoading(false);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load classroom.",
        );
        setLoading(false);
      }
    }
    void init();
  }, [loadClassroom]);

  useEffect(() => {
    if (
      role === "teacher" &&
      (tab === "students" || tab === "student-work")
    ) {
      void loadMembers().catch(() => {
        setError("Unable to load students.");
      });
    }
  }, [role, tab, loadMembers]);

  if (loading) {
    return <p className={styles.empty}>Loading classroom…</p>;
  }

  if (error || !classroom || !role) {
    return <p className={styles.error}>{error ?? "Classroom not found."}</p>;
  }

  return (
    <>
      <PageHeader
        title={classroom.name}
        description={
          role === "student"
            ? `Teacher: ${teacherName ?? "Teacher"}`
            : classroom.isArchived
              ? "Archived classroom"
              : "Manage your classroom"
        }
        backLabel="← Classrooms"
        onBack={() => router.push("/classrooms")}
      />

      {message ? <p className={styles.success}>{message}</p> : null}

      {role === "teacher" ? (
        <div className={styles.tabs} role="tablist">
          {TEACHER_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`${styles.tab} ${tab === item.id ? styles.tabActive : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}

      {role === "student" || (role === "teacher" && tab === "overview") ? (
        <OverviewPanel
          classroom={classroom}
          role={role}
          teacherName={teacherName}
          activeAssignmentCount={
            role === "teacher" ? activeAssignmentCount : undefined
          }
        />
      ) : null}

      {role === "teacher" && tab === "assignments" ? (
        <AssignmentsPanel classroomId={classroomId} />
      ) : null}

      {role === "teacher" && tab === "students" ? (
        <StudentsPanel
          members={members}
          onRemove={async (memberId) => {
            if (
              !window.confirm(
                "Remove this student from the classroom? They can rejoin with the join code.",
              )
            ) {
              return;
            }
            const response = await fetch(
              `/api/classrooms/${classroomId}/members/${memberId}`,
              { method: "DELETE" },
            );
            if (!response.ok) {
              setError("Unable to remove student.");
              return;
            }
            setMessage("Student removed.");
            await loadMembers();
            await loadClassroom();
          }}
        />
      ) : null}

      {role === "teacher" && tab === "student-work" ? (
        <StudentWorkPanel members={members} />
      ) : null}

      {role === "teacher" && tab === "live" ? <LivePanel /> : null}

      {role === "teacher" && tab === "settings" ? (
        <SettingsPanel
          classroom={classroom}
          onUpdated={(updated) => {
            setClassroom(updated);
            setMessage("Classroom updated.");
          }}
          onRegenerateCode={async () => {
            const response = await fetch(
              `/api/classrooms/${classroomId}/regenerate-code`,
              { method: "POST" },
            );
            const payload = (await response.json()) as {
              classroom?: Classroom;
              error?: string;
            };
            if (!response.ok || !payload.classroom) {
              setError(payload.error ?? "Unable to regenerate code.");
              return;
            }
            setClassroom(payload.classroom);
            setMessage("Join code regenerated.");
          }}
          onArchive={async (archived) => {
            const response = await fetch(`/api/classrooms/${classroomId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ isArchived: archived }),
            });
            const payload = (await response.json()) as {
              classroom?: Classroom;
              error?: string;
            };
            if (!response.ok || !payload.classroom) {
              setError(payload.error ?? "Unable to update classroom.");
              return;
            }
            setClassroom(payload.classroom);
            setMessage(archived ? "Classroom archived." : "Classroom restored.");
          }}
          onDelete={async () => {
            if (
              !window.confirm(
                "Delete this classroom permanently? This cannot be undone.",
              )
            ) {
              return;
            }
            const response = await fetch(`/api/classrooms/${classroomId}`, {
              method: "DELETE",
            });
            if (!response.ok) {
              setError("Unable to delete classroom.");
              return;
            }
            router.replace("/classrooms");
          }}
        />
      ) : null}

      {role === "student" ? (
        <div style={{ marginTop: "var(--space-4)" }}>
          <button
            type="button"
            className={styles.dangerButton}
            onClick={async () => {
              if (
                !window.confirm(
                  "Leave this classroom? You can rejoin with the join code.",
                )
              ) {
                return;
              }
              const response = await fetch(
                `/api/classrooms/${classroomId}/leave`,
                { method: "POST" },
              );
              if (!response.ok) {
                setError("Unable to leave classroom.");
                return;
              }
              router.replace("/classrooms");
            }}
          >
            Leave classroom
          </button>
        </div>
      ) : null}
    </>
  );
}

function OverviewPanel({
  classroom,
  role,
  teacherName,
  activeAssignmentCount,
}: {
  classroom: Classroom;
  role: "teacher" | "student";
  teacherName: string | null;
  activeAssignmentCount?: number;
}) {
  return (
    <div className={styles.panel}>
      <div className={styles.detailGrid}>
        {role === "student" ? (
          <DetailItem label="Teacher" value={teacherName ?? "Teacher"} />
        ) : null}
        <DetailItem label="Subject" value={classroom.subject ?? "—"} />
        <DetailItem
          label="Grade"
          value={classroom.grade != null ? `Grade ${classroom.grade}` : "—"}
        />
        <DetailItem
          label="Description"
          value={classroom.description ?? "No description yet."}
        />
        {role === "teacher" ? (
          <>
            <DetailItem
              label="Join code"
              value={<span className={styles.joinCode}>{classroom.joinCode}</span>}
            />
            <DetailItem
              label="Students"
              value={String(classroom.studentCount ?? 0)}
            />
            <OverviewExtras
              classroom={classroom}
              activeAssignmentCount={activeAssignmentCount ?? 0}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className={styles.detailItem}>
      <span className={styles.detailLabel}>{label}</span>
      <span className={styles.detailValue}>{value}</span>
    </div>
  );
}

function StudentsPanel({
  members,
  onRemove,
}: {
  members: ClassroomMember[];
  onRemove: (memberId: string) => Promise<void>;
}) {
  if (members.length === 0) {
    return (
      <div className={styles.panel}>
        <p className={styles.empty}>No students have joined yet.</p>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      <table className={styles.membersTable}>
        <thead>
          <tr>
            <th>Student</th>
            <th>Grade</th>
            <th>Joined</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <tr key={member.id}>
              <td>{member.displayName}</td>
              <td>{member.grade != null ? `Grade ${member.grade}` : "—"}</td>
              <td>{new Date(member.joinedAt).toLocaleDateString()}</td>
              <td>
                <button
                  type="button"
                  className={styles.ghostButton}
                  onClick={() => void onRemove(member.id)}
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SettingsPanel({
  classroom,
  onUpdated,
  onRegenerateCode,
  onArchive,
  onDelete,
}: {
  classroom: Classroom;
  onUpdated: (classroom: Classroom) => void;
  onRegenerateCode: () => Promise<void>;
  onArchive: (archived: boolean) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [name, setName] = useState(classroom.name);
  const [subject, setSubject] = useState(classroom.subject ?? "");
  const [grade, setGrade] = useState<number | "">(classroom.grade ?? "");
  const [description, setDescription] = useState(classroom.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const response = await fetch(`/api/classrooms/${classroom.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        subject: subject || null,
        grade: grade === "" ? null : grade,
        description: description || null,
      }),
    });
    const payload = (await response.json()) as {
      classroom?: Classroom;
      error?: string;
    };
    setSaving(false);
    if (!response.ok || !payload.classroom) {
      setError(payload.error ?? "Unable to save changes.");
      return;
    }
    onUpdated(payload.classroom);
  }

  return (
    <div className={styles.panel}>
      <form onSubmit={(e) => void handleSave(e)}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Classroom name</span>
          <input
            className={styles.input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            required
          />
        </label>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Subject</span>
          <input
            className={styles.input}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            maxLength={60}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Grade</span>
          <select
            className={styles.select}
            value={grade}
            onChange={(e) =>
              setGrade(e.target.value === "" ? "" : Number(e.target.value))
            }
          >
            <option value="">No grade</option>
            {GRADES.map((value) => (
              <option key={value} value={value}>
                Grade {value}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Description</span>
          <textarea
            className={styles.textarea}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
          />
        </label>
        {error ? <p className={styles.error}>{error}</p> : null}
        <button type="submit" className={styles.primaryButton} disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </form>

      <div
        style={{
          marginTop: "var(--space-5)",
          display: "grid",
          gap: "0.75rem",
        }}
      >
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => void onRegenerateCode()}
        >
          Regenerate join code
        </button>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => void onArchive(!classroom.isArchived)}
        >
          {classroom.isArchived ? "Restore classroom" : "Archive classroom"}
        </button>
        <button
          type="button"
          className={styles.dangerButton}
          onClick={() => void onDelete()}
        >
          Delete classroom
        </button>
      </div>
    </div>
  );
}
