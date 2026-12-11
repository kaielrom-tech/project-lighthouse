import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase/server";
import type { UserProfile } from "@/lib/profile/types";
import { mapGoalRow, mapMilestoneRow, mapRoutineRow, mapTaskRow } from "./map";
import { isOverdue, isRoutineDueOnDate, sortTasks } from "./prioritize";
import type {
  CoachGoalMilestoneRow,
  CoachGoalRow,
  CoachRoutineRow,
  CoachTaskRow,
} from "./types";

const TASK_SELECT =
  "id, profile_id, title, description, due_at, priority, estimated_minutes, category, status, completed_at, created_at, updated_at";
const GOAL_SELECT =
  "id, profile_id, title, description, category, target_date, status, progress, completed_at, created_at, updated_at";
const ROUTINE_SELECT =
  "id, profile_id, name, description, days_of_week, preferred_time, category, active, created_at, updated_at";

/**
 * Bounded Personal Coach context for the AI Coach.
 * Only includes the authenticated profile's data.
 * Classroom assignments intentionally omitted until a future integration.
 */
export async function buildCoachAiContext(
  profile: UserProfile,
  localDate: string,
): Promise<string> {
  const supabase = getSupabaseAdmin();

  const [tasksRes, goalsRes, routinesRes, completionsRes] = await Promise.all([
    supabase
      .from("coach_tasks")
      .select(TASK_SELECT)
      .eq("profile_id", profile.id)
      .order("due_at", { ascending: true, nullsFirst: false })
      .limit(40),
    supabase
      .from("coach_goals")
      .select(GOAL_SELECT)
      .eq("profile_id", profile.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(12),
    supabase
      .from("coach_routines")
      .select(ROUTINE_SELECT)
      .eq("profile_id", profile.id)
      .eq("active", true)
      .limit(20),
    supabase
      .from("coach_routine_completions")
      .select("routine_id, completion_date")
      .eq("profile_id", profile.id)
      .eq("completion_date", localDate),
  ]);

  const tasks = sortTasks(
    ((tasksRes.data ?? []) as CoachTaskRow[]).map(mapTaskRow),
    localDate,
  );
  const incomplete = tasks.filter((t) => t.status !== "completed").slice(0, 20);
  const overdue = incomplete.filter((t) => isOverdue(t.dueAt, localDate));
  const dueSoon = incomplete
    .filter((t) => t.dueAt && !isOverdue(t.dueAt, localDate))
    .slice(0, 10);
  const completedRecently = tasks
    .filter((t) => t.status === "completed")
    .slice(0, 8);

  const goalRows = (goalsRes.data ?? []) as CoachGoalRow[];
  const goalIds = goalRows.map((g) => g.id);
  const milestonesByGoal = new Map<
    string,
    { title: string; completed: boolean }[]
  >();
  if (goalIds.length > 0) {
    const { data: milestoneRows } = await supabase
      .from("coach_goal_milestones")
      .select(
        "id, goal_id, title, position, completed, completed_at, created_at, updated_at",
      )
      .in("goal_id", goalIds)
      .order("position", { ascending: true });

    for (const row of (milestoneRows ?? []) as CoachGoalMilestoneRow[]) {
      const m = mapMilestoneRow(row);
      const list = milestonesByGoal.get(m.goalId) ?? [];
      list.push({ title: m.title, completed: m.completed });
      milestonesByGoal.set(m.goalId, list);
    }
  }

  const goals = goalRows.map((row) =>
    mapGoalRow(
      row,
      (milestonesByGoal.get(row.id) ?? []).map((m, index) => ({
        id: `${row.id}-${index}`,
        goalId: row.id,
        title: m.title,
        position: index,
        completed: m.completed,
        completedAt: null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    ),
  );

  const routines = ((routinesRes.data ?? []) as CoachRoutineRow[])
    .map(mapRoutineRow)
    .filter((r) => isRoutineDueOnDate(r, localDate));
  const completedRoutineIds = new Set(
    (completionsRes.data ?? []).map(
      (c: { routine_id: string }) => c.routine_id,
    ),
  );

  const lines: string[] = [
    `Today's date (user local): ${localDate}`,
    `User display name: ${profile.displayName}`,
    `Role: ${profile.role}`,
    profile.grade != null ? `Grade: ${profile.grade}` : "Grade: n/a",
    "",
    "## Incomplete tasks (bounded)",
  ];

  if (incomplete.length === 0) {
    lines.push("- None");
  } else {
    for (const t of incomplete) {
      lines.push(
        `- [${t.priority}/${t.category}/${t.status}] ${t.title}` +
          (t.dueAt ? ` | due ${t.dueAt}` : " | no due date") +
          (t.estimatedMinutes != null ? ` | ~${t.estimatedMinutes}m` : ""),
      );
    }
  }

  lines.push("", "## Overdue tasks");
  if (overdue.length === 0) lines.push("- None");
  else {
    for (const t of overdue) {
      lines.push(`- ${t.title} (due ${t.dueAt})`);
    }
  }

  lines.push("", "## Upcoming deadlines");
  if (dueSoon.length === 0) lines.push("- None listed");
  else {
    for (const t of dueSoon) {
      lines.push(`- ${t.title} (due ${t.dueAt})`);
    }
  }

  lines.push("", "## Active goals");
  if (goals.length === 0) lines.push("- None");
  else {
    for (const g of goals) {
      lines.push(
        `- ${g.title} (${g.progress}%` +
          (g.targetDate ? `, target ${g.targetDate}` : "") +
          `)`,
      );
      const open = g.milestones.filter((m) => !m.completed).slice(0, 5);
      for (const m of open) {
        lines.push(`  - open milestone: ${m.title}`);
      }
    }
  }

  lines.push("", "## Today's routines");
  if (routines.length === 0) lines.push("- None scheduled today");
  else {
    for (const r of routines) {
      const done = completedRoutineIds.has(r.id) ? "done" : "not done";
      lines.push(
        `- ${r.name} [${done}]` +
          (r.preferredTime ? ` @ ${r.preferredTime.slice(0, 5)}` : ""),
      );
    }
  }

  lines.push("", "## Recently completed tasks");
  if (completedRecently.length === 0) lines.push("- None in loaded set");
  else {
    for (const t of completedRecently) {
      lines.push(`- ${t.title}`);
    }
  }

  lines.push(
    "",
    "## Notes",
    "- Classroom assignments are not included in this context yet.",
    "- Prefer realistic plans that respect deadlines, durations, and wrestling/sports times when present.",
    "- Do not invent tasks the user does not have.",
  );

  // Hard bound on prompt size
  const text = lines.join("\n");
  return text.length > 6000 ? `${text.slice(0, 6000)}\n…(truncated)` : text;
}

export const COACH_SYSTEM_PROMPT = `You are the Personal Coach in Project Lighthouse.

You help students organize their life: planning, prioritization, breaking down overwhelming work, goals, routines, time management, motivation, reflection, and decision support.

You are NOT the academic Tutor. Do not teach Geometry proofs, rewrite essays, or explain science content in depth. If the user needs academic help, briefly suggest using AI Tutor or Study Tools, then return to planning.

Use the structured Personal Coach context when available. Prefer concrete next steps, short plans, and realistic time blocks. Be encouraging without shame or manipulative streak pressure.

Respond with JSON only:
{
  "reply": "markdown-friendly coaching response",
  "followUps": ["optional short follow-up question", "..."]
}`;
