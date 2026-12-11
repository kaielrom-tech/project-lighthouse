-- Project Lighthouse: Classroom assignments foundation (Stage 1)
-- Run in the Supabase SQL editor AFTER 001_profiles.sql and 002_classrooms.sql.
-- Access remains server-only via the service-role key — no permissive public policies.
--
-- Design notes:
-- * Existing Study Sets / Quizzes / Flashcards still live in browser localStorage.
-- * classroom_content stores teacher-owned assignable snapshots (JSON payloads shaped
--   like existing Lighthouse Study Set / Quiz / Flashcard structures) so assignments
--   work across devices without rewriting the learning engines.
-- * source_local_id optionally records the original localStorage Study Set id when
--   a teacher imports existing content into My Content / an assignment.
-- * Tutor privacy: private | classroom_assignment | shared_with_teacher.
--   Teachers may only see classroom_assignment or explicitly shared sessions.

-- ---------------------------------------------------------------------------
-- Teacher reusable content library (assignable snapshots)
-- ---------------------------------------------------------------------------

create table if not exists public.classroom_content (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  content_type text not null
    check (content_type in (
      'quiz',
      'flashcards',
      'study_set',
      'ai_tutor',
      'short_answer'
    )),
  title text not null,
  description text,
  -- Original localStorage Study Set / content id when imported (not a DB FK).
  source_local_id text,
  -- Payload mirrors existing Lighthouse shapes (quizQuestions, flashcards, etc.).
  -- Exact schema is validated in application code, not as rigid SQL columns,
  -- so we can reuse the current Study Set / Quiz / Flashcard engines.
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists classroom_content_owner_profile_id_idx
  on public.classroom_content (owner_profile_id);

create index if not exists classroom_content_type_idx
  on public.classroom_content (content_type);

comment on table public.classroom_content is
  'Teacher-owned assignable content snapshots. Reuses Lighthouse Study Set / Quiz / Flashcard JSON shapes.';

comment on column public.classroom_content.source_local_id is
  'Optional original localStorage Study Set id when content was imported from the browser.';

comment on column public.classroom_content.payload is
  'Structured JSON matching existing Lighthouse content types. Validated server-side.';

-- ---------------------------------------------------------------------------
-- Assignments
-- ---------------------------------------------------------------------------

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  teacher_profile_id uuid not null references public.profiles(id) on delete cascade,
  classroom_content_id uuid references public.classroom_content(id) on delete set null,
  title text not null,
  description text,
  instructions text,
  assignment_type text not null
    check (assignment_type in (
      'quiz',
      'flashcards',
      'study_set',
      'ai_tutor',
      'short_answer'
    )),
  due_at timestamptz,
  published_at timestamptz,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  allow_retry boolean not null default true,
  max_attempts integer
    check (max_attempts is null or max_attempts >= 1),
  -- For study_set assignments: which existing Study Set tools are required.
  -- Example: { "flashcards": true, "vocabulary": true, "keyDefinitions": false, "quiz": true }
  required_activities jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists assignments_classroom_id_idx
  on public.assignments (classroom_id);

create index if not exists assignments_teacher_profile_id_idx
  on public.assignments (teacher_profile_id);

create index if not exists assignments_classroom_content_id_idx
  on public.assignments (classroom_content_id);

create index if not exists assignments_status_idx
  on public.assignments (status);

comment on table public.assignments is
  'Classroom assignments. Content lives in classroom_content; engines remain existing Lighthouse UIs.';

comment on column public.assignments.required_activities is
  'Study Set requirement flags: flashcards, vocabulary, keyDefinitions, quiz.';

-- ---------------------------------------------------------------------------
-- Per-student assignment progress / submission summary
-- ---------------------------------------------------------------------------

create table if not exists public.assignment_progress (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_profile_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'not_started'
    check (status in (
      'not_started',
      'in_progress',
      'submitted',
      'completed',
      'late',
      'needs_revision'
    )),
  started_at timestamptz,
  submitted_at timestamptz,
  completed_at timestamptz,
  score numeric,
  max_score numeric,
  attempt_count integer not null default 0
    check (attempt_count >= 0),
  -- Lightweight progress snapshot / local bridge ids (not private Tutor chats).
  -- Example: { "localStudySetId": "...", "cardsReviewed": 12, "quizPercentage": 84 }
  progress_payload jsonb not null default '{}'::jsonb,
  teacher_feedback text,
  feedback_status text not null default 'none'
    check (feedback_status in (
      'none',
      'available',
      'needs_revision',
      'completed'
    )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assignment_id, student_profile_id)
);

create index if not exists assignment_progress_assignment_id_idx
  on public.assignment_progress (assignment_id);

create index if not exists assignment_progress_student_profile_id_idx
  on public.assignment_progress (student_profile_id);

create index if not exists assignment_progress_status_idx
  on public.assignment_progress (status);

comment on table public.assignment_progress is
  'One progress row per student per assignment. Quiz detail attempts are stored separately.';

-- ---------------------------------------------------------------------------
-- Structured quiz / reviewable attempts for teacher inspection
-- ---------------------------------------------------------------------------

create table if not exists public.assignment_attempts (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_profile_id uuid not null references public.profiles(id) on delete cascade,
  attempt_number integer not null check (attempt_number >= 1),
  score numeric,
  max_score numeric,
  percentage numeric,
  -- Mirrors existing QuizAttempt answer structure where possible.
  answers jsonb not null default '[]'::jsonb,
  -- Optional bridge to a localStorage QuizAttempt.id
  local_attempt_id text,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (assignment_id, student_profile_id, attempt_number)
);

create index if not exists assignment_attempts_assignment_id_idx
  on public.assignment_attempts (assignment_id);

create index if not exists assignment_attempts_student_profile_id_idx
  on public.assignment_attempts (student_profile_id);

comment on table public.assignment_attempts is
  'Reviewable attempt records for classroom quizzes. Reuses QuizAttempt-shaped answers JSON.';

-- ---------------------------------------------------------------------------
-- Short-answer written submissions (assignment type: short_answer)
-- ---------------------------------------------------------------------------

create table if not exists public.assignment_written_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_profile_id uuid not null references public.profiles(id) on delete cascade,
  submission_text text not null default '',
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assignment_id, student_profile_id)
);

create index if not exists assignment_written_submissions_assignment_id_idx
  on public.assignment_written_submissions (assignment_id);

-- ---------------------------------------------------------------------------
-- Tutor session visibility (privacy model)
-- ---------------------------------------------------------------------------

create table if not exists public.tutor_sessions (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.profiles(id) on delete cascade,
  visibility text not null default 'private'
    check (visibility in (
      'private',
      'classroom_assignment',
      'shared_with_teacher'
    )),
  -- Required when visibility = classroom_assignment
  assignment_id uuid references public.assignments(id) on delete set null,
  classroom_id uuid references public.classrooms(id) on delete set null,
  title text,
  -- Conversation turns: [{ "role": "user"|"assistant", "content": "...", "createdAt": "..." }]
  messages jsonb not null default '[]'::jsonb,
  -- Optional AI learning summary for teachers (generated later; never a definitive judgment).
  learning_summary jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tutor_sessions_assignment_visibility_chk check (
    visibility <> 'classroom_assignment'
    or assignment_id is not null
  )
);

create index if not exists tutor_sessions_student_profile_id_idx
  on public.tutor_sessions (student_profile_id);

create index if not exists tutor_sessions_assignment_id_idx
  on public.tutor_sessions (assignment_id);

create index if not exists tutor_sessions_classroom_id_idx
  on public.tutor_sessions (classroom_id);

create index if not exists tutor_sessions_visibility_idx
  on public.tutor_sessions (visibility);

comment on table public.tutor_sessions is
  'Tutor conversations with explicit visibility. Private sessions are never teacher-visible.';

comment on column public.tutor_sessions.visibility is
  'private = student only; classroom_assignment = teacher may review; shared_with_teacher = student opted in.';

-- Voluntary share of a session with a classroom teacher (for shared_with_teacher)
create table if not exists public.tutor_session_shares (
  id uuid primary key default gen_random_uuid(),
  tutor_session_id uuid not null references public.tutor_sessions(id) on delete cascade,
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  teacher_profile_id uuid not null references public.profiles(id) on delete cascade,
  student_profile_id uuid not null references public.profiles(id) on delete cascade,
  shared_at timestamptz not null default now(),
  unique (tutor_session_id, classroom_id)
);

create index if not exists tutor_session_shares_classroom_id_idx
  on public.tutor_session_shares (classroom_id);

create index if not exists tutor_session_shares_teacher_profile_id_idx
  on public.tutor_session_shares (teacher_profile_id);

comment on table public.tutor_session_shares is
  'Explicit student opt-in shares of Tutor sessions with a classroom teacher.';
