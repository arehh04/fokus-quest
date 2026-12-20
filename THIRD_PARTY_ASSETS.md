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
