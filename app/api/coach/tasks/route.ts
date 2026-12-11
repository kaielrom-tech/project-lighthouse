import { NextResponse } from "next/server";
import { AuthError } from "@/lib/profile/auth";
import { createTask, getTodaySnapshot, listTasks } from "@/lib/coach/actions";
import { parseLocalDate } from "@/lib/coach/validation";
import { logSafeServerError } from "@/lib/server/safeLog";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const localDate =
      searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
    const view = (searchParams.get("view") ?? "all") as
      | "today"
      | "upcoming"
      | "all"
      | "completed";

    const dateCheck = parseLocalDate(localDate);
    if (!dateCheck.ok) {
      return NextResponse.json({ error: dateCheck.error }, { status: 400 });
    }

    if (searchParams.get("snapshot") === "1") {
      const result = await getTodaySnapshot(dateCheck.data);
      if (!result.ok) {
        if (result.status >= 500) {
          logSafeServerError({
            route: "GET /api/coach/tasks?snapshot=1",
            error: new Error(result.error),
          });
        }
        return NextResponse.json(
          { error: result.error },
          { status: result.status },
        );
      }
      return NextResponse.json(result.data);
    }

    const result = await listTasks(dateCheck.data, view);
    if (!result.ok) {
      if (result.status >= 500) {
        logSafeServerError({
          route: "GET /api/coach/tasks",
          error: new Error(result.error),
        });
      }
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }
    return NextResponse.json({ tasks: result.data });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    logSafeServerError({ route: "GET /api/coach/tasks", error });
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

  const result = await createTask(body);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }
  return NextResponse.json({ task: result.data }, { status: 201 });
}
