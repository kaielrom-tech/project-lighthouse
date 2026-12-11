import { NextResponse } from "next/server";
import {
  createCurrentUserProfile,
  updateCurrentUserProfile,
} from "@/lib/profile/actions";
import { getCurrentUserProfile } from "@/lib/profile/auth";
import { logSafeServerError } from "@/lib/server/safeLog";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const profile = await getCurrentUserProfile();
    return NextResponse.json({ profile });
  } catch (error) {
    logSafeServerError({ route: "GET /api/profile", error });
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const result = await createCurrentUserProfile(body);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({ profile: result.profile }, { status: 201 });
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const result = await updateCurrentUserProfile(body);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({ profile: result.profile });
}
