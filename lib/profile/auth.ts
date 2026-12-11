import "server-only";

import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { SupabaseConfigError } from "@/lib/supabase/config";
import { isUserRole, mapProfileRow } from "./map";
import type { ProfileRow, UserProfile, UserRole } from "./types";

export class AuthError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export class ProfileUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProfileUnavailableError";
  }
}

/**
 * Returns the signed-in Clerk user id, or null when signed out.
 */
export async function getClerkUserId(): Promise<string | null> {
  const { userId } = await auth();
  return userId;
}

/**
 * Fetch the Lighthouse profile for the current Clerk user.
 * Returns null when signed out or when no profile row exists.
 */
export async function getCurrentUserProfile(): Promise<UserProfile | null> {
  const userId = await getClerkUserId();
  if (!userId) {
    return null;
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, clerk_user_id, role, display_name, grade, school_name, onboarding_complete, created_at, updated_at",
      )
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (error) {
      console.error("[profile] supabase query failed", {
        code: error.code,
        message: error.message?.slice(0, 200),
        details: error.details ? String(error.details).slice(0, 120) : undefined,
      });
      throw new ProfileUnavailableError(
        "Unable to load your profile. Confirm the profiles table exists in Supabase and try again.",
      );
    }

    if (!data) {
      return null;
    }

    const row = data as ProfileRow;
    if (!isUserRole(row.role)) {
      throw new ProfileUnavailableError(
        "Unable to load your profile right now.",
      );
    }

    return mapProfileRow(row);
  } catch (error) {
    if (
      error instanceof SupabaseConfigError ||
      error instanceof ProfileUnavailableError
    ) {
      throw error;
    }
    console.error("[profile] unexpected failure", {
      name: error instanceof Error ? error.name : "unknown",
      message:
        error instanceof Error
          ? error.message.slice(0, 200)
          : String(error).slice(0, 200),
      cause:
        error instanceof Error && error.cause instanceof Error
          ? error.cause.message.slice(0, 200)
          : undefined,
    });
    throw new ProfileUnavailableError(
      "Unable to load your profile right now.",
    );
  }
}

/**
 * Require a signed-in Clerk user. Throws AuthError(401) when signed out.
 */
export async function requireCurrentUser(): Promise<string> {
  const userId = await getClerkUserId();
  if (!userId) {
    throw new AuthError("You must be signed in.", 401);
  }
  return userId;
}

/**
 * Require a completed Lighthouse profile (API-safe).
 * Throws AuthError when signed out or onboarding is incomplete.
 */
export async function requireCompletedProfile(): Promise<UserProfile> {
  const userId = await requireCurrentUser();
  const profile = await getCurrentUserProfile();

  if (!profile || !profile.onboardingComplete) {
    throw new AuthError("Complete your Lighthouse profile to continue.", 403);
  }

  if (profile.clerkUserId !== userId) {
    throw new AuthError("Profile does not match the signed-in user.", 403);
  }

  return profile;
}

/**
 * Require a completed Lighthouse profile for page routes.
 * Redirects to /onboarding when missing or incomplete.
 */
export async function requireProfile(): Promise<UserProfile> {
  const userId = await getClerkUserId();
  if (!userId) {
    redirect("/");
  }

  const profile = await getCurrentUserProfile();
  if (!profile || !profile.onboardingComplete) {
    redirect("/onboarding");
  }

  return profile;
}

/**
 * Require a completed profile with a specific role.
 * Never trust a role value from the browser.
 */
export async function requireRole(role: UserRole): Promise<UserProfile> {
  const profile = await requireCompletedProfile();
  if (profile.role !== role) {
    throw new AuthError("You do not have access to this resource.", 403);
  }
  return profile;
}
