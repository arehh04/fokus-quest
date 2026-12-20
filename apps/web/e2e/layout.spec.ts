import { expect, test } from '@playwright/test';
import { noHorizontalScroll, VIEWPORTS } from './helpers';
import { walkFreshJourney, walkReport, walkSeededLevels, type Visit } from './screens';

/** On every screen at every viewport: nothing scrolls sideways and every control is at least 32 px. */
for (const vp of VIEWPORTS) {
  test.describe(`layout ${vp.name} ${vp.width}px`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.width < 1000, reducedMotion: 'reduce' });

    for (const [label, walk] of [
      ['journey', walkFreshJourney],
      ['seeded levels', walkSeededLevels],
      ['report page', walkReport],
    ] as const) {
      test(`no horizontal scroll and no tiny targets: ${label}`, async ({ page }) => {
        const small: string[] = [];
        const visit: Visit = async (name) => {
          await noHorizontalScroll(page);
          const found = await page.evaluate(() =>
            [...document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="switch"], [role="radio"]')]
              .filter((e) => {
                const r = e.getBoundingClientRect();
                const cs = getComputedStyle(e);
                const hidden = cs.visibility === 'hidden' || cs.display === 'none' || e.closest('[aria-hidden="true"]');
                return !hidden && r.width > 1 && r.height > 1 && (r.width < 32 || r.height < 32);
              })
              .map((e) => `${(e.getAttribute('aria-label') ?? e.textContent ?? e.tagName).trim().slice(0, 30)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`),
          );
          small.push(...found.map((f) => `${name}: ${f}`));
        };
        await walk(page, visit);
        expect(small).toEqual([]);
      });
    }
  });
}
