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
} from "./types";

export function mapTaskRow(row: CoachTaskRow): CoachTask {
  return {
    id: row.id,
    profileId: row.profile_id,
    title: row.title,
    description: row.description,
    dueAt: row.due_at,
    priority: row.priority,
    estimatedMinutes: row.estimated_minutes,
    category: row.category,
    status: row.status,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapMilestoneRow(
  row: CoachGoalMilestoneRow,
): CoachGoalMilestone {
  return {
    id: row.id,
    goalId: row.goal_id,
    title: row.title,
    position: row.position,
    completed: row.completed,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapGoalRow(
  row: CoachGoalRow,
  milestones: CoachGoalMilestone[] = [],
): CoachGoal {
  const derived =
    milestones.length > 0
      ? Math.round(
          (milestones.filter((m) => m.completed).length / milestones.length) *
            100,
        )
      : row.progress;

  return {
    id: row.id,
    profileId: row.profile_id,
    title: row.title,
    description: row.description,
    category: row.category,
    targetDate: row.target_date,
    status: row.status,
    progress: derived,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    milestones,
  };
}

export function mapRoutineRow(row: CoachRoutineRow): CoachRoutine {
  return {
    id: row.id,
    profileId: row.profile_id,
    name: row.name,
    description: row.description,
    daysOfWeek: Array.isArray(row.days_of_week) ? row.days_of_week : [],
    preferredTime: row.preferred_time,
    category: row.category,
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRoutineCompletionRow(
  row: CoachRoutineCompletionRow,
): CoachRoutineCompletion {
  return {
    id: row.id,
    routineId: row.routine_id,
    profileId: row.profile_id,
    completionDate: row.completion_date,
    completedAt: row.completed_at,
  };
}
