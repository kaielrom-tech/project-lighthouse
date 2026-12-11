import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase/server";

/** Avoid 0/O, 1/I/L for readability. */
const JOIN_CODE_CHARSET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const JOIN_CODE_LENGTH = 6;

export function generateJoinCode(): string {
  let code = "";
  for (let i = 0; i < JOIN_CODE_LENGTH; i += 1) {
    const index = Math.floor(Math.random() * JOIN_CODE_CHARSET.length);
    code += JOIN_CODE_CHARSET[index];
  }
  return code;
}

export function normalizeJoinCode(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export async function generateUniqueJoinCode(): Promise<string> {
  const supabase = getSupabaseAdmin();

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = generateJoinCode();
    const { data } = await supabase
      .from("classrooms")
      .select("id")
      .eq("join_code", code)
      .maybeSingle();

    if (!data) {
      return code;
    }
  }

  throw new Error("Unable to generate a unique join code.");
}
