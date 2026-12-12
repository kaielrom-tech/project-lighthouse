import "server-only";

import { getCurrentUserProfile } from "@/lib/profile/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import {
  DEFAULT_PREFERENCES,
  normalizePreferences,
  type UserPreferences,
} from "./types";

type PrefRow = {
  response_length: string;
  tutoring_style: string;
  theme: string;
  accent: string;
  hidden_features: unknown;
  dashboard_widgets: unknown;
  pets_enabled: boolean;
};

function fromRow(row: PrefRow): UserPreferences {
  return normalizePreferences({
    responseLength: row.response_length,
    tutoringStyle: row.tutoring_style,
    theme: row.theme,
    accent: row.accent,
    hiddenFeatures: row.hidden_features,
    dashboardWidgets: row.dashboard_widgets,
    petsEnabled: row.pets_enabled,
  });
}

export async function getPreferencesForCurrentUser(): Promise<UserPreferences | null> {
  const profile = await getCurrentUserProfile();
  if (!profile) return null;
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("user_preferences")
    .select(
      "response_length, tutoring_style, theme, accent, hidden_features, dashboard_widgets, pets_enabled",
    )
    .eq("profile_id", profile.id)
    .maybeSingle();

  if (error) {
    console.error("[preferences] load failed", { code: error.code });
    return DEFAULT_PREFERENCES;
  }
  if (!data) return DEFAULT_PREFERENCES;
  return fromRow(data as PrefRow);
}

export async function savePreferencesForCurrentUser(
  input: unknown,
): Promise<UserPreferences | null> {
  const profile = await getCurrentUserProfile();
  if (!profile || !profile.onboardingComplete) return null;
  const prefs = normalizePreferences(input);
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("user_preferences").upsert({
    profile_id: profile.id,
    response_length: prefs.responseLength,
    tutoring_style: prefs.tutoringStyle,
    theme: prefs.theme,
    accent: prefs.accent,
    hidden_features: prefs.hiddenFeatures,
    dashboard_widgets: prefs.dashboardWidgets,
    pets_enabled: prefs.petsEnabled,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("[preferences] save failed", { code: error.code });
    return prefs;
  }
  return prefs;
}
