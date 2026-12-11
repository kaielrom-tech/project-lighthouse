"use client";

import {
  SignInButton,
  SignUpButton,
  UserButton,
} from "@clerk/nextjs";
import { Show } from "@clerk/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ProfileSummary from "./ProfileSummary";
import ClassroomNavLink from "./ClassroomNavLink";
import styles from "./AppHeader.module.css";

export type AppArea = "tutor" | "study" | "coach";

type AppHeaderProps = {
  activeArea?: AppArea;
  onNavigate?: (area: AppArea) => void;
  children: React.ReactNode;
};

function LighthouseIcon() {
  return (
    <svg viewBox="0 0 32 32" width="22" height="22" fill="none" aria-hidden="true">
      <path
        d="M16 3v4M16 7l-5 4h10l-5-4Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M13 11v10h6V11"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M10 21h12M8 25h16M11 21v4M21 21v4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="16" cy="5" r="1.4" fill="currentColor" />
    </svg>
  );
}

function CompassIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M14.8 9.2 13 13l-3.8 1.8L11 11l3.8-1.8Z"
        fill="currentColor"
      />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="16"
      height="16"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
    </svg>
  );
}

type NavItemProps = {
  area: AppArea;
  label: string;
  isActive: boolean;
  isHome: boolean;
  onNavigate?: (area: AppArea) => void;
  children?: React.ReactNode;
};

function NavItem({
  area,
  label,
  isActive,
  isHome,
  onNavigate,
  children,
}: NavItemProps) {
  const className = `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`;

  if (isHome && onNavigate) {
    return (
      <button
        type="button"
        className={className}
        aria-current={isActive ? "page" : undefined}
        onClick={() => onNavigate(area)}
      >
        {children ?? label}
      </button>
    );
  }

  return (
    <Link
      href={`/?area=${area}`}
      className={className}
      aria-current={isActive ? "page" : undefined}
    >
      {children ?? label}
    </Link>
  );
}

export default function AppHeader({
  activeArea = "tutor",
  onNavigate,
  children,
}: AppHeaderProps) {
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">
          <span className={styles.brandIcon}>
            <LighthouseIcon />
          </span>
          <span className={styles.brandName}>Project Lighthouse</span>
        </Link>

        <div className={styles.headerEnd}>
          <nav className={styles.nav} aria-label="Main">
            <NavItem
              area="tutor"
              label="Tutor"
              isActive={isHome && activeArea === "tutor"}
              isHome={isHome}
              onNavigate={onNavigate}
            />
            <NavItem
              area="study"
              label="Study Tools"
              isActive={isHome && activeArea === "study"}
              isHome={isHome}
              onNavigate={onNavigate}
            />
            <NavItem
              area="coach"
              label="Personal Coach"
              isActive={isHome && activeArea === "coach"}
              isHome={isHome}
              onNavigate={onNavigate}
            >
              <span className={styles.navLinkInner}>
                <CompassIcon />
                <span>Personal Coach</span>
              </span>
            </NavItem>
            <Show when="signed-in">
              <ClassroomNavLink />
            </Show>
          </nav>

          <div className={styles.authControls} aria-label="Account">
            <Show when="signed-out">
              <SignInButton mode="modal">
                <button type="button" className={styles.signInButton}>
                  Sign In
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button type="button" className={styles.signUpButton}>
                  Create Account
                </button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <ProfileSummary />
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: styles.userAvatar,
                  },
                }}
              >
                <UserButton.MenuItems>
                  <UserButton.Link
                    label="Profile settings"
                    labelIcon={<SettingsIcon />}
                    href="/account"
                  />
                </UserButton.MenuItems>
              </UserButton>
            </Show>
          </div>
        </div>
      </header>

      <main className={styles.content}>{children}</main>
    </div>
  );
}
