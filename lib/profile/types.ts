export type UserRole = "student" | "teacher";

export type UserProfile = {
  id: string;
  clerkUserId: string;
  role: UserRole;
  displayName: string;
  grade: number | null;
  schoolName: string | null;
  onboardingComplete: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Raw row shape from public.profiles */
export type ProfileRow = {
  id: string;
  clerk_user_id: string;
  role: UserRole;
  display_name: string;
  grade: number | null;
  school_name: string | null;
  onboarding_complete: boolean;
  created_at: string;
  updated_at: string;
};

export type CreateStudentProfileInput = {
  role: "student";
  displayName: string;
  grade: number;
};

export type CreateTeacherProfileInput = {
  role: "teacher";
  displayName: string;
  schoolName?: string | null;
};

export type CreateProfileInput =
  | CreateStudentProfileInput
  | CreateTeacherProfileInput;

export type UpdateStudentProfileInput = {
  displayName: string;
  grade: number;
};

export type UpdateTeacherProfileInput = {
  displayName: string;
  schoolName?: string | null;
};

export type UpdateProfileInput =
  | UpdateStudentProfileInput
  | UpdateTeacherProfileInput;
