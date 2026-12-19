# Fokus Quest: Product Decision Register

Status: DRAFT v4 (teammate requirements consolidated), awaiting owner approval of this register.
Last updated: 2026-12-19

Source material for v4: the complete "ADDITIONAL REQUIREMENTS: FOKUS QUEST" document from the owner's teammate, plus the four existing documents. Teammate items are recorded as PROPOSED (teammate) in Part F. No teammate item is approved.

## Part 00: Full-stack direction (v6, after codebase audit)

This part records the owner's decisions after the codebase audit. It supersedes A-05 (LocalStorage-first) and the "no external LLM" execution rule where they conflict. The full plan is in `docs/codebase-audit.md`. Parts 0 to I stay as history.

| ID | Decision | Status |
|---|---|---|
| ARCH-1 | React + TypeScript + Vite frontend | CONFIRMED |
| ARCH-2 | Node.js + TypeScript REST API | CONFIRMED |
| ARCH-3 | PostgreSQL as the primary persistent store (reinstates D-06, supersedes A-05) | CONFIRMED |
| ARCH-4 | Docker Compose for local development and demo deployment | CONFIRMED |
| ARCH-5 | LocalStorage only as a non-authoritative cache | CONFIRMED; the offline queue in D1 is pending data, not authoritative |
| ARCH-6 | No external LLM dependency in the core learning experience | CONFIRMED |
| D1 | Playable without API or internet: local approved content, local event queue, eventual sync; clear offline and pending-sync states; never claim "synced" before backend confirmation | CONFIRMED |
| D2 | One-time import of valid LocalStorage progress, backup kept until verified, invalid records handled safely | CONFIRMED |
| D3 | Anonymous player and session IDs only; no names, emails, ages, photos, voice; no authentication now | CONFIRMED |
| D4 | Parent and educator dashboard deferred; data model stays extensible | CONFIRMED |
| GIT-1 | Local checkpoint commit after a secret and PII check; no public push without explicit approval | CONFIRMED; not yet executed because the session shell cannot access the folder |
| RW-1 | Remove hardcoded `objectiveMet = true`; explicit per-level objective evaluator | CONFIRMED |
| RW-2 | Stars: 1 completion, 1 genuine objective, 1 optional no-Review where pedagogically appropriate; speed never counts; stars never removed | Owner-proposed direction; per-level conditions PROPOSED in `codebase-audit.md` section 8.3 |
| LLM-1 | Nebius is the LLM provider; owner supplies the API key | CONFIRMED (supersedes D-07 "provider unresolved") |
| LLM-2 | Nebius used only by the Coach Agent to rephrase approved messages, server side, online only, behind `LLM_ENABLED`, with a safety filter and catalog fallback | PROPOSED |
| LLM-3 | Nebius data retention and training-use terms | UNRESOLVED; check before enabling |

Still open from earlier versions: content reviewer appointment and source approval, Arabic audio and Quran edition, privacy and consent policy, per-card citations.

## Part 0: Final MVP status (v5, implementation freeze)

This part reflects the owner's execution authorization and the code as built. It overrides the earlier parts where they differ. Earlier parts are kept as decision history and are not deleted.

### Owner-approved execution decisions

| ID | Final decision | Supersedes for the MVP | Implemented |
|---|---|---|---|
| A-01 | Three reusable mini-games: Quick Tap, Match the Pair, Sort into Groups. Tile-swap match-3 deferred. | D-04, D-22 (tile-swap model) | Yes |
| A-02 | Two independent learning journeys and eleven themed worlds on the map. | D-03 (six-world grouping) | Yes |
| A-03 | Faith Village playable with five levels (Rukun Islam, Rukun Iman). Letter Island playable only with safe, verified content, otherwise a preview. | D-02 | Yes. Letter Island is a preview. |
| A-04 | Discover, Play, Understand, Review, Progress. | D-22 (flow) | Yes |
| A-05 | LocalStorage persistence. No PostgreSQL, backend or Docker. | D-06 for the MVP. D-06 stays the post-MVP target. | Yes |
| A-06 | Deterministic Focus Agent adapting difficulty, choices, hints, activity type and optional breaks. No diagnosis and no penalties. | D-23 wording on "board configuration" | Yes |
| A-07 | XP, completion stars and session-based streaks. Cloud reveal as a progression reward. No daily login pressure and no leaderboards. | D-13 (badges move out of the MVP) | Yes |
| A-10 | Original SVG and CSS illustrations and simple animations. | None | Yes |
| A-11 | Responsive web, desktop and tablet first, mobile supported. | None | Yes |
| A-12 | Inclusive, focus-friendly wording. No treatment or diagnostic claims. | None | Yes |
| Exec-3 | No external LLM. All three agents deterministic. Pending content labelled "Demo content — pending review". Listen and Identify not playable without verified audio. | D-07 (Nebius stays PROPOSED and is unused) | Yes |

Owner-stated reward rules: award XP for completing learning activity. Award stars for completing a level and its objective, not for speed. Never remove XP, stars or completed levels. Completing a level unlocks the next. Journeys progress independently. The MVP milestone triggers a cloud reveal. Progress persists locally.

### Implementation choices (not owner-approved requirements)

These values were chosen during the build to satisfy the owner's rules. They are not original requirements and can be changed.

| Item | Implemented choice |
|---|---|
| XP per level | First completion: 20 + 5 for each answer right on the first try + session bonus. Replay: 5 XP. XP is awarded per completed level, which is how "learning activity" was interpreted. |
| Session streak | The number of levels completed in the current session. It adds a bonus of 5 XP per earlier level this session, capped at 15. It resets only when a new session starts (page reload). It is never reduced by mistakes, breaks or inactivity. |
| Stars | 1 for completing the level, +1 for meeting its objective, +1 if no Review was needed. Best stars are kept. Speed has no effect. Every completion currently meets the objective, so the minimum is 2 stars. |
| Unlocks | Levels unlock in order inside Faith Village. Completing level 5 the first time reveals Prayer Garden as a preview through the cloud reveal. |
| Focus Agent thresholds | 2 answers in a row needing another try: fewer choices and hints. 3 in a row: review switches activity and a break is offered. Average of the last 3 correct answers at 12 seconds or more: hints. 20 seconds idle: gentle reminder. 45 seconds idle: break offered. |
| Map states | Faith Village playable. Letter Island preview from the start. Prayer Garden preview after the reveal. Others clouded and labelled "Locked". |
| Language | English with Malay terms. |

### Deferred (not in the MVP)

Tile-swap match-3, Listen and Identify, Sequence Puzzle, Scenario Challenge, Interactive Activities, playable Letter Island and all other worlds, parent or educator dashboard (only a session summary exists), badges and achievements, external LLM, PostgreSQL, backend, Docker, accounts, offline sync, multiplayer, leaderboards (excluded), pronunciation recognition, optional audio instructions.

### Still open

Content reviewer appointment and source approval. Arabic audio, Quran text edition and harakat. Privacy, consent, retention and deletion policy. LLM provider approval. No content has been reviewed by an ustaz or ustazah.

## How to read this register

- **APPROVED**: stated by the product owner. Only these are binding.
- **PROPOSED**: an analyst recommendation. It is NOT a decision until the owner approves it.
- **UNRESOLVED**: no decision exists, or the owner has explicitly kept it open.
- **PROPOSED (teammate)**: stated in the teammate's requirements. Not approved. Listed in Part F with an ID (TP-nn).
- **UNDER REVIEW**: a previously approved decision that a teammate proposal conflicts with. It stays APPROVED and unchanged until the owner decides. Nothing has been superseded.

"Reasoning" fields are analyst rationale unless the text says the owner stated it.

Decision IDs are stable. D-01 to D-23 come from earlier versions. D-24 is new in v4. Conflict IDs C-01 to C-19 come from earlier versions. C-20 to C-32 are new in v4. Teammate proposals are TP-01 to TP-37. Approval items are A-01 to A-12.

## Change log

| Version | Change |
|---|---|
| v1 | First register from the brief. Almost everything PROPOSED or UNRESOLVED. |
| v2 | Approved D-04, D-05, D-10, D-13. Recorded confirmed context as D-02, D-03, D-18, D-21. |
| v3 | Approved the database architecture (D-06), the revised MVP scope (D-02, D-03), the reward classification (D-13), offline as future (D-15), the gameplay model (D-22) and the Focus Agent adaptation boundaries (D-23). Approved content, audio and LLM-safety rules (D-07, D-08, D-09, D-12). Nebius recorded as PROPOSED. Resolved C-01, C-07, C-08, C-11, C-12, C-13. Added C-16 to C-19. Recalculated the five-hour estimate, which still exceeds the available time before cuts. |
| v4 | Consolidated the complete teammate requirements as proposals (Part F). Added D-24 (owner safeguards stated in the previous message). Corrected status and attribution errors (see "Status corrections"). Marked D-02, D-03, D-04, D-06, D-10, D-13, D-22 and D-23 UNDER REVIEW. Added conflicts C-20 to C-32, approval items A-01 to A-12, and a recalculated five-hour estimate for the combined scope. |

## Status corrections (v4)

I reviewed every APPROVED label in v1 to v3 against your messages. Items that were not explicitly approved, or were mis-attributed, are corrected here. The other APPROVED labels trace to your brief or to your explicit instructions.

| # | Where | Problem | Correction |
|---|---|---|---|
| 1 | D-01 | The text said "children with ADHD or similar focus needs". The brief says "children with ADHD". I added "or similar focus needs". | Reworded to the brief. |
| 2 | D-02 reasoning | The text said the owner narrowed the scope "after the five-hour estimate showed it was too large". You gave no reason. | Removed the attributed reason. The reasoning is now marked as not stated. |
| 3 | All "Reasoning" fields | Analyst rationale read like owner reasoning. | Added a note that reasoning is the analyst's unless stated. |
| 4 | `mvp-scope.md` M12 and M14 | Persistence (M12) and the disclaimer (M14) sat in a table headed APPROVED. They were not in your MUST list. | Re-labelled as derived or PROPOSED in the v4 scope document. |
| 5 | `product-boundaries.md` | "No third-party game names, characters, art or sound" was my reading of "original assets", presented as approved. | Marked as an interpretation. |
| 6 | `product-boundaries.md` v1 header | The first version said the whole document was APPROVED. | Already replaced in v2. Noted for completeness. |

## Summary

| Status | Items |
|---|---|
| APPROVED | D-02, D-03 (worlds and previews), D-04, D-05, D-06, D-10, D-13, D-15, D-16, D-17, D-19, D-20, D-21, D-22, D-23, D-24 |
| APPROVED but UNDER REVIEW (teammate conflict) | D-02 (C-22), D-03 (C-21), D-04 and D-22 (C-20, C-23), D-06 (C-24), D-10 and D-23 (C-25), D-13 (C-26) |
| PROPOSED (teammate) | TP-01 to TP-37 in Part F |
| APPROVED rules, specifics UNRESOLVED | D-01, D-07, D-08, D-09, D-11, D-12, D-18 |
| PROPOSED (analyst recommendation only) | Nebius as provider (D-07), D-14 accessibility items, C-02 reward weighting, C-03 to C-06, C-15 to C-19 mitigations |
| UNRESOLVED (owner choice required) | LLM provider approval, API credentials and external data handling (D-07); parental consent, retention and deletion, privacy policy (D-12); reviewer appointment and source approval (D-08); audio availability, Quran edition and harakat (D-09); unlock rules and reward earning rules (D-03, D-13); C-09, C-10, C-14 (venue part) |
| RESOLVED by approved decisions | C-07, C-08, C-11. C-01, C-12 and C-13 were resolved in v3 and are re-examined by C-20, C-23 and C-25 |

## Part A: Area decisions

### D-01 Target users and age range
- **Decision:** Who the app serves and the child age range.
- **Final agreed decision:** APPROVED: children with ADHD (as stated in the brief), parents, and ustaz/ustazah. The app does not diagnose anything (D-17). UNRESOLVED: the child age range (Q-11). Correction v4: earlier versions added "or similar focus needs", which the brief does not say.
- **Reasoning:** Users come from the brief. Age range drives reading level, tile size and Iqra suitability.
- **Alternatives considered:** 4-6, 5-12, 7-12.
- **Trade-offs:** A narrow range allows tighter design. A wide range needs adjustable difficulty.
- **Status:** APPROVED (users) / UNRESOLVED (age range)
- **Related requirements:** UI, content, consent. Not yet written.

### D-02 Hackathon MVP scope
- **Decision:** What is built for the hackathon.
- **Final agreed decision:** APPROVED (this version replaces the v2 composition).
  - MUST: Rukun Islam world with five levels. Rukun Iman world with one functional demonstration level.
  - LIMITED: Iqra 1 preview, or a small playable selection only if verified content and audio are available.
  - LOCKED PREVIEWS: Rukun Solat, Bacaan Solat, Iqra 2 to 6, Juz Amma, Full Quran Journey.
- **Reasoning:** The owner did not state a reason. Analyst note: this scope is smaller than the v2 composition (full Rukun Iman and initial Iqra 1 letters). Correction v4: earlier text attributed a reason to the owner that the owner did not give.
- **Alternatives considered:** Full Rukun Iman (six topics); playable Iqra 1 as a Must.
- **Trade-offs:** Fewer topics in the demo. Iqra becomes conditional on content and audio that are not yet verified.
- **Status:** APPROVED, UNDER REVIEW. The teammate's MVP list (TP-26) differs on Rukun Iman depth, Letter Island as a MUST, and the level structure (C-22). Still UNRESOLVED: which and how many Iqra 1 letters, if the playable selection happens (Q-02, Q-42).
- **Related requirements:** All.

### D-03 Learning worlds and level progression
- **Decision:** World list, previews and unlock model.
- **Final agreed decision:** APPROVED: six planned worlds (Rukun Islam, Rukun Iman, Rukun Solat, Bacaan Solat, Iqra, Quran Journey) with progressively unlocked levels. APPROVED: the locked previews listed in D-02. UNRESOLVED: the unlock rule (stars, completion, or both) and world order (Q-17).
- **Reasoning:** The brief fixes the structure. Locked previews preserve the vision.
- **Alternatives considered:** Strictly linear unlocking; free choice of world.
- **Trade-offs:** Linear unlocking is simplest to build.
- **Status:** APPROVED (worlds, previews), UNDER REVIEW: the teammate proposes eleven worlds in two journeys (C-21, TP-03 to TP-06). UNRESOLVED (unlock rules). PROPOSED default: a level unlocks when the previous level is completed.
- **Related requirements:** Progression, rewards.

### D-04 Gameplay mechanics
- **Decision:** How the match-3 gameplay works.
- **Final agreed decision:** APPROVED: true tile-swap match-3 gameplay inspired by the genre.
  - Players swap adjacent tiles.
  - Valid horizontal or vertical matches clear tiles.
  - Invalid swaps are rejected or reversed.
  - Tiles fall and refill after successful matches.
  - Cascading matches are supported.
  - Each level has an educational objective.
  - Puzzle completion connects meaningfully to Islamic learning.
  - Original visual assets and interface.
  - The game must not become a generic match-3 game with unrelated Islamic quiz questions.
- **Reasoning:** Owner choice. Familiar genre feel with learning as the objective.
- **Alternatives considered:** Simplified match-and-clear; a question gating each match.
- **Trade-offs:** A true engine with cascades costs more than a simplified one.
- **Status:** APPROVED, UNDER REVIEW. The teammate's MVP prioritises Quick Tap, Match the Pair and Listen and Identify and does not mention match-3 (C-20, TP-14). The working model is D-22. The original brief also asks for match-3-inspired gameplay, so any change to D-04 is an owner decision.
- **Related requirements:** Gameplay, Content Agent, art and interface.

### D-05 Platform
- **Decision:** Target platform.
- **Final agreed decision:** APPROVED: responsive web application. Desktop and tablet first for the demo. Responsive mobile layouts. Existing development environment. No native mobile requirement.
- **Reasoning:** Matches installed tools (Node 22, npm, pnpm, git) and keeps demo setup simple.
- **Alternatives considered:** Flutter or other native.
- **Trade-offs:** No native device features.
- **Status:** APPROVED
- **Related requirements:** Layout, accessibility, performance.

### D-06 Backend and database
- **Decision:** Persistence architecture.
- **Final agreed decision:** APPROVED.
  - PostgreSQL is the database.
  - A thin backend API sits between the browser and the database.
  - The browser communicates with the backend only.
  - Database credentials remain server-side.
  - No direct database access from the frontend.
  - Docker Compose may be used for local PostgreSQL if required.
  - DuckDB is not used for authoritative transactional player data.
  - Supabase Local is not introduced for the MVP unless a concrete requirement justifies it.
- **Reasoning:** PostgreSQL fits transactional progress, XP and star records. A backend keeps credentials and any future API key out of the browser. Supabase Local is a multi-service stack on top of PostgreSQL and is not needed without parent login or its other services.
- **Alternatives considered:** DuckDB (analytics-oriented, weak for many small concurrent writes). Supabase Local (heavy local setup; adds auth and row-level security work for child data). Local-only storage.
- **Trade-offs:** Needs a backend service, a schema and a running database in the demo (see C-14, Q-31). Supabase can be reconsidered if parent accounts are approved (Q-12).
- **Status:** APPROVED, UNDER REVIEW. The teammate proposes LocalStorage-first with no complex database (C-24, TP-27, TP-28). D-06 stays in force until you decide.
- **Related requirements:** Persistence, security, demo reliability, privacy.
- **Environment (verified in this workspace):** Docker 28.3.2 and Docker Compose 2.38 are installed and the engine responds.

### D-07 AI provider and agent integration
- **Decision:** LLM provider, and how agents use it.
- **Final agreed decision:**
  - APPROVED: three distinct agents (Content, Focus, Coach) with the responsibilities in the brief.
  - APPROVED: the core game must function without an external LLM.
  - APPROVED: the Coach Agent has deterministic fallback messages.
  - APPROVED: identifiable child information is never sent to an external LLM.
  - APPROVED: the Focus Agent is deterministic (see D-23).
  - PROPOSED: Nebius as the LLM provider (the owner stated the intention). Not approved.
  - UNRESOLVED: provider approval, API credentials, and external LLM data handling.
- **Reasoning:** A deterministic core removes network risk from the demo. Keeping the LLM optional and non-identifying limits privacy exposure while the privacy policy is open.
- **Alternatives considered:** LLM-dependent Coach; no LLM at all.
- **Trade-offs:** The LLM adds polish but not core function. "Identifiable" is not yet defined (Q-35). Which agents use an LLM at all in the MVP is not decided (Q-36). Nebius data-handling terms have not been reviewed.
- **Status:** APPROVED (roles, safety rules) / PROPOSED (Nebius) / UNRESOLVED (approval, credentials, data handling)
- **Related requirements:** Agent responsibilities, content integrity, privacy, demo fallback.

### D-08 Islamic content sources and review
- **Decision:** Where learning content comes from and how it is reviewed.
- **Final agreed decision:** APPROVED rules:
  - Content sources stay candidate sources until verified and reviewed.
  - Every learning card has source metadata.
  - Every learning card has a review status.
  - Content is never falsely labelled as reviewed.
  - The Content Agent uses approved content packs.
  - UNRESOLVED: appointment of the Islamic content reviewer, and final approval of the content sources.
- **Reasoning:** Religious accuracy and trust. Honest labelling protects the product even before a reviewer is appointed.
- **Alternatives considered:** Candidate sources such as JAKIM-aligned material, a school syllabus, published textbooks, or teacher-authored content reviewed later. None is verified or approved.
- **Trade-offs:** Without a reviewer, no card can truthfully be marked reviewed. See C-10 and Q-34.
- **Status:** APPROVED (rules) / UNRESOLVED (sources, reviewer)
- **Related requirements:** Content integrity, Content Agent, card data.

### D-09 Arabic text and audio
- **Decision:** How Arabic text and pronunciation are provided.
- **Final agreed decision:** APPROVED rules:
  - Quranic text comes from an approved source.
  - Arabic pronunciation uses approved recorded audio.
  - No Arabic or Quranic content is generated by an LLM.
  - If no approved audio exists, Iqra pronunciation activities stay locked or non-playable previews.
  - UNRESOLVED: audio availability and licensing, the final Quran text edition, and harakat requirements.
- **Reasoning:** Religious accuracy.
- **Alternatives considered:** Text-only letters; licensed recitation audio; dropping Iqra from the demo.
- **Trade-offs:** Iqra is likely a preview in the demo. Some Rukun Islam cards (for example the Syahadah) may contain Arabic, which needs an approved text source too (Q-08).
- **Status:** APPROVED (rules) / UNRESOLVED (audio, edition, harakat)
- **Related requirements:** Content integrity, Iqra world, accessibility.

### D-10 Focus Agent autonomy
- **Decision:** How far the Focus Agent may act without approval.
- **Final agreed decision:** APPROVED: automatic gameplay adaptation.
  - May automatically make small adjustments, based only on observable signals (response time, consecutive incorrect answers, inactivity).
  - May recommend optional breaks.
  - Adaptations are gentle and non-punitive.
  - Significant changes, such as ending a session, need a user-controlled action.
  - Never claims to detect distraction, ADHD severity or mental states.
- **Reasoning:** Supports flow without removing the child's control.
- **Alternatives considered:** Suggest-only; fully automatic including session control.
- **Trade-offs:** In v2, D-10 also listed "change game activity" and "shorten the next round". D-23 now defines how those two are exercised in the MVP. Who the "user" is for user-controlled actions is still open (Q-27).
- **Status:** APPROVED, UNDER REVIEW. The teammate expands the Focus Agent's duties (C-25, TP-18, TP-19). D-10's original text already lists "change game activity", which the teammate's "switch mini-game types" matches.
- **Related requirements:** Adaptation, break recommendations, wording rules.

### D-11 Parent and teacher access
- **Decision:** What adults can see and how they sign in.
- **Final agreed decision:** APPROVED: parents and teachers can review learning progress (product purpose). UNRESOLVED: authentication, teacher-child linking, what data is shown, and the MVP position.
- **Reasoning:** The brief fixes the purpose only. The v3 MUST list does not include an adult view.
- **Alternatives considered:** Parent view only; shared read-only link; full accounts.
- **Trade-offs:** Leaving the adult view out of the MUST list weakens the pitch for parents and teachers (C-18).
- **Status:** APPROVED (purpose) / PROPOSED (classify the basic adult view as SHOULD HAVE) / UNRESOLVED (access, scope; Q-12, Q-38)
- **Related requirements:** Privacy, backend, Coach summaries.

### D-12 Child privacy and data handling
- **Decision:** What data is collected and how it is protected.
- **Final agreed decision:** APPROVED: child privacy and parental supervision are important. APPROVED: no identifiable child information goes to an external LLM. UNRESOLVED (kept open by the owner): parental consent, child data retention and deletion, the privacy policy, and external LLM data handling.
- **Reasoning:** The principle is clear. The policy needs owner and, likely, legal input.
- **Alternatives considered:** Nickname and avatar only; parent-managed profiles; anonymous local profile.
- **Trade-offs:** A server-side database stores player data while the consent, retention and deletion policy is open (C-17).
- **Status:** APPROVED (principles) / UNRESOLVED (policy)
- **Related requirements:** All data-handling requirements.
- **PROPOSED mitigation (not approved):** store only pseudonymous demo players, and no name, photo or voice, until the policy exists.

### D-13 Rewards and progression
- **Decision:** Reward types, streak policy and MVP classification.
- **Final agreed decision:** APPROVED.
  - XP: MUST HAVE.
  - Stars: MUST HAVE.
  - Session-based streaks: MUST HAVE. They reward successful learning activity within the current session.
  - Badges: SHOULD HAVE.
  - Advanced achievements: FUTURE.
  - No daily login rewards. No punitive streak mechanics. No missed-day penalty. No pressure to extend sessions. Rewards stay compatible with healthy session limits.
- **Reasoning:** Rewards support motivation without encouraging compulsive or long play. Achievements remain in the vision but are outside the five-hour scope.
- **Alternatives considered:** Daily streaks; unrestricted rewards.
- **Trade-offs:** Less long-term retention pressure, which is intended.
- **Status:** APPROVED, UNDER REVIEW. The teammate's reward list omits session streaks and badges and adds world completion achievements and personal milestones (C-26, TP-21). UNRESOLVED: XP, star and streak earning rules (Q-30) and the session length limit (Q-18).
- **Related requirements:** Progression, session limits.

### D-14 Visual design and accessibility
- **Decision:** Look, feel and accessibility baseline.
- **Final agreed decision:** APPROVED through D-04, D-05 and D-22: original assets and interface, responsive layout, original and respectful visual tokens.
- **Reasoning:** Children with focus needs benefit from low clutter and calm feedback.
- **Alternatives considered:** Placeholder assets; custom art.
- **Trade-offs:** Original art costs time.
- **Status:** APPROVED (above) / PROPOSED (reduced-motion option, sound toggle, large touch targets, readable Arabic font) / UNRESOLVED (branding, art source; Q-20)
- **Related requirements:** Accessibility, rendering.

### D-15 Offline functionality
- **Decision:** Whether the app works without a connection.
- **Final agreed decision:** APPROVED: offline gameplay is FUTURE development. Core demo functionality avoids unnecessary runtime dependencies. Local fallback content and Coach messages are used where appropriate.
- **Reasoning:** Offline play is a poor use of five hours, but a demo that does not depend on external services is still valuable.
- **Alternatives considered:** Offline-first PWA.
- **Trade-offs:** The backend and local database remain runtime dependencies (C-14).
- **Status:** APPROVED
- **Related requirements:** Platform, content packaging, Coach fallback.

## Part B: Product-wide decisions

| ID | Area | Decision | Status |
|---|---|---|---|
| D-16 | Workflow | Feature spec, Requirements-first | APPROVED |
| D-17 | Positioning | Educational app. Not a medical or ADHD diagnosis or treatment tool. Not a replacement for ustaz, ustazah or formal Islamic education | APPROVED |
| D-18 | Session design | Short sessions. General 60 to 90 second round target. Overall session length unresolved (Q-18) | APPROVED (rounds) / UNRESOLVED (session length) |
| D-19 | Content Agent | Selects cards from approved content packs. Never invents Quranic text or Arabic pronunciation | APPROVED |
| D-20 | Coach Agent | Positive encouragement, short learning feedback, session summaries. Deterministic fallback messages | APPROVED |
| D-21 | Hackathon constraints | Five-hour development window. Three-minute pitch. Live demo with backup video | APPROVED |

## Part C: New approved decisions in v3

### D-22 Approved working gameplay model
- **Decision:** How match-3 play connects to learning (resolves C-01 and Q-26).
- **Final agreed decision:** APPROVED working model:
  1. Players swap adjacent tiles.
  2. Valid matches clear themed visual tokens.
  3. The player completes a level-specific puzzle objective.
  4. The completed objective triggers an approved educational learning card.
  5. The player answers the learning question.
  6. The application awards XP and stars according to approved rules.
  - Sacred Arabic text and Quranic verses are never used as arbitrary puzzle tiles.
  - Visual tokens are original and respectful.
- **Reasoning:** Keeps the board a real puzzle and ties each level to a card, without placing sacred text in a disposable role.
- **Alternatives considered:** Quiz gating each match; alternating match-3 and quiz rounds.
- **Trade-offs:** The model puts the learning moment after the puzzle. If the token theme and objective are unrelated to the card, the game becomes the generic match-3 plus quiz that D-04 forbids (C-16). "Approved rules" for XP and stars do not exist yet (Q-30).
- **Status:** APPROVED, UNDER REVIEW. The teammate's Discover, Play, Understand, Review, Progress flow overlaps this model and places the learning concept before play (C-20, C-23).
- **Related requirements:** Gameplay, level design, card flow, rewards, art.

### D-23 Focus Agent gameplay adaptations and round rule
- **Decision:** How the Focus Agent adapts the MVP (resolves C-12 and C-13).
- **Final agreed decision:** APPROVED.
  - The MVP does not require three independent game engines.
  - The Focus Agent is deterministic.
  - It adapts the existing match-3 experience through: easier board configuration, fewer choices, simpler objectives, optional hints, optional breaks.
  - The general 60 to 90 second round target is maintained.
  - Rounds are not automatically shortened below the approved target.
  - The Focus Agent may simplify subsequent rounds or offer a break.
- **Reasoning:** Adapting one engine is realistic in five hours and keeps the child's experience consistent.
- **Alternatives considered:** A second activity type; automatic round shortening.
- **Trade-offs:** The wording "change game activity" and "shorten the next round" in D-10 is interpreted through this decision. Hints, fewer choices and simpler objectives need defined parameters (Q-39).
- **Status:** APPROVED, UNDER REVIEW. The teammate wants the Focus Agent to adjust the number of activities in a round and switch mini-game types (C-25).
- **Related requirements:** Focus Agent rules, board configuration, level objectives, break UI.

## Part C2: New approved decision in v4

### D-24 Safety and content safeguards (restated by the owner)
- **Decision:** Religious-content, child-safety and privacy safeguards.
- **Final agreed decision:** APPROVED. These are rules you stated in your previous message and are recorded here as one decision.
  1. Never generate Quranic verses, Arabic religious text or religious rulings independently.
  2. Use only traceable, checked content.
  3. Mark unverified content and audio as pending review.
  4. Never claim content was reviewed by an ustaz or ustazah unless this has actually happened.
  5. No camera or microphone behavioural monitoring.
  6. No identifiable child data is sent to external AI services.
  7. No diagnosis or medical claims.
  8. No punishment for mistakes, breaks or inactivity.
- **Reasoning:** Owner-stated rules. They extend D-08, D-09, D-10, D-12 and D-17 and are consistent with them.
- **Alternatives considered:** None. These are constraints.
- **Trade-offs:** Rule 3 allows content that is not yet reviewed to exist if it is labelled pending review. D-08 says reviewed content only. How these fit together for the demo is still open (C-10, Q-34).
- **Status:** APPROVED
- **Related requirements:** Content packs, audio, Coach and Focus Agent output, data collection, wording.

## Part D: Conflicts and overlaps

### Resolved by approved decisions

| ID | Conflict | Resolution | Status |
|---|---|---|---|
| C-01 | Match-3 versus quiz activities | D-22 working model, with the D-04 constraint. | RESOLVED (residual risk C-16) |
| C-07 | Streaks and rewards versus session limits | D-13. Session-based streaks only. | RESOLVED (session length still Q-18) |
| C-08 | Automatic adaptation versus child choice | D-10. Small changes automatic, significant changes user-controlled. | RESOLVED (who the user is: Q-27) |
| C-11 | Iqra letters versus unresolved audio | D-09 rule. Without approved audio, pronunciation stays locked or non-playable. Iqra is limited in D-02. | RESOLVED (availability still open) |
| C-12 | "Change game activity" versus one mechanic | D-23. Adaptations of the existing match-3. | RESOLVED |
| C-13 | "Shorten round" versus 60 to 90 second rounds | D-23. No automatic shortening below the target. | RESOLVED |

### Partly resolved or proposed

#### C-02 Educational content versus puzzle objectives
- **Issue:** Puzzle speed could earn rewards instead of learning.
- **Position:** D-22 ties each level to an educational card. How XP and stars weigh puzzle completion versus the card answer is not decided.
- **Recommendation (PROPOSED):** stars reflect the card answer and not puzzle speed.
- **Status:** PARTLY RESOLVED (Q-30)

#### C-03 Content Agent versus Focus Agent
- **Issue:** Both influence what the child sees. D-23 lets the Focus Agent simplify objectives and reduce choices.
- **Recommendation (PROPOSED):** the Content Agent owns which card is shown. The Focus Agent owns board configuration and sends constraints.
- **Status:** PROPOSED

#### C-04 Focus Agent decisions versus Coach Agent messages
- **Issue:** Both can speak to the child about a break or an adaptation.
- **Recommendation (PROPOSED):** the Focus Agent decides, and the Coach Agent's deterministic messages word it. The Coach never changes gameplay.
- **Status:** PROPOSED

#### C-05 Rukun Islam Solat versus the Rukun Solat world
- **Recommendation (PROPOSED):** the World 1 Solat level is a short introduction. Rukun Solat and Bacaan Solat are locked previews and may reuse cards later.
- **Status:** PROPOSED

#### C-06 Iqra versus Juz Amma and Full Quran
- **Recommendation (PROPOSED):** Iqra is recommended but not required before the Quran Journey. Both are previews or limited in the MVP.
- **Status:** PROPOSED

### Open conflicts

#### C-09 Five-hour window versus approved MVP
- **Issue:** The recalculated estimate (see `mvp-scope.md`) is 370 minutes against 300 available before cuts. After all recommended cuts it equals the available time exactly, with no estimation buffer.
- **Options:** (a) Accept the cuts and the risk. (b) Reduce Rukun Islam below five levels, which changes an approved scope. (c) Extend the time.
- **Recommendation (PROPOSED):** (a) with the ordered cut lines, and decide on (b) early if progress falls behind.
- **Status:** UNRESOLVED

#### C-10 "Approved content packs" versus no appointed reviewer
- **Issue:** Cards need a review status and can never be falsely labelled reviewed. With no reviewer, cards cannot be reviewed.
- **Options:** (a) The owner appoints a reviewer and approves sources before the demo. (b) Demo cards carry an honest "pending review" status and are shown as demo content. (c) Limit the demo to cards already reviewed elsewhere.
- **Recommendation (PROPOSED):** (a), with (b) only if the owner explicitly approves it, because it shows unreviewed content to children.
- **Status:** UNRESOLVED (Q-07, Q-34)

#### C-14 Demo dependencies
- **Issue:** The LLM no longer blocks the core game (D-07, D-15). The demo still depends on Docker and a running local PostgreSQL and backend.
- **Recommendation (PROPOSED):** a seeded demo player, a reset script, a backup video and a rehearsed recovery path.
- **Status:** PARTLY RESOLVED (LLM part). UNRESOLVED (venue and machine part; Q-31)

#### C-15 Session streaks versus in-game combos
- **Recommendation (PROPOSED):** cascades are a board mechanic with no persistent reward. Streaks reward learning in the session.
- **Status:** PROPOSED (Q-30)

### New conflicts in v3

#### C-16 Puzzle-then-card sequence versus the D-04 "no unrelated quiz" rule
- **Issue:** D-22 triggers the card after the puzzle. If the tokens and objective have nothing to do with the card, the result is the generic match-3 plus quiz that D-04 forbids.
- **Options:** (a) Each level declares a thematic link (token theme and objective wording tied to the card topic). (b) Accept a loose link. (c) Test with a teacher.
- **Recommendation (PROPOSED):** (a). Each level's token theme and objective must refer to its card's topic, for example collecting tokens that represent items of the topic.
- **Status:** PROPOSED (Q-32)

#### C-17 Server-side player data versus unresolved privacy policy
- **Issue:** D-06 stores progress, XP and events in a server database while consent, retention, deletion and the privacy policy are open.
- **Recommendation (PROPOSED):** pseudonymous demo players only, no personal fields, and no real children's data until the policy exists.
- **Status:** PROPOSED (Q-14)

#### C-18 Adult view missing from the MUST list versus product purpose
- **Issue:** The brief says parents and teachers review progress. The v3 MUST list has no adult view.
- **Recommendation (PROPOSED):** classify a basic adult progress view and a template session summary as SHOULD HAVE, and show it in the pitch only if built.
- **Status:** PROPOSED (Q-38)

#### C-19 Deterministic agents versus the "AI agents" positioning
- **Issue:** The Focus Agent is deterministic, the Content Agent selects from packs and the Coach Agent has deterministic fallbacks. Describing all three as AI in the pitch could overstate what the demo does.
- **Recommendation (PROPOSED):** describe each agent by what it actually does, and say where an LLM is used, if at all (Q-36).
- **Status:** PROPOSED

## Part E: Audit trail

- No `requirements.md`, design, code, migration, Docker Compose file or scaffolding exists.
- The four documents in `docs/` are the only files created.
- The v3 MVP replaces the v2 composition (full Rukun Iman and initial Iqra 1 letters). This narrowing was stated by the owner in the v3 message.
- Nebius is PROPOSED because the owner stated the intention, and provider approval remains UNRESOLVED.

## Part F: Teammate proposals (all PROPOSED, none approved)

Source: the teammate's "ADDITIONAL REQUIREMENTS: FOKUS QUEST" document, section numbers in brackets. "Compatible" means it does not contradict any approved decision. "Extends" means it adds something new without contradicting. "Conflict" points to Part G.

| ID | Proposal (teammate section) | Relation to approved decisions | Status |
|---|---|---|---|
| TP-01 | Adventure-game concept: exploration, discovery, original visual identity, world map, themed environments, interconnected levels, unlockable regions, rewarding transitions [1] | Extends D-04 and D-14. Supports the D-04 rule against a generic match-3 game with unrelated quizzes. | PROPOSED (teammate) |
| TP-02 | Illustrated, interactive world map as the main interface [2] | Extends. New. | PROPOSED (teammate) |
| TP-03 | Two interconnected journeys. Players may start either one without finishing the other [2] | Conflict with D-03 progression and Q-17 (C-21). | PROPOSED (teammate) |
| TP-04 | Journey A, Islamic Studies, six worlds: Faith Village, Prayer Garden, Ramadan Valley, Eid Village, Hajj Journey, Kindness Kingdom [2] | Conflict with D-02 and D-03 (C-21, C-22). | PROPOSED (teammate) |
| TP-05 | Journey B, Quran Reading, five worlds: Letter Island, Sound Forest, Reading Mountain, Juz Amma Garden, Quran Journey [2] | Conflict with D-03 (C-21). | PROPOSED (teammate) |
| TP-06 | Each world has a distinct environment, palette, visual elements and theme [2] | Extends. Cost risk (C-30). | PROPOSED (teammate) |
| TP-07 | Undiscovered worlds are covered by clouds. Completing required milestones shows a positive message, parts the clouds, reveals the next environment, unlocks its first level and updates the map. The cloud reveal is a signature feature [3] | Extends D-03. "Required milestones" are undefined (Q-17). | PROPOSED (teammate) |
| TP-08 | Avoid excessive animation, flashing and sudden loud sounds. Animations can be skipped or reduced [3] | Extends D-14. | PROPOSED (teammate) |
| TP-09 | About three to five short levels per world [4] | Compatible with D-02 (five levels). | PROPOSED (teammate) |
| TP-10 | Every level follows Discover, Play, Understand, Review, Progress [4] | Conflict with D-22 (C-23). | PROPOSED (teammate) |
| TP-11 | A wrong answer never costs lives, XP or earned progress [4, 8] | Compatible with D-13 and D-24. | PROPOSED (teammate) |
| TP-12 | Faith Village example: five levels covering the Five Pillars of Islam and the Six Pillars of Faith (discover, match, challenge) [4] | Conflict with D-02 (C-22). | PROPOSED (teammate) |
| TP-13 | Seven reusable mini-game types: Quick Tap, Match the Pair, Sort into Groups, Sequence Puzzle, Listen and Identify, Scenario Challenge, Interactive Activities [5] | Conflict with D-04 and D-23 (C-20). | PROPOSED (teammate) |
| TP-14 | MVP priority: Quick Tap, Match the Pair, Listen and Identify. The rest after core gameplay works [5, 10] | Conflict with D-04, D-22, D-23 (C-20). Listen needs verified audio (C-28). | PROPOSED (teammate) |
| TP-15 | ADHD-friendly design: illustrated environments, large targets, rounded buttons, accessible type, one primary task per screen, minimal instructions, optional audio instructions, gentle animation, clear feedback, short rounds, progress indicators without countdowns, optional movement and rest breaks, reduced-motion and sound controls [6] | Compatible with D-10, D-14 and D-18. Optional audio instructions need a decision (C-28). | PROPOSED (teammate) |
| TP-16 | No competitive leaderboards, punishment-based rewards or pressure to continue a session [6] | Compatible with D-13 and D-24. "No leaderboards" is new. | PROPOSED (teammate) |
| TP-17 | Content Agent: select activities from the checked content pack, break objectives into short activities, map activities to worlds and levels, never generate or modify Arabic religious text, verses or rulings [7] | Compatible with D-19 and D-24. Extends with the mapping duty. | PROPOSED (teammate) |
| TP-18 | Focus Agent: observe response time, consecutive incorrect answers and inactivity. Adjust the number of activities in a round. Switch mini-game types. Reduce or adjust difficulty. Offer optional breaks. Resume without penalty [7] | Conflict with D-23 (C-25). | PROPOSED (teammate) |
| TP-19 | Rules-based Focus Agent first. An LLM may write a simple explanation of an adaptation and cannot override safety and content rules [7] | Compatible with D-07 and D-23 if the LLM stays optional and non-identifying. Extends. | PROPOSED (teammate) |
| TP-20 | Coach Agent: short positive encouragement, celebrate effort, explain mistakes without negative language, factual summaries for parents and educators, no medical or psychological assessment [7] | Compatible with D-20. "Explain mistakes" carries a content risk (C-27). | PROPOSED (teammate) |
| TP-21 | Rewards: XP, level completion stars, world completion achievements, personal learning milestones, visual progress tracking, cloud reveal rewards [8] | Conflict with D-13 (C-26). | PROPOSED (teammate) |
| TP-22 | Rewards represent educational progress and effort, not devotion, faith, piety or spiritual merit [8] | Extends. New boundary. | PROPOSED (teammate) |
| TP-23 | No loss of rewards or progress for breaks or mistakes [8] | Compatible with D-13 and D-24. | PROPOSED (teammate) |
| TP-24 | Optional parent or educator dashboard "if time permits": completed levels, topics explored, questions answered, concepts needing practice, session duration, breaks taken, Focus Agent adaptations [9] | Compatible with D-11 and my C-18 classification (SHOULD HAVE). | PROPOSED (teammate) |
| TP-25 | Collect only necessary data. No cameras or microphones for behavioural monitoring. No identifiable child data to external AI [9] | Compatible with D-12 and D-24. | PROPOSED (teammate) |
| TP-26 | MVP list: original branding, interactive map, two journeys, locked and unlocked worlds, Faith Village with playable Rukun Islam and Rukun Iman, Letter Island with introductory letter recognition, at least three mini-games, rules-based adaptation, XP and stars, working cloud reveal, local persistence, responsive mobile and desktop, locked previews for the rest [10] | Conflict with D-02, D-05 priority and D-06 (C-22, C-24, C-29, C-31). | PROPOSED (teammate) |
| TP-27 | Do not prioritise authentication, multiplayer, complex databases, advanced speech recognition or full learning modules [10] | Conflict with D-06 on "complex databases" (C-24). Consistent with D-11 (no login for the MVP is PROPOSED). | PROPOSED (teammate) |
| TP-28 | Stack: React, TypeScript, Vite, Tailwind CSS, Framer Motion, JSON content packs, LocalStorage, rules-based engine, optional LLM [11] | Compatible with D-05. Conflict with D-06 on LocalStorage (C-24). | PROPOSED (teammate) |
| TP-29 | Original illustrations and assets, not copied from proprietary games [11] | Compatible with D-04. | PROPOSED (teammate) |
| TP-30 | The game works when the AI service or internet is unavailable [11] | Compatible with D-07 and D-15. | PROPOSED (teammate) |
| TP-31 | End-to-end journey: open map, select journey, enter an unlocked world, complete a level, get feedback and rewards, see an adaptation, unlock the next level or world, return to the map with progress kept [12] | Extends. Becomes the demo acceptance path. | PROPOSED (teammate) |
| TP-32 | Test navigation, mini-games, progression, audio controls and responsive layouts before submission [12] | Extends. | PROPOSED (teammate) |
| TP-33 | README and pitch distinguish implemented from planned features [12] | Extends. | PROPOSED (teammate) |
| TP-34 | Religious content and Arabic audio are traceable to checked sources. Unverified content is marked pending review [12] | Compatible with D-08, D-09, D-24. | PROPOSED (teammate) |
| TP-35 | Present as an inclusive educational game, not a medical treatment, therapy or ADHD diagnostic tool [12] | Compatible with D-17. Wording risk (C-32). | PROPOSED (teammate) |
| TP-36 | Vision: a genuine adventure game designed around the learning needs of children with ADHD, not a quiz with decorative gamification [Final vision] | Compatible with D-04's rule. Wording risk (C-32). | PROPOSED (teammate) |
| TP-37 | Retain every original objective, audience, learning path, adaptive mechanism, agent, content-accuracy requirement and hackathon constraint [intro] | Compatible. This register keeps all of them. | PROPOSED (teammate) |

## Part G: New conflicts (v4)

Each conflict names the approved decision it touches. Nothing here changes an approved decision. Time figures come from `mvp-scope.md`.

### C-20 Tile-swap match-3 versus the three priority mini-games
- **Issue:** D-04, D-22 and D-23 make a true tile-swap match-3 the core of play, and your original brief asks for match-3-inspired gameplay. The teammate's MVP names Quick Tap, Match the Pair and Listen and Identify, and never mentions a match-3 board. "Match the Pair" is a pair-matching mini-game, not match-3.
- **Options:**
  - (a) Keep tile-swap as the only Play mechanic. The teammate's mini-game set is deferred.
  - (b) For the MVP, build the teammate's three priority mini-games. Tile-swap becomes a post-MVP mini-game type. D-04 stays in the register as the intended full-product mechanic.
  - (c) Hybrid: tile-swap plus Quick Tap and Match the Pair. Listen and Identify waits.
  - (d) All four.
- **Effect on time:** (b) about 275 build minutes before cuts, 255 after. (c) about 336, still 316 after cuts, 61 minutes over the window. (d) is larger still. See `mvp-scope.md`.
- **Dependency:** Listen and Identify needs verified Arabic audio, which does not exist yet (D-09, C-28). Without it, option (b) has only two playable types, short of the teammate's "at least three". A third cheap type, such as Sort into Groups, would need your approval because it is not in the priority list.
- **Recommendation (PROPOSED):** (b), with a contingency third type if audio is not verified. Reason: (c) and (d) do not fit in five hours, and the product keeps its match-3 identity in the roadmap. This changes an approved decision for the MVP, so it needs your explicit approval.
- **Status:** CONFLICT, requires approval (A-01)

### C-21 Two journeys and eleven worlds versus the six-world structure
- **Issue:** D-03 approves six worlds. The teammate proposes eleven worlds in two independent journeys. Every original learning topic is kept, but the grouping changes and four content areas are new.
- **Mapping (original brief and D-03 to teammate):**

| Approved world (D-03) | Teammate world |
|---|---|
| Rukun Islam (Syahadah, Solat, Zakat, Puasa, Haji) | Faith Village (with Rukun Iman). Puasa, Zakat and Haji topics also appear in Ramadan Valley, Eid Village and Hajj Journey. |
| Rukun Iman | Faith Village |
| Rukun Solat | Prayer Garden |
| Bacaan Solat | Prayer Garden |
| Iqra (Iqra 1 to 6) | Letter Island (Iqra 1), Sound Forest (Iqra 2 to 3), Reading Mountain (Iqra 4 to 6) |
| Quran Journey (Juz Amma, full Quran) | Juz Amma Garden, Quran Journey |
| (not in the brief) | Wuduk (in Prayer Garden), Ramadan Valley practices, Eid Village and Hari Raya, Umrah (in Hajj Journey), Kindness Kingdom (manners and values) |

- **Notes:** Two worlds become one (Rukun Islam and Rukun Iman), two become one (Rukun Solat and Bacaan Solat), one becomes three (Iqra), one becomes two (Quran). Wuduk, Hari Raya, Umrah and Islamic manners are content areas the brief did not list. Journey independence also needs a rule for how worlds unlock inside a journey (Q-17).
- **Options:** (a) Adopt the eleven-world structure as a refinement of D-03, with the mapping above, so that no original topic is lost. (b) Keep six worlds. (c) Use the eleven worlds for the map and previews only, and keep D-03 for content planning.
- **Recommendation (PROPOSED):** (a). Only Faith Village and Letter Island would be playable in the MVP, and the rest are locked previews whose descriptions must not state religious content that is unverified.
- **Status:** CONFLICT, requires approval (A-02)

### C-22 Approved MVP scope versus the teammate's MVP list
- **Issue:** D-02 (approved) and TP-26 describe different MVPs.

| Item | D-02 (approved) | Teammate (TP-26, TP-12) |
|---|---|---|
| Rukun Islam | World with five levels, one per topic | Part of Faith Village. Levels cover the Five Pillars overview, then match. |
| Rukun Iman | One functional demonstration level | Playable, with Discover and Match levels for the Six Pillars of Faith. |
| Iqra 1 | Preview, or a small playable selection only with verified content and audio | Letter Island with introductory letter recognition, as a MUST. |
| Other worlds | Locked previews | Locked previews |
| Map | Not specified | Illustrated interactive map with two journeys and cloud reveal |

- **Options:** (a) Keep D-02. (b) Adopt the teammate's list. (c) Faith Village with five levels in the teammate's structure and Letter Island with one level, playable only if a verified letter source exists.
- **Recommendation (PROPOSED):** (c). Letter recognition by sight does not need audio. It does need an approved source for the letter forms (Q-08).
- **Status:** CONFLICT, requires approval (A-03)

### C-23 Five-stage level flow versus the D-22 gameplay model
- **Issue:** D-22 is swap, clear, objective, learning card, answer, reward. TP-10 is Discover, Play, Understand, Review, Progress.

| Teammate stage | D-22 equivalent | Gap |
|---|---|---|
| Discover (introduce a concept) | None. In D-22 the card appears after the puzzle. | Order differs. |
| Play (a mini-game) | Steps 1 to 3 (swap, clear, objective) | Play is a mini-game, not necessarily a match-3 board. |
| Understand (immediate feedback) | Steps 4 and 5 (card and answer) | Feedback copy must be pre-written and checked (C-27). |
| Review (revisit what was not understood) | None | New stage. |
| Progress (unlock next activity) | Step 6 (XP and stars) | Adds unlocking and the cloud reveal. |

- **Options:** (a) Use the five stages as the level wrapper. D-22 survives as the model for a tile-swap Play stage if that mechanic is in the MVP. (b) Keep D-22 only. (c) Replace D-22.
- **Recommendation (PROPOSED):** (a). It also answers the D-04 concern about match-3 with unrelated quizzes, because the concept is introduced first.
- **Status:** CONFLICT, requires approval (A-04)

### C-24 PostgreSQL and backend versus LocalStorage-first
- **Issue:** D-06 approves PostgreSQL behind a thin backend. The teammate proposes LocalStorage for progress and says not to prioritise complex databases.
- **Options:**
  - (a) Keep D-06 for the MVP. About 45 minutes more build time. Needs Docker and a running backend in the live demo. Player data sits on a server while the privacy policy is open (C-17).
  - (b) LocalStorage-first for the MVP, with no backend or database. D-06 stays as the approved target architecture after the MVP. Saves about 45 minutes. Removes the Docker dependency. Child data stays on the device. Costs: no cross-device parent view, and data is lost if browser storage is cleared. An LLM could not be called safely from the browser, so any LLM feature waits.
  - (c) LocalStorage plus a small backend for an LLM proxy only. Keeps part of the backend cost.
- **Recommendation (PROPOSED):** (b). It fits the five-hour limit and the privacy position. It overrides D-06 for the MVP, so it needs your explicit approval. I am not treating D-06 as superseded.
- **Status:** CONFLICT, requires approval (A-05)

### C-25 Expanded Focus Agent versus existing boundaries
- **Issue:** TP-18 and TP-19 against D-10 and D-23.

| Teammate duty | Existing position | Conflict |
|---|---|---|
| Observe response time, consecutive incorrect answers, inactivity | D-10 | None |
| Reduce or adjust difficulty | D-10, D-23 | None |
| Offer optional breaks | D-10, D-23 | None |
| Resume without penalty | D-10 (gentle, non-punitive), D-24 | None |
| Adjust the number of activities within a round | D-23 forbids automatically shortening rounds below the 60 to 90 second target | Yes. Fewer activities in the current round shortens it. |
| Switch between mini-game types | D-10 lists "change game activity". D-23 says adapt the existing match-3 and does not require several engines. | Yes, with D-23 only. |
| LLM explains an adaptation | D-07: LLM is optional, no identifiable data, deterministic core | Compatible only if non-identifying and optional |
| Expanded duties versus boundaries | No diagnosis, no mental-state claims, no camera or microphone | None, provided the teammate's own limits apply |

- **Options:** (a) Allow changing the activity count only for later rounds. Allow switching among the implemented mini-game types. Keep the LLM explanation out of the MVP. (b) Allow in-round reduction down to a stated floor. (c) Keep D-23 unchanged.
- **Recommendation (PROPOSED):** (a). It preserves the D-23 round rule and uses D-10's original wording. D-23's reference to "easier board configuration" would then be read as "easier configuration of the current activity". Needs your approval because it re-reads D-23.
- **Status:** CONFLICT, requires approval (A-06)

### C-26 Reward proposals versus D-13
- **Issue:** D-13: XP, stars and session streaks MUST, badges SHOULD, advanced achievements FUTURE. TP-21: XP, stars, world completion achievements, personal milestones, visual progress and cloud reveal rewards. It does not mention streaks or badges.
- **Options:** (a) Keep D-13. Treat the cloud reveal as the world-completion reward. Personal milestones become SHOULD or FUTURE until defined. (b) Adopt TP-21 and drop streaks. (c) Add everything.
- **Recommendation (PROPOSED):** (a). Session streaks cost about 8 minutes, so dropping them is your call if time runs short. TP-16 (no leaderboards) and TP-22 (rewards reflect effort, not piety) are recommended as additions to the boundaries.
- **Status:** CONFLICT, requires approval (A-07)

### C-27 New content areas and "explain mistakes" versus content safeguards
- **Issue:** The Understand and Review stages and the Coach Agent's "explain mistakes" need explanatory text. Explanations are religious content. They cannot be written by an LLM (D-24 rule 1). New areas (Wuduk, Hari Raya, Umrah, manners) have no sources yet.
- **Recommendation (PROPOSED):** Explanation and feedback text is authored in the content pack, with a source and review status like any card. The Coach Agent may only choose among the pre-written texts. New content areas are locked previews in the MVP with no religious claims in their descriptions.
- **Status:** PROPOSED (A-08)

### C-28 Audio: Listen and Identify and optional audio instructions
- **Issue:** D-09 and D-24 require approved recorded audio for any Arabic pronunciation. No audio is verified. TP-14 makes Listen and Identify a priority and TP-15 asks for optional audio instructions.
- **Distinction (PROPOSED):** Arabic pronunciation audio is covered by D-09. Non-Arabic spoken instructions are a different matter, and the owner has not decided how they are produced (recorded, or browser speech synthesis).
- **Options:** (a) Listen and Identify is built, and it is playable only when verified audio exists. Otherwise it stays a non-playable preview. (b) Remove it from the MVP. (c) Use synthesised Arabic audio. This option is excluded by D-09 and D-24.
- **Recommendation (PROPOSED):** (a). Defer optional audio instructions to after the MVP. Provide a sound-effects toggle only.
- **Status:** CONFLICT, requires approval (A-08)

### C-29 Combined scope versus the five-hour window
- **Issue:** The combined requirements are far larger than five hours. See `mvp-scope.md`.
- **Result:** Of the five scenarios, only the "teammate priority set with LocalStorage" fits, and only after cuts and with no slack (255 build minutes against 255 available). Any scenario that keeps tile-swap, PostgreSQL, or both, does not fit.
- **Recommendation (PROPOSED):** Approve the cut package in `mvp-scope.md` and the stretch list. I am not claiming that all requirements are achievable.
- **Status:** CONFLICT, requires approval (A-09)

### C-30 "Visually polished" original art versus time
- **Issue:** TP-06 and TP-26 ask for an illustrated map, distinct environments and palettes for each world, and polish. The estimate has about 10 to 15 minutes for art.
- **Recommendation (PROPOSED):** Define "polished" as a coherent original style using SVG and CSS, one colour theme per world, simple original tokens, and a layered map. Hand-drawn illustration per world is future work. Who makes the art is still open (Q-20, Q-48).
- **Status:** PROPOSED (A-10)

### C-31 Platform priority wording
- **Issue:** D-05 prioritises desktop and tablet for the demo with responsive mobile layouts. TP-26 says responsive mobile and desktop and does not mention tablet.
- **Recommendation (PROPOSED):** Keep D-05. The demo targets desktop and tablet, and the layout also works on phones. No change is needed.
- **Status:** PROPOSED (A-11)

### C-32 "ADHD-friendly" and "designed around children with ADHD" versus no-claims rules
- **Issue:** D-17 and D-24 forbid diagnosis and medical claims. TP-15, TP-35 and TP-36 use "ADHD-friendly" and "designed around the learning needs of children with ADHD".
- **Recommendation (PROPOSED):** Allow wording such as "designed with focus-friendly learning principles", with no claim of benefit, treatment or measurement. The pitch wording needs your approval.
- **Status:** PROPOSED (A-12)

## Part H: Conflict and approval summary

Nothing below is approved until you say so. "Recommended" is my recommendation, not a decision.

| Item | Decision needed | Conflict | Recommended | Effect if rejected |
|---|---|---|---|---|
| A-01 | Core Play mechanic for the MVP | C-20 | Option (b): the three priority mini-games, tile-swap deferred, with a contingency third type if audio is not verified | Option (c) or (d) does not fit in five hours |
| A-02 | Adopt the eleven-world, two-journey structure | C-21 | Option (a), with the mapping table | D-03 stays. The map shows six worlds. |
| A-03 | MVP content scope (Faith Village, Letter Island) | C-22 | Option (c) | D-02 stays |
| A-04 | Use the five-stage level flow | C-23 | Option (a) | D-22 stays |
| A-05 | LocalStorage-first MVP instead of PostgreSQL and a backend | C-24 | Option (b) | D-06 stays, about 45 minutes added, Docker needed in the demo |
| A-06 | Expanded Focus Agent duties | C-25 | Option (a) | D-23 stays |
| A-07 | Reward list | C-26 | Option (a) | D-13 stays |
| A-08 | Feedback text and audio rules | C-27, C-28 | As proposed | Mistake explanations would need another source |
| A-09 | Cut package and stretch list | C-29 | As in `mvp-scope.md` | Scope exceeds the window |
| A-10 | Definition of "polished" art | C-30 | SVG and CSS original style | Art cost exceeds the estimate |
| A-11 | Platform priority | C-31 | Keep D-05 | None |
| A-12 | Pitch wording about ADHD | C-32 | Focus-friendly wording, no claims | Risk of breaching D-17 |

Previously open items that remain open: reviewer appointment and source approval (D-08), audio availability and Quran edition (D-09), privacy, consent, retention, deletion and the privacy policy (D-12), LLM provider approval and credentials (D-07, Nebius PROPOSED), unlock and earning rules (Q-17, Q-30), Q-34 (whether pending-review cards may be shown in the demo).

## Part I: Audit trail (v4)

- The complete teammate document was used as source material. Keywords alone were not used.
- Earlier approved decisions were not removed or rewritten. Eight are marked UNDER REVIEW.
- Six status or attribution corrections are listed in "Status corrections".
- D-24 is new and records rules you stated yourself.
- No `requirements.md`, design, code, package, Docker Compose file or scaffolding exists.

## Approval

Owner approval of this register: PENDING. See Part H for the items that need a decision.
