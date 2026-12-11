import type {
  Classroom,
  ClassroomMember,
  ClassroomMemberRow,
  ClassroomRow,
  MembershipStatus,
} from "./types";

export function isMembershipStatus(value: unknown): value is MembershipStatus {
  return value === "active" || value === "removed";
}

export function mapClassroomRow(
  row: ClassroomRow,
  extras?: { studentCount?: number; teacherName?: string },
): Classroom {
  return {
    id: row.id,
    teacherProfileId: row.teacher_profile_id,
    name: row.name,
    description: row.description,
    subject: row.subject,
    grade: row.grade,
    joinCode: row.join_code,
    isArchived: row.is_archived,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    studentCount: extras?.studentCount,
    teacherName: extras?.teacherName,
  };
}

export function mapClassroomMemberRow(
  row: ClassroomMemberRow,
  profile: { display_name: string; grade: number | null },
): ClassroomMember {
  return {
    id: row.id,
    classroomId: row.classroom_id,
    studentProfileId: row.student_profile_id,
    displayName: profile.display_name,
    grade: profile.grade,
    joinedAt: row.joined_at,
    status: row.status,
  };
}
