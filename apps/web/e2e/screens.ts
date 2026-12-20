import { expect, type Page, type Route } from '@playwright/test';
import { CONCEPTS } from '@fokus-quest/shared/data/content';

/**
 * Walks every screen of the game once and calls `visit(name)` when each one is settled.
 * Shared by the axe, screenshot and layout specs so they all look at the same screens.
 */
export type Visit = (name: string) => Promise<void>;

export const REPORT_TOKEN = 'e2e-report-token-0001';

/** Fixed seed: levels 1 to 4 of Faith Village done, so the match and sort levels can be opened. */
export const SEEDED_PROGRESS = {
  version: 1,
  xp: 140,
  stars: { 'faith-village-1': 3, 'faith-village-2': 2, 'faith-village-3': 3, 'faith-village-4': 2 },
  completed: ['faith-village-1', 'faith-village-2', 'faith-village-3', 'faith-village-4'],
  revealed: ['faith-village'],
  pendingReveal: null,
  settings: { reducedMotion: true, sound: false, avatar: 1 },
};

const REPORT = {
  report: {
    intro: 'Today was a calm session with steady progress.',
    source: 'template',
    disclaimer: 'shown from the fixed statement',
    facts: {
      levelsCompleted: 2,
      firstTryCorrect: 7,
      answers: 9,
      breaksTaken: 1,
      minutes: 12,
      practised: ['Shahada', 'Prayer'],
      revisitNext: ['Zakat'],
      adaptations: ['offer-hint', 'simplify-choices'],
    },
  },
};

/** Makes the page the same on every run: reduced motion on, report API answered, no server writes. */
export async function steadyPage(page: Page, seeded = false) {
  await page.addInitScript(
    ([progress, seed]) => {
      if (seed) localStorage.setItem('fokusquest.progress.v1', JSON.stringify(progress));
    },
    [SEEDED_PROGRESS, seeded] as const,
  );
  await page.route(`**/api/v1/reports/${REPORT_TOKEN}`, (route: Route) => route.fulfill({ json: REPORT }));
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
}

async function startToMap(page: Page, visit: Visit, withIntro: boolean) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start Adventure' }).waitFor();
  if (withIntro) {
    await settle(page);
    await visit('title');
  }
  await page.getByRole('button', { name: 'Start Adventure' }).click();
  await page.getByRole('button', { name: 'Continue' }).first().waitFor();
  if (withIntro) {
    await settle(page);
    await visit('adventurer');
  }
  await page.getByRole('button', { name: 'Continue' }).first().click();
  const journey = page.getByRole('button', { name: /Journey A: Islamic Studies/ });
  await journey.waitFor();
  if (withIntro) {
    await settle(page);
    await visit('journeys');
  }
  await journey.click();
  await expect(page.getByRole('button', { name: 'Faith Village. Playable' })).toBeVisible();
  await settle(page);
}

function conceptFor(prompt: string | null) {
  const concept = CONCEPTS.find((c) => c.prompt === prompt);
  expect(concept, `no concept for prompt "${prompt}"`).toBeTruthy();
  return concept!;
}

/** Fresh player: title to level complete, then the tabs, dialogs and the report page. */
export async function walkFreshJourney(page: Page, visit: Visit) {
  await steadyPage(page);
  await startToMap(page, visit, true);
  await visit('map');

  await page.getByRole('button', { name: 'Faith Village. Playable' }).click();
  await page.getByRole('button', { name: /^Play$/ }).first().waitFor();
  await settle(page);
  await visit('world');

  await page.getByRole('button', { name: /^Play$/ }).first().click();
  await page.getByRole('button', { name: 'Next', exact: true }).waitFor();
  await settle(page);
  await visit('level-discover');
  while (await page.getByRole('button', { name: 'Next', exact: true }).isVisible()) {
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Let us play' }).click();
  await page.locator('#qt-prompt').waitFor();
  await settle(page);
  await visit('level-play-quick-tap');

  // Idle for 50 s on a fake clock: the Focus agent offers a break.
  await page.clock.install();
  await page.clock.fastForward(50_000);
  await page.getByRole('dialog', { name: 'Let us take a little break' }).waitFor();
  await settle(page);
  await visit('break-offer');
  await page.getByRole('button', { name: 'Take a Break' }).click();
  await page.getByRole('dialog', { name: 'Focus break' }).waitFor();
  await settle(page);
  await visit('break-rest');
  await page.getByRole('button', { name: /Ready/ }).click();
  await page.locator('#qt-prompt').waitFor();

  // First question: one wrong try, so the level has something to review.
  const first = conceptFor(await page.locator('#qt-prompt').textContent());
  const wrong = page
    .locator('.qt-option')
    .filter({ hasNotText: new RegExp(`^${first.title}$`) })
    .first();
  await wrong.click();
  await page.getByRole('button', { name: 'Check Answer' }).click();
  await settle(page);
  await visit('level-play-try-again');
  for (let i = 0; i < 5; i++) {
    if (i > 0) await page.locator('#qt-prompt').waitFor();
    const concept = conceptFor(await page.locator('#qt-prompt').textContent());
    await page.getByRole('button', { name: concept.title, exact: true }).click();
    await page.getByRole('button', { name: 'Check Answer' }).click();
    if (i === 0) {
      await settle(page);
      await visit('level-play-right-answer');
    }
    await page.getByRole('button', { name: /^(Next question|Continue)$/ }).click();
  }
  await page.getByRole('button', { name: 'Start review' }).waitFor();
  await settle(page);
  await visit('level-understand');
  await page.getByRole('button', { name: 'Start review' }).click();
  await page.locator('#qt-prompt').waitFor();
  await settle(page);
  await visit('level-review');
  const review = conceptFor(await page.locator('#qt-prompt').textContent());
  await page.getByRole('button', { name: review.title, exact: true }).click();
  await page.getByRole('button', { name: 'Check Answer' }).click();
  await page.getByRole('button', { name: /^(Next question|Continue)$/ }).click();
  await page.getByText('Level complete!').waitFor();
  await page.waitForTimeout(1500);
  await visit('level-complete');

  await page.getByRole('button', { name: 'Back to map' }).click();
  await page.getByRole('button', { name: 'Faith Village. Playable' }).waitFor();
  await settle(page);
  await visit('map-after-level');
  await page.getByRole('button', { name: 'Journeys', exact: true }).last().click();
  await settle(page);
  await visit('journeys-tab');
  await page.getByRole('button', { name: 'Rewards', exact: true }).last().click();
  await settle(page);
  await visit('rewards');
  await page.getByRole('button', { name: 'Profile', exact: true }).last().click();
  await settle(page);
  await visit('profile');
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('dialog', { name: 'Settings' }).waitFor();
  await settle(page);
  await visit('settings');
  await page.getByRole('button', { name: 'Done' }).click();
}

/** Seeded player: the match and sort levels, and the reset dialog. */
export async function walkSeededLevels(page: Page, visit: Visit) {
  await steadyPage(page, true);
  for (const [title, name] of [
    ['Match the Pillars of Islam', 'match'],
    ['Faith Knowledge Challenge', 'sort'],
  ] as const) {
    await startToMap(page, visit, false);
    await page.getByRole('button', { name: 'Faith Village. Playable' }).click();
    await page.getByRole('heading', { name: 'World levels' }).waitFor();
    await settle(page);
    if (name === 'match') await visit('world-seeded');
    await page.locator('.level-card', { hasText: title }).getByRole('button').click();
    await page.getByRole('button', { name: 'Let us play' }).waitFor();
    await settle(page);
    await visit(`level-discover-recap-${name}`);
    await page.getByRole('button', { name: 'Let us play' }).click();
    await page.locator(name === 'match' ? '.match-game' : '.sort-game').waitFor();
    await settle(page);
    await visit(`level-play-${name}`);
  }
  await startToMap(page, visit, false);
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('button', { name: 'Reset saved progress' }).click();
  await page.getByRole('dialog', { name: 'Reset the demo?' }).waitFor();
  await settle(page);
  await visit('reset-dialog');
}

/** The read-only report page, with the report API answered locally. */
export async function walkReport(page: Page, visit: Visit) {
  await steadyPage(page);
  await page.goto(`/#/report/${REPORT_TOKEN}`);
  await page.getByRole('heading', { name: 'Learning report' }).waitFor();
  await page.getByText('Today was a calm session with steady progress.').waitFor();
  await settle(page);
  await visit('report');
}
