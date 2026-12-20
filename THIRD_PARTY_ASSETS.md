# Third-party assets and libraries

Every runtime dependency of `apps/web` is listed here with its licence and source. A test (`apps/web/src/credits.test.ts`) fails when one is missing. Versions are the ones installed from `package-lock.json`. All artwork in the game (landmarks, characters, Pipit, icons, scene backdrops) is original SVG and CSS drawn for this project. No photographs, stock images, audio files or other binary art are shipped, and no 3D library is used (three.js was considered and not needed).

## Runtime (apps/web, shipped to the browser)

| Package | Version | Licence | Source | Use |
| --- | --- | --- | --- | --- |
| `@fokus-quest/shared` | 0.1.0 | Project internal | this repository (`packages/shared`) | Game rules and schemas |
| `@fontsource-variable/fredoka` | 5.3.1 | OFL-1.1 (font), MIT (package) | https://fontsource.org/fonts/fredoka, https://github.com/fontsource/font-files | Fredoka variable font, bundled so it works offline |
| `@radix-ui/react-dialog` | 1.3.6 | MIT | https://github.com/radix-ui/primitives | Accessible modal dialog (focus trap, Escape, focus return) |
| `motion` | 15.0.3 | MIT | https://github.com/motiondivision/motion | UI animation, loaded lazily, honours reduced motion |
| `react` | 18.3.1 | MIT | https://github.com/facebook/react | UI library |
| `react-dom` | 18.3.1 | MIT | https://github.com/facebook/react | React renderer |

Radix Dialog and motion bring in their own MIT-licensed dependencies (other `@radix-ui/react-*` packages, `framer-motion`, `motion-dom`, `motion-utils`, `aria-hidden`, `react-remove-scroll`); they are covered by the same licences and sources above.

## Server runtime (apps/api, packages/shared)

| Package | Version | Licence | Source |
| --- | --- | --- | --- |
| `fastify` | 5.12.10 | MIT | https://github.com/fastify/fastify |
| `pg` | 8.23.1 | MIT | https://github.com/brianc/node-postgres |
| `pino` | 9.14.0 | MIT | https://github.com/pinojs/pino |
| `zod` | 4.6.7 | MIT | https://github.com/colinhacks/zod |

## Development and test tooling (not shipped)

| Package | Version | Licence | Source |
| --- | --- | --- | --- |
| `vitest` | 2.1.9 | MIT | https://github.com/vitest-dev/vitest |
| `vite`, `@vitejs/plugin-react` | 5.4.21, 4.7.0 | MIT | https://github.com/vitejs/vite, https://github.com/vitejs/vite-plugin-react |
| `@testing-library/react`, `@testing-library/dom` | 16.3.3, 10.4.2 | MIT | https://github.com/testing-library |
| `vitest-axe`, `axe-core` | 0.1.0, 4.14.1 | MIT, MPL-2.0 | https://github.com/chaance/vitest-axe, https://github.com/dequelabs/axe-core |
| `@playwright/test` | 1.66.1 | Apache-2.0 | https://github.com/microsoft/playwright |
| `@axe-core/playwright` | 4.14.1 | MPL-2.0 | https://github.com/dequelabs/axe-core-npm |
| `lighthouse`, `chrome-launcher` | 13.9.1, 1.2.3 | Apache-2.0 | https://github.com/GoogleChrome/lighthouse, https://github.com/GoogleChrome/chrome-launcher |
| `autocannon` | 9.0.0 | MIT | https://github.com/mcollina/autocannon |
| `msw` | 2.15.0 | MIT | https://github.com/mswjs/msw |
| `fake-indexeddb` | 6.2.9 | Apache-2.0 | https://github.com/dumbmatter/fakeIndexedDB |
| `jsdom` | 25.0.1 | MIT | https://github.com/jsdom/jsdom |
| `typescript` | 5.6.3 | Apache-2.0 | https://github.com/microsoft/TypeScript |
| `eslint`, `typescript-eslint` | 9.39.5, 8.76.0 | MIT | https://github.com/eslint/eslint, https://github.com/typescript-eslint/typescript-eslint |
| `prettier` | 3.10.3 | MIT | https://github.com/prettier/prettier |
| `tsx` | 4.23.16 | MIT | https://github.com/privatenumber/tsx |

## Godot game tooling (game/, not shipped from apps/web)

| Component | Version | Licence | Source | Use |
| --- | --- | --- | --- | --- |
| Godot Engine and export templates | 4.8-stable | MIT | https://github.com/godotengine/godot | Game engine, exported into the web, Linux and Android builds |
| GUT (Godot Unit Test), vendored in `game/addons/gut` | 9.7.1 | MIT | https://github.com/bitwes/Gut | Headless tests, excluded from exports |
| Temurin OpenJDK | 17.0.21.1+2 | GPL-2.0 with Classpath Exception | https://adoptium.net | Build tool only (keytool, apksigner), installed in `.tools/` |
| nginx-unprivileged (container image for the web export) | 1.27-alpine | BSD-2-Clause | https://hub.docker.com/r/nginxinc/nginx-unprivileged | Hosts the web export in `docker/game.Dockerfile`; not redistributed |
| Playwright and Chrome (acceptance scripts) | playwright from `package-lock.json`; system Chrome | Apache-2.0 (Playwright), Chrome per Google terms | https://playwright.dev | `game/tools/web_acceptance.mjs`, `web_accessibility.mjs`; test only |
| Android SDK (platform-tools, build-tools 36.1.0, platform 36, NDK 29.0.14206865, CMake 3.22.1, cmdline-tools) | as listed | Android SDK licence (accepted via `sdkmanager --licenses`) | https://developer.android.com/studio | Build tool only, installed in `.tools/`, not redistributed |

## Godot game assets (game/assets)

| Component | Version | Licence | Source | Path and files |
| --- | --- | --- | --- | --- |
| Fredoka (variable font) | Google Fonts release at download time (2026-12-20) | SIL OFL 1.1 | https://fonts.google.com/specimen/Fredoka | `game/assets/third_party/fredoka/` Fredoka.ttf |
| Kenney UI Audio (CC0) | archive SHA-256 946fc23a63d5...1cb1d5eb6 | CC0 1.0 | https://kenney.nl/assets/ui-audio | `game/assets/third_party/kenney_ui-audio/` click1.ogg, switch1.ogg, rollover1.ogg, switch5.ogg |
| Project SVG art (tokens, specials, cloud, buildings, avatar, NPCs, icons) | original, this repository | project licence | written for this project, no third-party source | `game/assets/own/` (not under third_party; no depiction of prophets, angels or sacred figures) |
