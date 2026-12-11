import type {
  CreateProfileInput,
  UpdateProfileInput,
  UserRole,
} from "./types";
import { isUserRole } from "./map";

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const DISPLAY_NAME_MIN = 1;
const DISPLAY_NAME_MAX = 60;
const SCHOOL_NAME_MAX = 120;
const GRADE_MIN = 3;
const GRADE_MAX = 12;

function normalizeText(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/\s+/g, " ");
}

function validateDisplayName(value: unknown): ValidationResult<string> {
  const displayName = normalizeText(value);
  if (
    displayName.length < DISPLAY_NAME_MIN ||
    displayName.length > DISPLAY_NAME_MAX
  ) {
    return {
      ok: false,
      error: `Display name must be between ${DISPLAY_NAME_MIN} and ${DISPLAY_NAME_MAX} characters.`,
    };
  }
  return { ok: true, data: displayName };
}

function validateGrade(value: unknown): ValidationResult<number> {
  const grade =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;

  if (
    !Number.isInteger(grade) ||
    grade < GRADE_MIN ||
    grade > GRADE_MAX
  ) {
    return {
      ok: false,
      error: `Grade must be a whole number from ${GRADE_MIN} to ${GRADE_MAX}.`,
    };
  }

  return { ok: true, data: grade };
}

function validateSchoolName(
  value: unknown,
): ValidationResult<string | null> {
  if (value == null || value === "") {
    return { ok: true, data: null };
  }

  const schoolName = normalizeText(value);
  if (schoolName.length > SCHOOL_NAME_MAX) {
    return {
      ok: false,
      error: `School name must be at most ${SCHOOL_NAME_MAX} characters.`,
    };
  }

  return { ok: true, data: schoolName.length === 0 ? null : schoolName };
}

/**
 * Validate onboarding payload from the browser.
 * Role must be student|teacher only — never trust arbitrary values.
 */
export function validateCreateProfileInput(
  input: unknown,
): ValidationResult<CreateProfileInput> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid profile data." };
  }

  const body = input as Record<string, unknown>;
  if (!isUserRole(body.role)) {
    return { ok: false, error: "Choose Student or Teacher to continue." };
  }

  const displayNameResult = validateDisplayName(body.displayName);
  if (!displayNameResult.ok) {
    return displayNameResult;
  }

  if (body.role === "student") {
    const gradeResult = validateGrade(body.grade);
    if (!gradeResult.ok) {
      return gradeResult;
    }

    return {
      ok: true,
      data: {
        role: "student",
        displayName: displayNameResult.data,
        grade: gradeResult.data,
      },
    };
  }

  const schoolResult = validateSchoolName(body.schoolName);
  if (!schoolResult.ok) {
    return schoolResult;
  }

  return {
    ok: true,
    data: {
      role: "teacher",
      displayName: displayNameResult.data,
      schoolName: schoolResult.data,
    },
  };
}

/**
 * Validate account settings updates. Role cannot be changed here.
 */
export function validateUpdateProfileInput(
  role: UserRole,
  input: unknown,
): ValidationResult<UpdateProfileInput> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid profile data." };
  }

  const body = input as Record<string, unknown>;
  const displayNameResult = validateDisplayName(body.displayName);
  if (!displayNameResult.ok) {
    return displayNameResult;
  }

  if (role === "student") {
    const gradeResult = validateGrade(body.grade);
    if (!gradeResult.ok) {
      return gradeResult;
    }

    return {
      ok: true,
      data: {
        displayName: displayNameResult.data,
        grade: gradeResult.data,
      },
    };
  }

  const schoolResult = validateSchoolName(body.schoolName);
  if (!schoolResult.ok) {
    return schoolResult;
  }

  return {
    ok: true,
    data: {
      displayName: displayNameResult.data,
      schoolName: schoolResult.data,
    },
  };
}
