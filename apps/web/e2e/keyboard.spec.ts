import { expect, test, type Page } from '@playwright/test';
import { CONCEPTS } from '@fokus-quest/shared/data/content';

test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });

/** Name of the focused element as a person would read it: aria-label, else its text. */
function focusedName(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return el && el !== document.body ? (el.getAttribute('aria-label') ?? el.innerText ?? '').trim() : '';
  });
}

const matches = (name: string, want: string | RegExp) => (typeof want === 'string' ? name === want : want.test(name));

/** Tabs forward until `want` has focus, then checks the focus ring is drawn on it. */
async function focus(page: Page, want: string | RegExp, max = 60) {
  const seen: string[] = [];
  for (let i = 0; i <= max; i++) {
    const name = await focusedName(page);
    if (name && matches(name, want)) {
      const ring = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const cs = getComputedStyle(el);
        return { outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2, matchesVisible: el.matches(':focus-visible') };
      });
      expect(ring.matchesVisible, `"${name}" is focus-visible`).toBe(true);
      expect(ring.outline, `"${name}" shows a focus ring`).toBe(true);
      return seen;
    }
    seen.push(name);
    await page.keyboard.press('Tab');
  }
  throw new Error(`Never reached ${String(want)} by Tab. Visited: ${seen.join(' > ')}`);
}

async function activate(page: Page, want: string | RegExp) {
  const before = await focus(page, want);
  await page.keyboard.press('Enter');
  return before;
}

test('keyboard only: title to level complete, in a sensible focus order', async ({ page }) => {
  await page.goto('/');
  await activate(page, 'Start Adventure');
  await activate(page, 'Continue');
  await activate(page, /Journey A: Islamic Studies/);

  // Map: the header controls come before the map, the map before the bottom navigation.
  await page.getByRole('button', { name: 'Faith Village. Playable' }).waitFor();
  await page.getByRole('button', { name: 'Open player profile' }).focus();
  const order: string[] = ['Open player profile'];
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    order.push(await focusedName(page));
  }
  const at = (re: RegExp | string) => order.findIndex((n) => (typeof re === 'string' ? n === re : re.test(n)));
  expect(at('Open player profile')).toBeGreaterThanOrEqual(0);
  expect(at('Open player profile')).toBeLessThan(at('Settings'));
  expect(at('Settings')).toBeLessThan(at('Faith Village. Playable'));
  expect(at('Faith Village. Playable')).toBeLessThan(at('Map'));

  await activate(page, 'Faith Village. Playable');
  await activate(page, /^Play$/);
  for (let i = 0; i < 6 && (await page.getByRole('button', { name: 'Next', exact: true }).isVisible()); i++) {
    await activate(page, 'Next');
  }
  await activate(page, 'Let us play');
  for (let i = 0; i < 5; i++) {
    const prompt = await page.locator('#qt-prompt').textContent();
    const concept = CONCEPTS.find((c) => c.prompt === prompt);
    expect(concept, `no concept for prompt "${prompt}"`).toBeTruthy();
    await activate(page, concept!.title);
    await activate(page, 'Check Answer');
    await activate(page, /^(Next question|Continue)$/);
  }
  await activate(page, 'Continue');
  await page.getByText('Level complete!').waitFor();
  await focus(page, 'Back to map');
});

test('dialogs trap focus, close on Escape and give focus back', async ({ page }) => {
  await page.goto('/');
  await activate(page, 'Start Adventure');
  await activate(page, 'Continue');
  await activate(page, /Journey A: Islamic Studies/);
  await page.getByRole('button', { name: 'Faith Village. Playable' }).waitFor();

  await activate(page, 'Settings');
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await expect(dialog).toBeVisible();
  const inside = () => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
  expect(await inside()).toBe(true);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await inside(), `Tab ${i + 1} stays inside the dialog`).toBe(true);
  }
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await inside(), `Shift+Tab ${i + 1} stays inside the dialog`).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await focusedName(page)).toBe('Settings');
});
