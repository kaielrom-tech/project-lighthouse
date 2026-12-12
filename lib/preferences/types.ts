export type ResponseLength = "quick" | "balanced" | "detailed";
export type TutoringStyle = "conversation" | "explanation";
export type ThemePreference = "light" | "dark" | "system";
export type AccentPreference =
  | "blue"
  | "teal"
  | "violet"
  | "amber"
  | "rose";

export type DashboardWidgetId =
  | "greeting"
  | "continue"
  | "assignments"
  | "tasks"
  | "recent"
  | "recommendations"
  | "pet";

export type UserPreferences = {
  responseLength: ResponseLength;
  tutoringStyle: TutoringStyle;
  theme: ThemePreference;
  accent: AccentPreference;
  hiddenFeatures: string[];
  dashboardWidgets: DashboardWidgetId[];
  petsEnabled: boolean;
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  responseLength: "balanced",
  tutoringStyle: "explanation",
  theme: "system",
  accent: "blue",
  hiddenFeatures: [],
  dashboardWidgets: [
    "greeting",
    "continue",
    "assignments",
    "tasks",
    "recent",
    "recommendations",
    "pet",
  ],
  petsEnabled: true,
};

export const PREFERENCES_STORAGE_KEY = "project-lighthouse.preferences.v1";

export function isResponseLength(value: unknown): value is ResponseLength {
  return value === "quick" || value === "balanced" || value === "detailed";
}

export function isTutoringStyle(value: unknown): value is TutoringStyle {
  return value === "conversation" || value === "explanation";
}

export function normalizePreferences(value: unknown): UserPreferences {
  const raw =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const theme =
    raw.theme === "light" || raw.theme === "dark" || raw.theme === "system"
      ? raw.theme
      : DEFAULT_PREFERENCES.theme;
  const accent =
    raw.accent === "blue" ||
    raw.accent === "teal" ||
    raw.accent === "violet" ||
    raw.accent === "amber" ||
    raw.accent === "rose"
      ? raw.accent
      : DEFAULT_PREFERENCES.accent;
  const widgets = Array.isArray(raw.dashboardWidgets)
    ? raw.dashboardWidgets.filter(
        (item): item is DashboardWidgetId =>
          item === "greeting" ||
          item === "continue" ||
          item === "assignments" ||
          item === "tasks" ||
          item === "recent" ||
          item === "recommendations" ||
          item === "pet",
      )
    : DEFAULT_PREFERENCES.dashboardWidgets;

  return {
    responseLength: isResponseLength(raw.responseLength)
      ? raw.responseLength
      : "balanced",
    tutoringStyle: isTutoringStyle(raw.tutoringStyle)
      ? raw.tutoringStyle
      : "explanation",
    theme,
    accent,
    hiddenFeatures: Array.isArray(raw.hiddenFeatures)
      ? raw.hiddenFeatures.filter((item): item is string => typeof item === "string").slice(0, 20)
      : [],
    dashboardWidgets:
      widgets.length > 0 ? widgets : DEFAULT_PREFERENCES.dashboardWidgets,
    petsEnabled: raw.petsEnabled !== false,
  };
}

export function responseLengthBudget(length: ResponseLength): number {
  if (length === "quick") return 180;
  if (length === "detailed") return 1800;
  return 700;
}

export function responseLengthInstructions(length: ResponseLength): string {
  if (length === "quick") {
    return "Response length: QUICK. Give a direct answer first. Use one short paragraph or a few concise points. Do not add an introduction, optional headings, or a follow-up question. Add extra detail only when it is required for accuracy.";
  }
  if (length === "detailed") {
    return "Response length: DETAILED. Write a thorough educational explanation that is clearly longer and more complete than a balanced answer. Include the core idea, step-by-step reasoning, a concrete example, why the idea works, and one common mistake or application. Use clear sections. Do not pad with filler.";
  }
  return "Response length: BALANCED. Give a moderate explanation with the supporting details needed to understand the idea. Include an example when it helps. Keep it suitable for a typical school question, shorter than a detailed explanation.";
}

export function tutoringStyleInstructions(style: TutoringStyle): string {
  if (style === "conversation") {
    return "Tutoring style: CONVERSATION MODE. Teach through interactive back-and-forth. Ask one relevant question when it helps, check understanding, and adapt to the student's responses. Help the student discover the idea without unnecessarily withholding information. If the student asks for the answer directly, provide it with explanation.";
  }
  return "Tutoring style: EXPLANATION MODE. Be direct and instructional. Provide organized explanations and answer the question clearly. Do not turn every answer into a conversation or quiz. A short optional check is allowed only when it helps review.";
}
