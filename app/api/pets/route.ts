import { NextResponse } from "next/server";
import { getCurrentUserProfile } from "@/lib/profile/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const SPECIES = new Set([
  "dog",
  "cat",
  "fox",
  "rabbit",
  "panda",
  "penguin",
  "turtle",
  "owl",
  "otter",
  "axolotl",
  "red-panda",
  "dragon",
  "capybara",
  "raccoon",
  "frog",
  "hamster",
]);
const ACCESSORIES = new Set(["none", "scarf", "glasses", "hat", "badge"]);
const ENVIRONMENTS = new Set([
  "study",
  "garden",
  "night",
  "library",
  "bedroom",
  "forest",
  "beach",
  "snow",
  "aquarium",
  "fantasy",
]);

function publicPet(row: {
  species: string;
  name: string;
  xp: number;
  level: number;
  accessory: string;
  environment: string;
  state?: Record<string, unknown> | null;
}) {
  const state = row.state && typeof row.state === "object" ? row.state : {};
  return {
    species: row.species,
    name: row.name,
    xp: row.xp,
    level: row.level,
    accessory: row.accessory,
    environment: row.environment,
    adopted: true,
    ...state,
  };
}

export async function GET() {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return NextResponse.json({ pet: null, persisted: false });
  }
  const supabase = getSupabaseAdmin();
  const withState = await supabase
    .from("lighthouse_pets")
    .select("species, name, xp, level, accessory, environment, state")
    .eq("profile_id", profile.id)
    .maybeSingle();
  const data = withState.error
    ? (
        await supabase
          .from("lighthouse_pets")
          .select("species, name, xp, level, accessory, environment")
          .eq("profile_id", profile.id)
          .maybeSingle()
      ).data
    : withState.data;
  if (!data) {
    return NextResponse.json({ pet: null, persisted: true });
  }
  return NextResponse.json({ pet: publicPet(data as Parameters<typeof publicPet>[0]), persisted: true });
}

export async function PATCH(request: Request) {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return NextResponse.json({ error: "Sign in to save your pet." }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const species = typeof body.species === "string" && SPECIES.has(body.species) ? body.species : "owl";
  const name =
    typeof body.name === "string" && body.name.trim()
      ? body.name.trim().slice(0, 24)
      : "Lumen";
  const accessory =
    typeof body.accessory === "string" && ACCESSORIES.has(body.accessory)
      ? body.accessory
      : "none";
  const environment =
    typeof body.environment === "string" && ENVIRONMENTS.has(body.environment)
      ? body.environment
      : "bedroom";

  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("lighthouse_pets")
    .select("xp, level")
    .eq("profile_id", profile.id)
    .maybeSingle();

  const xp = typeof body.xp === "number" ? Math.max(existing?.xp ?? 0, Math.min(body.xp, (existing?.xp ?? 0) + 20)) : (existing?.xp ?? 0);
  const state = {
    adopted: true,
    hunger: typeof body.hunger === "number" ? body.hunger : 72,
    happiness: typeof body.happiness === "number" ? body.happiness : 78,
    cleanliness: typeof body.cleanliness === "number" ? body.cleanliness : 80,
    energy: typeof body.energy === "number" ? body.energy : 80,
    mood: typeof body.mood === "string" ? body.mood.slice(0, 20) : "idle",
    inventory: Array.isArray(body.inventory) ? body.inventory.slice(0, 40) : [],
    lastCareAt: typeof body.lastCareAt === "number" ? body.lastCareAt : Date.now(),
  };

  const payload = {
    profile_id: profile.id,
    species,
    name,
    accessory,
    environment,
    xp,
    level: existing?.level ?? 1,
    updated_at: new Date().toISOString(),
    state,
  };
  let { error } = await supabase.from("lighthouse_pets").upsert(payload);
  if (error) {
    const retry = await supabase.from("lighthouse_pets").upsert({
      profile_id: profile.id,
      species,
      name,
      accessory,
      environment,
      xp,
      level: existing?.level ?? 1,
      updated_at: new Date().toISOString(),
    });
    error = retry.error;
  }
  if (error) {
    return NextResponse.json(
      { error: "Could not save your pet. Apply the pets migration if needed." },
      { status: 503 },
    );
  }
  return NextResponse.json({
    pet: {
      species,
      name,
      accessory,
      environment,
      xp,
      level: existing?.level ?? 1,
      ...state,
    },
  });
}
