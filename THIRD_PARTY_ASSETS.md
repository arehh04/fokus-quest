# Third-party assets and libraries

Every runtime dependency of `apps/web` is listed here with its licence and source. A test (`apps/web/src/credits.test.ts`) fails when one is missing. All original artwork in the game is drawn for this project.

## Runtime (apps/web)

| Package | Licence | Source | Use |
| --- | --- | --- | --- |
| `@fokus-quest/shared` | Project internal | this repository (`packages/shared`) | Game rules and schemas |
| `@fontsource-variable/fredoka` | OFL-1.1 (font), MIT (package) | https://fontsource.org/fonts/fredoka, https://github.com/fontsource/font-files | Fredoka variable font, bundled so it works offline |
| `@radix-ui/react-dialog` | MIT | https://github.com/radix-ui/primitives | Accessible modal dialog (focus trap, Escape, focus return) |
| `motion` | MIT | https://github.com/motiondivision/motion | UI animation, loaded lazily, honours reduced motion |
| `react` | MIT | https://github.com/facebook/react | UI library |
| `react-dom` | MIT | https://github.com/facebook/react | React renderer |

## Development and test tooling

| Package | Licence | Source |
| --- | --- | --- |
| `vitest`, `vite`, `@vitejs/plugin-react` | MIT | https://github.com/vitest-dev/vitest, https://github.com/vitejs/vite |
| `@testing-library/react`, `@testing-library/dom` | MIT | https://github.com/testing-library |
| `vitest-axe`, `axe-core` | MIT, MPL-2.0 | https://github.com/chaance/vitest-axe, https://github.com/dequelabs/axe-core |
| `@playwright/test` | Apache-2.0 | https://github.com/microsoft/playwright |
| `@axe-core/playwright` | MPL-2.0 | https://github.com/dequelabs/axe-core-npm |
| `lighthouse`, `chrome-launcher` | Apache-2.0 | https://github.com/GoogleChrome/lighthouse, https://github.com/GoogleChrome/chrome-launcher |
| `autocannon` | MIT | https://github.com/mcollina/autocannon |
| `msw`, `fake-indexeddb`, `jsdom` | MIT, Apache-2.0, MIT | https://github.com/mswjs/msw, https://github.com/dumbmatter/fakeIndexedDB, https://github.com/jsdom/jsdom |
| `typescript`, `eslint`, `typescript-eslint` | Apache-2.0, MIT, MIT | https://github.com/microsoft/TypeScript, https://github.com/eslint/eslint |
