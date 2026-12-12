import { NextResponse } from "next/server";
import { submitAssignmentWork } from "@/lib/assignment/student";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string; assignmentId: string }> };

export async function POST(request: Request, context: RouteContext) {
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const { id, assignmentId } = await context.params;
  const result = await submitAssignmentWork(id, assignmentId, body);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ progress: result.data });
}
