import "server-only";

import { AuthError, requireRole } from "@/lib/profile/auth";
import type { UserProfile } from "@/lib/profile/types";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { mapClassroomRow } from "./map";
import type { Classroom, ClassroomRow } from "./types";

export class ClassroomAuthError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ClassroomAuthError";
    this.status = status;
  }
}

export async function requireTeacherProfile(): Promise<UserProfile> {
  return requireRole("teacher");
}

export async function requireStudentProfile(): Promise<UserProfile> {
  return requireRole("student");
}

async function getClassroomRowById(
  classroomId: string,
): Promise<ClassroomRow | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("classrooms")
    .select(
      "id, teacher_profile_id, name, description, subject, grade, join_code, is_archived, created_at, updated_at",
    )
    .eq("id", classroomId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as ClassroomRow;
}

export async function requireTeacherClassroom(
  classroomId: string,
  teacherProfile: UserProfile,
): Promise<Classroom> {
  const row = await getClassroomRowById(classroomId);
  if (!row) {
    throw new ClassroomAuthError("Classroom not found.", 404);
  }
  if (row.teacher_profile_id !== teacherProfile.id) {
    throw new ClassroomAuthError(
      "You do not have access to this classroom.",
      403,
    );
  }
  return mapClassroomRow(row);
}

export async function requireStudentClassroomAccess(
  classroomId: string,
  studentProfile: UserProfile,
): Promise<Classroom> {
  const supabase = getSupabaseAdmin();
  const { data: membership } = await supabase
    .from("classroom_members")
    .select("status")
    .eq("classroom_id", classroomId)
    .eq("student_profile_id", studentProfile.id)
    .maybeSingle();

  if (!membership || membership.status !== "active") {
    throw new ClassroomAuthError(
      "You are not a member of this classroom.",
      403,
    );
  }

  const row = await getClassroomRowById(classroomId);
  if (!row) {
    throw new ClassroomAuthError("Classroom not found.", 404);
  }

  return mapClassroomRow(row);
}

export async function requireClassroomAccess(
  classroomId: string,
  profile: UserProfile,
): Promise<{ classroom: Classroom; role: "teacher" | "student" }> {
  if (profile.role === "teacher") {
    const classroom = await requireTeacherClassroom(classroomId, profile);
    return { classroom, role: "teacher" };
  }

  const classroom = await requireStudentClassroomAccess(
    classroomId,
    profile,
  );
  return { classroom, role: "student" };
}

export { AuthError };
