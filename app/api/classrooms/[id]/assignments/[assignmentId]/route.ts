import { NextResponse } from "next/server";
import { getAssignmentDetail } from "@/lib/assignment/student";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string; assignmentId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id, assignmentId } = await context.params;
  const result = await getAssignmentDetail(id, assignmentId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result.data);
}
