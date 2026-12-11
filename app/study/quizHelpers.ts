import type {
  Flashcard,
  QuizAnswerResult,
  QuizAttempt,
  QuizDifficulty,
  QuizModeKind,
  QuizQuestion,
  QuizQuestionType,
  StudySet,
  StudyTerm,
  TopicScore,
} from "./types";
import { createStudyId, MAX_QUIZ_ATTEMPTS_PER_SET } from "./types";

/** Grading rules:
 * - Correct: 1 point (exact match, accepted alternative, or a clear key-word match)
 * - Incorrect: 0 points
 * - Review (close short-answer without a clear key word): 0 points and excluded
 *   from the strict percentage denominator
 */

export type GradeOutcome = "correct" | "incorrect" | "review";

const SHORT_ANSWER_STOP_WORDS = new Set([
  "the",
  "and",
  "or",
  "a",
  "an",
  "of",
  "to",
  "in",
  "is",
  "for",
  "that",
  "with",
  "on",
  "at",
  "by",
  "from",
  "as",
  "it",
  "be",
  "are",
  "was",
  "were",
  "this",
  "these",
  "those",
]);

export function normalizeShortAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ");
}

function answersMatch(user: string, expected: string): boolean {
  return normalizeShortAnswer(user) === normalizeShortAnswer(expected);
}

function significantTokens(value: string): string[] {
  return normalizeShortAnswer(value)
    .split(" ")
    .filter((token) => token.length >= 4 && !SHORT_ANSWER_STOP_WORDS.has(token));
}

/**
 * True when the student typed a meaningful key word from the expected answer
 * (or the expected answer contains their short key-word reply).
 */
export function hasKeyWordMatch(user: string, expected: string): boolean {
  const a = normalizeShortAnswer(user);
  const b = normalizeShortAnswer(expected);
  if (!a || !b || a === b) return false;

  const expectedKeys = significantTokens(b);
  const userKeys = significantTokens(a);

  if (expectedKeys.some((key) => a === key || a.includes(key))) return true;
  if (userKeys.some((key) => b.includes(key))) return true;

  // Whole short reply is a key substring of the fuller answer
  if (a.length >= 4 && !a.includes(" ") && b.includes(a)) return true;

  return false;
}

/** True when answers share most tokens but are not exact — mark as Review. */
function isCloseShortAnswer(user: string, expected: string): boolean {
  const a = normalizeShortAnswer(user);
  const b = normalizeShortAnswer(expected);
  if (!a || !b || a === b) return false;
  if (a.includes(b) || b.includes(a)) {
    const shorter = a.length <= b.length ? a : b;
    const longer = a.length > b.length ? a : b;
    if (shorter.length >= 3 && longer.length - shorter.length <= 8) return true;
  }
  const aTokens = new Set(a.split(" ").filter(Boolean));
  const bTokens = new Set(b.split(" ").filter(Boolean));
  if (aTokens.size === 0 || bTokens.size === 0) return false;
  let overlap = 0;
  for (const t of aTokens) {
    if (bTokens.has(t)) overlap += 1;
  }
  const union = new Set([...aTokens, ...bTokens]).size;
  return overlap / union >= 0.6 && overlap >= 1;
}

export function gradeAnswer(
  question: QuizQuestion,
  userAnswer: string
): QuizAnswerResult {
  const trimmed = userAnswer.trim();

  if (question.type === "multiple-choice" || question.type === "true-false") {
    const isCorrect = answersMatch(trimmed, question.correctAnswer);
    return {
      questionId: question.id,
      userAnswer: trimmed,
      outcome: isCorrect ? "correct" : "incorrect",
      isCorrect,
      earnedPoints: isCorrect ? 1 : 0,
      possiblePoints: 1,
    };
  }

  // Short answer
  const accepted = [
    question.correctAnswer,
    ...(question.acceptedAnswers ?? []),
  ];
  if (accepted.some((ans) => answersMatch(trimmed, ans))) {
    return {
      questionId: question.id,
      userAnswer: trimmed,
      outcome: "correct",
      isCorrect: true,
      earnedPoints: 1,
      possiblePoints: 1,
    };
  }

  // Key word from the expected answer: count as correct, UI can add the fuller answer.
  if (accepted.some((ans) => hasKeyWordMatch(trimmed, ans))) {
    return {
      questionId: question.id,
      userAnswer: trimmed,
      outcome: "correct",
      isCorrect: true,
      earnedPoints: 1,
      possiblePoints: 1,
    };
  }

  if (accepted.some((ans) => isCloseShortAnswer(trimmed, ans))) {
    return {
      questionId: question.id,
      userAnswer: trimmed,
      outcome: "review",
      isCorrect: false,
      earnedPoints: 0,
      possiblePoints: 0,
    };
  }

  return {
    questionId: question.id,
    userAnswer: trimmed,
    outcome: "incorrect",
    isCorrect: false,
    earnedPoints: 0,
    possiblePoints: 1,
  };
}

export function shuffleArray<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export function shuffleChoices(
  choices: string[],
  correctAnswer: string
): string[] {
  return shuffleArray(choices);
  // correctAnswer unchanged in the question object; display only shuffles.
  void correctAnswer;
}

export function buildTopicScores(
  questions: QuizQuestion[],
  answers: QuizAnswerResult[]
): TopicScore[] {
  const byTopic = new Map<string, { correct: number; attempted: number }>();
  const answerMap = new Map(answers.map((a) => [a.questionId, a]));

  for (const q of questions) {
    const result = answerMap.get(q.id);
    if (!result || result.outcome === "review") continue;
    const entry = byTopic.get(q.topic) ?? { correct: 0, attempted: 0 };
    entry.attempted += 1;
    if (result.outcome === "correct") entry.correct += 1;
    byTopic.set(q.topic, entry);
  }

  return Array.from(byTopic.entries())
    .map(([topic, stats]) => ({
      topic,
      correct: stats.correct,
      attempted: stats.attempted,
      percentage:
        stats.attempted > 0
          ? Math.round((stats.correct / stats.attempted) * 100)
          : 0,
    }))
    .sort((a, b) => a.topic.localeCompare(b.topic));
}

export function summarizeAnswers(answers: QuizAnswerResult[]) {
  const correct = answers.filter((a) => a.outcome === "correct").length;
  const incorrect = answers.filter((a) => a.outcome === "incorrect").length;
  const review = answers.filter((a) => a.outcome === "review").length;
  const score = answers.reduce((sum, a) => sum + a.earnedPoints, 0);
  const totalPossible = answers.reduce((sum, a) => sum + a.possiblePoints, 0);
  const percentage =
    totalPossible > 0 ? Math.round((score / totalPossible) * 100) : 0;
  return { correct, incorrect, review, score, totalPossible, percentage };
}

export function createQuizAttempt(params: {
  studySetId: string;
  mode: QuizModeKind;
  questions: QuizQuestion[];
  answers: QuizAnswerResult[];
  startedAt: string;
}): QuizAttempt {
  const { correct, incorrect, review, score, totalPossible, percentage } =
    summarizeAnswers(params.answers);
  void correct;
  void incorrect;
  void review;

  return {
    id: createStudyId("attempt"),
    studySetId: params.studySetId,
    mode: params.mode,
    startedAt: params.startedAt,
    completedAt: new Date().toISOString(),
    questionIds: params.questions.map((q) => q.id),
    answers: params.answers,
    score,
    totalPossible,
    percentage,
    topicScores: buildTopicScores(params.questions, params.answers),
  };
}

export function appendQuizAttempt(
  studySet: StudySet,
  attempt: QuizAttempt
): StudySet {
  const attempts = [...(studySet.quizAttempts ?? []), attempt].slice(
    -MAX_QUIZ_ATTEMPTS_PER_SET
  );
  return {
    ...studySet,
    quizAttempts: attempts,
    updatedAt: new Date().toISOString(),
  };
}

export function getMissedQuestionIds(studySet: StudySet): string[] {
  const missed = new Set<string>();
  for (const attempt of studySet.quizAttempts ?? []) {
    for (const answer of attempt.answers) {
      if (answer.outcome === "incorrect" || answer.outcome === "review") {
        missed.add(answer.questionId);
      }
    }
  }
  // Remove questions later answered correctly in a more recent attempt.
  const ordered = [...(studySet.quizAttempts ?? [])].sort((a, b) =>
    a.completedAt.localeCompare(b.completedAt)
  );
  for (const attempt of ordered) {
    for (const answer of attempt.answers) {
      if (answer.outcome === "correct") missed.delete(answer.questionId);
      if (answer.outcome === "incorrect" || answer.outcome === "review") {
        missed.add(answer.questionId);
      }
    }
  }
  return Array.from(missed).filter((id) =>
    studySet.quizQuestions.some((q) => q.id === id)
  );
}

export type KnowledgeStatus =
  | "Needs Review"
  | "Developing"
  | "Good Understanding"
  | "Strong Understanding";

/**
 * Map a percentage to a calm knowledge status label.
 * 0–59 Needs Review · 60–74 Developing · 75–89 Good · 90–100 Strong
 */
export function getKnowledgeStatus(percentage: number): KnowledgeStatus {
  const value = Math.min(100, Math.max(0, Math.round(percentage)));
  if (value >= 90) return "Strong Understanding";
  if (value >= 75) return "Good Understanding";
  if (value >= 60) return "Developing";
  return "Needs Review";
}

/** @deprecated Prefer getKnowledgeStatus — kept for quiz-result wording. */
export function knowledgeLabel(percentage: number): string {
  return getKnowledgeStatus(percentage);
}

export function getKnowledgeStatusTone(
  status: KnowledgeStatus | "Not enough practice yet"
): "review" | "developing" | "good" | "strong" | "muted" {
  if (status === "Needs Review") return "review";
  if (status === "Developing") return "developing";
  if (status === "Good Understanding") return "good";
  if (status === "Strong Understanding") return "strong";
  return "muted";
}

export type TopicKnowledgeStatus =
  | KnowledgeStatus
  | "Not enough practice yet";

/**
 * Topic status requires at least two answered questions before a confident label.
 */
export function getTopicKnowledgeStatus(
  percentage: number,
  attempted: number
): TopicKnowledgeStatus {
  if (attempted < 2) return "Not enough practice yet";
  return getKnowledgeStatus(percentage);
}

/** @deprecated Prefer getTopicKnowledgeStatus */
export function topicStatusLabel(
  percentage: number,
  attempted: number
): TopicKnowledgeStatus {
  return getTopicKnowledgeStatus(percentage, attempted);
}

export type QuizStats = {
  latest: number | null;
  best: number | null;
  average: number | null;
  attempts: number;
};

/**
 * Summary stats derived from completed quiz attempts (not stored).
 */
export function calculateQuizStats(attempts: QuizAttempt[]): QuizStats {
  if (attempts.length === 0) {
    return { latest: null, best: null, average: null, attempts: 0 };
  }
  const ordered = [...attempts].sort((a, b) =>
    a.completedAt.localeCompare(b.completedAt)
  );
  const percentages = ordered.map((a) => a.percentage);
  const latest = ordered[ordered.length - 1].percentage;
  const best = Math.max(...percentages);
  const average = Math.round(
    percentages.reduce((sum, value) => sum + value, 0) / percentages.length
  );
  return { latest, best, average, attempts: ordered.length };
}

export type OverallKnowledge = {
  percentage: number | null;
  status: KnowledgeStatus | null;
  latest: number | null;
  best: number | null;
  average: number | null;
  attempts: number;
};

/**
 * Estimated overall knowledge from completed quiz attempts.
 *
 * - One quiz: use that quiz percentage.
 * - Multiple quizzes: latest * 0.5 + average of earlier quizzes * 0.5
 *
 * Rounded to the nearest whole number. Not stored — always derived.
 */
export function calculateOverallKnowledge(
  attempts: QuizAttempt[]
): OverallKnowledge {
  const stats = calculateQuizStats(attempts);
  if (stats.attempts === 0) {
    return {
      percentage: null,
      status: null,
      latest: null,
      best: null,
      average: null,
      attempts: 0,
    };
  }

  const ordered = [...attempts].sort((a, b) =>
    a.completedAt.localeCompare(b.completedAt)
  );
  const latestAttempt = ordered[ordered.length - 1];
  const earlier = ordered.slice(0, -1);

  let percentage: number;
  if (earlier.length === 0) {
    percentage = latestAttempt.percentage;
  } else {
    const earlierAverage =
      earlier.reduce((sum, attempt) => sum + attempt.percentage, 0) /
      earlier.length;
    percentage = Math.round(
      latestAttempt.percentage * 0.5 + earlierAverage * 0.5
    );
  }

  percentage = Math.min(100, Math.max(0, percentage));

  return {
    percentage,
    status: getKnowledgeStatus(percentage),
    latest: stats.latest,
    best: stats.best,
    average: stats.average,
    attempts: stats.attempts,
  };
}

/** Compatibility wrapper used by older Progress code. */
export function estimateOverallKnowledge(attempts: QuizAttempt[]): {
  estimated: number;
  latest: number | null;
  best: number | null;
  average: number | null;
  label: string;
} {
  const knowledge = calculateOverallKnowledge(attempts);
  return {
    estimated: knowledge.percentage ?? 0,
    latest: knowledge.latest,
    best: knowledge.best,
    average: knowledge.average,
    label: knowledge.status ?? "Not enough practice yet",
  };
}

export type TopicKnowledge = {
  topic: string;
  correct: number;
  attempted: number;
  percentage: number;
  status: TopicKnowledgeStatus;
};

function normalizeTopicKey(topic: string): string {
  return topic.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Aggregate topic knowledge across completed quiz attempts.
 * Topic names are merged case-insensitively; the first clean label is kept.
 * Review (short-answer) outcomes are excluded from topic accuracy.
 */
export function calculateTopicKnowledge(studySet: StudySet): TopicKnowledge[] {
  const map = new Map<
    string,
    { display: string; correct: number; attempted: number }
  >();
  const questionById = new Map(
    (studySet.quizQuestions ?? []).map((q) => [q.id, q] as const)
  );

  for (const attempt of studySet.quizAttempts ?? []) {
    for (const answer of attempt.answers) {
      if (answer.outcome === "review") continue;
      const question = questionById.get(answer.questionId);
      if (!question) continue;
      const raw = (question.topic || "General").trim() || "General";
      const key = normalizeTopicKey(raw);
      const entry = map.get(key) ?? {
        display: raw,
        correct: 0,
        attempted: 0,
      };
      entry.attempted += 1;
      if (answer.outcome === "correct") entry.correct += 1;
      map.set(key, entry);
    }
  }

  return Array.from(map.values())
    .map((entry) => {
      const percentage =
        entry.attempted > 0
          ? Math.round((entry.correct / entry.attempted) * 100)
          : 0;
      return {
        topic: entry.display,
        correct: entry.correct,
        attempted: entry.attempted,
        percentage,
        status: getTopicKnowledgeStatus(percentage, entry.attempted),
      };
    })
    .sort((a, b) => a.topic.localeCompare(b.topic));
}

/** @deprecated Prefer calculateTopicKnowledge */
export function aggregateTopicKnowledge(studySet: StudySet): TopicScore[] {
  return calculateTopicKnowledge(studySet).map((topic) => ({
    topic: topic.topic,
    correct: topic.correct,
    attempted: topic.attempted,
    percentage: topic.percentage,
  }));
}

/**
 * Topics that need review: at least 2 attempts and score below 75%.
 */
export function getTopicsNeedingReview(
  studySet: StudySet
): TopicKnowledge[] {
  return calculateTopicKnowledge(studySet).filter(
    (topic) => topic.attempted >= 2 && topic.percentage < 75
  );
}

export function findMaterialsForTopic(
  topic: string,
  studySet: StudySet
): {
  flashcards: Flashcard[];
  vocabulary: StudyTerm[];
  definitions: StudyTerm[];
  missedQuestionIds: string[];
} {
  const key = normalizeTopicKey(topic);
  function matches(text: string): boolean {
    const lower = text.toLowerCase();
    return lower.includes(key) || key.includes(lower.slice(0, 12));
  }

  const questionById = new Map(
    (studySet.quizQuestions ?? []).map((q) => [q.id, q] as const)
  );
  const missedIds = getMissedQuestionIds(studySet).filter((id) => {
    const question = questionById.get(id);
    return question
      ? normalizeTopicKey(question.topic || "") === key
      : false;
  });

  return {
    flashcards: (studySet.flashcards ?? [])
      .filter((card) => matches(card.front) || matches(card.back) || matches(topic))
      .slice(0, 3),
    vocabulary: (studySet.vocabulary ?? [])
      .filter((term) => matches(term.term) || matches(term.definition))
      .slice(0, 3),
    definitions: (studySet.keyDefinitions ?? [])
      .filter((term) => matches(term.term) || matches(term.definition))
      .slice(0, 3),
    missedQuestionIds: missedIds,
  };
}

export function aggregateTypePerformance(studySet: StudySet): Array<{
  type: QuizQuestionType;
  label: string;
  correct: number;
  attempted: number;
  percentage: number;
}> {
  const questionById = new Map(
    studySet.quizQuestions.map((q) => [q.id, q] as const)
  );
  const stats: Record<
    QuizQuestionType,
    { correct: number; attempted: number }
  > = {
    "multiple-choice": { correct: 0, attempted: 0 },
    "true-false": { correct: 0, attempted: 0 },
    "short-answer": { correct: 0, attempted: 0 },
  };

  for (const attempt of studySet.quizAttempts ?? []) {
    for (const answer of attempt.answers) {
      if (answer.outcome === "review") continue;
      const question = questionById.get(answer.questionId);
      if (!question) continue;
      stats[question.type].attempted += 1;
      if (answer.outcome === "correct") stats[question.type].correct += 1;
    }
  }

  return (
    [
      ["multiple-choice", "Multiple Choice"],
      ["true-false", "True or False"],
      ["short-answer", "Short Answer"],
    ] as const
  ).map(([type, label]) => {
    const s = stats[type];
    return {
      type,
      label,
      correct: s.correct,
      attempted: s.attempted,
      percentage:
        s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0,
    };
  });
}

export function findRelatedMaterials(
  question: QuizQuestion,
  studySet: StudySet
): {
  flashcards: Flashcard[];
  vocabulary: StudyTerm[];
  definitions: StudyTerm[];
} {
  const keys = [
    question.topic,
    ...question.question.split(/\s+/).filter((w) => w.length > 4),
    question.correctAnswer,
  ]
    .map((k) => k.toLowerCase())
    .filter(Boolean);

  function matches(text: string): boolean {
    const lower = text.toLowerCase();
    return keys.some((k) => lower.includes(k) || k.includes(lower.slice(0, 12)));
  }

  return {
    flashcards: studySet.flashcards
      .filter((c) => matches(c.front) || matches(c.back))
      .slice(0, 3),
    vocabulary: studySet.vocabulary
      .filter((t) => matches(t.term) || matches(t.definition))
      .slice(0, 3),
    definitions: studySet.keyDefinitions
      .filter((t) => matches(t.term) || matches(t.definition))
      .slice(0, 3),
  };
}

export function filterQuizQuestions(
  questions: QuizQuestion[],
  options: {
    types: Set<QuizQuestionType>;
    difficulty: QuizDifficulty | "all";
    mode: QuizModeKind;
    missedIds: string[];
    limit: number | "all";
    /** When true, ignore type filter and keep any type (for single-form conversion). */
    includeAllTypes?: boolean;
  }
): QuizQuestion[] {
  let pool = options.includeAllTypes
    ? [...questions]
    : questions.filter((q) => options.types.has(q.type));
  if (options.difficulty !== "all") {
    pool = pool.filter((q) => q.difficulty === options.difficulty);
  }
  if (options.mode === "missed") {
    const missed = new Set(options.missedIds);
    pool = pool.filter((q) => missed.has(q.id));
  }
  pool = shuffleArray(pool);
  if (options.limit !== "all") {
    pool = pool.slice(0, options.limit);
  }
  return pool;
}

function uniqueChoices(values: string[], correctAnswer: string): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  const push = (value: string) => {
    const key = normalizeShortAnswer(value);
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(value.trim());
  };
  push(correctAnswer);
  for (const value of values) push(value);
  return result;
}

function gatherDistractors(
  question: QuizQuestion,
  bank: QuizQuestion[],
  correctAnswer: string
): string[] {
  const distractors: string[] = [];
  for (const other of bank) {
    if (other.id === question.id) continue;
    if (
      other.correctAnswer &&
      normalizeShortAnswer(other.correctAnswer) !==
        normalizeShortAnswer(correctAnswer)
    ) {
      distractors.push(other.correctAnswer);
    }
    for (const choice of other.choices ?? []) {
      if (
        normalizeShortAnswer(choice) !== normalizeShortAnswer(correctAnswer)
      ) {
        distractors.push(choice);
      }
    }
    for (const accepted of other.acceptedAnswers ?? []) {
      if (
        normalizeShortAnswer(accepted) !== normalizeShortAnswer(correctAnswer)
      ) {
        distractors.push(accepted);
      }
    }
  }
  return distractors;
}

function asTrueFalseAnswer(value: string): "True" | "False" {
  const normalized = normalizeShortAnswer(value);
  if (normalized === "false") return "False";
  return "True";
}

/**
 * Convert a question to another response form for a practice session.
 * Does not mutate the saved study-set question permanently.
 */
export function convertQuizQuestionToType(
  question: QuizQuestion,
  targetType: QuizQuestionType,
  bank: QuizQuestion[]
): QuizQuestion {
  if (question.type === targetType) {
    if (targetType === "true-false") {
      return {
        ...question,
        type: "true-false",
        choices: ["True", "False"],
        correctAnswer: asTrueFalseAnswer(question.correctAnswer),
        acceptedAnswers: undefined,
      };
    }
    if (targetType === "short-answer") {
      const accepted = uniqueChoices(
        [
          question.correctAnswer,
          ...(question.acceptedAnswers ?? []),
          ...(question.choices ?? []),
        ],
        question.correctAnswer
      ).slice(0, 8);
      return {
        ...question,
        type: "short-answer",
        choices: [],
        acceptedAnswers: accepted,
      };
    }
    if (
      targetType === "multiple-choice" &&
      question.choices &&
      question.choices.length >= 2
    ) {
      return question;
    }
  }

  if (targetType === "short-answer") {
    const accepted = uniqueChoices(
      [
        question.correctAnswer,
        ...(question.acceptedAnswers ?? []),
        ...(question.choices ?? []).filter(
          (c) =>
            normalizeShortAnswer(c) ===
            normalizeShortAnswer(question.correctAnswer)
        ),
      ],
      question.correctAnswer
    ).slice(0, 8);
    return {
      ...question,
      type: "short-answer",
      choices: [],
      correctAnswer: question.correctAnswer,
      acceptedAnswers: accepted,
    };
  }

  if (targetType === "true-false") {
    if (question.type === "true-false") {
      return {
        ...question,
        type: "true-false",
        choices: ["True", "False"],
        correctAnswer: asTrueFalseAnswer(question.correctAnswer),
        acceptedAnswers: undefined,
      };
    }

    const stem = question.question.replace(/\?+$/, "").trim();
    const distractors = gatherDistractors(
      question,
      bank,
      question.correctAnswer
    );
    const useFalse =
      distractors.length > 0 && Math.random() < 0.5;
    if (useFalse) {
      const wrong = distractors[0];
      return {
        ...question,
        type: "true-false",
        question: `${stem}. The answer is "${wrong}".`,
        choices: ["True", "False"],
        correctAnswer: "False",
        acceptedAnswers: undefined,
      };
    }
    return {
      ...question,
      type: "true-false",
      question: `${stem}. The answer is "${question.correctAnswer}".`,
      choices: ["True", "False"],
      correctAnswer: "True",
      acceptedAnswers: undefined,
    };
  }

  // multiple-choice
  const correct = question.correctAnswer;
  let choices = uniqueChoices(
    [
      correct,
      ...(question.choices ?? []),
      ...gatherDistractors(question, bank, correct),
    ],
    correct
  );

  if (question.type === "true-false") {
    choices = uniqueChoices(["True", "False", ...choices.slice(1)], correct);
  }

  // Prefer exactly 4 choices when possible
  if (choices.length > 4) {
    const rest = shuffleArray(choices.slice(1));
    choices = [choices[0], ...rest].slice(0, 4);
  } else if (choices.length < 4) {
    const fillers = gatherDistractors(question, bank, correct).filter(
      (d) =>
        !choices.some(
          (c) => normalizeShortAnswer(c) === normalizeShortAnswer(d)
        )
    );
    choices = uniqueChoices([...choices, ...fillers], correct).slice(0, 4);
  }

  // If still short (e.g. true/false source), keep at least 2 valid choices
  if (choices.length < 2) {
    choices = uniqueChoices([correct, "True", "False"], correct).slice(0, 4);
  }

  return {
    ...question,
    type: "multiple-choice",
    choices: shuffleArray(choices),
    correctAnswer: correct,
    acceptedAnswers: undefined,
  };
}

export function convertQuizQuestionsToType(
  questions: QuizQuestion[],
  targetType: QuizQuestionType,
  bank: QuizQuestion[]
): QuizQuestion[] {
  return questions.map((q) => convertQuizQuestionToType(q, targetType, bank));
}

export function typeLabel(type: QuizQuestionType): string {
  if (type === "multiple-choice") return "Multiple Choice";
  if (type === "true-false") return "True or False";
  return "Short Answer";
}

export function difficultyLabel(d: QuizDifficulty): string {
  if (d === "easy") return "Easy";
  if (d === "hard") return "Hard";
  return "Medium";
}
