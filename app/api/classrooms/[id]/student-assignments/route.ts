import { NextResponse } from "next/server";
import { listStudentAssignments } from "@/lib/assignment/student";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await listStudentAssignments(id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ assignments: result.data });
}
