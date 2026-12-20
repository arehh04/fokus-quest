# Fokus Quest: Product Boundaries

Status: DRAFT v4. Boundaries marked APPROVED come from your brief or your explicit instructions (D-24 and earlier). Items marked PROPOSED (teammate) or PROPOSED come from the teammate document or from me and are not binding.

## Full-stack boundaries (v6, planned)

These apply to the planned full stack in `docs/codebase-audit.md`. Where they differ from the v5 section below, v6 applies to new work.

- Player data lives in PostgreSQL behind a Node.js API. The browser never connects to the database.
- Players are anonymous UUIDs. No names, emails, ages, photos, voice or authentication (D3).
- The game stays playable offline. Unsynced progress is labelled as saved on this device and is never described as synced until the server confirms it (D1).
- The server recomputes stars, XP and unlocks from raw events. Rewards are never removed.
- Nebius (LLM-1) is optional and server side only. The key never reaches the browser. No identifiers or free text are sent. The LLM never produces Arabic, Quranic text, rulings, pronunciation or religious explanations. Output passes a safety filter or the approved catalog text is used. The Focus and Content Agents never use the LLM (LLM-2, PROPOSED).
- Retention and deletion follow the privacy policy, which is still UNRESOLVED. Until then, `DELETE /players/:id` must remove all of a player's rows.

## Godot game boundaries (planned migration, owner decision OD-12)

These apply to the work in `game/`. `apps/web` stays the shipped app until the owner accepts the accessibility outcome (`game/docs/accessibility.md`).

- The educational rules are unchanged: first-try evidence, deterministic rewards, no effect of response time on correctness or rewards, Focus Agent limits, Quest Director validation.
- One answer in a match-board level is one valid swap whose first resolution wave contains a concept group. Invalid swaps, filler-only matches and cascades are not answers and never count towards the wrong-answer streak.
- Trust boundary: the server validates the learning answer, the client enforces the board mechanics, the server does not replay the board. The game is not tamper-proof and makes no such claim.
- No new Arabic script or religious text. New text (match-level titles, hub NPC lines) is non-religious, marked pending review, and needs owner sign-off.
- Accessibility is a hard gate for retiring `apps/web`. Today the web export exposes no screen reader semantics and small portrait windows show tiny text; both are recorded, not hidden.

## Final MVP position (v5)

Where this section differs from later sections, this section applies to the built MVP.

- Gameplay is three mini-games (Quick Tap, Match the Pair, Sort into Groups) inside Discover, Play, Understand, Review, Progress. Tile-swap match-3 is deferred.
- Persistence is browser LocalStorage only. There is no backend, database, Docker or network call.
- All three agents are deterministic. No LLM or external AI service is used.
- All content is "Demo content — pending review", shown as a hackathon placeholder and never as approved religious instruction. No content has been reviewed by an ustaz or ustazah. The app contains no Arabic script, Quranic text, rulings or pronunciation audio.
- No camera, microphone or personal data. No diagnosis, treatment claims, leaderboards, daily login pressure or penalties for mistakes, breaks or inactivity.

## Fokus Quest is

- An Islamic educational game (D-17).
- A set of short, interactive learning sessions with a general 60 to 90 second round target (D-18).
- Adaptive in pace, difficulty and activity, based on observable interaction patterns: response time, consecutive incorrect answers and inactivity (D-10, D-23).
- Built on content that carries source metadata and a review status (D-08, D-24).
- A source of positive encouragement for the child, with deterministic fallback messages (D-20).
- A support for parents and teachers in understanding learning progress (D-11).
- A responsive web application (D-05).
- Original in its visual identity, assets and interface (D-04).

APPROVED, UNDER REVIEW (the teammate proposes alternatives):
- A true tile-swap match-3 game whose levels each have an educational objective and trigger an approved learning card (D-04, D-22). See C-20 and C-23.
- Backed by a thin backend API and PostgreSQL (D-06). See C-24.

PROPOSED (teammate): an adventure game with an illustrated world map, two learning journeys, eleven worlds and a cloud reveal for unlocking (TP-01 to TP-07).

## Fokus Quest is not

- An ADHD diagnosis tool (D-17).
- An ADHD treatment application, a therapy or a medical intervention (D-17, TP-35).
- A replacement for ustaz, ustazah or formal Islamic education.
- A system that generates Quranic text or Arabic pronunciation using an LLM (D-24).
- A generic match-3 or quiz game with decorative rewards and unrelated questions (D-04, TP-36).
- A product with daily login rewards, missed-day penalties or punitive streaks (D-13).
- A product with competitive leaderboards (PROPOSED, teammate, TP-16).
- A copy of any existing game. It takes inspiration from the genre only, with original assets and interface (D-04, TP-29).
- A native mobile application (D-05).
- Dependent on an external LLM or an internet connection to function (D-07, TP-30).

## Safeguards (APPROVED, D-24)

1. Never generate Quranic verses, Arabic religious text or religious rulings independently.
2. Use only traceable, checked content.
3. Mark unverified content and audio as pending review.
4. Never claim content was reviewed by an ustaz or ustazah unless this has actually happened.
5. No camera or microphone behavioural monitoring.
6. No identifiable child data is sent to external AI services.
7. No diagnosis or medical claims.
8. No punishment for mistakes, breaks or inactivity.

The teammate document repeats rules 1 to 8 (TP-17, TP-20, TP-25, TP-34, TP-35), so there is no conflict.

## Gameplay boundaries

APPROVED (D-04, D-22), UNDER REVIEW (C-20, C-23):
- Players swap adjacent tiles. Invalid swaps are rejected or reversed.
- Valid matches clear themed visual tokens. Tiles fall and refill. Cascades are supported.
- Each level has a puzzle objective. Completing it triggers an approved learning card. The player answers and receives XP and stars according to approved rules (rules UNRESOLVED, Q-30).
- Sacred Arabic text and Quranic verses are never arbitrary puzzle tiles. Visual tokens are original and respectful.
- Interpretation (mine, not an owner statement): "original assets" is read to exclude third-party game names, characters, art and sound.

PROPOSED (teammate): levels follow Discover, Play, Understand, Review, Progress (TP-10). Mini-game types are Quick Tap, Match the Pair, Sort into Groups, Sequence Puzzle, Listen and Identify, Scenario Challenge and Interactive Activities (TP-13). The MVP priority is Quick Tap, Match the Pair and Listen and Identify (TP-14).

PROPOSED (teammate): a wrong answer never costs lives, XP or earned progress (TP-11). This matches the approved no-punishment rule (D-24, rule 8).

## Agent boundaries

| Agent | May | Must not |
|---|---|---|
| Content Agent (D-19, TP-17) | Select learning cards or activities from the checked content pack. PROPOSED (teammate): break objectives into short activities and map them to worlds and levels. | Invent or modify Quranic text, Arabic religious text or rulings. Use content that lacks source metadata or a review status. Label content as reviewed when it is not. |
| Focus Agent (D-10, D-23, TP-18) | Deterministically evaluate response time, consecutive incorrect answers and inactivity. Make small adaptations. Recommend optional breaks. PROPOSED (teammate): adjust the number of activities, switch mini-game types, and resume without penalty. | Diagnose. Claim to detect distraction, ADHD severity or a mental state. Apply punitive adjustments. Automatically shorten a round below the 60 to 90 second target (D-23, UNDER REVIEW). End a session without a user-controlled action. |
| Coach Agent (D-20, TP-20) | Give positive encouragement. Give short learning feedback. Summarise sessions for parents and teachers. Use deterministic fallback messages. PROPOSED (teammate): explain mistakes without negative language. | Make clinical or psychological statements. Generate Arabic, Quranic text or religious explanations. Change gameplay. Depend on an external LLM for core function. |

PROPOSED (mine, C-27): explanations of mistakes are written in the content pack, with a source and review status. The Coach Agent selects among them.

PROPOSED division of labour (C-03, C-04): the Focus Agent decides what to adapt, the Content Agent selects the content, and the Coach Agent words the child-facing message.

PROPOSED (teammate, TP-19): an LLM may produce a simple explanation of an adaptation. It must not override safety or content rules. My recommendation is that this stays out of the MVP.

## Adaptation rules

APPROVED (D-10, D-23):
1. Every adaptation traces to an observable signal.
2. Adaptations are gentle and non-punitive.
3. Significant changes need a user-controlled action. Ending a session is the example. Who the user is and what else counts as significant is UNRESOLVED (Q-27).
4. Breaks are optional recommendations.
5. Rounds are not automatically shortened below the 60 to 90 second target.

PROPOSED (teammate, C-25): adjust the number of activities in a round, and switch between suitable mini-game types. My recommendation: the activity count changes only for later rounds, and switching happens among implemented mini-game types.

## Rewards and session health

APPROVED (D-13):
- XP, stars and session-based streaks are in the MVP. Badges are SHOULD HAVE. Advanced achievements are FUTURE.
- Streaks exist only within the current session and reward successful learning activity.
- No daily login rewards. No missed-day penalty. No pressure to extend a session.

PROPOSED (teammate): level completion stars, world completion achievements, personal learning milestones, visual progress tracking and cloud reveal rewards (TP-21). Rewards represent educational progress and effort, not devotion, faith, piety or spiritual merit (TP-22). Players do not lose rewards for breaks or mistakes (TP-23). No countdown timers in the interface (TP-15).

Session limits are UNRESOLVED (Q-18). The conflict with D-13 is C-26.

## Content integrity rules

APPROVED (D-08, D-09, D-24):
1. Content sources stay candidate sources until verified and reviewed.
2. Every learning card has source metadata and a review status.
3. Content is never falsely labelled reviewed, and never described as reviewed by an ustaz or ustazah unless that has happened.
4. Quranic text comes from an approved source.
5. Arabic pronunciation uses approved recorded audio. Synthesised or LLM-produced Arabic audio is excluded.
6. No Arabic or Quranic content is generated by an LLM. LLM output containing Arabic or Quranic text is rejected.
7. If no approved audio exists, Iqra pronunciation activities stay locked or non-playable previews.
8. If approved content is unavailable, the app declines or falls back. It does not improvise.

UNRESOLVED:
- The reviewer appointment, final source approval, Quran text edition, harakat requirement, audio availability and licensing (Q-07, Q-08).
- Whether cards labelled pending review may appear in the demo (Q-34). D-08 says reviewed content only and D-24 allows pending-review labels, so this needs your decision.

PROPOSED (mine): locked previews of worlds without sources (Wuduk, Hari Raya, Umrah, Islamic manners and others) carry only a name and a neutral description, with no religious claims.

## Architecture and data boundaries

APPROVED, UNDER REVIEW (D-06, C-24):
- The browser communicates with the backend API only.
- Database credentials stay server-side. No direct database access from the frontend.
- PostgreSQL holds authoritative player data. DuckDB is not used for it.
- Supabase Local is not part of the MVP unless a concrete requirement justifies it.

PROPOSED (teammate, TP-27, TP-28): LocalStorage for learning progress, JSON content packs, no complex database in the MVP. If you approve this, the browser would hold progress locally, and the rules above would apply to the post-MVP architecture.

APPROVED (D-15): the core demo avoids unnecessary runtime dependencies and uses local fallback content and Coach messages.

## Child privacy and supervision

APPROVED:
- Child privacy and parental supervision are important.
- No identifiable child data goes to an external AI service.
- No camera or microphone behavioural monitoring.

PROPOSED (teammate, TP-25): collect only the interaction data needed for the educational experience.

PROPOSED (mine, C-17): store only pseudonymous demo players, with no name, photo or voice, and children do not type free text.

UNRESOLVED (kept open by the owner):
- Parental consent.
- Child data retention and deletion.
- The privacy policy.
- External LLM data handling.
- LLM provider approval and credentials. Nebius is PROPOSED only.
- The definition of "identifiable" (Q-35).

## Wording rules

PROPOSED (mine): describe what happened in a session ("answered fewer cards correctly after minute 6"), not what the child "is". Do not use "ADHD symptoms", "attention deficit", "diagnosis", "treatment", "distracted" or "mental state" in app output.

PROPOSED (teammate, C-32): "ADHD-friendly" and "designed around the learning needs of children with ADHD" appear in the teammate document. My recommendation is "designed with focus-friendly learning principles", with no claim of benefit, treatment or measurement. Needs your approval (Q-49).

Disclaimer to display (wording to be approved): Fokus Quest is an educational app. It does not diagnose or treat any condition and does not replace teachers or formal Islamic education.
