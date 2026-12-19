import { expect, test } from '@playwright/test';
import { CONCEPTS } from '@fokus-quest/shared/data/content';
import { openMap, playLevelOne } from './helpers';

test.use({ viewport: { width: 390, height: 844 } });

test('keeps playing with the API stopped, then syncs when it is back', async ({ page, request }) => {
  let playerId = '';
  page.on('response', async (res) => {
    if (res.url().endsWith('/api/v1/players') && res.request().method() === 'POST') {
      playerId = ((await res.json()) as { playerId: string }).playerId;
    }
  });
  await openMap(page);
  // Stop the API: every call fails like a dead connection.
  await page.route('**/api/**', (route) => route.abort('connectionrefused'));
  await playLevelOne(page);
  await page.getByRole('button', { name: 'Back to map' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved on this device' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('status').filter({ hasText: 'Progress saved to server' })).toHaveCount(0);

  // The API is back: the engine reconnects on the online event.
  await page.unroute('**/api/**');
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByRole('status').filter({ hasText: 'Progress saved to server' })).toBeVisible({ timeout: 20_000 });
  expect(playerId).not.toBe('');
  const progress = (await (await request.get(`/api/v1/players/${playerId}/progress`)).json()) as { xpTotal: number };
  expect(progress.xpTotal).toBeGreaterThanOrEqual(20);
});

test('uses a valid fake-gateway round plan, and ignores a broken one', async ({ page }) => {
  const prompts: string[] = [];
  for (const body of [
    { plan: { activityType: 'quick-tap', itemIds: ['puasa', 'zakat', 'solat'], optionCount: 3, reasonKey: 'revisit_missed', source: 'llm' }, source: 'llm' },
    { plan: { activityType: 'quick-tap', itemIds: ['ghost', 'zakat', 'solat'], optionCount: 3, reasonKey: 'revisit_missed', source: 'llm' }, source: 'llm' },
  ]) {
    await page.route('**/api/v1/ai/quest-plan', (route) => route.fulfill({ json: body }));
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await openMap(page);
    await page.getByRole('button', { name: 'Faith Village. Playable' }).click();
    await page.getByRole('button', { name: /^Play$/ }).first().click();
    await page.waitForTimeout(500);
    while (await page.getByRole('button', { name: 'Next', exact: true }).isVisible()) {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Let us play' }).click();
    prompts.push((await page.locator('#qt-prompt').textContent()) ?? '');
    await page.unroute('**/api/v1/ai/quest-plan');
  }
  expect(prompts[0]).toBe(CONCEPTS.find((c) => c.id === 'puasa')!.prompt);
  expect(prompts[1]).not.toBe(prompts[0]);
});

test('the game works with every AI endpoint failing', async ({ page }) => {
  await page.route('**/api/v1/ai/**', (route) => route.fulfill({ status: 503, json: { error: { code: 'DB_UNAVAILABLE', message: 'x' } } }));
  await openMap(page);
  await playLevelOne(page);
});

test('shows an unknown report token as not found', async ({ page }) => {
  await page.goto('/#/report/abcdefghijklmnopqrstuv');
  await expect(page.getByText(/report was not found/)).toBeVisible();
  expect(page.url()).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
});

test('creates a learning report from the profile and opens it without a player id in the link', async ({ page }) => {
  await openMap(page);
  await playLevelOne(page);
  await page.getByRole('button', { name: 'Back to map' }).click();
  await page.getByRole('button', { name: 'Profile', exact: true }).last().click();
  await page.getByRole('button', { name: 'Learning report for a grown-up' }).click();
  const link = page.getByRole('link', { name: /#\/report\// });
  await expect(link).toBeVisible({ timeout: 30_000 });
  const href = (await link.getAttribute('href')) ?? '';
  expect(href).toMatch(/#\/report\/[A-Za-z0-9_-]{16,}$/);
  expect(href).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
  await page.goto(href);
  await expect(page.getByRole('heading', { name: 'Learning report' })).toBeVisible();
  await expect(page.getByText('This report summarises gameplay activity and is not a clinical, psychological or educational assessment.')).toBeVisible();
  await expect(page.getByText('Levels completed')).toBeVisible();
  expect(await page.getByRole('button').count()).toBe(0);
});
