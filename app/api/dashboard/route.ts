import { NextResponse } from "next/server";
import { getCurrentUserProfile } from "@/lib/profile/auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const profile = await getCurrentUserProfile();
    if (!profile || !profile.onboardingComplete) {
      return NextResponse.json({ assignments: [], tasks: [] });
    }
    const supabase = getSupabaseAdmin();
    const tasksResult = await supabase
      .from("coach_tasks")
      .select("id, title, status")
      .eq("profile_id", profile.id)
      .neq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(8);

    let assignments: Array<{
      id: string;
      title: string;
      classroomId: string;
      dueAt: string | null;
      status: string;
    }> = [];

    if (profile.role === "student") {
      const { data: memberships } = await supabase
        .from("classroom_members")
        .select("classroom_id")
        .eq("student_profile_id", profile.id)
        .eq("status", "active");
      const classroomIds = (memberships ?? []).map(
        (row: { classroom_id: string }) => row.classroom_id,
      );
      if (classroomIds.length > 0) {
        const { data } = await supabase
          .from("assignments")
          .select("id, title, classroom_id, due_at, status")
          .in("classroom_id", classroomIds)
          .eq("status", "published")
          .order("due_at", { ascending: true, nullsFirst: false })
          .limit(8);
        assignments = (data ?? []).map(
          (row: {
            id: string;
            title: string;
            classroom_id: string;
            due_at: string | null;
            status: string;
          }) => ({
            id: row.id,
            title: row.title,
            classroomId: row.classroom_id,
            dueAt: row.due_at,
            status: row.status,
          }),
        );
      }
    }

    return NextResponse.json({
      assignments,
      tasks: tasksResult.error ? [] : (tasksResult.data ?? []),
    });
  } catch {
    return NextResponse.json({ assignments: [], tasks: [] });
  }
}
