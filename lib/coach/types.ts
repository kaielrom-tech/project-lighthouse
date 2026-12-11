/**
 * Personal Coach V2 types.
 * Maps to supabase/migrations/005_personal_coach.sql.
 *
 * Future classroom integration: prefer a separate CoachExternalContext
 * shape rather than joining teacher-visible tables into these models.
 */

export type CoachPriority = "low" | "medium" | "high";
export type CoachCategory = "school" | "personal" | "sports" | "other";
export type CoachTaskStatus = "todo" | "in_progress" | "completed";
export type CoachGoalStatus = "active" | "completed" | "paused";

export type CoachTaskRow = {
  id: string;
  profile_id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  priority: CoachPriority;
  estimated_minutes: number | null;
  category: CoachCategory;
  status: CoachTaskStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CoachGoalRow = {
  id: string;
  profile_id: string;
  title: string;
  description: string | null;
  category: CoachCategory;
  target_date: string | null;
  status: CoachGoalStatus;
  progress: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CoachGoalMilestoneRow = {
  id: string;
  goal_id: string;
  title: string;
  position: number;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CoachRoutineRow = {
  id: string;
  profile_id: string;
  name: string;
  description: string | null;
  days_of_week: number[];
  preferred_time: string | null;
  category: CoachCategory;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type CoachRoutineCompletionRow = {
  id: string;
  routine_id: string;
  profile_id: string;
  completion_date: string;
  completed_at: string;
};

export type CoachTask = {
  id: string;
  profileId: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  priority: CoachPriority;
  estimatedMinutes: number | null;
  category: CoachCategory;
  status: CoachTaskStatus;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CoachGoalMilestone = {
  id: string;
  goalId: string;
  title: string;
  position: number;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CoachGoal = {
  id: string;
  profileId: string;
  title: string;
  description: string | null;
  category: CoachCategory;
  targetDate: string | null;
  status: CoachGoalStatus;
  progress: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  milestones: CoachGoalMilestone[];
};

export type CoachRoutine = {
  id: string;
  profileId: string;
  name: string;
  description: string | null;
  daysOfWeek: number[];
  preferredTime: string | null;
  category: CoachCategory;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CoachRoutineCompletion = {
  id: string;
  routineId: string;
  profileId: string;
  completionDate: string;
  completedAt: string;
};

export type FocusItemType = "task" | "goal" | "routine" | "school";

export type FocusItem = {
  id: string;
  sourceId: string;
  title: string;
  type: FocusItemType;
  dueAt: string | null;
  priority: CoachPriority;
  completed: boolean;
  score: number;
};

export type CoachTodaySnapshot = {
  focus: FocusItem[];
  tasksCompletedToday: number;
  tasksRemaining: number;
  routinesCompletedToday: number;
  routinesDueToday: number;
  activeGoals: number;
  localDate: string;
};

/**
 * Placeholder for future classroom-sourced deadlines.
 * Keep Coach private — never auto-share with teachers.
 */
export type CoachClassroomContextBoundary = {
  /** Reserved: upcoming assignment titles/due dates for the student only. */
  upcomingAssignments?: never;
};
