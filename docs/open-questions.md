# Fokus Quest: Open Questions

Last updated: 2026-12-19 (v4).

Priority: P1 blocks requirements, P2 blocks design, P3 can be recorded as an assumption.
Nothing unresolved has been removed. Answered questions stay under "Answered by approved decisions". Questions that the teammate input reopens are marked REOPENED.

## Full-stack plan questions (v6)

Answered by the owner after the codebase audit: offline behaviour (D1), legacy import (D2), anonymous identity (D3), dashboard deferred (D4), LLM provider is Nebius (LLM-1). Q-44 (LocalStorage-first) is reversed: PostgreSQL is authoritative. Q-06 and Q-36 are superseded by LLM-1 and LLM-2.

Open:
- Q-AUD-1: May the offline queue use IndexedDB? Recommended: yes.
- Q-AUD-2: Keep the legacy backup forever, or remove it after one successful synced session? Recommended: remove after one.
- Q-AUD-3: Approve the per-level objective rules (`codebase-audit.md` 8.3), including max 2 stars on the two introductory levels?
- Q-AUD-4: Approve Nebius only for Coach rephrasing? Which model?
- Q-AUD-5: Create Kiro specs per checkpoint before implementation?
- LLM-3: Nebius data retention and training-use terms (UNRESOLVED).

## Final MVP status (v5)

Answered by the owner's execution authorization: Q-02 (Faith Village content), Q-17 (unlocks), Q-22, Q-30 (owner rules, with values as implementation choices), Q-34 (pending-review content may appear only as a labelled demo placeholder), Q-36 (no LLM in any agent), Q-38 (dashboard deferred), Q-40 (Quick Tap, Match the Pair, Sort into Groups), Q-41, Q-42, Q-43, Q-44 (LocalStorage), Q-45, Q-46, Q-47 (Listen and Identify not playable without verified audio), Q-48 (SVG and CSS), Q-49, Q-50, Q-51 (superseded by the two-hour rule).

Still open after the MVP:
- Q-07: content reviewer appointment and source approval. No content is reviewed.
- Q-08: Arabic audio, Quran text edition, harakat. The app contains no Arabic script or audio.
- Q-14, Q-15, Q-35: privacy, consent, retention, deletion. Data stays in the browser only.
- Q-06: LLM provider. Not used.
- Q-11, Q-16, Q-18, Q-27, Q-39 and the P3 items: unchanged.

The tables below are kept as history. Their statuses are from v4.

## P1: blocks requirements

| ID | Question | Related | Status | Notes |
|---|---|---|---|---|
| Q-40 | Core Play mechanic for the MVP: keep tile-swap, replace it with Quick Tap, Match the Pair and Listen and Identify, or combine? If Listen and Identify cannot be played (no verified audio), which third mini-game type is allowed? | D-04, D-22, D-23, C-20, A-01 | UNRESOLVED | Recommendation: three priority mini-games, tile-swap deferred. |
| Q-41 | Adopt the eleven-world, two-journey structure as a refinement of D-03? | D-03, C-21, A-02 | UNRESOLVED | Recommendation: yes, with the mapping table in the register. |
| Q-42 | Faith Village and Letter Island MVP content: how many levels, which Rukun Iman topics, which letters? Is Letter Island a MUST or conditional? | D-02, C-22, A-03 | UNRESOLVED | Merges and extends Q-02. |
| Q-43 | Adopt Discover, Play, Understand, Review, Progress as the level flow? Where does the learning card appear? | D-22, C-23, A-04 | UNRESOLVED | Recommendation: adopt as the level wrapper. |
| Q-44 | Persistence for the MVP: PostgreSQL with a backend (D-06), LocalStorage-first, or LocalStorage plus a proxy? | D-06, C-24, A-05 | REOPENED (was Q-05) | Recommendation: LocalStorage-first. D-06 stays in force until you decide. |
| Q-07 | Which content sources are approved, and who is the appointed content reviewer? | D-08, C-10 | UNRESOLVED | Reviewer appointment is still UNRESOLVED. No content may be called reviewed by an ustaz or ustazah until that happens (D-24). |
| Q-08 | Is approved recorded Arabic audio available and licensed? Which Quran text edition and approved source for Arabic text and letters? Are harakat required? | D-09, C-28 | UNRESOLVED | Affects Letter Island, Listen and Identify, and any Arabic on Faith Village cards. |
| Q-14 | Parental consent, child data retention and deletion, privacy policy and legal frame. | D-12, C-17 | UNRESOLVED | Lower risk if data stays in LocalStorage (Q-44). |
| Q-17 | Unlock rules: what are the "required learning milestones" that reveal the next world? Do worlds unlock in order within a journey? | D-03, TP-07 | UNRESOLVED | Teammate says journeys are independent. Rules inside a journey are not specified. |
| Q-30 | Earning rules for XP, stars and session streaks. | D-13, D-22, C-26 | UNRESOLVED | Needed before XP and stars can be specified. |
| Q-34 | May pending-review cards appear in the demo? | D-08, D-24, C-10 | PARTLY ANSWERED | You wrote that unverified content must be marked pending review and never labelled reviewed (D-24). That implies labelled content may exist. Please confirm it may be shown to children in the demo, given D-08 says reviewed content only. |
| Q-46 | Rewards: keep session-based streaks? Which of world completion achievements and personal milestones are in the MVP? | D-13, C-26, A-07 | UNRESOLVED | Recommendation: keep D-13. Cloud reveal acts as the world-completion reward. |
| Q-51 | Approve the cut package and stretch list in `mvp-scope.md`? | D-21, C-29, A-09 | UNRESOLVED | Only Scenario 1 after cuts fits, with no slack. |

## P2: blocks design

| ID | Question | Related | Status |
|---|---|---|---|
| Q-02 | Which Iqra 1 letters and how many, if Letter Island is playable? Which Rukun Iman topic is the demonstration level? | D-02 | PARTLY ANSWERED (see Q-42) |
| Q-06 | LLM provider approval, API credentials and external data handling. Nebius is PROPOSED only. | D-07 | UNRESOLVED |
| Q-11 | Child age range. | D-01 | UNRESOLVED |
| Q-12 | Is login with parent accounts needed? Is a teacher view in or out? | D-11 | UNRESOLVED. The teammate says authentication is not a priority (TP-27). |
| Q-13 | What do adults see: raw performance, summaries, or both? Who checks summaries? | D-11 | UNRESOLVED |
| Q-15 | Are child name, photo or voice stored? | D-12 | UNRESOLVED |
| Q-16 | UI and content languages (Bahasa Melayu, English, Arabic)? | D-01, D-14 | UNRESOLVED |
| Q-18 | Overall session length and break rules, and who sets them? | D-18, D-13 | UNRESOLVED |
| Q-27 | Who is the "user" in a user-controlled significant action? What counts as significant? | D-10 | UNRESOLVED |
| Q-31 | Demo environment: device, browser, venue network, recovery plan. Docker only matters if D-06 stays. | D-21, C-14 | UNRESOLVED |
| Q-32 | Must each level's theme and objective refer to its card's topic? | D-22, C-16 | UNRESOLVED (PROPOSED). Less relevant if the five-stage flow is adopted, because the concept is introduced first. |
| Q-35 | What counts as "identifiable child information"? | D-07, D-12 | UNRESOLVED |
| Q-36 | In the MVP, which agents use an LLM, if any? | D-07, C-19 | UNRESOLVED. Recommendation: none in the core path. |
| Q-37 | Are pitch rehearsal and backup video inside the five hours? | D-21 | UNRESOLVED. My estimate assumes 15 minutes inside. |
| Q-38 | Is a basic adult progress view and session summary in or out of the MVP? | D-11, C-18, TP-24 | UNRESOLVED. Was P1 in v3. The teammate also says "if time permits", so it is now P2. Recommendation: SHOULD HAVE. |
| Q-39 | What parameters define each adaptation (simpler configuration, fewer choices, hints, number of activities)? | D-23, C-25 | UNRESOLVED |
| Q-45 | Approve the expanded Focus Agent duties as in C-25 option (a)? Define "round". | D-10, D-23, C-25, A-06 | UNRESOLVED |
| Q-47 | Audio: may Listen and Identify exist without verified audio (as a non-playable preview)? How are non-Arabic audio instructions produced, or are they deferred? | D-09, C-28, A-08 | UNRESOLVED. Recommendation: non-playable preview, and defer instruction audio. |
| Q-48 | Who produces the original art, and what does "visually polished" mean within five hours? | D-04, D-14, C-30, A-10 | UNRESOLVED (replaces Q-20) |
| Q-52 | Where does Review content come from? Is feedback and explanation text authored in the content pack, with source and review status? | C-27, D-24 | UNRESOLVED. Recommendation: yes. |

## P3: can be an assumption if not answered

| ID | Question | Related | Status |
|---|---|---|---|
| Q-19 | Is adult-facing wording about "attention" acceptable? | D-10 | UNRESOLVED |
| Q-20 | Branding, art and characters (see Q-48). | D-14 | UNRESOLVED |
| Q-21 | Accessibility baseline beyond reduced motion and a sound toggle. | D-14 | UNRESOLVED |
| Q-23 | How to handle a child's question outside the approved content? | D-08, D-19 | UNRESOLVED |
| Q-24 | Does the Solat topic stay a short introduction (C-05)? | C-05 | UNRESOLVED. The teammate puts Wuduk, Rukun Solat and bacaan solat in Prayer Garden. |
| Q-25 | Is Iqra completion recommended or required before the Quran Journey (C-06)? | C-06 | UNRESOLVED. The teammate says journeys are independent. |
| Q-33 | Do Iqra letters appear on learning cards only, and never as puzzle tiles? | D-22 | UNRESOLVED. Less relevant if tile-swap is deferred. |
| Q-49 | Approve focus-friendly wording for the pitch, with no efficacy or ADHD-treatment claims? | D-17, D-24, C-32, A-12 | UNRESOLVED |
| Q-50 | Confirm that D-05 (desktop and tablet first, mobile responsive) stands against the teammate's "mobile and desktop". | D-05, C-31, A-11 | UNRESOLVED |
| Q-53 | Are movement breaks (teammate TP-15) just a break screen, or do they include suggested movements? | D-10, TP-15 | UNRESOLVED |

## Answered by approved decisions

| ID | Question | Answer | Decision |
|---|---|---|---|
| Q-01 | Deadline and demo format | Five-hour window, three-minute pitch, live demo and backup video | D-21 |
| Q-03 | True tile-swap or simpler mechanic | True tile-swap match-3 (UNDER REVIEW, see Q-40) | D-04 |
| Q-04 | Platform | Responsive web application | D-05 |
| Q-05 | Database and backend | PostgreSQL, thin backend, Docker Compose if required (UNDER REVIEW, see Q-44) | D-06 |
| Q-09 | Focus Agent autonomy | Automatic small adjustments, optional breaks, user-controlled significant changes | D-10 |
| Q-10 | Streaks and daily rewards | Session-based streaks only, no daily rewards | D-13 |
| Q-22 | Offline play | Future development | D-15 |
| Q-26 | How puzzle progress connects to learning | Working gameplay model (UNDER REVIEW, see Q-43) | D-22 |
| Q-28 | What "change game activity" means | Adaptations of the existing match-3 (UNDER REVIEW, see Q-45) | D-23 |
| Q-29 | Floor for shortened rounds | No automatic shortening below the 60 to 90 second target (UNDER REVIEW, see Q-45) | D-23 |

## Dependencies

| Dependency | Depends on | Effect if missing |
|---|---|---|
| Letter Island playable | Approved source for Arabic letter forms (Q-08) | Locked preview |
| Listen and Identify playable | Verified recorded audio (Q-08, Q-47) | Non-playable preview. Contingency third mini-game (Q-40). |
| "Reviewed" label on any card | Appointed reviewer and approved sources (Q-07) | Cards show pending review (D-24) |
| Mistake explanations in Understand and Review | Authored, sourced feedback text (Q-52) | The Coach Agent has nothing safe to say. |
| XP and star awards | Approved earning rules (Q-30) | Cannot be specified |
| Cloud reveal unlock | Defined milestones (Q-17) | Cannot be specified |
| Adult progress view | Q-12, Q-38 | Left out of the demo |
| LocalStorage-first architecture | Your approval (Q-44) | D-06 stays, +45 minutes |

## Risks tied to open questions

| Risk | Linked questions |
|---|---|
| Combined scope exceeds the five-hour window. Only one scenario fits, with no slack. | Q-40, Q-44, Q-51 |
| Cards cannot truthfully be labelled reviewed | Q-07, Q-34 |
| No source for Arabic letters or audio, so Letter Island and Listen and Identify cannot be played | Q-08, Q-47 |
| Mistake explanations need religious text that nobody has authored or checked | Q-52 |
| The pitch overstates ADHD benefits or the product's AI | Q-36, Q-49 |
| Approved decisions and teammate proposals both treated as in force | Part H of the register |
