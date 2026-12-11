import type {
  Assignment,
  AssignmentAttemptRow,
  AssignmentProgress,
  AssignmentProgressRow,
  AssignmentRow,
  ClassroomContent,
  ClassroomContentRow,
  TutorSession,
  TutorSessionRow,
} from "./types";

export function mapClassroomContentRow(
  row: ClassroomContentRow,
): ClassroomContent {
  return {
    id: row.id,
    ownerProfileId: row.owner_profile_id,
    contentType: row.content_type,
    title: row.title,
    description: row.description,
    subject: row.subject ?? null,
    sourceLocalId: row.source_local_id,
    payload: row.payload ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapAssignmentRow(row: AssignmentRow): Assignment {
  return {
    id: row.id,
    classroomId: row.classroom_id,
    teacherProfileId: row.teacher_profile_id,
    classroomContentId: row.classroom_content_id,
    title: row.title,
    description: row.description,
    instructions: row.instructions,
    assignmentType: row.assignment_type,
    subject: row.subject ?? null,
    starterPrompt: row.starter_prompt ?? null,
    dueAt: row.due_at,
    publishedAt: row.published_at,
    status: row.status,
    allowRetry: row.allow_retry,
    maxAttempts: row.max_attempts,
    requiredActivities: row.required_activities ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapAssignmentProgressRow(
  row: AssignmentProgressRow,
): AssignmentProgress {
  return {
    id: row.id,
    assignmentId: row.assignment_id,
    studentProfileId: row.student_profile_id,
    status: row.status,
    startedAt: row.started_at,
    submittedAt: row.submitted_at,
    completedAt: row.completed_at,
    score: row.score,
    maxScore: row.max_score,
    attemptCount: row.attempt_count,
    progressPayload: row.progress_payload ?? {},
    teacherFeedback: row.teacher_feedback,
    feedbackStatus: row.feedback_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapTutorSessionRow(row: TutorSessionRow): TutorSession {
  return {
    id: row.id,
    studentProfileId: row.student_profile_id,
    visibility: row.visibility,
    assignmentId: row.assignment_id,
    classroomId: row.classroom_id,
    subject: row.subject ?? null,
    title: row.title,
    messages: row.messages ?? [],
    learningSummary: row.learning_summary,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type { AssignmentAttemptRow };
