import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase/server";
import {
  AuthError,
  getCurrentUserProfile,
  requireCompletedProfile,
  requireCurrentUser,
} from "./auth";
import { mapProfileRow } from "./map";
import type { ProfileRow, UserProfile } from "./types";
import {
  validateCreateProfileInput,
  validateUpdateProfileInput,
} from "./validation";

export type ProfileActionResult =
  | { ok: true; profile: UserProfile }
  | { ok: false; error: string; status: number };

function genericFailure(status = 500): ProfileActionResult {
  return {
    ok: false,
    error: "Something went wrong. Please try again.",
    status,
  };
}

/**
 * Create a Lighthouse profile for the signed-in Clerk user.
 * clerkUserId is always taken from Clerk on the server — never from the body.
 */
export async function createCurrentUserProfile(
  input: unknown,
): Promise<ProfileActionResult> {
  try {
    const clerkUserId = await requireCurrentUser();
    const validated = validateCreateProfileInput(input);
    if (!validated.ok) {
      return { ok: false, error: validated.error, status: 400 };
    }

    const existing = await getCurrentUserProfile();
    if (existing) {
      return {
        ok: false,
        error: "Your profile is already set up.",
        status: 409,
      };
    }

    const data = validated.data;
    const row: {
      clerk_user_id: string;
      role: "student" | "teacher";
      display_name: string;
      grade: number | null;
      school_name: string | null;
      onboarding_complete: boolean;
    } =
      data.role === "student"
        ? {
            clerk_user_id: clerkUserId,
            role: "student",
            display_name: data.displayName,
            grade: data.grade,
            school_name: null,
            onboarding_complete: true,
          }
        : {
            clerk_user_id: clerkUserId,
            role: "teacher",
            display_name: data.displayName,
            grade: null,
            school_name: data.schoolName ?? null,
            onboarding_complete: true,
          };

    const supabase = getSupabaseAdmin();
    const { data: inserted, error } = await supabase
      .from("profiles")
      .insert(row)
      .select(
        "id, clerk_user_id, role, display_name, grade, school_name, onboarding_complete, created_at, updated_at",
      )
      .single();

    if (error) {
      if (error.code === "23505") {
        return {
          ok: false,
          error: "Your profile is already set up.",
          status: 409,
        };
      }
      return genericFailure();
    }

    return { ok: true, profile: mapProfileRow(inserted as ProfileRow) };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}

/**
 * Update display fields for the current completed profile.
 * Role cannot be changed.
 */
export async function updateCurrentUserProfile(
  input: unknown,
): Promise<ProfileActionResult> {
  try {
    const profile = await requireCompletedProfile();
    const validated = validateUpdateProfileInput(profile.role, input);
    if (!validated.ok) {
      return { ok: false, error: validated.error, status: 400 };
    }

    const data = validated.data;
    const patch =
      "grade" in data
        ? {
            display_name: data.displayName,
            grade: data.grade,
            updated_at: new Date().toISOString(),
          }
        : {
            display_name: data.displayName,
            school_name: data.schoolName ?? null,
            updated_at: new Date().toISOString(),
          };

    const supabase = getSupabaseAdmin();
    const { data: updated, error } = await supabase
      .from("profiles")
      .update(patch)
      .eq("clerk_user_id", profile.clerkUserId)
      .select(
        "id, clerk_user_id, role, display_name, grade, school_name, onboarding_complete, created_at, updated_at",
      )
      .single();

    if (error || !updated) {
      return genericFailure();
    }

    return { ok: true, profile: mapProfileRow(updated as ProfileRow) };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return genericFailure();
  }
}
