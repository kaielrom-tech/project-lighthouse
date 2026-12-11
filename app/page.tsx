import { Suspense } from "react";
import {
  getClerkUserId,
  getCurrentUserProfile,
  ProfileUnavailableError,
} from "@/lib/profile/auth";
import { SupabaseConfigError } from "@/lib/supabase/config";
import { redirect } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import AppHeader from "./components/AppHeader";
import SetupNotice from "./components/SetupNotice";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

function HomeLoading() {
  return (
    <AppHeader>
      <p style={{ color: "var(--color-muted)" }}>Loading…</p>
    </AppHeader>
  );
}

/**
 * Signed-in users without a completed profile go to onboarding.
 * Signed-out users keep full access to the existing app.
 */
export default async function HomePage() {
  const userId = await getClerkUserId();

  if (userId) {
    try {
      const profile = await getCurrentUserProfile();
      if (!profile || !profile.onboardingComplete) {
        redirect("/onboarding");
      }
    } catch (error) {
      if (isRedirectError(error)) {
        throw error;
      }
      if (error instanceof SupabaseConfigError) {
        return (
          <SetupNotice
            title="Supabase is not configured yet"
            message={error.message}
          />
        );
      }
      if (error instanceof ProfileUnavailableError) {
        return (
          <SetupNotice
            title="Profile service unavailable"
            message={error.message}
          />
        );
      }
      throw error;
    }
  }

  return (
    <Suspense fallback={<HomeLoading />}>
      <HomeClient />
    </Suspense>
  );
}
