  # Implementation Plan: AI-First Full-Stack Fokus Quest

## Overview

Tasks follow the owner's checkpoints CP2 to CP9 (CP1, repository safety, is complete: `master` and `origin/master` both at `e0ff479`, `.env` ignored, no key in tracked files). Deterministic logic lands first in `packages/shared`, so the AI, API and offline layers build on tested rules. Every AI feature keeps a deterministic twin.

The assistant's shell cannot currently run `npm`, `node`, `git` or `docker`. Each checkpoint therefore ends with an owner-run verification step. No test is reported as passed until the owner has run it.

## Tasks

- [x] 1. Full-stack foundation (CP2)
  - [x] 1.1 Create the `apps/api` Fastify workspace
    - Add `apps/api/package.json` (fastify, zod, pg, pino; dev: typescript, vitest, tsx), `tsconfig.json` extending `tsconfig.base.json`
    - `src/env.ts`: Zod-validated environment (`DATABASE_URL`, `API_PORT`, `LLM_*`, `NEBIUS_*`, `CONTENT_POLICY`), fail fast on invalid values, never log secrets
    - `src/errors.ts`: one error shape `{error:{code,message,details?}}` and a Fastify error handler
    - `src/server.ts`: build the app with Zod validation, pino with redaction of `playerId`, `sessionId`, authorization headers
    - `src/routes/health.ts`: `GET /api/v1/health`, `GET /api/v1/ready` (503 when the database is unreachable)
    - Move the safety rules and Nebius client from `server/*.mjs` into typed modules under `apps/api/src/ai/`, keeping behaviour; keep `npm run api` and `npm run llm:check` working
    - _Requirements: 15.1, 15.2, 15.3, 15.5, 8.1, 8.8_
  - [x] 1.2 Add Docker Compose services for db, migrate, api and web
    - `docker/api.Dockerfile` (node:22-alpine, multi-stage, non-root), `docker/web.Dockerfile` (existing nginx-unprivileged), `docker/nginx.conf` with `/api` reverse proxy to `api:3000`
    - `docker-compose.yml`: `db` (postgres:16-alpine, volume, `pg_isready` healthcheck), `migrate` (one-off), `api` (healthcheck `/api/v1/ready`), `web`
    - Update `.env.example` with database variables; `.env` stays ignored
    - _Requirements: 19.1, 19.2, 19.3_
  - [ ]* 1.3 Write API foundation tests
    - `fastify.inject` tests for health, ready (503 without a database), error shape, unknown-field rejection, and that `/ai/status` never contains the key
    - _Requirements: 15.2, 15.3, 15.5, 8.8_

- [x] 2. Checkpoint: owner runs `npm install`, `npm run typecheck`, `npm test` and `docker compose up -d --build`, then reports results

- [x] 3. Database and persistence (CP3)
  - [x] 3.1 Write SQL migrations
    - `db/migrations/0001_catalog.sql`, `0002_players.sql`, `0003_ai.sql` with the schema in the design, including checks (stars 0 to 3, XP > 0, no Arabic script in content items, review status enum) and `ON DELETE CASCADE` on player data
    - Migration runner script `db/migrate.ts` (node-pg-migrate) used by the `migrate` container
    - _Requirements: 11.2, 11.3, 11.4_
  - [x] 3.2 Write the idempotent seed from the existing content pack only
    - `db/seed/seed.ts` reads `packages/shared/src/data/*`, the companion catalog and objective rules; no new religious text
    - _Requirements: 9.1, 17.5_
  - [x] 3.3 Implement players, catalog and progress routes
    - `POST /players`, `DELETE /players/:id`, `GET /catalog` (with `?since=` and 304), `GET /players/:id/progress`
    - Repositories in `apps/api/src/repo/`
    - _Requirements: 15.1, 11.4_
  - [x] 3.4 Implement server-side event replay and rewards
    - `apps/api/src/replay.ts`: re-grade answers, evaluate objectives, compute stars and XP with the shared rules, update `player_level_progress`, `xp_ledger`, `item_stats`, `player_world_reveals`; ignore client reward fields
    - _Requirements: 11.1, 10.3, 10.4, 10.5_
  - [ ]* 3.5 Write property test for server recomputation
    - **Property 11: Server recomputation ignores client rewards**
    - **Validates: Requirements 11.1**
  - [ ]* 3.6 Write database tests for constraints and cascade delete
    - _Requirements: 11.2, 11.3, 11.4_

- [x] 4. Deterministic agent foundation (CP4)
  - [x] 4.1 Implement the objective evaluator and star rules
    - `packages/shared/src/rules/objectives.ts`: rule types `all_items_eventually_correct`, `min_first_try_ratio`, `max_tries_per_item`, `all_of`
    - Per-level rules and `noReviewStar` in the content pack, labelled provisional
    - Replace the hardcoded `objectiveMet: true` in `apps/web/src/components/LevelFlow.tsx` with the evaluator
    - _Requirements: 10.1, 10.2, 10.3, 10.6_
  - [ ]* 4.2 Write property tests for stars
    - **Property 10: Stars follow the objective rule**
    - **Property 9: Rewards never decrease and ignore speed**
    - **Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5**
  - [x] 4.3 Upgrade the Content Agent with Content_Policy and the allowed item set
    - `allowedItems(levelId, policy)` and `allowedActivities(levelId)`
    - _Requirements: 9.1, 3.5, 3.6_
  - [x] 4.4 Upgrade the Focus Agent with session state and Director constraints
    - `FocusState` persisted across levels in a session, `maxItemsNextRound` and `nextActivityType` constraints, adaptation cap
    - _Requirements: 9.2, 9.3_
  - [x] 4.5 Implement the Companion catalog and `chooseLine`
    - `packages/shared/content/companion.en.json` built from the existing approved Coach messages plus lines for every companion event; `packages/shared/src/agents/companion.ts`
    - Coach Agent keeps supportive-message selection and uses the shared catalog
    - _Requirements: 1.1, 1.2, 1.5, 1.7, 9.4_
  - [ ]* 4.6 Write property test for companion lines
    - **Property 4: Companion lines come only from the catalog**
    - **Validates: Requirements 1.1, 1.2, 1.7**
  - [x] 4.7 Implement the Quest Director deterministic planner and validator
    - `packages/shared/src/agents/questDirector.ts`: `planDeterministic`, `validatePlan`, reason enum, per-level `minItems` and `maxItems`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 4.2, 4.3_
  - [ ]* 4.8 Write property tests for the Quest Director
    - **Property 1: Deterministic plans are always valid**
    - **Property 2: Review plans target missed items first**
    - **Property 3: The plan validator rejects every out-of-scope plan**
    - **Validates: Requirements 3.2 to 3.9, 4.2, 4.3**
  - [x] 4.9 Implement Learning Report facts and the template introduction
    - `packages/shared/src/agents/report.ts`: `buildFacts`, `templateIntro`, `validateIntro`, banned-term list
    - _Requirements: 5.1, 5.2, 6.1, 6.3, 6.4_
  - [ ]* 4.10 Write property tests for the report
    - **Property 6: Report statistics equal the recorded events**
    - **Property 5: Unvalidated AI text never reaches the screen** (report half)
    - **Validates: Requirements 5.1, 5.2, 6.3, 6.4**
  - [x] 4.11 Extract the level orchestrator from `LevelFlow.tsx`
    - `packages/shared/src/levelMachine.ts` coordinates Content, Focus, Coach, Companion and Director through their contracts; `LevelFlow.tsx` keeps rendering only
    - Plans apply only at round boundaries
    - _Requirements: 9.5, 4.4, 4.5_
  - [ ]* 4.12 Write property test for round boundaries
    - **Property 16: Plans change only at round boundaries**
    - **Validates: Requirements 4.4, 4.5**

- [x] 5. Checkpoint: owner runs `npm test` and `npm run build` and reports results

- [x] 6. AI services (CP5)
  - [x] 6.1 Implement the AI gateway and `runAiTask`
    - `apps/api/src/ai/gateway.ts`, `runAiTask.ts`: timeout, max tokens, JSON mode, decision recording with input hash only, always resolves
    - _Requirements: 8.1, 8.2, 8.3, 8.6, 8.7_
  - [x] 6.2 Implement `POST /ai/companion`
    - Validated rephrase of an approved catalog line; existing safety filter
    - _Requirements: 1.4, 8.4_
  - [x] 6.3 Implement `POST /ai/quest-plan`
    - Prompt with identifiers, rates, constraints and limits only; `validatePlan`; deterministic fallback
    - _Requirements: 4.1, 4.2, 4.3, 8.4, 8.5_
  - [x] 6.4 Implement `POST /sessions/:id/report` and `GET /reports/:reportToken`
    - Facts from the database, AI introduction with `validateIntro`, 128-bit random token, 404 for unknown tokens
    - _Requirements: 5.1, 6.2, 6.3, 7.1, 7.2, 7.4_
  - [x] 6.5 Add AI endpoint rate limits and document provider terms
    - `docs/ai-provider.md`: Nebius retention, training-use and privacy terms marked UNVERIFIED until checked
    - _Requirements: 15.4, 8.9_
  - [ ]* 6.6 Write property tests for AI safety
    - **Property 7: Model requests carry no identifying data**
    - **Property 8: AI endpoints always fall back safely**
    - **Property 5: Unvalidated AI text never reaches the screen** (companion half)
    - Scripted fake gateway: valid, invalid, slow, failing outputs; no real key
    - **Validates: Requirements 1.4, 8.2, 8.4, 8.5, 8.6, 8.7**

- [~] 7. Checkpoint: owner runs `npm test`, then `npm run llm:check` with the real key, and reports results

- [x] 8. Offline synchronisation (CP6)
  - [x] 8.1 Implement the IndexedDB store and event creation
    - `apps/web/src/offline/store.ts` (queue, rejected, snapshot, meta), event IDs and per-player sequence numbers
    - _Requirements: 12.1, 12.2_
  - [x] 8.2 Implement the sync engine
    - `apps/web/src/offline/syncEngine.ts`: single flight, batches of at most 200, ack-only removal, rejected store, backoff 2 s to 5 min, reconnect trigger
    - _Requirements: 12.4, 12.5, 12.6, 12.7, 12.8_
  - [x] 8.3 Implement `POST /sync` with idempotent processing
    - _Requirements: 12.9, 11.1_
  - [x] 8.4 Implement sync status UI
    - Four states with the exact wording from the requirements
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_
  - [x] 8.5 Implement the legacy import with backup
    - Client `legacyImport.ts` and `POST /imports/legacy` with payload hash
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5_
  - [x]* 8.6 Write property tests for sync
    - **Property 12: Sync is idempotent and acknowledgement-driven**
    - **Property 13: Backoff stays within bounds**
    - **Property 14: Sync status is truthful**
    - **Property 15: Legacy import round trip**
    - **Validates: Requirements 12.5, 12.6, 12.9, 13.3, 13.5, 14.2, 14.3, 14.4**

- [~] 9. Checkpoint: owner runs `npm test` and an offline test (stop the API, play a level, restart, confirm sync) and reports results

- [x] 10. Visual experience (CP7)
  - [x] 10.1 Build the animated Pipit companion component
    - SVG with four moods, speech bubble, speak control (tap only, sound setting, text-only fallback, English only)
    - _Requirements: 1.3, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5_
  - [x] 10.2 Implement the on-map cloud reveal and Pipit flight to the next quest
    - _Requirements: 16.3, 16.4, 16.6_
  - [x] 10.3 Build the read-only Learning Report page
    - Route by report token, fixed facts layout, AI or template intro, the required assessment statement, no player ID in the URL
    - _Requirements: 5.3, 5.4, 7.3, 7.5_
  - [x] 10.4 Complete the world map, HUD, navigation and gameplay visual pass
    - Eleven distinct worlds and states, HUD, bottom navigation, three mini-games, pending-review labels, no dead controls
    - _Requirements: 16.1, 16.2, 16.5, 17.1, 17.2, 17.3, 17.4, 17.5_
  - [x] 10.5 Responsive pass at 390, 820 and 1280 pixels
    - _Requirements: 18.1, 18.2, 18.3_

- [x] 11. Integration (CP8)
  - [x] 11.1 Connect the orchestrator to the API: companion wording, quest plans, report creation
    - _Requirements: 1.4, 4.1, 6.2_
  - [x] 11.2 Connect progress to the server snapshot with offline fallback
    - _Requirements: 11.1, 12.3_
  - [x]* 11.3 Write web integration tests with MSW
    - Director swap at round boundaries, sync states, report page, AI disabled and enabled paths
    - _Requirements: 4.4, 13.1 to 13.5, 7.3_

- [ ] 12. Quality assurance and delivery (CP9)
  - [~] 12.1 Write Playwright end-to-end tests on `docker compose up`
    - Full journey at 390, 820 and 1280 px; API stopped and restarted; AI disabled and fake-gateway enabled; reduced motion
    - _Requirements: 18.1, 12.3, 16.6_
  - [~] 12.2 Security and privacy review
    - Confirm no key in the bundle or repository, no player ID in report URLs or model requests, cascade delete, rate limits
    - _Requirements: 8.1, 8.4, 7.5, 19.3_
  - [~] 12.3 Update README with the full-stack run, demo and limitation notes

- [~] 13. Final checkpoint: owner runs the full test suite, `docker compose up`, and the end-to-end tests, and reports results

## Notes

- Tasks marked with `*` are test tasks. The owner's directive requires tests, so treat them as part of the MVP even though they are marked optional for scheduling.
- Every AI endpoint returns a deterministic result when the AI is unavailable. Nothing in gameplay waits on the AI.
- Objective thresholds stay provisional until an educator reviews them.
- No task pushes to GitHub. Pushing needs explicit owner permission.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["2"] },
    { "id": 3, "tasks": ["3.1", "4.1", "4.3", "4.5", "4.9"] },
    { "id": 4, "tasks": ["3.2", "3.3", "4.2", "4.4", "4.6", "4.10"] },
    { "id": 5, "tasks": ["3.4", "3.6", "4.7"] },
    { "id": 6, "tasks": ["3.5", "4.8", "4.11"] },
    { "id": 7, "tasks": ["4.12"] },
    { "id": 8, "tasks": ["5"] },
    { "id": 9, "tasks": ["6.1"] },
    { "id": 10, "tasks": ["6.2", "6.3", "6.4", "6.5"] },
    { "id": 11, "tasks": ["6.6"] },
    { "id": 12, "tasks": ["7"] },
    { "id": 13, "tasks": ["8.1", "8.3"] },
    { "id": 14, "tasks": ["8.2", "8.5"] },
    { "id": 15, "tasks": ["8.4", "8.6"] },
    { "id": 16, "tasks": ["9"] },
    { "id": 17, "tasks": ["10.1", "10.3", "10.4"] },
    { "id": 18, "tasks": ["10.2", "10.5", "11.1", "11.2"] },
    { "id": 19, "tasks": ["11.3", "12.1", "12.2"] },
    { "id": 20, "tasks": ["12.3"] },
    { "id": 21, "tasks": ["13"] }
  ]
}
```