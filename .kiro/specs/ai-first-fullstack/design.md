# Design Document: AI-First Full-Stack Fokus Quest

## Overview

This design turns the current client-only prototype into an AI-first, full-stack game while keeping every religious-content, privacy and child-safety rule already approved.

"AI first" in Fokus Quest means the AI **decides, personalises and speaks**. It never **authors lesson content**. Three AI features carry the experience:

1. **Pipit, the live AI companion.** The guide bird introduces levels, cheers effort, explains adaptations in child-friendly words, and reads lines aloud with the browser's English voice.
2. **The AI Quest Director.** It plans each round and each Review from the child's own results, choosing which approved cards to revisit, which mini-game to use and how many items to include. It may only return card identifiers from the approved content pack.
3. **The AI Learning Report.** After a session it writes a short, warm introduction to a factual summary for a parent or teacher. Every number in the report comes from the database, never from the AI.

Underneath sits the planned full stack: a TypeScript REST API, PostgreSQL, an offline event queue with eventual synchronisation, and Docker Compose. A small set of visual "wow" moments finishes the experience: the cloud reveal plays on the map itself, Pipit flies to the next quest, and level-up has a character celebration.

### Key decisions

| ID | Decision | Reason |
|---|---|---|
| KD-1 | Every AI feature has a deterministic twin that produces a valid result on its own. The AI result replaces the twin's result only after it passes validation. | The game must work offline, without an API key, and when the model fails (ARCH-6, D1). |
| KD-2 | The AI never returns free lesson text. The Companion returns wording for an approved line. The Quest Director returns identifiers and enum values. The Report returns a short introduction around fixed facts. | No LLM-authored religious content (D-24). |
| KD-3 | The API runs every AI call. The browser never sees the Nebius key and never calls Nebius directly. | Secret handling (LLM-1). |
| KD-4 | No player identifier, name, free text, timestamp or answer text is sent to the model. Inputs are counts, ratios, enum values and approved content identifiers. | No identifiable child data to external AI (D-24, D3). |
| KD-5 | Every AI decision is stored with its input hash, output, source (`llm` or `fallback`), model, latency and filter reason. | Traceability, review and debugging. |
| KD-6 | The server recomputes stars, XP, unlocks and reveals from raw events. It never trusts client-computed rewards. | Server is the source of truth (ARCH-3). |
| KD-7 | The existing `server/` code (safety filter, Nebius client) moves into a typed `apps/api` workspace built on Fastify, Zod and `pg`. | One validated, testable backend (ARCH-2). |
| KD-8 | The parent and teacher report is now in scope (supersedes D4 "dashboard deferred") as a single read-only report page, with no login. | Owner chose all three AI features. |
| KD-9 | IndexedDB holds the offline event queue (Q-AUD-1). LocalStorage holds only the anonymous player ID and small flags. | Durable queue for D1. |
| KD-10 | No microphone, camera or speech recognition. Pipit speaks with browser text-to-speech in English only. | No behavioural monitoring (D-24). |

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (apps/web)"]
    UI[React screens and scenes]
    Pipit[Pipit companion UI + TTS]
    Orch[Level orchestrator]
    Twins[Deterministic agents<br/>Content, Focus, Coach,<br/>Quest Director, Report]
    Queue[(IndexedDB event queue)]
    Cache[(LocalStorage: player ID, flags)]
    Sync[Sync engine]
    UI --> Orch --> Twins
    Orch --> Pipit
    Orch --> Queue
    Queue --> Sync
  end

  subgraph API["API (apps/api, Fastify)"]
    Routes[REST routes + Zod validation]
    Replay[Event replay: scoring, unlocks, reveals]
    AIGW[AI gateway]
    Safety[Safety and output validators]
    Repo[Repositories]
    Routes --> Replay --> Repo
    Routes --> AIGW --> Safety
    AIGW --> Repo
  end

  subgraph Data["PostgreSQL"]
    Catalog[(Catalog: worlds, levels, items, sources)]
    Player[(Players, sessions, attempts, events)]
    AIlog[(AI decisions, session reports)]
  end

  Nebius[(Nebius Token Factory)]

  Sync -- POST /sync --> Routes
  Orch -- POST /ai/* --> Routes
  AIGW -- server-side key --> Nebius
  Repo --> Catalog
  Repo --> Player
  Repo --> AIlog
```

### Request flow for an AI decision

```mermaid
sequenceDiagram
  participant W as Web (orchestrator)
  participant T as Deterministic twin
  participant A as API AI gateway
  participant N as Nebius
  participant V as Validator
  W->>T: plan(input)
  T-->>W: fallback result (shown immediately)
  W->>A: POST /ai/quest-plan {anonymised input}
  A->>N: chat completion (timeout)
  N-->>A: raw output
  A->>V: validate(raw, allowed set)
  alt passes
    V-->>A: valid result
    A-->>W: {result, source: llm}
    W->>W: swap in AI result at the next round boundary
  else fails, times out, offline or LLM disabled
    A-->>W: {result: fallback, source: fallback, reason}
  end
  A->>A: store ai_decision row
```

The web never waits on the AI to continue play. It always has the twin's result first.

## Components and Interfaces

### Workspace layout

```
apps/web/              React game (existing), plus companion, director client, offline store, report page
apps/api/              Fastify API (replaces server/*.mjs; same safety rules, now typed)
packages/shared/       Zod schemas, types, deterministic agents and rules (used by web and api)
db/migrations/         SQL migrations (node-pg-migrate)
db/seed/               Seed from the existing content pack only
docker/                Dockerfiles and nginx config
```

### 1. AI Companion (Pipit)

**Responsibility.** Turn game events into short, friendly lines, optionally re-worded by the AI, and speak them.

**Shared contract** (`packages/shared/src/agents/companion.ts`):

```ts
export type CompanionEvent =
  | 'level_intro' | 'correct' | 'try_again' | 'streak' | 'adapted'
  | 'break_offer' | 'resume' | 'review_start' | 'level_complete' | 'world_reveal';

export interface CompanionInput {
  event: CompanionEvent;
  /** Only coarse, anonymous facts. */
  facts: { streak?: number; adaptation?: AdaptationKind; stage?: Stage };
  locale: 'en';
}

export interface CompanionLine {
  /** Key into the approved companion catalog, e.g. "correct.3". */
  key: string;
  /** Approved base text for that key. */
  base: string;
  /** Text to show: base, or validated AI wording of base. */
  text: string;
  source: 'catalog' | 'llm';
  mood: 'cheer' | 'calm' | 'proud' | 'gentle';
}

/** Deterministic: picks an approved line. Never calls the network. */
export function chooseLine(input: CompanionInput, catalog: CompanionCatalog, seed: number): CompanionLine;
```

**Behaviour.**
- `chooseLine` picks from a versioned, reviewed catalog (`packages/shared/content/companion.en.json`). It varies lines by a seeded counter, so tests stay repeatable.
- The web shows the catalog line at once, then calls `POST /api/v1/ai/companion` with `{ key, base, event }`. A validated AI wording replaces the text only if it arrives within the round.
- `adapted` lines explain an adaptation in child terms, using the adaptation kind only (for example "Let's try with fewer choices together"). This fulfils TP-19 without exposing signals.
- **Speech.** `speak(line)` uses `speechSynthesis` with an English voice. It runs only after a user tap, only when sound is on, and never for Arabic. Pipit's mouth animates while speaking.
- **Moods** drive Pipit's SVG pose: wings up (cheer), soft blink (calm), sparkle (proud), lean in (gentle).

### 2. AI Quest Director

**Responsibility.** Plan the next round or the Review from the child's own results.

```ts
export interface DirectorInput {
  levelId: string;
  stage: 'play' | 'review';
  /** Per approved item: anonymous performance in this level and earlier sessions. */
  items: { itemId: string; firstTryRate: number; attempts: number; lastCorrect: boolean }[];
  /** Constraints from the Focus Agent (simplify, max options, etc.). */
  constraints: FocusConstraints;
  /** Activity types implemented and allowed for this level. */
  allowedActivities: ActivityType[];
}

export interface QuestPlan {
  activityType: ActivityType;
  itemIds: string[];            // ordered, subset of DirectorInput.items
  optionCount: 2 | 3;           // for Quick Tap; ignored otherwise
  reasonKey: DirectorReason;    // enum, shown to adults, e.g. 'revisit_missed'
  source: 'deterministic' | 'llm';
}

export type DirectorReason = 'revisit_missed' | 'mix_strong_and_new' | 'gentle_review' | 'all_items' | 'switch_for_variety';

/** Deterministic reference planner. Always returns a valid plan. */
export function planDeterministic(input: DirectorInput): QuestPlan;

/** Rejects anything outside the allowed sets. Returns null when invalid. */
export function validatePlan(candidate: unknown, input: DirectorInput): QuestPlan | null;
```

**Deterministic planner (low level).**

```
planDeterministic(input):
  pool = input.items
  if stage == 'review':
     chosen = items where lastCorrect == false or firstTryRate < 1, ordered by firstTryRate asc
     if chosen is empty: chosen = all items      // never an empty round
     reason = 'revisit_missed'
  else:
     weak  = items with firstTryRate < 0.6, ordered asc
     other = remaining items, ordered by stable hash of itemId
     chosen = weak ++ other
     reason = weak nonempty ? 'mix_strong_and_new' : 'all_items'
  count = clamp(len(chosen), MIN_ITEMS(level), MAX_ITEMS(level))
  if constraints.maxItemsNextRound: count = max(MIN_ITEMS(level), min(count, maxItemsNextRound))
  activity = constraints.nextActivityType in allowedActivities ? constraints.nextActivityType : level.playType
  optionCount = constraints.maxOptions <= 2 ? 2 : 3
  return { activity, chosen[0:count], optionCount, reason, 'deterministic' }
```

`MIN_ITEMS` keeps a round at or above the 60 to 90 second target (D-23, no automatic shortening below target).

**AI path.** The API sends the model only item identifiers with their rates, the allowed activities and the constraints, and asks for JSON. `validatePlan` accepts the reply only if:
- `itemIds` is non-empty, has no duplicates, and is a subset of the input items;
- its length is between `MIN_ITEMS` and `MAX_ITEMS` (and within `maxItemsNextRound` when set);
- `activityType` is in `allowedActivities`;
- `optionCount` is 2 or 3, and is 2 when the Focus Agent asked for fewer choices;
- `reasonKey` is in the enum;
- no other fields are present.

Otherwise the deterministic plan stands. Plans are applied only at round boundaries, never mid-activity.

### 3. AI Learning Report

**Responsibility.** A factual session summary for an adult, with a short AI introduction.

```ts
export interface ReportFacts {
  levelsCompleted: number;
  firstTryCorrect: number;
  answers: number;
  breaksTaken: number;
  minutes: number;
  practised: string[];          // approved concept titles only
  revisitNext: string[];        // approved concept titles only
  adaptations: AdaptationKind[];
}

export interface SessionReport {
  facts: ReportFacts;           // always rendered by the app, never by the AI
  intro: string;                // AI wording or deterministic template
  source: 'llm' | 'template';
}

export function buildFacts(events: SessionEvents, pack: ContentPack): ReportFacts;
export function templateIntro(facts: ReportFacts): string;
export function validateIntro(raw: unknown, facts: ReportFacts): string | null;
```

`validateIntro` accepts at most two sentences and 220 characters. Every number in the intro must appear in `facts`, and every capitalised term must be an approved concept title or a word on a small allow-list. It rejects banned terms (clinical, religious authority, negative), Arabic script, questions, links and markup. The report page shows the facts in a fixed layout; the intro sits on top. It states that the summary describes play and is not an assessment of the child.

### 4. Focus, Content and Coach agents (existing, upgraded)

- **Focus Agent** keeps its deterministic rules and gains `FocusState` that persists across levels in a session, and `maxItemsNextRound` and `nextActivityType` constraints for the Director.
- **Content Agent** becomes the source of allowed item sets and enforces `ContentPolicy` (`demo` allows `pending_review` items with a visible label, `reviewed_only` does not).
- **Coach Agent** is absorbed into the Companion catalog, keeping the existing approved messages as catalog entries.

### 5. API (apps/api)

Base path `/api/v1`. JSON only. Every body is validated with the shared Zod schema, and unknown fields are rejected.

| Method and path | Purpose | Body | Response |
|---|---|---|---|
| `GET /health` | Liveness | — | `{status:'ok'}` |
| `GET /ready` | Database and migrations ready | — | `{status:'ready'}` or 503 |
| `GET /ai/status` | AI availability, never the key | — | `{enabled, model, provider}` |
| `POST /players` | Create anonymous player | `{}` | `201 {playerId}` |
| `DELETE /players/:id` | Reset and erase | — | `204` |
| `GET /catalog` | Catalog by version | `?since=` | catalog or `304` |
| `GET /players/:id/progress` | Confirmed snapshot | — | `ProgressSnapshot` |
| `POST /sync` | Upload queued events | `{playerId, events[]}` ≤ 200 | `{acknowledged[], rejected[], progress}` |
| `POST /imports/legacy` | One-time LocalStorage import (D2) | `{playerId, payload, payloadHash}` | `{status, applied, skipped[], progress}` |
| `POST /ai/companion` | Re-word an approved line | `{key, base, event}` | `{text, source, reason?}` |
| `POST /ai/quest-plan` | AI round plan | `DirectorInput` | `{plan, source, reason?}` |
| `POST /sessions/:id/report` | Build or fetch the session report | `{}` | `SessionReport` |
| `GET /reports/:reportToken` | Read-only report page data | — | `SessionReport` |

Report links use a random, unguessable `reportToken`, not the player ID. Errors use one shape: `{error:{code,message,details?}}`. AI endpoints are rate limited per address, and every AI endpoint returns `200` with `source:'fallback'` when the AI is unavailable, so the client never needs special error handling.

**AI gateway (low level).**

```ts
interface AiGateway {
  status(): AiStatus;
  complete(task: AiTask, messages: ChatMessage[], opts: { timeoutMs: number; maxTokens: number; json?: boolean }):
    Promise<{ raw: string; model: string; latencyMs: number } | { error: 'disabled' | 'no_key' | 'timeout' | 'http' | 'network' }>;
}

async function runAiTask<I, O>(task: AiTask, input: I, deps: {
  gateway: AiGateway;
  buildMessages: (input: I) => ChatMessage[];
  validate: (raw: string, input: I) => O | null;
  fallback: (input: I) => O;
  record: (row: AiDecisionRow) => Promise<void>;
}): Promise<{ result: O; source: 'llm' | 'fallback'; reason?: string }>
```

`runAiTask` always resolves. It records one `ai_decisions` row per call, holding the input hash, not the input.

### 6. Offline queue and synchronisation (D1, D2)

- Every gameplay event is written to IndexedDB first, then synced. Online and offline play use the same path.
- `syncEngine` runs on start, on reconnect and after enqueues (debounced), one batch at a time, with backoff from 2 seconds to 5 minutes. It removes only acknowledged events.
- The UI shows "Progress saved" only when the queue is empty and the last sync succeeded. Otherwise it shows "Saved on this device, will sync later" or "Some progress could not be saved".
- The legacy import copies `fokusquest.progress.v1` to a backup key first, validates it with Zod, sends it with a SHA-256 hash, and removes the backup only after the server snapshot matches.
- AI calls are skipped offline. The deterministic twins carry the game.

### 7. Visual wow moments

- **On-map cloud reveal.** When a world is revealed, the mist over its spot on the photo map parts with an SVG cloud animation, then its label pops in. Skippable, and an instant state change under reduced motion.
- **Pipit flies to the quest.** On the map, Pipit flies along the drawn path to the next quest label, then lands with a speech bubble.
- **Level-up celebration.** The Level Complete scene gets a sequenced reveal: stars land one by one, XP counts up, confetti fires, Pipit cheers. Reduced motion shows the final state instantly.

## Data Models

PostgreSQL 16. Catalog tables are seeded from the existing content pack only. Player tables hold no personal data and cascade on player delete.

```sql
-- Catalog (seeded)
journeys(id text pk, name text, subtitle text, sort_order int)
worlds(id text pk, journey_id text fk, name text, topics text, availability text check in ('playable','preview','hidden'),
       revealed_by_level_id text null, icon text, palette jsonb, map_x numeric, map_y numeric)
levels(id text pk, world_id text fk, sort_order int, title text, objective_text text,
       activity_type text check in ('quick_tap','match_pair','sort'), min_items int, max_items int,
       no_review_star boolean, objective_rule jsonb)
content_sources(id text pk, label text, citation text null, verification text check in ('unverified','verified'))
content_items(id text pk, title text, prompt text, meaning text, hint text, group_key text null,
              source_id text fk, review_status text check in ('pending_review','reviewed','rejected'),
              check (title||prompt||meaning||hint !~ '[\u0600-\u06FF]'))
level_items(level_id text fk, item_id text fk, role text check in ('discover','play'), position int)
companion_lines(key text, locale text, text text, mood text, review_status text, primary key (key, locale))

-- Player data (authoritative, anonymous)
players(id uuid pk, created_at timestamptz, settings jsonb)
play_sessions(id uuid pk, player_id uuid fk on delete cascade, started_at timestamptz, ended_at timestamptz null)
game_events(id uuid pk, player_id uuid fk, session_id uuid fk, seq bigint, type text, payload jsonb,
            client_at timestamptz, received_at timestamptz, unique (player_id, seq))
level_attempts(id uuid pk, session_id uuid fk, player_id uuid fk, level_id text fk, completed_at timestamptz null,
               first_try_correct int, total_items int, needed_review boolean, objective_met boolean,
               stars_awarded int check (stars_awarded between 0 and 3), xp_awarded int check (xp_awarded >= 0))
item_stats(player_id uuid fk, item_id text fk, attempts int, first_try_correct int, last_correct boolean,
           primary key (player_id, item_id))                       -- feeds the Quest Director
player_level_progress(player_id uuid, level_id text, best_stars int, completions int, primary key (player_id, level_id))
xp_ledger(id bigserial pk, player_id uuid fk, attempt_id uuid null, amount int check (amount > 0), reason text)
player_world_reveals(player_id uuid, world_id text, revealed_at timestamptz, seen_at timestamptz null,
                     primary key (player_id, world_id))
legacy_imports(id uuid pk, player_id uuid fk, payload_hash text unique, status text, result jsonb)

-- AI traceability
ai_decisions(id bigserial pk, player_id uuid fk on delete cascade, session_id uuid null, task text
               check in ('companion','quest_plan','report'), input_hash text, output jsonb,
             source text check in ('llm','fallback'), model text null, latency_ms int null, reason text null,
             created_at timestamptz)
session_reports(session_id uuid pk fk on delete cascade, report_token text unique, facts jsonb, intro text,
                source text check in ('llm','template'), created_at timestamptz)
```

XP total is `SUM(xp_ledger.amount)`. Best stars use `GREATEST`. Both make reward loss impossible.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system, essentially a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Deterministic plans are always valid

*For any* valid `DirectorInput`, `planDeterministic(input)` returns a plan that `validatePlan` accepts: non-empty, no duplicate items, items drawn only from the input set, item count within the level limits and the Focus next-round limit (never below the level minimum), an allowed activity type, an option count of 2 when fewer choices are requested and 3 otherwise, and a reason code from the enumeration.

**Validates: Requirements 3.2, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9**

### Property 2: Review plans target missed items first

*For any* Review `DirectorInput` in which at least one item was missed or not correct on the first try, the deterministic plan contains only such items, ordered by ascending first-try rate.

**Validates: Requirements 3.3**

### Property 3: The plan validator rejects every out-of-scope plan

*For any* `DirectorInput` and any candidate plan that is empty, has a duplicate item, contains an item outside the input set, has an item count outside the limits, uses a disallowed activity type, violates the option-count rule, uses an unknown reason code or has an extra field, `validatePlan` returns null, and the API response is the deterministic plan with source `fallback`.

**Validates: Requirements 4.2, 4.3**

### Property 4: Companion lines come only from the catalog

*For any* companion event and seed, `chooseLine` returns a line whose key and base text exist in the Companion_Catalog for that event, and the same event and seed always return the same line.

**Validates: Requirements 1.1, 1.2, 1.7**

### Property 5: Unvalidated AI text never reaches the screen

*For any* model output for the companion or report introduction, the displayed text equals either the approved base or template text, or a string that passed the corresponding validator. Any output containing Arabic script, a banned term, a question, a link, markup, an unknown number or an unapproved concept name is rejected.

**Validates: Requirements 1.4, 6.3, 6.4**

### Property 6: Report statistics equal the recorded events

*For any* set of session events, `buildFacts` returns counts equal to those derived directly from the events (levels completed, first-try correct, answers, breaks, minutes), and every named concept is an approved Content_Pack title.

**Validates: Requirements 5.1, 5.2**

### Property 7: Model requests carry no identifying data

*For any* AI task input, the messages sent to the AI_Gateway contain no Player identifier, session identifier, timestamp or free text, and contain no content item whose review status the Content_Policy forbids.

**Validates: Requirements 8.4, 8.5**

### Property 8: AI endpoints always fall back safely

*For any* gateway outcome (disabled, no key, timeout, HTTP error, network error or invalid output), the AI endpoint responds 200 with the Deterministic_Twin result, `source: "fallback"` and a reason, and records one decision row containing an input hash and no raw input.

**Validates: Requirements 8.2, 8.6, 8.7**

### Property 9: Rewards never decrease and ignore speed

*For any* sequence of attempts for a Player, in any order and with any response times, best stars per level and total XP never decrease, stars are always between 0 and 3, and changing only response times leaves stars and XP unchanged.

**Validates: Requirements 10.4, 10.5, 11.2, 11.3**

### Property 10: Stars follow the objective rule

*For any* level and attempt evidence, the awarded stars equal 1 for completion, plus 1 if and only if the level's objective rule is met, plus 1 if and only if the no-Review star is enabled for the level and no Review was needed.

**Validates: Requirements 10.1, 10.2, 10.3**

### Property 11: Server recomputation ignores client rewards

*For any* synced event batch, the server-computed progress is the same whether or not the batch includes client-supplied star or XP values.

**Validates: Requirements 11.1**

### Property 12: Sync is idempotent and acknowledgement-driven

*For any* event batch sent any number of times and in any interleaving, the server stores each event identifier exactly once, the resulting progress equals the progress from sending the batch once, and the client removes an event from the Event_Queue only after receiving its acknowledgement.

**Validates: Requirements 12.5, 12.9**

### Property 13: Backoff stays within bounds

*For any* sequence of consecutive sync failures, each retry delay is at least 2 seconds, at most 5 minutes, and does not decrease until a sync succeeds.

**Validates: Requirements 12.6**

### Property 14: Sync status is truthful

*For any* Event_Queue state, the status "Progress saved to server" is shown if and only if the queue and rejected store are empty and the last sync succeeded.

**Validates: Requirements 13.3, 13.5**

### Property 15: Legacy import round trip

*For any* stored legacy progress value, the validated payload contains only known levels, stars 0 to 3 and non-negative XP. Applying the same payload hash twice changes server progress no more than applying it once, and the backup is removed only when the server snapshot matches the valid fields.

**Validates: Requirements 14.2, 14.3, 14.4**

### Property 16: Plans change only at round boundaries

*For any* sequence of Quest_Plan arrivals during an activity, the activity's items, activity type and option count stay unchanged until the next Round_Boundary.

**Validates: Requirements 4.4, 4.5**
## Error Handling

| Situation | Behaviour |
|---|---|
| Nebius key missing or `LLM_ENABLED=false` | AI endpoints return the fallback result with `reason` set. The game is unaffected. |
| Model timeout or HTTP error | Same as above, after `LLM_TIMEOUT_MS`. The decision is recorded with the reason. |
| Model output fails validation | Fallback result, recorded with the filter reason. Nothing unvalidated reaches the screen. |
| API unreachable or offline | Client keeps the deterministic results, queues events, and shows the offline state. |
| Sync rejects an event | The event moves to a `rejected` store with its error code. It is never silently dropped or re-sent unchanged. |
| Invalid request body | `400 VALIDATION_ERROR` with field details. |
| Unknown player or report token | `404 NOT_FOUND`. |
| Database unavailable | `503 DB_UNAVAILABLE`. AI endpoints still answer with fallbacks where they need no database write; the write is skipped and logged. |
| Legacy import invalid | `status: 'rejected'` or `'partial'` with skipped fields. Original LocalStorage data and backup are untouched. |
| Text-to-speech unavailable | Pipit's line is shown as text only. |

## Testing Strategy

- **Unit tests (Vitest)** for every deterministic twin, validator and rule in `packages/shared`.
- **Property-based tests (fast-check)** for planners, validators, scoring and sync. Details follow in Correctness Properties once the requirements exist.
- **API integration tests** with `fastify.inject` against a real PostgreSQL test database in Docker Compose. The AI gateway is replaced by a scripted fake that returns valid, invalid, slow and failing outputs. No real key is used in CI.
- **Web component tests (Vitest, jsdom, MSW)** for Pipit, the Director swap at round boundaries, sync states and the report page.
- **End-to-end tests (Playwright)** on `docker compose up`: full journey at 390, 820 and 1280 px; API stopped and restarted (offline then sync); AI disabled and AI enabled with the fake gateway; reduced motion.
- **Live AI smoke check** (`npm run llm:check`), run by the owner with the real key. It is not part of CI.

The assistant's environment cannot currently run builds or tests, so each task group ends with a checkpoint where the owner runs the commands and reports results.
