import { NextResponse } from "next/server";
import {
  listRoutineCompletions,
  toggleRoutineCompletion,
} from "@/lib/coach/actions";
import { parseLocalDate } from "@/lib/coach/validation";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const localDate =
    searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
  const dateCheck = parseLocalDate(localDate);
  if (!dateCheck.ok) {
    return NextResponse.json({ error: dateCheck.error }, { status: 400 });
  }

  const result = await listRoutineCompletions(dateCheck.data);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }
  return NextResponse.json({ completions: result.data });
}

export async function POST(request: Request, context: Ctx) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const record =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const dateCheck = parseLocalDate(record.date);
  if (!dateCheck.ok) {
    return NextResponse.json({ error: dateCheck.error }, { status: 400 });
  }

  const { id } = await context.params;
  const completed = record.completed !== false;
  const result = await toggleRoutineCompletion(
    id,
    dateCheck.data,
    completed,
  );
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }
  return NextResponse.json(result.data);
}
