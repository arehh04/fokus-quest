# Fokus Quest: Codebase Audit and Implementation Plan

Version: v2 (revised after owner review). Date: 2026-12-19.
Status: PLAN. Awaiting owner approval before bulk implementation.

Labels used throughout:
- **[F]** verified fact (read in code or observed at runtime).
- **[A]** assumption.
- **[R]** recommendation, not approved.
- Decision status: **CONFIRMED** (owner stated), **PROPOSED** (needs owner approval), **UNRESOLVED**.

## 1. Decisions and approval status

| ID | Decision | Status | Source |
|---|---|---|---|
| ARCH-1 | React + TypeScript + Vite frontend | CONFIRMED | Owner, architecture decision |
| ARCH-2 | Node.js + TypeScript REST API | CONFIRMED | Owner |
| ARCH-3 | PostgreSQL is the primary persistent store | CONFIRMED | Owner |
| ARCH-4 | Docker Compose for local development and demo deployment | CONFIRMED | Owner |
| ARCH-5 | LocalStorage only for non-authoritative caching | CONFIRMED, refined by D1 (see 1.1) | Owner |
| ARCH-6 | No external LLM dependency in the core learning experience | CONFIRMED | Owner |
| D1 | Game stays playable without API or internet. Local approved content, local event queue, eventual sync to PostgreSQL. Clear offline and pending-sync states. Never claim "synced" before the backend confirms. | CONFIRMED | Owner |
| D2 | One-time import of valid LocalStorage progress into PostgreSQL. Keep a backup until verified. Handle invalid or incomplete records safely. | CONFIRMED | Owner |
| D3 | Anonymous player and session identifiers only. No names, emails, ages, photos or voice. No authentication in this stage. | CONFIRMED | Owner |
| D4 | Parent and educator dashboard deferred. Data model stays extensible for future summaries. | CONFIRMED | Owner |
| GIT-1 | Preserve all uncommitted changes. Make a local checkpoint commit after a secret and PII check. No public push without explicit approval. | CONFIRMED, **blocked** (see section 2) | Owner |
| RW-1 | Remove the hardcoded `objectiveMet = true`. Add an objective evaluator with explicit per-level conditions. | CONFIRMED | Owner |
| RW-2 | Star rules: 1 for completing, 1 for genuinely meeting the objective, 1 optional for no Review only where pedagogically appropriate. Speed never counts. Stars never removed. | PROPOSED by owner ("use these proposed reward rules"). Treated as approved direction, per-level conditions in section 8 still need approval. | Owner |
| LLM-1 | Nebius is the LLM provider. The owner supplies the API key. | CONFIRMED (provider) | Owner, this message |
| LLM-2 | Which agent(s) use Nebius and for what | PROPOSED (section 6.4) | Analyst |
| LLM-3 | Nebius data handling (retention, training use, region) | UNRESOLVED. Terms not reviewed. | Open |

### 1.1 Reconciling ARCH-5 with D1

D1 requires a local event queue and local progress that keep the game playable offline. That data is *pending*, not authoritative. [R] Resolution:
- PostgreSQL is the only source of truth once an event is acknowledged.
- The device holds (a) a cached snapshot of server-confirmed progress, (b) a queue of unacknowledged events, and (c) a provisional view computed from (a) plus (b).
- The UI always labels provisional data as "Saved on this device, not yet synced".
- Storage for the queue: IndexedDB (durable, larger, transactional) with LocalStorage only for small flags. This uses browser storage beyond "LocalStorage cache", so it needs owner approval (Q-AUD-1).

### 1.2 Reconciling ARCH-6 with LLM-1

Nebius is optional and server-side only:
- `LLM_ENABLED=false` by default. Every agent works fully without it.
- The browser never calls Nebius and never sees the key.
- Offline play (D1) never uses the LLM.
- Placeholders now exist in `.env.example` and the local, gitignored `.env`: `LLM_ENABLED`, `LLM_PROVIDER`, `NEBIUS_API_KEY`, `NEBIUS_BASE_URL` (`https://api.tokenfactory.nebius.com/v1`), `NEBIUS_MODEL` (blank, owner to choose), `LLM_TIMEOUT_MS`.

## 2. Current state (verified)

### 2.1 Git and runtime

- [F] Last commit: `00b0ed8` on `master` (7 commits). No remote. Nothing pushed.
- [F] Uncommitted from the previous turn: modified `.gitignore`, `index.html`, `package.json`, `src/App.test.tsx`, `src/App.tsx`, `src/styles.css`, `vite.config.ts`; new `.dockerignore`, `.editorconfig`, `.env.example`, `.gitattributes`, `.nvmrc`, `Dockerfile`, `docker-compose.yml`, `nginx.conf`, `public/favicon.svg`, `src/test/setup.ts`. Plus this turn: `.env.example` (rewritten with placeholders), `docs/codebase-audit.md` (new), doc updates listed in section 14.
- [F] Secret and PII scan of the tracked diff and untracked files, run earlier in this turn before the shell was blocked: no matches for keys, tokens, passwords or email addresses. `.env` is gitignored (`.gitignore` line 10).
- [F] **Blocker:** the shell sandbox now denies every command access to the project folder ("Access is denied" / "The directory name is invalid"). Git cannot run, so the checkpoint commit (GIT-1) has **not** been made. The owner can run the commands in section 15, or restore shell access.
- [F] `.kiro/` appeared in the workspace (IDE configuration: `agents/`, `hooks/`, `powers/`, `settings/`, `workflows/`, all empty). Empty folders are not tracked by git, so it is not part of any commit.
- [F] Last verified test run (before the shell block): 27 of 27 pass on Windows Node 22 and Debian Node 26. Build clean.
- [F] Docker: the image was never built. No container exists.

### 2.2 Codebase inventory

| Area | Path | Lines | Actual behaviour [F] |
|---|---|---|---|
| HTML entry | `index.html` | 15 | Mounts `#root`. Favicon link (uncommitted). |
| JS entry | `src/main.tsx` | 9 | `createRoot` in `StrictMode`. |
| App shell and state | `src/App.tsx` | 123 | All state in `useState`. Manual screen union, no router. Saves progress to LocalStorage on every change. |
| Types | `src/types.ts` | 91 | TypeScript interfaces only. No runtime validation. |
| Content | `src/data/content.ts` | 113 | 11 cards, 5 Faith Village levels, one shared `unverified` source. TypeScript, not JSON. |
| Worlds | `src/data/worlds.ts` | 22 | 2 journeys, 11 worlds (palette, icon, map x/y). |
| Rules and storage | `src/lib/progress.ts` | 146 | LocalStorage load/save/clear with shape checks. Star and XP formula, unlocks, reveal trigger. |
| Content Agent | `src/lib/contentAgent.ts` | 50 | Lookups, hash-ordered options, Review selection, validator. |
| Focus Agent | `src/lib/focusAgent.ts` | 77 | `evaluate(signals) → Adaptation[]` with fixed thresholds. |
| Coach Agent | `src/lib/coachAgent.ts` | 42 | Fixed string pools indexed by a counter; summary lines. |
| Sound | `src/lib/sound.ts` | 26 | WebAudio sine tones only. |
| Level orchestration | `src/components/LevelFlow.tsx` | 415 | Five-stage state machine; calls agents directly; idle timer; commits progress. |
| Mini-games | `src/components/games/{QuickTap,MatchPair,SortGroups}.tsx` | 84 / 115 / 95 | Tap-based. Sort is tap-to-place, not drag. |
| Screens | `src/components/{MapScreen,WorldScreen,Overlays,Bits}.tsx` | 113 / 54 / 91 / 162 | Map, level list, reveal/settings/summary, inline SVG art. |
| Styles | `src/styles.css` | 170 | One global stylesheet. No Tailwind or Framer Motion. |
| Tests | `src/lib/lib.test.ts`, `src/App.test.tsx`, `src/test/setup.ts` | 161 / 167 / 41 | 22 unit + 5 jsdom journey tests. |
| Docker (draft) | `Dockerfile`, `nginx.conf`, `docker-compose.yml`, `.dockerignore` | 16 / 40 / 15 / 18 | Static nginx only. One `web` service. Never built. |
| Env | `.env.example`, `.env` | — | Placeholders for web port, planned API and PostgreSQL (commented), Nebius. |
| Docs | `docs/*.md`, `README.md` | — | Decision history; this audit. |

Absent [F]: backend, database, migrations, seed, HTTP calls, router, runtime validation, linter, CI, audio or image assets, web fonts.

## 3. Requirement traceability

Status values: COMPLETE (implemented and verified), PARTIAL, MISSING, MOCKED, BROKEN, DEFERRED, BLOCKED.

| Ref | Requirement | Status | Evidence | Plan |
|---|---|---|---|---|
| OB-1, TM-2 | 2 journeys, 11 themed worlds | PARTIAL | `src/data/worlds.ts`: 11 defined, 1 playable | CP5 visuals; content BLOCKED |
| OB-3 | Progressive level unlocking | COMPLETE (Faith Village) | `isLevelUnlocked()`, unit tests | Move to server rules, CP3 |
| OB-4, D-04 | Tile-swap match-3 | DEFERRED | A-01 | Future |
| TM-5, A-01 | Quick Tap, Match the Pair, Sort into Groups | COMPLETE | `src/components/games/*`, jsdom + headless Chrome | Keep; visuals CP5 |
| TM-5 | Listen and Identify | BLOCKED | Needs verified audio | Future |
| TM-5 | Sequence, Scenario, Interactive | MISSING | — | Future |
| TM-4, A-04 | Discover, Play, Understand, Review, Progress | COMPLETE | `LevelFlow.tsx` | Extract state machine, CP3 |
| TM-3 | Cloud reveal | PARTIAL | One hardcoded rule; full-screen overlay | CP3 rule data, CP5 on-map reveal |
| OB-6, RW-1 | Stars reflect a genuine objective | **MOCKED** | `LevelFlow.tsx` line 187 `objectiveMet: true` | CP3 objective evaluator |
| OB-6 | XP | COMPLETE (client) | `completeLevel()` | Server ledger, CP2/CP3 |
| A-07 | Session streak | PARTIAL | In memory, lost on reload | Persist per session, CP3 |
| TM-8 | Rewards never removed | COMPLETE | Unit tests | DB constraints, CP2 |
| OB-AI-1 | Content Agent selects approved content | PARTIAL | Static lookups only | CP4 |
| OB-AI-1 | Never invents Arabic or Quranic text | COMPLETE | No generation path; validator; test | Keep, add DB check, CP2 |
| OB-AI-2 | Focus Agent adapts from signals | PARTIAL | Real rules; state lost per level; Play never switches type; mid-Review switch remounts | CP4 |
| TM-7 | Adjust number of activities in a round | MISSING | — | CP4 |
| OB-AI-3 | Coach Agent encouragement and feedback | PARTIAL | Fixed strings by counter; not contextual | CP4 |
| OB-AI-3 | Session summaries | PARTIAL | In-memory modal | CP2 data, CP3 summary; dashboard DEFERRED (D4) |
| ARCH-2/3 | API + PostgreSQL | MISSING | No server code | CP1, CP2 |
| ARCH-4 | Docker Compose | PARTIAL, unverified | Static draft, never built | CP2 |
| D1 | Offline play + queue + sync | MISSING | — | CP6 |
| D2 | Legacy progress import | MISSING | — | CP6 |
| D3 | Anonymous IDs, no PII | COMPLETE (today, no IDs at all) | No personal fields | CP2 anonymous UUID |
| D-08 | Source metadata per card | PARTIAL | One generic source, no citation | Owner-led citations |
| D-12 | Privacy, consent, retention | BLOCKED | No policy | Owner-led, before real children use it |
| D-24 | Pending content labelled | COMPLETE | `PendingBadge`, footer | Keep |
| TM-6 | Focus-friendly design | PARTIAL | Large targets, no timers; long prompts, crowded header | CP5 |
| A-11 | Responsive layouts | COMPLETE (automated) | No overflow at 1280/820/390 px | Manual device check in CP7 |
| LLM-1 | Nebius placeholder | COMPLETE (placeholder only) | `.env.example`, `.env` | Integration CP4, disabled by default |

## 4. Mapping to the original roadmap

The phases below are the owner's original roadmap. "Status" describes the work actually done in this repository and conversation.

| Phase | Original name | What exists [F] | Status | Remaining work | Checkpoint |
|---|---|---|---|---|---|
| 0 | Discovery | Product understanding, users, journeys, risks (conversation); `docs/open-questions.md` | COMPLETE | — | — |
| 1 | Requirements | `docs/product-decision-register.md`, `docs/mvp-scope.md`, `docs/product-boundaries.md` (v1 to v5) | PARTIAL | Record ARCH-1..6, D1..D4, RW, LLM decisions (done in this turn as v6 entries); no formal `requirements.md` spec | — |
| 2 | Architecture | Prototype architecture only (client-only); this audit proposes the full stack | PARTIAL | Approve sections 5 to 7 of this plan | CP1, CP2 |
| 3 | Game and UX design | Gameplay flow and mini-games designed and built; no visual design system | PARTIAL | Section 9 redesign requirements | CP5 |
| 4 | Kiro specs | No `.kiro/specs/` exists; spec workflow chosen (Requirements-first) but never created | MISSING | Create specs per checkpoint once this plan is approved [R] | Before CP1 |
| 5 | Foundation | Vite + React + TS project, tests | PARTIAL | Workspaces, API, DB, Docker | CP1, CP2 |
| 6 | Game implementation | Faith Village, 3 mini-games, 5 stages, XP, stars, unlocks, reveal | PARTIAL | Objective evaluator, shared rules, persistence | CP3 |
| 7 | Multi-agent implementation | Three helper modules; orchestration inside a component | PARTIAL | Contracted agents and orchestrator | CP4 |
| 8 | Integration | None (no backend) | MISSING | API client, offline queue, sync, import | CP6 |
| 9 | QA and demo preparation | Prototype QA: unit, jsdom, headless Chrome, README | PARTIAL (prototype only) | Full-stack E2E, Docker demo, device check | CP7 |

## 5. Target architecture

```
apps/web        React + TS + Vite. Renders state. Runs shared agents locally for offline play.
                Local store: IndexedDB (event queue, catalog cache, confirmed snapshot).
apps/api        Fastify + TS REST API. Authoritative replay of events, scoring, persistence.
                Optional LlmGateway (Nebius), server side only.
packages/shared Zod schemas, DTOs, content pack types, deterministic rules:
                objective evaluator, scoring, unlocks, Content/Focus/Coach agents.
db/migrations   SQL migrations (node-pg-migrate).
db/seed         Seed from existing demo data only.
docker/         Dockerfiles, nginx config (static + /api reverse proxy).
```

Key principle [R]: **the same deterministic rules run on the client (provisional, for offline play) and on the server (authoritative, on sync)**. The server never trusts client-computed stars, XP or unlocks. It recomputes them from the raw events.

Technology choices [R]:

| Concern | Choice | Reason |
|---|---|---|
| API framework | Fastify | Small, fast, `inject()` for tests |
| Validation | Zod (shared) | One schema for types, requests and responses |
| DB access | `pg` with typed helpers (or Kysely) | No ORM runtime |
| Migrations | node-pg-migrate, plain SQL | Simple up/down in a container |
| Client storage | IndexedDB via a tiny wrapper (for example `idb-keyval` or `idb`) | Durable queue; needs approval (Q-AUD-1) |
| Logs | pino with redaction | No identifiers in logs |
| Tests | Vitest (unit, API with real PostgreSQL), Playwright (E2E) | Real stack verification |

## 6. Agent responsibilities and interfaces

### 6.1 Current gaps [F]

- Content Agent is a data accessor: it does not choose content, and has no content policy at runtime.
- Focus Agent makes real rule-based decisions, but its constraints are interpreted ad hoc inside `LevelFlow.tsx`, its state is lost at the end of a level, it never changes the Play activity, and it never changes the number of items.
- Coach Agent rotates fixed strings. It does not use context. By the owner's definition it is not a complete agent.
- No agent communicates with another. `LevelFlow.tsx` merges results by hand.

### 6.2 Contracts [R]

All three are pure functions in `packages/shared/src/agents/`. No I/O, no clock reads (time is passed in), no randomness (seeded hashing only).

**Content Agent**
- `planActivity(input: PlanInput, pack: ContentPack, policy: ContentPolicy): ActivityPlan | ContentUnavailable`
  - `PlanInput = { levelId, stage: 'play'|'review', constraints: FocusConstraints, missedItemIds?: string[] }`
  - `ActivityPlan = { activityType, items: PlannedItem[], optionCount, hintsAvailable, packVersion }`
  - `PlannedItem = { itemId, reviewStatus, sourceId, options?: string[] }`
- `grade(event: AnswerInput, plan: ActivityPlan, pack: ContentPack): GradeResult`
  - `GradeResult = { correct: boolean, firstTry: boolean, itemId }`
- Rules: only items allowed by `ContentPolicy` (`demo` allows `pending_review` with a visible label; `reviewed_only` allows only `reviewed`). Never returns generated text. Any Arabic script requires `source.verification = 'verified'`; otherwise the item is rejected. Unknown IDs return `ContentUnavailable`, never throw into the UI.

**Focus Agent**
- `evaluate(input: FocusInput, state: FocusState, cfg: FocusConfig): FocusDecision`
  - `FocusInput = { recentResponseMs: number[], consecutiveIncorrect: number, idleMs: number, itemsRemaining: number, stage }`
  - `FocusState = { appliedKinds: AdaptationKind[], adaptationsThisLevel: number, sessionAdaptations: number }` (persisted across levels in a session)
  - `FocusDecision = { adaptations: { kind, signal, threshold, reasonKey }[], constraints: FocusConstraints, nextState }`
  - `FocusConstraints = { maxOptions: 2|3|4, maxItemsNextRound?: number, nextActivityType?: ActivityType, hintsEnabled: boolean, breakOffered: boolean }`
- Rules: signals are only response time, consecutive incorrect answers and inactivity. Adaptations apply at item or round boundaries, never by remounting an activity mid-way. `maxItemsNextRound` applies to the *next* round and never pushes a round below the 60 to 90 second target (D-23). No session ending. No diagnostic reason keys. A cap on adaptations per level.

**Coach Agent**
- `compose(input: CoachInput, catalog: CoachCatalog): CoachOutput`
  - `CoachInput = { event: 'correct'|'try_again'|'level_complete'|'review_start'|'adapted'|'break'|'resume'|'idle', grade?, decision?, attemptStats: { tries, firstTryCorrect, itemsDone }, locale }`
  - `CoachOutput = { messageKeys: string[], params: Record<string, string|number> }`
- `summarise(events: SessionEvents): SessionSummary` (factual counts only).
- Rules: message keys resolve against a versioned `coach_messages` catalog with a review status. A banned-term lint (ADHD, diagnosis, distracted, lazy, wrong, fail and others) runs in tests and CI. Summaries describe events, never the child.

**Orchestrator** (`packages/shared/src/agents/orchestrator.ts`)
- `step(state: LevelState, event: GameEvent, deps): { state, outputs: { grade?, plan?, decision?, coach } }`
- Order: Content.grade → Focus.evaluate → Content.planActivity(constraints) → Coach.compose. Every output is a plain object, so it can be stored as an event and replayed on the server.

### 6.3 Completion criteria (no agent may be called complete before these pass)

| Agent | Must be implemented and tested |
|---|---|
| Content | Policy enforcement; plan respects every constraint; Review plan; grading for all three activity types; Arabic guard; unknown IDs handled; same output on client and server for the same input |
| Focus | All five adaptation kinds; boundary-only application; persistence across levels in a session; activity-count change for the next round; Play-type switch between rounds; round-target floor; adaptation cap; banned-term test |
| Coach | Context-dependent message selection for every event type; catalog review status; lint; summary from events; LLM path (if enabled) passes the safety filter or falls back |
| Orchestrator | Golden tests replaying recorded event sequences; client and server produce identical results |

### 6.4 Nebius usage (PROPOSED, needs approval)

- [R] Only the Coach Agent may use Nebius, and only to rephrase an already chosen message intent in a friendlier way, server side, online only.
- Input sent to Nebius: the message key, its approved base text, the locale, and coarse counts. No player ID, session ID, timestamps, free text or content item text beyond the approved message.
- Output passes a safety filter before use: length limit, banned-term list, no Arabic script, no religious claims beyond the base text (compared against an allow-list of terms in the base message), no questions to the child. On any failure, timeout (`LLM_TIMEOUT_MS`) or `LLM_ENABLED=false`, the catalog text is used.
- Every LLM output shown is logged as `source: 'llm'` with the base key, for review.
- The Focus and Content Agents never use the LLM.
- Open: Nebius data retention and training-use terms must be checked before enabling (LLM-3).

## 7. Database and API contracts

### 7.1 Authoritative vs temporary data

| Data | Authority | Where |
|---|---|---|
| Players (anonymous UUID, settings), sessions, attempts, answer events, adaptation events, breaks, level progress, XP ledger, reveals, imports | **PostgreSQL** | Server |
| Catalog: journeys, worlds, levels, content items, sources, sort groups, objectives, coach messages | **PostgreSQL** (seeded), versioned | Server; bundled copy in the web build for offline play |
| Unacknowledged events | Pending | IndexedDB queue |
| Last confirmed snapshot | Cache | IndexedDB |
| Provisional progress (snapshot + pending events) | Derived, shown as "not yet synced" | Memory |
| Current stage, selection, open modal, animation | Temporary | Memory only |
| Player ID, migration flag, reduced-motion preference | Cache | LocalStorage |

### 7.2 Schema (PostgreSQL 16) [R]

Catalog (seeded, read-mostly):
- `journeys(id text pk, name, subtitle, sort_order)`
- `worlds(id text pk, journey_id fk, name, topics, sort_order, availability check in ('playable','preview','hidden'), revealed_by_level_id fk null, icon, palette jsonb, map_x, map_y)`
- `levels(id text pk, world_id fk, sort_order, title, objective_text, discover_style, activity_type check in ('quick_tap','match_pair','sort'), unique(world_id, sort_order))`
- `level_objectives(level_id pk fk, rule jsonb not null, no_review_star_enabled boolean not null, rule_version int not null)` — the explicit per-level condition (section 8)
- `content_sources(id pk, label, citation null, verification check in ('unverified','verified'), note)`
- `content_items(id pk, version, title, prompt, meaning, hint, group_key null, source_id fk, review_status check in ('pending_review','reviewed','rejected'), reviewed_by_role null, reviewed_at null)` with checks: reviewed requires reviewer role and date; no Arabic script (`!~ '[\u0600-\u06FF]'`).
- `level_items(level_id, item_id, role check in ('discover','play'), position, pk(level_id,item_id,role))`
- `sort_groups(level_id, group_key, label, pk(level_id, group_key))`
- `coach_messages(key, variant, locale, text, review_status, pk(key, variant, locale))`
- `catalog_versions(version int pk, published_at)`

Player data (authoritative, no PII, all cascade on player delete):
- `players(id uuid pk, created_at, settings jsonb)`
- `play_sessions(id uuid pk, player_id fk, started_at, ended_at null, client_started_at)`
- `level_attempts(id uuid pk, session_id fk, player_id fk, level_id fk, catalog_version, started_at, completed_at null, first_try_correct, total_items, needed_review, objective_met, stars_awarded check 0..3, xp_awarded check >= 0)`
- `game_events(id uuid pk, player_id fk, session_id fk, attempt_id fk null, seq bigint, type text, payload jsonb, client_at timestamptz, received_at timestamptz default now(), unique(player_id, seq))` — raw synced events, the replay source
- `answer_events(id bigserial pk, attempt_id fk, item_id fk, stage, activity_type, chosen_item_id null, chosen_group_key null, correct, first_try, response_ms check >= 0, client_at)`
- `adaptation_events(id bigserial pk, attempt_id fk, kind check in (...), signal jsonb, reason_key, client_at)`
- `break_events(id bigserial pk, session_id fk, attempt_id fk null, trigger check in ('player','offered'), started_at, ended_at null)`
- `player_level_progress(player_id, level_id, best_stars check 0..3, completions, first_completed_at, pk(player_id, level_id))`
- `xp_ledger(id bigserial pk, player_id fk, attempt_id fk null, amount check > 0, reason check in ('level_first','level_replay','session_bonus','legacy_import'), created_at)`
- `player_world_reveals(player_id, world_id, revealed_at, seen_at null, pk(player_id, world_id))`
- `legacy_imports(id uuid pk, player_id fk, payload_hash text unique, payload jsonb, result jsonb, status check in ('applied','rejected','partial'), created_at)`

Notes:
- XP total = `SUM(xp_ledger.amount)`. No negative entries, so XP can never decrease.
- Best stars use `GREATEST(best_stars, new)` on upsert, so stars are never removed.
- Session streak is derived from attempts completed within a session.
- Session summaries are a SQL view over sessions, attempts, answers, adaptations and breaks. This keeps D4 (future dashboard) possible without new tables.
- Retention and deletion jobs wait for the privacy policy (D-12). `DELETE /players/:id` removes everything via cascade.

### 7.3 REST API (`/api/v1`, JSON, Zod-validated)

| Method and path | Purpose | Request | Response |
|---|---|---|---|
| `GET /health` | Liveness | — | `200 {status:'ok'}` |
| `GET /ready` | DB reachable and migrated | — | `200 {status:'ready', migration}` or `503` |
| `POST /players` | Create anonymous player | `{}` | `201 {playerId}` |
| `GET /players/:playerId` | Settings, XP total | — | `200 {playerId, settings, xpTotal}` |
| `PATCH /players/:playerId/settings` | Update settings | `{reducedMotion?: boolean\|null, sound?: boolean}` | `200 {settings}` |
| `DELETE /players/:playerId` | Reset and erase | — | `204` |
| `GET /catalog` | Catalog for the current version | `?since=<version>` | `200 {version, journeys, worlds, levels, objectives, items, sources, groups, coachMessages}` or `304` |
| `GET /players/:playerId/progress` | Confirmed progress snapshot | — | `200 {asOfSeq, xpTotal, levels[{levelId, unlocked, bestStars, completions}], worlds[{worldId, state, pendingReveal}], currentSession?}` |
| `POST /sync` | Upload queued events (online and offline paths use the same endpoint) | `{playerId, clientId, events: GameEvent[]}` (max 200 per batch) | `200 {acknowledged: [{eventId, seq}], rejected: [{eventId, code, message}], progress: ProgressSnapshot}` |
| `POST /imports/legacy` | One-time LocalStorage import (D2) | `{playerId, payload, payloadHash}` | `200 {status, applied, skipped:[{field, reason}], progress}` |
| `GET /sessions/:sessionId/summary` | Factual summary (no dashboard UI yet) | — | `200 SessionSummary` |
| `POST /coach/rephrase` | Optional Nebius rephrase (server only, behind `LLM_ENABLED`) | `{messageKey, locale}` | `200 {text, source:'llm'\|'catalog'}` |

`GameEvent` (shared Zod union; every event has `eventId: uuid`, `seq: int`, `clientAt: ISO`, `sessionId`):
- `session_started`, `session_ended`
- `attempt_started {attemptId, levelId, catalogVersion}`
- `answer {attemptId, itemId, stage, activityType, chosenItemId?, chosenGroupKey?, responseMs}`
- `adaptation {attemptId, kind, signal, reasonKey}`
- `break_started {attemptId?, trigger}`, `break_ended`
- `attempt_completed {attemptId}` (no client-supplied stars or XP)
- `reveal_seen {worldId}`
- `settings_changed {settings}`

Contract rules:
- `eventId` is the idempotency key. Re-sending an acknowledged event is a no-op and returns the original ack.
- `seq` must increase per player. Gaps are allowed; duplicates of an unacknowledged `seq` with a different `eventId` are rejected.
- The server re-grades answers, recomputes objectives, stars, XP, unlocks and reveals from the events. Client values are never trusted.
- Errors use one shape: `{error: {code, message, details?}}`. Codes: `VALIDATION_ERROR` 400, `NOT_FOUND` 404, `LEVEL_LOCKED` 409, `CATALOG_VERSION_UNKNOWN` 409, `PAYLOAD_TOO_LARGE` 413, `DB_UNAVAILABLE` 503.
- No PII fields exist. Logs redact `playerId` and `sessionId`.

## 8. Objective evaluation and reward rules

### 8.1 Confirmed direction (RW-1, RW-2)

- 1 star: the level is completed (all stages finished).
- 1 star: the level objective is genuinely met, judged by an explicit per-level rule.
- 1 optional star: the level is completed without needing Review, only on levels where that is pedagogically appropriate (`no_review_star_enabled`).
- Speed never affects stars. Best stars are kept forever. XP never decreases.

### 8.2 Evaluator [R]

`evaluateObjective(rule: ObjectiveRule, evidence: AttemptEvidence): { met: boolean, reasons: string[] }` in `packages/shared/src/rules/objectives.ts`. Pure, deterministic, run on both client and server.

`AttemptEvidence = { items: { itemId, firstTryCorrect: boolean, eventuallyCorrect: boolean, triesInPlay: number, triesInReview: number }[] }`

`ObjectiveRule` (data, stored in `level_objectives.rule`):
- `all_items_eventually_correct` — every play item answered correctly in Play or Review.
- `min_first_try_ratio {ratio}` — at least this share of items correct on the first try.
- `max_tries_per_item {tries}` — no item needed more than this many tries in total.
- Rules combine with `all_of`.

### 8.3 Proposed per-level conditions (PROPOSED, need owner approval; thresholds are not pedagogically validated)

| Level | Objective text (existing) | Proposed rule | No-Review star |
|---|---|---|---|
| FV-1 Discover the Five Pillars of Islam (Quick Tap) | Name the five pillars of Islam and say what each one is about | all items eventually correct AND first-try ratio ≥ 0.6 (3 of 5) | **Off**: introductory level, Review is a normal part of first learning. Max 2 stars. |
| FV-2 Match the Pillars of Islam (Match the Pair) | Match each pillar of Islam with what it means | all items eventually correct AND max 2 tries per item | On |
| FV-3 Discover the Six Pillars of Faith (Quick Tap) | Name the six pillars of faith and say what each one is about | all items eventually correct AND first-try ratio ≥ 0.5 (3 of 6) | **Off** (introductory). Max 2 stars. |
| FV-4 Match the Pillars of Faith (Match the Pair) | Match each pillar of faith with what it means | all items eventually correct AND max 2 tries per item | On |
| FV-5 Faith Knowledge Challenge (Sort into Groups) | Sort pillars into Rukun Islam and Rukun Iman | all items eventually correct AND first-try ratio ≥ 4/6 | On |

Effect: a level is always completable (all items are eventually correct because Review repeats misses), so the completion star is always reachable. The objective star now depends on real evidence instead of being hardcoded.

Behavioural note: existing saved stars are never reduced by the new rules (D2 import keeps the stored best).

### 8.4 XP (implementation choice, unchanged, now server-computed)

First completion: 20 + 5 per first-try-correct item + session bonus (5 per earlier completed level in the session, capped at 15). Replay: 5. These values remain implementation choices, not owner requirements.

## 9. Offline queue and synchronisation design (D1)

### 9.1 Client components [R]

- `apps/web/src/offline/store.ts` — IndexedDB stores: `queue` (pending `GameEvent`s by `seq`), `snapshot` (last confirmed `ProgressSnapshot`), `catalog` (last catalog by version), `meta` (`playerId`, `nextSeq`, `clientId`).
- `apps/web/src/offline/syncEngine.ts` — single-flight loop: on `online` event, on app start, after each enqueue (debounced), and on a backoff timer (2 s → 5 min, jitter). Sends batches to `POST /sync`; removes only acknowledged events; stores the returned snapshot.
- `apps/web/src/offline/provisional.ts` — replays pending events over the confirmed snapshot with the shared rules to produce the progress shown in the UI.
- Content offline: the web build bundles the current approved catalog (`packages/shared/content/catalog.v<N>.json`). If the server reports a newer catalog version, the client downloads it when online. Attempts record the catalog version they used.

### 9.2 States shown to the player and adult

| State | Shown when | Wording [R] |
|---|---|---|
| Synced | Queue empty and last sync succeeded | "Progress saved" |
| Pending | Queue not empty, online, sync in progress or scheduled | "Saving…" |
| Offline | `navigator.onLine === false` or API unreachable | "Playing offline. Progress is saved on this device and will sync later." |
| Sync issue | Events rejected or repeated failures | "Some progress could not be saved to the server." with a retry action |

The word "synced" or "saved to server" is used only after a `200` acknowledgement for every queued event.

### 9.3 Rules

- Every event is created locally first, then synced. Online play uses the same path, so there is one code path to test.
- Conflicts: the server is authoritative. Because stars use the maximum and XP is append-only, merging offline sessions from one device cannot reduce rewards.
- Rejected events stay in a `rejected` store for inspection; they are not silently dropped and never re-sent unchanged.
- The queue has a size cap (for example 5,000 events). When the cap is near, the UI shows the sync issue state; play continues.
- Clearing browser data loses unsynced events. The UI says so in Settings.
- LLM features are unavailable offline. Coach uses the catalog.

### 9.4 Legacy import (D2)

1. On first successful API contact, the client reads `fokusquest.progress.v1`.
2. It copies the raw value to `fokusquest.progress.v1.backup` (unchanged) before anything else.
3. It validates with the shared Zod schema: known level IDs only, stars 0..3, XP integer ≥ 0, `completed` subset of known levels, settings shape. Invalid fields are dropped and listed; invalid JSON yields `status: 'rejected'` and nothing is imported.
4. It sends `POST /imports/legacy` with the cleaned payload and a SHA-256 hash. The hash makes the import idempotent.
5. The server writes `player_level_progress` (best stars), one `xp_ledger` row with reason `legacy_import`, reveals, and a `legacy_imports` row with the result.
6. The client compares the returned snapshot with the backup. Only if they match for all valid fields does it set `fokusquest.migrated = <importId>`. The backup is then kept for one further successful session and then removed, or kept indefinitely if the owner prefers (Q-AUD-2).
7. Any failure leaves the original key and backup untouched and retries later.

## 10. UI/UX redesign requirements

Evidence: headless Chrome screenshots at 1280×800, 820×1180 and 390×844 from the QA pass, plus the source.

| ID | Area | Current [F] | Requirement [R] | Acceptance |
|---|---|---|---|---|
| UX-01 | Design tokens | Ad hoc values in one stylesheet | Token file: colour, spacing scale, radii, type scale, shadows, motion durations | All components read tokens; no raw hex in components |
| UX-02 | Brand | One SVG logo, system fonts | Brand type pairing (self-hosted, licence checked), guide character direction, consistent iconography | Brand sheet approved by owner |
| UX-03 | World palettes | `--accent` and `--ground` are set inline but never read by `styles.css` | Every world and level screen uses its palette | Visual check per world |
| UX-04 | Map | Zig-zag of circles on a gradient; 9 of 11 nodes look identical | Illustrated map per journey, landmark per world, path, clear playable / preview / hidden states (distinguishable in greyscale) | Owner visual review; greyscale test |
| UX-05 | Cloud reveal | Full-screen overlay, not tied to the node | Mist clears on the node, short focus, then the level path; skip always available; reduced-motion instant state | E2E in both motion modes |
| UX-06 | World screen | Plain list | Level path inside the world scene | Keyboard and touch reachable |
| UX-07 | Stepper | Text pills, wraps to 2 rows on phones | Compact icon stepper with text labels for screen readers | One row at 390 px |
| UX-08 | Mini-game feedback | Colour + text + optional tone | Item cards with icons, gentle success state, reduced-motion variant | Feedback visible without reading |
| UX-09 | Match the Pair on mobile | Single column of 10 buttons | Two columns or paged pairs | No long scroll at 390 px |
| UX-10 | Screen density | Header, coach line, banners, goal, badge above the task | One primary task; secondary chrome collapsed | Above-the-fold task at 820 px and 390 px |
| UX-11 | Prompts | Up to about 20 words | Shorter prompts. This is a content change, so it needs review (owner-led) | Approved by content owner |
| UX-12 | Status states | None | Loading, offline, pending sync, sync issue, error (section 9.2) | Each state has a UI test |
| UX-13 | Accessibility | Labels present, not audited | Keyboard path, contrast AA, focus order, screen-reader names | axe: no serious issues; manual keyboard run |
| UX-14 | Sound | Synth tones, off by default | Keep; add volume only if real audio arrives | — |

Must be redesigned: UX-02, UX-04, UX-05. Must be fixed: UX-03, UX-07, UX-09, UX-12. Refine: the rest.

## 11. Implementation checkpoints

Each checkpoint ends with a green test suite and a local commit. No checkpoint depends on a later one.

### CP1 — Git safety and full-stack foundation
- **Files:** root `package.json` (workspaces), `apps/web/**` (moved from `src/`, `index.html`, `public/`, `vite.config.ts`), `packages/shared/**`, `tsconfig.base.json`, `apps/*/tsconfig.json`, `.gitignore`, ESLint and Prettier config.
- **Dependencies:** owner checkpoint commit of the current tree (section 15); this plan approved.
- **Work:** move the app without behaviour change; move rules, agents and content types into `packages/shared`; add Zod schemas for content pack, progress and events.
- **Acceptance:** `npm test` (27 existing tests) passes from the root; `npm run build` produces the same app; no file deleted without a moved equivalent.
- **Tests:** existing suite; schema round-trip tests.

### CP2 — Backend, PostgreSQL, migrations and Docker Compose
- **Files:** `apps/api/src/{server,env,errors,db}.ts`, `apps/api/src/routes/{health,players,catalog,progress,sync,imports,sessions}.ts`, `db/migrations/0001_init.sql`…, `db/seed/seed.ts`, `docker/api.Dockerfile`, `docker/web.Dockerfile`, `docker/nginx.conf`, `docker-compose.yml`, `.env.example`.
- **Dependencies:** CP1.
- **Work:** Fastify skeleton with env validation and error shape; migrations; idempotent seed from existing data only; Compose services `db` (postgres:16-alpine, volume, healthcheck), `migrate` (one-off), `api` (non-root, healthcheck `/api/v1/ready`), `web` (nginx static + `/api` proxy).
- **Acceptance:** `docker compose up` on a clean machine serves the current game at `:8080`; `/api/v1/ready` is 200; migrations go up and down; constraints reject reviewed-without-reviewer, Arabic in items, negative XP, stars outside 0..3.
- **Tests:** migration tests, seed tests, route tests with `fastify.inject` against a real PostgreSQL test database.

### CP3 — Game logic, objective evaluation and progression
- **Files:** `packages/shared/src/rules/{objectives,scoring,unlocks,reveals,session}.ts`, `packages/shared/src/levelMachine.ts`, `apps/web/src/components/LevelFlow.tsx` (uses the machine), `db/seed/objectives.ts`.
- **Dependencies:** CP1 (CP2 for server replay tests).
- **Work:** extract the five-stage state machine from `LevelFlow.tsx`; remove `objectiveMet: true`; implement `evaluateObjective` with section 8.3 rules (once approved); per-level `no_review_star_enabled`; session streak derived from events.
- **Acceptance:** the objective star depends on evidence; speed never changes stars; best stars and XP never decrease; FV-1 and FV-3 max 2 stars (if approved); the same events give the same result on client and server.
- **Tests:** table-driven unit tests for each rule and level; property tests (random event orders never reduce rewards); server replay test.

### CP4 — Content, Focus and Coach Agent integration
- **Files:** `packages/shared/src/agents/{content,focus,coach,orchestrator}.ts`, `packages/shared/content/coach-messages.json`, `apps/api/src/llm/{gateway,safetyFilter}.ts`, `apps/api/src/routes/coach.ts`, `scripts/lint-coach-messages.ts`.
- **Dependencies:** CP3.
- **Work:** contracts in section 6.2; Focus state across levels; next-round item count; Play-type switch at round boundaries; contextual Coach selection; optional Nebius rephrase behind `LLM_ENABLED`, server only, with safety filter and fallback.
- **Acceptance:** every criterion in section 6.3 passes; with `LLM_ENABLED=false` and no network, all gameplay works; with Nebius enabled, a filter failure or timeout falls back to catalog text; no request to Nebius contains IDs or free text.
- **Tests:** agent contract tests; orchestrator golden tests; banned-term lint; LLM gateway tests with a mocked HTTP server (no real key in CI).

### CP5 — Adventure UI/UX overhaul
- **Files:** `apps/web/src/styles/tokens.css`, `apps/web/src/components/**`, `apps/web/src/assets/**` (original SVG), self-hosted font files.
- **Dependencies:** CP3 (stable state machine). Can run alongside CP4 and CP6.
- **Work:** UX-01 to UX-13.
- **Acceptance:** section 10 acceptance column; owner visual sign-off; reduced-motion parity.
- **Tests:** Playwright visual snapshots at three viewports; axe checks; reduced-motion E2E.

### CP6 — Offline behaviour and data synchronisation
- **Files:** `apps/web/src/offline/{store,syncEngine,provisional,legacyImport}.ts`, `apps/web/src/api/client.ts`, `apps/web/src/components/SyncStatus.tsx`, `apps/api/src/routes/{sync,imports}.ts`.
- **Dependencies:** CP2, CP3.
- **Work:** section 9.
- **Acceptance:** full level playable with the API stopped; status shows Offline; on restart of the API, events sync and the status changes to "Progress saved" only after acknowledgement; duplicate batches do not double-award XP; legacy import works for valid, partial and invalid payloads and keeps the backup.
- **Tests:** sync engine unit tests (backoff, single flight, ack handling); API idempotency tests; E2E: stop API, play, restart API, verify server state; import tests with fixture payloads.

### CP7 — End-to-end QA and demo deployment
- **Files:** `e2e/*.spec.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`, `README.md`, `docs/*`.
- **Dependencies:** CP2 to CP6.
- **Work:** full journey E2E on Compose; CI (lint, typecheck, unit, API with PostgreSQL service, E2E); demo script; manual device run-through.
- **Acceptance:** CI green; `docker compose up` demo works from a clean clone; manual check on the physical demo device recorded; README states what is implemented, deferred and blocked.
- **Tests:** the E2E suite itself.

## 12. Prioritised backlog

Effort in focused hours for one developer [A].

| ID | Pri | Task | Req | Status now | CP | Depends | Effort |
|---|---|---|---|---|---|---|---|
| B-01 | P0 | Owner checkpoint commit of current tree | GIT-1 | Blocked (shell) | pre-CP1 | — | 0.2 |
| B-02 | P0 | Workspaces and shared package | ARCH-1 | Missing | CP1 | B-01 | 2 |
| B-03 | P0 | Shared Zod schemas | ARCH-2 | Missing | CP1 | B-02 | 2 |
| B-04 | P0 | API skeleton, env, errors, health | ARCH-2 | Missing | CP2 | B-02 | 2 |
| B-05 | P0 | Migrations and seed | ARCH-3 | Missing | CP2 | B-04 | 4 |
| B-06 | P0 | Docker Compose: db, migrate, api, web | ARCH-4 | Draft, unbuilt | CP2 | B-05 | 3 |
| B-07 | P0 | Level state machine extraction | TM-4 | In component | CP3 | B-02 | 3 |
| B-08 | P0 | Objective evaluator and star rules | RW-1, RW-2 | Mocked | CP3 | B-07, owner approval of 8.3 | 2 |
| B-09 | P0 | Server replay scoring, unlocks, reveals, XP ledger | OB-6 | Client only | CP3 | B-05, B-08 | 4 |
| B-10 | P0 | Agent contracts and orchestrator | OB-AI | Partial | CP4 | B-07 | 5 |
| B-11 | P0 | Offline store, queue, sync engine, statuses | D1 | Missing | CP6 | B-06, B-09 | 6 |
| B-12 | P0 | Legacy import with backup | D2 | Missing | CP6 | B-11 | 3 |
| B-13 | P0 | Reset and delete player data | D3, D-12 | Client only | CP2 | B-05 | 1 |
| B-14 | P0 | Full-stack E2E and CI | TM-12 | jsdom only | CP7 | B-06, B-11 | 4 |
| B-15 | P1 | Focus Agent depth (next-round count, Play switch, session state) | TM-7, A-06 | Partial | CP4 | B-10 | 3 |
| B-16 | P1 | Coach Agent contextual selection, catalog, lint | OB-AI-3 | Partial | CP4 | B-10 | 3 |
| B-17 | P1 | Nebius gateway, safety filter, fallback | LLM-1, LLM-2 | Placeholder only | CP4 | B-16, LLM-3 terms check | 3 |
| B-18 | P1 | Tokens, palettes, stepper, status UI, mobile fixes | UX-01,03,07,09,10,12 | Partial | CP5 | B-07 | 6 |
| B-19 | P1 | Illustrated map and on-node cloud reveal | UX-04, UX-05 | Basic | CP5 | B-18 | 8–12 |
| B-20 | P1 | Brand system and mini-game visual feedback | UX-02, UX-08 | Basic | CP5 | B-18 | 5 |
| B-21 | P1 | Accessibility audit and fixes | UX-13 | Unverified | CP5/CP7 | B-18 | 2 |
| B-22 | P0 (owner) | Privacy notice, retention, consent | D-12 | Blocked | — | Owner, legal | owner-led |
| B-23 | P1 (owner) | Per-card source citations | D-08 | Generic source | — | Owner | owner-led |
| B-24 | P2 | Parent and educator dashboard | D4 | Deferred | — | B-09 | — |
| B-25 | P2 | Letter Island, Listen and Identify | D-09 | Blocked | — | Verified content, audio | — |
| B-26 | P2 | Other worlds' levels | D-08 | Blocked | — | Reviewed content | — |
| B-27 | P2 | Sequence, Scenario, Interactive mini-games | TM-5 | Missing | — | — | — |
| B-28 | P2 | Tile-swap match-3 | D-04 | Deferred | — | — | — |
| B-29 | P2 | Badges, achievements, milestones | TM-8 | Deferred | — | — | — |

Totals [A]: P0 engineering about 41 hours; P1 about 33 to 37 hours; owner-led items excluded.

## 13. Test strategy

| Layer | Tool | What it proves |
|---|---|---|
| Rules and agents | Vitest | Deterministic outputs, objective rules, reward invariants, banned terms, Arabic guard |
| Property tests | Vitest + fast-check [R] | Any event order or duplication never reduces stars or XP; replay equals live result |
| Schemas | Vitest | Zod round-trips; invalid payloads rejected |
| API | Vitest + `fastify.inject` + real PostgreSQL (Compose test profile) | Contracts, idempotency, constraints, error shape |
| Migrations | Vitest against an empty database | Up, down, re-up |
| Web components | Vitest + jsdom + MSW | Existing journey tests, offline and sync states |
| End to end | Playwright on `docker compose up` | Full journey at 3 viewports, reduced motion, API stopped and restarted |
| Accessibility | axe in Playwright, manual keyboard run | No serious issues |
| Manual | Physical demo device | Layout, touch, sound, animation |

CI never uses a real Nebius key. LLM tests use a local mock server.

## 14. Document updates in this revision

- `docs/codebase-audit.md` (this file): new.
- `docs/product-decision-register.md`: v6 entry with ARCH-1..6, D1..D4, GIT-1, RW-1, RW-2, LLM-1..3.
- `docs/open-questions.md`: v6 questions Q-AUD-1..5.
- `docs/mvp-scope.md`: note that the v5 MVP is the prototype baseline and the full-stack plan is in this file.
- `docs/product-boundaries.md`: v6 additions for the backend, offline data and Nebius limits.
- `.env.example`, `.env`: Nebius placeholders (key left blank).

## 15. Open questions (v6)

| ID | Question | Recommendation |
|---|---|---|
| Q-AUD-1 | May the offline queue use IndexedDB (not only LocalStorage)? | Yes: durable and transactional |
| Q-AUD-2 | Keep the legacy backup forever, or remove after one more successful session? | Remove after one successful synced session |
| Q-AUD-3 | Approve the per-level objective rules in 8.3, including max 2 stars on FV-1 and FV-3? | Approve, revisit after a teacher review |
| Q-AUD-4 | Approve Nebius only for Coach rephrasing (6.4)? Which model? | Approve; choose a small instruct model from Token Factory |
| Q-AUD-5 | Create Kiro specs (`.kiro/specs/`) per checkpoint before implementation (roadmap phase 4)? | Yes, one spec per checkpoint |

## 16. Checkpoint commit (to run yourself)

The shell in this session cannot access the project folder, so the checkpoint commit has not been made. To make it locally (no push):

```powershell
cd C:\Users\MuhammadAriffMukhris\learning\conf
git status --short --untracked-files=all
git check-ignore -v .env          # must print a .gitignore rule
git add -A
git diff --cached --name-only     # .env must NOT appear in this list
git commit -m "chore: checkpoint before full-stack migration" -m "Test setup for Node 25+, favicon, reset link, Docker draft, env placeholders (no secrets), repo hygiene, codebase audit and plan."
```

Nothing is pushed. A public push needs your explicit approval.
