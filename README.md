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

No backend, database, account or internet connection is needed to play. Progress is saved in the browser's LocalStorage. A static Docker demo is also available with `docker compose up -d --build` at http://localhost:8080; the planned API and PostgreSQL services are not implemented yet.

## Demo journey (about 3 minutes)

Before the demo: open **Settings, Reset saved progress** so the map starts fresh. Use a normal (not private) browser window so progress can be saved.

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
- No personal information is collected. Progress is stored only in this browser's LocalStorage. Clearing browser data removes it.
- No data is sent to any external service.
- The Focus Agent reacts to observable play signals only. It does not detect or measure attention or any condition, and mistakes, breaks and inactivity are never penalised.

## Project layout

```
src/
  data/       content cards, levels and the eleven worlds (local structured data)
  lib/        progress rules, Focus, Coach and Content agents, sound
  components/ map, world, level flow, mini-games, overlays
docs/         product decision register, MVP scope, open questions, product boundaries
```

## Testing and QA status

- `npm test` runs 26 automated tests: progression and unlock rules, persistence, content integrity, Focus and Coach agent behaviour, and a simulated player journey in jsdom (map, journey choice, world, level, adaptation, feedback, review, rewards, unlock, refresh, cloud reveal).
- A scripted run in headless Chrome (at 1280x800 desktop, 820x1180 tablet and 390x844 mobile) played all five Faith Village levels, the adaptation, the cloud reveal, a reload and the Journey B preview. It checked for horizontal overflow and reduced-motion behaviour, and screenshots were inspected. This was automated and headless. It was not a manual check on the physical demo devices, so please do a quick run-through on the actual demo laptop or tablet.
- Known minor issues: the browser requests a favicon that does not exist (a harmless 404 in the console). On phones, Match the Pair stacks the meanings under the pillars, so the player scrolls.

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
