-- Project Lighthouse: Personal Coach V2 (life organization)
-- Run AFTER 001–004.
-- Private per-profile data. Server uses service-role only — no public policies.
-- Classroom assignments are intentionally NOT linked here yet (future boundary).

-- ---------------------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------------------

create table if not exists public.coach_tasks (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  due_at timestamptz,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  estimated_minutes integer
    check (estimated_minutes is null or estimated_minutes between 1 and 1440),
  category text not null default 'personal'
    check (category in ('school', 'personal', 'sports', 'other')),
  status text not null default 'todo'
    check (status in ('todo', 'in_progress', 'completed')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists coach_tasks_profile_id_idx
  on public.coach_tasks (profile_id);

create index if not exists coach_tasks_profile_status_idx
  on public.coach_tasks (profile_id, status);

create index if not exists coach_tasks_profile_due_at_idx
  on public.coach_tasks (profile_id, due_at);

comment on table public.coach_tasks is
  'Personal Coach tasks. Owned by profiles.id; never shared with teachers.';

-- ---------------------------------------------------------------------------
-- Goals + milestones
-- ---------------------------------------------------------------------------

create table if not exists public.coach_goals (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  category text not null default 'personal'
    check (category in ('school', 'personal', 'sports', 'other')),
  target_date date,
  status text not null default 'active'
    check (status in ('active', 'completed', 'paused')),
  -- Manual progress 0–100 when no milestones; otherwise derived client/server-side.
  progress integer not null default 0
    check (progress >= 0 and progress <= 100),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists coach_goals_profile_id_idx
  on public.coach_goals (profile_id);

create index if not exists coach_goals_profile_status_idx
  on public.coach_goals (profile_id, status);

comment on table public.coach_goals is
  'Personal Coach longer-term goals. Private to the owning profile.';

create table if not exists public.coach_goal_milestones (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.coach_goals(id) on delete cascade,
  title text not null,
  position integer not null default 0,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists coach_goal_milestones_goal_id_idx
  on public.coach_goal_milestones (goal_id, position);

comment on table public.coach_goal_milestones is
  'Ordered milestones for a Personal Coach goal.';

-- ---------------------------------------------------------------------------
-- Routines + daily completions
-- ---------------------------------------------------------------------------

create table if not exists public.coach_routines (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  -- 0=Sunday … 6=Saturday (matches JavaScript Date#getDay)
  days_of_week integer[] not null default '{}',
  preferred_time time,
  category text not null default 'personal'
    check (category in ('school', 'personal', 'sports', 'other')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists coach_routines_profile_id_idx
  on public.coach_routines (profile_id);

comment on table public.coach_routines is
  'Recurring Personal Coach routines/habits. Private to the owning profile.';

create table if not exists public.coach_routine_completions (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.coach_routines(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  -- Calendar date in the user's local day as reported by the client (YYYY-MM-DD).
  completion_date date not null,
  completed_at timestamptz not null default now(),
  unique (routine_id, completion_date)
);

create index if not exists coach_routine_completions_profile_date_idx
  on public.coach_routine_completions (profile_id, completion_date);

create index if not exists coach_routine_completions_routine_id_idx
  on public.coach_routine_completions (routine_id);

comment on table public.coach_routine_completions is
  'Per-day routine completion history for consistency insights (non-punitive).';
