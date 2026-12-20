# Fokus Quest

A calm, short Islamic learning adventure for children, built as a hackathon MVP. Players explore an illustrated map with two learning journeys and eleven themed worlds, play short levels in Faith Village, and watch the mist clear as they progress.

Fokus Quest is an educational game. It does not diagnose or treat any condition, and it does not replace teachers or formal Islamic education.

## Install and run

Requires Node 18 or later (developed on Node 22).

```bash
npm install
npm run dev        # development server, usually http://localhost:5173
npm run build      # type-check all workspaces and build into apps/web/dist/
npm run preview    # serve the production build
npm test           # shared schema/rule tests and simulated player journeys
npm run lint       # ESLint across all workspaces
npm run format:check
```

The game works with no backend: progress is saved in the browser and the static build can be hosted anywhere. The full stack adds an API, PostgreSQL, offline sync and the AI features (see "Full-stack mode").

## Godot game (`game/`)

The Godot 4.8 version of Fokus Quest lives in `game/`. It reuses the shared rules through exported data (`game/data/content_pack.json`, golden vectors in `game/tests/vectors/`) and adds five clue-driven match-board levels (6 to 10). `apps/web` is still the shipped app and is **not retired**.

```bash
bash game/tools/install_tools.sh          # Godot, export templates, JDK 17, Android SDK into .tools/ (ignored by git)
bash game/tools/run_tests.sh              # GUT, vector staleness, asset licences, Arabic scan, smoke run, compose isolation
bash game/tools/export.sh web             # also: web-debug, linux, windows, android-debug  -> build/<target>/
bash game/tools/smoke_linux.sh            # Linux export starts headless and logs no error
bash game/tools/serve_web.sh up           # isolated stack (compose project conf-game) on http://localhost:8090
node game/tools/web_acceptance.mjs        # plays level 1 and level 6 in Chrome, checks stars and XP on the API
node game/tools/web_accessibility.mjs     # keyboard, accessibility tree, large text, reduced motion; writes build/a11y/
bash game/tools/serve_web.sh down         # remove the conf-game stack and its two images
```

The game stack never touches the `conf` stack on port 8080, its images, or `.env`. `docker/compose.game.yml` renames the images, resets `env_file`, and `run_tests.sh` compares the owner's stack before and after.

Android is a debug APK signed with a debug keystore created under `.tools/` (never committed). It is exported and verified with `apksigner`; see `game/docs/architecture-notes.md` for what was and was not run on a device.

### Trust boundary

The server grades the learning answer (`chosenItemId` against the expected item) and recomputes stars, XP and unlocks from raw events. The client enforces the board mechanics. The server does not replay the match board, so the board is **not tamper-proof** and this is acceptable for a non-competitive learning game.

### Retirement of `apps/web` (pending, needs the owner)

Not started. It requires the owner to accept `game/docs/accessibility.md` and to play the Godot web build. Then:

- [ ] Owner accepts the accessibility outcome (screen reader and small-window text are open findings).
- [ ] Owner plays the web build and signs off the new NPC lines and match levels (pending review).
- [ ] Remove `apps/web`, keep workspaces consistent, regenerate `package-lock.json`.
- [ ] Remove the `preview`, `perf` and `lighthouse` scripts and the credits test.
- [ ] Replace the root `Dockerfile`, `nginx.conf`, `docker/web.Dockerfile` and `docker/nginx.conf` with the game image (`docker/game.Dockerfile`, `docker/nginx.game.conf`).

## Full-stack mode

```bash
cp .env.example .env          # then set NEBIUS_API_KEY and LLM_ENABLED=true if you want AI wording
docker compose up -d --build  # db, migrate (migrations and seed), api, web on http://localhost:8080
```

- **Offline first.** Every gameplay event is written to IndexedDB, then sent to `POST /api/v1/sync` in batches of up to 200 with exponential backoff (2 s to 5 min). The status line above the footer reads "Saved on this device", "Sync pending", "Progress saved to server" or "Some progress could not be synced". The server recomputes stars and XP from the events and ignores any reward the client sends. Local progress merges the server snapshot and never loses anything.
- **AI, always with a deterministic twin.** Pipit's wording (`/ai/companion`), the next round plan (`/ai/quest-plan`) and the report introduction come from the model only after validation. If the AI is off, slow or invalid, the approved catalog line or the deterministic plan is used. The browser never holds the key.
- **Learning report.** Profile, "Learning report for a grown-up" syncs, creates a report and shows a link of the form `#/report/<token>`. The page is read-only and always shows the statement that it is not an assessment.
- **Existing progress.** On first contact with the API, `fokusquest.progress.v1` is copied to `fokusquest.progress.v1.backup`, validated, and imported once per payload hash. The backup is removed only after the server snapshot matches.
- **Reset.** Profile, Reset demo erases local data and deletes the server player (cascade).

Checks that need the stack: `npm run e2e --workspace @fokus-quest/web` (Playwright; set `CHROME_PATH` to use an installed Chrome, `APP_URL` for another address). The suite covers the full journey at 390, 820 and 1280 px, an API outage and recovery, fake AI plans and failing AI endpoints, the report page and reduced motion. See `docs/security-review.md` for the privacy checks.

Limitations: no login, so player ids act as the only key (fine for an anonymous demo, not for launch); a report keeps the facts of the moment it was created; AI provider data terms are unverified (`docs/ai-provider.md`).

## Demo journey (about 3 minutes)

Before the demo: open **Profile, Reset demo** (or **Settings, Reset saved progress**) so the map starts fresh. Use a normal (not private) browser window so progress can be saved.

1. **Map.** The app opens on "Choose your journey". Choose **Journey A: Islamic Studies**. (Journey B can be chosen first. The journeys are independent.)
2. **Enter Faith Village.** It is the only playable world. The other five Journey A worlds are hidden in mist and labelled "Locked".
3. **Level 1, Discover.** Step through the five pillar cards. Each shows "Demo content — pending review" and its candidate source. Tap **Let us play**.
4. **Play (Quick Tap) and Focus Agent adaptation.** On the first question, tap **two wrong answers**. Each gives a gentle "try again" message. After the second, the game says "I made this a little easier for you", shows only two choices and offers **Need a hint?**.
5. Tap the right answer, then answer the other four questions.
6. **Understand.** "You got 4 of 5 on the first try", with the missed idea explained and "Nothing was lost". Tap **Start review**.
7. **Review.** Answer the missed question again.
8. **Progress.** "Level complete!", **+40 XP**, **2 of 3 stars**, and "Level 2 unlocked".
9. **Refresh the browser.** Open Journey A and Faith Village again. XP, stars and the unlocked Level 2 are kept.
10. Optional, if time allows: play Level 2 (Match the Pair) and Level 5 (Sort into Groups). After completing Level 5 and choosing **Back to map**, the mist parts and **Prayer Garden** is revealed as a preview. **Skip and continue** closes it.
11. Show **Settings** (reduced motion, soft sounds) and **Summary** (a factual session summary, including the adaptations made).

Quick cloud-reveal demo without playing all five levels: run this in the browser console, then reload.

```js
localStorage.setItem(
  'fokusquest.progress.v1',
  JSON.stringify({
    version: 1,
    xp: 200,
    stars: {
      'faith-village-1': 3,
      'faith-village-2': 3,
      'faith-village-3': 3,
      'faith-village-4': 3,
      'faith-village-5': 3,
    },
    completed: ['faith-village-1', 'faith-village-2', 'faith-village-3', 'faith-village-4', 'faith-village-5'],
    revealed: ['prayer-garden'],
    pendingReveal: 'prayer-garden',
    settings: { reducedMotion: null, sound: false },
  }),
);
```

Other Focus Agent signals: three wrong answers in a row also switches the review to a different activity and offers a break. About 20 seconds without a tap shows a gentle reminder, and about 45 seconds offers a break. There are no timers and no penalties.

## Pitch guardrails

Say:

- "An educational game with focus-friendly design: short rounds, one task per screen, optional breaks, no penalties."
- "Three deterministic agents: the Content Agent picks cards from a local pack, the Focus Agent adapts from observable play signals, and the Coach Agent gives pre-written encouragement."
- "All lesson content is demonstration placeholder content, pending review by a qualified person."

Do not say:

- That the content is reviewed, verified or approved by an ustaz or ustazah.
- That the game diagnoses, treats, measures or improves ADHD, attention or any condition.
- That AI, an LLM or any external service is running. Nothing in this build calls an external service.
- That Letter Island, Iqra, Quran reading, audio, the parent dashboard or tile-swap are working. They are previews or future work.

## What is implemented

- Interactive world map with two journeys and eleven worlds (clouded, preview and playable states).
- Faith Village with five short levels covering Rukun Islam and Rukun Iman.
- Three reusable mini-games: Quick Tap, Match the Pair, Sort into Groups.
- Level flow: Discover, Play, Understand, Review, Progress.
- XP, completion stars and session-based progress. Nothing is ever removed.
  - XP is awarded for completing a level: 20, plus 5 for each answer right on the first try, plus the session bonus. Practice replays give 5 XP. These values are implementation choices.
  - Stars: 1 for completing the level, 1 for meeting its objective, 1 more if no review was needed. Speed has no effect. Best stars are kept.
  - Session streak: levels completed in the current session. It adds 5 XP per earlier level this session (capped at 15), resets only when a new session starts (page reload), and is never lost to mistakes, breaks or inactivity.
- Deterministic Focus Agent using response time, consecutive incorrect answers and inactivity. It can simplify choices, offer hints, switch the review activity and offer breaks.
- Deterministic Coach Agent with pre-written, positive messages and a factual session summary.
- Deterministic Content Agent that only selects cards from the local content pack. Every card carries source metadata and a review status.
- Gentle cloud reveal after finishing Faith Village, with reduced-motion support and a skip button.
- LocalStorage persistence, responsive layout (desktop and tablet first, mobile supported), original SVG and CSS artwork.
- Optional break screen, soft sound toggle and reduced-motion toggle.

## Deferred, or shown only as previews

| Item                                                                       | Status                                                                              |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Prayer Garden, Ramadan Valley, Eid Village, Hajj Journey, Kindness Kingdom | Locked previews. Prayer Garden is revealed after Faith Village but is not playable. |
| Letter Island (Iqra 1)                                                     | Preview only. See the content limits below.                                         |
| Sound Forest, Reading Mountain, Juz Amma Garden, Quran Journey             | Locked previews.                                                                    |
| Listen and Identify mini-game                                              | Not implemented. It needs verified recorded audio.                                  |
| Tile-swap match-3                                                          | Deferred.                                                                           |
| Parent or educator dashboard                                               | Not implemented. Only a simple session summary is available.                        |
| External LLM, accounts, backend, PostgreSQL, Docker, offline sync          | Not implemented. The app does not use any external AI service.                      |
| Badges, achievements, leaderboards                                         | Not implemented. Leaderboards are intentionally excluded.                           |
| Pronunciation checking, multiplayer                                        | Not implemented.                                                                    |

## Content review and audio limits

- **All lessons are "Demo content — pending review".** Every card shows this label. None of it has been verified against a specific text or reviewed by an ustaz or ustazah. Do not present it as approved religious instruction.
- The cards cover the names and basic meanings of the five pillars of Islam and the six pillars of faith, taken from an introductory topic list. Each card records this as a candidate source that is not yet verified.
- The app contains **no Arabic script, no Quranic verses, no religious rulings and no pronunciation audio**. Nothing is generated by an LLM.
- Letter Island and any Arabic-letter or listening activity stay as previews until verified letter content and approved recorded audio exist.
- The language is English with Malay terms. The UI language choice is still open.
- A content check in the tests fails if a card lacks source metadata, is not marked pending review, or contains Arabic script.

## Privacy and safety

- No camera or microphone is used. No behavioural monitoring.
- No personal information is collected. Without the API, progress stays in this browser. With the API, gameplay events are stored under a random anonymous player id and can be erased from Profile, Reset demo.
- The browser sends data only to this app's own API. The API sends the AI provider approved lines, item identifiers and counts, never a player id or a name. See `docs/security-review.md`.
- The Focus Agent reacts to observable play signals only. It does not detect or measure attention or any condition, and mistakes, breaks and inactivity are never penalised.

## Navigation

- **Top HUD:** explorer avatar (opens Profile), total XP, total stars, overall progress across playable levels, and Settings.
- **Bottom navigation** (hidden during a level): **Map** (illustrated journey map with the next-quest panel), **Journeys** (switch between the two journeys), **Rewards** (XP, stars, levels and worlds completed; no currencies or purchases), **Profile** (avatar choice, session summary, Settings, Reset demo).
- Tapping any world opens its world sheet. Playable worlds list their levels and a Play button. Locked and coming-soon worlds explain why they cannot be played yet.

## UI architecture

Every screen is real UI built from the design system. There are no scene pictures: the 14 JPEGs that used to sit in `apps/web/public/scenes/`, the `PhotoMap`/hotspot overlays and the scene URL helpers are gone, and `apps/web/src/noPictures.test.ts` fails if any come back. The `photo/` folder at the repository root holds the original reference pictures and is not shipped.

| Folder (`apps/web/src/`) | What it holds |
| --- | --- |
| `design/` | Tokens (`tokens.css`), base CSS, and the motion layer (`motion.ts`, `MotionProvider.tsx`). Motion is loaded lazily and honours reduced motion |
| `ui/` | Primitives: Button, IconButton, Card, Chip, ProgressBar, Screen, Dialog (Radix Dialog: focus trap, Escape, focus return) |
| `scenes/` | `SceneBackdrop` and the SVG scene paths that replace the pictures |
| `screens/` | Title, journey choice, adventure map, village trail, concept cards, break, level complete, progress, report, avatar and adventurer screens |
| `components/` | HUD, bottom navigation, level flow, mini-games, sync status, original SVG art and Pipit |

Third-party libraries and fonts, with licences and sources, are in `THIRD_PARTY_ASSETS.md`. `apps/web/src/credits.test.ts` fails when a runtime dependency is missing from it.

## Quality gates

Run from the repository root. The e2e gates need the stack: `docker compose up -d --build` (web on http://localhost:8080), and `CHROME_PATH=/usr/bin/google-chrome` when Playwright browsers are not downloaded.

| Gate | Command | What it checks |
| --- | --- | --- |
| Unit and component | `npm test` | shared rules, web components (jsdom, vitest-axe on the UI primitives), API routes |
| Types and lint | `npm run typecheck`, `npm run lint` | `tsc --noEmit` in every workspace, ESLint with zero warnings allowed |
| Build and budgets | `npm run build`, then `npm test -w @fokus-quest/web` | `bundleBudget.test.ts`: JS <= 180 kB gzip, CSS <= 20 kB gzip, dist <= 2 MB, no pictures |
| End to end | `npm run e2e --workspace @fokus-quest/web` | everything below, in Chrome |
| Accessibility | `e2e/a11y.spec.ts` | axe (WCAG 2 A/AA, 2.1 A/AA, best practice): no serious or critical violations on every screen at 390, 820 and 1280 px |
| Visual | `e2e/visual.spec.ts` | screenshot baselines in `apps/web/e2e/__screenshots__` |
| Keyboard | `e2e/keyboard.spec.ts` | title to level complete with the keyboard only, focus order, dialogs trap focus and return it |
| Layout | `e2e/layout.spec.ts`, `e2e/journey.spec.ts` | no horizontal scroll, no control under 32 px |
| Reduced motion | `e2e/reduced-motion.spec.ts` | nothing animates and no confetti |
| Offline and AI | `e2e/offline-ai.spec.ts` | play with the API stopped, sync on return, AI endpoints failing, report page |
| Performance | `npm run perf` (optional URL and run count: `node scripts/perf/lighthouse.mjs http://localhost:8080/ 3`) | Lighthouse mobile median: performance >= 0.90 and accessibility = 1.00, exit 1 otherwise |

Regenerate screenshots only on purpose, after looking at the change:

```bash
CHROME_PATH=/usr/bin/google-chrome npm run e2e -w @fokus-quest/web -- visual --update-snapshots
```

Then run the visual gate twice without the flag to confirm the new baselines are stable, and commit the changed PNGs.

### Measured results (before and after the rebuild)

| Metric | Before (pictures) | After |
| --- | ---: | ---: |
| Lighthouse performance, title, mobile (median of 3) | 0.90 | 1.00 |
| Lighthouse accessibility | 1.00 title, 0.98 map | 1.00 |
| FCP / LCP | 928 ms / 3562 ms | 908 ms / 908 ms |
| Title transfer | 368,950 B | 344,674 B |
| Scene JPEGs | 14 (2.29 MB) | 0 |
| `dist` total | 3.84 MB | 1.69 MB |
| JS, gzip | 113.7 kB | 169.9 kB (motion, Radix Dialog, new screens) |
| CSS, gzip | 17.85 kB | 14.2 kB |
| `POST /sync`, batch of 20, p50 | 228 ms | 97 ms |
| `POST /sync`, batch of 200, p50 | 1,506 ms | 691 ms |
| `GET /catalog` | 244 req/s | 786 req/s |

Backend numbers come from autocannon (10 connections, 15 s per case); run-to-run noise is about 10 %. The sync gain comes from prefetching known event ids and session owners in two queries, and the catalog gain from caching it per catalog version. The AI path is unchanged (companion p50 about 635 ms, quest plan about 1.6 s, 3 s timeout) and every AI feature keeps its deterministic twin.

## Publishing

`.github/workflows/pages.yml` tests, builds and deploys `apps/web/dist` to GitHub Pages on every push to `master` or `main`. The Vite base is relative (`./`), so the same build also works in Docker.
## Project layout

```
apps/web/            React + TypeScript + Vite game (src/offline: IndexedDB queue, sync engine, legacy import; e2e: Playwright)
apps/api/            Fastify API: sync, replay and rewards, AI gateway, reports
db/                  SQL migrations and seed
  src/design/        tokens, base CSS, motion
  src/ui/            Button, Card, Chip, Dialog and other primitives
  src/scenes/        SVG scene backdrops
  src/screens/       title, journeys, map, trail, concept cards, break, level complete, progress
  src/components/    HUD, bottom nav, level flow, sync status, report page, Pipit
  src/components/art original SVG landmarks, characters, guide bird and icons
  src/components/games Quick Tap, Match the Pair, Sort into Groups
packages/shared/     content pack, worlds, progress rules, world state, Zod schemas, deterministic agents
docs/                decision register, MVP scope, open questions, product boundaries, codebase audit
```

## Testing and QA status

- `npm test` runs the shared rule and schema tests and the web journey tests in jsdom (map, journey choice, world, level, adaptation, feedback, review, rewards, unlock, refresh, cloud reveal), plus tests for the HUD totals, Rewards screen, Journeys tab, locked-world sheet, avatar choice and the Profile reset.
- The Playwright suite in `apps/web/e2e` drives the real stack in Chrome at 390x844, 820x1180 and 1280x800 and checks for horizontal scroll and controls under 32 px. It does not replace a look at the screens on the demo device.

## Implementation checklist

- [x] React, TypeScript and Vite project
- [x] Original branding and theme (SVG and CSS)
- [x] Two-journey map with eleven worlds, locked, preview and playable states
- [x] Faith Village with five playable levels
- [x] Quick Tap, Match the Pair, Sort into Groups
- [x] Discover, Play, Understand, Review, Progress
- [x] XP, stars, session streak, level unlocking, LocalStorage persistence
- [x] Deterministic Focus Agent adaptations and optional breaks
- [x] Cloud reveal with skip and reduced-motion support
- [x] Coach messages, session summary, sound and reduced-motion controls
- [x] "Demo content — pending review" label on every lesson screen
- [x] Automated tests, production build, headless browser run
- [ ] Manual run-through on the physical demo device
- [ ] Letter Island playable (needs verified content and audio)
- [ ] Content review by a qualified person

## AI Coach wording (Nebius, optional)

The Coach Agent can ask Nebius Token Factory to re-word its approved encouragement messages. Everything else stays deterministic, and the game works the same without it.

**How it works**

1. The game shows the approved message immediately.
2. The browser sends the catalog line key and the event to `/api/v1/ai/companion`. The API looks up the approved sentence itself. No name, answer, timing or lesson content is sent.
3. The API (`server/`) holds the key, calls the model, and runs a safety filter (`server/safety.mjs`). The filter rejects religious content, Arabic script, clinical or negative words, questions, links, markup and anything long.
4. If the reply passes, the game swaps it in and labels it "Friendly wording by AI". If the LLM is off, slow (`LLM_TIMEOUT_MS`), filtered or unreachable, the approved message stays.

The API must be running for AI wording. GitHub Pages has no API, so the published site always uses the approved messages.

**Setup**

```powershell
# in .env
LLM_ENABLED=true
NEBIUS_API_KEY=<your key>
NEBIUS_MODEL=meta-llama/Llama-3.3-70B-Instruct

npm run llm:check   # lists your models and makes three test calls through the safety filter
npm run api         # terminal 1: API on http://127.0.0.1:3000
npm run dev         # terminal 2: the game; /api is proxied to the API
```

`npm test` also runs the offline API tests (`server/server.test.mjs`): the safety filter, fallbacks and request validation. They use no network and no key.

## On phones

- **Install:** open the site in Chrome (Android) or Safari (iPhone), then use "Add to Home screen". It launches full screen in portrait with the Fokus Quest icon.
- **Offline:** after the first visit, the production build works without internet (`apps/web/public/sw.js`). Pages load network-first, so a new deploy always shows up. Built files and fonts are cached. `/api` is never cached, so the Coach falls back to its approved messages offline. The service worker is not registered in `npm run dev`.
- **Test on a real phone:** `npm run dev -- --host`, then open the "Network" address on a phone on the same Wi-Fi.
