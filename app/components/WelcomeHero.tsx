"use client";

import { useEffect, useMemo, useState } from "react";
import {
  backfillActivitiesFromStudySets,
  loadCoachStore,
  saveCoachStore,
} from "../coach/storage";
import { loadStudySets } from "../study/storage";
import type { StudySet } from "../study/types";
import type { LearningActivity } from "../coach/types";
import {
  calculateOverallEstimatedKnowledge,
  calculateTodayGoal,
  formatStreakLabel,
  getLastSevenDayMarks,
  getStreakTier,
  getWelcomeStreak,
  pickWelcomeGreeting,
  resolveContinueDestination,
} from "./welcomeHelpers";
import styles from "./WelcomeHero.module.css";

type WelcomeHeroProps = {
  onContinueTutor: () => void;
  onContinueStudyTools: () => void;
  onContinueStudySet: (setId: string) => void;
};

export default function WelcomeHero({
  onContinueTutor,
  onContinueStudyTools,
  onContinueStudySet,
}: WelcomeHeroProps) {
  const [studySets, setStudySets] = useState<StudySet[]>([]);
  const [activities, setActivities] = useState<LearningActivity[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sets = loadStudySets();
    const store = backfillActivitiesFromStudySets(loadCoachStore(), sets);
    saveCoachStore(store);
    setStudySets(sets);
    setActivities(store.activities);
    setReady(true);
  }, []);

  const streak = useMemo(() => getWelcomeStreak(activities), [activities]);
  const tier = useMemo(() => getStreakTier(streak), [streak]);
  const week = useMemo(() => getLastSevenDayMarks(activities), [activities]);
  const todayGoal = useMemo(() => calculateTodayGoal(activities), [activities]);
  const knowledge = useMemo(
    () => calculateOverallEstimatedKnowledge(studySets),
    [studySets]
  );
  const greeting = useMemo(
    () => pickWelcomeGreeting(streak > 0 || activities.length > 0),
    [streak, activities.length]
  );
  const continueTo = useMemo(
    () => resolveContinueDestination(studySets),
    [studySets]
  );

  function handleContinue() {
    if (continueTo.kind === "study-set") {
      onContinueStudySet(continueTo.setId);
      return;
    }
    if (continueTo.kind === "study-tools") {
      onContinueStudyTools();
      return;
    }
    onContinueTutor();
  }

  if (!ready) {
    return (
      <section className={styles.hero} aria-label="Welcome">
        <p className={styles.loading}>Loading your progress…</p>
      </section>
    );
  }

  return (
    <section className={styles.hero} aria-label="Welcome dashboard">
      <div className={styles.grid}>
        <div className={styles.left}>
          <h2 className={styles.greeting}>{greeting}</h2>

          <div className={styles.streakBlock}>
            <p className={styles.streakLine}>
              <span className={styles.streakEmoji} aria-hidden="true">
                {tier.emoji}
              </span>
              <span className={styles.streakText}>
                <span className={styles.visuallyHidden}>
                  {tier.title}. {formatStreakLabel(streak)}.
                </span>
                <span aria-hidden="true">{formatStreakLabel(streak)}</span>
              </span>
            </p>
            <p className={styles.streakTitle}>{tier.title}</p>
            <p className={styles.motivation}>{tier.motivation}</p>
          </div>

          <div className={styles.weekBlock}>
            <p className={styles.weekHeading} id="welcome-week-label">
              Last 7 days
            </p>
            <ul
              className={styles.weekRow}
              aria-labelledby="welcome-week-label"
            >
              {week.map((day) => (
                <li key={day.dayKey} className={styles.weekItem}>
                  <span
                    className={`${styles.weekMark} ${
                      day.studied ? styles.weekMarkOn : ""
                    } ${day.isToday ? styles.weekMarkToday : ""}`}
                    title={`${day.label}: ${
                      day.studied ? "Studied" : "No activity"
                    }`}
                    aria-label={`${day.label}: ${
                      day.studied ? "Studied" : "No activity"
                    }`}
                  />
                  <span className={styles.weekDay} aria-hidden="true">
                    {day.shortLabel}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            className={styles.continueButton}
            onClick={handleContinue}
          >
            Continue Studying
          </button>
        </div>

        <div className={styles.right}>
          <div className={styles.statCard}>
            <h3 className={styles.statHeading}>Estimated Knowledge</h3>
            {knowledge.percentage != null && knowledge.status ? (
              <>
                <p className={styles.statValue}>{knowledge.percentage}%</p>
                <div
                  className={styles.progressTrack}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={knowledge.percentage}
                  aria-label={`Estimated knowledge ${knowledge.percentage}%`}
                >
                  <div
                    className={styles.progressFill}
                    style={{ width: `${knowledge.percentage}%` }}
                  />
                </div>
                <p className={styles.statStatus}>{knowledge.status}</p>
              </>
            ) : (
              <p className={styles.statEmpty}>
                Study and take a quiz to see your estimated knowledge.
              </p>
            )}
          </div>

          <div className={styles.statCard}>
            <h3 className={styles.statHeading}>Today&apos;s Goal</h3>
            <p className={styles.statValue}>{todayGoal.percentage}% Complete</p>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={todayGoal.percentage}
              aria-label={`Today's goal ${todayGoal.percentage}% complete`}
            >
              <div
                className={styles.progressFill}
                style={{ width: `${todayGoal.percentage}%` }}
              />
            </div>
            <p className={styles.statStatus}>
              {todayGoal.remaining === 0
                ? "Daily goal reached — nice work."
                : todayGoal.remaining === 1
                  ? "1 activity left today"
                  : `${todayGoal.remaining} activities left today`}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
