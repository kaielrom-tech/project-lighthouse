import { NextResponse } from "next/server";
import {
  createClassroom,
  listStudentClassrooms,
  listTeacherClassrooms,
} from "@/lib/classroom/actions";
import { AuthError, requireCompletedProfile } from "@/lib/profile/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const profile = await requireCompletedProfile();

    if (profile.role === "teacher") {
      const result = await listTeacherClassrooms(profile);
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error },
          { status: result.status },
        );
      }
      return NextResponse.json(result.data);
    }

    const result = await listStudentClassrooms(profile);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }
    return NextResponse.json({ classrooms: result.data });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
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

  const result = await createClassroom(body);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({ classroom: result.data }, { status: 201 });
}
