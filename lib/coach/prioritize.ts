import type {
  CoachGoal,
  CoachPriority,
  CoachRoutine,
  CoachTask,
  FocusItem,
  FocusItemType,
} from "./types";

const PRIORITY_SCORE: Record<CoachPriority, number> = {
  high: 100,
  medium: 50,
  low: 15,
};

function startOfLocalDay(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y!, m! - 1, d!, 0, 0, 0, 0);
}

function endOfLocalDay(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y!, m! - 1, d!, 23, 59, 59, 999);
}

function daysUntilDue(dueAt: string | null, localDate: string): number | null {
  if (!dueAt) return null;
  const due = new Date(dueAt).getTime();
  const end = endOfLocalDay(localDate).getTime();
  return Math.ceil((due - end) / (1000 * 60 * 60 * 24));
}

function isOverdue(dueAt: string | null, localDate: string): boolean {
  if (!dueAt) return false;
  return new Date(dueAt).getTime() < startOfLocalDay(localDate).getTime();
}

function isDueToday(dueAt: string | null, localDate: string): boolean {
  if (!dueAt) return false;
  const due = new Date(dueAt);
  const start = startOfLocalDay(localDate);
  const end = endOfLocalDay(localDate);
  return due.getTime() >= start.getTime() && due.getTime() <= end.getTime();
}

function scoreTask(task: CoachTask, localDate: string): number {
  let score = PRIORITY_SCORE[task.priority];
  if (isOverdue(task.dueAt, localDate)) {
    const days = Math.abs(daysUntilDue(task.dueAt, localDate) ?? 0);
    score += 1000 + days * 25;
  } else if (isDueToday(task.dueAt, localDate)) {
    score += 500;
  } else {
    const until = daysUntilDue(task.dueAt, localDate);
    if (until != null && until <= 3) {
      score += 300 - until * 40;
    } else if (until != null && until <= 7) {
      score += 120 - until * 8;
    }
  }
  if (task.status === "in_progress") score += 40;
  if (task.estimatedMinutes != null) {
    score += Math.max(0, (60 - Math.min(task.estimatedMinutes, 60)) / 10);
  }
  return score;
}

function scoreGoal(goal: CoachGoal, localDate: string): number {
  let score = 40 + (100 - goal.progress) * 0.3;
  if (goal.targetDate) {
    const until = daysUntilDue(`${goal.targetDate}T23:59:59`, localDate);
    if (until != null && until < 0) score += 400;
    else if (until != null && until <= 7) score += 200 - until * 15;
  }
  const openMilestones = goal.milestones.filter((m) => !m.completed).length;
  if (openMilestones > 0) score += 30;
  return score;
}

function scoreRoutine(routine: CoachRoutine): number {
  let score = 70;
  if (routine.preferredTime) score += 20;
  return score;
}

function focusTypeForTask(task: CoachTask): FocusItemType {
  return task.category === "school" ? "school" : "task";
}

/**
 * Deterministic Today's Focus — no OpenAI.
 * Incomplete tasks, incomplete routines due today, and active goals compete.
 */
export function buildTodayFocus(input: {
  tasks: CoachTask[];
  goals: CoachGoal[];
  routinesDueToday: CoachRoutine[];
  completedRoutineIds: Set<string>;
  localDate: string;
  limit?: number;
}): FocusItem[] {
  const limit = input.limit ?? 3;
  const items: FocusItem[] = [];

  for (const task of input.tasks) {
    if (task.status === "completed") continue;
    items.push({
      id: `task:${task.id}`,
      sourceId: task.id,
      title: task.title,
      type: focusTypeForTask(task),
      dueAt: task.dueAt,
      priority: task.priority,
      completed: false,
      score: scoreTask(task, input.localDate),
    });
  }

  for (const goal of input.goals) {
    if (goal.status !== "active") continue;
    items.push({
      id: `goal:${goal.id}`,
      sourceId: goal.id,
      title: goal.title,
      type: "goal",
      dueAt: goal.targetDate ? `${goal.targetDate}T23:59:59.000Z` : null,
      priority: "medium",
      completed: false,
      score: scoreGoal(goal, input.localDate),
    });
  }

  for (const routine of input.routinesDueToday) {
    if (input.completedRoutineIds.has(routine.id)) continue;
    items.push({
      id: `routine:${routine.id}`,
      sourceId: routine.id,
      title: routine.name,
      type: "routine",
      dueAt: routine.preferredTime
        ? `${input.localDate}T${routine.preferredTime}`
        : null,
      priority: "medium",
      completed: false,
      score: scoreRoutine(routine),
    });
  }

  return items.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Sort tasks: overdue → due date → priority → title */
export function sortTasks(tasks: CoachTask[], localDate: string): CoachTask[] {
  const priorityRank: Record<CoachPriority, number> = {
    high: 0,
    medium: 1,
    low: 2,
  };

  return [...tasks].sort((a, b) => {
    const aDone = a.status === "completed" ? 1 : 0;
    const bDone = b.status === "completed" ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const aOver = isOverdue(a.dueAt, localDate) ? 0 : 1;
    const bOver = isOverdue(b.dueAt, localDate) ? 0 : 1;
    if (aOver !== bOver) return aOver - bOver;

    const aDue = a.dueAt ? new Date(a.dueAt).getTime() : Number.POSITIVE_INFINITY;
    const bDue = b.dueAt ? new Date(b.dueAt).getTime() : Number.POSITIVE_INFINITY;
    if (aDue !== bDue) return aDue - bDue;

    const p = priorityRank[a.priority] - priorityRank[b.priority];
    if (p !== 0) return p;

    return a.title.localeCompare(b.title);
  });
}

export function isRoutineDueOnDate(
  routine: CoachRoutine,
  localDate: string,
): boolean {
  if (!routine.active) return false;
  const [y, m, d] = localDate.split("-").map(Number);
  const day = new Date(y!, m! - 1, d!).getDay();
  return routine.daysOfWeek.includes(day);
}

export function filterTasksForView(
  tasks: CoachTask[],
  view: "today" | "upcoming" | "all" | "completed",
  localDate: string,
): CoachTask[] {
  const end = endOfLocalDay(localDate).getTime();

  switch (view) {
    case "completed":
      return tasks.filter((t) => t.status === "completed");
    case "today":
      return tasks.filter((t) => {
        if (t.status === "completed") return false;
        if (!t.dueAt) return true;
        const due = new Date(t.dueAt).getTime();
        return due <= end;
      });
    case "upcoming":
      return tasks.filter((t) => {
        if (t.status === "completed") return false;
        if (!t.dueAt) return false;
        return new Date(t.dueAt).getTime() > end;
      });
    case "all":
    default:
      return tasks.filter((t) => t.status !== "completed");
  }
}

export { isOverdue, isDueToday, startOfLocalDay, endOfLocalDay };
