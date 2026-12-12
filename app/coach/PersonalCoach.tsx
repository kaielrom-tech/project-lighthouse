"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { SignInButton } from "@clerk/nextjs";
import { Show } from "@clerk/react";
import type {
  CoachGoal,
  CoachRoutine,
  CoachRoutineCompletion,
  CoachTodaySnapshot,
} from "@/lib/coach/types";
import { firstName, getLocalDateString, greetingForNow } from "./date";
import TodayPanel from "./TodayPanel";
import TasksPanel from "./TasksPanel";
import GoalsPanel from "./GoalsPanel";
import RoutinesPanel from "./RoutinesPanel";
import CoachChatPanel from "./CoachChatPanel";
import styles from "./coach.module.css";

export type CoachSection = "today" | "tasks" | "goals" | "routines" | "coach";

const SECTIONS: { id: CoachSection; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "tasks", label: "Tasks" },
  { id: "goals", label: "Goals" },
  { id: "routines", label: "Routines" },
  { id: "coach", label: "Coach" },
];

type SnapshotPayload = {
  snapshot: CoachTodaySnapshot;
  goals: CoachGoal[];
  routines: CoachRoutine[];
  completions: CoachRoutineCompletion[];
  displayName: string;
};

export default function PersonalCoach() {
  const [section, setSection] = useState<CoachSection>("today");
  const [coachSeed, setCoachSeed] = useState<string | null>(null);
  const [localDate] = useState(() => getLocalDateString());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [displayName, setDisplayName] = useState("there");
  const [greeting, setGreeting] = useState("Hello");
  const [snapshot, setSnapshot] = useState<CoachTodaySnapshot | null>(null);
  const [goals, setGoals] = useState<CoachGoal[]>([]);
  const [routines, setRoutines] = useState<CoachRoutine[]>([]);
  const [completions, setCompletions] = useState<CoachRoutineCompletion[]>([]);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const response = await fetch(
        `/api/coach/tasks?snapshot=1&date=${encodeURIComponent(localDate)}`,
      );
      const payload = (await response.json()) as SnapshotPayload & {
        error?: string;
      };
      if (response.status === 401 || response.status === 403) {
        setNeedsAuth(true);
        setLoading(false);
        return;
      }
      if (!response.ok) {
        setError(payload.error ?? "Unable to load Personal Coach.");
        setLoading(false);
        return;
      }
      setNeedsAuth(false);
      setDisplayName(payload.displayName);
      setSnapshot(payload.snapshot);
      setGoals(payload.goals);
      setRoutines(payload.routines);
      setCompletions(payload.completions);
      setLoading(false);
    } catch {
      setError("Unable to load Personal Coach.");
      setLoading(false);
    }
  }, [localDate]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useLayoutEffect(() => {
    setGreeting(greetingForNow());
  }, []);

  function openCoachWithMessage(message: string) {
    setCoachSeed(message);
    setSection("coach");
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Personal Coach</p>
        <h1 className={styles.title}>
          {greeting}, {firstName(displayName)}
        </h1>
        <p className={styles.lead}>
          Organize your day, manage responsibilities, and decide what to do
          next — separate from academic tutoring.
        </p>
      </header>

      <nav className={styles.coachNav} aria-label="Personal Coach sections">
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`${styles.coachNavItem}${
              section === item.id ? ` ${styles.coachNavItemActive}` : ""
            }`}
            aria-current={section === item.id ? "page" : undefined}
            onClick={() => setSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <Show when="signed-out">
        <div className={styles.emptyPanel}>
          <h2 className={styles.sectionTitle}>Sign in to use Personal Coach</h2>
          <p className={styles.muted}>
            Your tasks, goals, and routines sync with your Lighthouse account
            across devices.
          </p>
          <SignInButton mode="modal">
            <button type="button" className={styles.primaryButton}>
              Sign in
            </button>
          </SignInButton>
        </div>
      </Show>

      <Show when="signed-in">
        {needsAuth ? (
          <div className={styles.emptyPanel}>
            <h2 className={styles.sectionTitle}>Finish your profile</h2>
            <p className={styles.muted}>
              Complete Lighthouse onboarding to save Personal Coach data to your
              account.
            </p>
            <a className={styles.primaryButton} href="/onboarding">
              Continue setup
            </a>
          </div>
        ) : null}

        {error ? (
          <div className={styles.errorBanner} role="alert">
            <p>{error}</p>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => {
                setLoading(true);
                void refresh();
              }}
            >
              Retry
            </button>
          </div>
        ) : null}
        {loading && !needsAuth ? (
          <p className={styles.muted}>Loading your Coach…</p>
        ) : null}

        {!loading && !needsAuth ? (
          <>
            {section === "today" && snapshot ? (
              <TodayPanel
                snapshot={snapshot}
                localDate={localDate}
                routines={routines}
                completions={completions}
                onRefresh={refresh}
                onOpenTasks={() => setSection("tasks")}
                onOpenGoals={() => setSection("goals")}
                onOpenRoutines={() => setSection("routines")}
                onAskCoach={openCoachWithMessage}
              />
            ) : null}

            {section === "tasks" ? (
              <TasksPanel localDate={localDate} onChanged={refresh} />
            ) : null}

            {section === "goals" ? (
              <GoalsPanel goals={goals} onChanged={refresh} />
            ) : null}

            {section === "routines" ? (
              <RoutinesPanel
                routines={routines}
                completions={completions}
                localDate={localDate}
                onChanged={refresh}
              />
            ) : null}

            {section === "coach" ? (
              <CoachChatPanel
                localDate={localDate}
                seedMessage={coachSeed}
                onSeedConsumed={() => setCoachSeed(null)}
              />
            ) : null}
          </>
        ) : null}
      </Show>
    </div>
  );
}
