"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AssignmentType, RequiredActivities } from "@/lib/assignment/types";
import { createStudyId, type QuizQuestion, type StudySet } from "@/app/study/types";
import { loadStudySets } from "@/app/study/storage";
import styles from "../../../../classrooms.module.css";

const TYPE_LABELS: Record<AssignmentType, string> = {
  quiz: "Quiz",
  flashcards: "Flashcards",
  study_set: "Study Set",
  ai_tutor: "AI Tutor Task",
  short_answer: "Written Assignment",
  game: "Study Game",
  practice: "Practice",
};

type AssignmentBuilderProps = {
  classroomId: string;
  assignmentType: AssignmentType;
};

function snapshotFromStudySet(set: StudySet): Record<string, unknown> {
  return {
    sourceStudySetId: set.id,
    title: set.title,
    subject: set.subject,
    grade: set.grade,
    vocabulary: set.vocabulary,
    keyDefinitions: set.keyDefinitions,
    flashcards: set.flashcards,
    quizQuestions: set.quizQuestions,
  };
}

export default function AssignmentBuilder({
  classroomId,
  assignmentType,
}: AssignmentBuilderProps) {
  const router = useRouter();
  const [studySets, setStudySets] = useState<StudySet[]>([]);
  const [selectedSetId, setSelectedSetId] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [maxAttempts, setMaxAttempts] = useState("3");
  const [allowRetry, setAllowRetry] = useState(true);
  const [starterPrompt, setStarterPrompt] = useState("");
  const [requiredActivities, setRequiredActivities] =
    useState<RequiredActivities>({
      flashcards: true,
      vocabulary: true,
      keyDefinitions: true,
      quiz: true,
    });
  const [manualQuestions, setManualQuestions] = useState<QuizQuestion[]>([]);
  const [manualCards, setManualCards] = useState<
    { id: string; front: string; back: string }[]
  >([]);
  const [questionDraft, setQuestionDraft] = useState({
    question: "",
    correctAnswer: "",
    type: "multiple-choice" as QuizQuestion["type"],
    choiceA: "",
    choiceB: "",
    choiceC: "",
    choiceD: "",
  });
  const [cardDraft, setCardDraft] = useState({ front: "", back: "" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStudySets(loadStudySets());
  }, []);

  const selectedSet = studySets.find((s) => s.id === selectedSetId) ?? null;

  const quizSets = studySets.filter((s) => s.quizQuestions.length > 0);
  const flashcardSets = studySets.filter((s) => s.flashcards.length > 0);
  const anyContentSets = studySets.filter(
    (s) =>
      s.flashcards.length > 0 ||
      s.quizQuestions.length > 0 ||
      s.vocabulary.length > 0 ||
      s.keyDefinitions.length > 0,
  );

  function addManualQuestion() {
    const q = questionDraft.question.trim();
    const answer = questionDraft.correctAnswer.trim();
    if (!q || !answer) {
      setError("Enter a question and correct answer.");
      return;
    }
    const choices =
      questionDraft.type === "multiple-choice"
        ? [
            questionDraft.choiceA,
            questionDraft.choiceB,
            questionDraft.choiceC,
            questionDraft.choiceD,
          ]
            .map((c) => c.trim())
            .filter(Boolean)
        : questionDraft.type === "true-false"
          ? ["True", "False"]
          : undefined;
    if (questionDraft.type === "multiple-choice" && (!choices || choices.length < 2)) {
      setError("Multiple choice needs at least two choices.");
      return;
    }
    setManualQuestions((prev) => [
      ...prev,
      {
        id: createStudyId("quiz"),
        type: questionDraft.type,
        question: q,
        choices,
        correctAnswer: answer,
        explanation: "",
        topic: "General",
        difficulty: "medium",
      },
    ]);
    setQuestionDraft({
      question: "",
      correctAnswer: "",
      type: "multiple-choice",
      choiceA: "",
      choiceB: "",
      choiceC: "",
      choiceD: "",
    });
    setError(null);
  }

  function addManualCard() {
    const front = cardDraft.front.trim();
    const back = cardDraft.back.trim();
    if (!front || !back) {
      setError("Enter both sides of the flashcard.");
      return;
    }
    setManualCards((prev) => [
      ...prev,
      { id: createStudyId("card"), front, back },
    ]);
    setCardDraft({ front: "", back: "" });
    setError(null);
  }

  function buildPayload(): {
    contentPayload: Record<string, unknown>;
    contentTitle: string;
    sourceLocalId: string | null;
  } | null {
    if (assignmentType === "quiz") {
      if (selectedSet) {
        return {
          contentPayload: {
            quizQuestions: selectedSet.quizQuestions,
            title: selectedSet.title,
          },
          contentTitle: selectedSet.title,
          sourceLocalId: selectedSet.id,
        };
      }
      if (manualQuestions.length > 0) {
        return {
          contentPayload: { quizQuestions: manualQuestions, title },
          contentTitle: title || "Quiz",
          sourceLocalId: null,
        };
      }
      setError("Select a Study Set quiz or add at least one question.");
      return null;
    }

    if (assignmentType === "flashcards") {
      if (selectedSet) {
        return {
          contentPayload: {
            flashcards: selectedSet.flashcards,
            title: selectedSet.title,
          },
          contentTitle: selectedSet.title,
          sourceLocalId: selectedSet.id,
        };
      }
      if (manualCards.length > 0) {
        return {
          contentPayload: { flashcards: manualCards, title },
          contentTitle: title || "Flashcards",
          sourceLocalId: null,
        };
      }
      setError("Select a Study Set with flashcards or add at least one card.");
      return null;
    }

    if (assignmentType === "game" || assignmentType === "practice") {
      const questions =
        selectedSet?.quizQuestions.length
          ? selectedSet.quizQuestions
          : manualQuestions;
      return {
        contentPayload: {
          quizQuestions: questions,
          gameDefinition:
            assignmentType === "game"
              ? {
                  type: "trivia",
                  title: title || "Study Game",
                  instructions: instructions || "Answer each question.",
                  difficulty: "medium",
                  items: questions.map((question) => ({
                    id: question.id,
                    prompt: question.question,
                    answer: question.correctAnswer,
                    choices: question.choices ?? [],
                    category: question.topic,
                  })),
                }
              : undefined,
          title,
        },
        contentTitle: title || TYPE_LABELS[assignmentType],
        sourceLocalId: selectedSet?.id ?? null,
      };
    }

    if (assignmentType === "study_set") {
      if (!selectedSet) {
        setError("Select a Study Set to assign.");
        return null;
      }
      return {
        contentPayload: snapshotFromStudySet(selectedSet),
        contentTitle: selectedSet.title,
        sourceLocalId: selectedSet.id,
      };
    }

    return {
      contentPayload: {
        starterPrompt: starterPrompt.trim() || null,
        prompt: instructions.trim() || null,
      },
      contentTitle: title || TYPE_LABELS[assignmentType],
      sourceLocalId: null,
    };
  }

  async function submit(status: "draft" | "published") {
    setError(null);
    if (!title.trim()) {
      setError("Enter an assignment title.");
      return;
    }

    const built = buildPayload();
    if (!built) return;

    setSaving(true);
    try {
      const response = await fetch(
        `/api/classrooms/${classroomId}/assignments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assignmentType,
            title,
            instructions,
            dueAt: dueAt || null,
            allowRetry,
            maxAttempts:
              assignmentType === "quiz" || assignmentType === "study_set"
                ? maxAttempts
                : null,
            status,
            starterPrompt:
              assignmentType === "ai_tutor" ? starterPrompt : null,
            requiredActivities:
              assignmentType === "study_set" ? requiredActivities : {},
            contentPayload: built.contentPayload,
            contentTitle: built.contentTitle,
            sourceLocalId: built.sourceLocalId,
          }),
        },
      );
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(
          payload.error ??
            "We couldn't create this assignment. Please try again.",
        );
        setSaving(false);
        return;
      }
      router.push(`/classrooms/${classroomId}?tab=assignments`);
      router.refresh();
    } catch {
      setError("We couldn't create this assignment. Please try again.");
      setSaving(false);
    }
  }

  return (
    <>
      <div className={styles.sectionHeader}>
        <div>
          <p className={styles.sectionTitle}>
            <Link href={`/classrooms/${classroomId}/assignments/new`}>
              Create Assignment
            </Link>
            {" · "}
            {TYPE_LABELS[assignmentType]}
          </p>
          <h1 className={styles.panelTitle}>{TYPE_LABELS[assignmentType]}</h1>
          <p className={styles.panelLead}>
            Add details, choose content, then save a draft or publish to the
            classroom.
          </p>
        </div>
        <Link
          className={styles.secondaryButton}
          href={`/classrooms/${classroomId}/assignments/new`}
        >
          Back
        </Link>
      </div>

      {error ? <p className={styles.error}>{error}</p> : null}

      <label className={styles.field}>
        <span className={styles.fieldLabel}>Title</span>
        <input
          className={styles.input}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
        />
      </label>

      <label className={styles.field}>
        <span className={styles.fieldLabel}>
          Instructions
          {assignmentType === "short_answer" ? null : (
            <span className={styles.optional}> (optional)</span>
          )}
        </span>
        <textarea
          className={styles.textarea}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          maxLength={2000}
          rows={3}
          required={assignmentType === "short_answer"}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.fieldLabel}>
          Due date <span className={styles.optional}>(optional)</span>
        </span>
        <input
          className={styles.input}
          type="datetime-local"
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
        />
      </label>

      {(assignmentType === "quiz" ||
        assignmentType === "study_set" ||
        assignmentType === "game" ||
        assignmentType === "practice") && (
        <>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Attempts allowed</span>
            <input
              className={styles.input}
              type="number"
              min={1}
              max={20}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(e.target.value)}
            />
          </label>
          <label
            className={styles.field}
            style={{ flexDirection: "row", alignItems: "center", gap: "0.5rem" }}
          >
            <input
              type="checkbox"
              checked={allowRetry}
              onChange={(e) => setAllowRetry(e.target.checked)}
            />
            <span className={styles.fieldLabel}>Allow retry</span>
          </label>
        </>
      )}

      {assignmentType === "quiz" ||
      assignmentType === "game" ||
      assignmentType === "practice" ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Quiz content</h3>
          <p className={styles.hint}>
            Use an existing Study Set quiz from this device, or add questions
            below. Students will take the quiz with the existing Quiz engine.
          </p>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Study Set quiz</span>
            <select
              className={styles.select}
              value={selectedSetId}
              onChange={(e) => {
                setSelectedSetId(e.target.value);
                const set = studySets.find((s) => s.id === e.target.value);
                if (set && !title.trim()) setTitle(set.title);
              }}
            >
              <option value="">Create questions manually</option>
              {quizSets.map((set) => (
                <option key={set.id} value={set.id}>
                  {set.title} ({set.quizQuestions.length} questions)
                </option>
              ))}
            </select>
          </label>
          {!selectedSetId ? (
            <>
              {manualQuestions.length > 0 ? (
                <ul className={styles.list}>
                  {manualQuestions.map((q) => (
                    <li key={q.id} className={styles.rowCard}>
                      <div className={styles.rowMain}>
                        <p className={styles.rowTitle}>{q.question}</p>
                        <p className={styles.rowMeta}>
                          {q.type} · Answer: {q.correctAnswer}
                        </p>
                      </div>
                      <button
                        type="button"
                        className={styles.ghostButton}
                        onClick={() =>
                          setManualQuestions((prev) =>
                            prev.filter((item) => item.id !== q.id),
                          )
                        }
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Question type</span>
                <select
                  className={styles.select}
                  value={questionDraft.type}
                  onChange={(e) =>
                    setQuestionDraft((d) => ({
                      ...d,
                      type: e.target.value as QuizQuestion["type"],
                    }))
                  }
                >
                  <option value="multiple-choice">Multiple choice</option>
                  <option value="true-false">True / false</option>
                  <option value="short-answer">Short answer</option>
                </select>
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Question</span>
                <input
                  className={styles.input}
                  value={questionDraft.question}
                  onChange={(e) =>
                    setQuestionDraft((d) => ({
                      ...d,
                      question: e.target.value,
                    }))
                  }
                />
              </label>
              {questionDraft.type === "multiple-choice" ? (
                <>
                  {(["choiceA", "choiceB", "choiceC", "choiceD"] as const).map(
                    (key, index) => (
                      <label key={key} className={styles.field}>
                        <span className={styles.fieldLabel}>
                          Choice {String.fromCharCode(65 + index)}
                        </span>
                        <input
                          className={styles.input}
                          value={questionDraft[key]}
                          onChange={(e) =>
                            setQuestionDraft((d) => ({
                              ...d,
                              [key]: e.target.value,
                            }))
                          }
                        />
                      </label>
                    ),
                  )}
                </>
              ) : null}
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Correct answer</span>
                <input
                  className={styles.input}
                  value={questionDraft.correctAnswer}
                  onChange={(e) =>
                    setQuestionDraft((d) => ({
                      ...d,
                      correctAnswer: e.target.value,
                    }))
                  }
                  placeholder={
                    questionDraft.type === "true-false" ? "True or False" : ""
                  }
                />
              </label>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={addManualQuestion}
              >
                Add question
              </button>
            </>
          ) : null}
        </section>
      ) : null}

      {assignmentType === "flashcards" ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Flashcard content</h3>
          <p className={styles.hint}>
            Assign flashcards from an existing Study Set, or create a small set
            here. Students use the existing Flashcard interface.
          </p>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Study Set flashcards</span>
            <select
              className={styles.select}
              value={selectedSetId}
              onChange={(e) => {
                setSelectedSetId(e.target.value);
                const set = studySets.find((s) => s.id === e.target.value);
                if (set && !title.trim()) setTitle(set.title);
              }}
            >
              <option value="">Create cards manually</option>
              {flashcardSets.map((set) => (
                <option key={set.id} value={set.id}>
                  {set.title} ({set.flashcards.length} cards)
                </option>
              ))}
            </select>
          </label>
          {!selectedSetId ? (
            <>
              {manualCards.length > 0 ? (
                <ul className={styles.list}>
                  {manualCards.map((card) => (
                    <li key={card.id} className={styles.rowCard}>
                      <div className={styles.rowMain}>
                        <p className={styles.rowTitle}>{card.front}</p>
                        <p className={styles.rowMeta}>{card.back}</p>
                      </div>
                      <button
                        type="button"
                        className={styles.ghostButton}
                        onClick={() =>
                          setManualCards((prev) =>
                            prev.filter((item) => item.id !== card.id),
                          )
                        }
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Front</span>
                <input
                  className={styles.input}
                  value={cardDraft.front}
                  onChange={(e) =>
                    setCardDraft((d) => ({ ...d, front: e.target.value }))
                  }
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Back</span>
                <input
                  className={styles.input}
                  value={cardDraft.back}
                  onChange={(e) =>
                    setCardDraft((d) => ({ ...d, back: e.target.value }))
                  }
                />
              </label>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={addManualCard}
              >
                Add flashcard
              </button>
            </>
          ) : null}
        </section>
      ) : null}

      {assignmentType === "study_set" ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Study Set</h3>
          <p className={styles.hint}>
            Choose a Study Set already on this device. Creation still happens in
            Study Tools — this assigns a snapshot to the classroom.
          </p>
          {anyContentSets.length === 0 ? (
            <p className={styles.empty}>
              No Study Sets found on this device. Create one in Study Tools,
              then return here.
            </p>
          ) : (
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Select Study Set</span>
              <select
                className={styles.select}
                value={selectedSetId}
                onChange={(e) => {
                  setSelectedSetId(e.target.value);
                  const set = studySets.find((s) => s.id === e.target.value);
                  if (set && !title.trim()) setTitle(set.title);
                }}
              >
                <option value="">Choose a Study Set</option>
                {anyContentSets.map((set) => (
                  <option key={set.id} value={set.id}>
                    {set.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>Required activities</legend>
            {(
              [
                ["flashcards", "Flashcards"],
                ["vocabulary", "Vocabulary"],
                ["keyDefinitions", "Key definitions"],
                ["quiz", "Quiz"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  marginBottom: "0.35rem",
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(requiredActivities[key])}
                  onChange={(e) =>
                    setRequiredActivities((prev) => ({
                      ...prev,
                      [key]: e.target.checked,
                    }))
                  }
                />
                {label}
              </label>
            ))}
          </fieldset>
        </section>
      ) : null}

      {assignmentType === "ai_tutor" ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Tutor task</h3>
          <p className={styles.hint}>
            Students will open this as a guided Tutor activity. Full student Tutor
            assignment UI continues in the next stage — you can still create and
            publish the assignment now.
          </p>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Starter prompt</span>
            <textarea
              className={styles.textarea}
              value={starterPrompt}
              onChange={(e) => setStarterPrompt(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="What should the Tutor help students learn?"
            />
          </label>
        </section>
      ) : null}

      {assignmentType === "short_answer" ? (
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Written prompt</h3>
          <p className={styles.hint}>
            Put the student prompt in Instructions above. Submission review for
            teachers continues in the next stage — creating and publishing works
            now.
          </p>
        </section>
      ) : null}

      <div className={styles.rowActions} style={{ marginTop: "var(--space-5)" }}>
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={saving}
          onClick={() => void submit("draft")}
        >
          Save Draft
        </button>
        <button
          type="button"
          className={styles.primaryButton}
          disabled={saving}
          onClick={() => void submit("published")}
        >
          {saving ? "Saving…" : "Publish"}
        </button>
      </div>
    </>
  );
}
