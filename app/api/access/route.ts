import { NextResponse } from "next/server";
import {
  buildAccessCookie,
  createAccessToken,
  isAccessConfigured,
  safeNextPath,
  verifySubmittedAccessCode,
} from "@/lib/access/token";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isAccessConfigured()) {
    return NextResponse.json(
      { error: "Site access is not available right now. Please try again later." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const ok = await verifySubmittedAccessCode(record.code);
  if (!ok) {
    return NextResponse.json(
      { error: "That access code is incorrect. Please try again." },
      { status: 401 },
    );
  }

  const token = await createAccessToken();
  if (!token) {
    return NextResponse.json(
      { error: "Site access is not available right now. Please try again later." },
      { status: 503 },
    );
  }

  const nextPath = safeNextPath(
    typeof record.next === "string" ? record.next : "/",
  );
  const cookie = buildAccessCookie(token);
  const response = NextResponse.json({ ok: true, next: nextPath });
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
