import { expect, test, type Page } from '@playwright/test';
import { openMap } from './helpers';
import { walkFreshJourney, walkSeededLevels, type Visit } from './screens';

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

test('reduced motion: Pipit is on the quest at once and nothing animates', async ({ page }) => {
  await openMap(page);
  const pipit = page.locator('.am-pipit');
  await expect(pipit).toHaveAttribute('data-landing', 'true');
  const styles = await pipit.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { transition: cs.transitionDuration, animation: cs.animationName };
  });
  expect(styles.transition).toMatch(/^0s/);
  expect(styles.animation).toBe('none');
});

/** Animations that are still playing. Finished and idle ones do not count. */
const running = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === 'running')
      .map((a) => `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? 'animation'} on ${(a.effect as KeyframeEffect | null)?.target?.className ?? '?'}`),
  );

test('reduced motion: nothing animates on any screen, and no confetti is thrown', async ({ page }) => {
  const stillRunning: string[] = [];
  let confetti = 0;
  const visit: Visit = async (name) => {
    const found = await running(page);
    stillRunning.push(...found.map((f) => `${name}: ${f}`));
    confetti += await page.locator('.confetti-burst').count();
  };
  await walkFreshJourney(page, visit);
  await walkSeededLevels(page, visit);
  expect(stillRunning).toEqual([]);
  expect(confetti).toBe(0);
});

test('reduced motion: the map reveal is instant', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'fokusquest.progress.v1',
      JSON.stringify({
        version: 1,
        xp: 400,
        stars: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`faith-village-${n}`, 3])),
        completed: [1, 2, 3, 4, 5].map((n) => `faith-village-${n}`),
        revealed: ['faith-village'],
        pendingReveal: 'prayer-garden',
        settings: { reducedMotion: null, sound: false, avatar: 0 },
      }),
    );
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start Adventure' }).click();
  await page.getByRole('button', { name: 'Continue' }).first().click();
  await page.getByRole('button', { name: /Journey A: Islamic Studies/ }).click();
  await expect(page.getByRole('button', { name: /^Prayer Garden/ })).toBeVisible();
  await page.waitForTimeout(400);
  expect(await running(page)).toEqual([]);
  await expect(page.locator('.am-fog[data-parting="true"]')).toHaveCount(0);
});
