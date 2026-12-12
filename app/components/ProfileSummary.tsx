"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { formatProfileLabel } from "@/lib/profile/map";
import type { UserProfile } from "@/lib/profile/types";
import styles from "./AppHeader.module.css";

const LABEL_STORAGE_KEY = "lighthouse.profileSummaryLabel";

function readCachedLabel(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return sessionStorage.getItem(LABEL_STORAGE_KEY);
}

export default function ProfileSummary() {
  const { isSignedIn, isLoaded } = useAuth();
  // Start empty so server HTML and the first client render match.
  // sessionStorage is read only after mount.
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    const cached = readCachedLabel();
    if (cached) setLabel(cached);
  }, []);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      setLabel(null);
      return;
    }

    let cancelled = false;

    async function loadProfile() {
      try {
        const response = await fetch("/api/profile");
        if (!response.ok) {
          return;
        }
        const payload = (await response.json()) as {
          profile: UserProfile | null;
        };
        if (cancelled) {
          return;
        }
        if (payload.profile?.onboardingComplete) {
          const nextLabel = formatProfileLabel(payload.profile);
          sessionStorage.setItem(LABEL_STORAGE_KEY, nextLabel);
          setLabel(nextLabel);
        } else {
          setLabel(null);
        }
      } catch {
        if (!cancelled && !readCachedLabel()) {
          setLabel(null);
        }
      }
    }

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn]);

  if (!label) {
    return null;
  }

  return <span className={styles.profileLabel}>{label}</span>;
}
