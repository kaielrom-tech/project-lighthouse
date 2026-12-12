"use client";

import { useEffect, useRef, useState } from "react";
import {
  assignDesignsToFlashcards,
  orderKeyDefinitions,
  orderVocabularyByComplexity,
} from "./flashcardThemes";
import { generateStudyContentBatched, createGenerationId } from "./generateOrchestrator";
import type {
  ExplanationStyle,
  Grade,
  LearningCardOption,
  SourceType,
  StudyDraft,
  StudySet,
  Subject,
} from "./types";
import { createStudyId } from "./types";
import GeneratingView from "./builder/GeneratingView";
import MaterialStep from "./builder/MaterialStep";
import ReviewStep from "./builder/ReviewStep";
import SetupStep from "./builder/SetupStep";
import ToolsStep from "./builder/ToolsStep";
import {
  builderHasEnteredWork,
  createInitialBuilderDraft,
  suggestTitle,
  type BuilderDraft,
  type BuilderStep,
} from "./builder/types";
import styles from "./study.module.css";
import type { PendingUpload } from "@/app/components/MultiFileDropzone";

type StudySetBuilderProps = {
  defaultSubject: Subject;
  defaultCustomCategoryId?: string | null;
  defaultGrade: Grade;
  defaultExplanationStyle: ExplanationStyle;
  learningCards: LearningCardOption[];
  draft: StudyDraft;
  onCancel: () => void;
  onCreated: (set: StudySet, warnings: string[]) => void;
};

export default function StudySetBuilder({
  defaultSubject,
  defaultCustomCategoryId = null,
  defaultGrade,
  defaultExplanationStyle,
  learningCards,
  draft,
  onCancel,
  onCreated,
}: StudySetBuilderProps) {
  const [builder, setBuilder] = useState<BuilderDraft>(() =>
    createInitialBuilderDraft(
      defaultSubject,
      defaultGrade,
      defaultExplanationStyle
    )
  );
  const [phase, setPhase] = useState<"steps" | "generating">("steps");
  const [file, setFile] = useState<File | null>(null);
  const [files, setFiles] = useState<PendingUpload[]>([]);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState(
    "Building your study set...",
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const draftApplied = useRef(false);
  /** Synchronous single-flight lock — isGenerating state alone can miss double-clicks. */
  const generationLockRef = useRef(false);
  const activeGenerationIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!draft || draftApplied.current) return;
    draftApplied.current = true;
    setBuilder((prev) => ({
      ...prev,
      step: 1,
      highestStepReached: 1,
      sourceType: draft.sourceType,
      subject: draft.subject,
      grade: draft.grade,
      explanationStyle: draft.explanationStyle,
      selectedCardId: draft.selectedCardId ?? "",
      topic: draft.sourceType === "topic" ? draft.sourceText : prev.topic,
      notes:
        draft.sourceType === "notes" || draft.sourceType === "learning-card"
          ? draft.sourceText
          : prev.notes,
      title: suggestTitle(
        {
          ...prev,
          sourceType: draft.sourceType,
          topic: draft.sourceType === "topic" ? draft.sourceText : "",
        },
        null
      ),
    }));
  }, [draft]);

  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  function updateBuilder(patch: Partial<BuilderDraft>) {
    setBuilder((prev) => ({ ...prev, ...patch }));
  }

  function goToStep(step: BuilderStep) {
    if (step > builder.highestStepReached) return;
    setError(null);
    updateBuilder({ step });
  }

  function advance(next: BuilderStep) {
    setError(null);
    setBuilder((prev) => ({
      ...prev,
      step: next,
      highestStepReached: Math.max(prev.highestStepReached, next) as BuilderStep,
    }));
  }

  function handleCancel() {
    if (
      builderHasEnteredWork(builder, files.length > 0 || Boolean(file)) &&
      !window.confirm(
        "Discard this study set setup? Your entered material will be lost."
      )
    ) {
      return;
    }
    onCancel();
  }

  function handleSourceSelect(sourceType: SourceType) {
    setFile(null);
    setFiles([]);
    setFileError(null);
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(null);
    }
    updateBuilder({
      sourceType,
      topic: sourceType === "topic" ? builder.topic : "",
      notes: sourceType === "notes" ? builder.notes : "",
      selectedCardId: sourceType === "learning-card" ? builder.selectedCardId : "",
      fileNotes: "",
      fileFocus: "",
      topicInstructions: "",
    });
  }

  function buildSourcePayload(): {
    sourceType: SourceType;
    sourceText: string;
    sourceLabel: string;
  } | null {
    const sourceType = builder.sourceType;
    if (!sourceType) {
      setError("Choose a source first.");
      return null;
    }
    if (sourceType === "topic") {
      const trimmed = builder.topic.trim();
      if (!trimmed) {
        setError("Please type a topic to study.");
        return null;
      }
      const instructions = builder.topicInstructions.trim();
      return {
        sourceType,
        sourceText: instructions
          ? `${trimmed}\n\nFocus instructions: ${instructions}`
          : trimmed,
        sourceLabel: `Topic: ${trimmed}`,
      };
    }
    if (sourceType === "notes") {
      const trimmed = builder.notes.trim();
      if (trimmed.length < 20) {
        setError("Please paste meaningful notes before continuing.");
        return null;
      }
      return {
        sourceType,
        sourceText: trimmed,
        sourceLabel: "Pasted notes",
      };
    }
    if (sourceType === "learning-card") {
      const card = learningCards.find(
        (item) => item.id === builder.selectedCardId
      );
      if (!card) {
        setError("Choose an AI learning card to use as the source.");
        return null;
      }
      return {
        sourceType,
        sourceText: card.sourceText,
        sourceLabel: `Learning card: ${card.title}`,
      };
    }
    if (files.length === 0 && !file) {
      setError("Please upload at least one file.");
      return null;
    }
    const notes = builder.fileNotes.trim();
    const focus = builder.fileFocus.trim();
    const parts = [
      notes ? `Additional writing from the student:\n${notes}` : "",
      focus ? `Focus instructions: ${focus}` : "",
    ].filter(Boolean);
    return {
      sourceType: "file",
      sourceText:
        parts.join("\n\n") ||
        "Create study materials based on the uploaded school document.",
      sourceLabel:
        files.length > 1
          ? `Files: ${files.map((item) => item.name).join(", ")}`
          : `File: ${files[0]?.name ?? file?.name ?? "upload"}`,
    };
  }

  async function handleGenerate() {
    // Ref lock is synchronous — prevents double-click / re-entrant starts before React re-renders.
    if (generationLockRef.current || isGenerating) return;
    generationLockRef.current = true;

    const source = buildSourcePayload();
    if (!source) {
      generationLockRef.current = false;
      setPhase("steps");
      updateBuilder({ step: 1 });
      return;
    }

    if (
      !builder.includeVocabulary &&
      !builder.includeDefinitions &&
      !builder.includeFlashcards &&
      !builder.includeQuiz
    ) {
      generationLockRef.current = false;
      setError("Choose at least one content type to generate.");
      setPhase("steps");
      updateBuilder({ step: 2 });
      return;
    }

    if (
      builder.includeQuiz &&
      !builder.quizMultipleChoice &&
      !builder.quizTrueFalse &&
      !builder.quizShortAnswer
    ) {
      generationLockRef.current = false;
      setError("Choose at least one quiz question type.");
      setPhase("steps");
      updateBuilder({ step: 2 });
      return;
    }

    const title =
      builder.title.trim() || suggestTitle(builder, file?.name ?? null);
    const generationId = createGenerationId();
    activeGenerationIdRef.current = generationId;

    setIsGenerating(true);
    setError(null);
    setPhase("generating");
    setLoadingMessage("Building your study set...");

    try {
      const data = await generateStudyContentBatched({
        sourceType: source.sourceType,
        sourceText: source.sourceText,
        subject: builder.subject,
        grade: builder.grade,
        explanationStyle: builder.explanationStyle,
        include: {
          vocabulary: builder.includeVocabulary,
          keyDefinitions: builder.includeDefinitions,
          flashcards: builder.includeFlashcards,
          quiz: builder.includeQuiz,
        },
        counts: {
          vocabulary: builder.vocabCount,
          keyDefinitions: builder.definitionCount,
          flashcards: builder.flashcardCount,
          quiz: builder.quizCount,
        },
        quizTypes: {
          multipleChoice: builder.quizMultipleChoice,
          trueFalse: builder.quizTrueFalse,
          shortAnswer: builder.quizShortAnswer,
        },
        file: source.sourceType === "file" ? files[0]?.file ?? file : null,
        files:
          source.sourceType === "file"
            ? files.map((item) => item.file)
            : null,
        generationId,
        onProgress: (progress) => {
          // Ignore progress from a superseded / stale job.
          if (activeGenerationIdRef.current !== progress.generationId) return;
          setLoadingMessage(progress.label);
        },
      });

      if (activeGenerationIdRef.current !== generationId) {
        return;
      }

      const now = new Date().toISOString();
      const newSet: StudySet = {
        id: createStudyId("set"),
        title: title.trim() || data.title || source.sourceLabel.slice(0, 80),
        subject: builder.subject,
        customCategoryId: defaultCustomCategoryId,
        grade: builder.grade,
        explanationStyle: builder.explanationStyle,
        sourceType: source.sourceType,
        sourceLabel: source.sourceLabel,
        sourceText: source.sourceText,
        vocabulary: orderVocabularyByComplexity(data.vocabulary ?? []),
        keyDefinitions: orderKeyDefinitions(data.keyDefinitions ?? []),
        flashcards: assignDesignsToFlashcards(
          data.flashcards ?? [],
          builder.subject,
        ),
        quizQuestions: data.quizQuestions ?? [],
        quizAttempts: [],
        itemProgress: {
          flashcards: {},
          vocabulary: {},
          keyDefinitions: {},
        },
        createdAt: now,
        updatedAt: now,
      };

      onCreated(newSet, Array.isArray(data.warnings) ? data.warnings : []);
    } catch (err) {
      if (activeGenerationIdRef.current !== generationId) {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Could not build your study set. Please try again.",
      );
      setPhase("generating");
    } finally {
      if (activeGenerationIdRef.current === generationId) {
        generationLockRef.current = false;
        activeGenerationIdRef.current = null;
        setIsGenerating(false);
      }
    }
  }

  if (phase === "generating") {
    return (
      <GeneratingView
        title={builder.title || suggestTitle(builder, file?.name ?? null)}
        message={loadingMessage}
        error={isGenerating ? null : error}
        onRetry={() => {
          void handleGenerate();
        }}
        onBackToReview={() => {
          setError(null);
          setPhase("steps");
          updateBuilder({ step: 4 });
        }}
      />
    );
  }

  return (
    <div className={styles.workspace}>
      {builder.step === 1 && (
        <MaterialStep
          sourceType={builder.sourceType}
          topic={builder.topic}
          topicInstructions={builder.topicInstructions}
          notes={builder.notes}
          selectedCardId={builder.selectedCardId}
          file={file}
          files={files}
          filePreviewUrl={filePreviewUrl}
          fileNotes={builder.fileNotes}
          fileFocus={builder.fileFocus}
          fileError={fileError}
          subject={builder.subject}
          grade={builder.grade}
          explanationStyle={builder.explanationStyle}
          learningCards={learningCards}
          onSelectSource={handleSourceSelect}
          onTopicChange={(topic) => {
            const nextTitle = builder.titleEdited
              ? builder.title
              : suggestTitle({ ...builder, topic }, file?.name);
            updateBuilder({ topic, title: nextTitle });
          }}
          onTopicInstructionsChange={(topicInstructions) =>
            updateBuilder({ topicInstructions })
          }
          onNotesChange={(notes) => updateBuilder({ notes })}
          onSelectCard={(card) =>
            updateBuilder({
              selectedCardId: card.id,
              notes: card.sourceText,
              subject: card.subject,
              grade: card.grade,
              explanationStyle: card.explanationStyle,
              title: builder.titleEdited
                ? builder.title
                : card.title.slice(0, 80),
            })
          }
          onFileSelected={(nextFile, previewUrl, nextError) => {
            if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
            setFile(nextFile);
            setFilePreviewUrl(previewUrl);
            setFileError(nextError);
            if (nextFile && !builder.titleEdited) {
              updateBuilder({
                title: suggestTitle(builder, nextFile.name),
              });
            }
          }}
          onFilesChange={(nextFiles) => {
            setFiles(nextFiles);
            setFile(nextFiles[0]?.file ?? null);
            setFileError(null);
            if (nextFiles[0] && !builder.titleEdited) {
              updateBuilder({
                title: suggestTitle(builder, nextFiles[0].name),
              });
            }
          }}
          onFileFocusChange={(fileFocus) => updateBuilder({ fileFocus })}
          onFileNotesChange={(fileNotes) => updateBuilder({ fileNotes })}
          onContinue={() => {
            if (!buildSourcePayload()) return;
            if (!builder.title.trim()) {
              updateBuilder({
                title: suggestTitle(builder, file?.name ?? null),
              });
            }
            advance(2);
          }}
          onCancel={handleCancel}
        />
      )}

      {builder.step === 2 && (
        <ToolsStep
          includeVocabulary={builder.includeVocabulary}
          includeDefinitions={builder.includeDefinitions}
          includeFlashcards={builder.includeFlashcards}
          includeQuiz={builder.includeQuiz}
          vocabCount={builder.vocabCount}
          definitionCount={builder.definitionCount}
          flashcardCount={builder.flashcardCount}
          quizCount={builder.quizCount}
          quizMultipleChoice={builder.quizMultipleChoice}
          quizTrueFalse={builder.quizTrueFalse}
          quizShortAnswer={builder.quizShortAnswer}
          onToggle={(key, value) => updateBuilder({ [key]: value })}
          onCountChange={(key, value) =>
            updateBuilder({ [key]: value } as Partial<BuilderDraft>)
          }
          onQuizTypeChange={(key, value) => updateBuilder({ [key]: value })}
          onBack={() => goToStep(1)}
          onContinue={() => advance(3)}
          onCancel={handleCancel}
        />
      )}

      {builder.step === 3 && (
        <SetupStep
          title={builder.title}
          subject={builder.subject}
          grade={builder.grade}
          explanationStyle={builder.explanationStyle}
          onTitleChange={(title) =>
            updateBuilder({ title, titleEdited: true })
          }
          onSubjectChange={(subject) => updateBuilder({ subject })}
          onGradeChange={(grade) => updateBuilder({ grade })}
          onStyleChange={(explanationStyle) =>
            updateBuilder({ explanationStyle })
          }
          onBack={() => goToStep(2)}
          onContinue={() => {
            if (!builder.title.trim()) {
              updateBuilder({
                title: suggestTitle(builder, file?.name ?? null),
              });
            }
            advance(4);
          }}
          onCancel={handleCancel}
        />
      )}

      {builder.step === 4 && (
        <ReviewStep
          draft={builder}
          file={file}
          learningCards={learningCards}
          error={error}
          onEdit={goToStep}
          onBack={() => goToStep(3)}
          onCancel={handleCancel}
          onGenerate={() => {
            void handleGenerate();
          }}
          generateDisabled={isGenerating || generationLockRef.current}
        />
      )}
    </div>
  );
}
