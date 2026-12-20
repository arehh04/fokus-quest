import { expect, test } from '@playwright/test';
import { VIEWPORTS } from './helpers';
import { walkFreshJourney, walkReport, walkSeededLevels, type Visit } from './screens';

/**
 * Screenshot baselines for every screen at three viewports. Motion is reduced so each frame is
 * the settled state. Regenerate deliberately: `npm run e2e -w @fokus-quest/web -- visual --update-snapshots`.
 */
for (const vp of VIEWPORTS) {
  test.describe(`visual ${vp.name} ${vp.width}px`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.width < 1000, reducedMotion: 'reduce' });

    for (const [label, walk] of [
      ['journey', walkFreshJourney],
      ['seeded levels', walkSeededLevels],
      ['report page', walkReport],
    ] as const) {
      test(`screens match their baselines: ${label}`, async ({ page }) => {
        const visit: Visit = async (name) => {
          await expect(page).toHaveScreenshot(`${vp.name}-${name}.png`, { maxDiffPixelRatio: 0.01, animations: 'disabled' });
        };
        await walk(page, visit);
      });
    }
  });
}
