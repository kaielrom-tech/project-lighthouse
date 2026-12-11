import { NextResponse } from "next/server";
import { deleteRoutine, updateRoutine } from "@/lib/coach/actions";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Ctx) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { id } = await context.params;
  const result = await updateRoutine(id, body);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }
  return NextResponse.json({ routine: result.data });
}

export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  const result = await deleteRoutine(id);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }
  return NextResponse.json({ ok: true });
}
