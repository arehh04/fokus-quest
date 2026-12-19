import { expect, type Page } from '@playwright/test';
import { CONCEPTS } from '@fokus-quest/shared/data/content';

export const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'desktop', width: 1280, height: 800 },
] as const;

/** Title, adventurer and journey choice, ending on the Islamic Studies map. */
export async function openMap(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start Adventure' }).click();
  await page.getByRole('button', { name: 'Continue' }).first().click();
  await page.getByRole('button', { name: /Journey A: Islamic Studies/ }).click();
  await expect(page.getByRole('button', { name: 'Faith Village. Playable' })).toBeVisible();
}

/** Faith Village level 1 with perfect answers, ending on the Level complete scene. */
export async function playLevelOne(page: Page) {
  await page.getByRole('button', { name: 'Faith Village. Playable' }).click();
  await page.getByRole('button', { name: /^Play$/ }).first().click();
  while (await page.getByRole('button', { name: 'Next', exact: true }).isVisible()) {
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Let us play' }).click();
  for (let i = 0; i < 5; i++) {
    const prompt = await page.locator('#qt-prompt').textContent();
    const concept = CONCEPTS.find((c) => c.prompt === prompt);
    expect(concept, `no concept for prompt "${prompt}"`).toBeTruthy();
    await page.getByRole('button', { name: concept!.title, exact: true }).click();
    await page.getByRole('button', { name: 'Check Answer' }).click();
    await page.getByRole('button', { name: /^(Next question|Continue)$/ }).click();
  }
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('img', { name: 'Level complete' }).or(page.getByText('Level complete!'))).toBeVisible();
}

export async function noHorizontalScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(0);
}
