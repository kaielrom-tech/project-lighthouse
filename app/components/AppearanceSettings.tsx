"use client";

import { useEffect, useState } from "react";
import { loadPreferences, savePreferences } from "@/lib/preferences/client";
import {
  DEFAULT_PREFERENCES,
  type AccentPreference,
  type DashboardWidgetId,
  type ThemePreference,
  type UserPreferences,
} from "@/lib/preferences/types";
import { applyAppearance } from "./PreferencesBoot";
import styles from "../account/account.module.css";

const WIDGET_LABELS: Record<DashboardWidgetId, string> = {
  greeting: "Greeting",
  continue: "Continue studying",
  assignments: "Assignments",
  tasks: "Tasks",
  recent: "Recent materials",
  recommendations: "Recommendations",
  pet: "Pet companion",
};

const HOME_WIDGETS: DashboardWidgetId[] = [
  "greeting",
  "assignments",
  "tasks",
  "recent",
];

export default function AppearanceSettings() {
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    void loadPreferences().then(setPrefs);
  }, []);

  async function update(patch: Partial<UserPreferences>) {
    const next = await savePreferences(patch);
    setPrefs(next);
    applyAppearance(next.theme, next.accent);
    setSaved("Preferences saved.");
  }

  function toggleWidget(id: DashboardWidgetId, visible: boolean) {
    const next = visible
      ? [...prefs.dashboardWidgets.filter((item) => item !== id), id]
      : prefs.dashboardWidgets.filter((item) => item !== id);
    void update({ dashboardWidgets: next });
  }

  return (
    <section className={`${styles.card} ${styles.settingsCard}`}>
      <h2 className={styles.settingsTitle}>Appearance</h2>
      <p className={styles.lead}>
        Theme and accent stay saved on this device, and in your account when you
        are signed in.
      </p>

      <label className={styles.field}>
        <span className={styles.fieldLabel}>Theme</span>
        <select
          className={styles.input}
          value={prefs.theme}
          onChange={(event) =>
            void update({ theme: event.target.value as ThemePreference })
          }
        >
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>

      <label className={styles.field}>
        <span className={styles.fieldLabel}>Accent color</span>
        <select
          className={styles.input}
          value={prefs.accent}
          onChange={(event) =>
            void update({ accent: event.target.value as AccentPreference })
          }
        >
          <option value="blue">Blue</option>
          <option value="teal">Teal</option>
          <option value="violet">Violet</option>
          <option value="amber">Amber</option>
          <option value="rose">Rose</option>
        </select>
      </label>

      <fieldset className={`${styles.field} ${styles.checkGroup}`}>
        <legend className={styles.fieldLabel}>Show on home</legend>
        {HOME_WIDGETS.map((id) => (
          <label key={id} className={styles.checkRow}>
            <input
              type="checkbox"
              checked={prefs.dashboardWidgets.includes(id)}
              onChange={(event) => toggleWidget(id, event.target.checked)}
            />
            {WIDGET_LABELS[id]}
          </label>
        ))}
      </fieldset>

      <label className={styles.checkRow}>
        <input
          type="checkbox"
          checked={!prefs.hiddenFeatures.includes("games")}
          onChange={(event) =>
            void update({
              hiddenFeatures: event.target.checked
                ? prefs.hiddenFeatures.filter((item) => item !== "games")
                : [...prefs.hiddenFeatures, "games"],
            })
          }
        />
        Show Study Games
      </label>

      <label className={styles.checkRow}>
        <input
          type="checkbox"
          checked={prefs.petsEnabled && !prefs.hiddenFeatures.includes("pets")}
          onChange={(event) =>
            void update({
              petsEnabled: event.target.checked,
              hiddenFeatures: event.target.checked
                ? prefs.hiddenFeatures.filter((item) => item !== "pets")
                : [
                    ...prefs.hiddenFeatures.filter((item) => item !== "pets"),
                    "pets",
                  ],
            })
          }
        />
        Show Lighthouse Pets
      </label>

      {saved ? <p className={styles.success}>{saved}</p> : null}
    </section>
  );
}
