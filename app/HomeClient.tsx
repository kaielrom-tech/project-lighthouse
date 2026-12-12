"use client";

import {
  ChangeEvent,
  ClipboardEvent,
  DragEvent,
  FormEvent,
  KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import AppHeader from "./components/AppHeader";
import type { AppArea } from "./components/AppHeader";
import OnboardingRedirect from "./components/OnboardingRedirect";
import PersonalizedDashboard from "./components/PersonalizedDashboard";
import StudyGames from "./games/StudyGames";
import LighthousePets from "./pets/LighthousePets";
import { resolveUploadMimeType } from "@/lib/uploads/limits";
import { awardPetXp } from "@/lib/pets/client";
import {
  appendPendingUploads,
  type PendingUpload,
} from "./components/MultiFileDropzone";
import {
  ACCEPT_UPLOAD_TYPES,
  MAX_UPLOAD_FILES,
  formatUploadSize,
} from "@/lib/uploads/limits";
import {
  loadPreferences,
  savePreferences,
} from "@/lib/preferences/client";
import type {
  ResponseLength,
  TutoringStyle,
} from "@/lib/preferences/types";
import PersonalCoach from "./coach/PersonalCoach";
import type { StudyOpenRequest } from "./study/StudyTools";
import OrganizationRail from "./components/OrganizationRail";
import { SubjectIcon } from "./components/SubjectNav";
import { matchesOrganizationFilter } from "@/lib/categories/types";
import type { OrganizationFilter } from "@/lib/categories/types";
import { getExampleQuestions } from "./exampleQuestions";
import Markdown from "./Markdown";
import StudyTools from "./study/StudyTools";
import type { LearningCardOption, StudyDraft } from "./study/types";
import styles from "./page.module.css";

type Grade =
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10"
  | "11"
  | "12";

type ExplanationStyle = "simple" | "normal" | "advanced";

type Subject =
  | "math"
  | "reading"
  | "writing"
  | "science"
  | "history"
  | "general";

type TurnStatus = "loading" | "ready" | "error";

type LearningTurn = {
  id: string;
  question: string;
  answer: string | null;
  followUps: string[];
  status: TurnStatus;
  error: string | null;
};

type CardAttachment = {
  file: File;
  name: string;
  mimeType: string;
  size: number;
  previewUrl: string | null;
};

type LearningCard = {
  attachmentTurnId?: string;
  id: string;
  subject: Subject;
  /** Optional user category. Cleared when the category is deleted; content remains. */
  customCategoryId?: string | null;
  grade: Grade;
  explanationStyle: ExplanationStyle;
  turns: LearningTurn[];
  attachment: CardAttachment | null;
  attachments: CardAttachment[];
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const DEFAULT_FILE_PROMPT =
  "Please explain the important information in this file.";

const GRADES = [
  { value: "1", label: "Grade 1" },
  { value: "2", label: "Grade 2" },
  { value: "3", label: "Grade 3" },
  { value: "4", label: "Grade 4" },
  { value: "5", label: "Grade 5" },
  { value: "6", label: "Grade 6" },
  { value: "7", label: "Grade 7" },
  { value: "8", label: "Grade 8" },
  { value: "9", label: "Grade 9" },
  { value: "10", label: "Grade 10" },
  { value: "11", label: "Grade 11" },
  { value: "12", label: "Grade 12" },
] as const;

const EXPLANATION_STYLES = [
  { value: "simple", label: "Simple" },
  { value: "normal", label: "Normal" },
  { value: "advanced", label: "Advanced" },
] as const;

const SUBJECTS = [
  { value: "math", label: "Math" },
  { value: "reading", label: "Reading" },
  { value: "writing", label: "Writing" },
  { value: "science", label: "Science" },
  { value: "history", label: "History" },
  { value: "general", label: "General" },
] as const;

const SUBJECT_LABELS: Record<Subject, string> = Object.fromEntries(
  SUBJECTS.map((s) => [s.value, s.label])
) as Record<Subject, string>;

const GRADE_LABELS: Record<string, string> = Object.fromEntries(
  GRADES.map((g) => [g.value, g.label])
);

const STYLE_LABELS: Record<ExplanationStyle, string> = {
  simple: "Simple",
  normal: "Normal",
  advanced: "Advanced",
};

function createCardId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `q-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function resolveAllowedMimeType(file: File): string | null {
  if (ALLOWED_MIME_TYPES.has(file.type)) {
    return file.type;
  }

  // Some Windows browsers leave file.type empty; fall back to the extension.
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf")) return "application/pdf";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".webp")) return "image/webp";
  return null;
}

function PaperclipIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M21 8.5 12.5 17a3.5 3.5 0 0 1-5-5L16 3.5a2.5 2.5 0 0 1 3.5 3.5L11 15.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DocumentIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M14 2v6h6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M8 13h8M8 17h5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Home() {
  const searchParams = useSearchParams();
  const [cards, setCards] = useState<LearningCard[]>([]);
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [grade, setGrade] = useState<Grade>("8");
  const [explanationStyle, setExplanationStyle] =
    useState<ExplanationStyle>("normal");
  const [selectedSubject, setSelectedSubject] = useState<Subject>("general");
  const [orgFilter, setOrgFilter] = useState<OrganizationFilter>({ kind: "all" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeArea, setActiveArea] = useState<AppArea>("tutor");
  const [studyDraft, setStudyDraft] = useState<StudyDraft>(null);
  const [studyOpenRequest, setStudyOpenRequest] =
    useState<StudyOpenRequest | null>(null);
  const [pendingAttachment, setPendingAttachment] =
    useState<CardAttachment | null>(null);
  const [pendingFiles, setPendingFiles] = useState<PendingUpload[]>([]);
  const [responseLength, setResponseLength] =
    useState<ResponseLength>("balanced");
  const [tutoringStyle, setTutoringStyle] =
    useState<TutoringStyle>("explanation");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const prefsRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingFileRef = useRef<File | null>(null);
  const chatHistoryRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const [conversationId, setConversationId] = useState<string | null>(null);

  useEffect(() => {
    const area = searchParams.get("area");
    if (
      area === "tutor" ||
      area === "study" ||
      area === "coach" ||
      area === "games" ||
      area === "pets"
    ) {
      setActiveArea(area);
    }
  }, [searchParams]);

  useEffect(() => {
    void loadPreferences().then((prefs) => {
      setResponseLength(prefs.responseLength);
      setTutoringStyle(prefs.tutoringStyle);
    });
  }, []);

  useEffect(() => {
    if (!prefsOpen) return;
    function onPointer(event: MouseEvent) {
      if (!prefsRef.current?.contains(event.target as Node)) {
        setPrefsOpen(false);
      }
    }
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") setPrefsOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [prefsOpen]);

  function addTutorFiles(list: FileList | File[]) {
    const result = appendPendingUploads(pendingFiles, Array.from(list));
    setPendingFiles(result.files);
    setAttachError(result.error);
    focusQuestionInput();
  }

  function removeTutorFile(id: string) {
    const target = pendingFiles.find((item) => item.id === id);
    if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
    setPendingFiles((current) => current.filter((item) => item.id !== id));
    setAttachError(null);
  }
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const latestTurnRef = useRef<HTMLDivElement | null>(null);
  const pendingPreviewUrlRef = useRef<string | null>(null);
  const cardsRef = useRef<LearningCard[]>([]);
  const dragDepthRef = useRef(0);
  const focusTimerRef = useRef<number | null>(null);
  const hasCards = cards.length > 0;
  const conversationCard =
    cards.find((card) => card.id === conversationId) ?? null;

  useEffect(() => {
    if (tutoringStyle !== "conversation") return;
    const pane = chatHistoryRef.current;
    if (pane && stickToBottomRef.current) {
      pane.scrollTop = pane.scrollHeight;
    }
  }, [cards, tutoringStyle, conversationId, isSubmitting]);

  cardsRef.current = cards;

  const visibleCards = cards.filter((card) =>
    matchesOrganizationFilter(orgFilter, card),
  );

  const exampleQuestions = getExampleQuestions(
    selectedSubject,
    grade,
    explanationStyle
  ).slice(0, 4);

  const showExamples = !hasCards && orgFilter.kind === "subject";
  const emptyFilterMessage =
    orgFilter.kind === "all"
      ? "No questions yet."
      : orgFilter.kind === "subject"
        ? `No ${SUBJECT_LABELS[orgFilter.subject as Subject].toLowerCase()} questions yet.`
        : "No questions in this category yet.";

  function prefersReducedMotion() {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function scrollLatestTurnIntoView() {
    latestTurnRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "nearest",
    });
  }

  useEffect(() => {
    if (!openQuestionId) return;
    const frame = requestAnimationFrame(() => {
      const el = cardRefs.current[openQuestionId];
      if (!el) return;
      el.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "nearest",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [openQuestionId]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "64px";
    const next = Math.max(64, Math.min(el.scrollHeight, 180));
    el.style.height = `${next}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      if (pendingPreviewUrlRef.current) {
        URL.revokeObjectURL(pendingPreviewUrlRef.current);
      }
      for (const card of cardsRef.current) {
        if (card.attachment?.previewUrl) {
          URL.revokeObjectURL(card.attachment.previewUrl);
        }
      }
      if (focusTimerRef.current != null) {
        window.clearTimeout(focusTimerRef.current);
      }
    };
  }, []);

  // Keep the browser from navigating away when a PDF is dropped on the page.
  useEffect(() => {
    function preventBrowserFileOpen(event: globalThis.DragEvent) {
      if (!event.dataTransfer?.types?.includes("Files")) return;
      event.preventDefault();
    }

    window.addEventListener("dragover", preventBrowserFileOpen);
    window.addEventListener("drop", preventBrowserFileOpen);
    return () => {
      window.removeEventListener("dragover", preventBrowserFileOpen);
      window.removeEventListener("drop", preventBrowserFileOpen);
    };
  }, []);

  function clearPendingAttachment() {
    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
      pendingPreviewUrlRef.current = null;
    }
    pendingFileRef.current = null;
    setPendingAttachment(null);
    setIsDragging(false);
    dragDepthRef.current = 0;
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function focusQuestionInput() {
    if (focusTimerRef.current != null) {
      window.clearTimeout(focusTimerRef.current);
    }

    // File dialogs often restore focus to Attach after they close.
    focusTimerRef.current = window.setTimeout(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }, 120);
  }

  function selectAttachment(file: File) {
    const mimeType = resolveAllowedMimeType(file);

    if (!mimeType) {
      clearPendingAttachment();
      setAttachError("Please upload a PDF, PNG, JPG, or WEBP file.");
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      clearPendingAttachment();
      setAttachError("Files must be 8 MB or smaller.");
      return;
    }

    if (pendingPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingPreviewUrlRef.current);
      pendingPreviewUrlRef.current = null;
    }

    const previewUrl = mimeType.startsWith("image/")
      ? URL.createObjectURL(file)
      : null;
    pendingPreviewUrlRef.current = previewUrl;
    pendingFileRef.current = file;

    setIsDragging(false);
    dragDepthRef.current = 0;
    setAttachError(null);
    setPendingAttachment({
      file,
      name: file.name || "attachment",
      mimeType,
      size: file.size,
      previewUrl,
    });
    setPendingFiles((current) => {
      if (current.length >= 10) return current;
      return [
        ...current,
        {
          id:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `f-${Date.now()}`,
          file,
          name: file.name || "attachment",
          mimeType,
          size: file.size,
          previewUrl,
          status: "ready",
        },
      ];
    });

    focusQuestionInput();
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current -= 1;
    if (dragDepthRef.current <= 0) {
      dragDepthRef.current = 0;
      setIsDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);

    const dropped = Array.from(event.dataTransfer.files ?? []);
    for (const file of dropped) selectAttachment(file);
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const items = event.clipboardData?.items;
    if (!items) return;
    const pasted: File[] = [];
    for (const item of items) {
      if (item.kind !== "file") continue;
      const file = item.getAsFile();
      if (file) pasted.push(file);
    }
    if (pasted.length === 0) return;
    event.preventDefault();
    setPendingFiles((current) => {
      const next = [...current];
      for (const file of pasted) {
        if (next.length >= 10) break;
        const mime = resolveUploadMimeType(file);
        if (!mime || mime === "application/unsupported-office") continue;
        next.push({
          id:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `f-${Date.now()}`,
          file,
          name: file.name || "attachment",
          mimeType: mime,
          size: file.size,
          previewUrl: mime.startsWith("image/") ? URL.createObjectURL(file) : null,
          status: "ready",
        });
      }
      return next;
    });
  }

  function updateTurn(
    cardId: string,
    turnId: string,
    patch: Partial<LearningTurn>
  ) {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) return card;
        return {
          ...card,
          turns: card.turns.map((turn) =>
            turn.id === turnId ? { ...turn, ...patch } : turn
          ),
        };
      })
    );
  }

  function buildMessagesForTurn(
    card: LearningCard,
    targetTurnId: string
  ): ChatMessage[] {
    const messages: ChatMessage[] = [];

    for (const turn of card.turns) {
      messages.push({ role: "user", content: turn.question });

      if (turn.id === targetTurnId) {
        break;
      }

      if (turn.answer) {
        messages.push({ role: "assistant", content: turn.answer });
      }
    }

    return messages;
  }

  function handleOrgFilterChange(filter: OrganizationFilter) {
    setOrgFilter(filter);
    if (filter.kind === "subject") {
      setSelectedSubject(filter.subject as Subject);
    }
  }

  useEffect(() => {
    function onCategoryDeleted(event: Event) {
      const detail = (event as CustomEvent<{ id?: string }>).detail;
      const id = detail?.id;
      if (!id) return;
      setCards((prev) =>
        prev.map((card) =>
          card.customCategoryId === id
            ? { ...card, customCategoryId: null }
            : card,
        ),
      );
      setOrgFilter((current) =>
        current.kind === "custom" && current.categoryId === id
          ? { kind: "all" }
          : current,
      );
    }
    window.addEventListener("lighthouse-category-deleted", onCategoryDeleted);
    return () =>
      window.removeEventListener("lighthouse-category-deleted", onCategoryDeleted);
  }, []);

  async function fetchTurnAnswer(card: LearningCard, turnId: string) {
    updateTurn(card.id, turnId, {
      status: "loading",
      error: null,
      followUps: [],
    });

    try {
      const messages = buildMessagesForTurn(card, turnId);
      let response: Response;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const sendAttachments =
        (card.attachments?.length || card.attachment) &&
        (!card.attachmentTurnId || card.attachmentTurnId === turnId);

      if (sendAttachments) {
        const formData = new FormData();
        formData.append("messages", JSON.stringify(messages));
        formData.append("grade", card.grade);
        formData.append("explanationStyle", card.explanationStyle);
        formData.append("subject", card.subject);
        formData.append("responseLength", responseLength);
        formData.append("tutoringStyle", tutoringStyle);
        formData.append("stream", "1");
        const files =
          card.attachments?.length > 0
            ? card.attachments
            : card.attachment
              ? [card.attachment]
              : [];
        for (const item of files) {
          formData.append("attachment", item.file, item.name);
        }

        response = await fetch("/api/chat", {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });
      } else {
        response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages,
            grade: card.grade,
            explanationStyle: card.explanationStyle,
            subject: card.subject,
            responseLength,
            tutoringStyle,
            stream: true,
          }),
          signal: controller.signal,
        });
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          data.error ?? "Something went wrong. Please try again."
        );
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("The tutor response could not be read.");
      }
      const decoder = new TextDecoder();
      let buffer = "";
      let reply = "";
      let followUps: string[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.replace(/^data:\s*/, "").trim();
          if (!line) continue;
          const event = JSON.parse(line) as {
            type?: string;
            reply?: string;
            followUps?: string[];
            error?: string;
            metrics?: Record<string, unknown>;
          };
          if (event.type === "error") {
            throw new Error(event.error ?? "Something went wrong.");
          }
          if (typeof event.reply === "string") {
            reply = event.reply;
            updateTurn(card.id, turnId, {
              answer: reply,
              status: event.type === "done" ? "ready" : "loading",
            });
          }
          if (event.type === "done" && event.metrics) {
            try {
              sessionStorage.setItem("lh-last-chat-metrics", JSON.stringify(event.metrics));
            } catch {
              // Metrics are optional.
            }
          }
          if (event.type === "done" && Array.isArray(event.followUps)) {
            followUps = event.followUps.filter(
              (item): item is string => typeof item === "string" && item.trim().length > 0,
            );
          }
        }
      }

      updateTurn(card.id, turnId, {
        answer: reply,
        followUps: followUps.slice(0, 3),
        status: reply ? "ready" : "error",
        error: reply ? null : "The tutor returned an empty response.",
      });
      if (reply) void awardPetXp("tutor", 6);

      requestAnimationFrame(() => {
        if (tutoringStyle === "conversation") {
          const pane = chatHistoryRef.current;
          if (pane && stickToBottomRef.current) {
            pane.scrollTop = pane.scrollHeight;
          }
          return;
        }
        scrollLatestTurnIntoView();
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        updateTurn(card.id, turnId, {
          status: "ready",
          error: null,
        });
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.";
      updateTurn(card.id, turnId, {
        status: "error",
        error: message,
      });
    }
  }

  async function handleSubmit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();

    const trimmed = input.trim();
    if (isSubmitting) return;
    if (!trimmed && pendingFiles.length === 0 && !pendingAttachment) return;

    const questionText = trimmed || DEFAULT_FILE_PROMPT;
    const turnId = createCardId();
    const existingConversation =
      tutoringStyle === "conversation"
        ? cards.find((card) => card.id === conversationId) ?? null
        : null;
    const cardId = existingConversation?.id ?? createCardId();
    const attachmentsForCard: CardAttachment[] = pendingFiles.map((item) => ({
      file: item.file,
      name: item.name,
      mimeType: item.mimeType,
      size: item.size,
      previewUrl: item.previewUrl,
    }));
    const attachmentForCard = attachmentsForCard[0] ?? null;

    const firstTurn: LearningTurn = {
      id: turnId,
      question: questionText,
      answer: null,
      followUps: [],
      status: "loading",
      error: null,
    };

    const newCard: LearningCard = existingConversation
      ? {
          ...existingConversation,
          turns: [...existingConversation.turns, firstTurn],
          attachment: attachmentForCard ?? existingConversation.attachment,
          attachments:
            attachmentsForCard.length > 0
              ? attachmentsForCard
              : existingConversation.attachments,
          attachmentTurnId:
            attachmentsForCard.length > 0
              ? turnId
              : existingConversation.attachmentTurnId,
        }
      : {
          id: cardId,
          subject: selectedSubject,
          customCategoryId:
            orgFilter.kind === "custom" ? orgFilter.categoryId : null,
          grade,
          explanationStyle,
          turns: [firstTurn],
          attachment: attachmentForCard,
          attachments: attachmentsForCard,
          attachmentTurnId: attachmentsForCard.length > 0 ? turnId : undefined,
        };

    // Transfer preview URL ownership to the card; do not revoke here.
    pendingPreviewUrlRef.current = null;
    pendingFileRef.current = null;
    setPendingAttachment(null);
    setPendingFiles([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    setCards((prev) =>
      existingConversation
        ? prev.map((card) => (card.id === cardId ? newCard : card))
        : [...prev, newCard],
    );
    setOpenQuestionId(cardId);
    setConversationId(cardId);
    stickToBottomRef.current = true;
    setInput("");
    setAttachError(null);
    setIsSubmitting(true);

    await fetchTurnAnswer(newCard, turnId);
    setIsSubmitting(false);
  }

  async function handleRetry(card: LearningCard, turn: LearningTurn) {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setOpenQuestionId(card.id);
    await fetchTurnAnswer(card, turn.id);
    setIsSubmitting(false);
  }

  async function handleFollowUp(card: LearningCard, question: string) {
    if (isSubmitting) return;

    const turnId = createCardId();
    const nextTurn: LearningTurn = {
      id: turnId,
      question,
      answer: null,
      followUps: [],
      status: "loading",
      error: null,
    };

    const updatedCard: LearningCard = {
      ...card,
      turns: [...card.turns, nextTurn],
    };

    setCards((prev) =>
      prev.map((item) => (item.id === card.id ? updatedCard : item))
    );
    setOpenQuestionId(card.id);
    setIsSubmitting(true);

    requestAnimationFrame(() => {
      scrollLatestTurnIntoView();
    });

    await fetchTurnAnswer(updatedCard, turnId);
    setIsSubmitting(false);
  }

  function toggleCard(cardId: string) {
    setOpenQuestionId((current) => (current === cardId ? null : cardId));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit();
    }
  }

  function fillExample(text: string) {
    setInput(text);
    textareaRef.current?.focus();
  }

  const studyLearningCards: LearningCardOption[] = cards.flatMap((card) => {
    const readyTurns = card.turns.filter(
      (turn) => turn.status === "ready" && turn.answer
    );
    if (readyTurns.length === 0) return [];

    const sourceText = readyTurns
      .map(
        (turn) =>
          `Student question:\n${turn.question}\n\nTutor answer:\n${turn.answer}`
      )
      .join("\n\n---\n\n");

    const latestAnswer = readyTurns[readyTurns.length - 1]?.answer ?? "";
    const answerPreview =
      latestAnswer.replace(/\s+/g, " ").trim().slice(0, 140) +
      (latestAnswer.trim().length > 140 ? "…" : "");

    return [
      {
        id: card.id,
        title: card.turns[0]?.question ?? "Learning card",
        subject: card.subject,
        grade: card.grade,
        explanationStyle: card.explanationStyle,
        sourceText,
        answerPreview,
      },
    ];
  });

  function createStudySetFromCard(card: LearningCard) {
    const option = studyLearningCards.find((item) => item.id === card.id);
    if (!option) return;

    setStudyDraft({
      sourceType: "learning-card",
      sourceText: option.sourceText,
      sourceLabel: `Learning card: ${option.title}`,
      subject: card.subject,
      grade: card.grade,
      explanationStyle: card.explanationStyle,
      selectedCardId: card.id,
    });
    setActiveArea("study");
  }

  return (
    <>
      <OnboardingRedirect />
      <AppHeader activeArea={activeArea} onNavigate={setActiveArea}>
      {activeArea === "study" ? (
        <StudyTools
          defaultSubject={selectedSubject}
          defaultGrade={grade}
          defaultExplanationStyle={explanationStyle}
          orgFilter={orgFilter}
          onOrgFilterChange={handleOrgFilterChange}
          learningCards={studyLearningCards}
          draft={studyDraft}
          onDraftConsumed={() => setStudyDraft(null)}
          openRequest={studyOpenRequest}
          onOpenRequestConsumed={() => setStudyOpenRequest(null)}
        />
      ) : activeArea === "coach" ? (
        <PersonalCoach />
      ) : activeArea === "games" ? (
        <StudyGames orgFilter={orgFilter} onOrgFilterChange={handleOrgFilterChange} />
      ) : activeArea === "pets" ? (
        <LighthousePets />
      ) : (
        tutoringStyle === "conversation" ? (
        <div className={styles.orgLayout}>
          <OrganizationRail
            filter={orgFilter}
            onFilterChange={handleOrgFilterChange}
            onSubjectSelect={setSelectedSubject}
            disabled={isSubmitting}
            compact
          />
        <div className={styles.chatPage}>
          <div className={styles.chatToolbar}>
            <div>
              <h1 className={styles.chatTitle}>Conversation</h1>
              <p className={styles.chatLead}>Ask, then continue the discussion here.</p>
            </div>
            <button
              type="button"
              className={styles.prefsButton}
              onClick={() => setConversationId(null)}
            >
              New conversation
            </button>
          </div>
          <div className={styles.settingsRow} role="group" aria-label="Learning settings">
            <label className={styles.settingField} htmlFor="grade-select-chat">
              <span className={styles.settingLabel}>Grade</span>
              <select
                id="grade-select-chat"
                className={styles.settingSelect}
                value={grade}
                onChange={(e) => setGrade(e.target.value as Grade)}
              >
                {GRADES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.settingField} htmlFor="explanation-select-chat">
              <span className={styles.settingLabel}>Explanation</span>
              <select
                id="explanation-select-chat"
                className={styles.settingSelect}
                value={explanationStyle}
                onChange={(e) => setExplanationStyle(e.target.value as ExplanationStyle)}
              >
                {EXPLANATION_STYLES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div
            className={styles.chatHistory}
            ref={chatHistoryRef}
            onScroll={(event) => {
              const pane = event.currentTarget;
              stickToBottomRef.current =
                pane.scrollHeight - pane.scrollTop - pane.clientHeight < 80;
            }}
          >
            {!conversationCard ? (
              <p className={styles.chatEmpty}>Start with a question. Replies will appear here.</p>
            ) : (
              conversationCard.turns.map((turn) => (
                <div key={turn.id} className={styles.chatTurn}>
                  <div className={styles.studentMessage}>
                    <p>{turn.question}</p>
                  </div>
                  <div className={styles.tutorMessage}>
                    {turn.status === "loading" && !turn.answer ? (
                      <p>Thinking…</p>
                    ) : null}
                    {turn.answer ? <Markdown content={turn.answer} /> : null}
                    {turn.status === "error" && turn.error ? (
                      <p role="alert">{turn.error}</p>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
          <form className={styles.chatComposer} onSubmit={handleSubmit}>
            <input
              ref={fileInputRef}
              id="file-upload"
              type="file"
              multiple
              className={styles.fileInputHidden}
              accept={ACCEPT_UPLOAD_TYPES}
              tabIndex={-1}
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                if (event.target.files) addTutorFiles(event.target.files);
                event.target.value = "";
              }}
            />
            {pendingFiles.length > 0 ? (
              <ul className={styles.fileList} aria-label="Attached files">
                {pendingFiles.map((item) => (
                  <li key={item.id} className={styles.fileItem}>
                    <span className={styles.fileName}>{item.name}</span>
                    <span className={styles.fileMeta}>{formatUploadSize(item.size)}</span>
                    <button
                      type="button"
                      className={styles.fileRemove}
                      onClick={() => removeTutorFile(item.id)}
                      aria-label={`Remove ${item.name}`}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <label htmlFor="question" className={styles.visuallyHidden}>
              Ask a school question
            </label>
            <textarea
              id="question"
              ref={textareaRef}
              className={styles.input}
              rows={2}
              placeholder="Write a message…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
            />
            <div className={styles.composerActions}>
              <div className={styles.composerTools}>
                <button
                  type="button"
                  className={styles.attachButton}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={pendingFiles.length >= MAX_UPLOAD_FILES}
                  aria-label="Attach files"
                >
                  <PaperclipIcon className={styles.attachIcon} />
                  Attach
                </button>
                <div className={styles.prefsWrap} ref={prefsRef}>
                  <button
                    type="button"
                    className={styles.prefsButton}
                    aria-expanded={prefsOpen}
                    aria-haspopup="dialog"
                    onClick={() => setPrefsOpen((open) => !open)}
                  >
                    {responseLength === "quick"
                      ? "Quick"
                      : responseLength === "detailed"
                        ? "Detailed"
                        : "Balanced"}
                    {" · "}
                    Conversation
                  </button>
                  {prefsOpen ? (
                    <div className={styles.prefsMenu} role="dialog" aria-label="Tutor preferences">
                      <p className={styles.prefsLabel}>Response length</p>
                      <div className={styles.prefsChoices} role="group">
                        {(["quick", "balanced", "detailed"] as const).map((value) => (
                          <button
                            key={value}
                            type="button"
                            className={`${styles.prefsChoice} ${
                              responseLength === value ? styles.prefsChoiceOn : ""
                            }`}
                            aria-pressed={responseLength === value}
                            onClick={() => {
                              setResponseLength(value);
                              void savePreferences({ responseLength: value });
                            }}
                          >
                            {value === "quick" ? "Quick" : value === "detailed" ? "Detailed" : "Balanced"}
                          </button>
                        ))}
                      </div>
                      <p className={styles.prefsLabel}>Tutoring style</p>
                      <div className={styles.prefsChoices} role="group">
                        <button
                          type="button"
                          className={`${styles.prefsChoice} ${styles.prefsChoiceOn}`}
                          aria-pressed="true"
                          onClick={() => {
                            setTutoringStyle("conversation");
                            void savePreferences({ tutoringStyle: "conversation" });
                          }}
                        >
                          Conversation
                        </button>
                        <button
                          type="button"
                          className={styles.prefsChoice}
                          aria-pressed="false"
                          onClick={() => {
                            setTutoringStyle("explanation");
                            void savePreferences({ tutoringStyle: "explanation" });
                          }}
                        >
                          Explanation
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
                {isSubmitting ? (
                  <button
                    type="button"
                    className={styles.attachButton}
                    onClick={() => abortRef.current?.abort()}
                  >
                    Stop
                  </button>
                ) : null}
              </div>
              <button
                type="submit"
                className={styles.sendButton}
                disabled={isSubmitting || (!input.trim() && pendingFiles.length === 0)}
                aria-label="Send question"
              >
                Send
              </button>
            </div>
            {attachError ? (
              <p className={styles.attachError} role="alert">
                {attachError}
              </p>
            ) : null}
          </form>
        </div>
        </div>
        ) : (
        <div className={styles.orgLayout}>
          <OrganizationRail
            filter={orgFilter}
            onFilterChange={handleOrgFilterChange}
            onSubjectSelect={setSelectedSubject}
            disabled={isSubmitting}
          />
        <div className={styles.tutorPage}>
          <PersonalizedDashboard
            onContinueTutor={() => {
              const composer = document.getElementById("question");
              if (composer instanceof HTMLElement) {
                composer.focus();
                composer.scrollIntoView({ behavior: "smooth", block: "center" });
              }
            }}
            onContinueStudyTools={() => setActiveArea("study")}
            onContinueStudySet={(setId) => {
              setStudyOpenRequest({ setId, target: "overview" });
              setActiveArea("study");
            }}
            onOpenCoach={() => setActiveArea("coach")}
            onOpenGames={() => setActiveArea("games")}
            onOpenPets={() => setActiveArea("pets")}
          />

          <section
            className={`${styles.hero} ${hasCards ? styles.heroCompact : ""}`}
            aria-labelledby="hero-heading"
          >
            <h1 id="hero-heading" className={styles.headline}>
              Understand what you&apos;re learning.
            </h1>
            {!hasCards && (
              <p className={styles.subhead}>
                Ask a question or upload your material for a clear explanation
                matched to your grade.
              </p>
            )}
          </section>

          <div
            className={styles.settingsRow}
            role="group"
            aria-label="Learning settings"
          >
            <label className={styles.settingField} htmlFor="grade-select">
              <span className={styles.settingLabel}>Grade</span>
              <select
                id="grade-select"
                className={styles.settingSelect}
                value={grade}
                onChange={(e) => setGrade(e.target.value as Grade)}
                disabled={isSubmitting}
              >
                {GRADES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.settingField} htmlFor="explanation-select">
              <span className={styles.settingLabel}>Explanation</span>
              <select
                id="explanation-select"
                className={styles.settingSelect}
                value={explanationStyle}
                onChange={(e) =>
                  setExplanationStyle(e.target.value as ExplanationStyle)
                }
                disabled={isSubmitting}
              >
                {EXPLANATION_STYLES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <form className={styles.composer} onSubmit={handleSubmit}>
            <p className={styles.askingIn} data-subject={selectedSubject}>
              <SubjectIcon subject={selectedSubject} />
              <span>
                Asking in <strong>{SUBJECT_LABELS[selectedSubject]}</strong>
              </span>
            </p>

            <input
              ref={fileInputRef}
              id="file-upload"
              type="file"
              multiple
              className={styles.fileInputHidden}
              accept={ACCEPT_UPLOAD_TYPES}
              tabIndex={-1}
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                if (event.target.files) addTutorFiles(event.target.files);
                event.target.value = "";
              }}
            />

            <label htmlFor="question" className={styles.visuallyHidden}>
              Ask a school question
            </label>
            <div
              className={`${styles.composerBox} ${
                isDragging ? styles.composerBoxDragging : ""
              }`}
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              {isDragging && (
                <p className={styles.dropHint} aria-live="polite">
                  Drop files here
                </p>
              )}
              <textarea
                id="question"
                ref={textareaRef}
                className={styles.input}
                rows={2}
                placeholder={
                  pendingFiles.length > 0
                    ? "Ask a question about these files…"
                    : "Ask anything about school…"
                }
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                aria-describedby="disclaimer"
              />
              {pendingFiles.length > 0 ? (
                <ul className={styles.fileList} aria-label="Attached files">
                  {pendingFiles.map((item) => (
                    <li key={item.id} className={styles.fileItem}>
                      {item.previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.previewUrl}
                          alt=""
                          className={styles.fileThumb}
                        />
                      ) : null}
                      <span className={styles.fileName}>{item.name}</span>
                      <span className={styles.fileMeta}>
                        {formatUploadSize(item.size)}
                        {isSubmitting ? " · Processing…" : ""}
                      </span>
                      <button
                        type="button"
                        className={styles.fileRemove}
                        onClick={() => removeTutorFile(item.id)}
                        aria-label={`Remove ${item.name}`}
                        disabled={isSubmitting}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {pendingFiles.length > 0 ? (
                <p className={styles.fileCapacity}>
                  {pendingFiles.length} of {MAX_UPLOAD_FILES} files ·{" "}
                  {MAX_UPLOAD_FILES - pendingFiles.length} remaining
                </p>
              ) : null}
              <div className={styles.composerActions}>
                <div className={styles.composerTools}>
                  <button
                    type="button"
                    className={styles.attachButton}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={
                      isSubmitting || pendingFiles.length >= MAX_UPLOAD_FILES
                    }
                    aria-label="Attach files"
                    title="Attach PDF, images, or text files"
                  >
                    <PaperclipIcon className={styles.attachIcon} />
                    Attach
                  </button>
                  <div className={styles.prefsWrap} ref={prefsRef}>
                    <button
                      type="button"
                      className={styles.prefsButton}
                      aria-expanded={prefsOpen}
                      aria-haspopup="dialog"
                      onClick={() => setPrefsOpen((open) => !open)}
                      title="Response length and tutoring style"
                    >
                      {responseLength === "quick"
                        ? "Quick"
                        : responseLength === "detailed"
                          ? "Detailed"
                          : "Balanced"}
                      {" · "}
                      {String(tutoringStyle) === "conversation"
                        ? "Conversation"
                        : "Explanation"}
                    </button>
                    {prefsOpen ? (
                      <div
                        className={styles.prefsMenu}
                        role="dialog"
                        aria-label="Tutor preferences"
                      >
                        <p className={styles.prefsLabel}>Response length</p>
                        <div className={styles.prefsChoices} role="group">
                          {(
                            [
                              ["quick", "Quick", "A short, direct answer"],
                              [
                                "balanced",
                                "Balanced",
                                "Clear, with enough detail",
                              ],
                              [
                                "detailed",
                                "Detailed",
                                "A fuller step-by-step explanation",
                              ],
                            ] as const
                          ).map(([value, label, hint]) => (
                            <button
                              key={value}
                              type="button"
                              className={`${styles.prefsChoice} ${
                                responseLength === value
                                  ? styles.prefsChoiceOn
                                  : ""
                              }`}
                              aria-pressed={responseLength === value}
                              title={hint}
                              onClick={() => {
                                setResponseLength(value);
                                void savePreferences({ responseLength: value });
                              }}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <p className={styles.prefsHint}>
                          {responseLength === "quick"
                            ? "A short, direct answer."
                            : responseLength === "detailed"
                              ? "A fuller step-by-step explanation."
                              : "Clear, with enough detail."}
                        </p>
                        <p className={styles.prefsLabel}>Tutoring style</p>
                        <div className={styles.prefsChoices} role="group">
                          {(
                            [
                              [
                                "conversation",
                                "Conversation",
                                "Teach through a short back-and-forth",
                              ],
                              [
                                "explanation",
                                "Explanation",
                                "Answer directly and clearly",
                              ],
                            ] as const
                          ).map(([value, label, hint]) => (
                            <button
                              key={value}
                              type="button"
                              className={`${styles.prefsChoice} ${
                                tutoringStyle === value
                                  ? styles.prefsChoiceOn
                                  : ""
                              }`}
                              aria-pressed={tutoringStyle === value}
                              title={hint}
                              onClick={() => {
                                setTutoringStyle(value);
                                void savePreferences({ tutoringStyle: value });
                              }}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <p className={styles.prefsHint}>
                          {String(tutoringStyle) === "conversation"
                            ? "Teach through a short back-and-forth."
                            : "Answer directly and clearly."}
                        </p>
                      </div>
                    ) : null}
                  </div>
                  {isSubmitting ? (
                    <button
                      type="button"
                      className={styles.attachButton}
                      onClick={() => abortRef.current?.abort()}
                    >
                      Stop
                    </button>
                  ) : null}
                </div>
                <button
                  type="submit"
                  className={styles.sendButton}
                  disabled={
                    isSubmitting || (!input.trim() && pendingFiles.length === 0)
                  }
                  aria-label="Send question"
                >
                  Send
                </button>
              </div>
            </div>

            {attachError && (
              <p className={styles.attachError} role="alert">
                {attachError}
              </p>
            )}

            <p id="disclaimer" className={styles.disclaimer}>
              Project Lighthouse can make mistakes. Check important information.
            </p>
          </form>

          {showExamples && (
            <div className={styles.examples}>
              <h2 className={styles.sectionHeading}>Try a question</h2>
              <p className={styles.examplesSummary}>
                {SUBJECT_LABELS[selectedSubject]} · {GRADE_LABELS[grade]} ·{" "}
                {STYLE_LABELS[explanationStyle]}
              </p>
              <div className={styles.exampleGrid} role="list">
                {exampleQuestions.map((example) => (
                  <button
                    key={example.text}
                    type="button"
                    className={styles.exampleButton}
                    role="listitem"
                    onClick={() => fillExample(example.text)}
                    disabled={isSubmitting}
                  >
                    {example.text}
                  </button>
                ))}
              </div>
            </div>
          )}

          {hasCards && (
            <section
              className={styles.history}
              aria-label="Previous questions"
            >
              <h2 className={styles.sectionHeading}>Previous questions</h2>
              {visibleCards.length === 0 ? (
                <p className={styles.filterEmpty} role="status">
                  {emptyFilterMessage}
                </p>
              ) : (
                <div className={styles.cardList}>
                  {[...visibleCards].reverse().map((card) => {
                    const isOpen = openQuestionId === card.id;
                    const panelId = `card-panel-${card.id}`;
                    const headerId = `card-header-${card.id}`;
                    const titleQuestion =
                      card.turns[0]?.question ?? "Learning question";
                    const latestTurn = card.turns[card.turns.length - 1];

                    return (
                      <article
                        key={card.id}
                        ref={(el) => {
                          cardRefs.current[card.id] = el;
                        }}
                        className={styles.session}
                      >
                        <h3 className={styles.sessionHeading}>
                          <button
                            type="button"
                            id={headerId}
                            className={styles.sessionToggle}
                            aria-expanded={isOpen}
                            aria-controls={panelId}
                            onClick={() => toggleCard(card.id)}
                          >
                            <SubjectIcon subject={card.subject} />
                            <span className={styles.sessionQuestion}>
                              {titleQuestion}
                            </span>
                            <span className={styles.sessionMeta}>
                              {GRADE_LABELS[card.grade] ??
                                `Grade ${card.grade}`}{" "}
                              · {STYLE_LABELS[card.explanationStyle]}
                            </span>
                            <span
                              className={`${styles.chevron} ${
                                isOpen ? styles.chevronOpen : ""
                              }`}
                              aria-hidden="true"
                            >
                              ▾
                            </span>
                          </button>
                        </h3>

                      {isOpen && (
                        <div
                          id={panelId}
                          role="region"
                          aria-labelledby={headerId}
                          className={styles.sessionPanel}
                        >
                          {card.turns.some(
                            (turn) => turn.status === "ready" && turn.answer
                          ) && (
                            <button
                              type="button"
                              className={styles.textLink}
                              onClick={() => createStudySetFromCard(card)}
                            >
                              Create study set
                            </button>
                          )}

                          <div className={styles.turnList}>
                            {card.turns.map((turn, turnIndex) => {
                              const isLatestTurn = turn.id === latestTurn?.id;
                              const showFollowUps =
                                isLatestTurn &&
                                turn.status === "ready" &&
                                turn.followUps.length > 0;

                              return (
                                <div
                                  key={turn.id}
                                  className={styles.turn}
                                  ref={
                                    isLatestTurn ? latestTurnRef : undefined
                                  }
                                >
                                  {turnIndex > 0 && (
                                    <div
                                      className={styles.turnDivider}
                                      aria-hidden="true"
                                    />
                                  )}

                                  {turnIndex === 0 &&
                                    (card.attachments?.length
                                      ? card.attachments
                                      : card.attachment
                                        ? [card.attachment]
                                        : []
                                    ).map((item) => (
                                      <div
                                        key={item.name + item.size}
                                        className={styles.cardAttachment}
                                      >
                                        {item.previewUrl ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img
                                            src={item.previewUrl}
                                            alt=""
                                            className={styles.attachmentThumb}
                                          />
                                        ) : (
                                          <span
                                            className={styles.attachmentDocIcon}
                                            aria-hidden="true"
                                          >
                                            <DocumentIcon />
                                          </span>
                                        )}
                                        <div className={styles.attachmentMeta}>
                                          <span className={styles.attachmentName}>
                                            {item.name}
                                          </span>
                                        </div>
                                      </div>
                                    ))}

                                  {turnIndex > 0 && (
                                    <p className={styles.turnQuestion}>
                                      {turn.question}
                                    </p>
                                  )}

                                  {turn.status === "loading" && (
                                    <div
                                      className={styles.loading}
                                      role="status"
                                    >
                                      <span>
                                        {turn.answer
                                          ? turn.answer
                                          : card.attachments?.length || card.attachment
                                            ? "Reading your files…"
                                            : "Thinking…"}
                                      </span>
                                    </div>
                                  )}

                                  {turn.status === "error" && turn.error && (
                                    <div
                                      className={styles.error}
                                      role="alert"
                                    >
                                      <p>{turn.error}</p>
                                      <button
                                        type="button"
                                        className={styles.retryButton}
                                        onClick={() =>
                                          void handleRetry(card, turn)
                                        }
                                        disabled={isSubmitting}
                                      >
                                        Retry
                                      </button>
                                    </div>
                                  )}

                                  {turn.status === "ready" && turn.answer && (
                                    <div className={styles.markdown}>
                                      <Markdown content={turn.answer} />
                                    </div>
                                  )}

                                  {showFollowUps && (
                                    <div className={styles.followUps}>
                                      <p className={styles.followUpsHeading}>
                                        Continue learning
                                      </p>
                                      <div className={styles.followUpList}>
                                        {turn.followUps
                                          .slice(0, 3)
                                          .map((followUp) => (
                                            <button
                                              key={followUp}
                                              type="button"
                                              className={styles.followUpButton}
                                              onClick={() =>
                                                void handleFollowUp(
                                                  card,
                                                  followUp
                                                )
                                              }
                                              disabled={isSubmitting}
                                            >
                                              {followUp}
                                            </button>
                                          ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
        </div>
        )
      )}
    </AppHeader>
    </>
  );
}
