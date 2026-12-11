import "server-only";

import {
  AuthError,
  ClassroomAuthError,
  requireTeacherClassroom,
  requireTeacherProfile,
} from "@/lib/classroom/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { mapAssignmentRow } from "./map";
import type { Assignment, AssignmentRow } from "./types";
import { validateCreateAssignmentInput } from "./validation";

export type AssignmentActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

function genericFailure(status = 500): AssignmentActionResult<never> {
  return {
    ok: false,
    error: "We couldn't create this assignment. Please try again.",
    status,
  };
}

export async function listClassroomAssignments(
  classroomId: string,
): Promise<AssignmentActionResult<Assignment[]>> {
  try {
    const profile = await requireTeacherProfile();
    await requireTeacherClassroom(classroomId, profile);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("assignments")
      .select(
        "id, classroom_id, teacher_profile_id, classroom_content_id, title, description, instructions, assignment_type, subject, starter_prompt, due_at, published_at, status, allow_retry, max_attempts, required_activities, created_at, updated_at",
      )
      .eq("classroom_id", classroomId)
      .order("created_at", { ascending: false });

    if (error) {
      return genericFailure();
    }

    const assignments = ((data ?? []) as AssignmentRow[]).map(mapAssignmentRow);
    return { ok: true, data: assignments };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}

export async function createClassroomAssignment(
  classroomId: string,
  input: unknown,
): Promise<AssignmentActionResult<Assignment>> {
  try {
    const profile = await requireTeacherProfile();
    const classroom = await requireTeacherClassroom(classroomId, profile);

    const validated = validateCreateAssignmentInput(input);
    if (!validated.ok) {
      return { ok: false, error: validated.error, status: 400 };
    }

    const data = validated.data;
    const supabase = getSupabaseAdmin();
    const now = new Date().toISOString();

    const { data: contentRow, error: contentError } = await supabase
      .from("classroom_content")
      .insert({
        owner_profile_id: profile.id,
        content_type: data.assignmentType,
        title: data.contentTitle,
        description: data.description,
        subject: classroom.subject,
        source_local_id: data.sourceLocalId,
        payload: data.contentPayload,
      })
      .select("id")
      .single();

    if (contentError || !contentRow) {
      console.error("[assignments] classroom_content insert failed", {
        classroomId,
        code: contentError?.code,
        message: contentError?.message,
      });
      return genericFailure();
    }

    const { data: inserted, error } = await supabase
      .from("assignments")
      .insert({
        classroom_id: classroomId,
        teacher_profile_id: profile.id,
        classroom_content_id: contentRow.id,
        title: data.title,
        description: data.description,
        instructions: data.instructions,
        assignment_type: data.assignmentType,
        subject: classroom.subject,
        starter_prompt: data.starterPrompt,
        due_at: data.dueAt,
        published_at: data.status === "published" ? now : null,
        status: data.status,
        allow_retry: data.allowRetry,
        max_attempts: data.maxAttempts,
        required_activities: data.requiredActivities,
      })
      .select(
        "id, classroom_id, teacher_profile_id, classroom_content_id, title, description, instructions, assignment_type, subject, starter_prompt, due_at, published_at, status, allow_retry, max_attempts, required_activities, created_at, updated_at",
      )
      .single();

    if (error || !inserted) {
      console.error("[assignments] assignments insert failed", {
        classroomId,
        code: error?.code,
        message: error?.message,
      });
      return genericFailure();
    }

    return { ok: true, data: mapAssignmentRow(inserted as AssignmentRow) };
  } catch (error) {
    if (error instanceof ClassroomAuthError || error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    console.error("[assignments] createClassroomAssignment unexpected error");
    return genericFailure();
  }
}
