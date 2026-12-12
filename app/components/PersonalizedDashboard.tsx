"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { loadPreferences } from "@/lib/preferences/client";
import {
  DEFAULT_PREFERENCES,
  type UserPreferences,
} from "@/lib/preferences/types";
import { loadStudySets } from "@/app/study/storage";
import type { StudySet } from "@/app/study/types";
import WelcomeHero from "./WelcomeHero";
import styles from "./WelcomeHero.module.css";

type AssignmentItem = {
  id: string;
  title: string;
  classroomId: string;
  dueAt: string | null;
  status: string;
};

type TaskItem = { id: string; title: string; status?: string };

type PersonalizedDashboardProps = {
  onContinueTutor: () => void;
  onContinueStudyTools: () => void;
  onContinueStudySet: (setId: string) => void;
  onOpenCoach: () => void;
  onOpenGames: () => void;
  onOpenPets: () => void;
};

export default function PersonalizedDashboard({
  onContinueTutor,
  onContinueStudyTools,
  onContinueStudySet,
  onOpenCoach,
}: PersonalizedDashboardProps) {
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [name, setName] = useState<string | null>(null);
  const [sets, setSets] = useState<StudySet[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);

  useEffect(() => {
    void loadPreferences().then(setPrefs);
    setSets(loadStudySets().slice(0, 4));
    void fetch("/api/profile")
      .then((response) => response.json())
      .then((payload: { profile?: { displayName?: string } | null }) => {
        if (payload.profile?.displayName) setName(payload.profile.displayName);
      })
      .catch(() => undefined);
    void fetch("/api/dashboard")
      .then((response) => (response.ok ? response.json() : null))
      .then(
        (
          payload: {
            assignments?: AssignmentItem[];
            tasks?: TaskItem[];
          } | null,
        ) => {
          if (!payload) return;
          setAssignments(payload.assignments ?? []);
          setTasks(payload.tasks ?? []);
        },
      )
      .catch(() => undefined);
  }, []);

  const showAssignments =
    prefs.dashboardWidgets.includes("assignments") && assignments.length > 0;
  const showTasks = prefs.dashboardWidgets.includes("tasks") && tasks.length > 0;
  const showRecent = prefs.dashboardWidgets.includes("recent") && sets.length > 0;
  const firstName = name?.split(" ")[0] ?? null;

  return (
    <div className={styles.homeStack}>
      {firstName && prefs.dashboardWidgets.includes("greeting") ? (
        <p className={styles.homeName}>Welcome back, {firstName}</p>
      ) : null}
      <WelcomeHero
        onContinueTutor={onContinueTutor}
        onContinueStudyTools={onContinueStudyTools}
        onContinueStudySet={onContinueStudySet}
      />
      {showAssignments || showTasks || showRecent ? (
        <section className={styles.upNext} aria-label="Up next">
          {showAssignments ? (
            <div className={styles.upNextGroup}>
              <h3 className={styles.upNextHeading}>Assignments</h3>
              <ul className={styles.upNextList}>
                {assignments.slice(0, 3).map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/classrooms/${item.classroomId}/assignments/${item.id}`}
                    >
                      {item.title}
                    </Link>
                    {item.dueAt ? (
                      <span className={styles.upNextMeta}>
                        {" "}
                        · Due {item.dueAt.slice(0, 10)}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {showTasks ? (
            <div className={styles.upNextGroup}>
              <h3 className={styles.upNextHeading}>Tasks</h3>
              <ul className={styles.upNextList}>
                {tasks.slice(0, 3).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={styles.upNextButton}
                      onClick={onOpenCoach}
                    >
                      {item.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {showRecent ? (
            <div className={styles.upNextGroup}>
              <h3 className={styles.upNextHeading}>Recent study sets</h3>
              <ul className={styles.upNextList}>
                {sets.map((set) => (
                  <li key={set.id}>
                    <button
                      type="button"
                      className={styles.upNextButton}
                      onClick={() => onContinueStudySet(set.id)}
                    >
                      {set.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
