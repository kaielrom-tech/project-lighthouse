import { NextResponse } from "next/server";
import {
  getPreferencesForCurrentUser,
  savePreferencesForCurrentUser,
} from "@/lib/preferences/server";
import { DEFAULT_PREFERENCES } from "@/lib/preferences/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const preferences = await getPreferencesForCurrentUser();
    return NextResponse.json({
      preferences: preferences ?? DEFAULT_PREFERENCES,
      persisted: Boolean(preferences),
    });
  } catch {
    return NextResponse.json({ preferences: DEFAULT_PREFERENCES, persisted: false });
  }
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  try {
    const preferences = await savePreferencesForCurrentUser(body);
    return NextResponse.json({
      preferences: preferences ?? DEFAULT_PREFERENCES,
    });
  } catch {
    return NextResponse.json({ error: "Could not save preferences." }, { status: 500 });
  }
}
