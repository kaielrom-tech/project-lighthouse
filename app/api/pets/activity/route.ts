import { NextResponse } from "next/server";
import { getCurrentUserProfile } from "@/lib/profile/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ALLOWED = new Set(["study", "quiz", "game", "review", "assignment", "tutor"]);

export async function POST(request: Request) {
  const profile = await getCurrentUserProfile();
  if (!profile) return NextResponse.json({ ok: true, persisted: false });

  let body: { activityKey?: string; amount?: number };
  try {
    body = (await request.json()) as { activityKey?: string; amount?: number };
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const activityKey = ALLOWED.has(body.activityKey ?? "") ? body.activityKey! : "study";
  const amount = Math.max(1, Math.min(20, Math.round(Number(body.amount) || 8)));

  const supabase = getSupabaseAdmin();
  const since = new Date(Date.now() - 60_000).toISOString();
  const recent = await supabase
    .from("lighthouse_pet_events")
    .select("id")
    .eq("profile_id", profile.id)
    .eq("activity_key", activityKey)
    .gte("created_at", since)
    .limit(1);
  if ((recent.data ?? []).length > 0) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const { data: existing } = await supabase
    .from("lighthouse_pets")
    .select("xp, level, species, name, accessory, environment")
    .eq("profile_id", profile.id)
    .maybeSingle();

  const xp = (existing?.xp ?? 0) + amount;
  const level = Math.max(1, Math.floor(xp / 40) + 1);
  await supabase.from("lighthouse_pets").upsert({
    profile_id: profile.id,
    species: existing?.species ?? "owl",
    name: existing?.name ?? "Lumen",
    accessory: existing?.accessory ?? "none",
    environment: existing?.environment ?? "study",
    xp,
    level,
    updated_at: new Date().toISOString(),
  });
  await supabase.from("lighthouse_pet_events").insert({
    profile_id: profile.id,
    activity_key: activityKey,
    xp_awarded: amount,
  });
  return NextResponse.json({ ok: true, xp, level });
}
