import { NextResponse } from "next/server";
import { deleteMilestone, updateMilestone } from "@/lib/coach/actions";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; milestoneId: string }> };

export async function PATCH(request: Request, context: Ctx) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { id, milestoneId } = await context.params;
  const result = await updateMilestone(id, milestoneId, body);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }
  return NextResponse.json({ milestone: result.data });
}

export async function DELETE(_request: Request, context: Ctx) {
  const { id, milestoneId } = await context.params;
  const result = await deleteMilestone(id, milestoneId);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }
  return NextResponse.json({ ok: true });
}
