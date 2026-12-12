import { NextResponse } from "next/server";
import { heartbeatLiveSession } from "@/lib/live/actions";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ sessionId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  const result = await heartbeatLiveSession(sessionId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result.data);
}
