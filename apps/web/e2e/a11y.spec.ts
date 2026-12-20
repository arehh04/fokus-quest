import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { VIEWPORTS } from './helpers';
import { walkFreshJourney, walkReport, walkSeededLevels, type Visit } from './screens';

/** Serious and critical axe findings fail the test. Every screen, three viewports. */
for (const vp of VIEWPORTS) {
  test.describe(`axe ${vp.name} ${vp.width}px`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.width < 1000, reducedMotion: 'reduce' });

    for (const [label, walk] of [
      ['journey', walkFreshJourney],
      ['seeded levels', walkSeededLevels],
      ['report page', walkReport],
    ] as const) {
      test(`no serious or critical violations: ${label}`, async ({ page }) => {
        const failures: string[] = [];
        const visit: Visit = async (name) => {
          const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
          for (const v of violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
            failures.push(`${name}: ${v.id} (${v.impact}) ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
          }
        };
        await walk(page, visit);
        expect(failures).toEqual([]);
      });
    }
  });
}
