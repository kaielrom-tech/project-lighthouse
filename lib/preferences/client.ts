import {
  DEFAULT_PREFERENCES,
  PREFERENCES_STORAGE_KEY,
  normalizePreferences,
  type UserPreferences,
} from "./types";

export function loadLocalPreferences(): UserPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return normalizePreferences(JSON.parse(raw));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function saveLocalPreferences(prefs: UserPreferences): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  window.dispatchEvent(new Event("lighthouse-preferences"));
}

export async function loadPreferences(): Promise<UserPreferences> {
  const local = loadLocalPreferences();
  try {
    const response = await fetch("/api/preferences");
    if (!response.ok) return local;
    const payload = (await response.json()) as { preferences?: unknown; persisted?: boolean };
    if (!payload.preferences || payload.persisted === false) return local;
    const remote = normalizePreferences(payload.preferences);
    saveLocalPreferences(remote);
    return remote;
  } catch {
    return local;
  }
}

export async function savePreferences(
  patch: Partial<UserPreferences>,
): Promise<UserPreferences> {
  const next = normalizePreferences({ ...loadLocalPreferences(), ...patch });
  saveLocalPreferences(next);
  try {
    await fetch("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
  } catch {
    // Local save still applies when signed out or offline.
  }
  return next;
}
