# Project Lighthouse — Feature Inventory (Phase 0)

Status: **Audit complete. Awaiting approval before Phase 1 visual foundation.**

Date: 2026-12-11  
Compared against: `origin/main` commit `702d10b` plus uncommitted working-tree changes.

Do not commit, push, or deploy unless explicitly requested.

---

## 1. Repository snapshot

| Item | Value |
| --- | --- |
| Stack | Next.js 15.5.23, React 19, TypeScript, CSS Modules |
| Auth | Clerk `@clerk/nextjs` 7.7.0 |
| Data | Supabase service-role server client |
| AI | OpenAI `gpt-4o-mini` via `createOpenAIClient` (Cloudflare-safe fetch) |
| Deploy | Cloudflare Workers + OpenNext (`@opennextjs/cloudflare`) |
| Access gate | Cookie token + `LIGHTHOUSE_ACCESS_CODE` |
| Branch | `main` tracking `origin/main` |
| Working tree | Large uncommitted V2 upgrade (games, pets, preferences, classrooms extras, chat UX) |

### Git history note

Only five commits exist on `main`. There is no separate historical branch with a richer custom-category schema. The “original categories” recovered from history and transcripts are the **subject folder system** (All / Math / Reading / Writing / Science / History / General), originally introduced as a left subject sidebar (Aug 2026 product request in agent transcripts), later extracted into `SubjectNav`.

There is **no** evidence in Git of user-created custom study categories stored in Supabase or localStorage. Coach goals/tasks use a separate enum (`school` / `personal` / `sports` / `other`). Game items use a `category` string for sorting/Jeopardy groups, not study organization.

---

## 2. Surfaces and routes

| Surface | Path / entry | Persistence |
| --- | --- | --- |
| AI Tutor | `/?area=tutor` (`HomeClient`) | In-session React state (cards/turns) |
| Study Tools | `/?area=study` | `localStorage` `project-lighthouse.study-sets.v1` |
| Personal Coach | `/?area=coach` | Supabase coach tables + local coach activity |
| Study Games | `/?area=games` | localStorage + optional Supabase `study_games` |
| Lighthouse Pets | `/?area=pets` | localStorage + optional Supabase `lighthouse_pets` |
| Account | `/account` | Profile + preferences |
| Onboarding | `/onboarding` | `profiles` |
| Access gate | `/access` | Access cookie |
| Classrooms | `/classrooms`, `/classrooms/[id]`, join/new, assignments | Supabase classrooms / assignments |
| Live sessions | APIs under `/api/live/*` | `010_live_sessions.sql` |

### API inventory (current)

- Chat: `POST /api/chat` (stream + attachments)
- Study: `POST /api/study/generate` (batched)
- Profile / preferences / dashboard
- Coach: tasks, goals, milestones, routines, chat
- Classrooms: CRUD, members, assignments, submit, gradebook, analytics, live
- Games: list/create, patch, generate
- Pets: get/patch, activity XP
- Access: `POST /api/access`

---

## 3. Feature inventory by product area

### 3.1 AI Tutor — present

- Grade + explanation style (simple / normal / advanced)
- Subject selection for new questions (`selectedSubject`)
- Subject filter for history (`activeSubjectFilter`) via `SubjectNav` **in Explanation Mode only**
- Learning cards with turns, follow-ups, Markdown answers
- Conversation Mode: bottom composer, scrollable history, Enter / Shift+Enter, Stop, streaming
- Explanation Mode: reading-oriented card history layout
- Response length: Quick / Balanced / Detailed (server-applied budgets + prompts)
- Multi-file attachments (up to 10, existing upload limits)
- Attachment reuse avoidance after first turn in a conversation (`attachmentTurnId`)
- Create study set from a learning card

### 3.2 AI Tutor — regressions / gaps

| Issue | Evidence |
| --- | --- |
| Subject folder navigation missing in Conversation Mode | `HomeClient` conversation branch has no `SubjectNav`; Explanation branch still has it |
| Original left subject sidebar reduced to horizontal strip | Current `SubjectNav` is a horizontal button row, not a persistent left category rail |
| Tutor conversation history not persisted across refresh | Cards live only in React state |
| No regenerate / copy controls yet | Spec asks for them; not present |

### 3.3 Study Tools — present

- Create from topic, notes, learning card, PDF/image (multi-file in builder path)
- Vocabulary, key definitions, flashcards, quiz generation
- Batched generation with generation IDs, monotonic progress, remaining-only batches
- Flashcard mode, vocabulary/definitions views, quiz modes (full / missed)
- Progress / confidence helpers
- Subject filter on study library via `SubjectNav`
- Rename / delete study sets
- LocalStorage persistence

### 3.4 Study Tools — gaps vs 3.0 vision

- No custom user-defined categories beyond fixed subjects
- No search field in library
- No cross-linking of study sets to games/pets beyond XP hooks
- Interactive lab components (geometry, timelines, simulations) not present
- Learn hub is vocabulary/definitions only

### 3.5 Personal Coach — present

- Today / Tasks / Goals / Routines / Coach chat tabs
- Authenticated APIs; privacy comments in migrations
- Categories on goals/tasks: school, personal, sports, other
- Local activity / streak helpers and learning insights from quiz data

### 3.6 Classrooms — present (HEAD + uncommitted V2)

- Teacher/student roles, join codes, roster
- Assignment types: quiz, flashcards, study set, AI tutor task, written (+ game-related V2 types in working tree)
- Gradebook / analytics / student assignment views / live session APIs (uncommitted)

### 3.7 Study Games — present

- Library UI, guided create flow, multipart generate
- Types: matching, trivia, jeopardy, vocabulary, timed, memory, fill_blank, category_sort, treasure, word_puzzle, adventure, custom
- Distinct React play modes in `GamePlayer` (not a canvas engine)
- Local save + optional server save
- Fallback generation when AI output fails validation

### 3.8 Study Games — quality gaps vs Gimkit-class 2D games

- No world map, sprite movement, physics, or collision
- No Phaser (or other) game engine dependency
- No inventory / shop / upgrade loop
- No original tile art pipeline or asset manifest
- Many modes are still quiz/matching variants with different layouts
- Cover art is absent; library uses text chips/cards
- Multiplayer not implemented (polling live classroom exists separately)

### 3.9 Lighthouse Pets — present

- Adoption UI for 16 SVG species
- Environments, accessories unlock with XP
- Care actions, simple hunger/happiness
- Growth stages change SVG scale/details
- Minigames: fetch, memory, hide, words, puzzle
- Local + optional server persistence (`011` state jsonb)

### 3.10 Pets — quality gaps vs Finch-class experience

- Flat original SVG shapes, not illustrated sprite sheets
- Environments are CSS gradients, not illustrated rooms
- Animation is CSS idle/breathe/wag, limited emotional range
- Reward catalog / furniture decoration is thin
- Species list shorter than 3.0 target list

### 3.11 Platform / security — present

- Access gate middleware
- Clerk auth
- Server-side profile scoping
- Upload validation limits
- Cloudflare OpenAI fetch fix
- Theme + accent preferences (`PreferencesBoot`)

---

## 4. Accidentally removed or weakened functionality

### Confirmed (code evidence)

1. **Subject category navigation in Conversation Mode**  
   Removed during Conversation Mode layout split. Must restore without forcing users to leave chat.

2. **Subject organization prominence**  
   Original product intent was a sticky left subject sidebar (“All Questions” + colored folders). Current UI is a compact horizontal `SubjectNav`. Functionality exists but presentation is weaker and easy to miss.

### Not found in Git (cannot restore from history)

- User-created custom category entities
- Category tables in Supabase
- Category IDs on study sets beyond `subject`
- Category associations for games/tutor threads beyond subject fields

**Restoration plan for categories (pending approval):** restore and elevate the original subject-folder system first; if you intended *custom* folders beyond subjects, confirm that so we can design a non-destructive extension (local + optional DB) without inventing a fake “original” schema.

### Other possible UX losses to verify with you

- Collapsible tutor question cards as the primary history metaphor (still in Explanation Mode; Conversation Mode replaced cards with chat bubbles)
- Classroom nav visibility depending on auth/onboarding state
- WelcomeHero vs PersonalizedDashboard swap (WelcomeHero still exists; home uses PersonalizedDashboard)

---

## 5. Database migrations

| File | Purpose |
| --- | --- |
| `001_profiles.sql` | Profiles / roles |
| `002_classrooms.sql` | Classrooms + members |
| `003_assignments.sql` | Assignments, progress, submissions |
| `004_classroom_teacher_workspace.sql` | Teacher workspace columns |
| `005_personal_coach.sql` | Tasks, goals, routines |
| `006_user_preferences.sql` | Preferences |
| `007_study_games.sql` | Games + progress |
| `008_lighthouse_pets.sql` | Pets |
| `009_classroom_v2.sql` | Classroom V2 extras |
| `010_live_sessions.sql` | Live sessions |
| `011_lighthouse_pets_state.sql` | Pets `state` jsonb |

No category migration exists today.

---

## 6. LocalStorage keys (guest / client data)

| Key | Data |
| --- | --- |
| `project-lighthouse.study-sets.v1` | Study sets |
| `project-lighthouse.study-games.v1` | Saved games |
| `project-lighthouse.pet.v1` | Pet |
| `project-lighthouse.preferences.v1` | Preferences |
| `project-lighthouse.coach.v1` | Coach activity helpers |
| `project-lighthouse.site-access.v1` | Access token message constant |

Preserve these keys during redesigns.

---

## 7. Broken / incomplete items observed in prior testing

| Item | Status |
| --- | --- |
| Game generation | Hardened; generation + play verified for trivia |
| Quick response latency | Improved via prompt/budget/history; still `gpt-4o-mini` (`gpt-4.1-nano` deprecated on this key) |
| Clerk ChunkLoadError | Not reproduced; CDN chunk currently 200 |
| Hydration | ProfileSummary mount-safe; signed-out home clean in prior check |
| Classrooms signed-out | Redirects to auth/home — expected |
| Dev server vs production build | Building can invalidate running Turbopack `.next` — restart required |

---

## 8. Preservation rules for Phase 1+

- Do not delete subject enums or `SubjectNav` behavior.
- Do not change localStorage keys without a migration/read-compat layer.
- Do not remove Conversation or Explanation modes.
- Do not regress study batch generation invariants.
- Do not remove access gate, Clerk, or Cloudflare OpenAI client.
- Reorganize navigation visually, but keep every current area reachable.
