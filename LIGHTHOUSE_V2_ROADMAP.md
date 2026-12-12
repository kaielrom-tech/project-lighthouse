# Project Lighthouse — Development Roadmap

Status: **Phase 0 complete. Phase 1 shell + organization foundation shipped locally (not committed).**

This file is the persistent plan for the platform upgrade. Update it after each phase.

Do not commit, push, or deploy unless explicitly requested.

Companion docs:

- `LIGHTHOUSE_FEATURE_INVENTORY.md` — full feature inventory + regressions
- `LIGHTHOUSE_DESIGN.md` — design system + reference study
- `LIGHTHOUSE_GAME_ENGINE.md` — Phaser recommendation + flagship plan

---

## Lighthouse 3.0 — Phase 0 findings (2026-12-11)

### Categories

Git history does **not** contain a deleted custom-category database. The original organizer is the **subject folder system** (All / Math / Reading / Writing / Science / History / General), introduced as a left subject sidebar and later moved into `SubjectNav`.

**Confirmed regression:** Conversation Mode no longer shows `SubjectNav`. Explanation Mode and Study Tools still do. That is the primary “categories disappeared” bug to fix first in Phase 0 completion / Phase 1 shell work.

If you also want *user-created* folders beyond subjects, that would be a **new** non-destructive extension (not a restore). Please confirm.

### Games quality

Current games are React interactive study UIs. They are not Gimkit-class 2D worlds. Recommendation: Phaser 3, client-only dynamic import, shared economy/question adapter, Fishing as first flagship after foundation phases.

### Design references

Linear, ChatGPT, Brilliant, Quizlet, Gimkit, and Finch public surfaces were inspected. Signed-in-only ChatGPT/Finch depth is limited on public pages; that limitation is noted in `LIGHTHOUSE_DESIGN.md`.

### Preservation

Uncommitted V2 work (games, pets, preferences, chat streaming, classroom extras) remains in the working tree and must be preserved through the redesign. No commits/pushes performed.

---

## Lighthouse 3.0 — Phase 0 completion (approved)

Approved scope: restore subject folders **and** add optional custom user categories (create/rename/color/delete; delete does not delete contents). Consistent across AI Tutor, Study Tools, and Study Games.

Implemented:

1. `lib/categories` + `OrganizationRail` (subjects primary, custom categories secondary).
2. Conversation Mode + Explanation Mode organization rail.
3. Study Tools + Study Games filtering, assignment, and non-destructive category delete.
4. Existing subject associations / study sets / games preserved.

---

## Lighthouse 3.0 — Proposed Phase 1 (Professional visual foundation)

**Goal:** shell + design system without sacrificing features.

### In scope

- Tokenized design system (proposed navy/blue palette mapped to CSS variables; keep accent + dark mode)
- Collapsible left app sidebar + compact header
- Responsive drawer for tablet/mobile
- Home dashboard using real data only
- Shared button/input/tab/empty/error components
- Re-surface subject/category organization in Tutor + Study
- Move Games/Pets out of a buried “More” menu into clear destinations
- Keep Conversation Mode bottom composer behavior

### Out of scope for Phase 1

- Phaser / Fishing
- Pet art overhaul
- Multiplayer
- Broad Study Tools rewrite beyond shell integration
- Paid services / dependency upgrades unrelated to the shell

### Exit criteria

- Lint + production build pass
- All existing areas reachable
- Subject filtering works in Conversation and Explanation
- Desktop + one mobile viewport spot-checked
- Docs updated; stop for approval before Phase 2

---

## Current platform snapshot

Project Lighthouse is a Next.js 15 + TypeScript app with:

- Clerk authentication (optional for tutor/study; required for coach, classrooms, profile)
- Site-wide access gate (`LIGHTHOUSE_ACCESS_CODE`)
- Supabase via server-only service-role client
- OpenAI (`gpt-4o-mini`) for tutor, study generation, and coach chat
- Cloudflare Workers + OpenNext deployment
- Client-side AI Tutor, Study Tools, Personal Coach, Classrooms

### Existing routes

| Surface | Path |
| --- | --- |
| Home (tutor / study / coach via `?area=`) | `/` |
| Account settings | `/account` |
| Onboarding | `/onboarding` |
| Access gate | `/access` |
| Classrooms | `/classrooms`, `/classrooms/[id]`, join/new |
| Assignment creation | `/classrooms/[id]/assignments/new` |
| Chat API | `POST /api/chat` |
| Study generate API | `POST /api/study/generate` |
| Coach APIs | `/api/coach/tasks`, goals, routines, chat |
| Profile API | `/api/profile` |
| Classroom APIs | `/api/classrooms/*` |

### Existing migrations

1. `001_profiles.sql` — profiles
2. `002_classrooms.sql` — classrooms + members
3. `003_assignments.sql` — classroom_content, assignments, progress, attempts, written submissions, tutor_sessions
4. `004_classroom_teacher_workspace.sql` — subject / starter_prompt columns
5. `005_personal_coach.sql` — coach_tasks, goals, milestones, routines, completions

All tables are accessed server-side with the service role. There are no permissive public RLS policies.

---

## 1. What is already implemented

### AI Tutor
- Question/answer cards with follow-ups
- Grade, explanation style (simple / normal / advanced), subject
- Single attachment: PDF, PNG, JPG, WEBP, max 8 MB
- Drag-and-drop of one file, paste of one image
- Structured JSON response (`reply` + `followUps`)
- File analysis via OpenAI Responses API

### Study Tools
- Study set builder: topic, notes, learning card, or one PDF/image
- Vocabulary, key definitions, flashcards, quiz
- Batched generation with generation IDs, monotonic progress, remaining-only batches
- LocalStorage persistence for study sets and progress
- Add More, quiz attempts, flashcard ratings

### Personal Coach
- Today / Tasks / Goals / Routines / Coach chat
- Authenticated, profile-scoped APIs
- Privacy comments in migrations: never shared with teachers
- Greeting uses preferred display name from profile

### Classrooms
- Teacher create/edit/archive/delete, join codes, student join/leave, roster remove
- Assignment creation for quiz, flashcards, study set, AI tutor task, written assignment
- Draft vs published, due dates, attempt limits, required study activities
- Teacher tabs: Overview, Assignments, Students, Student Work, Live, Settings

### Auth / profile / access
- Clerk sign-in, onboarding by role, account display name + grade/school
- Access cookie gate in middleware

---

## 2. What is partially implemented

| Area | Current state |
| --- | --- |
| File uploads | Single file only in Tutor and Study Set creation. Mixed types and multi-file not supported. |
| Tutor response style | Explanation depth exists (`simple`/`normal`/`advanced`). No Quick/Balanced/Detailed length control. No conversation vs explanation mode. |
| Tutor streaming | Responses are fully buffered JSON. No token streaming, no Stop button. |
| Personal Coach | Feature-complete CRUD + chat, but error UI is generic and has no retry action beyond reload. |
| Classrooms | Create/list assignments works. Student submission, grading, gradebook, and analytics are not built. |
| Student Work tab | Placeholder; student selector is disabled. |
| Live classroom | Placeholder tab; Create Live Session is disabled. |
| Tutor sessions table | Schema exists in `003_assignments.sql`, but Tutor chat currently lives only in React state, not persisted. |
| Welcome hero | Local study activity greeting exists, not a personalized dashboard. |
| Themes | CSS variables exist for a single light theme. No dark/system/accent preferences. |

---

## 3. What is missing

- Multi-file upload (up to 10), mixed types, per-file status/remove
- Additional document types (presentations, worksheets as Office docs) beyond PDF/images
- Response length preference persisted per user
- Tutoring style: Conversation vs Explanation
- Streaming + cancellation for tutor (and later study generation where useful)
- Study Games section, game engine, saved games
- Lighthouse Pets
- Gradebook, CSV export, teacher analytics, student assignment inbox
- Live sessions / realtime participation
- User preference storage across devices
- Automated tests (no test files currently)

---

## 4. What can be reused

- `lib/openai/server.ts` — Cloudflare-safe OpenAI client
- `lib/supabase/server.ts` + `requireCompletedProfile` / `requireRole` / classroom auth helpers
- `lib/access/*` and middleware gate
- Study generation batching: `generateOrchestrator.ts`, `lib/study/limits.ts`, `lib/study/dedupe.ts`
- Quiz / flashcard / study set engines for assignment snapshots and later game sources
- Assignment content payload pattern (`classroom_content.payload`)
- Profile `display_name` for greetings
- Existing design tokens in `app/globals.css`
- Classroom roster, join codes, assignment create/list APIs
- `tutor_sessions` visibility model for later classroom tutor assignments

---

## 5. Database migrations required (non-destructive)

Apply only when the matching phase begins. Never recreate existing tables. Never delete user data.

| Migration | Phase | Purpose |
| --- | --- | --- |
| `006_user_preferences.sql` | 1 (and 2) | Per-profile prefs: response length, tutoring style; later theme, accent, dashboard layout, hidden features |
| `007_study_games.sql` | 3 | Saved games, definitions JSON, progress/attempts |
| `008_lighthouse_pets.sql` | 4 | Pet profile, XP, cosmetics, unlocks; no decay/death fields |
| `009_classroom_v2.sql` | 5 | Assignment type expansion (`game`, `practice`), grading settings, completion requirements; indexes for gradebook queries |
| `010_live_sessions.sql` | 6 | Sessions, participants, answers, reports, reconnect tokens |

Phase 1 preference columns can live on a new `user_preferences` table keyed by `profile_id`, not by altering `profiles` destructively.

Study sets currently live in browser localStorage. Games and pets should persist in Supabase for signed-in users. Guest tutor/study users can keep localStorage fallbacks.

Manual step: run new SQL in the Supabase SQL editor (or existing migration process) after each phase that adds tables.

---

## 6. Architectural challenges

1. **Home is a single client page** (`HomeClient`) switching Tutor / Study / Coach. New sections (Games, Pets) need navigation that does not bloat this page.
2. **Study sets are localStorage-only.** Cross-device dashboard recents, teacher assignment from “existing study sets”, and saved games need a persistence decision. Prefer additive cloud storage for new features; do not force-migrate existing local sets in Phase 1.
3. **Chat currently returns complete JSON.** Streaming structured `{ reply, followUps }` is harder than streaming plain text. Phase 1 should stream the Markdown reply and attach follow-ups at the end (SSE or chunked text), while keeping a JSON fallback.
4. **Multi-file analysis cost.** Sending 10 PDFs as base64 to OpenAI on every follow-up is expensive and can exceed Worker memory/time. Need hashing/caching of extracted context per conversation, plus size/page limits.
5. **Cloudflare Workers limits.** Large multipart bodies, CPU time, and memory constrain file processing. Prefer per-request limits and avoid Node-only parsers that break OpenNext.
6. **Realtime on Cloudflare.** Supabase Realtime uses WebSockets from the browser to Supabase, which can work without Durable Objects. Confirm project Realtime is enabled before Phase 6. Avoid adding Durable Objects unless Realtime is insufficient.
7. **Assignment lifecycle is incomplete.** Creation exists; student take/submit/grade does not. Classroom V2 depends on finishing this before dashboards are meaningful.
8. **Preferences for signed-out users.** Tutor is usable signed out. Length/style can persist in localStorage when signed out, and sync to Supabase when signed in.

---

## 7. Security and performance risks

- Never trust client-provided profile IDs; always derive owner from Clerk session (already the pattern).
- Multi-file uploads increase abuse surface: enforce count, MIME allowlist, per-file and total byte limits, and reject unknown types.
- Do not log file contents, prompts, or secrets (existing safe-log pattern).
- Service role bypasses RLS; every query must filter by authenticated `profile_id` or classroom membership.
- Teachers must not read coach tables, private tutor chats, or pets.
- AI-generated games must be JSON definitions rendered by trusted components — never `eval`, never injected HTML/JS.
- Streaming responses must not leak system prompts.
- Live leaderboards must not expose grades; rankings optional and teacher-controlled.
- Large generation must keep the existing single-job, monotonic-progress, bounded-retry behavior.
- OpenAI cost: cache file analysis, cap tokens by response length, avoid regenerating unchanged attachments.

---

## 8. New dependencies or services

Prefer **no new runtime dependencies** unless a gap is proven.

| Need | Plan |
| --- | --- |
| PDF/image analysis | Existing OpenAI file/image inputs |
| DOCX / PPTX | Phase 1: accept if we can extract text server-side without heavy native modules. If a library is required, choose a Workers-compatible package after a compatibility check. Until then, document PDF/images as fully supported and Office files as extract-or-reject with a clear error. |
| Streaming | Native `ReadableStream` / SSE; no extra package |
| Charts (Phase 5) | CSS/SVG first; add a small chart library only if needed |
| Realtime (Phase 6) | Supabase Realtime via existing `@supabase/supabase-js` (browser client with anon key + server-issued channel auth). May need a carefully scoped Realtime policy; keep service role off the client. |
| File storage | Optional later: Supabase Storage for large attachments. Phase 1 can process in-request without storing originals. |

`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` already exists in `.env.example` but the app currently uses the service role only. Phase 6 may need a server-minted Realtime token pattern that does not expose the service role.

---

## Phase status

| Phase | Status |
| --- | --- |
| Audit + roadmap | Complete |
| Phase 1 — Core improvements | Implemented |
| Phase 2 — Personalization | Implemented |
| Phase 3 — Study Games | Implemented |
| Phase 4 — Lighthouse Pets | Implemented |
| Phase 5 — Classroom V2 | Implemented |
| Phase 6 — Live Sessions | Implemented with polling |
| Phase 7 — Final review | Lint and production build passed |

After each phase: lint, production build, relevant tests, file list, migrations, manual config, limitations, roadmap update, then stop for review.

---

## Phase 1 plan — Core improvements (proposed)

Scope only:

1. Audit verification of Personal Coach
2. Multiple file uploads
3. AI response length
4. AI tutoring styles
5. Streaming and cancellation

### 1.1 Personal Coach reliability

Verify, do not assume:

- Env/Supabase connectivity and whether `005_personal_coach.sql` tables respond
- Clerk session required; 401/403 vs 500 distinguished in UI
- Tasks, goals, routines, completions, coach chat routes
- Loading and error states

Fixes if verified broken:

- Surface specific recoverable errors (unauthorized, onboarding incomplete, tables missing, temporary outage)
- Add Retry buttons on Coach home and Tasks (and Goals/Routines if they share the same failure mode)
- Keep privacy: coach queries remain `profile_id` of the signed-in user only

If tables are missing, document the manual migration step. Do not drop or recreate tables.

### 1.2 Multiple file uploads

Shared compact uploader used by Tutor and Study Set creation:

- Max 10 files
- Multi-select + drag-and-drop + paste where applicable
- Mixed allowed types
- File name, size, status, individual remove
- Per-file errors that do not discard valid files

Proposed limits (tunable constants):

- Per file: 8 MB (existing)
- Total payload: 24 MB
- Max files: 10

Server:

- Accept `attachment` as multiple form fields
- Validate each file; return which file failed
- Label sources in the prompt (`Source 1: filename`) so the model can cite them
- Include all files in one analysis request
- Hash file bytes + name to skip re-encoding identical files on follow-ups within the same conversation (client sends files again only when the set changes; server can reuse extracted notes keyed by hash in memory only if safe — otherwise re-send but skip duplicate hashes in one request)

Supported types for Phase 1:

- Keep PDF, PNG, JPEG, WEBP as fully supported
- Add GIF if vision accepts it
- Presentations/Office: attempt only if Workers-safe extraction is feasible; otherwise reject with a clear message and keep the rest of the batch

Preserve single-file behavior for existing clients if any.

Study generation must keep batched orchestration and generation-job locking.

### 1.3 Response length

Values: `quick` | `balanced` | `detailed`. Default: `balanced`.

Server maps length to:

- System instructions for verbosity
- `max_tokens` / `max_output_tokens` budgets

Persist:

- Signed-in: `user_preferences.response_length`
- Signed-out: localStorage

UI: compact control near the composer (popover or small selects), not large buttons.

### 1.4 Tutoring styles

Values: `conversation` | `explanation`. Default: `explanation` (matches current direct teaching) unless product preference says otherwise. Independent of length and of existing simple/normal/advanced depth.

- Conversation: questions, checks for understanding, guided discovery without withholding when the student asks directly
- Explanation: organized, direct, not every reply turned into a quiz

Same compact settings control as response length.

### 1.5 Streaming and cancellation

- Stream tutor replies where the runtime supports it
- Show tokens as they arrive
- Stop button aborts via `AbortController`; keep partial text
- Follow-ups generated after the reply completes, or requested as a short second call only if needed
- File-based Responses API: stream if supported; otherwise keep buffered with a clear loading state

Do not change study generation into overlapping jobs.

### Phase 1 expected files (approximate)

- `LIGHTHOUSE_V2_ROADMAP.md` (updates)
- Shared upload component + helpers
- `app/HomeClient.tsx`, tutor composer styles
- `app/study/builder/MaterialStep.tsx`, `StudySetBuilder.tsx`, generate client payload
- `app/api/chat/route.ts`
- `app/api/study/generate/route.ts`
- `app/coach/PersonalCoach.tsx`, `TasksPanel.tsx`, possibly other coach panels
- `lib/preferences/*`, `app/api/preferences/route.ts` (if signed-in persistence is in Phase 1)
- `supabase/migrations/006_user_preferences.sql`

### Phase 1 manual configuration

- Apply `006_user_preferences.sql` in Supabase if preference persistence is included
- Confirm `005_personal_coach.sql` has been applied in the environment under test
- No new secrets expected

---

## Phase 2 plan — Personalization

- Personalized home dashboard with preferred name greeting
- Light / dark / system theme + accessible accent colors
- Dashboard widget visibility/order
- Hide optional features
- Recent materials, assignments, tasks shortcuts
- Save preferences across devices for signed-in users
- Keep Lighthouse visual identity

Depends on `user_preferences` from Phase 1, extended rather than replaced.

---

## Phase 3 plan — Study Games

- New nav section
- Trusted game engine + schema validation
- Game types: matching, trivia, jeopardy-style, vocabulary, timed challenge, memory, fill-in-the-blank, category sort; custom described games mapped onto engine types
- Sources: uploads, study sets, notes, topic, instructions, vocabulary, teacher material
- Scoring, difficulty, instructions, feedback, replay, progress, saved games
- No AI-generated code execution

Migration: `007_study_games.sql`

---

## Phase 4 plan — Lighthouse Pets

- Optional companion, species, name, growth, XP, cosmetics, home
- XP from meaningful study, quiz, games, review, assignments
- No death, sickness, missed-day punishment, loot boxes, or manipulative streaks
- Feature can be hidden via preferences
- Supabase persistence, owner-only access

Migration: `008_lighthouse_pets.sql`

---

## Phase 5 plan — Classroom V2

First finish assignment take/submit/grade for existing types.

Then:

- Teacher dashboard summaries
- Gradebook with filters, sorting, manual adjustments, CSV export
- Student upcoming / completed / missing views
- Written response grading + feedback
- Game and practice assignment types
- Analytics that separate scored performance from inferred recommendations
- Teachers see classroom-authorized data only

Migration: `009_classroom_v2.sql`

---

## Phase 6 plan — Live sessions

- Teacher create/start/pause/end, session code, difficulty, individual vs collaborative
- Student join, answer, feedback, reconnect
- Real-time results for teachers
- Post-session report and commonly missed questions
- Rankings optional; no public grade exposure
- Supabase Realtime + server authorization

Migration: `010_live_sessions.sql`  
Manual: enable Realtime on the Supabase project if not already enabled.

---

## Phase 7 plan — Final review

- Performance, security, accessibility, mobile
- Regression of tutor, study generation, coach, classrooms, access gate
- Interface consistency
- Lint + production build

---

## Guardrails for all phases

- Upgrade in place; do not rebuild
- Preserve Clerk, Supabase, Cloudflare/OpenNext, access gate
- Secrets stay server-side
- Non-destructive migrations only
- No automatic deploy, commit, or push
- Stop after each phase for review

## Implementation notes

Apply migrations `006` through `010` in the Supabase SQL editor before using signed-in preference sync, saved games, pets, classroom V2 extras, and live sessions.

Live sessions currently refresh by polling every two seconds. That keeps the feature working without enabling Supabase Realtime. Rankings stay off unless a teacher turns them on.

Office files still need to be exported as PDF. Game definitions are validated JSON rendered by the trusted player.

Guest progress for games and pets stays in this browser. Signed-in users save to Supabase when the matching tables exist.

## Functionality, performance, and experience refinement

This pass focuses on existing features.

### Study Games
- Generation accepts a topic, notes, study sets, custom instructions, and multiple uploads.
- PDF and image uploads are read for study content before the game is created.
- Invalid or failed AI output falls back to a playable game built from the supplied material, with a warning.
- Errors name the failed step and the creation screen offers Try again. A second generation cannot start while one is running.
- The library lists game types, recently played games, saved games, and classroom assignments.
- Game types use their own play mechanics, including matching, memory, jeopardy, sorting, treasure hunt, word puzzle, and adventure.
- Custom games are rendered from validated JSON. Generated code is not executed.

### Conversation and response speed
- Conversation Mode keeps the composer at the bottom, scrolls the message history separately, and continues the same thread.
- Enter sends. Shift + Enter inserts a new line. Stop remains available while a reply is streaming.
- Quick, Balanced, and Detailed are applied on the server with different prompts and output budgets.
- Quick uses a shorter prompt, a 180-token budget, and the last 4 messages. Balanced keeps the last 8. Detailed keeps the last 12.
- Replies stream. Later conversation turns do not resend earlier attachments unless new files are added.
- `gpt-4.1-nano` is deprecated for this API key, so Quick stays on `gpt-4o-mini`. A failed model switch is not attempted.
- Measured example for “Why do plants need sunlight?”: Quick 359 characters, 69 output tokens, first token 593 ms, total 1303 ms. Balanced 1661 characters, 398 output tokens, total 4109 ms. Detailed 2842 characters, 691 output tokens, total 6545 ms. Model `gpt-4o-mini`, one API call, streamed.

### Lighthouse Pets
- First visit shows adoption for 16 animals with original SVG artwork.
- The pet home shows the animal in an environment, with optional care, accessories, and minigames.
- Growth stages change the drawing. Baby, young, adult, and fully grown forms differ in size and details.
- Hunger and happiness ease toward a comfortable level after a break. Pets do not die or become permanently unwell.
- Local pet state persists in this browser. Signed-in saves use the pets table. Apply `011_lighthouse_pets_state.sql` to store care, inventory, and adoption state on the server. If that column is missing, appearance still saves.

### Clerk and hydration
- Clerk is configured once in `app/layout.tsx` with `@clerk/nextjs` 7.7.0.
- The previously reported chunk `https://sound-man-28.clerk.accounts.dev/npm/@clerk/ui@1.47.2/dist/7181_ui_10e788_1.47.2.js` currently returns HTTP 200.
- The ChunkLoadError was not reproduced during this review. If it returns, reload the page, then clear site data for the Clerk development host if the browser kept a failed chunk.
- Home load did not show a hydration error. Profile labels still start empty and read the cached name after mount.

### Migrations and setup
Apply in order when the matching feature should save for signed-in users:

1. `001_profiles.sql`
2. `002_classrooms.sql`
3. `003_assignments.sql`
4. `004_classroom_teacher_workspace.sql`
5. `005_personal_coach.sql`
6. `006_user_preferences.sql`
7. `007_study_games.sql`
8. `008_lighthouse_pets.sql`
9. `009_classroom_v2.sql`
10. `010_live_sessions.sql`
11. `011_lighthouse_pets_state.sql`

Manual setup: keep `OPENAI_API_KEY`, Clerk keys, Supabase keys, and the site access settings in the local environment. Guest games and pets work from browser storage without the new pet state column. Signed-in game saves need `007_study_games.sql`. Signed-in pet appearance needs `008_lighthouse_pets.sql`.
