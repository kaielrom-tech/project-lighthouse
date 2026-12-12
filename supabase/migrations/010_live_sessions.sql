-- Live classroom sessions. Scores stay classroom-private.

create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  teacher_profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  session_code char(6) not null unique,
  status text not null default 'lobby'
    check (status in ('lobby', 'live', 'paused', 'ended')),
  difficulty text not null default 'medium',
  mode text not null default 'individual'
    check (mode in ('individual', 'collaborative')),
  show_rankings boolean not null default false,
  questions jsonb not null default '[]'::jsonb,
  current_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.live_session_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  student_profile_id uuid not null references public.profiles(id) on delete cascade,
  display_name text not null,
  score integer not null default 0,
  connected boolean not null default true,
  last_seen_at timestamptz not null default now(),
  unique (session_id, student_profile_id)
);

create table if not exists public.live_session_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  student_profile_id uuid not null references public.profiles(id) on delete cascade,
  question_index integer not null,
  answer text not null,
  correct boolean not null default false,
  created_at timestamptz not null default now(),
  unique (session_id, student_profile_id, question_index)
);

alter table public.live_sessions enable row level security;
alter table public.live_session_participants enable row level security;
alter table public.live_session_answers enable row level security;
