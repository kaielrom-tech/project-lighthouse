import {
  getClerkUserId,
  getCurrentUserProfile,
  ProfileUnavailableError,
} from "@/lib/profile/auth";
import { SupabaseConfigError } from "@/lib/supabase/config";
import { redirect } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import SetupNotice from "../components/SetupNotice";
import OnboardingForm from "./OnboardingForm";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const userId = await getClerkUserId();

  if (!userId) {
    redirect("/");
  }

  try {
    const profile = await getCurrentUserProfile();
    if (profile?.onboardingComplete) {
      redirect("/");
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

  return <OnboardingForm />;
}
