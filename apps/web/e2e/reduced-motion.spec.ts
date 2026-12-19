import { expect, test } from '@playwright/test';
import { openMap } from './helpers';

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

test('reduced motion: Pipit is on the quest at once and nothing animates', async ({ page }) => {
  await openMap(page);
  const pipit = page.locator('.map-pipit');
  await expect(pipit).toHaveAttribute('data-landing', 'true');
  const styles = await pipit.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { transition: cs.transitionDuration, animation: cs.animationName };
  });
  expect(styles.transition).toMatch(/^0s/);
  expect(styles.animation).toBe('none');
});
