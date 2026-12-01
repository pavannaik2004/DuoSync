# CONTEXT — DuoSync progress log

The single source of truth for project progress. **Read this before starting any job. Append a log entry after finishing one.**

## Current state

- **Phase:** Phases 1–4 complete: merged into `main`, pushed and deployed; hosted gates passed (2–4 confirmed by the user on 2026-11-27). Phase 5 Admin + organizers merged into `main` and pushed (2026-11-27, PR #1); local gate passed, hosted gate pending. Phase 6 Polish + hardening merged into `main` and pushed (2026-11-27, PR #2); hosted gate pending.
- **Next (needs the user):** (1) check Render and Vercel redeployed from `main`; (2) hosted Phase 5 gate: with the real admin from `SEED_ADMIN_*`, build a theme only in the panel, grant organizer, publish a public challenge on it, find it in `/challenges`, and have a team enter and see level 1; (3) hosted Phase 6 gate: walk `docs/acceptance.md` on the hosted build with 3 teams on different networks, following `docs/demo-script.md`, and run the load check against the hosted API.
- **Hosted URLs:** API `https://duosync-api.onrender.com` (Render, free tier; sleeps when idle). Client `https://duo-sync-lovat.vercel.app` (Vercel, root `client`). Repo: `https://github.com/pavannaik2004/DuoSync`
- **Open blockers:** none.
- **Run locally:** `npm --prefix server run dev:memory` + `npm run dev:client` (no database needed)
- **Tests:** `npm test` → 53 suites, 792 backend tests (REST, scoring, views, generators, challenges, leaderboards and ranks, pauses and boot recovery, history and profiles, Socket.io games, the admin API, the public list, practice expiry, auth limits, chat limit, profile editing, rankings, acceptance gaps, hardening). Client lint clean; `check:contrast` 9/9; build 132.4 KB gzip main JS (music and motion, 2026-12-01), admin pages in their own chunks. Load check (local): PASS.
- **Deferred minors** (none blocks the gate; grouped from the Phase 3 task and final reviews):
  - *Races and atomicity (low odds):* `ensureSeeded` check-then-insert can double-insert if two instances boot together and does not repair a partial seed; the TEAM-7 check and the `maxTeams` check are not atomic with their writes (D61); `addToEntries` re-check and `syncEntries` are separate reads/writes; 
  - *Silent failures:* after a restart the quiet `scheduleHint` never emits `hint:available` if the delay already passed (the snapshot still shows ready).
  - *Generator guards:* `pick([])`, `int(min>max)`, `distinctInts` on a too-small range and the ordering 50-try loop have no guards; `pickAnswer`'s avoid-substring can over-filter a pool; weapon register uniqueness checks only the chosen mark; time helpers duplicated in `arithmetic.js` and `ruleFilter.js`; `levelSet` reads `error.message` without checking for non-Errors.
  - *Validation:* a team in the lobby when a window closes still sits through the countdown before being refused; `seed.js` hardcodes bcrypt cost and `seedAdmin` is untested; `seedThemes` overwrite never removes extra templates (Phase 5).
  - *Test gaps:* several tests are weak or fragile (fixed `wait(700)`, vacuous `leaks` on empty payloads, no proof of the retry-key advance, TEAM-7 in countdown/paused untested, validator rejection cases only check non-empty errors).
  - *Client polish:* empty grid cells are `role=img`; max-teams validator duplicated; delete button shown when teams have entered; Dashboard "Open a challenge" tile is a div; a join-ack error can replace the "Reconnecting…" text.

## Key documents

| File | Purpose |
| --- | --- |
| `PRD Collaborative Digital Escape Room.md` | The spec |
| `docs/superpowers/plans/2026-11-09-00-roadmap.md` | Phase list and cross-phase architecture |
| `docs/superpowers/plans/2026-11-09-01-foundation.md` | Phase 1 task plan |
| `docs/superpowers/plans/2026-11-10-03-challenges-engine.md` | Phase 3 task plan (13 tasks) |
| `docs/superpowers/plans/2026-11-12-04-competition.md` | Phase 4 task plan (13 tasks) |
| `docs/superpowers/plans/2026-11-27-05-admin.md` | Phase 5 task plan (13 tasks) |
| `docs/superpowers/plans/2026-11-27-06-polish.md` | Phase 6 task plan (11 tasks) |
| `docs/acceptance.md` | Every §11 acceptance check → the test that proves it and the hosted step |
| `docs/demo-script.md` | Demo day: warm-up, accounts, walk-through, CO1 trace |
| `docs/themed-puzzle-sets.md` | The 8 themes: stories, roles, styles, level designs, pools, fallback values |
| `DECISIONS.md` | Decisions made where the PRD was silent, and decisions deferred |
| `README.md` | Setup, tests, deploy, MVC map |

## Phase checklist

- [x] 1 Foundation: gate passed 2026-11-09 (two accounts formed a team on the hosted site)
- [x] 2 Core attempt (EL Phase I): hosted gate passed (user-confirmed 2026-11-27)
- [x] 3 Challenges + level engine (EL Phase I scope): hosted gate passed (user-confirmed 2026-11-27)
- [x] 4 Competition + resilience (EL Phase II): hosted gate passed (user-confirmed 2026-11-27)
- [ ] 5 Admin + organizers: merged into `main`, local gate passed; hosted gate pending
- [ ] 6 Polish + hardening: merged into `main`; hosted gate pending

## Log

Newest entry last. Format: `### YYYY-MM-DD — <title>`, then what was done, the files touched, and the test or verify result.

### 2026-11-09 — Planning

- Read the PRD. Wrote the roadmap (6 phases, cross-phase architecture) and the detailed Phase 1 plan (10 tasks).
- Created `CONTEXT.md` and `DECISIONS.md`.
- No code yet. The repo was not git-initialized; that happened at the start of Phase 1.

### 2026-11-09 — Phase 1 Foundation built (Tasks 1–9; Task 10 docs)

- Git: `main` holds the planning docs (b4cccf6); all work is on branch `phase-1-foundation`.
- **T1** Server skeleton: `createApp()`, central error handler (`{ error, message }`), `/api/health`, Jest harness with mongodb-memory-server.
- **T2** Signup and login: User model (case-insensitive unique username, lowercased email), bcrypt cost 10, JWT 7d, express-validator rejecting non-strings (NoSQL injection), 10/min auth rate limit.
- **T3** Guest tokens (24h), `requireAuth` / `requirePlayer` / `requireRole` (roles read from the DB on each request), `GET /api/auth/me`.
- **T4** Team model with 8-character invite codes (uppercasing setter), create, my teams, view (invite code visible to members only), 404 for malformed ids.
- **T5** Join by code as one atomic update (two players racing for the last seat → exactly one wins), rename, new invite code.
- **T6** Remove partner, leave, captain hand-over, archive when the last member leaves.
- **T7** Client shell: Vite + React Router, AuthContext, API wrapper, ProtectedRoute with `?next=`, landing page with the split-wordmark design, 404.
- **T8** Login, signup and guest pages with regex validation (identical to the server's patterns) and `safeNext` (blocks open redirects).
- **T9** My Teams, team page (invite link with copy, captain tools, leave), join page.
- **T10** README (setup, tests, deploy, MVC trace), `render.yaml`, `client/vercel.json`. **Deployment not done**: it needs the user's accounts.
- Verify: `npm test` → 61/61 pass. Client lint clean, build 89.6 KB gzip JS. A headless-Edge walk-through of the real UI passed 21/21 checks, including 360 px with no horizontal scroll and the invite link from a logged-out browser.
- Problems fixed along the way: mongodb driver 7.8 inside Jest (D21); Mongoose 9 deprecation of `{ new: true }` (now `returnDocument: 'after'`); the landing hero overlapping its tagline.
- Decisions D21–D27 and question Q7 added to DECISIONS.md.

### 2026-11-09 — Phase 1 final review and fixes

- An independent review of the whole branch found 0 Critical and 3 Important issues, plus 6 Minor ones (one upgraded to Important).
- Fixed, each reproduced first and then verified: (1) a crafted `?next=` with a tab or newline blanked the page → stricter `safeNext` + `ErrorBoundary`; (2) the `dev:memory` script was missing from `server/package.json`; (3) a 200 HTML reply (wrong `VITE_API_URL`) left an endless spinner → `BAD_RESPONSE` error; (4) CORS now accepts an origin list and ignores trailing slashes.
- Verify: `npm test` 64/64; client lint clean; browser walk-through 21/21.
- Five minors deferred; they are listed under Current state. Decisions D28–D30 added.

### 2026-11-09 — Phase 1 merged into main

- At the user's request, `phase-1-foundation` was merged into `main` locally (fast-forward to 27b0713), and the branch was deleted. No remote is configured yet.
- Verify on the merged `main`: `npm test` → 64/64 pass.

### 2026-11-09 — Deployed; Phase 1 gate passed

- The user pushed to GitHub (`pavannaik2004/DuoSync`) and deployed: MongoDB Atlas, the API on Render (`https://duosync-api.onrender.com`) and the client on Vercel.
- Checked: `/api/health` → 200 `{"status":"ok"}`; an unknown `/api/*` path → 404 JSON. The bare root shows Express's `Cannot GET /`, which is expected because the API serves only `/api`.
- The user tested the whole flow on the hosted site and confirmed it works, so the Phase 1 gate has passed. DECISIONS Q2 is resolved.

### 2026-11-09 — Phase 2 plan written

- Recorded the Vercel URL. Wrote `docs/superpowers/plans/2026-11-09-02-core-attempt.md`: 10 tasks covering the Phase 1 follow-ups, answers and scoring, Cyber Heist content with models and player views, practice REST, Socket.io join and chat, lobby and timer, gameplay, the client lobby, the client game and results screens, and the docs and gate.
- Decisions D32–D41 added (guests in practice, fixed Cyber Heist values, no pause until Phase 4, lazy runtimes, socket acks, 5 clue types now). Roadmap statuses updated.
- No code yet.

### 2026-11-09 — Phase 2 Core attempt built (Tasks 1–10)

- Branch `phase-2-core-attempt` (from `main` d7ff67f).
- **T1** Phase 1 follow-ups: an archived team can't be renamed; the archived team page has no open-seat row; a guest's signup/login links keep `?next=`; fetch timeout (60 s) and a "server waking up" hint after 5 s.
- **T2** `answers.js` (normalization per §6.4) and `scoring.js` (§7.3 formula, bonus, stars, summary).
- **T3** Cyber Heist fixed values (`server/src/content/`), `Attempt` and `Message` models, `attemptView.js` (the only path for attempt data; NFR-1 test).
- **T4** Practice rooms: `POST /api/practice`, `GET /api/practice/:code`, atomic second-seat join. Guests allowed (D32).
- **T5** Socket.io: JWT handshake, per-attempt rooms and runtime (queue, presence), team chat, join/leave system messages.
- **T6** Lobby: claim/release roles, ready, 5 s countdown with cancel, start (levels copied in), 1 s tick, timer warnings, timeout, restart resume (D37).
- **T7** Gameplay: answer checking with a 2 s per-player limit, atomic solve, board, level unlocks with own halves only, finish, quit.
- **T8** Client: `/practice`, `/play/:code`, `useAttempt` + reducer, lobby with role cards and chat.
- **T9** Client: attempt screen (timer as a class component, level bar, clue renderers for text/tokens/table/strip/symbols, answer box, board, phone tabs), results screen.
- **T10** README: real-time section, event table, the CO1 answer-submission trace.
- Verify: `npm test` 161/161; client lint clean; build 110 KB gzip JS. Browser checks (headless Edge, two isolated sessions, one at 360 px): lobby 13/13, full game 21/21, including a double submit that scored once, a refresh mid-level that restored the state, and 97 WebSocket frames with no answer or partner half.
- Rulings are in the plan's ledger and summarized for the user at hand-off; no new DECISIONS entries beyond D32–D41.

### 2026-11-09 — Phase 2 final review and fixes

- An independent review (Opus) of the whole branch found 0 Critical, 3 Important and 8 Minor issues.
- Fixed, each reproduced by a failing test first: (1) a socket that dropped while its join was queued stayed "online" forever, so a countdown could start with a player offline; (2) a second tab joining just as the countdown fired cancelled the start; (3) a player who left the lobby stayed "ready", so both could be ready and nothing started.
- Verify: `npm test` 164/164; browser checks lobby 13/13 and full game 21/21.
- Seven minors deferred (listed under Current state).

### 2026-11-09 — Phase 2 merged into main

- At the user's request, `phase-2-core-attempt` was merged into `main` locally (fast-forward), and the branch was deleted.
- Verify on the merged `main`: `npm test` → 164/164.
- Not pushed yet. Pushing `main` redeploys Render and Vercel; then run the Phase 2 gate.

### 2026-11-10 — Themed Puzzle Sets written (pre-Phase 3)

- Branch `phase-3-puzzle-sets` (from `main` 0714c7d). Resolves the open blocker Q4.
- With the user's approval: the 4 PRD themes plus 4 new ones in other genres: Haunted Asylum (horror), Tomb of the Sun King (ancient myth), Alchemist's Tower (fantasy), Polar Expedition (survival). All 8 use only the 11 existing mechanics; each mechanic appears in at least 2 themes.
- `docs/themed-puzzle-sets.md`: stories, roles, reveal and fail text, UI-2 styles (palette, fonts, texture, timer), level tables (randomized params, value-free hints, rewards, fallbacks), Detective consistency rules, Pirate first-letter finale, pool rules, and what Phase 3 must add (grid renderer, 10 glyphs, 2 colours, numbered strip).
- Code: `server/src/content/catalog.js` (mechanics, clue types, 16 glyphs, 6 colours, style keys, Morse); `content/themes/*.js` × 8 (`{ theme, templates, pools }`); `content/index.js` (registry, `listThemes`, `fillText`). `cyberHeist.js` moved into `themes/` with the same values; only the Firewall hint changed (it named instance values). `attemptView` fills `{answer.N}` in the reveal text.
- Tests: `tests/themedPuzzleSets.test.js` replaces `cyberHeist.test.js`. It solves every fallback from its own clue data (a solver per mechanic plus one per prose rule) and checks every pool rule, including that every Pirate finale word can be spelled. A deliberate mutation (2 wrong values) made exactly 2 tests fail.
- Verify: `npm test` → 309/309 (164 − 9 old Cyber Heist content tests + 154 new).
- Decisions D42–D49 added; D33 updated; Q4 removed from Deferred.

### 2026-11-10 — Themed Puzzle Sets merged into main

- At the user's request, `phase-3-puzzle-sets` was merged into `main` locally (fast-forward to b4d63de), and the branch was deleted.
- Verify on the merged `main`: `npm test` → 309/309.
- Not pushed yet.

### 2026-11-10 — Phase 3 plan written

- Wrote `docs/superpowers/plans/2026-11-10-03-challenges-engine.md`: 13 tasks in 3 parts. Part A, the level engine: Phase 2 deferred minors, RNG and validator with per-mechanic solvers, the 11 generators, finale planning and `generateLevelSet`, themes in MongoDB with seeding and fresh practice values. Part B, challenges: model and REST, entries with TEAM-7 and CHAL-6, socket play with window checks, extra hints. Part C, the client: grid and glyph renderers, hints, theme picker, challenge pages. Then docs and the gate.
- Proposes decisions D50–D61 (written into DECISIONS.md in Task 13).
- No code yet.

### 2026-11-10 — Phase 3 Task 2: RNG, level validator and the 11 solvers

- Added `server/src/generators/`: `rng.js` (mulberry32 seeded by FNV-1a), `validate.js` (`validateClue`, `revealsAnswer`, `validateLevel`), `util.js`, one module per mechanic exporting `solve`, and `index.js` (`GENERATORS`).
- Fallbacks now carry a server-only `solution` (Cyber 3; Detective 1–3; Space 1; Pirate 4; Haunted 2, 4; Tomb 3; Alchemist 1, 3; Polar 3, 4). `content/index.js` already leaves it out of `levels`. Detective 4 clue A is now the pool's DAGGER wound; Detective 5 `carryOver.shiftFrom` is the number 3.
- `themedPuzzleSets.test.js` uses the production validator instead of test-local solvers. New `rng.test.js`, `validate.test.js`. Verify: `npm test` → 299/299 (317 − 40 old solver tests + 22 new).

### 2026-11-10 — Phase 3 Task 3: generators for decode-key, caesar, morse, riddles, grids and ordering

- Added `generate` to `decodeKey`, `caesar`, `morse`, `splitRiddle`, `gridLookup`, `gridNavigation` and `ordering`, plus `generators/pick.js` (`pickAnswer`, `rewardFor`, `fill`, `fixedText`, `spells`, `buildLevel`, `distinctInts`).
- `pickAnswer` takes an optional 5th argument, the level's fixed text, and skips pool entries that the captions or intros would spell out (D49). Example: the Morse chart's "Signal" column rules out SIGNAL as an answer.
- Added `params.copy` (and `unit`, `mark`, `labels`, `directionWords`) to 19 templates in all 8 themes. Strip captions may use `{places}` ("place"/"places"). Detective 5 `carryOver` gained `suspectsFrom: 2` (the level whose uncleared suspects supply the killer).
- Tests: `server/tests/generators/basic.test.js` (200 seeds per template). `npm test` → 330/330.

### 2026-11-10 — Phase 3 Task 4: rule-filter, describe-match and arithmetic generators with theme variants

- Added `generate` to `ruleFilter` (7 variants), `describeMatch` (3) and `arithmetic` (3), selected by `params.variant`. Added `variant` and `copy` (plus `colours`/`kinds`, `values`, `weightLimits`/`weightRange`) to 14 templates; fallbacks unchanged. Detective 1, 3 and 4 gained `copy.reward` (`Murder at {time}`, `Shoe size {answer}`, `Weapon: {answer}`); `rewardFor`/`buildLevel` take extra reward values.
- `pick.js` gained `attempt(label, build, tries = 50)` (bounded retry that throws) and `leaks(template, answer, kind, ...clues)` (the validator's D49 check, so builders re-roll instead of emitting a clue that names the answer, e.g. the ANCHOR glyph in ANCHOR, or `5-1` inside the example `9-5-1`).
- `arithmetic.solve` now finds the correction only as a standalone number, so a delta of 10 is not matched inside the example `1050`. Tomb 3 accepts the answer without its leading zero (`515`).
- Detective 5 carry-over (done in Task 3) verified and tested over 300 seeds with a per-seed chain of levels 1-5. The whole-set test is `test.todo` until `generateLevelSet` (Task 5).
- Tests: `server/tests/generators/variants.test.js`, `detective.test.js`. `npm test` -> 382 pass, 1 todo.

### 2026-11-10 — Phase 3 Task 5: finale plan and generateLevelSet

- `fragmentFinale.js` gained `plan` (letters, distinct digits, Pirate first letters checked against the level pools; words that a clue or a level answer would show are skipped) and `generate`. New `generators/levelSet.js`: `generateLevelSet(content, seed)` plans with `${seed}:plan`, retries each level 20 times with `${seed}:${order}:${retry}`, validates, and falls back to the whole fixed set with a `console.warn` (D54). `index.js` does not export it (validate.js requires index, so that would be circular); require `generators/levelSet` directly.
- Finale templates in 7 themes gained `params.copy` (`introA`, `introB`, `entry`). `rewardFor` now throws for a missing planned letter/digit reward.
- Pools grew so two seeds differ in 4 of 5 levels: more Morse words (Space, Haunted, Polar), riddles (Pirate +10, Haunted +12); Detective Footprint wording has 3x3 variants (`introA`/`measureA` are lists).
- Detective whole-set test enabled. `npm test` -> 416 pass.

### 2026-11-10 — Phase 3 Task 7: Challenge model and REST

- New `models/Challenge.js` (uppercasing `code` setter, theme snapshot, window, `maxTeams`, `seed`, generated `levels`, `usedFallback`) and `models/levelFields.js` (generated fields shared with `Attempt`, which adds the progress fields). `generators/levelSet.js` now exports `newSeed()`, also used by `lobbyService`.
- `challengeService` (create with a once-generated level set and 5-try code retry, view by code, edit before `startsAt` per D61, delete unless entered, `statusOf` per D57) and `challengeView.js` (the only challenge payload builder; no levels/seed). Routes `/api/challenges` (POST, GET /:code, PATCH /:id, DELETE /:id), all `requirePlayer`.
- `CHALLENGE_NAME` and `CHALLENGE_CODE` added to `patterns.js` and the client `validators.js`. `npm test` -> 445 pass.

### 2026-11-10 — Phase 3 Task 8: Challenge entries, TEAM-7, partner replacement

- `Attempt.memberIds` plus unique partial indexes `{challengeId,teamId}` and `{challengeId,memberIds}` (NFR-7); `startDb()` runs `Attempt.syncIndexes()`. `POST /api/challenges/:id/entries` -> `enterChallenge` (11000 -> ALREADY_ENTERED or MEMBER_IN_CHALLENGE).
- `removeMember` refuses with TEAM_IN_ATTEMPT while the team is playing and syncs entered/lobby attempts (pull, or delete on archive); `joinTeam` adds the new partner with a PARTNER_IN_CHALLENGE pre-check and rollback; `startAttempt` requires players with roles A and B. `npm test` -> 458 pass.

### 2026-11-10 — Phase 3 Task 9: challenge attempts over sockets

- New `services/challengeAttemptService.openAttempt(attemptId, identity, now)`: guest -> GUEST_NOT_ALLOWED, bad/unknown id -> ATTEMPT_NOT_FOUND, non-member -> NOT_IN_ATTEMPT, `entered` -> NOT_OPEN (ISO start in the message) / CHALLENGE_CLOSED / atomic move to `lobby`; other statuses returned as is.
- `attempt:join` takes exactly one of `{ practiceCode }` / `{ attemptId }` (else VALIDATION_ERROR). `lobbyService.startAttempt` copies `challenge.levels` for challenge attempts and returns `{ refused: 'CHALLENGE_CLOSED' }` (back to lobby, unready) outside the window; `flow.startCountdown` posts the closed-window system message and broadcasts the lobby. The timer is the full theme timer, so it may run past `endsAt` (CHAL-7).
- Test helpers: `startedChallengeAttempt`, `createOpenChallenge`, `enterTeam` in `tests/helpers/rooms.js`. `socketChallenge.test.js` (8 tests, incl. the Gate and Task 8 Review Focus 4). `npm test` -> 471 pass.

### 2026-11-10 — Phase 3 Task 12: challenge pages

- New `api/challenges.js`, `utils/time.js` (toUtcIso, toLocalInput, formatLocal, formatCountdown, windowProblem), `utils/challengeErrors.js` (error code -> friendly text; `NOT_OPEN` -> "Opens at <local>"), `hooks/useNow.js`. Pages `CreateChallenge`, `ChallengePage`, `ChallengePlay`; routes `/challenges/new`, `/challenge/:code`, `/challenge/:code/play` (players only). Dashboard has "Create a challenge" and an "Open a challenge" code form.
- `components/game/AttemptScreen.jsx` holds the lobby/game/results/removed switch; `PlayPage` and `ChallengePlay` both use it.
- Fix found in the smoke test: `Lobby` crashed for a challenge attempt with one player left (`practiceCode` is null, so the invite box did `null.split`). It now shows "Challenge lobby" and no invite box for challenges.
- Verified with headless Chrome over CDP at 360 px (not committed). Lint clean; JS 116.5 KB gzip.

### 2026-11-10 — Phase 3 Challenges + level engine built (Tasks 1–12; Task 13 docs)

- Branch `phase-3-challenges-engine` (from `main` 3914b07). Per-task entries above give the details of Tasks 2–5, 7–9 and 12; this entry sums up the phase.
- **T1** All seven Phase 2 deferred minors fixed (commit 16633f6): a socket in one room can no longer grab a seat in another; idle runtimes are dropped for attempts that end with nobody connected; a mid-game handshake failure shows an error banner with Retry/Log in instead of "Reconnecting…"; the answer flash survives a reconnect (the reducer keeps `lastResult` across a snapshot); the socketLobby `test.each` now covers `lobby:claimRole`, `lobby:ready`, `lobby:cancel`, `level:submit` and `attempt:quit` (NOT_IN_ATTEMPT), not just chat; `level:submit` before the start answers `NOT_STARTED`; the unused client `getPractice` is removed.
- **T2–T5** The level engine in `server/src/generators/`: seeded RNG, validator, per-mechanic solvers, generators for all 11 mechanics with theme variants, finale planning and `generateLevelSet` (20 retries per level, whole-fallback on failure).
- **T6** Themes and level templates in MongoDB (`Theme`, `LevelTemplate`), theme snapshots, `ensureSeeded()` at boot, `seed.js` (themes plus admin from `SEED_ADMIN_*`), fresh practice values and the practice theme picker's API (`GET /api/themes`). A failed start returns the room to the lobby (D63).
- **T7** `Challenge` model and REST (create, view by code, edit before `startsAt`, delete).
- **T8** Entries: one attempt per team and per member (unique partial indexes), TEAM-7 (`TEAM_IN_ATTEMPT`), partner replacement with rollback (D64), and removed-partner eviction from the attempt room (D62).
- **T9** Challenge attempts over sockets (`attempt:join { attemptId }`) with window checks (CHAL-7: the timer may run past `endsAt`).
- **T10** Extra team hints: `hint:reveal`, ready 90 s after a level opens, one-time -25 points, hint text never sent before a reveal (tested). **T11** Client: grid clues, all 16 glyphs and 6 colours, numbered strip, hint panel, practice theme picker. **T12** Client: create challenge, challenge page, challenge play.
- **T13 (docs part only)** README (status, REST table, socket events, seeding, MVC map with `generators/`, CO1 trace for creating a challenge), DECISIONS D50–D66, roadmap status, `themed-puzzle-sets.md` synced with the theme modules (pool sizes, `params.copy`, `{places}`, `params.variant`; §6 marked delivered).
- Decisions: D50–D61 from the plan; D62–D66 made during the build (eviction event, failed-start recovery, TEAM_CHANGED, `levelSet.js` location, hint cost display). Q1 (admin seeding) resolved by D50.
- Verify: `npm test` → 28 suites, 479/479 pass. `npm --prefix client run lint` clean. `npm --prefix client run build` → JS 116.54 KB gzip, CSS 4.97 KB gzip. `seed.js` run against a throwaway in-memory MongoDB with `SEED_ADMIN_*` set: "Themes: 8 created, 0 updated", "Created admin admin".
- **Not done (needs the user):** merge/push, deploy, `GET /api/themes` check on the hosted API, and the hosted Phase 3 gate. Nothing was pushed or seeded on Render, Vercel or Atlas.

### 2026-11-10 — Phase 3 final review, fixes and merge into main

- Whole-branch review (most capable model): no Critical issues; 1 Important — `myEntry` was looked up through the viewer's current teams, so a player who left after finishing lost the link to their result. Its own DB check: generating from the seeded database for 8 themes × 100 seeds gave 0 fallbacks, identical to the content modules.
- One fix wave (46b05d6): `myEntry` found via `Attempt.findOne({ challengeId, memberIds })`; `attempt:join` re-checks membership inside the queue before joining the room; entering re-reads the team and returns 409 TEAM_CHANGED if a member was removed meanwhile; `startsAt`/`endsAt` must carry `Z` or an offset; eviction errors are logged; the challenge page button says "View results" for finished entries and explains a closed window; the challenge lobby explains a missing partner; the hint panel resets per level. Re-review clean.
- Parked for Phase 4: team-change writes to attempts run outside the per-attempt queue (see Deferred minors).
- At the user's request, `phase-3-challenges-engine` was merged into `main` locally (fast-forward to 46b05d6) and the branch deleted. Verify on the merged `main`: `npm test` → 483/483. Not pushed.

### 2026-11-12 — Phase 4 plan written

- Wrote `docs/superpowers/plans/2026-11-12-04-competition.md`: 13 tasks in 3 parts. Part A, resilience: version-checked lobby writes against team changes (the Phase 3 parked race) and logged background failures; pure clock rules (active time, frozen remaining time, capped pause folding); the pause service; disconnect/pause/grace/budget/resync over sockets; boot-time recovery of live attempts. Part B, competition: `rankCompare`, the leaderboard aggregation and `rankOf`; the live leaderboard room with coalesced updates and rank on results; the creator's team view, solutions after closing and `GET /api/attempts/:id/result`; profiles, history and team records. Part C, the client: pause banner and rank on results; live leaderboard, team view and solutions on the challenge page; profile, history and result pages. Then docs and the gate.
- Proposes decisions D67–D81 (written into DECISIONS.md in Task 13). They resolve Q3 (creator team view) and Q5 (restart during a pause/countdown), and move SCORE-6 and AUTH-7 (both C) to Phase 6.
- Roadmap Phase 4 row updated. No code yet. The Phase 2 and 3 hosted gates are still pending.

### 2026-11-13 — Phase 4 Competition + resilience built (Tasks 1–13)

- Branch `phase-4-competition` (from `main` f0bf2a3), executed inline (native) from the plan; the ledger's rulings are summarized at hand-off.
- **T1** The Phase 3 parked race, reproduced first (a partner pulled between a lobby load and save left a phantom `{ role: 'B' }` player): `Attempt` uses `optimisticConcurrency`, team-change writes `$inc` `__v`, and lobby mutators retry a `VersionError` (`withVersionRetry`). Background jobs log through `flow.logFailure` instead of `.catch(() => {})`; `failStart` guards its own DB calls.
- **T2** `services/clock.js`: active time, frozen remaining time, budget left, capped pause folding, grace left. `levels.<i>.pausedMs`, `players[].awaySince`. Points, the 90 s hint and `timeUsedMs` exclude paused time (D68, D70; D59 superseded).
- **T3** `services/pauseService.js`: `markAway`, `markBack`, `resumeClock` as atomic conditional updates.
- **T4** Sockets: a player's last socket dropping mid-game pauses (while budget remains) with a 60 s grace and a budget timer; `attempt:paused` / `attempt:resumed`; ticks keep running with a frozen time and each away player's grace (D81); `ATTEMPT_PAUSED` for submit and hint; the snapshot carries `pause`, and a paused snapshot still shows the clue.
- **T5** `sockets/recovery.js`: boot-time rebuild of every live attempt (D71; resolves Q5); `server.js` logs the counts. The old D37 lazy resume now calls `recoverOne`.
- **T6** `rankCompare`, `services/leaderboardService.js` (`$facet` aggregation, shared ranks on exact ties, `rankOf` by `$or` comparisons), `GET /challenges/:id/leaderboard`, index `{ challengeId, status }`. 100 teams load in well under 1 s.
- **T7** `sockets/leaderboard.js`: `leaderboard:watch`, coalesced `leaderboard:update` after start, solve, end, pause and resume; rank in `attempt:ended` and in final snapshots.
- **T8** `GET /challenges/:id/teams` (creator, organizer or admin; resolves Q3), `GET /challenges/:id/solutions` (closed only), `GET /attempts/:id/result`; `canSeeTeams` on the challenge view.
- **T9** `GET /users/me`, `GET /users/me/history?page=`, `GET /teams/:id/history?page=`; `record` on `GET /teams/mine`.
- **T10–T12** Client: pause banner (server-owned grace countdown), answers and hint disabled while paused, `Paused` timer label, rank on results, live leaderboard with playing/waiting lists, creator team table, answers after closing, `/profile`, `/results/:attemptId`, team history, My Teams record, Profile nav link.
- **T13** README (status, MVC map, REST and socket tables, boot recovery, CO1 leaderboard trace), DECISIONS D67–D82 (Q3, Q5 resolved; Q7 now Phase 5), roadmap.
- Verify: `npm test` → 566/566 (after the final-review fix). Client lint clean; build 120.67 KB gzip JS. Browser walk-through (headless Chrome, 360 px, two players in browsers plus a socket team and a watching creator): 40/40 checks, including the banner counting 60 → 59 by server ticks, the refreshed player restored 429 ms after load, the creator's board updating live, ranks provisional then final, answers after closing, history paging with Back. One defect found and fixed there: visually-hidden table cells escaped `.table-scroll` and scrolled the page sideways at 360 px.
- Note: the client needs `VITE_API_URL` (copy `client/.env.example` to `client/.env`); without it the dev client calls `/api` on its own port and shows "Cannot reach the server".

### 2026-11-13 — Phase 4 final review and fix

- Whole-branch review (Opus): no Critical; 1 Important: every pause/resume after a level's hint was ready re-posted "Hint ready" and re-sent `hint:available` (most visible on a page refresh). Fixed: the runtime sends each level's hint announcement once (`runtime.hintAnnounced`), and boot recovery marks an already-passed delay as announced. Test `a pause and resume after the hint is ready does not announce it again` RED (2 messages) → GREEN. Suite 566/566.
- All five Review Focus cases verified correct by the reviewer; NFR-1, NFR-4 and authorization hold.
- Deferred minors (Phase 4): a disconnect inside the ≤1 s after `endsAt` can pause instead of timing out (ends `ended_early`, points unchanged); the budget fold can be 1 ms short; a board update emitted between `watch`'s compute and room join is missed until the next change; the hub recomputes boards nobody watches; a cancelled countdown and new entries don't push a leaderboard update (the team stays under "Playing now" until the next change); profile/history run `rankOf` (4 queries) per game; `awaySince` stays set on ended attempts (stale `pause.away` in final snapshots, not rendered); a recovery that throws at boot leaves the attempt live without timers until a player rejoins; `useLeaderboard` calls REST on every reconnect failure; `AttemptResult`'s fallback link sends a practice guest to `/profile`; reducer `tick`/`paused` could set `paused` on a final state (server never sends that).

### 2026-11-13 — Phase 4 merged into main and pushed

- At the user's request, `phase-4-competition` was merged into `main` (fast-forward to 01b4efb) and pushed to `origin/main`; the branch was deleted.
- Verify on the merged `main`: `npm test` → 566/566; client lint clean.
- The push triggers the Render and Vercel redeploys. The Phase 2, 3 and 4 hosted gates are next.

### 2026-11-27 — Phase 2–4 hosted gates passed

- The user reported that everything through Phase 4 is done and that they tested it on the deployed site and it works. Recorded the Phase 2, 3 and 4 gates as passed on their word; no checks were run from this session.
- Files touched: `CONTEXT.md` (Current state, Phase checklist, this entry).
- Next: the Phase 5 plan.

### 2026-11-27 — Phase 5 plan written

- Wrote `docs/superpowers/plans/2026-11-27-05-admin.md`: 13 tasks in 3 parts. Part A, the admin API: `checkTheme` (ADMIN-4) and fallback reasons; theme CRUD with activation and soft delete; level CRUD and reorder; mechanic examples and preview; user search and the organizer role (plus `seedAdmin` moved into a tested service and a dev admin for `dev:memory`). Part B: the public challenges list (CHAL-4) and the gate as a server test; practice expiry (PRAC-4); auth limits per IP + account (Q7). Part C, the client: challenges list; admin shell, themes list and users; theme editor; level editor and preview. Then docs and the gate.
- Key finding: generators read each template's `fallback` for captions and columns, so the fallback is the PRD's "clue templates" (D83). The level editor pre-fills it from built-in examples per mechanic.
- Proposes D83–D96, to be written into DECISIONS.md in Task 13. D93 reads NFR-6 "per IP" as "per IP + account, with a per-IP ceiling", which needs the user's OK. The `seedThemes` deferred minor is moot (D94).
- Files touched: the new plan, `CONTEXT.md`, the roadmap's Phase 5 row. No code yet.

### 2026-11-27 — Phase 5 Admin + organizers built (Tasks 1–13)

- Branch `phase-5-admin` (from `main` 5a808bc), executed inline (native) from the plan; rulings are in the hand-off.
- **T1** `services/themeCheck.js` `checkTheme` (D84) and `generateLevelSet(..., { quiet })` returning `failure` (D95); `themeService.draftContent`.
- **T2** `/api/admin` (requirePlayer + requireRole('admin'), 200 KB bodies): theme list with search and status filter, create (inactive), detail with `problems`, PUT (slug fixed, activation checked, active themes stay valid), soft delete. `utils/jsonGuard.js`. `tests/adminAuth.test.js` lists all 14 admin routes (401 anon, 403 guest/player/organizer).
- **T3** Levels: create (append, `THEME_FULL`), edit, delete (renumber), two-phase reorder; every write to an active theme checked first. D94 pinned by a test (seedThemes already restored by order).
- **T4** `GET /admin/catalog` (11 mechanics with built-in examples, their pools and `mechanic`) and `POST /admin/themes/:id/preview`.
- **T5** `GET /admin/users?q=`, `PATCH /admin/users/:id/roles { organizer }`; `services/userSeed.js` `seedAdmin` (tested; seed.js uses it); `dev:memory` creates admin@duosync.local / devadmin123.
- **T6** `GET /api/challenges?status=&theme=&page=` (public only, 20 per page, guests allowed). `tests/adminGate.test.js`: the Phase 5 gate through the API.
- **T7** PRAC-4: `lastActivityAt`, `expireIdlePractice` (conditional deletes/releases), last-socket-leaves stamp, `sockets/practiceSweeper.js` every 60 s (`practiceSweepMs: null` in tests).
- **T8** Q7 / D93: auth limiter per IP + account with a per-IP ceiling (`AUTH_IP_RATE_LIMIT`, default 100).
- **T9–T12** Client: `/challenges` list with URL filters and paging; Challenges nav link and Browse tile; lazy admin shell (`RoleRoute`, AdminLayout, Themes, Users); theme editor (fields, pools JSON, levels ↑/↓/edit/delete, problems, activate/deactivate, soft delete, read-only when deleted); level editor (Load example, add missing pools) and preview (clue A | clue B | answer).
- **T13** README (status, MVC map, REST table, dev admin, `AUTH_IP_RATE_LIMIT`, seed warning, "Building a theme in the admin panel", CO1 trace for activating a theme), DECISIONS D83–D96 (Q7 resolved by D93), roadmap.
- Verify: `npm test` → 48 suites, 744/744. Client lint clean; build main JS 123.26 KB gzip (120.67 at the start; admin pages in separate chunks, AdminThemeEdit 2.76 KB). Browser checks (headless Chrome over CDP, `dev:memory` + Vite, 360 and 1280 px; not committed): Task 9 5/5, Task 10 5/5, Task 11 6/6, Task 12 5/5. Local gate walk-through 9/9: the dev admin created `gate-vault` in the panel, added 5 levels from examples with their pools, previewed without fallback, activated, granted organizer; the organizer created public challenge 7LTLT4 on it; it showed in `/challenges?theme=…`; a team entered and each player saw their own level-1 half (Safecracker: keypad, Lookout: order); a guest played practice and got "Players only" on the challenge.
- **Not done (needs the user):** D93 confirmation, merge/push, hosted gate.

### 2026-11-27 — Phase 5 final review and fixes

- Whole-branch review (Opus): 1 Critical, 2 Important, 8 Minor; all five Review Focus cases verified correct.
- Fixed (one pass, each RED → GREEN):
  - Critical: an admin `params` typo could freeze the server (`distinctInts` looped forever on a range smaller than the count; `range()` and the grid-navigation map had no size limit). Now each fails fast as a `Generation:` problem. Tests `… is a Generation problem, reported quickly` (4 cases): RED hung and was killed, GREEN under 5 s.
  - Important: Activate/Deactivate dropped unsaved theme-form edits (the form was keyed on `updatedAt`); it now reloads only after its own saves. Browser check RED (edit lost) → GREEN.
  - Re-graded Important: role descriptions are multi-line boxes but the server refused line breaks; now allowed. Test RED (400) → GREEN.
  - D93 marked "Pending user confirmation" in DECISIONS.md.
- Verify: `npm test` → 749/749; client lint clean; main JS 123.26 KB gzip; Task 11 browser checks re-run 6/6.
- Deferred minors (Phase 5): two admins writing one theme at once can break D85 or get a vague 409 `DUPLICATE`, and a start that reads templates mid-reorder can 500 (no version check on Theme); array values in admin fields (`styleKey: ['x']`, `mechanic`, `rewardRule`, `timeEstimateSec`) give 500, not 400; `GET /api/challenges?page=1&page=2` answers `page: null`; a member rejoining a practice room doesn't refresh `lastActivityAt` (a tiny sweep window), and deleted rooms leave their runtime in the registry; the 200 KB admin body parser runs before auth; `render.yaml` hard-codes the two auth limits (a Blueprint sync resets dashboard changes); the challenges list shows "Create a challenge" to guests, and its theme select shows "All themes" for a deactivated slug in the URL.

### 2026-11-27 — Phase 5 pushed for review

- At the user's request, `phase-5-admin` was pushed to `origin` and opened as PR #1 against `main` (https://github.com/pavannaik2004/DuoSync/pull/1). Not merged.
- Open before merge: the user's decision on D93 (auth limits per IP + account). After merge and deploy: the hosted Phase 5 gate.

### 2026-11-27 — Phase 5 merged into main and pushed

- At the user's request, `phase-5-admin` was fast-forwarded into `main` and pushed; GitHub marked PR #1 merged. The branch was deleted locally and on `origin`.
- Verify on the merged `main`: `npm test` → 749/749; client lint clean.
- The push triggers the Render and Vercel redeploys. Next: the D93 decision and the hosted Phase 5 gate.

### 2026-11-27 — Phase 6 plan written and Polish + hardening built (Tasks 1–11)

- Wrote `docs/superpowers/plans/2026-11-27-06-polish.md` (11 tasks, D97–D108) and executed it inline on branch `phase-6-polish` (from `main` 6863b16).
- **T1** CHAT-6: 5 messages per player per 3 s across sockets (`runtime.allowChat`, `chatBurst`/`chatWindowMs`), `socketChat.test.js`.
- **T2** AUTH-7: `PATCH /api/users/me` (username, avatarColor), `profileEdit.test.js`.
- **T3** SCORE-6: `services/rankingService.js`, `GET /api/themes/:slug/rankings`, `rankings.test.js`.
- **T4** `theme.styleKey` in player and result views; `acceptance.test.js` (4-of-5 levels differ as a rate, 3 scripted §7.3 runs, CHAL-7 ticking after the window). Ruling: Detective differs in only 3 levels in about 0.4% of pairs (small value spaces in its story), so the test pins ≥ 99% of 300 pairs and never fewer than 3; widening Detective's ranges would close it (docs/acceptance.md note A).
- **T5** Hardening (D108): array values in `isIn`/`isInt` fields, repeated `page`, 65-character attempt ids; `hardening.test.js`. `npm audit`: server 0; client 0 (full audit; `--omit=dev` errors at the endpoint).
- **T6** `server/scripts/loadCheck.js` (`npm run load`). Local vs `dev:memory`: 25 games started in 6.3 s, 500/500 messages, p50 16 ms, p95 91 ms, max 111 ms, tick skew 1 ms → PASS.
- **T7** UI-2: `hooks/useThemeStyle.js`, 8 sheets in `client/src/styles/themes/`, fonts on demand, `TimerDisplay` `--time-left` + `.timer-gauge`; `client/scripts/checkContrast.js` (found default `--danger` at 4.47:1 on surface-2 → fixed). Browser check 40/40 (8 themes × lobby, game at 360/1280, results, leave → default, Back → theme); screenshots reviewed (Pirata One numerals and the compass rose fixed).
- **T8** AUDIO-1/2: `audio/sounds.js` (Web Audio), `SoundContext`, `game/soundCues.js`, `MuteToggle` in the header; reducer `snapshotSeq`. Browser check 11/11 (no AudioContext before a gesture, mute persists, wrong / correct+unlock once, reload and start play nothing).
- **T9** UI-5 animations (unlock, solve, wrong shake, reveal), focusable `<main>` for the skip link, polite announcements of timer warnings, deferred client minors (GridClue keys and labels, 12 px grid labels, PracticeHome retry, guests don't see Create, one interval on ChallengePage, one timer in ChallengePlay). Found and fixed: the challenges filter could show "All themes" for any slug in the URL because the form mounted before themes loaded. Browser check 13/13.
- **T10** Client: Profile edit (username + 8 labelled colour swatches), `/rankings?theme=` page and nav link. Browser check 9/9.
- **T11** `docs/acceptance.md`, `docs/demo-script.md`, README (status, MVC map, API, tests, checks), DECISIONS D97–D108 (Q6 resolved by D97), roadmap.
- Files touched: see `git log main..phase-6-polish`.
- Verify: `npm test` → 53 suites, 792/792; client lint clean; `check:contrast` 9/9; build main JS 126.40 KB gzip (123.26 at the start of the phase).
- **Not done (needs the user):** review and merge/push; the hosted Phase 6 gate (every row of `docs/acceptance.md` with 3 teams on different networks); the Detective rate decision.
- Final review: self-review of the whole branch (no reviewer agent was spawned). Fixed: the new CHAL-7 acceptance test used a 1.5 s window that slow machines could miss before the start; it now uses a 6 s window and waits on the challenge's real `endsAt`. Closed deferred minors from earlier phases (removed from the list above): long attempt ids, CHAL-7 ticking test, GridClue keys and labels, 11 px grid labels, PracticeHome retry, the two intervals, guests seeing "Create a challenge", the theme select for an unknown slug, array values in admin fields, `page=1&page=2`.

### 2026-11-27 — Phase 6 decisions, merged into main and pushed

- The user left the open calls to Claude ("do as you think is good"). D93 (auth limits per IP + account) kept as built and marked Decided. D109: the 4-of-5 check stays a rate; Detective's content is unchanged.
- `phase-6-polish` pushed, opened as PR #2, fast-forwarded into `main` and pushed; the branch was deleted locally and on `origin`. The push triggers the Render and Vercel redeploys.
- Next (needs the user): check the redeploys; the hosted Phase 5 gate; the hosted Phase 6 gate (`docs/acceptance.md`, `docs/demo-script.md`).


### 2026-11-28 — EL project report written

- Filled the department format (`docs/MCA261IA_FASD_EL Report Format (1).docx`) in place and added the chapters: `docs/DuoSync_EL_Report.docx` and a Word-rendered `docs/DuoSync_EL_Report.pdf` (43 pages).
- Front matter: cover with the project title, certificate, declaration, evaluation sheet widened to 4 student columns plus a Total row, contents with page numbers and a References row. The 4 students are placeholders (`[Student Name n]`, `[USN n]`). The template's "II Semester"/"Second Semester" were changed to III/Third to match its cover; course in-charge filled as Dr. R Savitha, Assistant Professor (the guide on the cover).
- Chapters 1–8 follow the contents list; Chapter 6 (Certification) has placeholder tables and frames for 2 certificates per student. Five diagrams (MVC, architecture, data model, attempt states, answer sequence) drawn with matplotlib; seven screenshots from `docs/screenshots/`.
- Acceptance results are reported as proven by automated tests (hosted Phase 6 walk-through still pending); load figures are marked as a local run.

### 2026-12-01 — EL report: Certification chapter removed

- At the user's request, removed Chapter 6 "Certification (2 Parts)" from `docs/DuoSync_EL_Report.docx`: its contents row and the whole chapter (table and certificate frames). Conclusion and Scope are now Chapters 6 and 7 (sections 7.1/7.2); contents renumbered and page numbers set to 31/32/33. PDF re-exported from Word (38 pages).
- Left unchanged: the front-matter CERTIFICATE page (a different page) and the evaluation sheet's "5. Certification (2 Parts) — 20 marks" row, which is the department's marking scheme.

### 2026-12-01 — SEE final report written

- Built `docs/DuoSync_SEE_Report.docx` (+ Word-rendered `.pdf`, 36 pages) on top of the department's `docs/Report_format_SEE_LAB_FSAD.docx`: cover, certificate and contents filled in; the 8 chapters follow the format's contents list (Introduction … Conclusion) plus References. Content is reorganised from the EL report; one new figure (navigation flow).
- Header/footer fix: the format typed them into the body with spaces and a fixed "page no 1". The report uses real Word header/footer on the body section only ("DuoSync: …" / "January 2027" above a rule; "Department of MCA, RVCE" / "Page N" with an automatic page number below a rule), numbering from 1 at Chapter 1; the front matter has none. The format's `titlePg` (which would blank the first body page's header) was dropped.
- Placeholders left for the user: student names and USNs (cover yellow, certificate red), Table 8.1 contributions. Guide set to Dr. Savitha R (B section) as in the EL report; month January 2027, year 2026-2027.
- Build scripts were in the session scratchpad (not kept in the repo).

### 2026-12-01 — Music, sound effects and animation pass (D110, D111)

- At the user's request ("more good animation, background music and sound effects; scores go up and stop, stars one by one; get creative"). Client only, on `main`, not committed.
- **Music** `client/src/audio/music.js`: a generative Web Audio score per style key (9 presets), moods lobby/play/tense/paused chosen by `musicMoodFor` in `game/soundCues.js`; look-ahead scheduler; fades on results, on leaving and when the tab is hidden. `SoundContext` gains `musicOn`/`toggleMusic`/`setScene` and a soft tap on `.btn`/`.game-tab` clicks; `MusicToggle` in the header (`MuteToggle.jsx`).
- **Cues** `audio/sounds.js`: countdown, go, join, ready, message, tap, clock, tick, lock, star, starEmpty, fanfare; `unlock` gets a whoosh. `cuesFor` adds partner join/ready, a teammate's chat and the last-10-seconds clock; the lobby beeps each countdown second.
- **Results** `components/game/Results.jsx`: rows tally into the total (count-up with +N chips), the total lands with a ring, stars light one by one, confetti for 2+ stars, fanfare for 3; Skip; scroll to top and focus on the headline; reduced motion shows the end at once.
- **Game** `components/game/GameFx.jsx` (level banner, answer edge glow + burst), `hooks/useMotion.js` (reduced-motion check, tweened numbers, wrong-answer shake), `LevelBar` animated score with ±N chips, `TimerDisplay` `timer-critical` heartbeat, `HintPanel` `is-ready` glow, `Lobby` zooming countdown and "Go!". `components/fx/Confetti.jsx`.
- **Site** `styles/motion.css` (loaded after the theme sheets, tokens only): ambient glows, page fade-in (`Layout` keys the outlet by first path segment), button press, role-card claim, chat slide-in.
- Verify: client lint clean; `check:contrast` 9/9; build OK (main JS 132.4 KB gzip, +6 KB); `npm test` 792/792. Browser walk-through (Playwright + headless Edge, two guests, full 5-level game using the room's answers from the in-memory DB) 22/22 on cyber at 1280 px, and on pirate and tomb at 360 px: lobby music in the theme style, ready/join/countdown/go cues, level banners, wrong pulse + cue, chat cue only for the teammate, correct pulse + confetti + score chip, music silent on results, total climbs monotonically to the real total, stars 0→1→2→3, tally/lock/star/fanfare cues, no horizontal scroll, Skip, reduced motion, music switch persists. Found and fixed during it: results opened scrolled down (count-up off-screen), Skip overlapping a long theme name at 360 px.

### 2026-12-01 — Fix: old clues and hints stacking up level after level

- The user reported that each new level's clue (and hint) appeared under the previous ones instead of replacing them.
- Cause: in `GameScreen.jsx` the clue card, `HintPanel` and `AnswerBox` were siblings all keyed `clue.order`. Duplicate keys break React's reconciliation, so old siblings were never removed (this was the "duplicate key `1`" warning listed as a minor; it predates the motion work). Fix: one keyed `<Fragment key={clue.order}>` around the whole level; the children have no keys.
- Verify: the browser walk-through gained two checks (exactly 1 clue card, 1 hint panel and 1 answer box on both screens at every level; no duplicate-key warnings): 24/24 with the fix; with the old file restored they fail (clue cards 2→5 by the last level, 66 warnings). Client lint clean.

### 2026-12-01 — Music off by default

- At the user's request, music now starts off (`SoundContext`: `readFlag(MUSIC_KEY, false)`); players turn it on with the header switch, and a device that already chose keeps its choice. D110 updated. Sound effects are unchanged (on by default, D98).
