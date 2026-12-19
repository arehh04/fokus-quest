// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';
import { CONCEPTS, LEVELS } from '@fokus-quest/shared/data/content';
import { STORAGE_KEY } from '@fokus-quest/shared/progress';
import type { Concept } from '@fokus-quest/shared/types';

const click = (el: HTMLElement) => fireEvent.click(el);
const btn = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

function openFaithVillage() {
  click(btn(/Journey A: Islamic Studies/));
  click(btn('Faith Village. Playable'));
}

function startLevel(order: number) {
  const buttons = screen.getAllByRole('button', { name: /^(Play|Play again|Locked)$/ });
  click(buttons[order - 1]);
}

function discover() {
  while (screen.queryByRole('button', { name: 'Next' })) click(btn('Next'));
  click(btn('Let us play'));
}

function currentQuickTapConcept(): Concept {
  const text = document.getElementById('qt-prompt')!.textContent;
  return CONCEPTS.find((c) => c.prompt === text)!;
}

function answerQuickTap(count: number) {
  for (let i = 0; i < count; i++) {
    click(btn(currentQuickTapConcept().title));
    click(btn(/^(Next question|Continue)$/));
  }
}

function matchAll(ids: string[]) {
  for (const id of ids) {
    const c = CONCEPTS.find((x) => x.id === id)!;
    click(within(screen.getByRole('group', { name: 'Pillars' })).getByRole('button', { name: c.title }));
    click(within(screen.getByRole('group', { name: 'Meanings' })).getByRole('button', { name: c.meaning }));
  }
  click(btn('Continue'));
}

function sortAll(ids: string[]) {
  for (const id of ids) {
    const c = CONCEPTS.find((x) => x.id === id)!;
    click(within(screen.getByRole('group', { name: 'Pillars to sort' })).getByRole('button', { name: c.title }));
    const label = c.group === 'rukun-islam' ? 'Rukun Islam' : 'Rukun Iman';
    click(
      screen.getAllByRole('button').find((b) => b.className.includes('group-box') && b.textContent?.startsWith(label))!,
    );
  }
  click(btn('Continue'));
}

function playPerfect(order: number) {
  const level = LEVELS[order - 1];
  discover();
  if (level.playType === 'quick-tap') answerQuickTap(level.playConceptIds.length);
  else if (level.playType === 'match-pair') matchAll(level.playConceptIds);
  else sortAll(level.playConceptIds);
  click(btn('Continue'));
  expect(screen.getByText('Level complete!')).toBeTruthy();
}

describe('player journey', () => {
  it('lets a player choose a journey, play a level with an adaptation, earn rewards, unlock the next level and keep progress after a refresh', () => {
    const view = render(<App />);

    // Map: both journeys can be chosen.
    expect(screen.getByText('Choose your journey')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Journey B: Quran Reading/ })).toBeTruthy();

    openFaithVillage();
    expect(screen.getByText('Faith Village')).toBeTruthy();
    // Level 2 starts locked.
    expect(screen.getAllByRole('button', { name: 'Locked' })).toHaveLength(4);

    startLevel(1);
    // Demo content is labelled on the cards.
    expect(screen.getAllByText('Demo content — pending review').length).toBeGreaterThan(0);
    discover();

    // Two taps that need another try in a row make the Focus Agent simplify the game.
    const first = currentQuickTapConcept();
    const wrongOptions = screen
      .getAllByRole('button')
      .filter((b) => b.className.includes('option') && b.textContent !== first.title);
    expect(screen.getAllByRole('button').filter((b) => b.className.includes('option'))).toHaveLength(4);
    click(wrongOptions[0]);
    expect(screen.getByText(/Good try|Almost there|Thank you for trying/)).toBeTruthy();
    click(wrongOptions[1]);
    expect(screen.getByText(/little easier|calmer version/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Need a hint?' })).toBeTruthy();
    expect(screen.getAllByRole('button').filter((b) => b.className.includes('option'))).toHaveLength(2);

    // Finish the activity. The first concept needs review, the others do not.
    click(btn(first.title));
    click(btn('Next question'));
    answerQuickTap(4);

    // Understand: constructive feedback, nothing lost.
    expect(screen.getByText(/You got 4 of 5 on the first try/)).toBeTruthy();
    expect(screen.getByText(/Nothing was lost/)).toBeTruthy();
    click(btn('Start review'));
    answerQuickTap(1);

    // Progress: rewards and unlock.
    expect(screen.getByText('Level complete!')).toBeTruthy();
    expect(screen.getByText('+40 XP')).toBeTruthy();
    expect(screen.getByRole('img', { name: '2 of 3 stars' })).toBeTruthy();
    expect(screen.getByText(/Level 2 unlocked/)).toBeTruthy();

    // Back to the world: level 2 is open, level 1 stars are kept.
    click(btn('Back to world'));
    expect(screen.getAllByRole('button', { name: 'Locked' })).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Play again' })).toBeTruthy();

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.xp).toBe(40);
    expect(saved.completed).toEqual(['faith-village-1']);

    // Refresh: a new App instance reads the saved progress.
    view.unmount();
    render(<App />);
    expect(screen.getByText('40 XP')).toBeTruthy();
    click(btn(/Journey A: Islamic Studies/));
    click(btn('Faith Village. Playable'));
    expect(screen.getAllByRole('button', { name: 'Locked' })).toHaveLength(3);
    expect(screen.getByRole('img', { name: '2 of 3 stars' })).toBeTruthy();
  });

  it('completes all five Faith Village levels with the three mini-games, then reveals the next region with the cloud reveal', () => {
    render(<App />);
    openFaithVillage();
    startLevel(1);
    for (let order = 1; order <= 5; order++) {
      playPerfect(order);
      if (order < 5) click(btn('Next level'));
    }
    expect(screen.getByText(/Something is stirring in the mist/)).toBeTruthy();
    click(btn('Back to map'));

    expect(screen.getByRole('dialog', { name: /A new region appears/ })).toBeTruthy();
    expect(screen.getByText('Prayer Garden', { selector: 'strong' })).toBeTruthy();
    click(btn('Skip and continue'));
    expect(screen.queryByRole('dialog', { name: /A new region appears/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Prayer Garden. Preview' })).toBeTruthy();

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.completed).toHaveLength(5);
    expect(saved.pendingReveal).toBeNull();
    expect(saved.revealed).toEqual(['prayer-garden']);
  });

  it('keeps the two journeys independent and does not play unverified Arabic content', () => {
    render(<App />);
    click(btn(/Journey B: Quran Reading/));
    expect(screen.getByRole('button', { name: 'Letter Island. Preview' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sound Forest. Hidden in the mist' })).toBeTruthy();
    click(btn('Letter Island. Preview'));
    expect(screen.getByText(/verified Arabic letter content and approved recorded audio/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/[\u0600-\u06FF]/);
    click(btn('Okay'));

    // Switch to Journey A without finishing Journey B.
    click(btn('Journey A'));
    expect(screen.getByRole('button', { name: 'Faith Village. Playable' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Hidden in the mist/ })).toHaveLength(5);
  });

  it('resets the demo from the footer after confirmation', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        xp: 99,
        stars: {},
        completed: ['faith-village-1'],
        revealed: [],
        pendingReveal: null,
        settings: { reducedMotion: null, sound: false },
      }),
    );
    render(<App />);
    expect(screen.getByText('99 XP')).toBeTruthy();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    click(btn('Reset demo'));
    expect(confirm).toHaveBeenCalled();
    expect(screen.getByText('0 XP')).toBeTruthy();
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain('faith-village-1');
    confirm.mockRestore();
  });

  it('applies the reduced-motion setting', () => {
    const { container } = render(<App />);
    click(btn('Settings'));
    click(screen.getByRole('checkbox', { name: /Reduce motion/ }));
    expect((container.querySelector('.app') as HTMLElement).dataset.reduced).toBe('true');
  });
});
