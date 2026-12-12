"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UserProfile } from "@/lib/profile/types";
import styles from "./AppHeader.module.css";

type ClassroomNavLinkProps = {
  collapsed?: boolean;
  onNavigate?: () => void;
};

/**
 * Classrooms nav link.
 * Always renders the same <Link> structure so SSR and client hydrate match.
 * Active state comes from usePathname — never from window/sessionStorage on first paint.
 * Role label is refined after mount without unmounting the link.
 */
export default function ClassroomNavLink({
  collapsed = false,
  onNavigate,
}: ClassroomNavLinkProps) {
  const pathname = usePathname();
  const isActive =
    pathname === "/classrooms" || pathname.startsWith("/classrooms/");

  const [label, setLabel] = useState("Classrooms");

  useEffect(() => {
    let cancelled = false;

    async function loadLabel() {
      try {
        const response = await fetch("/api/profile");
        if (!response.ok) {
          return;
        }
        const payload = (await response.json()) as {
          profile: UserProfile | null;
        };
        if (cancelled || !payload.profile?.onboardingComplete) {
          return;
        }
        setLabel(
          payload.profile.role === "teacher" ? "Classrooms" : "My Classrooms",
        );
      } catch {
        // Keep the stable default label.
      }
    }

    void loadLabel();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Link
      href="/classrooms"
      className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
      aria-current={isActive ? "page" : undefined}
      onClick={onNavigate}
    >
      {collapsed ? "Rooms" : label}
    </Link>
  );
}
