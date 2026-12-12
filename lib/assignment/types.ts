/**
 * Classroom assignment foundation types (Stage 1).
 * Maps to supabase/migrations/003_assignments.sql.
 *
 * Existing Study Sets / Quizzes / Flashcards remain in localStorage engines.
 * classroom_content.payload stores assignable snapshots shaped like those engines.
 */

export type AssignmentType =
  | "quiz"
  | "flashcards"
  | "study_set"
  | "ai_tutor"
  | "short_answer"
  | "game"
  | "practice";

export type AssignmentStatus = "draft" | "published" | "archived";

export type AssignmentProgressStatus =
  | "not_started"
  | "in_progress"
  | "submitted"
  | "completed"
  | "late"
  | "needs_revision";

export type FeedbackStatus =
  | "none"
  | "available"
  | "needs_revision"
  | "completed";

export type TutorVisibility =
  | "private"
  | "classroom_assignment"
  | "shared_with_teacher";

export type ClassroomContentType = AssignmentType;

/** Which Study Set tools are required for a study_set assignment. */
export type RequiredActivities = {
  flashcards?: boolean;
  vocabulary?: boolean;
  keyDefinitions?: boolean;
  quiz?: boolean;
};

export type ClassroomContentRow = {
  id: string;
  owner_profile_id: string;
  content_type: ClassroomContentType;
  title: string;
  description: string | null;
  subject: string | null;
  source_local_id: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type AssignmentRow = {
  id: string;
  classroom_id: string;
  teacher_profile_id: string;
  classroom_content_id: string | null;
  title: string;
  description: string | null;
  instructions: string | null;
  assignment_type: AssignmentType;
  subject: string | null;
  starter_prompt: string | null;
  due_at: string | null;
  published_at: string | null;
  status: AssignmentStatus;
  allow_retry: boolean;
  max_attempts: number | null;
  required_activities: RequiredActivities;
  created_at: string;
  updated_at: string;
};

export type AssignmentProgressRow = {
  id: string;
  assignment_id: string;
  student_profile_id: string;
  status: AssignmentProgressStatus;
  started_at: string | null;
  submitted_at: string | null;
  completed_at: string | null;
  score: number | null;
  max_score: number | null;
  attempt_count: number;
  progress_payload: Record<string, unknown>;
  teacher_feedback: string | null;
  feedback_status: FeedbackStatus;
  created_at: string;
  updated_at: string;
};

export type AssignmentAttemptRow = {
  id: string;
  assignment_id: string;
  student_profile_id: string;
  attempt_number: number;
  score: number | null;
  max_score: number | null;
  percentage: number | null;
  answers: unknown[];
  local_attempt_id: string | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
};

export type AssignmentWrittenSubmissionRow = {
  id: string;
  assignment_id: string;
  student_profile_id: string;
  submission_text: string;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TutorSessionRow = {
  id: string;
  student_profile_id: string;
  visibility: TutorVisibility;
  assignment_id: string | null;
  classroom_id: string | null;
  subject: string | null;
  title: string | null;
  messages: unknown[];
  learning_summary: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export type TutorSessionShareRow = {
  id: string;
  tutor_session_id: string;
  classroom_id: string;
  teacher_profile_id: string;
  student_profile_id: string;
  shared_at: string;
};

/** App-facing shapes (camelCase) for later stages. */

export type ClassroomContent = {
  id: string;
  ownerProfileId: string;
  contentType: ClassroomContentType;
  title: string;
  description: string | null;
  subject: string | null;
  sourceLocalId: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type Assignment = {
  id: string;
  classroomId: string;
  teacherProfileId: string;
  classroomContentId: string | null;
  title: string;
  description: string | null;
  instructions: string | null;
  assignmentType: AssignmentType;
  subject: string | null;
  starterPrompt: string | null;
  dueAt: string | null;
  publishedAt: string | null;
  status: AssignmentStatus;
  allowRetry: boolean;
  maxAttempts: number | null;
  requiredActivities: RequiredActivities;
  createdAt: string;
  updatedAt: string;
};

export type AssignmentProgress = {
  id: string;
  assignmentId: string;
  studentProfileId: string;
  status: AssignmentProgressStatus;
  startedAt: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  score: number | null;
  maxScore: number | null;
  attemptCount: number;
  progressPayload: Record<string, unknown>;
  teacherFeedback: string | null;
  feedbackStatus: FeedbackStatus;
  createdAt: string;
  updatedAt: string;
};

export type TutorSession = {
  id: string;
  studentProfileId: string;
  visibility: TutorVisibility;
  assignmentId: string | null;
  classroomId: string | null;
  subject: string | null;
  title: string | null;
  messages: unknown[];
  learningSummary: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};
