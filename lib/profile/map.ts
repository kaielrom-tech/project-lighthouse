import type { ProfileRow, UserProfile, UserRole } from "./types";

export function isUserRole(value: unknown): value is UserRole {
  return value === "student" || value === "teacher";
}

export function mapProfileRow(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    clerkUserId: row.clerk_user_id,
    role: row.role,
    displayName: row.display_name,
    grade: row.grade,
    schoolName: row.school_name,
    onboardingComplete: row.onboarding_complete,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function formatProfileLabel(profile: UserProfile): string {
  if (profile.role === "student" && profile.grade != null) {
    return `Grade ${profile.grade} Student`;
  }
  if (profile.role === "teacher") {
    return "Teacher";
  }
  return "Student";
}
