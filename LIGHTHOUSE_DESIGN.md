# Project Lighthouse — Design Specification (Phase 0 draft)

Status: **Draft for approval. No broad visual foundation implementation until approved.**

Informed by publicly available product interfaces. No proprietary assets or code will be copied.

---

## 1. Design references inspected

| Product | Access | Takeaways for Lighthouse |
| --- | --- | --- |
| **Linear** (`linear.app`, design-refresh article) | Inspected | Dimmed sidebar so work surface leads; compact header actions; fewer competing icons; structure felt through spacing more than heavy borders; restrained palette; consistent controls |
| **ChatGPT** (`chatgpt.com`) | Inspected (marketing/entry surface) | Composer-centered chat; attachment affordance near input; conversation as primary canvas; compact secondary settings |
| **Brilliant** (`brilliant.org`) | Inspected | Interactive visual learning over answer-dumping; guided steps; shared canvas metaphor; mastery tracking without fake vanity metrics |
| **Quizlet** (`quizlet.com`) | Inspected | Study library + clear “how do you want to study?” modes; teacher/student entry points; set-centric organization |
| **Gimkit** (`gimkit.com`, `help.gimkit.com`) | Inspected | Earn resources by answering → spend in a real game loop; multiple distinct modes; host/live kits; cosmetics through play; questions support gameplay rather than replace it |
| **Finch** (`finchcare.com`) | Inspected (limited public surface) | Companion as emotional center; care tied to healthy habits without cruelty; illustrated friendliness |

### Access limitations

- ChatGPT and Finch public pages expose less of the signed-in product than a logged-in session. Deeper interaction patterns are inferred from public marketing/help surfaces plus prior product knowledge, not from authenticated app walks.
- Gimkit help confirms mode/host/assignment structure; full 2D sprites were not scraped as assets (and will not be).

---

## 2. Product identity

**Lighthouse** = guidance, discovery, calm progress.

- Professional cores (Home, Tutor, Study, Coach, Classrooms): restrained, Linear-like clarity.
- Expressive cores (Games, Pets): illustrated and playful, still sharing tokens, type, and shell.
- Audience: middle school, high school, teachers — neither babyish nor sterile corporate.

### Palette (proposed light mode)

| Token | Value | Role |
| --- | --- | --- |
| `--lh-navy` | `#142B46` | Headings, sidebar ink |
| `--lh-blue` | `#3569D4` | Interactive primary |
| `--lh-bg` | `#F5F7FA` | App background |
| `--lh-surface` | `#FFFFFF` | Panels |
| `--lh-text` | `#172B42` | Body |
| `--lh-muted` | `#64748B` | Secondary |
| `--lh-border` | `#E2E6ED` | Hairlines |
| `--lh-gold` | `#E6B86A` | Rare accent (progress, pets, awards) |

Preserve existing accent preference system (blue / teal / violet / amber / rose) and light / dark / system themes. Map proposed tokens onto CSS variables without breaking saved preferences.

### Typography

Current fonts: Fraunces (display) + Source Sans 3 (body).

**Proposal for Phase 1:** keep a restrained display option for brand moments if desired, but standardize app UI on a professional sans (Inter or keep Source Sans 3 if Inter install/CDN is problematic on this network). Sizes:

- Page titles 28–32px
- Section 18–20px
- Body 14–16px
- Nav 14px
- Meta 12–13px

### Spacing / radius / controls

- Space scale: 4, 8, 12, 16, 20, 24, 32, 40, 48
- Control height: 36–40px standard; 32px compact; ≥44px touch where practical
- Radius: 6–8px controls; 10–12px panels
- Shadows: floating only

---

## 3. Application shell (Phase 1 target)

### Desktop

- Left sidebar ~220–240px, collapsible
- Groups:
  - **Learn:** Home, AI Tutor, Study Tools, Study Games
  - **Organize:** Personal Coach, Classrooms
  - **Personal:** My Pet, Settings / Account
- Compact top header: page title, breadcrumbs, contextual actions
- Active state: quiet indicator, not a loud pill cluster
- Subject/category rail: restore as a first-class organizer inside Tutor + Study (and later Games library filters)

### Tablet / mobile

- Drawer navigation (not a shrunk desktop shell)
- Bottom-safe composer in Conversation Mode
- Touch targets for game/pet controls

---

## 4. Home dashboard (Phase 1 target)

Use real data only:

- Greeting with display name when available
- One primary CTA (Continue learning / Ask tutor)
- Compact quick actions
- Recent study sets
- Subject categories entry
- Upcoming assignments / tasks when signed in
- Optional pet preview (preference-gated)

No invented percentages.

---

## 5. AI Tutor design

### Conversation Mode

Messaging-app pattern (already partially implemented): history scroll + bottom composer + streaming + Stop + attachments + length/style menu.

**Must restore:** subject/category controls accessible without leaving chat (compact selector or side rail).

### Explanation Mode

Reading layout retained; subject filter + card history retained.

### Preferences

Single compact menu near composer — not stacked preference cards.

---

## 6. Study Tools design

Quizlet-inspired library:

- Search, subject filters, recent, create
- Modes as clear destinations from a set overview
- Advanced generation settings collapsed by default
- Preserve batch generation reliability

---

## 7. Games & Pets visual split

| Area | Visual language |
| --- | --- |
| Study Games library | Cover art grid, expressive but organized |
| Fullscreen play | Immersive; exit control only |
| Pets | Illustrated environment center stage; care controls secondary |

---

## 8. Component system (Phase 1 deliverable)

Centralize under existing CSS-variable architecture (`app/globals.css` + shared modules):

Buttons (primary / secondary / outline / ghost / icon / destructive), inputs, selects, search, tabs, tooltips, menus, dialogs, tables, loaders, empty/error/toast, progress.

Every interactive state: hover, focus, selected, disabled, pressed, loading.

---

## 9. Explicit non-goals for Phase 1

- No Phaser integration yet (Phase 3)
- No new flagship fishing game art yet (Phase 4)
- No multiplayer realtime (Phase 8)
- No paid services
- No deletion of existing features

---

## 10. Baseline visual notes (current)

- Top horizontal nav + “More” for Games/Pets
- Soft blue surfaces; many soft cards
- Conversation Mode improved but still sparse
- Games library improved with type hints; not yet a cover-art storefront
- Pets adoption/home exist; art is original SVG, not illustrated rooms
