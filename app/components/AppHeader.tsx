"use client";

import {
  SignInButton,
  SignUpButton,
  UserButton,
} from "@clerk/nextjs";
import { Show } from "@clerk/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import ProfileSummary from "./ProfileSummary";
import ClassroomNavLink from "./ClassroomNavLink";
import { loadPreferences } from "@/lib/preferences/client";
import styles from "./AppHeader.module.css";

export type AppArea = "tutor" | "study" | "coach" | "games" | "pets";

type AppHeaderProps = {
  activeArea?: AppArea;
  onNavigate?: (area: AppArea) => void;
  pageTitle?: string;
  children: React.ReactNode;
};

function LighthouseIcon() {
  return (
    <svg viewBox="0 0 32 32" width="20" height="20" fill="none" aria-hidden="true">
      <path
        d="M16 3v4M16 7l-5 4h10l-5-4Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M13 11v10h6V11" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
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

function SettingsIcon() {
  return (
    <svg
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
  onClick?: () => void;
};

function NavItem({ area, label, isActive, isHome, onNavigate, onClick }: NavItemProps) {
  const className = `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`;
  if (isHome && onNavigate) {
    return (
      <button
        type="button"
        className={className}
        aria-current={isActive ? "page" : undefined}
        onClick={() => {
          onNavigate(area);
          onClick?.();
        }}
      >
        {label}
      </button>
    );
  }
  return (
    <Link
      href={`/?area=${area}`}
      className={className}
      aria-current={isActive ? "page" : undefined}
      onClick={onClick}
    >
      {label}
    </Link>
  );
}

const AREA_TITLES: Record<AppArea, string> = {
  tutor: "AI Tutor",
  study: "Study Tools",
  coach: "Personal Coach",
  games: "Study Games",
  pets: "My Pet",
};

export default function AppHeader({
  activeArea = "tutor",
  onNavigate,
  pageTitle,
  children,
}: AppHeaderProps) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [hiddenFeatures, setHiddenFeatures] = useState<string[]>([]);
  const [petsEnabled, setPetsEnabled] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const showGames = !hiddenFeatures.includes("games");
  const showPets = petsEnabled && !hiddenFeatures.includes("pets");
  const title =
    pageTitle ??
    (pathname.startsWith("/classrooms")
      ? "Classrooms"
      : pathname.startsWith("/account")
        ? "Settings"
        : isHome
          ? AREA_TITLES[activeArea]
          : "Project Lighthouse");

  useEffect(() => {
    function refresh() {
      void loadPreferences().then((prefs) => {
        setHiddenFeatures(prefs.hiddenFeatures);
        setPetsEnabled(prefs.petsEnabled);
      });
    }
    refresh();
    window.addEventListener("lighthouse-preferences", refresh);
    return () => window.removeEventListener("lighthouse-preferences", refresh);
  }, []);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem("project-lighthouse.sidebar-collapsed") === "1");
    } catch {
      // Ignore.
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((value) => {
      const next = !value;
      try {
        window.localStorage.setItem(
          "project-lighthouse.sidebar-collapsed",
          next ? "1" : "0",
        );
      } catch {
        // Ignore.
      }
      return next;
    });
  }

  const sidebar = (
    <>
      <div className={styles.brandBlock}>
        <Link className={styles.brand} href="/" onClick={() => setMobileOpen(false)}>
          <span className={styles.brandIcon}>
            <LighthouseIcon />
          </span>
          {!collapsed ? <span className={styles.brandName}>Lighthouse</span> : null}
        </Link>
        <button
          type="button"
          className={styles.collapseButton}
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? "»" : "«"}
        </button>
      </div>

      <nav className={styles.nav} aria-label="Main">
        <p className={styles.navGroupLabel}>{!collapsed ? "Learn" : ""}</p>
        <NavItem
          area="tutor"
          label={collapsed ? "Tutor" : "AI Tutor"}
          isActive={isHome && activeArea === "tutor"}
          isHome={isHome}
          onNavigate={onNavigate}
          onClick={() => setMobileOpen(false)}
        />
        <NavItem
          area="study"
          label={collapsed ? "Study" : "Study Tools"}
          isActive={isHome && activeArea === "study"}
          isHome={isHome}
          onNavigate={onNavigate}
          onClick={() => setMobileOpen(false)}
        />
        {showGames ? (
          <NavItem
            area="games"
            label={collapsed ? "Games" : "Study Games"}
            isActive={isHome && activeArea === "games"}
            isHome={isHome}
            onNavigate={onNavigate}
            onClick={() => setMobileOpen(false)}
          />
        ) : null}

        <p className={styles.navGroupLabel}>{!collapsed ? "Organize" : ""}</p>
        <NavItem
          area="coach"
          label={collapsed ? "Coach" : "Personal Coach"}
          isActive={isHome && activeArea === "coach"}
          isHome={isHome}
          onNavigate={onNavigate}
          onClick={() => setMobileOpen(false)}
        />
        <Show when="signed-in">
          <ClassroomNavLink collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
        </Show>

        <p className={styles.navGroupLabel}>{!collapsed ? "Personal" : ""}</p>
        {showPets ? (
          <NavItem
            area="pets"
            label={collapsed ? "Pet" : "My Pet"}
            isActive={isHome && activeArea === "pets"}
            isHome={isHome}
            onNavigate={onNavigate}
            onClick={() => setMobileOpen(false)}
          />
        ) : null}
        <Link
          href="/account"
          className={`${styles.navLink} ${pathname.startsWith("/account") ? styles.navLinkActive : ""}`}
          onClick={() => setMobileOpen(false)}
        >
          {collapsed ? "Account" : "Settings"}
        </Link>
      </nav>

      <div className={styles.sidebarFooter}>
        <div className={styles.authControls} aria-label="Account">
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button type="button" className={styles.signInButton}>
                Sign In
              </button>
            </SignInButton>
            {!collapsed ? (
              <SignUpButton mode="modal">
                <button type="button" className={styles.signUpButton}>
                  Create Account
                </button>
              </SignUpButton>
            ) : null}
          </Show>
          <Show when="signed-in">
            {!collapsed ? <ProfileSummary /> : null}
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
    </>
  );

  return (
    <div
      className={`${styles.shell} ${collapsed ? styles.shellCollapsed : ""} ${
        mobileOpen ? styles.shellMobileOpen : ""
      }`}
    >
      <aside className={styles.sidebar} aria-label="Application">
        {sidebar}
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          className={styles.backdrop}
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <div className={styles.mainColumn}>
        <header className={styles.topbar}>
          <div className={styles.topbarStart}>
            <button
              type="button"
              className={styles.menuButton}
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              Menu
            </button>
            <div>
              <p className={styles.eyebrow}>Project Lighthouse</p>
              <h1 className={styles.pageTitle}>{title}</h1>
            </div>
          </div>
          <div className={styles.topbarEnd}>
            <Show when="signed-out">
              <SignInButton mode="modal">
                <button type="button" className={styles.signInButton}>
                  Sign In
                </button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: styles.userAvatar,
                  },
                }}
              />
            </Show>
          </div>
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
