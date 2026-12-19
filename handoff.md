# Fokus Quest: Handoff

## Update: redesign status (later the same day)

Done by you since the handoff (commits `3f3a2e9` checkpoint, `c4161eb` workspace and shared schemas; then uncommitted UI work):
- npm workspaces: `apps/web` and `packages/shared` (rules, data, world state, Zod schemas, agents).
- Illustrated map with landmarks, path, kids and next-quest panel (`apps/web/src/components/MapScreen.tsx`, `art/Art.tsx`).
- HUD, bottom navigation, Journeys, Rewards and Profile screens (`Hud.tsx`, `BottomNav.tsx`, `ShellScreens.tsx`).
- World sheet (`WorldScreen.tsx`) and the themed gameplay scene (`LevelFlow.tsx`, `games/*`).

Done by the assistant in this pass (files only; the shell was still blocked, so **nothing was run**):
- **CSS cascade fix in `apps/web/src/styles.css`.** The old Level and Overlays rules sat *after* the redesign and overrode it (for example the stepper fell back to pills, and an old 640 px rule forced Match the Pair into one column on phones). The legacy block now comes before the redesign, the obsolete 640 px block (old `.map-canvas`, `.node-btn` selectors) is removed, and the reduced-motion rules stay last. The original file is saved at `.qa/styles.before-reorder.css` (gitignored).
- **Tests updated in `apps/web/src/App.test.tsx`** for the new UI: HUD XP is checked by its label (the number and "XP" are separate elements now), and the reset test goes through Profile (the footer no longer has a Reset link). New tests: HUD totals and Rewards screen, Journeys tab plus "Continue quest" and nav hidden during play, locked world sheet, avatar choice.
- README navigation, layout and QA sections updated.

Next steps for you:
1. `npm test` and `npm run build`. Fix anything they report (the new tests were written against the code, not run).
2. Check the UI at 390x844, 820x1180 and 1280x800, plus reduced motion. Compare with `.qa/styles.before-reorder.css` if anything looks worse after the CSS reorder.
3. Commit (no push).

Photo integration (also not run, shell still blocked): title, adventurer, journey, break, rest, celebration and Prayer Garden scenes are wired in with real buttons over the drawn ones (`apps/web/src/components/SceneScreens.tsx`). New test: title → adventurer → journeys. Publishing workflow: `.github/workflows/pages.yml`. To push and publish:

```powershell
cd C:\Users\MuhammadAriffMukhris\learning\conf
npm test; npm run build
git add -A; git diff --cached --name-only   # .env must not be listed
git commit -m "feat: illustrated photo scenes and GitHub Pages deploy"
gh repo create arehh04/fokus-quest --public --source . --remote origin --push
gh api -X POST repos/arehh04/fokus-quest/pages -f build_type=workflow
gh run watch
```

Remaining for the redesign brief: an on-map cloud reveal (the reveal is still a full-screen overlay), enter/exit transitions for the world sheet, and a manual device check.

Written 2026-12-19, at the end of an assistant session. The assistant's shell lost access to this folder (see "Session blocker"), so nothing in "Uncommitted work" has been built, tested or committed since it was written, except where stated.

## 1. Start here (in order)

1. **Save the current state.** Nothing below is committed yet.
   ```powershell
   cd C:\Users\MuhammadAriffMukhris\learning\conf
   git status --short --untracked-files=all
   git check-ignore -v .env              # must print a .gitignore rule
   git add -A
   git diff --cached --name-only         # .env must NOT be listed
   git commit -m "chore: checkpoint before full-stack migration and UI redesign"
   ```
2. **Verify it still works.**
   ```powershell
   npm install
   npm test          # expected: 27 passed
   npm run build     # expected: clean build into dist/
   npm run dev       # http://localhost:5173
   ```
3. **Optional: try the Docker draft** (never built so far): `docker compose up -d --build`, then open http://localhost:8080 and http://localhost:8080/healthz.
4. **Paste the Nebius key** into `.env` after `NEBIUS_API_KEY=` (never into `.env.example`). Nothing reads it yet; `LLM_ENABLED=false`.
5. **Do not push** to a public repository until you have reviewed the commit. No remote is configured.

## 2. Repository state

| Item | State |
|---|---|
| Branch / last commit | `master`, `00b0ed8` ("test: add unit and player-journey tests, and README"), 7 commits |
| Remote | None. Nothing pushed. |
| Debian clone | `/home/arep/fokus-quest` in WSL Debian, at `00b0ed8` (does **not** include the uncommitted fixes). A `vite preview` on port 4173 may still be running. |
| Windows dev server | A `vite` dev server on port 5173 may still be running. |
| `.kiro/` | IDE configuration with empty subfolders. Not tracked by git. |

### Uncommitted work

Verified (27/27 tests and a clean build on Windows Node 22 and Debian Node 26, before the shell was blocked):
- `src/test/setup.ts` (new): in-memory `localStorage` fallback so tests pass on Node 25 and later.
- `vite.config.ts`: registers the test setup file.
- `public/favicon.svg` (new), `index.html`: favicon and theme colour.
- `src/App.tsx`, `src/styles.css`: "Reset demo" link in the footer (asks for confirmation).
- `src/App.test.tsx`: test for the reset link.
- `package.json`: `engines.node >= 18`.
- `.gitignore`, `.gitattributes`, `.editorconfig`, `.nvmrc` (22).

Written but **never built or run**:
- `Dockerfile` (node:22-alpine build stage runs `npm test && npm run build`; nginx-unprivileged runtime on 8080, non-root, healthcheck).
- `nginx.conf` (static site, `/healthz`, security headers, strict CSP).
- `docker-compose.yml` (one `web` service, read-only root filesystem, dropped capabilities).
- `.dockerignore`.

Written after the shell was blocked (documents and config only, no code):
- `.env.example`: rewritten with web port, commented API/PostgreSQL variables, and Nebius placeholders.
- `.env` (gitignored): same, with `NEBIUS_API_KEY=` blank for you to fill.
- `docs/codebase-audit.md` (new): full audit and implementation plan.
- `docs/product-decision-register.md`, `docs/open-questions.md`, `docs/mvp-scope.md`, `docs/product-boundaries.md`: new v6 section at the top of each.

Secret and PII scan of the pending changes (run before the block): no keys, tokens, passwords or email addresses found.

## 3. What the app is today (verified)

A client-only React + TypeScript + Vite prototype.
- Map with 2 independent journeys and 11 worlds. Only **Faith Village** is playable (5 levels). Letter Island is a preview. Prayer Garden is revealed as a preview after Faith Village level 5. The rest are hidden in mist.
- Five-stage level flow: Discover, Play, Understand, Review, Progress (`src/components/LevelFlow.tsx`).
- Three mini-games: Quick Tap, Match the Pair, Sort into Groups (`src/components/games/`).
- XP, stars, a session streak, level unlocking, cloud reveal (`src/lib/progress.ts`).
- Deterministic Content, Focus and Coach helpers (`src/lib/*Agent.ts`). No LLM, no network calls.
- Progress is stored in browser LocalStorage (`fokusquest.progress.v1`). This is the only store today.
- All content is labelled "Demo content — pending review". No Arabic script, Quranic text or audio exists.

Known gaps (details in `docs/codebase-audit.md`):
- **`objectiveMet` is hardcoded to `true`** (`src/components/LevelFlow.tsx`, line 187), so the objective star is always given.
- World palettes are set as inline CSS variables (`--accent`, `--ground`) but `src/styles.css` never reads them.
- No backend, database, migrations, offline queue or sync.
- Focus adaptations are lost when a level ends; "switch activity" only happens in Review.
- Coach messages are fixed strings rotated by a counter.
- README still says "no backend, Docker".

## 4. Decisions (see `docs/codebase-audit.md` section 1)

Confirmed by you: React + TS + Vite frontend, Node.js + TS REST API, PostgreSQL as the authoritative store, Docker Compose, LocalStorage only as a cache, no LLM dependency in core play, offline play with an event queue and eventual sync (D1), one-time legacy import with backup (D2), anonymous IDs only and no auth (D3), dashboard deferred (D4), objective evaluator replacing the hardcoded value (RW-1), Nebius as the LLM provider (LLM-1).

Waiting for your approval:
- Q-AUD-1: use IndexedDB for the offline queue.
- Q-AUD-2: when to delete the legacy-import backup.
- Q-AUD-3: per-level objective rules (audit section 8.3), including max 2 stars on the two introductory levels.
- Q-AUD-4 / LLM-2: Nebius only for Coach rephrasing, server side, with safety filter and fallback; which model.
- Q-AUD-5: create Kiro specs per checkpoint first.
- LLM-3: review Nebius data retention and training-use terms before enabling.

Still open from earlier: content reviewer and source approval, Arabic audio and Quran text edition, privacy and consent policy, per-card citations.

## 5. Implementation order

Follow the checkpoints in `docs/codebase-audit.md` section 11:

1. CP1 Git safety and full-stack foundation (npm workspaces, shared package, Zod schemas).
2. CP2 API, PostgreSQL, migrations, seed, Docker Compose (db, migrate, api, web).
3. CP3 Game logic: extract the level state machine, objective evaluator, server-side scoring.
4. CP4 Agent contracts and orchestrator, optional Nebius gateway.
5. CP5 Adventure UI/UX overhaul (section 6 below).
6. CP6 Offline queue, sync and legacy import.
7. CP7 End-to-end tests, CI, demo deployment.

CP5 can run before CP2 if you want the redesign first. It only touches the UI.

## 6. UI/UX redesign brief (your latest request)

Visual direction: a portrait-first, illustrated casual adventure map (winding path, distinctive landmarks, small friendly characters, colourful top HUD, mission panel, large bottom navigation). Core palette: pastel purple, sky blue, mint green, warm yellow. Rounded shapes, bold clean outlines, soft shadows, 2.5D depth. **Original art only**: do not copy the reference game's branding, characters, buildings or icons.

### 6.1 Keep unchanged (logic)

`src/lib/progress.ts`, `src/lib/contentAgent.ts`, `src/lib/focusAgent.ts`, `src/lib/coachAgent.ts`, `src/data/content.ts`, `src/data/worlds.ts`, `src/types.ts`. All progress reads and writes must keep going through `src/lib/progress.ts` so the API can replace LocalStorage later. Do not add new LocalStorage writes elsewhere.

### 6.2 Files to rework

| Stage | Files | Work |
|---|---|---|
| 1 Map and HUD | `src/components/MapScreen.tsx`, new `src/components/Hud.tsx`, new `src/components/map/*` | Scrollable portrait map per journey with an SVG ground, winding path, trees, flowers, clouds. HUD: avatar, total XP, total stars (sum of `progress.stars`), overall progress (completed / playable levels), settings. A "current quest" panel that opens the next available level. No currencies, energy or monetisation. |
| 2 Landmarks and states | `src/components/Bits.tsx` (or new `src/components/art/*`) | 11 original landmarks. Four states: locked (mist + lock), coming soon (preview, visible but not playable), in progress (level bar), completed (gold badge). Use `worldDisplay()` and `progress.completed` for the state. Fix the unused palette variables. |
| 3 World sheet | `src/components/WorldScreen.tsx` | Bottom sheet on mobile, side panel on desktop: illustrated preview, name, `topics`, level progress, level list (completed vs available vs locked), Play button for the next level. Coming-soon worlds explain why they are not playable; no fake buttons. |
| 4 Gameplay | `src/components/LevelFlow.tsx`, `src/components/games/*` | World-themed scene, exit button, five-stage path, item progress, guide character speech bubble for Coach and Focus messages. Quick Tap: large token cards. Match the Pair: two columns on every screen size. Sort: two baskets. Keep every existing callback (`onAttempt`, `onFinish`) and the stage logic. |
| 5 Bottom nav | new `src/components/BottomNav.tsx`, `src/App.tsx` | Map, Journeys, Rewards (real stars, XP and world completion only, since badges are deferred), Profile (avatar choice, session summary, settings, reset). Hidden during gameplay. |
| 6 Responsive | `src/styles.css` (consider splitting into token, layout and component files) | Mobile portrait first, then tablet and desktop. Add `viewport-fit=cover` to `index.html` and `env(safe-area-inset-*)` padding. |
| 7 Tests | `src/App.test.tsx`, new tests | Update selectors (6.4), add tests for HUD totals, world states, world sheet and nav. |

### 6.3 Content and safety rules for the art

- No depiction of Allah, angels or prophets, no Kaaba, and no Arabic letters or Quran text anywhere in the art or tokens.
- Characters: friendly children (for example kopiah, hijab) and an original guide animal. Culturally respectful, not caricatured.
- Sort tokens must be neutrally coloured. Colour-coding by group would give the answer away.
- Keep the "Demo content — pending review" label on Discover cards and every level screen, and keep the footer disclaimer somewhere visible.
- Keep reduced motion: every animation needs a no-motion version; the cloud reveal must stay skippable.
- Fonts must be self-hosted with a licence you have checked, or system fonts. The game must work offline.

### 6.4 Test selectors that will break

`src/App.test.tsx` finds elements by these names. Keep them or update the tests in the same change:
- Buttons: `/Journey A: Islamic Studies/`, `/Journey B: Quran Reading/`, `Journey A`, `Faith Village. Playable`, `Letter Island. Preview`, `Prayer Garden. Preview`, `Sound Forest. Hidden in the mist`, `/Hidden in the mist/` (5 on Journey A), `Play`, `Play again`, `Locked`, `Next`, `Let us play`, `Next question`, `Continue`, `Start review`, `Next level`, `Back to world`, `Back to map`, `Skip and continue`, `Okay`, `Settings`, `Reset demo`, `Need a hint?`.
- Groups: `Pillars`, `Meanings`, `Pillars to sort`, `Answer choices`.
- DOM: `#qt-prompt`, `.option`, `.group-box`, `.app[data-reduced]`.
- Text and roles: `Choose your journey`, `Level complete!`, `+40 XP`, `40 XP`, `99 XP`, `0 XP`, img `n of 3 stars`, dialog `/A new region appears/`, checkbox `/Reduce motion/`, `/little easier|calmer version/`, `/Nothing was lost/`.

The journey tests check rules worth keeping: two wrong taps simplify to 2 choices and show a hint; level 1 with one miss gives 40 XP and 2 stars; progress survives a remount; finishing level 5 reveals Prayer Garden; Journey B shows no Arabic script.

### 6.5 Definition of done for the redesign

- `npm test` and `npm run build` pass.
- Full journey works by hand: map → world → level → each mini-game → feedback → rewards → unlock → back to map → refresh keeps progress → cloud reveal.
- Checked at 390×844, 820×1180 and 1280×800 with no horizontal scrolling and no content hidden behind the bottom nav.
- Reduced motion checked (OS setting and in-app toggle).
- Every visible button does something or is disabled with a reason.

## 7. Session blocker

During this session the assistant's shell sandbox stopped allowing access to this folder. `Set-Location` returned "Access is denied", and `git`, `npm`, `node` and `wsl.exe` failed with "The directory name is invalid". The background process tool failed with `spawn failed … 0x800700CB`. Likely fixes: allow this folder in Kiro's sandbox settings, turn the OS sandbox off for this workspace, or reopen the folder in a new session.

## 8. Reference documents

- `docs/codebase-audit.md`: audit, architecture, schema, API, offline sync, objective rules, UI requirements, checkpoints, backlog, tests.
- `docs/product-decision-register.md`: decision history (v1 to v6).
- `docs/open-questions.md`, `docs/mvp-scope.md`, `docs/product-boundaries.md`.
- `README.md`: run steps and demo script for the prototype (partly outdated, see section 3).
