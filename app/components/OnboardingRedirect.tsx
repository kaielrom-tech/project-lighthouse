"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { usePathname, useRouter } from "next/navigation";
import type { UserProfile } from "@/lib/profile/types";

/**
 * After Clerk sign-in without a full page reload, send users to onboarding
 * when they do not yet have a completed Lighthouse profile.
 */
export default function OnboardingRedirect() {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoaded || !isSignedIn || pathname === "/onboarding") {
      return;
    }

    let cancelled = false;

    async function checkProfile() {
      try {
        const response = await fetch("/api/profile");
        if (!response.ok || cancelled) {
          return;
        }

        const payload = (await response.json()) as {
          profile: UserProfile | null;
        };

        if (
          !cancelled &&
          (!payload.profile || !payload.profile.onboardingComplete)
        ) {
          router.replace("/onboarding");
        }
      } catch {
        // Server page or SetupNotice handles hard failures.
      }
    }

    void checkProfile();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, pathname, router]);

  return null;
}
