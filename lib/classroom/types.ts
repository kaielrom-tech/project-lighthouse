export type MembershipStatus = "active" | "removed";

export type ClassroomRow = {
  id: string;
  teacher_profile_id: string;
  name: string;
  description: string | null;
  subject: string | null;
  grade: number | null;
  join_code: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
};

export type ClassroomMemberRow = {
  id: string;
  classroom_id: string;
  student_profile_id: string;
  joined_at: string;
  status: MembershipStatus;
};

export type Classroom = {
  id: string;
  teacherProfileId: string;
  name: string;
  description: string | null;
  subject: string | null;
  grade: number | null;
  joinCode: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  studentCount?: number;
  teacherName?: string;
};

export type ClassroomMember = {
  id: string;
  classroomId: string;
  studentProfileId: string;
  displayName: string;
  grade: number | null;
  joinedAt: string;
  status: MembershipStatus;
};

export type CreateClassroomInput = {
  name: string;
  subject?: string | null;
  grade?: number | null;
  description?: string | null;
};

export type UpdateClassroomInput = {
  name?: string;
  subject?: string | null;
  grade?: number | null;
  description?: string | null;
  isArchived?: boolean;
};

export type JoinClassroomInput = {
  joinCode: string;
};
