import "server-only";

/**
 * Shared configuration helpers for server-side Supabase access.
 * Never log secret values.
 */

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupabaseConfigError";
  }
}

export function getSupabaseUrl(): string {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!value) {
    throw new SupabaseConfigError(
      "Missing NEXT_PUBLIC_SUPABASE_URL. Add your Supabase project URL to .env.local (Project Settings → API).",
    );
  }
  return value;
}

export function getSupabaseServiceRoleKey(): string {
  const value =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim();

  if (!value) {
    throw new SupabaseConfigError(
      "Missing SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY). Add it to .env.local.",
    );
  }

  return value;
}
