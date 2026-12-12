import { NextResponse } from "next/server";
import { getCurrentUserProfile } from "@/lib/profile/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const profile = await getCurrentUserProfile();
  if (!profile) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  let body: { score?: number; maxScore?: number };
  try {
    body = (await request.json()) as { score?: number; maxScore?: number };
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const supabase = getSupabaseAdmin();
  const { data: game } = await supabase
    .from("study_games")
    .select("id")
    .eq("id", id)
    .eq("profile_id", profile.id)
    .maybeSingle();
  if (!game) return NextResponse.json({ error: "Game not found." }, { status: 404 });

  const { data: existing } = await supabase
    .from("study_game_progress")
    .select("plays")
    .eq("game_id", id)
    .eq("profile_id", profile.id)
    .maybeSingle();

  const score = Math.max(0, Math.min(1000, Number(body.score) || 0));
  const maxScore = Math.max(0, Math.min(1000, Number(body.maxScore) || 0));
  await supabase.from("study_game_progress").upsert({
    game_id: id,
    profile_id: profile.id,
    score,
    max_score: maxScore,
    completed: true,
    plays: (existing?.plays ?? 0) + 1,
    updated_at: new Date().toISOString(),
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const profile = await getCurrentUserProfile();
  if (!profile) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  const supabase = getSupabaseAdmin();
  await supabase.from("study_games").delete().eq("id", id).eq("profile_id", profile.id);
  return NextResponse.json({ ok: true });
}
