# Requirements Document

## Introduction

This document derives the requirements for the AI-first, full-stack Fokus Quest MVP from the approved design ("Design Document: AI-First Full-Stack Fokus Quest") and the owner's implementation directive. The owner has approved all three AI features (Pipit companion, Quest Director, Learning Report) and the Parent/Teacher Learning Report for the MVP. This supersedes decision D4 ("dashboard deferred").

The AI may decide, personalise and phrase. It must never author Islamic lesson content, Quranic text, Arabic, religious rulings or new educational facts. Every AI feature has a deterministic fallback, and the game must remain fully playable without the AI, the API, the database or a network connection.

## Glossary

- **Game**: the React web application in `apps/web`.
- **API**: the Fastify REST service in `apps/api`, base path `/api/v1`.
- **Database**: the PostgreSQL 16 instance managed by migrations in `db/migrations`.
- **Shared_Package**: `packages/shared`, holding schemas, types, deterministic agents and rules used by both the Game and the API.
- **Player**: an anonymous player identified only by a random UUID.
- **Content_Pack**: the approved catalog of journeys, worlds, levels, content items and sources.
- **Approved_Item**: a content item in the Content_Pack that the active Content_Policy permits.
- **Content_Policy**: `demo` (pending-review items allowed with a visible label) or `reviewed_only`.
- **Content_Agent**: the service that supplies the Approved_Item set and enforces the Content_Policy.
- **Focus_Agent**: the deterministic service that turns observable play signals into adaptation constraints.
- **Focus_Constraints**: the Focus_Agent output consumed by the Quest_Director (maximum options, next-round item count, next activity type, hints, break offered).
- **Coach_Agent**: the deterministic service that selects approved supportive messages.
- **Companion_Catalog**: the versioned, approved set of Pipit lines, each with a key, base text and mood.
- **Pipit**: the in-game companion character that shows and speaks Companion_Catalog lines.
- **Quest_Director**: the service that plans which Approved_Items, activity type and option count make up the next round or Review.
- **Quest_Plan**: a Quest_Director output: activity type, ordered item identifiers, option count, reason code and source.
- **Learning_Report**: the session summary for a parent or teacher: factual statistics plus a short introduction.
- **Report_Token**: a random, unguessable string used to open a Learning_Report.
- **AI_Gateway**: the API component that calls Nebius Token Factory with a server-side key.
- **Deterministic_Twin**: the non-AI implementation that produces a valid result for an AI feature on its own.
- **Event_Queue**: the IndexedDB store of gameplay events awaiting synchronisation.
- **Sync_Engine**: the Game component that sends Event_Queue batches to the API.
- **Round_Boundary**: the point between two rounds or between Play and Review, when no activity is in progress.
- **Activity_Length_Target**: the approved 60 to 90 second round target, expressed per level as minimum and maximum item counts.

## Requirements

### Requirement 1: Pipit companion lines

**User Story:** As a child, I want Pipit to greet, encourage and guide me in friendly words, so that playing feels supportive.

#### Acceptance Criteria

1. WHEN a level starts, a correct answer is given, an incorrect answer is given, an adaptation is applied, a break is offered, play resumes, Review starts, a level is completed or a world is revealed, THE Game SHALL show a Pipit line chosen from the Companion_Catalog for that event.
2. THE Shared_Package SHALL choose a Companion_Catalog line deterministically from the event and a seeded counter, without network access.
3. WHEN a Pipit line is chosen, THE Game SHALL display the catalog base text immediately, before any AI response.
4. WHERE AI wording is available, THE Game SHALL replace the displayed text with the AI wording only after the API reports that the wording passed validation.
5. WHEN an adaptation is applied, THE Game SHALL show a Pipit line that explains the adaptation kind in child-friendly words, without exposing the underlying signal values.
6. THE Game SHALL render Pipit as an animated SVG character with at least four moods (cheer, calm, proud, gentle) selected by the chosen line.
7. THE Companion_Catalog SHALL contain no Arabic script, Quranic text, religious rulings or educational facts beyond the approved lesson content.

### Requirement 2: Pipit speech

**User Story:** As a child, I want Pipit to read lines aloud when I choose, so that I do not have to read everything.

#### Acceptance Criteria

1. WHEN the player taps Pipit's speak control and sound is enabled, THE Game SHALL speak the displayed Pipit line using browser English text-to-speech.
2. THE Game SHALL NOT start speech without an explicit user interaction.
3. WHILE sound is disabled, THE Game SHALL NOT speak.
4. IF the browser does not support speech synthesis, THEN THE Game SHALL show the Pipit line as text only and disable the speak control.
5. THE Game SHALL NOT speak Arabic script or any text that is not a displayed Pipit line or an approved English prompt.

### Requirement 3: Quest Director deterministic planning

**User Story:** As a child, I want each round to focus on what I need to practise, so that learning feels made for me.

#### Acceptance Criteria

1. THE Quest_Director SHALL accept anonymous per-item performance summaries, Focus_Constraints, the allowed activity types and the level's item-count limits as input.
2. THE Quest_Director SHALL produce a deterministic Quest_Plan for every valid input without network access.
3. WHEN planning a Review, THE Quest_Director SHALL select items that were missed or not answered correctly on the first try, ordered by lowest first-try rate first.
4. IF no item qualifies for Review, THEN THE Quest_Director SHALL select all eligible items, so that a round is never empty.
5. THE Quest_Director SHALL select only Approved_Item identifiers supplied by the Content_Agent for the level.
6. THE Quest_Director SHALL select only activity types that are implemented and permitted for the level.
7. THE Quest_Director SHALL keep the number of selected items between the level's minimum and maximum item counts, and within the Focus_Constraints next-round limit when one is set, without going below the level minimum.
8. WHEN the Focus_Constraints request fewer choices, THE Quest_Director SHALL set the option count to 2; otherwise it SHALL set the option count to 3.
9. THE Quest_Director SHALL attach a reason code from the approved reason enumeration to every Quest_Plan.

### Requirement 4: Quest Director AI planning

**User Story:** As a child, I want the AI to improve how rounds are chosen without ever breaking the rules, so that the game stays safe and fair.

#### Acceptance Criteria

1. WHERE AI planning is enabled, THE API SHALL request a Quest_Plan from the AI_Gateway using only item identifiers, performance rates, allowed activity types, constraints and limits.
2. THE API SHALL validate an AI Quest_Plan against the same constraints as a deterministic Quest_Plan.
3. IF an AI Quest_Plan is empty, contains duplicate items, contains items outside the input set, has an item count outside the limits, uses an activity type that is not allowed, uses an option count that violates the constraints, uses an unknown reason code or contains unknown fields, THEN THE API SHALL reject it and return the deterministic Quest_Plan.
4. THE Game SHALL apply a Quest_Plan only at a Round_Boundary.
5. WHILE an activity is in progress, THE Game SHALL NOT change the activity's items, activity type or option count.

### Requirement 5: Learning Report facts

**User Story:** As a parent or teacher, I want an accurate summary of a play session, so that I understand what the child practised.

#### Acceptance Criteria

1. THE API SHALL compute every Learning_Report statistic from server-side records: levels completed, first-try correct answers, total answers, breaks taken, session duration in minutes, concepts practised, concepts recommended for review, and Focus adaptations used.
2. THE API SHALL name concepts in a Learning_Report only by their approved Content_Pack titles.
3. THE Game SHALL render Learning_Report statistics from the API facts, never from AI text.
4. THE Game SHALL display the statement "This report summarises gameplay activity and is not a clinical, psychological or educational assessment." on every Learning_Report.

### Requirement 6: Learning Report introduction

**User Story:** As a parent or teacher, I want a short, warm introduction to the report, so that it is easy to read.

#### Acceptance Criteria

1. THE API SHALL produce a deterministic template introduction for every Learning_Report.
2. WHERE AI is enabled, THE API SHALL request a short introduction from the AI_Gateway using only the report facts.
3. IF an AI introduction exceeds two sentences or 220 characters, contains a number not present in the report facts, names a concept that is not an approved concept title, contains Arabic script, a question, a link, markup or a banned term, THEN THE API SHALL reject it and use the template introduction.
4. THE banned terms SHALL include diagnostic, clinical, intelligence, prediction and negative labels, including "ADHD", "diagnos", "disorder", "therapy", "treat", "smart", "slow", "lazy", "will improve" and "behind".

### Requirement 7: Report access

**User Story:** As a parent or teacher, I want to open a report from a link without an account, so that I can see it easily while the child's data stays private.

#### Acceptance Criteria

1. WHEN a Learning_Report is created, THE API SHALL assign it a Report_Token of at least 128 bits of randomness.
2. THE API SHALL serve a Learning_Report at `GET /api/v1/reports/:reportToken` and SHALL NOT accept a player identifier in place of a Report_Token.
3. THE Game SHALL provide a read-only report page that loads a Learning_Report by Report_Token and offers no editing controls.
4. IF a Report_Token is unknown, THEN THE API SHALL respond with 404 NOT_FOUND.
5. THE Learning_Report page URL SHALL NOT contain the Player identifier.

### Requirement 8: AI gateway safety

**User Story:** As the owner, I want every AI call controlled and traceable, so that the AI can never expose data or override approved content.

#### Acceptance Criteria

1. THE API SHALL make every model request; THE Game SHALL NOT call the model provider or receive the API key.
2. WHILE `LLM_ENABLED` is not `true` or `NEBIUS_API_KEY` is empty, THE API SHALL return the Deterministic_Twin result for every AI endpoint.
3. THE AI_Gateway SHALL apply a request timeout from `LLM_TIMEOUT_MS` and a maximum token limit to every model request.
4. THE API SHALL NOT include Player identifiers, names, timestamps, free text or answer text in any model request.
5. THE API SHALL NOT include content items whose review status is not permitted by the Content_Policy in any model request.
6. WHEN an AI task completes, THE API SHALL record the task, an input hash, the output, the source (`llm` or `fallback`), the model, the latency and any rejection reason, and SHALL NOT record the raw input.
7. THE API SHALL return `200` with `source: "fallback"` and a reason when the model is disabled, times out, fails or produces invalid output.
8. `GET /api/v1/ai/status` SHALL report whether AI is enabled, the provider and the model, and SHALL NOT include the API key.
9. THE repository SHALL document the model provider's retention, training-use and privacy terms before real AI calls are enabled, and SHALL mark them as unverified until verified.

### Requirement 9: Agent responsibilities

**User Story:** As the owner, I want each agent to have one clear responsibility, so that the game logic stays testable.

#### Acceptance Criteria

1. THE Content_Agent SHALL supply the Approved_Item set for a level and enforce the Content_Policy.
2. THE Focus_Agent SHALL persist its adaptation state across levels within a session.
3. THE Focus_Agent SHALL produce Focus_Constraints that the Quest_Director consumes.
4. THE Coach_Agent SHALL select approved supportive messages deterministically.
5. THE level orchestrator SHALL coordinate the Content_Agent, Focus_Agent, Coach_Agent, Pipit and Quest_Director through their defined inputs and outputs, and SHALL NOT contain their decision rules.

### Requirement 10: Objectives and rewards

**User Story:** As a child, I want stars that reflect real learning, so that rewards mean something.

#### Acceptance Criteria

1. THE Shared_Package SHALL evaluate each level's objective from a data-driven rule using the attempt's answer evidence.
2. THE Game and THE API SHALL NOT treat a level objective as met without evaluating its rule.
3. THE API SHALL award one star for completing a level, one star when the objective rule is met, and one star for completing without Review only on levels where that star is enabled.
4. THE API SHALL NOT use response time when computing stars or XP.
5. THE API SHALL never reduce a Player's best stars for a level or total XP.
6. THE Game SHALL label objective thresholds as provisional until an educator has reviewed them.

### Requirement 11: Server-side progression

**User Story:** As the owner, I want progress to be authoritative on the server, so that rewards cannot be faked or lost.

#### Acceptance Criteria

1. THE API SHALL recompute stars, XP, level unlocks and world reveals from synced raw events and SHALL ignore any client-supplied reward values.
2. THE Database SHALL store XP as positive ledger entries and SHALL reject negative amounts.
3. THE Database SHALL reject stars outside 0 to 3.
4. WHEN a Player is deleted, THE Database SHALL remove all of that Player's rows.

### Requirement 12: Offline event queue

**User Story:** As a child, I want to keep playing without internet, so that a bad connection never stops me.

#### Acceptance Criteria

1. THE Game SHALL write every gameplay event to the Event_Queue in IndexedDB before attempting synchronisation.
2. THE Game SHALL give every event a unique identifier and a per-Player increasing sequence number.
3. WHILE the API is unreachable or the browser is offline, THE Game SHALL remain fully playable using the Deterministic_Twins.
4. THE Sync_Engine SHALL send events in batches of at most 200.
5. THE Sync_Engine SHALL remove an event from the Event_Queue only after the API acknowledges it.
6. IF a sync attempt fails, THEN THE Sync_Engine SHALL retry with exponential backoff from 2 seconds up to 5 minutes.
7. WHEN the browser reconnects, THE Sync_Engine SHALL start a sync attempt.
8. IF the API rejects an event, THEN THE Sync_Engine SHALL move it to a rejected store with its error code and SHALL NOT resend it unchanged.
9. THE API SHALL process a re-sent acknowledged event as a no-op and return its original acknowledgement.

### Requirement 13: Sync status

**User Story:** As a parent, I want to know whether progress is saved, so that I trust the game.

#### Acceptance Criteria

1. WHILE events are queued and not yet sent, THE Game SHALL show "Saved on this device".
2. WHILE a sync attempt is in progress, THE Game SHALL show "Sync pending".
3. WHEN the Event_Queue is empty and the last sync succeeded, THE Game SHALL show "Progress saved to server".
4. WHILE any event is in the rejected store, THE Game SHALL show "Some progress could not be synced".
5. THE Game SHALL NOT show "Progress saved to server" before the API has acknowledged every queued event.

### Requirement 14: Legacy progress import

**User Story:** As a returning player, I want my existing progress kept, so that moving to the new system loses nothing.

#### Acceptance Criteria

1. WHEN the Game first reaches the API and finds `fokusquest.progress.v1`, THE Game SHALL copy it unchanged to a backup key before any other action.
2. THE Game SHALL validate the stored progress and drop invalid fields before sending it.
3. THE API SHALL apply a legacy import at most once per payload hash.
4. THE Game SHALL remove the backup only after the server snapshot matches the valid imported fields.
5. IF the import fails, THEN THE Game SHALL leave the original data and the backup unchanged.

### Requirement 15: API contracts

**User Story:** As a developer, I want consistent, validated endpoints, so that the Game and API stay in step.

#### Acceptance Criteria

1. THE API SHALL implement: `GET /health`, `GET /ready`, `GET /ai/status`, `POST /players`, `DELETE /players/:id`, `GET /catalog`, `GET /players/:id/progress`, `POST /sync`, `POST /imports/legacy`, `POST /ai/companion`, `POST /ai/quest-plan`, `POST /sessions/:id/report` and `GET /reports/:reportToken` under `/api/v1`.
2. THE API SHALL validate every request body with a Shared_Package schema and SHALL reject unknown fields with `400 VALIDATION_ERROR`.
3. THE API SHALL return errors in the shape `{error: {code, message, details?}}`.
4. THE API SHALL rate limit the AI endpoints per client address.
5. `GET /ready` SHALL return 503 when the Database is unreachable.

### Requirement 16: World map and visuals

**User Story:** As a child, I want an illustrated adventure map, so that the game feels like a real adventure.

#### Acceptance Criteria

1. THE Game SHALL show the two independent journeys and all eleven worlds on an illustrated map with a winding path.
2. THE Game SHALL show each world with a distinct landmark, colour identity, title and a clear locked, available, in-progress or completed state.
3. WHEN a world is revealed, THE Game SHALL play a skippable cloud-reveal animation at that world's position on the map.
4. WHEN the map opens and a next quest exists, THE Game SHALL animate Pipit moving to the next quest's world.
5. THE Game SHALL show a top HUD with profile, total XP, total stars and overall progress, and an illustrated bottom navigation.
6. WHILE reduced motion is active, THE Game SHALL show final states instantly instead of animating.

### Requirement 17: Gameplay

**User Story:** As a child, I want the mini-games and level steps to work fully, so that every control does something.

#### Acceptance Criteria

1. THE Game SHALL provide Quick Tap, Match the Pair and Sort into Groups as playable activities.
2. THE Game SHALL run every level through Discover, Play, Understand, Review and Progress.
3. THE Game SHALL NOT penalise incorrect answers, breaks or inactivity.
4. THE Game SHALL NOT show a control that has no effect.
5. THE Game SHALL show the "Demo content — pending review" label on every screen that shows pending-review content.

### Requirement 18: Responsive and mobile

**User Story:** As a child on a phone, I want the game to fit my screen, so that I can play comfortably.

#### Acceptance Criteria

1. THE Game SHALL lay out every screen without horizontal scrolling at 390, 820 and 1280 pixel widths.
2. THE Game SHALL keep interactive controls at least 32 pixels in each dimension on touch screens.
3. WHERE a full-screen scene does not fit the viewport height, THE Game SHALL allow vertical scrolling instead of shrinking the scene below a readable size.

### Requirement 19: Deployment

**User Story:** As the owner, I want to start the whole stack with one command, so that demos are reliable.

#### Acceptance Criteria

1. WHEN `docker compose up` runs on a clean machine, THE system SHALL start the Database, apply migrations and seed data, start the API and serve the Game.
2. THE Docker configuration SHALL run the API and web containers as non-root users.
3. THE repository SHALL NOT contain `.env` or any API key.