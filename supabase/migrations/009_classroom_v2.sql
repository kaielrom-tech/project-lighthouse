-- Classroom V2 additions. Existing assignment rows remain valid.

alter table public.assignments
  drop constraint if exists assignments_assignment_type_check;

alter table public.assignments
  add constraint assignments_assignment_type_check
  check (assignment_type in (
    'quiz',
    'flashcards',
    'study_set',
    'ai_tutor',
    'short_answer',
    'game',
    'practice'
  ));

alter table public.classroom_content
  drop constraint if exists classroom_content_content_type_check;

alter table public.classroom_content
  add constraint classroom_content_content_type_check
  check (content_type in (
    'quiz',
    'flashcards',
    'study_set',
    'ai_tutor',
    'short_answer',
    'game',
    'practice'
  ));

alter table public.assignment_progress
  add column if not exists grade_adjusted boolean not null default false;
