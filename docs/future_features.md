# ShatterApp — Future Features & User Feedback

> Living document. Add new suggestions as they come in. Each entry includes the original request, implementation options, and a recommended approach.

---

## Status Legend
- `[ ]` Not started
- `[~]` In progress
- `[x]` Done

## Priority / Effort Legend
- **Priority:** High / Medium / Low
- **Effort:** S (≤1d) / M (≤3d) / L (≤1w) / XL (>1w)

---

## Roadmap Snapshot (audited 2026-06-08)

| # | Feature | Status | Priority | Effort | Target | Work remaining (with Claude support) |
|---|---------|--------|----------|--------|--------|--------------------------------------|
| #1 | Cohesion-Aware Randomizer + Skirmish Build Mode | `[x]` **Done** | High | L | shipped **v2.18.0** | **0** — shipped PR #42 |
| #2 | Landscape Lockout Override + Tablet Support | `[x]` **Done** | Medium | S | shipped **v2.15.3** | **0** — shipped PR #39 (2026-04-29) |
| #3 | 2v2 Multiplayer Mode | `[x]` **Done** | Medium | XL | shipped **v2.19.0** | **0** — shipped PR #44 (server) + #45 (client) |
| #5 | Second Stance for Secondary & Support (Custom Builder) | `[x]` **Done** | Medium | S | shipped **v2.20.0** | **0** — shipped PR #47 |

> **Version re-point note:** the original targets (v2.16.0 / v2.17.0) were consumed by errata + new-unit releases instead. #1 and #3 are re-pointed to v2.18.0 / v2.19.0. #2 already shipped early in v2.15.3.

---

## #1 — Cohesion-Aware Randomizer + Skirmish Build Mode

**Status:** `[x]` **Done** — shipped **v2.18.0** (PR #42)
**Priority:** High
**Effort:** L
**Target version:** v2.18.0 *(was v2.16.0 — re-pointed)*

> **Short description:** Replace the fixed 2-squad randomizer with a controllable generator — a 5-level "cohesion" slider (Locked → Chaos), support for 1/2/3/4-squad modes, an owned-only filter, and an optional mission randomizer. Also introduces a new single-squad **Skirmish** build mode (prerequisite for #3).

### Audit Findings (2026-06-08) — ✅ Plan still valid

| Reference | Verdict | Note |
|---|---|---|
| `randomBuild.ts` `generateRandomStrikeForce()` (26–134) + helpers `eraSet`/`eraCompatible`/`sharesTag` (7–24) | ✅ Accurate | Signature: `(characters, currentSquads: [Squad,Squad], options) → [Squad,Squad] \| null`. Will widen the tuple to `Squad[]`. |
| `BuildMode` union in `types/index.ts:134` | ⚠️ Drift | Now `'standard' \| 'threemiere' \| 'premiere'` — a **3-squad `threemiere`** mode was added since the plan. Generator must distribute across 1–4 squads, not just 2/4. |
| `activeSquadCount` computed | ✅ | Now at `strikeForce.ts:123–127` (was 134). |
| `hasStrikeForceConflict()` | ⚠️ Location | Lives in `types/index.ts:299–312`, imported into the store — not defined in the store. |
| StrikeForcePanel selector (135–152) + inline 🎲/Owned buttons (77–93) | ✅ Accurate | |
| BuildView `handleRandom()` (34–51) | ✅ Accurate | |
| Slider pattern `StancesForm.vue` + toggle pattern `SettingsPanel.vue` | ✅ Accurate | `accent-sw-gold` native range sliders confirmed. |
| Test files `randomBuild.spec.ts` / `strikeForce.spec.ts` | ⚠️ Already exist | **Extend** the existing specs rather than create them. |
| `Character.tags` is `string[]` | ✅ | |

**Work estimate (with Claude support): ~4–6 focused hours.** No architectural surprises. Main additions vs. the original plan: (a) account for the existing `threemiere` 3-squad mode in the generator, (b) extend existing test files instead of creating them.

**Context:** The current randomizer (`src/utils/randomBuild.ts`) only generates a fixed 2-squad strike force with a soft tag-synergy preference. Players want (a) control over how *cohesive* the generated squads feel, (b) support for any of the 1/2/3/4-squad build modes the app supports, and (c) an option to randomize the mission alongside the squads. There is also no existing way to build a single-squad list, which Feature #3 (2v2 multiplayer) also needs.

### Cohesion Spectrum (5 levels)

| Value | Label | Behavior |
|---|---|---|
| 0 | Locked | Hard-filter the pool to one random `swpCode`. All units come from the same pack. Falls back to Pack-Loyal if no pack can satisfy constraints. |
| 25 | Pack-Loyal | 5× weight for units sharing the squad's primary `swpCode`. |
| 50 | Tag-Aligned | 3× weight for units sharing at least one tag with the squad's primary. *(Closest to current behavior.)* |
| 75 | Loose | 1.5× weight for tag-sharing units. |
| 100 | Chaos | No cohesion weighting. Random valid pick from the whole eligible pool. |

Hard constraints (era compatibility, PC ≤ SP budget, character-type uniqueness, name uniqueness) are always enforced regardless of cohesion.

### Recommended Approach

1. Add `'skirmish'` to `BuildMode` union in `src/types/index.ts`; extend `activeSquadCount` computed in `src/stores/strikeForce.ts:134` to return 1 for skirmish. Update `hasStrikeForceConflict()` (lines 299–312) to accept variable-length `Squad[]` (1–4).
2. Rewrite `generateRandomStrikeForce()` in `src/utils/randomBuild.ts:26–134` to accept `{ squadCount: 1|2|3|4, cohesion: 0|25|50|75|100, ownedSwpCodes?: Set<string> }` and return `Squad[] | null`. Reuse existing `eraSet`, `eraCompatible`, `sharesTag` helpers (lines 7–24). Add `cohesionWeight()` for weighted selection.
3. Persist `cohesion` and `randomizeMission` prefs on the strikeForce store (both default: `cohesion=50`, `randomizeMission=false`).
4. In `src/components/build/StrikeForcePanel.vue`: add Skirmish button to the build-mode selector (lines 136–152); remove the inline 🎲 Random / Owned buttons (lines 77–93); add a new **Random Generator** section with cohesion slider (native `<input type="range" step="25">` with `accent-sw-gold` per `src/components/custom/phase4/StancesForm.vue:70–95`), owned-only toggle, "Randomize mission too" checkbox, dynamic "Will generate: N squads" label, and Generate button.
5. Update `src/views/BuildView.vue` `onRandom` handler (lines 34–51) to pull `cohesion`, `buildMode`, `activeSquadCount` from the store, call the new generator, distribute results back to `squads` / `extraSquads`. When `randomizeMission` is on, pick a random entry from the missions store and call `sfStore.setMission()`.

### Implementation Notes

- **UI pattern reuse:** slider = native `<input type="range">` + `accent-sw-gold`; toggle rows copy the markup at `src/components/collection/SettingsPanel.vue:109–134` for visual consistency.
- **Cohesion=0 fallback:** if no single pack has enough Primary/Secondary/Support units to fill `squadCount` squads, downgrade to Pack-Loyal and surface a subtle notice (toast or inline caption).
- **Tag array:** `Character.tags` is already `string[]` (parsed in `scraper/normalise.ts:88–94`); no re-parsing needed.
- **Tests:** create `tests/unit/utils/randomBuild.spec.ts` covering squadCount 1 & 4, cohesion 0 (Locked pack) + 100 (Chaos distribution), owned-only filter, null return on impossible pool. Create `tests/unit/stores/strikeForce.spec.ts` covering `activeSquadCount` across all 4 modes, skirmish clears `squads[1]` + both `extraSquads`, `hasStrikeForceConflict` detects duplicates across 3- and 4-squad forces.

### Acceptance Criteria
1. Skirmish button in StrikeForcePanel selector; clicking shows exactly one squad slot in BuildView.
2. Random Generator section visible with 5-label cohesion slider highlighting the current value.
3. "Will generate: N squads" line updates immediately when buildMode changes.
4. Cohesion=0 generates a force where all units share one `swpCode`, with graceful fallback if impossible.
5. Cohesion=100 produces valid strike forces with no tag/pack bias.
6. Owned-only toggle is respected at every cohesion level.
7. Premiere mode fills all 4 squads with no duplicate units or character types.
8. Cohesion and "Randomize mission too" preferences persist across reload.
9. "Randomize mission too" checkbox assigns a random mission when checked; leaves mission untouched when unchecked.

---

## #2 — Landscape Lockout Override + Tablet Support

**Status:** `[x]` **Done** — shipped **v2.15.3** (PR #39 `9d1281c`, 2026-04-29)
**Priority:** Medium
**Effort:** S
**Target version:** ~~v2.16.0~~ → shipped early in v2.15.3

> **Short description:** Added a user escape hatch from the phone portrait-lockout and stopped mis-targeting tablets.

### Audit Findings (2026-06-08) — ✅ Fully implemented

All acceptance criteria are met in the shipped code:
- **Setting:** `allowLandscapeMode` is implemented via a dedicated composable `src/composables/useLandscapeAllowed.ts` (localStorage-backed) rather than the Pinia settings store — a cleaner fit for a cross-cutting DOM concern.
- **Overlay:** `src/App.vue` gates `.landscape-block` on `!allowLandscapeMode`, and the `screen.orientation.lock('portrait-primary')` call is conditional. Overlay uses `role="dialog"` + `aria-modal` with a working "Open Settings" button.
- **Media query:** tightened to `@media screen and (orientation: landscape) and (pointer: coarse) and (max-width: 767px)` — tablets (≥768px) no longer hit the lockout.
- **Settings UI:** "Display" section in `SettingsPanel.vue` exposes the "Allow landscape mode" toggle.

*No remaining work. Retained here as shipped-history; do not re-implement.*

<details><summary>Original plan (for reference)</summary>

**Context:** The app force-locks all touch devices to portrait via a fullscreen overlay (`src/App.vue:136–146`) plus `screen.orientation.lock('portrait-primary')` (`src/App.vue:36`), triggered by CSS `@media (orientation: landscape) and (pointer: coarse)` (lines 150–159). Two problems:
1. No user escape hatch. Players who want landscape (tablet, folding phone) are locked out with no instructions.
2. Tablets are mis-targeted. `(pointer: coarse)` matches both phones and tablets, but the responsive layout already handles ≥640px viewports well — no hardcoded phone-width assumptions exist per audit.

### Recommended Approach

1. Add `allowLandscapeMode: ref(false)` to `src/stores/settings.ts` (auto-persisted via existing `{ persist: true }`).
2. In `src/App.vue`:
   - Bind `.landscape-block` visibility to `!settingsStore.allowLandscapeMode` (still within the tightened media query).
   - Rewrite the overlay copy to explain the workaround and add an **Open Settings** button that opens the SettingsPanel drawer directly.
   - Gate the `screen.orientation.lock(...)` call on `!allowLandscapeMode`; call `screen.orientation.unlock?.()` when the toggle flips on at runtime.
3. Tighten the CSS media query to exclude tablets:
   ```css
   @media screen and (orientation: landscape) and (pointer: coarse) and (max-width: 767px) { ... }
   ```
4. Add a new **Display** section to `src/components/collection/SettingsPanel.vue` with an "Allow landscape mode" toggle row (copy the toggle pattern from lines 109–134).

### Implementation Notes

- **Tablet audit** (verification pass, no separate code change expected): spot-check iPad portrait (768×1024) and landscape (1024×768) across BrowseView, BuildView, Custom Builder Phase 1 & 4, PlayView, CharacterProfile modal, SettingsPanel. All existing breakpoints (`sm:`/`md:`/`lg:`) already accommodate tablet widths — file follow-ups only if something actually breaks.
- **Overlay copy (draft):**
  > **Rotate Your Device**
  > ShatterApp's mobile layout is portrait-first.
  >
  > Want to use landscape anyway?
  > → Open Settings → toggle **"Allow landscape mode"**
  >
  > [ Open Settings ]
- **Screen Orientation API:** already wrapped in `?.` + `.catch()` — extend with conditional, no new error handling needed.

### Acceptance Criteria
1. Phone in landscape with toggle OFF shows the rotate overlay with new instructions + "Open Settings" button.
2. Clicking "Open Settings" from the overlay opens the Settings drawer.
3. Toggling "Allow landscape mode" ON immediately dismisses the overlay (no reload).
4. Toggling it OFF restores the lockout next time the device rotates.
5. Any viewport ≥768px in landscape never shows the overlay, regardless of toggle.
6. Setting persists across reload.
7. `screen.orientation.lock('portrait-primary')` is not called when landscape is allowed; orientation is unlocked at runtime when toggled on.
8. Tablet audit table passes across all listed views.

</details>

---

## #3 — 2v2 Multiplayer Mode

**Status:** `[x]` **Done** — shipped **v2.19.0** (PR #44 server + #45 client)
**Priority:** Medium
**Effort:** XL
**Target version:** v2.19.0 *(was v2.17.0 — re-pointed)*
**Depends on:** #1 (Skirmish build mode) ✅

> **Shipped as two PRs:** #44 refactored the server `Room` to a `players[]` model with `host`/`guest` shims + team/mode/match-ready plumbing (1v1 wire-compatible). #45 built the client — `MultiplayerPanel` 1v1/2v2 picker, full-gate `TeamSelectPanel`, per-player roster sub-tabs (`MultiRoster`), 4-pill `SessionBanner`, Skirmish-only single-squad import, and a **networked order deck** (opponent's flipped Order Card + remaining count, 1v1 & 2v2). Lobby = full-gate; rosters = sub-tabs (chosen from rendered mockups). All 10 ACs validated.

> **Short description:** A 4-player, 2-team (Red/Blue) variant alongside the existing 1v1 Play mode. Each player brings one Skirmish squad; the match unlocks only when both teams are full. The 1v1 path stays the default and untouched.

### Audit Findings (2026-06-08) — ⚠️ Plan valid, but it's a full ground-up build

The current multiplayer stack is **entirely 1v1 host/guest** — none of the team scaffolding exists yet. The plan correctly describes today's state; nothing has been pre-built.

| Reference | Verdict | Note |
|---|---|---|
| `server/rooms.ts` `Room` shape | Confirmed 1v1 | Uses `host: RoomPlayer` + `guest?: RoomPlayer`, **not** a `players[]` array. `selectTeam` / `isMatchReady` / `getOtherPlayerSocketIds` all **missing**. |
| `server/index.ts` socket events | Confirmed 1v1 | `create-room`, `join-room`, `rejoin-room`, `sync-units`, `claim-role`, `pool-update`, etc. exist. `select-team` / `room-update` **missing**. Some broadcasts already use `socket.to(code).emit()` (good — eases fan-out). |
| `rollSession.ts` store | Confirmed 1v1 | `opponentUnits` / `myRole` / `opponentForcePool`. No `mode` / `players[]` / `myTeam` / `matchReady` / `playerUnits`. |
| `useDiceRoom.ts` | Confirmed 1v1 | `createRoom(name?)` / `joinRoom(code, name?)`. `selectTeam` **missing**. |
| `MultiplayerPanel.vue` | Confirmed 1v1 | No mode picker. |
| `TeamSelectPanel.vue` | **Missing** | Net-new component. |
| `SessionBanner.vue` / `UnitsTab.vue` | 1v1, extensible | 2-pill banner + 2-roster layout; both need a 4-player variant. |
| 30s disconnect grace period | ✅ Exists | `rooms.ts` `setTimeout(..., 30_000)`; reusable per-player. |

**Risks / sequencing:**
- **Hard-depends on #1** — Skirmish (single-squad) mode must ship first; 2v2 requires it.
- Touches **both server and client state models** simultaneously; the back-compat shim (`host`/`guest` getters → `players[0..1]`) is essential to avoid regressing 1v1.
- 10 acceptance criteria spanning room lifecycle, team selection, match-ready gating, 4-roster rendering, and disconnect/rejoin.

**Work estimate (with Claude support): ~2–3 days.** Genuinely XL — `Room` refactor to `players[]`, new socket events + broadcasts, `rollSession` re-model, a new `TeamSelectPanel`, and 4-player variants of the banner/units views, plus tests for the new server logic.

<details><summary>Original plan (for reference)</summary>

**Context:** Current Play multiplayer is fixed 1v1 — one host creates a 4-letter code, one guest joins, both sync full strike force / tracker / dice over Socket.io. The room schema, server handlers, and client UI all hardcode "host + guest = 2 players" (`server/rooms.ts:6–13`, `server/index.ts:55–183`, `src/stores/rollSession.ts`, `src/components/play/multiplayer/MultiplayerPanel.vue`).

We want a **2v2 mode** alongside the existing 1v1: 4 players, 2 teams (Red / Blue) × 2 slots each, match gated until both teams are full. Each player brings exactly **one squad** — Skirmish build required. Existing 1v1 path stays as the default and is untouched.

### Recommended Approach

**Server (`server/rooms.ts` + `server/index.ts`):**
Extend the `Room` shape:
```typescript
export type RoomMode = '1v1' | '2v2'
export type Team = 'red' | 'blue'
export interface RoomPlayer {
  socketId: string; name?: string; team?: Team; disconnectedAt?: number
}
export interface Room {
  code: string
  mode: RoomMode                  // NEW — defaults to '1v1'
  players: RoomPlayer[]           // REPLACES host/guest pair; cap 2 (1v1) or 4 (2v2)
  gracePeriod?: ReturnType<typeof setTimeout>
  duelRoles: Set<'attacker' | 'defender'>
}
```
- `createRoom(socketId, name?, mode)` accepts mode.
- `joinRoom` capacity = `mode === '2v2' ? 4 : 2`; returns `'full'` at cap.
- New `selectTeam(code, socketId, team)` — rejects if team has 2 players.
- New `isMatchReady(room)` — true when 1v1 has 2 connected players OR 2v2 has 2 players on each team.
- Replace `getOpponentSocketId` with `getOtherPlayerSocketIds(room, mySocketId): string[]`; switch all broadcasts to `socket.to(code).emit(...)` so 2v2 fan-out works for free.

New socket events:
- `select-team` (client → server) → ACK `{ ok; players } | { ok: false; reason }`
- `room-update` (server → all) `{ players, mode, ready }` — broadcast whenever team membership changes.

**Client:**
- `src/stores/rollSession.ts`: refactor to `mode`, `players[]` (includes self), `myTeam`, `matchReady`, `playerUnits: Record<socketId, PlayUnit[]>`, `playerForcePools`. Computed `teammates` / `opponents`. Keep a legacy `opponentUnits` computed for 1v1 back-compat.
- `src/composables/useDiceRoom.ts`: `createRoom(name?, mode)`, new `selectTeam(team)` method, listener for `room-update`. `opponent-units` merges into `playerUnits` map keyed by sender socket id.
- `src/components/play/multiplayer/MultiplayerPanel.vue`: add 1v1 / 2v2 radio picker above Create / Join buttons. Show a note on 2v2: *"Each player brings 1 squad. Build → Skirmish mode required."*
- **NEW** `src/components/play/multiplayer/TeamSelectPanel.vue`: two-column Red/Blue layout with 2 slots each. Shown between join and match-unlock. Status flips to "Match ready" when `matchReady`.
- `src/components/play/multiplayer/SessionBanner.vue`: 2v2 variant shows a 4-pill row of player names, tinted by team.
- `src/views/PlayView.vue`: route to TeamSelectPanel when `mode === '2v2' && !matchReady`. Enforce Skirmish: if `sfStore.buildMode !== 'skirmish'`, show a blocking banner linking to BuildView.
- `src/components/play/units/UnitsTab.vue`: when `players.length > 2`, render a 4-column grid (one per player, tinted by team); otherwise keep existing 1v1 layout.

### Implementation Notes

- **Dice / duel subsystem** stays as-is for MVP. Any 2 players in the 2v2 room can still claim attacker/defender as they do today.
- **Disconnect handling:** existing 30s grace period applies per-player. A disconnect in 2v2 drops `matchReady` to false; rejoin within 30s restores the player to their previous team slot.
- **Back-compat shim:** keep legacy `room.host` / `room.guest` getters resolving to `players[0]` / `players[1]` until all 1v1 code paths migrate to `players[]`.
- **Roster visibility:** all 4 rosters visible to all players (read-only from others). Only own roster is editable.

### Acceptance Criteria
1. MultiplayerPanel shows a 1v1 / 2v2 mode picker, default 1v1.
2. Creating a 2v2 room yields a 4-letter code; host sees TeamSelectPanel with 4 empty slots.
3. Up to 4 players join the same 2v2 room; a 5th gets "Room full".
4. Each player picks Red or Blue; teams cap at 2 players each; over-cap joins rejected with a clear message.
5. When both teams reach 2 players, status flips to "Match ready" and play UI unlocks for all.
6. A player whose build is not in Skirmish mode sees a blocking banner explaining how to switch, cannot lock their roster.
7. During play, all 4 rosters are visible to everyone, color-tinted by team; only own roster editable.
8. Disconnect flips `matchReady` to false; rejoin within 30s restores prior team slot.
9. Leaving a 2v2 room frees the team slot for a new joiner.
10. 1v1 mode flow is unchanged — no regression.

</details>

---

## #5 — Second Stance for Secondary & Support (Custom Builder)

**Status:** `[x]` **Done** — shipped **v2.20.0** (PR #47)
**Priority:** Medium
**Effort:** S
**Target version:** v2.20.0

> **Short description:** Let homebrew **Secondary** and **Support** units carry an optional **second stance card**, capped at 2 like every official unit. Official precedent: Baze Malbus & Chirrut Îmwe, C-3PO & R2-D2, Ewok Trappers, Paz Vizsla and Wrecker & Omega all have a second stance.

### Context
`StancesData.stance2` was already `StanceData | null`, and the form, preview, print layout, visual modal and publish path already handled it. Only "is this a Primary?" checks blocked it (`CustomBuilder.vue` Stance 2 row, `ProfileVisualModal.vue` capture).

### Recommended Approach (implemented)
1. Store: `addSecondStance(id)` / `removeSecondStance(id)` in `homebrew.ts`. Primaries can't lose stance 2; switching a unit to Primary creates stance 2 if missing.
2. Phase 4: a **Second stance** switch for Secondary / Support; the Stance 2 row and Stance / Stance 1 labels follow `stance2 !== null`. Turning off a titled stance 2 asks for confirmation.
3. `ProfileVisualModal`: render and capture stance 2 whenever it exists.

### Implementation Notes
- **Back-compat:** no data shape change. Saved one-stance profiles load with the switch off; Primaries are unchanged.
- **Bug fixed in passing:** changing unit type after Phase 4 started left stances inconsistent (Secondary → Primary showed a Stance 2 form whose edits were dropped; Primary → Secondary hid a stance 2 that still gated completeness).

### Acceptance Criteria
1. Primary: "2 stances (Primary unit)", no switch, both stance rows.
2. Secondary: switch off, one row labelled "Stance" / "Stance Preview".
3. Switch on (Secondary or Support): blank Stance 2 row with its own form, preview and insights; first row becomes "Stance 1".
4. Stance 2 edits update its preview and leave Stance 1 unchanged.
5. Switch off with a titled Stance 2 asks for confirmation (Cancel keeps, OK removes); a blank Stance 2 is removed without asking.
6. Visual / print modal shows both stance cards for a two-stance Support, one for a one-stance unit.
7. With the switch on, an untitled Stance 2 keeps Phase 4 incomplete.
8. Profiles saved before this change open unchanged.
9. Secondary → Primary after Phase 4 started creates an editable Stance 2.
10. Primary with a titled Stance 2 → Support keeps it, switch on, removable.
11. A published two-stance Support shows both stance images (Flip) in Browse.
