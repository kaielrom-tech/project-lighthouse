import type {
  CreateClassroomInput,
  JoinClassroomInput,
  UpdateClassroomInput,
} from "./types";
import { normalizeJoinCode } from "./joinCode";

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const NAME_MIN = 1;
const NAME_MAX = 80;
const DESCRIPTION_MAX = 500;
const SUBJECT_MAX = 60;
const GRADE_MIN = 3;
const GRADE_MAX = 12;

function normalizeText(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/\s+/g, " ");
}

function validateName(value: unknown): ValidationResult<string> {
  const name = normalizeText(value);
  if (name.length < NAME_MIN || name.length > NAME_MAX) {
    return {
      ok: false,
      error: `Classroom name must be between ${NAME_MIN} and ${NAME_MAX} characters.`,
    };
  }
  return { ok: true, data: name };
}

function validateOptionalSubject(
  value: unknown,
): ValidationResult<string | null> {
  if (value == null || value === "") {
    return { ok: true, data: null };
  }
  const subject = normalizeText(value);
  if (subject.length > SUBJECT_MAX) {
    return {
      ok: false,
      error: `Subject must be at most ${SUBJECT_MAX} characters.`,
    };
  }
  return { ok: true, data: subject.length === 0 ? null : subject };
}

function validateOptionalGrade(
  value: unknown,
): ValidationResult<number | null> {
  if (value == null || value === "") {
    return { ok: true, data: null };
  }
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

function validateOptionalDescription(
  value: unknown,
): ValidationResult<string | null> {
  if (value == null || value === "") {
    return { ok: true, data: null };
  }
  const description = normalizeText(value);
  if (description.length > DESCRIPTION_MAX) {
    return {
      ok: false,
      error: `Description must be at most ${DESCRIPTION_MAX} characters.`,
    };
  }
  return { ok: true, data: description.length === 0 ? null : description };
}

export function validateCreateClassroomInput(
  input: unknown,
): ValidationResult<CreateClassroomInput> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid classroom data." };
  }

  const body = input as Record<string, unknown>;
  const nameResult = validateName(body.name);
  if (!nameResult.ok) {
    return nameResult;
  }

  const subjectResult = validateOptionalSubject(body.subject);
  if (!subjectResult.ok) {
    return subjectResult;
  }

  const gradeResult = validateOptionalGrade(body.grade);
  if (!gradeResult.ok) {
    return gradeResult;
  }

  const descriptionResult = validateOptionalDescription(body.description);
  if (!descriptionResult.ok) {
    return descriptionResult;
  }

  return {
    ok: true,
    data: {
      name: nameResult.data,
      subject: subjectResult.data,
      grade: gradeResult.data,
      description: descriptionResult.data,
    },
  };
}

export function validateUpdateClassroomInput(
  input: unknown,
): ValidationResult<UpdateClassroomInput> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid classroom data." };
  }

  const body = input as Record<string, unknown>;
  const patch: UpdateClassroomInput = {};

  if ("name" in body) {
    const nameResult = validateName(body.name);
    if (!nameResult.ok) {
      return nameResult;
    }
    patch.name = nameResult.data;
  }

  if ("subject" in body) {
    const subjectResult = validateOptionalSubject(body.subject);
    if (!subjectResult.ok) {
      return subjectResult;
    }
    patch.subject = subjectResult.data;
  }

  if ("grade" in body) {
    const gradeResult = validateOptionalGrade(body.grade);
    if (!gradeResult.ok) {
      return gradeResult;
    }
    patch.grade = gradeResult.data;
  }

  if ("description" in body) {
    const descriptionResult = validateOptionalDescription(body.description);
    if (!descriptionResult.ok) {
      return descriptionResult;
    }
    patch.description = descriptionResult.data;
  }

  if ("isArchived" in body) {
    if (typeof body.isArchived !== "boolean") {
      return { ok: false, error: "Invalid archive setting." };
    }
    patch.isArchived = body.isArchived;
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "No changes to save." };
  }

  return { ok: true, data: patch };
}

export function validateJoinClassroomInput(
  input: unknown,
): ValidationResult<JoinClassroomInput> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid join code." };
  }

  const body = input as Record<string, unknown>;
  if (typeof body.joinCode !== "string") {
    return { ok: false, error: "Enter a 6-character join code." };
  }

  const joinCode = normalizeJoinCode(body.joinCode);
  if (joinCode.length !== 6) {
    return { ok: false, error: "Join code must be exactly 6 characters." };
  }

  return { ok: true, data: { joinCode } };
}
