# Fokus Quest: MVP Scope

Status: DRAFT v4. Section A is the approved v3 scope, kept as history. Section B records the teammate's MVP proposal. Section C compares them. Section D recalculates the five-hour estimate. Section E is a recommended scope and build order. Everything in B and E is PROPOSED and needs your approval (A-01 to A-12 in the register).

## Section 00: Status after the codebase audit (v6)

The v5 MVP below is now the **prototype baseline**, not a finished product. The confirmed direction is a full stack (React frontend, Node.js API, PostgreSQL, Docker Compose) with offline play and eventual sync. Scope, checkpoints CP1 to CP7, backlog and acceptance criteria are in `docs/codebase-audit.md`. Nothing in Section 0 has been removed; the plan builds on it.

## Section 0: Final implemented MVP (v5, freeze)

This section describes what was built. Sections A to E below are kept as planning history and are superseded where they differ.

### Built

- Two journeys and eleven worlds on an interactive map (A-02).
- Faith Village: five levels.
  1. Discover the Five Pillars of Islam (Quick Tap).
  2. Match the Pillars of Islam (Match the Pair).
  3. Discover the Six Pillars of Faith (Quick Tap).
  4. Match the Pillars of Faith (Match the Pair).
  5. Faith Knowledge Challenge (Sort into Groups).
- Every level follows Discover, Play, Understand, Review, Progress.
- XP, stars, a session streak, ordered level unlocking and LocalStorage persistence. The values are implementation choices, listed in Part 0 of the register.
- Deterministic Content, Focus and Coach agents. No network calls.
- Cloud reveal of Prayer Garden after level 5, with a skip button and reduced-motion support.
- Settings (reduced motion, soft sounds, reset progress) and a factual session summary.
- Original SVG and CSS art. Responsive layout.
- Every content card labelled "Demo content — pending review".

### Previews only

Letter Island (preview from the start), Prayer Garden (preview after the reveal), and the other nine worlds, which are clouded and labelled "Locked".

### Deferred

See Part 0 of the register.

### Delivery note

The five-hour plan was replaced by the owner's two-hour delivery rule. The cut package in Section D was not used as written.

## Confirmed context (APPROVED)

- Five-hour development window, three-minute finalist pitch, live demo with a backup video (D-21).
- Responsive web application, desktop and tablet first (D-05).
- Three distinct agents: Content, Focus (deterministic) and Coach (deterministic fallback messages) (D-07, D-19, D-20, D-23).
- The core game works without an external LLM (D-07).
- Content has source metadata and a review status. Content is never falsely labelled reviewed (D-08, D-24).
- No LLM-generated Arabic or Quranic content. Arabic audio only from approved recordings (D-09, D-24).
- 60 to 90 second round target (D-18, D-23).
- Educational tool, not a diagnosis or treatment application (D-17).
- Safeguards in D-24: no camera or microphone behavioural monitoring, no identifiable child data to external AI, no diagnosis or medical claims, no punishment for mistakes, breaks or inactivity.

## Product vision (preserved in full)

Six learning paths (Rukun Islam, Rukun Iman, Rukun Solat, Bacaan Solat, Iqra, Quran Journey) taught through short, adaptive sessions, with XP, stars, badges and achievements, and progress review for parents and teachers. The teammate's adventure framing and eleven-world map are proposed as a refinement of this vision (C-21), not a replacement.

## Section A: Approved v3 scope (retained, UNDER REVIEW)

Where a row conflicts with a teammate proposal, the conflict is named. The approved decision stays in force until you decide.

### MUST HAVE (APPROVED, D-02, D-13)

| # | Feature | Review |
|---|---|---|
| M1 | Rukun Islam world with five levels | C-22 |
| M2 | Rukun Iman world with one functional demonstration level | C-22 |
| M3 | True tile-swap match-3 engine | C-20 |
| M4 | Level-specific puzzle objectives with themed tokens | C-20, C-23 |
| M5 | Educational learning cards | C-23 |
| M6 | Content Agent using approved content packs | None |
| M7 | Deterministic Focus Agent | C-25 |
| M8 | Coach Agent with reliable fallback messages | None |
| M9 | XP, stars and level progression | None |
| M10 | Session-based rewards, including session-based streaks | C-26 |
| M11 | Responsive web interface | C-31 |
| M12 | Locked previews of Rukun Solat, Bacaan Solat, Iqra 2 to 6, Juz Amma and the Full Quran Journey (APPROVED, D-02, D-03) | C-21 |

### Items I had listed under the approved heading that were not in your MUST list (correction v4)

| # | Feature | Real status |
|---|---|---|
| X1 | Persistence through a backend API and PostgreSQL | Follows from D-06 (approved architecture). Whether it is in the MVP is open, see C-24. |
| X2 | Product disclaimer and wording rules | Follows from D-17. Not in your MUST list, so classified PROPOSED. |

### LIMITED (APPROVED, D-02)

- Iqra 1 preview, or a small playable selection only if verified content and approved audio exist.

### SHOULD HAVE and FUTURE (APPROVED classification, D-13, D-15)

- Badges: SHOULD HAVE. Advanced achievements: FUTURE. Offline gameplay: FUTURE.
- PROPOSED (mine): basic adult progress view and template session summary as SHOULD HAVE. The teammate also says "if time permits" (TP-24).

## Section B: Teammate MVP proposal (PROPOSED, TP-26)

1. Original Fokus Quest branding.
2. Interactive illustrated adventure map.
3. Two learning journeys.
4. Locked and unlocked worlds.
5. Faith Village with playable Rukun Islam and Rukun Iman activities.
6. Letter Island with introductory Arabic letter recognition.
7. At least three reusable mini-game types (priority: Quick Tap, Match the Pair, Listen and Identify).
8. Rules-based adaptive gameplay.
9. XP, stars and progress tracking.
10. Working cloud reveal animation.
11. Local progress persistence (LocalStorage).
12. Responsive mobile and desktop layouts.
13. All remaining worlds as locked previews.

Also proposed in the teammate document and relevant to scope:
- Five-stage level flow: Discover, Play, Understand, Review, Progress.
- Reduced-motion and sound controls, one task per screen, optional breaks.
- An end-to-end journey: open map, choose a journey, enter an unlocked world, finish a level, get feedback and rewards, see an adaptation, unlock the next level or world, return to the map with progress kept.
- Testing of navigation, mini-games, progression, audio controls and responsive layouts.
- A README and pitch that separate implemented features from planned ones.
- Optional parent or educator dashboard, only if time permits.
- Not a priority: authentication, multiplayer, complex databases, advanced speech recognition, full learning modules.

## Section C: Comparison

| Area | Approved (v3) | Teammate | Conflict |
|---|---|---|---|
| Core Play | True tile-swap match-3 | Quick Tap, Match the Pair, Listen and Identify | C-20 |
| Worlds | Six, with previews of the rest | Eleven in two journeys, with previews of the rest | C-21 |
| Playable content | Rukun Islam (5 levels), Rukun Iman (1 level), Iqra 1 limited | Faith Village (Islam and Iman), Letter Island (MUST) | C-22 |
| Level flow | Swap, clear, objective, card, answer, reward | Discover, Play, Understand, Review, Progress | C-23 |
| Persistence | PostgreSQL behind a backend | LocalStorage | C-24 |
| Focus Agent | Small automatic adaptations, no automatic round shortening | Activity count, switch mini-games, LLM explanation | C-25 |
| Rewards | XP, stars, streaks MUST. Badges SHOULD. Achievements FUTURE | XP, stars, world achievements, milestones, cloud reveal rewards | C-26 |
| Platform | Desktop and tablet first, mobile responsive | Mobile and desktop | C-31 |
| Map and cloud reveal | Not specified | Signature feature | New |
| Adult dashboard | Purpose approved, MVP position open | If time permits | Aligned (C-18) |

## Section D: Five-hour feasibility, recalculated

**Verdict: the combined requirements do not fit in five hours.** One scenario fits on paper, after cuts, with no estimation buffer. I am not claiming that all features are achievable.

### Time budget

| Item | Minutes |
|---|---|
| Total window | 300 |
| Reserve for integration, testing and demo recovery (at least 30 required) | 30 |
| Backup video and pitch rehearsal (assumed inside the window, Q-37) | 15 |
| Available for building | 255 |

### Estimate by work item (analyst estimate, not a commitment)

These are estimates for one small team working steadily. Calibrate them against your team's real speed.

| Work item | Minutes |
|---|---|
| Setup: Vite, React, TypeScript, Tailwind, Framer Motion, structure | 20 |
| Content pack schema, validation, review-status labels, Content Agent mapping | 15 |
| Content authoring: Faith Village (five levels) and Letter Island (two levels). Excludes sourcing and review. | 33 |
| Level flow (Discover, Play, Understand, Review, Progress) with a simple Review re-queue | 25 |
| Quick Tap | 12 |
| Match the Pair | 15 |
| Listen and Identify (needs verified audio) | 12 |
| Tile-swap engine, UI and integration as a level activity | 73 |
| Focus Agent rules and adaptations, including resume | 25 |
| Coach fallback messages, mistake feedback, summary template | 10 |
| XP, stars, progression, unlocking and LocalStorage persistence | 20 |
| Session-based streak | 8 |
| World map: two journeys, eleven world nodes, locked and unlocked states | 30 |
| Cloud reveal animation, with skip and reduced motion | 15 |
| Original branding and art | 15 |
| Responsive layout and accessibility controls | 10 |
| Break UI | 5 |
| README (implemented versus planned) | 5 |
| Backend, Docker Compose PostgreSQL, schema and API (D-06), net of LocalStorage | 45 |
| Parent or educator dashboard | 25 |
| Optional LLM integration (needs a proxy) | 20 |

### Scenarios

| Scenario | Includes | Build minutes | Plus 45 reserve and video | Over (+) or under (-) 300 |
|---|---|---|---|---|
| 1. Teammate priority set | Three mini-games, no tile-swap, LocalStorage, map, cloud reveal, five-stage flow | 275 | 320 | +20 |
| 1 after cuts | Same, with the cuts below | 255 | 300 | 0 (no slack) |
| 2. Hybrid | Tile-swap, Quick Tap, Match the Pair, LocalStorage | 336 | 381 | +81 |
| 2 after cuts | Same cuts | 316 | 361 | +61 |
| 3. Scenario 1 with D-06 | Adds PostgreSQL and backend | 320 | 365 | +65 |
| 3 after cuts | Same cuts | 300 | 345 | +45 |
| 4. Approved v3 scope as it stood | No map, no cloud reveal, tile-swap, PostgreSQL | 325 | 370 | +70 |
| 4 after v3 cuts | Eight cuts from v3 | 255 | 300 | 0 (no slack) |
| 5. Everything | Tile-swap, three mini-games, PostgreSQL, map, cloud reveal, five-stage flow | 393 | 438 | +138 |

Scenarios 1 to 3 are priced from the lean work-item values above (for example, Scenario 2 swaps Listen and Identify for the 73-minute tile-swap work). Scenario 4 uses the v3 estimate, which did not include the map, cloud reveal, five-stage flow or teammate art. It shows that the v3 scope also had no slack.

Not included in any scenario: content sourcing and review, audio, art beyond simple original SVG and CSS, Docker image downloads, debugging beyond the reserve, the parent dashboard (25), the optional LLM (20), badges, and any extra mini-game types.

### Cuts used in "Scenario 1 after cuts" (20 minutes)

1. Faith Village level 5 reuses level 2 and level 4 data (5 minutes).
2. Letter Island has one level (4 minutes).
3. Art is a small set of simple original SVG shapes, one palette per world (5 minutes).
4. Break UI is part of the Focus Agent screen (5 minutes).
5. README shortened (1 minute).

### Further cut lines, in order

1. Drop the parent dashboard, badges, optional LLM, extra mini-games (already excluded).
2. Drop the session streak (saves 8 minutes, but it is an approved MUST item, so you decide).
3. Drop the Focus Agent "fewer choices" and "hints" adaptations.
4. Replace the cloud reveal with a simpler fade if animation work runs long. It is the proposed signature feature, so you decide.
5. Reduce Faith Village below five levels (changes both the approved and proposed scope, so you decide).

## Section E: Recommended MVP and build order (PROPOSED)

This is Scenario 1 after cuts. It depends on A-01 (tile-swap deferred), A-05 (LocalStorage-first), A-03 (content scope) and A-04 (five-stage flow). If you reject any of those, the estimate changes and I will recalculate before anything else.

### Recommended MUST HAVE

- Original branding and a coherent original visual style.
- Interactive map with two journeys, eleven world nodes, locked and unlocked states.
- Faith Village with five short levels in the Discover, Play, Understand, Review, Progress flow (Five Pillars of Islam and Six Pillars of Faith).
- Letter Island with one introductory level, only if an approved letter source exists. Otherwise it is a locked preview.
- Quick Tap and Match the Pair. Listen and Identify only if verified audio exists. Otherwise a contingency third type needs your approval (Q-40).
- Content packs with source metadata and a review status on every card. Unverified items are marked pending review.
- Deterministic Focus Agent: activity count for later rounds, mini-game switching among implemented types, simpler configuration, optional breaks, resume without penalty.
- Coach Agent with deterministic messages.
- XP, stars, session-based streak, level and world progression, LocalStorage persistence.
- Cloud reveal animation with skip and reduced-motion support.
- Locked previews for all other worlds.
- Responsive layout (desktop and tablet first, mobile working), sound toggle, reduced-motion toggle.
- README that separates implemented from planned features.

### Recommended SHOULD HAVE (only after the end-to-end path works)

Badges. Basic adult progress view. Optional LLM-written Coach text (needs a proxy, so it may not fit). Extra mini-game types.

### FUTURE

Tile-swap match-3 (the original brief's match-3-inspired mechanic, kept in the roadmap), playable remaining worlds, Sort into Groups, Sequence Puzzle, Scenario Challenge, Interactive Activities, advanced achievements, offline play, accounts, PostgreSQL and backend, pronunciation checking, reviewer tooling.

### Build order and critical path

| Step | Work | Minutes | Cumulative |
|---|---|---|---|
| 1 | Setup, content pack schema, Content Agent mapping | 35 | 0:35 |
| 2 | Level flow state machine (five stages, Review re-queue) | 25 | 1:00 |
| 3 | Quick Tap and Match the Pair | 27 | 1:27 |
| 4 | XP, stars, progression, LocalStorage, session streak | 28 | 1:55 |
| 5 | Faith Village content (five levels) and Letter Island level | 24 | 2:19 |
| Checkpoint A | One full level playable from the first screen to progress saved. Stop and fix anything broken. | | ~2:20 |
| 6 | Deterministic Focus Agent and Coach messages | 35 | 2:54 |
| 7 | World map: two journeys, eleven nodes, locked previews | 30 | 3:24 |
| 8 | Cloud reveal animation | 15 | 3:39 |
| 9 | Listen and Identify (only if verified audio exists) | 12 | 3:51 |
| 10 | Branding and art, responsive layout, accessibility controls | 20 | 4:11 |
| 11 | README | 4 | 4:15 |
| Reserve | Integration, testing, demo recovery | 30 | 4:45 |
| Demo | Backup video and pitch rehearsal | 15 | 5:00 |

The critical path is steps 1, 2, 3, 4 and 5 (the end-to-end level), then 7 and 8 (the map and cloud reveal). Content authoring depends on the schema from step 1 and on source material from you. If checkpoint A is not reached by about 2:20, apply the further cut lines before building more.

### Mandatory implementation tasks

Setup and structure. Content pack schema and loader. Review-status labelling. Content Agent. Level flow. Two or three mini-games. Progression and persistence. Focus Agent. Coach messages. Map. Cloud reveal. Locked previews. Art and branding. Responsive layout and accessibility controls. README. End-to-end test of the teammate's journey (TP-31). Demo reset. Backup video.

### External dependencies

| Dependency | Needed for | If missing |
|---|---|---|
| Source material for Faith Village and a reviewer, or an approved pending-review policy | Content packs | Cards must be labelled pending review (D-24). Q-34 decides whether they may appear in the demo. |
| Approved source for Arabic letter forms | Letter Island | Letter Island stays a locked preview. |
| Verified recorded audio | Listen and Identify | The mini-game is non-playable. A contingency third type needs approval. |
| Original art | Branding and map | Simple original SVG and CSS. |
| Demo device and browser | Live demo | Backup video. |
| Docker and PostgreSQL | Only if D-06 is kept for the MVP | Not needed under the LocalStorage-first proposal. |
| Nebius credentials | Optional LLM text | Fallback messages only. |

### Demo failure scenarios

| Scenario | Mitigation |
|---|---|
| Browser storage is cleared or blocked (for example private mode) | A seeded demo state and a reset control. Test in the demo browser. |
| Saved progress from rehearsal confuses the demo | Reset action returns the seeded state. |
| Audio does not play (browser blocks autoplay, file missing) | Audio starts only after a tap. A visible fallback text. |
| Cloud reveal stutters on the demo device | Reduced-motion version and a skip control. |
| Mini-game logic bug (stuck state, wrong match) | Tests for each mini-game, and a "next" fallback in the level flow. |
| A card has missing source metadata or review status | Content validation before the demo. |
| Layout breaks on the projector or tablet | Test at desktop and tablet sizes beforehand. |
| Venue network fails | The core game needs no network. The LLM is not used in the core path. |
| Time overrun | Apply the cut lines in order. Protect the 30-minute reserve. |
| Pitch overstates the product | The README and pitch list implemented and planned features separately (TP-33). |
