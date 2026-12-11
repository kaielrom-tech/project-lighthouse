"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import PageHeader from "@/app/components/PageHeader";
import type { Classroom } from "@/lib/classroom/types";
import styles from "./classrooms.module.css";

export default function StudentClassroomsHome() {
  const router = useRouter();
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/classrooms");
        const payload = (await response.json()) as {
          classrooms?: Classroom[];
          error?: string;
        };
        if (!response.ok) {
          setError(payload.error ?? "Unable to load classrooms.");
          setLoading(false);
          return;
        }
        setClassrooms(payload.classrooms ?? []);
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
        title="My Classrooms"
        description="Join classrooms from your teachers and see your classes here."
        actions={
          <Link className={styles.primaryButton} href="/classrooms/join">
            Join Classroom
          </Link>
        }
      />

      {error ? <p className={styles.error}>{error}</p> : null}
      {loading ? <p className={styles.empty}>Loading classrooms…</p> : null}

      {!loading && !error ? (
        <section className={styles.section}>
          {classrooms.length === 0 ? (
            <p className={styles.empty}>
              You have not joined any classrooms yet. Ask your teacher for a
              join code.
            </p>
          ) : (
            <div className={styles.list}>
              {classrooms.map((classroom) => (
                <div key={classroom.id} className={styles.rowCard}>
                  <div className={styles.rowMain}>
                    <p className={styles.rowTitle}>{classroom.name}</p>
                    <p className={styles.rowMeta}>
                      {[
                        classroom.teacherName,
                        classroom.subject,
                        classroom.grade != null
                          ? `Grade ${classroom.grade}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className={styles.rowActions}>
                    <button
                      type="button"
                      className={styles.primaryButton}
                      onClick={() =>
                        router.push(`/classrooms/${classroom.id}`)
                      }
                    >
                      Open
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </>
  );
}
