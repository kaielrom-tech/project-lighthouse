/**
 * Edge-safe HMAC helpers for the lighthouse_access cookie.
 * Cookie value is an HMAC of a fixed message keyed by LIGHTHOUSE_ACCESS_CODE —
 * not a forgeable boolean flag, and never the plaintext code.
 */

import {
  ACCESS_COOKIE_NAME,
  ACCESS_COOKIE_MAX_AGE,
  ACCESS_TOKEN_MESSAGE,
} from "./constants";

function getAccessCode(): string | null {
  const value = process.env.LIGHTHOUSE_ACCESS_CODE?.trim();
  return value ? value : null;
}

function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

async function hmacSha256Base64Url(
  secret: string,
  message: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message),
  );
  return toBase64Url(signature);
}

/** Expected cookie token for the currently configured access code. */
export async function createAccessToken(): Promise<string | null> {
  const code = getAccessCode();
  if (!code) return null;
  return hmacSha256Base64Url(code, ACCESS_TOKEN_MESSAGE);
}

export async function isValidAccessToken(
  token: string | undefined | null,
): Promise<boolean> {
  if (!token) return false;
  const expected = await createAccessToken();
  if (!expected) return false;
  return timingSafeEqual(token, expected);
}

/** Compare submitted code to env without returning or logging the secret. */
export async function verifySubmittedAccessCode(
  submitted: unknown,
): Promise<boolean> {
  if (typeof submitted !== "string") return false;
  const expected = getAccessCode();
  if (!expected) return false;

  const normalized = submitted.trim();
  // Hash both sides so length differences don't short-circuit as obviously.
  const [submittedDigest, expectedDigest] = await Promise.all([
    hmacSha256Base64Url("lighthouse-compare", normalized),
    hmacSha256Base64Url("lighthouse-compare", expected),
  ]);
  return timingSafeEqual(submittedDigest, expectedDigest);
}

export function isAccessConfigured(): boolean {
  return Boolean(getAccessCode());
}

export function buildAccessCookie(token: string): {
  name: string;
  value: string;
  options: {
    httpOnly: true;
    secure: boolean;
    sameSite: "lax";
    path: "/";
    maxAge: number;
  };
} {
  return {
    name: ACCESS_COOKIE_NAME,
    value: token,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ACCESS_COOKIE_MAX_AGE,
    },
  };
}

export function readAccessCookieValue(
  cookieHeader: string | null,
): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === ACCESS_COOKIE_NAME) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

/** Only allow same-origin relative paths for post-gate redirects. */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  if (value.startsWith("/access")) return "/";
  return value;
}
