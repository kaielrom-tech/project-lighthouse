import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase/server";
import type { UserProfile } from "@/lib/profile/types";
import { generateUniqueJoinCode } from "./joinCode";
import {
  AuthError,
  ClassroomAuthError,
  requireStudentProfile,
  requireTeacherClassroom,
  requireTeacherProfile,
} from "./auth";
import { mapClassroomMemberRow, mapClassroomRow } from "./map";
import type {
  Classroom,
  ClassroomMember,
  ClassroomMemberRow,
  ClassroomRow,
} from "./types";
import {
  validateCreateClassroomInput,
  validateJoinClassroomInput,
  validateUpdateClassroomInput,
} from "./validation";

export type ClassroomActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

function genericFailure(status = 500): ClassroomActionResult<never> {
  return {
    ok: false,
    error: "Something went wrong. Please try again.",
    status,
  };
}

async function countActiveStudents(classroomId: string): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { count, error } = await supabase
    .from("classroom_members")
    .select("id", { count: "exact", head: true })
    .eq("classroom_id", classroomId)
    .eq("status", "active");

  if (error) {
    return 0;
  }
  return count ?? 0;
}

async function attachStudentCount(
  classroom: Classroom,
): Promise<Classroom> {
  const studentCount = await countActiveStudents(classroom.id);
  return { ...classroom, studentCount };
}

export async function listTeacherClassrooms(
  profile: UserProfile,
): Promise<ClassroomActionResult<{ active: Classroom[]; archived: Classroom[] }>> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("classrooms")
      .select(
        "id, teacher_profile_id, name, description, subject, grade, join_code, is_archived, created_at, updated_at",
      )
      .eq("teacher_profile_id", profile.id)
      .order("created_at", { ascending: false });

    if (error) {
      return genericFailure();
    }

    const rows = (data ?? []) as ClassroomRow[];
    const active: Classroom[] = [];
    const archived: Classroom[] = [];

    for (const row of rows) {
      const classroom = await attachStudentCount(mapClassroomRow(row));
      if (classroom.isArchived) {
        archived.push(classroom);
      } else {
        active.push(classroom);
      }
    }

    return { ok: true, data: { active, archived } };
  } catch {
    return genericFailure();
  }
}

export async function listStudentClassrooms(
  profile: UserProfile,
): Promise<ClassroomActionResult<Classroom[]>> {
  try {
    const supabase = getSupabaseAdmin();
    const { data: memberships, error: memberError } = await supabase
      .from("classroom_members")
      .select("classroom_id")
      .eq("student_profile_id", profile.id)
      .eq("status", "active");

    if (memberError) {
      return genericFailure();
    }

    const classroomIds = (memberships ?? []).map(
      (m: { classroom_id: string }) => m.classroom_id,
    );

    if (classroomIds.length === 0) {
      return { ok: true, data: [] };
    }

    const { data, error } = await supabase
      .from("classrooms")
      .select(
        "id, teacher_profile_id, name, description, subject, grade, join_code, is_archived, created_at, updated_at",
      )
      .in("id", classroomIds)
      .eq("is_archived", false)
      .order("name", { ascending: true });

    if (error) {
      return genericFailure();
    }

    const rows = (data ?? []) as ClassroomRow[];
    const teacherIds = [...new Set(rows.map((r) => r.teacher_profile_id))];
    const { data: teachers } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", teacherIds);

    const teacherMap = new Map(
      (teachers ?? []).map((t: { id: string; display_name: string }) => [
        t.id,
        t.display_name,
      ]),
    );

    const classrooms = rows.map((row) =>
      mapClassroomRow(row, {
        teacherName: teacherMap.get(row.teacher_profile_id) ?? "Teacher",
      }),
    );

    return { ok: true, data: classrooms };
  } catch {
    return genericFailure();
  }
}

export async function createClassroom(
  input: unknown,
): Promise<ClassroomActionResult<Classroom>> {
  try {
    const profile = await requireTeacherProfile();
    const validated = validateCreateClassroomInput(input);
    if (!validated.ok) {
      return { ok: false, error: validated.error, status: 400 };
    }

    const data = validated.data;
    const joinCode = await generateUniqueJoinCode();
    const supabase = getSupabaseAdmin();

    const { data: inserted, error } = await supabase
      .from("classrooms")
      .insert({
        teacher_profile_id: profile.id,
        name: data.name,
        description: data.description ?? null,
        subject: data.subject ?? null,
        grade: data.grade ?? null,
        join_code: joinCode,
        is_archived: false,
      })
      .select(
        "id, teacher_profile_id, name, description, subject, grade, join_code, is_archived, created_at, updated_at",
      )
      .single();

    if (error || !inserted) {
      return genericFailure();
    }

    return {
      ok: true,
      data: mapClassroomRow(inserted as ClassroomRow, { studentCount: 0 }),
    };
  } catch (error) {
    if (
      error instanceof ClassroomAuthError ||
      error instanceof AuthError
    ) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}

export async function getClassroomDetail(
  classroomId: string,
  profile: UserProfile,
): Promise<
  ClassroomActionResult<{
    classroom: Classroom;
    role: "teacher" | "student";
    teacherName?: string;
  }>
> {
  try {
    const supabase = getSupabaseAdmin();

    if (profile.role === "teacher") {
      const classroom = await requireTeacherClassroom(classroomId, profile);
      const withCount = await attachStudentCount(classroom);
      return {
        ok: true,
        data: { classroom: withCount, role: "teacher" },
      };
    }

    await requireStudentProfile();
    const { data: membership } = await supabase
      .from("classroom_members")
      .select("status")
      .eq("classroom_id", classroomId)
      .eq("student_profile_id", profile.id)
      .maybeSingle();

    if (!membership || membership.status !== "active") {
      return {
        ok: false,
        error: "You are not a member of this classroom.",
        status: 403,
      };
    }

    const { data: row, error } = await supabase
      .from("classrooms")
      .select(
        "id, teacher_profile_id, name, description, subject, grade, join_code, is_archived, created_at, updated_at",
      )
      .eq("id", classroomId)
      .maybeSingle();

    if (error || !row) {
      return { ok: false, error: "Classroom not found.", status: 404 };
    }

    const classroomRow = row as ClassroomRow;
    const { data: teacher } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", classroomRow.teacher_profile_id)
      .maybeSingle();

    return {
      ok: true,
      data: {
        classroom: mapClassroomRow(classroomRow, {
          teacherName: teacher?.display_name ?? "Teacher",
        }),
        role: "student",
        teacherName: teacher?.display_name ?? "Teacher",
      },
    };
  } catch (error) {
    if (
      error instanceof ClassroomAuthError ||
      error instanceof AuthError
    ) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}

export async function updateClassroom(
  classroomId: string,
  input: unknown,
): Promise<ClassroomActionResult<Classroom>> {
  try {
    const profile = await requireTeacherProfile();
    await requireTeacherClassroom(classroomId, profile);

    const validated = validateUpdateClassroomInput(input);
    if (!validated.ok) {
      return { ok: false, error: validated.error, status: 400 };
    }

    const patch = validated.data;
    const dbPatch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.subject !== undefined) dbPatch.subject = patch.subject;
    if (patch.grade !== undefined) dbPatch.grade = patch.grade;
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.isArchived !== undefined) dbPatch.is_archived = patch.isArchived;

    const supabase = getSupabaseAdmin();
    const { data: updated, error } = await supabase
      .from("classrooms")
      .update(dbPatch)
      .eq("id", classroomId)
      .eq("teacher_profile_id", profile.id)
      .select(
        "id, teacher_profile_id, name, description, subject, grade, join_code, is_archived, created_at, updated_at",
      )
      .single();

    if (error || !updated) {
      return genericFailure();
    }

    const classroom = await attachStudentCount(
      mapClassroomRow(updated as ClassroomRow),
    );
    return { ok: true, data: classroom };
  } catch (error) {
    if (
      error instanceof ClassroomAuthError ||
      error instanceof AuthError
    ) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}

export async function deleteClassroom(
  classroomId: string,
): Promise<ClassroomActionResult<{ deleted: true }>> {
  try {
    const profile = await requireTeacherProfile();
    await requireTeacherClassroom(classroomId, profile);

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("classrooms")
      .delete()
      .eq("id", classroomId)
      .eq("teacher_profile_id", profile.id);

    if (error) {
      return genericFailure();
    }

    return { ok: true, data: { deleted: true } };
  } catch (error) {
    if (
      error instanceof ClassroomAuthError ||
      error instanceof AuthError
    ) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}

export async function regenerateJoinCode(
  classroomId: string,
): Promise<ClassroomActionResult<Classroom>> {
  try {
    const profile = await requireTeacherProfile();
    await requireTeacherClassroom(classroomId, profile);

    const joinCode = await generateUniqueJoinCode();
    const supabase = getSupabaseAdmin();
    const { data: updated, error } = await supabase
      .from("classrooms")
      .update({
        join_code: joinCode,
        updated_at: new Date().toISOString(),
      })
      .eq("id", classroomId)
      .eq("teacher_profile_id", profile.id)
      .select(
        "id, teacher_profile_id, name, description, subject, grade, join_code, is_archived, created_at, updated_at",
      )
      .single();

    if (error || !updated) {
      return genericFailure();
    }

    const classroom = await attachStudentCount(
      mapClassroomRow(updated as ClassroomRow),
    );
    return { ok: true, data: classroom };
  } catch (error) {
    if (
      error instanceof ClassroomAuthError ||
      error instanceof AuthError
    ) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}

export async function listClassroomMembers(
  classroomId: string,
): Promise<ClassroomActionResult<ClassroomMember[]>> {
  try {
    const profile = await requireTeacherProfile();
    await requireTeacherClassroom(classroomId, profile);

    const supabase = getSupabaseAdmin();
    const { data: memberRows, error } = await supabase
      .from("classroom_members")
      .select("id, classroom_id, student_profile_id, joined_at, status")
      .eq("classroom_id", classroomId)
      .eq("status", "active")
      .order("joined_at", { ascending: true });

    if (error) {
      return genericFailure();
    }

    const rows = (memberRows ?? []) as ClassroomMemberRow[];
    if (rows.length === 0) {
      return { ok: true, data: [] };
    }

    const studentIds = rows.map((row) => row.student_profile_id);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, grade")
      .in("id", studentIds);

    const profileMap = new Map(
      (profiles ?? []).map(
        (p: { id: string; display_name: string; grade: number | null }) => [
          p.id,
          { display_name: p.display_name, grade: p.grade },
        ],
      ),
    );

    const members = rows.map((row) => {
      const studentProfile = profileMap.get(row.student_profile_id) ?? {
        display_name: "Student",
        grade: null,
      };
      return mapClassroomMemberRow(row, studentProfile);
    });

    return { ok: true, data: members };
  } catch (error) {
    if (
      error instanceof ClassroomAuthError ||
      error instanceof AuthError
    ) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}

export async function removeClassroomMember(
  classroomId: string,
  memberId: string,
): Promise<ClassroomActionResult<{ removed: true }>> {
  try {
    const profile = await requireTeacherProfile();
    await requireTeacherClassroom(classroomId, profile);

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("classroom_members")
      .update({ status: "removed" })
      .eq("id", memberId)
      .eq("classroom_id", classroomId);

    if (error) {
      return genericFailure();
    }

    return { ok: true, data: { removed: true } };
  } catch (error) {
    if (
      error instanceof ClassroomAuthError ||
      error instanceof AuthError
    ) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}

export async function joinClassroomByCode(
  input: unknown,
): Promise<ClassroomActionResult<Classroom>> {
  try {
    const profile = await requireStudentProfile();
    const validated = validateJoinClassroomInput(input);
    if (!validated.ok) {
      return { ok: false, error: validated.error, status: 400 };
    }

    const supabase = getSupabaseAdmin();
    const { data: classroomRow, error: classroomError } = await supabase
      .from("classrooms")
      .select(
        "id, teacher_profile_id, name, description, subject, grade, join_code, is_archived, created_at, updated_at",
      )
      .eq("join_code", validated.data.joinCode)
      .maybeSingle();

    if (classroomError || !classroomRow) {
      return {
        ok: false,
        error: "That join code is not valid. Check the code and try again.",
        status: 404,
      };
    }

    const row = classroomRow as ClassroomRow;
    if (row.is_archived) {
      return {
        ok: false,
        error: "This classroom is no longer accepting new members.",
        status: 400,
      };
    }

    const { data: existing } = await supabase
      .from("classroom_members")
      .select("id, status")
      .eq("classroom_id", row.id)
      .eq("student_profile_id", profile.id)
      .maybeSingle();

    if (existing?.status === "active") {
      return {
        ok: false,
        error: "You are already in this classroom.",
        status: 409,
      };
    }

    if (existing) {
      const { error: rejoinError } = await supabase
        .from("classroom_members")
        .update({ status: "active", joined_at: new Date().toISOString() })
        .eq("id", existing.id);

      if (rejoinError) {
        return genericFailure();
      }
    } else {
      const { error: insertError } = await supabase
        .from("classroom_members")
        .insert({
          classroom_id: row.id,
          student_profile_id: profile.id,
          status: "active",
        });

      if (insertError) {
        if (insertError.code === "23505") {
          return {
            ok: false,
            error: "You are already in this classroom.",
            status: 409,
          };
        }
        return genericFailure();
      }
    }

    const { data: teacher } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", row.teacher_profile_id)
      .maybeSingle();

    return {
      ok: true,
      data: mapClassroomRow(row, {
        teacherName: teacher?.display_name ?? "Teacher",
      }),
    };
  } catch (error) {
    if (
      error instanceof ClassroomAuthError ||
      error instanceof AuthError
    ) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}

export async function leaveClassroom(
  classroomId: string,
): Promise<ClassroomActionResult<{ left: true }>> {
  try {
    const profile = await requireStudentProfile();
    const supabase = getSupabaseAdmin();

    const { error } = await supabase
      .from("classroom_members")
      .update({ status: "removed" })
      .eq("classroom_id", classroomId)
      .eq("student_profile_id", profile.id)
      .eq("status", "active");

    if (error) {
      return genericFailure();
    }

    return { ok: true, data: { left: true } };
  } catch (error) {
    if (
      error instanceof ClassroomAuthError ||
      error instanceof AuthError
    ) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}
