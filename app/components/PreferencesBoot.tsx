"use client";

import { useEffect } from "react";
import { loadPreferences } from "@/lib/preferences/client";
import type { AccentPreference, ThemePreference } from "@/lib/preferences/types";

function resolveTheme(theme: ThemePreference): "light" | "dark" {
  if (theme === "light" || theme === "dark") return theme;
  if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

export function applyAppearance(theme: ThemePreference, accent: AccentPreference) {
  const resolved = resolveTheme(theme);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.accent = accent;
}

export default function PreferencesBoot() {
  useEffect(() => {
    void loadPreferences().then((prefs) => {
      applyAppearance(prefs.theme, prefs.accent);
    });
    const onChange = () => {
      void loadPreferences().then((prefs) => {
        applyAppearance(prefs.theme, prefs.accent);
      });
    };
    window.addEventListener("lighthouse-preferences", onChange);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", onChange);
    return () => {
      window.removeEventListener("lighthouse-preferences", onChange);
      media.removeEventListener("change", onChange);
    };
  }, []);
  return null;
}
