/**
 * Safe server diagnostics — never logs secret values.
 */

type SafeDiagInput = {
  route: string;
  error: unknown;
};

function envPresence(name: string): "PRESENT" | "MISSING" {
  const value = process.env[name]?.trim();
  return value ? "PRESENT" : "MISSING";
}

export function logSafeServerError({ route, error }: SafeDiagInput): void {
  const err = error instanceof Error ? error : new Error(String(error));
  const cause =
    err.cause instanceof Error
      ? { name: err.cause.name, message: err.cause.message.slice(0, 200) }
      : err.cause != null
        ? { message: String(err.cause).slice(0, 200) }
        : undefined;

  const supabaseCode =
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
      ? (error as { code: string }).code
      : undefined;

  console.error("[api-error]", {
    route,
    name: err.name,
    message: err.message.slice(0, 300),
    supabaseCode,
    cause,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: envPresence("NEXT_PUBLIC_SUPABASE_URL"),
      SUPABASE_SERVICE_ROLE_KEY: envPresence("SUPABASE_SERVICE_ROLE_KEY"),
      SUPABASE_SECRET_KEY: envPresence("SUPABASE_SECRET_KEY"),
      CLERK_SECRET_KEY: envPresence("CLERK_SECRET_KEY"),
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: envPresence(
        "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
      ),
    },
  });
}
