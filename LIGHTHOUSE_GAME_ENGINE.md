# Project Lighthouse — Game Engine Plan (Phase 0)

Status: **Architecture evaluation. No engine dependency added yet.**

---

## 1. Current state

| Layer | Today |
| --- | --- |
| Library / create | `app/games/StudyGames.tsx` |
| Play | `app/games/GamePlayer.tsx` (~420 lines React UI) |
| Types / validate | `lib/games/types.ts`, `lib/games/validate.ts` |
| Generate | `app/api/games/generate/route.ts` (OpenAI JSON → validated definition → fallback) |
| Persist | localStorage + optional Supabase `study_games` |
| Runtime | DOM/React only — no canvas engine, no sprites, no physics |

### Why this is insufficient for Gimkit-class 2D games

Current modes are interactive study UIs (flip cards, match columns, choose answers, jeopardy board). They are valuable as **Interactive Study Games**, but they are not:

- Top-down or side-scrolling worlds
- Character movement with collision
- Resource sinks (bait, shops, upgrades)
- Tilemaps, cameras, or sprite animation pipelines

Lighthouse Fishing and later flagship titles require a real 2D runtime.

---

## 2. Engine options

| Option | Pros | Cons | Cloudflare / Next fit |
| --- | --- | --- | --- |
| **Phaser 3** | Mature 2D API, arcade physics, tilemaps, large community, TypeScript typings | Bundle size; careful dynamic import needed; canvas + audio quirks on iOS | Viable if loaded **client-only** after navigation to play route; do not run Phaser on Workers |
| **PixiJS + custom loop** | Lighter rendering core | Must build physics, input, scenes yourself | Good if we want minimalism; more engineering time |
| **Kaplay / smaller engines** | Faster to start | Smaller ecosystem; risk for long-term classroom support | Possible for prototypes |
| **Stay React-only** | Already shipping | Cannot meet flagship world gameplay | Reject for flagship 2D |

### Recommendation (pending approval)

**Phaser 3**, dynamically imported only inside a client `GameCanvas` mounted on immersive play routes (`/?area=games` play view or dedicated `/play/[gameId]` later).

Architecture:

```
Study content (validated JSON)
        ↓
Progression / economy adapter
        ↓
Phaser scene(s) + shared plugin pack
        ↓
React shell (HUD, pause, mute, exit, question modal)
```

Educational questions stay in React overlays fed by study-set adapters. Phaser never executes AI-generated JavaScript.

---

## 3. Shared engine capabilities (Phase 3 target)

- Movement: WASD, arrows, optional virtual joystick + contextual action button
- Collision + camera follow
- Tilemap environments
- Sprite sheets + idle/walk animations
- Inventory, resources, shops, unlock flags
- Objectives, checkpoints, pause/resume, mute, fullscreen
- Save slots in localStorage / signed-in progress table
- Reduced-motion: disable non-essential VFX

### Asset policy

- Original or properly licensed packs only
- Maintain `LIGHTHOUSE_ASSET_MANIFEST.md` (source, license, usage)
- No Gimkit/Finch proprietary art
- No emoji-as-sprite for finished flagship games

---

## 4. Content model

Keep extending `GameDefinition` for interactive study games.

Add a separate **WorldGameDefinition** for flagship titles:

- `engine: "phaser"`
- `worldId: "fishing" | ...`
- `studySetRef` / embedded item bank
- economy rates (bait per correct, sell prices)
- unlock graph

AI custom games may compose **trusted mechanic kits** (rooms, keys, quizzes, match panels) but cannot invent new engine code.

---

## 5. Flagship sequence

1. **Lighthouse Fishing** (Phase 4) — first complete loop  
2. Summit Rush, Farm Frontier, Crystal Caverns, Lost Expedition, Island Defense (Phase 5, one at a time)  
3. Multiplayer classroom worlds (Phase 8) after single-player reliability

### Lighthouse Fishing acceptance (from product brief)

A student can walk the map, earn bait from questions, fish with timing interaction, inventory/sell, buy upgrades, and unlock locations — without leaving a broken placeholder state.

---

## 6. Interactive study games (retain & polish)

Keep React/`GamePlayer` path for:

- Memory Match, Word Connect, sorting, timelines, escape-room UI, labs

These share study-set content with Phaser games through one content adapter so a chemistry set can power fishing *and* matching.

---

## 7. Cloudflare constraints

- Phaser runs in the browser only
- Workers serve static JS/assets; no Node canvas server rendering required
- Large asset packs via CDN or `public/games/...` with code-splitting
- Do not bundle Phaser into every page — dynamic `import()` on play

---

## 8. Near-term work (not started)

Phase 0 stops at this plan. After Phase 1–2 approvals:

- Phase 3: add Phaser dependency, blank coastal prototype scene, study-question modal bridge, save/load stub
- Fix any remaining generate/save/load defects before art polish
