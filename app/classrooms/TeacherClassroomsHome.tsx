"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import PageHeader from "@/app/components/PageHeader";
import type { Classroom } from "@/lib/classroom/types";
import styles from "./classrooms.module.css";

export default function TeacherClassroomsHome() {
  const router = useRouter();
  const [active, setActive] = useState<Classroom[]>([]);
  const [archived, setArchived] = useState<Classroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/classrooms");
        const payload = (await response.json()) as {
          active?: Classroom[];
          archived?: Classroom[];
          error?: string;
        };
        if (!response.ok) {
          setError(payload.error ?? "Unable to load classrooms.");
          setLoading(false);
          return;
        }
        setActive(payload.active ?? []);
        setArchived(payload.archived ?? []);
        setLoading(false);
      } catch {
        setError("Unable to load classrooms.");
        setLoading(false);
      }
    }
    void load();
  }, []);

  return (
    <>
      <PageHeader
        title="Classrooms"
        description="Create classrooms and share join codes with your students."
        actions={
          <Link className={styles.primaryButton} href="/classrooms/new">
            Create Classroom
          </Link>
        }
      />

      {error ? <p className={styles.error}>{error}</p> : null}
      {loading ? <p className={styles.empty}>Loading classrooms…</p> : null}

      {!loading && !error ? (
        <>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Active classrooms</h2>
            {active.length === 0 ? (
              <p className={styles.empty}>
                No active classrooms yet. Create your first classroom to get
                started.
              </p>
            ) : (
              <div className={styles.list}>
                {active.map((classroom) => (
                  <ClassroomRow
                    key={classroom.id}
                    classroom={classroom}
                    onOpen={() => router.push(`/classrooms/${classroom.id}`)}
                  />
                ))}
              </div>
            )}
          </section>

          {archived.length > 0 ? (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>Archived classrooms</h2>
              <div className={styles.list}>
                {archived.map((classroom) => (
                  <ClassroomRow
                    key={classroom.id}
                    classroom={classroom}
                    onOpen={() => router.push(`/classrooms/${classroom.id}`)}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </>
  );
}

function ClassroomRow({
  classroom,
  onOpen,
}: {
  classroom: Classroom;
  onOpen: () => void;
}) {
  const meta = [
    classroom.subject,
    classroom.grade != null ? `Grade ${classroom.grade}` : null,
    `${classroom.studentCount ?? 0} students`,
    `Code ${classroom.joinCode}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className={styles.rowCard}>
      <div className={styles.rowMain}>
        <p className={styles.rowTitle}>{classroom.name}</p>
        <p className={styles.rowMeta}>{meta}</p>
      </div>
      <div className={styles.rowActions}>
        <button type="button" className={styles.primaryButton} onClick={onOpen}>
          Open
        </button>
      </div>
    </div>
  );
}
