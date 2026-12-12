import "server-only";

import {
  AuthError,
  ClassroomAuthError,
  requireClassroomAccess,
  requireStudentProfile,
  requireTeacherClassroom,
  requireTeacherProfile,
} from "@/lib/classroom/auth";
import { requireCompletedProfile } from "@/lib/profile/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { mapAssignmentProgressRow, mapAssignmentRow } from "./map";
import type {
  Assignment,
  AssignmentProgress,
  AssignmentProgressRow,
  AssignmentRow,
} from "./types";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

const ASSIGNMENT_SELECT =
  "id, classroom_id, teacher_profile_id, classroom_content_id, title, description, instructions, assignment_type, subject, starter_prompt, due_at, published_at, status, allow_retry, max_attempts, required_activities, created_at, updated_at";

function fail(error: string, status = 500): ActionResult<never> {
  return { ok: false, error, status };
}

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

type QuestionLike = {
  id?: string;
  question?: string;
  correctAnswer?: string;
  acceptedAnswers?: string[];
};

function gradeQuestions(
  questions: QuestionLike[],
  answers: Array<{ questionId?: string; answer?: string }>,
) {
  let score = 0;
  const details = questions.map((question, index) => {
    const submitted =
      answers.find((item) => item.questionId && item.questionId === question.id)?.answer ??
      answers[index]?.answer ??
      "";
    const accepted = [
      question.correctAnswer ?? "",
      ...(question.acceptedAnswers ?? []),
    ]
      .map(normalize)
      .filter(Boolean);
    const correct = accepted.includes(normalize(submitted));
    if (correct) score += 1;
    return {
      questionId: question.id ?? String(index),
      answer: submitted,
      correct,
      expected: question.correctAnswer ?? "",
    };
  });
  return { score, maxScore: questions.length, details };
}

export async function listStudentAssignments(classroomId: string): Promise<
  ActionResult<Array<Assignment & { progress: AssignmentProgress | null }>>
> {
  try {
    const profile = await requireCompletedProfile();
    const access = await requireClassroomAccess(classroomId, profile);
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("assignments")
      .select(ASSIGNMENT_SELECT)
      .eq("classroom_id", classroomId)
      .order("created_at", { ascending: false });
    if (access.role === "student") {
      query = query.eq("status", "published");
    }
    const { data, error } = await query;
    if (error) return fail("Could not load assignments.");
    const assignments = ((data ?? []) as AssignmentRow[]).map(mapAssignmentRow);
    const ids = assignments.map((item) => item.id);
    const progressRows =
      ids.length === 0
        ? []
        : (
            await supabase
              .from("assignment_progress")
              .select(
                "id, assignment_id, student_profile_id, status, started_at, submitted_at, completed_at, score, max_score, attempt_count, progress_payload, teacher_feedback, feedback_status, created_at, updated_at",
              )
              .in("assignment_id", ids)
              .eq("student_profile_id", profile.id)
          ).data ?? [];
    const progressMap = new Map(
      (progressRows as AssignmentProgressRow[]).map((row) => [
        row.assignment_id,
        mapAssignmentProgressRow(row),
      ]),
    );
    return {
      ok: true,
      data: assignments.map((assignment) => ({
        ...assignment,
        progress: progressMap.get(assignment.id) ?? null,
      })),
    };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not load assignments.");
  }
}

export async function getAssignmentDetail(
  classroomId: string,
  assignmentId: string,
): Promise<
  ActionResult<{
    assignment: Assignment;
    payload: Record<string, unknown>;
    progress: AssignmentProgress | null;
    writtenSubmission: string | null;
    role: "teacher" | "student";
  }>
> {
  try {
    const profile = await requireCompletedProfile();
    const access = await requireClassroomAccess(classroomId, profile);
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from("assignments")
      .select(ASSIGNMENT_SELECT)
      .eq("id", assignmentId)
      .eq("classroom_id", classroomId)
      .maybeSingle();
    if (!data) return fail("Assignment not found.", 404);
    const assignment = mapAssignmentRow(data as AssignmentRow);
    if (access.role === "student" && assignment.status !== "published") {
      return fail("Assignment not found.", 404);
    }
    let payload: Record<string, unknown> = {};
    if (assignment.classroomContentId) {
      const content = await supabase
        .from("classroom_content")
        .select("payload")
        .eq("id", assignment.classroomContentId)
        .maybeSingle();
      payload = (content.data?.payload as Record<string, unknown>) ?? {};
    }
    const progressRow = await supabase
      .from("assignment_progress")
      .select(
        "id, assignment_id, student_profile_id, status, started_at, submitted_at, completed_at, score, max_score, attempt_count, progress_payload, teacher_feedback, feedback_status, created_at, updated_at",
      )
      .eq("assignment_id", assignmentId)
      .eq("student_profile_id", profile.id)
      .maybeSingle();
    const written = await supabase
      .from("assignment_written_submissions")
      .select("submission_text")
      .eq("assignment_id", assignmentId)
      .eq("student_profile_id", profile.id)
      .maybeSingle();

    if (access.role === "student") {
      const now = new Date().toISOString();
      await supabase.from("assignment_progress").upsert(
        {
          assignment_id: assignmentId,
          student_profile_id: profile.id,
          status: progressRow.data?.status ?? "in_progress",
          started_at: progressRow.data?.started_at ?? now,
          updated_at: now,
        },
        { onConflict: "assignment_id,student_profile_id" },
      );
    }

    return {
      ok: true,
      data: {
        assignment,
        payload,
        progress: progressRow.data
          ? mapAssignmentProgressRow(progressRow.data as AssignmentProgressRow)
          : null,
        writtenSubmission: written.data?.submission_text ?? null,
        role: access.role,
      },
    };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not load this assignment.");
  }
}

export async function submitAssignmentWork(
  classroomId: string,
  assignmentId: string,
  body: unknown,
): Promise<ActionResult<AssignmentProgress>> {
  try {
    const student = await requireStudentProfile();
    await requireClassroomAccess(classroomId, student);
    const detail = await getAssignmentDetail(classroomId, assignmentId);
    if (!detail.ok) return detail;
    const assignment = detail.data.assignment;
    const existing = detail.data.progress;
    if (
      existing &&
      (existing.status === "completed" || existing.status === "submitted") &&
      !assignment.allowRetry
    ) {
      return fail("This assignment does not allow another attempt.", 400);
    }
    if (
      assignment.maxAttempts &&
      existing &&
      existing.attemptCount >= assignment.maxAttempts
    ) {
      return fail("You have used all allowed attempts.", 400);
    }

    const input = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const answers = Array.isArray(input.answers)
      ? (input.answers as Array<{ questionId?: string; answer?: string }>)
      : [];
    const questions = Array.isArray(detail.data.payload.quizQuestions)
      ? (detail.data.payload.quizQuestions as QuestionLike[])
      : [];

    let score: number | null = null;
    let maxScore: number | null = null;
    let status: AssignmentProgress["status"] = "completed";
    let payload: Record<string, unknown> = { answers };

    if (
      assignment.assignmentType === "quiz" ||
      assignment.assignmentType === "practice" ||
      assignment.assignmentType === "game" ||
      assignment.assignmentType === "study_set"
    ) {
      if (questions.length > 0) {
        const graded = gradeQuestions(questions, answers);
        score = graded.score;
        maxScore = graded.maxScore;
        payload = { ...payload, details: graded.details };
      } else if (assignment.assignmentType === "game") {
        score = Math.max(0, Number(input.score) || 0);
        maxScore = Math.max(1, Number(input.maxScore) || 1);
      } else {
        score = 1;
        maxScore = 1;
      }
    }

    if (assignment.assignmentType === "flashcards") {
      const reviewed = Number(input.reviewedCount) || 0;
      const total = Array.isArray(detail.data.payload.flashcards)
        ? detail.data.payload.flashcards.length
        : 1;
      score = reviewed;
      maxScore = total;
      payload = { reviewedCount: reviewed };
    }

    if (assignment.assignmentType === "short_answer" || assignment.assignmentType === "ai_tutor") {
      const text =
        typeof input.submissionText === "string" ? input.submissionText.trim().slice(0, 8000) : "";
      if (assignment.assignmentType === "short_answer" && text.length < 2) {
        return fail("Write a response before submitting.", 400);
      }
      await getSupabaseAdmin().from("assignment_written_submissions").upsert(
        {
          assignment_id: assignmentId,
          student_profile_id: student.id,
          submission_text: text || "Completed tutor task",
          submitted_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "assignment_id,student_profile_id" },
      );
      status = assignment.assignmentType === "short_answer" ? "submitted" : "completed";
      payload = { submissionText: text };
    }

    const late =
      assignment.dueAt != null && new Date(assignment.dueAt).getTime() < Date.now();
    if (late && status === "completed") status = "late";

    const now = new Date().toISOString();
    const supabase = getSupabaseAdmin();
    const attemptNumber = (existing?.attemptCount ?? 0) + 1;
    await supabase.from("assignment_attempts").insert({
      assignment_id: assignmentId,
      student_profile_id: student.id,
      attempt_number: attemptNumber,
      score,
      max_score: maxScore,
      percentage: score != null && maxScore ? Math.round((score / maxScore) * 100) : null,
      answers,
      completed_at: now,
    });

    const { data, error } = await supabase
      .from("assignment_progress")
      .upsert(
        {
          assignment_id: assignmentId,
          student_profile_id: student.id,
          status,
          started_at: existing?.startedAt ?? now,
          submitted_at: now,
          completed_at: status === "submitted" ? null : now,
          score,
          max_score: maxScore,
          attempt_count: attemptNumber,
          progress_payload: payload,
          feedback_status: status === "submitted" ? "none" : "available",
          updated_at: now,
        },
        { onConflict: "assignment_id,student_profile_id" },
      )
      .select(
        "id, assignment_id, student_profile_id, status, started_at, submitted_at, completed_at, score, max_score, attempt_count, progress_payload, teacher_feedback, feedback_status, created_at, updated_at",
      )
      .single();

    if (error || !data) return fail("Could not submit this assignment.");
    return { ok: true, data: mapAssignmentProgressRow(data as AssignmentProgressRow) };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not submit this assignment.");
  }
}

export async function getGradebook(classroomId: string): Promise<
  ActionResult<{
    students: Array<{ id: string; name: string }>;
    assignments: Assignment[];
    cells: Array<{
      studentProfileId: string;
      assignmentId: string;
      status: string;
      score: number | null;
      maxScore: number | null;
      feedback: string | null;
    }>;
  }>
> {
  try {
    const teacher = await requireTeacherProfile();
    await requireTeacherClassroom(classroomId, teacher);
    const supabase = getSupabaseAdmin();
    const { data: members } = await supabase
      .from("classroom_members")
      .select("student_profile_id, profiles:student_profile_id(display_name)")
      .eq("classroom_id", classroomId)
      .eq("status", "active");

    const students = await Promise.all(
      ((members ?? []) as Array<{ student_profile_id: string }>).map(async (member) => {
        const profile = await supabase
          .from("profiles")
          .select("display_name")
          .eq("id", member.student_profile_id)
          .maybeSingle();
        return {
          id: member.student_profile_id,
          name: profile.data?.display_name ?? "Student",
        };
      }),
    );

    const { data: assignmentRows } = await supabase
      .from("assignments")
      .select(ASSIGNMENT_SELECT)
      .eq("classroom_id", classroomId)
      .neq("status", "draft")
      .order("created_at", { ascending: true });
    const assignments = ((assignmentRows ?? []) as AssignmentRow[]).map(mapAssignmentRow);
    const assignmentIds = assignments.map((item) => item.id);
    const { data: progressRows } =
      assignmentIds.length === 0
        ? { data: [] }
        : await supabase
            .from("assignment_progress")
            .select(
              "assignment_id, student_profile_id, status, score, max_score, teacher_feedback",
            )
            .in("assignment_id", assignmentIds);

    return {
      ok: true,
      data: {
        students,
        assignments,
        cells: (progressRows ?? []).map(
          (row: {
            assignment_id: string;
            student_profile_id: string;
            status: string;
            score: number | null;
            max_score: number | null;
            teacher_feedback: string | null;
          }) => ({
            studentProfileId: row.student_profile_id,
            assignmentId: row.assignment_id,
            status: row.status,
            score: row.score,
            maxScore: row.max_score,
            feedback: row.teacher_feedback,
          }),
        ),
      },
    };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not load the gradebook.");
  }
}

export async function updateGradebookEntry(
  classroomId: string,
  body: unknown,
): Promise<ActionResult<{ ok: true }>> {
  try {
    const teacher = await requireTeacherProfile();
    await requireTeacherClassroom(classroomId, teacher);
    const input = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const assignmentId = typeof input.assignmentId === "string" ? input.assignmentId : "";
    const studentProfileId =
      typeof input.studentProfileId === "string" ? input.studentProfileId : "";
    if (!assignmentId || !studentProfileId) {
      return fail("Choose a student and assignment.", 400);
    }
    const supabase = getSupabaseAdmin();
    const { data: assignment } = await supabase
      .from("assignments")
      .select("id")
      .eq("id", assignmentId)
      .eq("classroom_id", classroomId)
      .maybeSingle();
    if (!assignment) return fail("Assignment not found.", 404);

    const score =
      input.score == null || input.score === ""
        ? null
        : Math.max(0, Number(input.score));
    const feedback =
      typeof input.feedback === "string" ? input.feedback.trim().slice(0, 2000) : null;
    const status =
      input.status === "needs_revision" || input.status === "completed"
        ? input.status
        : "completed";

    const { error } = await supabase.from("assignment_progress").upsert(
      {
        assignment_id: assignmentId,
        student_profile_id: studentProfileId,
        score,
        status,
        teacher_feedback: feedback,
        feedback_status: feedback ? "available" : "completed",
        grade_adjusted: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "assignment_id,student_profile_id" },
    );
    if (error) return fail("Could not update this grade.");
    return { ok: true, data: { ok: true } };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return fail(error.message, error.status);
    }
    return fail("Could not update this grade.");
  }
}

export async function getClassroomAnalytics(classroomId: string): Promise<
  ActionResult<{
    completionRate: number;
    averagePercentage: number | null;
    assignmentSummaries: Array<{
      assignmentId: string;
      title: string;
      submitted: number;
      averagePercentage: number | null;
    }>;
    recommendations: string[];
    commonlyMissed: Array<{ prompt: string; misses: number }>;
  }>
> {
  const gradebook = await getGradebook(classroomId);
  if (!gradebook.ok) return gradebook;
  const { students, assignments, cells } = gradebook.data;
  const expected = students.length * assignments.length;
  const submitted = cells.filter((cell) =>
    ["submitted", "completed", "late", "needs_revision"].includes(cell.status),
  ).length;
  const scored = cells.filter((cell) => cell.score != null && cell.maxScore);
  const averagePercentage =
    scored.length === 0
      ? null
      : Math.round(
          scored.reduce((sum, cell) => sum + ((cell.score ?? 0) / (cell.maxScore || 1)) * 100, 0) /
            scored.length,
        );

  const assignmentSummaries = assignments.map((assignment) => {
    const rows = cells.filter((cell) => cell.assignmentId === assignment.id);
    const withScores = rows.filter((cell) => cell.score != null && cell.maxScore);
    return {
      assignmentId: assignment.id,
      title: assignment.title,
      submitted: rows.length,
      averagePercentage:
        withScores.length === 0
          ? null
          : Math.round(
              withScores.reduce(
                (sum, cell) => sum + ((cell.score ?? 0) / (cell.maxScore || 1)) * 100,
                0,
              ) / withScores.length,
            ),
    };
  });

  const recommendations = assignmentSummaries
    .filter((item) => item.averagePercentage != null && item.averagePercentage < 75)
    .map(
      (item) =>
        `Consider reviewing ${item.title}. This is a suggestion based on scores, not a diagnosis.`,
    );

  const supabase = getSupabaseAdmin();
  const assignmentIds = assignments.map((item) => item.id);
  const misses = new Map<string, number>();
  if (assignmentIds.length > 0) {
    const { data: attempts } = await supabase
      .from("assignment_attempts")
      .select("answers")
      .in("assignment_id", assignmentIds)
      .limit(400);
    for (const attempt of attempts ?? []) {
      const answers = Array.isArray(attempt.answers) ? attempt.answers : [];
      for (const answer of answers) {
        if (!answer || typeof answer !== "object") continue;
        const row = answer as { correct?: boolean; questionId?: string; answer?: string };
        if (row.correct === false) {
          const key = row.questionId ?? "Question";
          misses.set(key, (misses.get(key) ?? 0) + 1);
        }
      }
    }
  }

  return {
    ok: true,
    data: {
      completionRate: expected === 0 ? 0 : Math.round((submitted / expected) * 100),
      averagePercentage,
      assignmentSummaries,
      recommendations,
      commonlyMissed: [...misses.entries()]
        .map(([prompt, count]) => ({ prompt, misses: count }))
        .sort((a, b) => b.misses - a.misses)
        .slice(0, 8),
    },
  };
}
