import "server-only";

import { AuthError, requireCompletedProfile } from "@/lib/profile/auth";
import type { UserProfile } from "@/lib/profile/types";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import {
  mapGoalRow,
  mapMilestoneRow,
  mapRoutineCompletionRow,
  mapRoutineRow,
  mapTaskRow,
} from "./map";
import {
  buildTodayFocus,
  filterTasksForView,
  isRoutineDueOnDate,
  sortTasks,
} from "./prioritize";
import type {
  CoachGoal,
  CoachGoalMilestone,
  CoachGoalMilestoneRow,
  CoachGoalRow,
  CoachRoutine,
  CoachRoutineCompletion,
  CoachRoutineCompletionRow,
  CoachRoutineRow,
  CoachTask,
  CoachTaskRow,
  CoachTodaySnapshot,
} from "./types";
import {
  parseLocalDate,
  validateGoalInput,
  validateMilestoneTitle,
  validateRoutineInput,
  validateTaskInput,
} from "./validation";

export type CoachResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

function fail(
  status = 500,
  error = "Personal Coach is temporarily unavailable. Please try again.",
): CoachResult<never> {
  return { ok: false, error, status };
}

function coachStoreError(code?: string): CoachResult<never> {
  if (code === "42P01" || code === "PGRST205") {
    return fail(
      503,
      "Personal Coach tables are not available yet. Apply the coach migration, then retry.",
    );
  }
  return fail(
    503,
    "Personal Coach could not reach the database. Check your connection and retry.",
  );
}

async function requireOwner(): Promise<UserProfile> {
  return requireCompletedProfile();
}

const TASK_SELECT =
  "id, profile_id, title, description, due_at, priority, estimated_minutes, category, status, completed_at, created_at, updated_at";
const GOAL_SELECT =
  "id, profile_id, title, description, category, target_date, status, progress, completed_at, created_at, updated_at";
const MILESTONE_SELECT =
  "id, goal_id, title, position, completed, completed_at, created_at, updated_at";
const ROUTINE_SELECT =
  "id, profile_id, name, description, days_of_week, preferred_time, category, active, created_at, updated_at";

export async function listTasks(
  localDate: string,
  view: "today" | "upcoming" | "all" | "completed" = "all",
): Promise<CoachResult<CoachTask[]>> {
  try {
    const profile = await requireOwner();
    const dateCheck = parseLocalDate(localDate);
    if (!dateCheck.ok) return { ok: false, error: dateCheck.error, status: 400 };

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("coach_tasks")
      .select(TASK_SELECT)
      .eq("profile_id", profile.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[coach] listTasks failed", { code: error.code });
      return coachStoreError(error.code);
    }

    const tasks = ((data ?? []) as CoachTaskRow[]).map(mapTaskRow);
    const filtered = filterTasksForView(tasks, view, dateCheck.data);
    return { ok: true, data: sortTasks(filtered, dateCheck.data) };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function createTask(input: unknown): Promise<CoachResult<CoachTask>> {
  try {
    const profile = await requireOwner();
    const validated = validateTaskInput(input);
    if (!validated.ok) return { ok: false, error: validated.error, status: 400 };
    const data = validated.data as {
      title: string;
      description: string | null;
      dueAt: string | null;
      priority: CoachTask["priority"];
      estimatedMinutes: number | null;
      category: CoachTask["category"];
      status: CoachTask["status"];
    };

    const now = new Date().toISOString();
    const supabase = getSupabaseAdmin();
    const { data: row, error } = await supabase
      .from("coach_tasks")
      .insert({
        profile_id: profile.id,
        title: data.title,
        description: data.description,
        due_at: data.dueAt,
        priority: data.priority,
        estimated_minutes: data.estimatedMinutes,
        category: data.category,
        status: data.status,
        completed_at: data.status === "completed" ? now : null,
      })
      .select(TASK_SELECT)
      .single();

    if (error || !row) {
      console.error("[coach] createTask failed", { code: error?.code });
      return fail();
    }
    return { ok: true, data: mapTaskRow(row as CoachTaskRow) };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function updateTask(
  taskId: string,
  input: unknown,
): Promise<CoachResult<CoachTask>> {
  try {
    const profile = await requireOwner();
    const validated = validateTaskInput(input, true);
    if (!validated.ok) return { ok: false, error: validated.error, status: 400 };

    const patch = validated.data;
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.title !== undefined) updates.title = patch.title;
    if (patch.description !== undefined) updates.description = patch.description;
    if (patch.dueAt !== undefined) updates.due_at = patch.dueAt;
    if (patch.priority !== undefined) updates.priority = patch.priority;
    if (patch.estimatedMinutes !== undefined) {
      updates.estimated_minutes = patch.estimatedMinutes;
    }
    if (patch.category !== undefined) updates.category = patch.category;
    if (patch.status !== undefined) {
      updates.status = patch.status;
      updates.completed_at =
        patch.status === "completed" ? new Date().toISOString() : null;
    }

    const supabase = getSupabaseAdmin();
    const { data: row, error } = await supabase
      .from("coach_tasks")
      .update(updates)
      .eq("id", taskId)
      .eq("profile_id", profile.id)
      .select(TASK_SELECT)
      .maybeSingle();

    if (error) {
      console.error("[coach] updateTask failed", { code: error.code });
      return fail();
    }
    if (!row) return { ok: false, error: "Task not found.", status: 404 };
    return { ok: true, data: mapTaskRow(row as CoachTaskRow) };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function deleteTask(taskId: string): Promise<CoachResult<{ id: string }>> {
  try {
    const profile = await requireOwner();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("coach_tasks")
      .delete()
      .eq("id", taskId)
      .eq("profile_id", profile.id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("[coach] deleteTask failed", { code: error.code });
      return fail();
    }
    if (!data) return { ok: false, error: "Task not found.", status: 404 };
    return { ok: true, data: { id: data.id as string } };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

async function loadMilestonesForGoals(
  goalIds: string[],
): Promise<Map<string, CoachGoalMilestone[]>> {
  const map = new Map<string, CoachGoalMilestone[]>();
  if (goalIds.length === 0) return map;
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("coach_goal_milestones")
    .select(MILESTONE_SELECT)
    .in("goal_id", goalIds)
    .order("position", { ascending: true });

  if (error) {
    console.error("[coach] loadMilestones failed", { code: error.code });
    return map;
  }

  for (const row of (data ?? []) as CoachGoalMilestoneRow[]) {
    const milestone = mapMilestoneRow(row);
    const list = map.get(milestone.goalId) ?? [];
    list.push(milestone);
    map.set(milestone.goalId, list);
  }
  return map;
}

async function syncGoalProgressFromMilestones(
  goalId: string,
  profileId: string,
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data: milestones } = await supabase
    .from("coach_goal_milestones")
    .select("completed")
    .eq("goal_id", goalId);

  const list = milestones ?? [];
  if (list.length === 0) return;

  const done = list.filter((m) => m.completed).length;
  const progress = Math.round((done / list.length) * 100);
  const status =
    progress >= 100
      ? "completed"
      : undefined;

  await supabase
    .from("coach_goals")
    .update({
      progress,
      ...(status
        ? { status, completed_at: new Date().toISOString() }
        : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", goalId)
    .eq("profile_id", profileId);
}

export async function listGoals(): Promise<CoachResult<CoachGoal[]>> {
  try {
    const profile = await requireOwner();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("coach_goals")
      .select(GOAL_SELECT)
      .eq("profile_id", profile.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[coach] listGoals failed", { code: error.code });
      return fail();
    }

    const rows = (data ?? []) as CoachGoalRow[];
    const milestones = await loadMilestonesForGoals(rows.map((r) => r.id));
    return {
      ok: true,
      data: rows.map((row) => mapGoalRow(row, milestones.get(row.id) ?? [])),
    };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function createGoal(input: unknown): Promise<CoachResult<CoachGoal>> {
  try {
    const profile = await requireOwner();
    const validated = validateGoalInput(input);
    if (!validated.ok) return { ok: false, error: validated.error, status: 400 };
    const data = validated.data as {
      title: string;
      description: string | null;
      category: CoachGoal["category"];
      targetDate: string | null;
      status: CoachGoal["status"];
      progress: number;
    };

    const supabase = getSupabaseAdmin();
    const { data: row, error } = await supabase
      .from("coach_goals")
      .insert({
        profile_id: profile.id,
        title: data.title,
        description: data.description,
        category: data.category,
        target_date: data.targetDate,
        status: data.status,
        progress: data.progress,
        completed_at: data.status === "completed" ? new Date().toISOString() : null,
      })
      .select(GOAL_SELECT)
      .single();

    if (error || !row) {
      console.error("[coach] createGoal failed", { code: error?.code });
      return fail();
    }
    return { ok: true, data: mapGoalRow(row as CoachGoalRow, []) };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function updateGoal(
  goalId: string,
  input: unknown,
): Promise<CoachResult<CoachGoal>> {
  try {
    const profile = await requireOwner();
    const validated = validateGoalInput(input, true);
    if (!validated.ok) return { ok: false, error: validated.error, status: 400 };
    const patch = validated.data;
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.title !== undefined) updates.title = patch.title;
    if (patch.description !== undefined) updates.description = patch.description;
    if (patch.category !== undefined) updates.category = patch.category;
    if (patch.targetDate !== undefined) updates.target_date = patch.targetDate;
    if (patch.progress !== undefined) updates.progress = patch.progress;
    if (patch.status !== undefined) {
      updates.status = patch.status;
      updates.completed_at =
        patch.status === "completed" ? new Date().toISOString() : null;
    }

    const supabase = getSupabaseAdmin();
    const { data: row, error } = await supabase
      .from("coach_goals")
      .update(updates)
      .eq("id", goalId)
      .eq("profile_id", profile.id)
      .select(GOAL_SELECT)
      .maybeSingle();

    if (error) {
      console.error("[coach] updateGoal failed", { code: error.code });
      return fail();
    }
    if (!row) return { ok: false, error: "Goal not found.", status: 404 };

    const milestones = await loadMilestonesForGoals([goalId]);
    return {
      ok: true,
      data: mapGoalRow(row as CoachGoalRow, milestones.get(goalId) ?? []),
    };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function deleteGoal(goalId: string): Promise<CoachResult<{ id: string }>> {
  try {
    const profile = await requireOwner();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("coach_goals")
      .delete()
      .eq("id", goalId)
      .eq("profile_id", profile.id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("[coach] deleteGoal failed", { code: error.code });
      return fail();
    }
    if (!data) return { ok: false, error: "Goal not found.", status: 404 };
    return { ok: true, data: { id: data.id as string } };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function addMilestone(
  goalId: string,
  input: unknown,
): Promise<CoachResult<CoachGoalMilestone>> {
  try {
    const profile = await requireOwner();
    const validated = validateMilestoneTitle(input);
    if (!validated.ok) return { ok: false, error: validated.error, status: 400 };

    const supabase = getSupabaseAdmin();
    const { data: goal } = await supabase
      .from("coach_goals")
      .select("id")
      .eq("id", goalId)
      .eq("profile_id", profile.id)
      .maybeSingle();
    if (!goal) return { ok: false, error: "Goal not found.", status: 404 };

    const { data: existing } = await supabase
      .from("coach_goal_milestones")
      .select("position")
      .eq("goal_id", goalId)
      .order("position", { ascending: false })
      .limit(1);

    const position =
      existing && existing.length > 0
        ? Number(existing[0]!.position) + 1
        : 0;

    const { data: row, error } = await supabase
      .from("coach_goal_milestones")
      .insert({
        goal_id: goalId,
        title: validated.data.title,
        position,
      })
      .select(MILESTONE_SELECT)
      .single();

    if (error || !row) {
      console.error("[coach] addMilestone failed", { code: error?.code });
      return fail();
    }

    await syncGoalProgressFromMilestones(goalId, profile.id);
    return { ok: true, data: mapMilestoneRow(row as CoachGoalMilestoneRow) };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function updateMilestone(
  goalId: string,
  milestoneId: string,
  input: unknown,
): Promise<CoachResult<CoachGoalMilestone>> {
  try {
    const profile = await requireOwner();
    if (!input || typeof input !== "object") {
      return { ok: false, error: "Invalid milestone data.", status: 400 };
    }
    const body = input as Record<string, unknown>;

    const supabase = getSupabaseAdmin();
    const { data: goal } = await supabase
      .from("coach_goals")
      .select("id")
      .eq("id", goalId)
      .eq("profile_id", profile.id)
      .maybeSingle();
    if (!goal) return { ok: false, error: "Goal not found.", status: 404 };

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.title !== undefined) {
      const validated = validateMilestoneTitle({ title: body.title });
      if (!validated.ok) return { ok: false, error: validated.error, status: 400 };
      updates.title = validated.data.title;
    }
    if (body.completed !== undefined) {
      const completed = Boolean(body.completed);
      updates.completed = completed;
      updates.completed_at = completed ? new Date().toISOString() : null;
    }

    const { data: row, error } = await supabase
      .from("coach_goal_milestones")
      .update(updates)
      .eq("id", milestoneId)
      .eq("goal_id", goalId)
      .select(MILESTONE_SELECT)
      .maybeSingle();

    if (error) {
      console.error("[coach] updateMilestone failed", { code: error.code });
      return fail();
    }
    if (!row) return { ok: false, error: "Milestone not found.", status: 404 };

    await syncGoalProgressFromMilestones(goalId, profile.id);
    return { ok: true, data: mapMilestoneRow(row as CoachGoalMilestoneRow) };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function deleteMilestone(
  goalId: string,
  milestoneId: string,
): Promise<CoachResult<{ id: string }>> {
  try {
    const profile = await requireOwner();
    const supabase = getSupabaseAdmin();
    const { data: goal } = await supabase
      .from("coach_goals")
      .select("id")
      .eq("id", goalId)
      .eq("profile_id", profile.id)
      .maybeSingle();
    if (!goal) return { ok: false, error: "Goal not found.", status: 404 };

    const { data, error } = await supabase
      .from("coach_goal_milestones")
      .delete()
      .eq("id", milestoneId)
      .eq("goal_id", goalId)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("[coach] deleteMilestone failed", { code: error.code });
      return fail();
    }
    if (!data) return { ok: false, error: "Milestone not found.", status: 404 };

    await syncGoalProgressFromMilestones(goalId, profile.id);
    return { ok: true, data: { id: data.id as string } };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function listRoutines(): Promise<CoachResult<CoachRoutine[]>> {
  try {
    const profile = await requireOwner();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("coach_routines")
      .select(ROUTINE_SELECT)
      .eq("profile_id", profile.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[coach] listRoutines failed", { code: error.code });
      return fail();
    }
    return {
      ok: true,
      data: ((data ?? []) as CoachRoutineRow[]).map(mapRoutineRow),
    };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function createRoutine(
  input: unknown,
): Promise<CoachResult<CoachRoutine>> {
  try {
    const profile = await requireOwner();
    const validated = validateRoutineInput(input);
    if (!validated.ok) return { ok: false, error: validated.error, status: 400 };
    const data = validated.data as {
      name: string;
      description: string | null;
      daysOfWeek: number[];
      preferredTime: string | null;
      category: CoachRoutine["category"];
      active: boolean;
    };

    const supabase = getSupabaseAdmin();
    const { data: row, error } = await supabase
      .from("coach_routines")
      .insert({
        profile_id: profile.id,
        name: data.name,
        description: data.description,
        days_of_week: data.daysOfWeek,
        preferred_time: data.preferredTime,
        category: data.category,
        active: data.active,
      })
      .select(ROUTINE_SELECT)
      .single();

    if (error || !row) {
      console.error("[coach] createRoutine failed", { code: error?.code });
      return fail();
    }
    return { ok: true, data: mapRoutineRow(row as CoachRoutineRow) };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function updateRoutine(
  routineId: string,
  input: unknown,
): Promise<CoachResult<CoachRoutine>> {
  try {
    const profile = await requireOwner();
    const validated = validateRoutineInput(input, true);
    if (!validated.ok) return { ok: false, error: validated.error, status: 400 };
    const patch = validated.data;
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.name !== undefined) updates.name = patch.name;
    if (patch.description !== undefined) updates.description = patch.description;
    if (patch.daysOfWeek !== undefined) updates.days_of_week = patch.daysOfWeek;
    if (patch.preferredTime !== undefined) {
      updates.preferred_time = patch.preferredTime;
    }
    if (patch.category !== undefined) updates.category = patch.category;
    if (patch.active !== undefined) updates.active = patch.active;

    const supabase = getSupabaseAdmin();
    const { data: row, error } = await supabase
      .from("coach_routines")
      .update(updates)
      .eq("id", routineId)
      .eq("profile_id", profile.id)
      .select(ROUTINE_SELECT)
      .maybeSingle();

    if (error) {
      console.error("[coach] updateRoutine failed", { code: error.code });
      return fail();
    }
    if (!row) return { ok: false, error: "Routine not found.", status: 404 };
    return { ok: true, data: mapRoutineRow(row as CoachRoutineRow) };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function deleteRoutine(
  routineId: string,
): Promise<CoachResult<{ id: string }>> {
  try {
    const profile = await requireOwner();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("coach_routines")
      .delete()
      .eq("id", routineId)
      .eq("profile_id", profile.id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("[coach] deleteRoutine failed", { code: error.code });
      return fail();
    }
    if (!data) return { ok: false, error: "Routine not found.", status: 404 };
    return { ok: true, data: { id: data.id as string } };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function listRoutineCompletions(
  localDate: string,
): Promise<CoachResult<CoachRoutineCompletion[]>> {
  try {
    const profile = await requireOwner();
    const dateCheck = parseLocalDate(localDate);
    if (!dateCheck.ok) return { ok: false, error: dateCheck.error, status: 400 };

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("coach_routine_completions")
      .select("id, routine_id, profile_id, completion_date, completed_at")
      .eq("profile_id", profile.id)
      .eq("completion_date", dateCheck.data);

    if (error) {
      console.error("[coach] listRoutineCompletions failed", {
        code: error.code,
      });
      return fail();
    }

    return {
      ok: true,
      data: ((data ?? []) as CoachRoutineCompletionRow[]).map(
        mapRoutineCompletionRow,
      ),
    };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function toggleRoutineCompletion(
  routineId: string,
  localDate: string,
  completed: boolean,
): Promise<CoachResult<{ completed: boolean }>> {
  try {
    const profile = await requireOwner();
    const dateCheck = parseLocalDate(localDate);
    if (!dateCheck.ok) return { ok: false, error: dateCheck.error, status: 400 };

    const supabase = getSupabaseAdmin();
    const { data: routine } = await supabase
      .from("coach_routines")
      .select("id")
      .eq("id", routineId)
      .eq("profile_id", profile.id)
      .maybeSingle();
    if (!routine) return { ok: false, error: "Routine not found.", status: 404 };

    if (completed) {
      const { error } = await supabase.from("coach_routine_completions").upsert(
        {
          routine_id: routineId,
          profile_id: profile.id,
          completion_date: dateCheck.data,
          completed_at: new Date().toISOString(),
        },
        { onConflict: "routine_id,completion_date" },
      );
      if (error) {
        console.error("[coach] completeRoutine failed", { code: error.code });
        return fail();
      }
      return { ok: true, data: { completed: true } };
    }

    const { error } = await supabase
      .from("coach_routine_completions")
      .delete()
      .eq("routine_id", routineId)
      .eq("profile_id", profile.id)
      .eq("completion_date", dateCheck.data);

    if (error) {
      console.error("[coach] uncompleteRoutine failed", { code: error.code });
      return fail();
    }
    return { ok: true, data: { completed: false } };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}

export async function getTodaySnapshot(
  localDate: string,
): Promise<
  CoachResult<{
    snapshot: CoachTodaySnapshot;
    tasks: CoachTask[];
    goals: CoachGoal[];
    routines: CoachRoutine[];
    completions: CoachRoutineCompletion[];
    displayName: string;
  }>
> {
  try {
    const profile = await requireOwner();
    const dateCheck = parseLocalDate(localDate);
    if (!dateCheck.ok) return { ok: false, error: dateCheck.error, status: 400 };
    const date = dateCheck.data;

    const [tasksResult, goalsResult, routinesResult, completionsResult] =
      await Promise.all([
        listTasks(date, "all"),
        listGoals(),
        listRoutines(),
        listRoutineCompletions(date),
      ]);

    if (!tasksResult.ok) {
      return {
        ok: false,
        error: tasksResult.error,
        status: tasksResult.status,
      };
    }
    if (!goalsResult.ok) {
      return {
        ok: false,
        error: goalsResult.error,
        status: goalsResult.status,
      };
    }
    if (!routinesResult.ok) {
      return {
        ok: false,
        error: routinesResult.error,
        status: routinesResult.status,
      };
    }
    if (!completionsResult.ok) {
      return {
        ok: false,
        error: completionsResult.error,
        status: completionsResult.status,
      };
    }

    // Reload all tasks (including completed) for accurate today stats
    const supabase = getSupabaseAdmin();
    const { data: allTaskRows } = await supabase
      .from("coach_tasks")
      .select(TASK_SELECT)
      .eq("profile_id", profile.id);
    const allTasks = ((allTaskRows ?? []) as CoachTaskRow[]).map(mapTaskRow);

    const completedTodayCount = allTasks.filter((t) => {
      if (t.status !== "completed" || !t.completedAt) return false;
      return t.completedAt.slice(0, 10) === date;
    }).length;

    const tasksRemaining = allTasks.filter((t) => t.status !== "completed").length;
    const routinesDueToday = routinesResult.data.filter((r) =>
      isRoutineDueOnDate(r, date),
    );
    const completedIds = new Set(
      completionsResult.data.map((c) => c.routineId),
    );
    const routinesCompletedToday = routinesDueToday.filter((r) =>
      completedIds.has(r.id),
    ).length;
    const activeGoals = goalsResult.data.filter((g) => g.status === "active")
      .length;

    const focus = buildTodayFocus({
      tasks: allTasks,
      goals: goalsResult.data,
      routinesDueToday,
      completedRoutineIds: completedIds,
      localDate: date,
      limit: 3,
    });

    return {
      ok: true,
      data: {
        snapshot: {
          focus,
          tasksCompletedToday: completedTodayCount,
          tasksRemaining,
          routinesCompletedToday,
          routinesDueToday: routinesDueToday.length,
          activeGoals,
          localDate: date,
        },
        tasks: sortTasks(
          allTasks.filter((t) => t.status !== "completed"),
          date,
        ),
        goals: goalsResult.data,
        routines: routinesResult.data,
        completions: completionsResult.data,
        displayName: profile.displayName,
      },
    };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: error.message, status: error.status };
    }
    return fail();
  }
}
