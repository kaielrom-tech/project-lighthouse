import { NextResponse } from "next/server";
import { getCurrentUserProfile } from "@/lib/profile/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { validateGameDefinition } from "@/lib/games/validate";

export const dynamic = "force-dynamic";

export async function GET() {
  const profile = await getCurrentUserProfile();
  if (!profile) return NextResponse.json({ games: [], persisted: false });
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("study_games")
    .select("id, title, game_type, difficulty, definition, created_at, updated_at")
    .eq("profile_id", profile.id)
    .order("updated_at", { ascending: false })
    .limit(40);
  if (error) {
    return NextResponse.json({ games: [], persisted: false });
  }
  const progress = await supabase
    .from("study_game_progress")
    .select("game_id, score, max_score, plays")
    .eq("profile_id", profile.id);
  const progressMap = new Map(
    (progress.data ?? []).map(
      (row: { game_id: string; score: number; max_score: number; plays: number }) => [
        row.game_id,
        row,
      ],
    ),
  );
  return NextResponse.json({
    persisted: true,
    games: (data ?? []).map(
      (row: {
        id: string;
        title: string;
        game_type: string;
        difficulty: string;
        definition: unknown;
        created_at: string;
        updated_at: string;
      }) => ({
        id: row.id,
        title: row.title,
        gameType: row.game_type,
        difficulty: row.difficulty,
        definition: row.definition,
        score: progressMap.get(row.id)?.score ?? 0,
        maxScore: progressMap.get(row.id)?.max_score ?? 0,
        plays: progressMap.get(row.id)?.plays ?? 0,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    ),
  });
}

export async function POST(request: Request) {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return NextResponse.json({ error: "Sign in to save games to your account." }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const definition = validateGameDefinition(
    body && typeof body === "object" ? (body as { definition?: unknown }).definition : null,
  );
  if (!definition) {
    return NextResponse.json({ error: "That game definition is not valid." }, { status: 400 });
  }
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("study_games")
    .insert({
      profile_id: profile.id,
      title: definition.title,
      game_type: definition.type,
      difficulty: definition.difficulty,
      definition,
    })
    .select("id, title, game_type, difficulty, definition, created_at, updated_at")
    .single();
  if (error || !data) {
    return NextResponse.json(
      { error: "Could not save this game. Apply the study games migration if needed." },
      { status: 503 },
    );
  }
  return NextResponse.json({ game: data }, { status: 201 });
}
