-- Project Lighthouse: classrooms and membership (Phase 1)
-- Run in the Supabase SQL editor after 001_profiles.sql.
-- Access is server-only via the service-role key — no permissive public policies.

create table if not exists public.classrooms (
  id uuid primary key default gen_random_uuid(),
  teacher_profile_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  subject text,
  grade integer check (grade is null or (grade between 3 and 12)),
  join_code char(6) not null unique,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists classrooms_teacher_profile_id_idx
  on public.classrooms (teacher_profile_id);

create index if not exists classrooms_join_code_idx
  on public.classrooms (join_code);

create table if not exists public.classroom_members (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  student_profile_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  status text not null default 'active'
    check (status in ('active', 'removed')),
  unique (classroom_id, student_profile_id)
);

create index if not exists classroom_members_classroom_id_idx
  on public.classroom_members (classroom_id);

create index if not exists classroom_members_student_profile_id_idx
  on public.classroom_members (student_profile_id);

comment on table public.classrooms is
  'Teacher-owned classrooms with unique 6-character join codes.';

comment on table public.classroom_members is
  'Student membership in classrooms. One row per student per classroom.';
