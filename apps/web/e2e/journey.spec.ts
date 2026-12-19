import { expect, test } from '@playwright/test';
import { noHorizontalScroll, openMap, playLevelOne, VIEWPORTS } from './helpers';

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name} ${vp.width}px`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.width < 1000 });

    test('plays a level, saves it to the server and shows the saved state', async ({ page, request }) => {
      let playerId = '';
      page.on('response', async (res) => {
        if (res.url().endsWith('/api/v1/players') && res.request().method() === 'POST') {
          playerId = ((await res.json()) as { playerId: string }).playerId;
        }
      });
      await openMap(page);
      await noHorizontalScroll(page);
      await playLevelOne(page);
      await noHorizontalScroll(page);

      await page.getByRole('button', { name: 'Back to map' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Progress saved to server' })).toBeVisible({ timeout: 20_000 });

      // The server recomputed the reward from the events: a first completion is at least 20 XP.
      expect(playerId).not.toBe('');
      const res = await request.get(`/api/v1/players/${playerId}/progress`);
      expect(res.ok()).toBe(true);
      const progress = (await res.json()) as { xpTotal: number; levels: { levelId: string; bestStars: number; completions: number }[] };
      expect(progress.xpTotal).toBeGreaterThanOrEqual(20);
      expect(progress.levels.find((l) => l.levelId === 'faith-village-1')).toMatchObject({ completions: 1 });
      expect(progress.levels.find((l) => l.levelId === 'faith-village-1')!.bestStars).toBeGreaterThanOrEqual(2);
    });

    test('shows no horizontal scroll and no tiny controls on the main screens', async ({ page }) => {
      await openMap(page);
      for (const tab of ['Journeys', 'Rewards', 'Profile', 'Map']) {
        await page.getByRole('button', { name: tab, exact: true }).last().click();
        await noHorizontalScroll(page);
        await page.waitForTimeout(900); // let entrance animations finish before measuring
        const small = await page.evaluate(() =>
          [...document.querySelectorAll('button, a')]
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return r.width > 0 && r.height > 0 && (r.width < 32 || r.height < 32);
            })
            .map((e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 30)),
        );
        expect(small, `${tab}: controls under 32px`).toEqual([]);
      }
    });
  });
}
