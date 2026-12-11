"use client";

import { useEffect, useMemo, useState } from "react";
import { SubjectIcon } from "../components/SubjectNav";
import { SUBJECT_LABELS, SUBJECTS } from "../study/labels";
import { loadStudySets } from "../study/storage";
import type { StudySet, Subject } from "../study/types";
import {
  calculateStudyHistory,
  type HistoryPeriod,
} from "./historyHelpers";
import {
  backfillActivitiesFromStudySets,
  loadCoachStore,
  saveCoachStore,
} from "./storage";
import {
  buildScorePolyline,
  summarizeQuizScores,
} from "./scoreHelpers";
import {
  calculateCurrentStreak,
  calculateLongestStreak,
  countStudyDaysInLastN,
  formatDayCount,
} from "./streakHelpers";
import {
  calculateSubjectPerformance,
  getStrongestSubjects,
  getSubjectsNeedingAttention,
} from "./subjectHelpers";
import {
  describeActivity,
  formatRelativeDate,
  getRecentActivities,
} from "./activityDisplay";
import { buildRecommendations } from "./recommendationHelpers";
import type { CoachRecommendation } from "./recommendationHelpers";
import type { LearningActivity } from "./types";
import styles from "./coach.module.css";

type PersonalCoachProps = {
  onOpenTutor: () => void;
  onOpenStudyTools: () => void;
  onCreateStudySet: () => void;
  onOpenRecommendation: (recommendation: CoachRecommendation) => void;
};

function buildGreeting(
  studySets: StudySet[],
  activities: LearningActivity[],
  strongest: ReturnType<typeof getStrongestSubjects>,
  attention: ReturnType<typeof getSubjectsNeedingAttention>
): string {
  const hasMeaningful = activities.some(
    (item) => item.type !== "study-set-created"
  );

  if (studySets.length === 0) {
    return "Start with a Study Set to begin tracking your learning progress.";
  }
  if (!hasMeaningful) {
    return "Complete a few study activities or quizzes to receive more personalized guidance.";
  }

  const top = strongest[0];
  const focus = attention.find((item) => item.reason === "needs-attention");
  if (top && focus) {
    return `You’ve been making steady progress. ${SUBJECT_LABELS[top.subject]} is currently your strongest subject, and ${SUBJECT_LABELS[focus.subject]} would benefit from another review session.`;
  }
  if (top) {
    return `You’ve been making steady progress. ${SUBJECT_LABELS[top.subject]} is currently your strongest subject based on your current learning data.`;
  }
  if (focus) {
    return `You’re building momentum. ${SUBJECT_LABELS[focus.subject]} would benefit from another review session.`;
  }
  return "You’ve been making steady progress. Keep reviewing and testing yourself to uncover clearer subject insights.";
}

function formatAttemptDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function PersonalCoach({
  onOpenTutor,
  onOpenStudyTools,
  onCreateStudySet,
  onOpenRecommendation,
}: PersonalCoachProps) {
  const [studySets, setStudySets] = useState<StudySet[]>([]);
  const [activities, setActivities] = useState<LearningActivity[]>([]);
  const [period, setPeriod] = useState<HistoryPeriod>(7);
  const [scoreSubject, setScoreSubject] = useState<"all" | Subject>("all");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sets = loadStudySets();
    const store = backfillActivitiesFromStudySets(loadCoachStore(), sets);
    saveCoachStore(store);
    setStudySets(sets);
    setActivities(store.activities);
    setReady(true);
  }, []);

  const hasMeaningfulActivity = activities.some(
    (item) => item.type !== "study-set-created"
  );

  const streak = useMemo(() => {
    return {
      current: calculateCurrentStreak(activities),
      longest: calculateLongestStreak(activities),
      last7: countStudyDaysInLastN(activities, 7),
    };
  }, [activities]);

  const history = useMemo(
    () => calculateStudyHistory(activities, period),
    [activities, period]
  );

  const subjectPerformance = useMemo(
    () => calculateSubjectPerformance(studySets),
    [studySets]
  );
  const strongest = useMemo(
    () => getStrongestSubjects(subjectPerformance),
    [subjectPerformance]
  );
  const attention = useMemo(
    () => getSubjectsNeedingAttention(subjectPerformance),
    [subjectPerformance]
  );

  const quizSummary = useMemo(
    () => summarizeQuizScores(studySets, scoreSubject),
    [studySets, scoreSubject]
  );
  const scoreChart = useMemo(
    () => buildScorePolyline(quizSummary.points),
    [quizSummary.points]
  );

  const greeting = useMemo(
    () => buildGreeting(studySets, activities, strongest, attention),
    [studySets, activities, strongest, attention]
  );

  const recommendations = useMemo(
    () => buildRecommendations(studySets, 5),
    [studySets]
  );

  const recent = useMemo(() => getRecentActivities(activities, 10), [activities]);

  if (!ready) {
    return (
      <div className={styles.page}>
        <p className={styles.muted}>Loading your coaching insights…</p>
      </div>
    );
  }

  if (studySets.length === 0) {
    return (
      <div className={styles.page}>
        <header className={styles.hero}>
          <h1 className={styles.title}>Your Personal Coach</h1>
          <p className={styles.lead}>
            See how your learning is progressing and what to focus on next.
          </p>
        </header>
        <section className={styles.emptyPanel} aria-label="Get started">
          <h2 className={styles.sectionTitle}>
            Your coaching insights will appear here
          </h2>
          <p className={styles.muted}>
            Create a Study Set, review material, or complete a quiz to begin
            tracking your learning.
          </p>
          <div className={styles.actionRow}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={onCreateStudySet}
            >
              Create Study Set
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={onOpenTutor}
            >
              Open Tutor
            </button>
          </div>
        </section>
        <p className={styles.footnote}>
          Personal Coach uses learning activity saved in this browser.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <h1 className={styles.title}>Your Personal Coach</h1>
        <p className={styles.lead}>
          See how your learning is progressing and what to focus on next.
        </p>
        <p className={styles.summary}>{greeting}</p>
      </header>

      {!hasMeaningfulActivity ? (
        <section className={styles.emptyPanel} aria-label="Limited data">
          <h2 className={styles.sectionTitle}>
            Your coaching insights will appear here
          </h2>
          <p className={styles.muted}>
            Create a Study Set, review material, or complete a quiz to begin
            tracking your learning.
          </p>
          <div className={styles.actionRow}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={onOpenStudyTools}
            >
              Open Study Tools
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={onOpenTutor}
            >
              Open Tutor
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className={styles.section} aria-labelledby="streak-heading">
            <h2 id="streak-heading" className={styles.sectionTitle}>
              Study streak
            </h2>
            <div className={styles.streakGrid}>
              <div className={styles.streakItem}>
                <p className={styles.streakValue}>
                  {formatDayCount(streak.current)}
                </p>
                <p className={styles.streakLabel}>Current streak</p>
              </div>
              <div className={styles.streakItem}>
                <p className={styles.streakValue}>
                  {formatDayCount(streak.longest)}
                </p>
                <p className={styles.streakLabel}>Longest streak</p>
              </div>
              <div className={styles.streakItem}>
                <p className={styles.streakValue}>
                  {streak.last7} of the last 7 days
                </p>
                <p className={styles.streakLabel}>Recently studied</p>
              </div>
            </div>
          </section>

          <section className={styles.section} aria-labelledby="history-heading">
            <div className={styles.sectionHeader}>
              <h2 id="history-heading" className={styles.sectionTitle}>
                Study activity
              </h2>
              <div
                className={styles.periodToggle}
                role="group"
                aria-label="History period"
              >
                <button
                  type="button"
                  className={`${styles.periodChip} ${
                    period === 7 ? styles.periodChipOn : ""
                  }`}
                  aria-pressed={period === 7}
                  onClick={() => setPeriod(7)}
                >
                  Last 7 days
                </button>
                <button
                  type="button"
                  className={`${styles.periodChip} ${
                    period === 30 ? styles.periodChipOn : ""
                  }`}
                  aria-pressed={period === 30}
                  onClick={() => setPeriod(30)}
                >
                  Last 30 days
                </button>
              </div>
            </div>

            <p className={styles.srOnly}>
              Study activity for the last {period} days: {history.daysStudied}{" "}
              days studied, {history.itemsReviewed} items reviewed,{" "}
              {history.quizzesCompleted} quizzes completed.
            </p>

            <div className={styles.historyChart} aria-hidden="true">
              {history.days.map((day) => {
                const height =
                  day.activityPoints <= 0
                    ? 4
                    : Math.max(
                        8,
                        Math.round(
                          (day.activityPoints / history.maxPoints) * 100
                        )
                      );
                return (
                  <div key={day.dayKey} className={styles.historyCol}>
                    <div className={styles.historyBarTrack}>
                      <div
                        className={`${styles.historyBar} ${
                          day.hasActivity ? styles.historyBarActive : ""
                        }`}
                        style={{ height: `${height}%` }}
                        title={`${day.label}: ${day.activityPoints} study activity points`}
                      />
                    </div>
                    {(period === 7 ||
                      day.dayKey.endsWith("-01") ||
                      day === history.days[history.days.length - 1]) && (
                      <span className={styles.historyLabel}>{day.label}</span>
                    )}
                  </div>
                );
              })}
            </div>

            <ul className={styles.historyStats}>
              <li>
                <strong>{history.daysStudied}</strong> days studied
              </li>
              <li>
                <strong>{history.studySetsUsed}</strong> study sets used
              </li>
              <li>
                <strong>{history.itemsReviewed}</strong> items reviewed
              </li>
              <li>
                <strong>{history.quizzesCompleted}</strong> quizzes completed
              </li>
            </ul>
            <p className={styles.hint}>
              Study activity counts ratings and completed quizzes. It is not an
              academic grade.
            </p>
          </section>

          <section className={styles.section} aria-labelledby="scores-heading">
            <div className={styles.sectionHeader}>
              <h2 id="scores-heading" className={styles.sectionTitle}>
                Quiz scores over time
              </h2>
              <label className={styles.filterField}>
                <span className={styles.srOnly}>Filter by subject</span>
                <select
                  className={styles.filterSelect}
                  value={scoreSubject}
                  onChange={(event) =>
                    setScoreSubject(event.target.value as "all" | Subject)
                  }
                >
                  <option value="all">All Subjects</option>
                  {SUBJECTS.map((subject) => (
                    <option key={subject.value} value={subject.value}>
                      {subject.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {quizSummary.attemptCount === 0 ? (
              <p className={styles.muted}>
                Complete a quiz to start tracking your scores over time.
              </p>
            ) : (
              <>
                <p className={styles.srOnly}>
                  {quizSummary.attemptCount} quiz attempts. Latest{" "}
                  {quizSummary.latest}%, best {quizSummary.best}%, average{" "}
                  {quizSummary.average}%. Trend: {quizSummary.trend}.
                </p>

                <div className={styles.scoreChartWrap}>
                  <svg
                    className={styles.scoreChart}
                    viewBox="0 0 100 40"
                    role="img"
                    aria-label="Quiz score trend chart"
                  >
                    <line
                      x1="0"
                      y1="36"
                      x2="100"
                      y2="36"
                      className={styles.scoreAxis}
                    />
                    {scoreChart.polyline && (
                      <polyline
                        points={scoreChart.polyline}
                        className={styles.scoreLine}
                        fill="none"
                      />
                    )}
                    {scoreChart.markers.map((marker) => (
                      <circle
                        key={marker.point.attemptId}
                        cx={marker.cx}
                        cy={marker.cy}
                        r="1.4"
                        className={styles.scorePoint}
                      >
                        <title>
                          {formatAttemptDate(marker.point.completedAt)}:{" "}
                          {marker.point.percentage}% ·{" "}
                          {marker.point.studySetTitle}
                        </title>
                      </circle>
                    ))}
                  </svg>
                </div>

                {quizSummary.attemptCount === 1 && (
                  <p className={styles.hint}>
                    Complete more quizzes to see a score trend.
                  </p>
                )}

                <ul className={styles.historyStats}>
                  <li>
                    <strong>{quizSummary.latest}%</strong> latest
                  </li>
                  <li>
                    <strong>{quizSummary.best}%</strong> best
                  </li>
                  <li>
                    <strong>{quizSummary.average}%</strong> average
                  </li>
                  <li>
                    <strong>{quizSummary.attemptCount}</strong> attempts
                  </li>
                  <li>
                    Trend: <strong>{quizSummary.trend}</strong>
                  </li>
                </ul>
              </>
            )}
          </section>

          <section className={styles.section} aria-labelledby="strong-heading">
            <h2 id="strong-heading" className={styles.sectionTitle}>
              Strongest subjects
            </h2>
            {strongest.length === 0 ? (
              <p className={styles.muted}>
                Keep studying to identify your strongest subjects.
              </p>
            ) : (
              <ul className={styles.subjectList}>
                {strongest.map((item) => (
                  <li key={item.subject} className={styles.subjectRow}>
                    <div className={styles.subjectHead}>
                      <span className={styles.subjectIdentity}>
                        <SubjectIcon subject={item.subject} />
                        <span>{SUBJECT_LABELS[item.subject]}</span>
                      </span>
                      <span className={styles.subjectMeta}>
                        {item.percentage}% estimated · {item.studySetCount}{" "}
                        study set{item.studySetCount === 1 ? "" : "s"} ·{" "}
                        {item.confidence} confidence
                      </span>
                    </div>
                    <div
                      className={styles.progressTrack}
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={item.percentage ?? 0}
                      aria-label={`${SUBJECT_LABELS[item.subject]} ${item.percentage}%`}
                    >
                      <div
                        className={styles.progressFill}
                        style={{ width: `${item.percentage ?? 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.section} aria-labelledby="attention-heading">
            <h2 id="attention-heading" className={styles.sectionTitle}>
              Subjects needing attention
            </h2>
            {attention.length === 0 ? (
              <p className={styles.muted}>
                No subjects need extra attention right now based on your current
                learning data.
              </p>
            ) : (
              <ul className={styles.subjectList}>
                {attention.map((item) => {
                  const set =
                    studySets.find((entry) => entry.subject === item.subject) ??
                    null;
                  return (
                    <li key={item.subject} className={styles.subjectRow}>
                      <div className={styles.subjectHead}>
                        <span className={styles.subjectIdentity}>
                          <SubjectIcon subject={item.subject} />
                          <span>{SUBJECT_LABELS[item.subject]}</span>
                        </span>
                        <span className={styles.subjectMeta}>
                          {item.reason === "not-enough-practice"
                            ? "Not enough practice yet"
                            : `${item.percentage}% estimated · More practice recommended`}
                        </span>
                      </div>
                      {item.percentage != null && (
                        <div
                          className={styles.progressTrack}
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={item.percentage}
                          aria-label={`${SUBJECT_LABELS[item.subject]} ${item.percentage}%`}
                        >
                          <div
                            className={styles.progressFillMuted}
                            style={{ width: `${item.percentage}%` }}
                          />
                        </div>
                      )}
                      <div className={styles.actionRow}>
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          onClick={() => {
                            if (!set) {
                              onOpenStudyTools();
                              return;
                            }
                            onOpenRecommendation({
                              id: `attention-${item.subject}`,
                              title: SUBJECT_LABELS[item.subject],
                              reason: "",
                              subject: item.subject,
                              studySetId: set.id,
                              studySetTitle: set.title,
                              actionLabel: "Continue",
                              target: set.quizQuestions?.length
                                ? "quiz"
                                : set.flashcards.length > 0
                                  ? "flashcards"
                                  : "overview",
                              priority: 1,
                            });
                          }}
                        >
                          {set?.quizQuestions?.length
                            ? "Continue studying"
                            : set?.flashcards?.length
                              ? "Review Flashcards"
                              : "Open Study Set"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={styles.section} aria-labelledby="next-heading">
            <h2 id="next-heading" className={styles.sectionTitle}>
              Recommended next steps
            </h2>
            {recommendations.length === 0 ? (
              <p className={styles.muted}>
                Keep studying to unlock personalized next steps.
              </p>
            ) : (
              <ul className={styles.recommendList}>
                {recommendations.map((rec) => (
                  <li key={rec.id} className={styles.recommendRow}>
                    <div className={styles.recommendCopy}>
                      <p className={styles.recommendTitle}>{rec.title}</p>
                      <p className={styles.recommendReason}>{rec.reason}</p>
                      <p className={styles.subjectMeta}>
                        {SUBJECT_LABELS[rec.subject]} · {rec.studySetTitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      className={styles.primaryButton}
                      onClick={() => onOpenRecommendation(rec)}
                    >
                      {rec.actionLabel}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.section} aria-labelledby="recent-heading">
            <h2 id="recent-heading" className={styles.sectionTitle}>
              Recent learning activity
            </h2>
            {recent.length === 0 ? (
              <p className={styles.muted}>No recent activity yet.</p>
            ) : (
              <ul className={styles.recentList}>
                {recent.map((activity) => (
                  <li key={activity.id} className={styles.recentRow}>
                    <div>
                      <p className={styles.recentTitle}>
                        {describeActivity(activity)}
                      </p>
                      <p className={styles.subjectMeta}>
                        {activity.studySetTitle ?? "Study Set"} ·{" "}
                        {SUBJECT_LABELS[activity.subject]}
                      </p>
                    </div>
                    <span className={styles.recentDate}>
                      {formatRelativeDate(activity.occurredAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <p className={styles.footnote}>
        Personal Coach uses learning activity saved in this browser. Insights are
        estimated from your activity and are not a measure of intelligence or a
        predicted grade.
      </p>
    </div>
  );
}
