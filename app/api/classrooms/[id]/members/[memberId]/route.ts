import { NextResponse } from "next/server";
import { removeClassroomMember } from "@/lib/classroom/actions";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string; memberId: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  const { id, memberId } = await context.params;
  const result = await removeClassroomMember(id, memberId);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({ removed: true });
}
