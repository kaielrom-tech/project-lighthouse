-- Project Lighthouse: Teacher classroom workspace extras (Stage 1)
-- Run AFTER 003_assignments.sql.
-- Adds subject columns for classroom-scoped authorization
-- (teacher may only view student activity that matches classroom + subject).

-- Subject on assignable content (explicit, not AI-inferred)
alter table public.classroom_content
  add column if not exists subject text;

comment on column public.classroom_content.subject is
  'Explicit subject for authorization and filtering (e.g. science, math).';

-- Subject denormalized on assignments for query convenience
alter table public.assignments
  add column if not exists subject text;

comment on column public.assignments.subject is
  'Usually matches classroom.subject; used for subject-scoped teacher access checks.';

-- Subject on tutor sessions (required for classroom-visible sessions)
alter table public.tutor_sessions
  add column if not exists subject text;

create index if not exists tutor_sessions_subject_idx
  on public.tutor_sessions (subject);

comment on column public.tutor_sessions.subject is
  'Explicit subject for classroom Tutor sessions. Private sessions may leave this null.';

-- Optional starter prompt metadata for AI Tutor assignments (stored in content payload too)
alter table public.assignments
  add column if not exists starter_prompt text;

comment on column public.assignments.starter_prompt is
  'Optional starter prompt for ai_tutor assignments.';
