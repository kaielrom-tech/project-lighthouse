-- Project Lighthouse: user profiles (Student / Teacher onboarding)
-- Run this in the Supabase SQL editor or via your migration tooling.
-- Do not enable permissive public access policies.
-- The Next.js server uses the service-role key to read/write profiles.

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text not null unique,
  role text not null check (role in ('student', 'teacher')),
  display_name text not null,
  grade integer check (grade is null or (grade between 3 and 12)),
  school_name text,
  onboarding_complete boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_clerk_user_id_idx
  on public.profiles (clerk_user_id);

comment on table public.profiles is
  'Lighthouse user profiles linked to Clerk via clerk_user_id. One profile per Clerk user.';

comment on column public.profiles.grade is
  'Required for students (3-12). Null for teachers.';

comment on column public.profiles.school_name is
  'Optional for teachers. Unused for students in v1.';
