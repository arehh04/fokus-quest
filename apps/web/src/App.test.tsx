// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';
import { CONCEPTS, LEVELS } from '@fokus-quest/shared/data/content';
import { STORAGE_KEY, defaultProgress } from '@fokus-quest/shared/progress';
import type { Concept, Progress } from '@fokus-quest/shared/types';

const click = (el: HTMLElement) => fireEvent.click(el);
const btn = (name: string | RegExp) => screen.getByRole('button', { name });
const radio = (name: string) => screen.getByRole('radio', { name });

/** Saved progress with levels 1 and 2 of Faith Village done (3 + 2 stars, 70 XP). */
function seed(partial: Partial<Progress> = {}) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...defaultProgress(),
      xp: 70,
      completed: ['faith-village-1', 'faith-village-2'],
      stars: { 'faith-village-1': 3, 'faith-village-2': 2 },
      ...partial,
    }),
  );
}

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
    click(btn('Check Answer'));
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
    const view = render(<App skipIntro />);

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
    expect(screen.getAllByRole('button').filter((b) => b.className.includes('option'))).toHaveLength(3);
    expect((btn('Check Answer') as HTMLButtonElement).disabled).toBe(true);
    click(wrongOptions[0]);
    click(btn('Check Answer'));
    expect(screen.getByText(/Good try|Almost there|Thank you for trying/)).toBeTruthy();
    click(wrongOptions[1]);
    click(btn('Check Answer'));
    // Any approved "simplify-choices" companion line may be chosen (picked by seed).
    expect(screen.getByText(/little easier|calmer version|fewer choices together/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Need a hint?' })).toBeTruthy();
    expect(screen.getAllByRole('button').filter((b) => b.className.includes('option'))).toHaveLength(2);

    // Finish the activity. The first concept needs review, the others do not.
    click(btn(first.title));
    click(btn('Check Answer'));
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
    render(<App skipIntro />);
    expect(screen.getByLabelText('40 experience points')).toBeTruthy();
    click(btn(/Journey A: Islamic Studies/));
    click(btn('Faith Village. Playable'));
    expect(screen.getAllByRole('button', { name: 'Locked' })).toHaveLength(3);
    expect(screen.getByRole('img', { name: '2 of 3 stars' })).toBeTruthy();
  });

  it('completes all five Faith Village levels with the three mini-games, then reveals the next region with the cloud reveal', () => {
    render(<App skipIntro />);
    openFaithVillage();
    startLevel(1);
    for (let order = 1; order <= 5; order++) {
      playPerfect(order);
      if (order < 5) click(btn('Next level'));
    }
    expect(screen.getByText(/Something is stirring in the mist/)).toBeTruthy();
    click(btn('Back to map'));

    // The reveal happens on the map itself (no full-screen dialog) and can be skipped.
    expect(screen.queryByRole('dialog', { name: /A new region appears/ })).toBeNull();
    expect(screen.getByRole('status', { name: '' }).textContent).toMatch(/A new region appears.*Prayer Garden/);
    expect(document.querySelector('.am-fog[data-parting="true"]')).toBeTruthy();
    click(btn('Skip'));
    expect(document.querySelector('.map-reveal')).toBeNull();
    expect(screen.getByRole('button', { name: 'Prayer Garden. Preview' })).toBeTruthy();

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.completed).toHaveLength(5);
    expect(saved.pendingReveal).toBeNull();
    expect(saved.revealed).toEqual(['prayer-garden']);
  });

  it('keeps the two journeys independent and does not play unverified Arabic content', () => {
    render(<App skipIntro />);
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

  it('resets the demo from the profile screen after confirmation', () => {
    seed({ xp: 99, completed: ['faith-village-1'], stars: { 'faith-village-1': 2 } });
    render(<App skipIntro />);
    expect(screen.getByLabelText('99 experience points')).toBeTruthy();
    click(btn('Profile'));
    click(btn('Reset demo'));
    expect(screen.getByRole('dialog', { name: 'Reset the demo?' })).toBeTruthy();
    click(btn('Yes, reset'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('0 experience points')).toBeTruthy();
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain('faith-village-1');
  });

  it('applies the reduced-motion setting', () => {
    const { container } = render(<App skipIntro />);
    click(btn('Settings'));
    click(screen.getByRole('checkbox', { name: /Reduce motion/ }));
    expect((container.querySelector('.app') as HTMLElement).dataset.reduced).toBe('true');
  });
});

describe('adventure shell', () => {
  it('runs Quick Tap on the illustrated quiz screen with live progress, XP, pause and exit', () => {
    seed({ xp: 30, completed: [], stars: {} });
    render(<App skipIntro />);
    click(btn(/Journey A: Islamic Studies/));
    click(btn('Faith Village. Playable'));
    startLevel(1);
    discover();

    expect(screen.getByText('Question 1 of 5')).toBeTruthy();
    expect(screen.getByLabelText('30 experience points')).toBeTruthy();
    expect(btn('Read the question aloud')).toBeTruthy();

    click(btn('Take a break'));
    expect(screen.getByRole('dialog', { name: 'Focus break' })).toBeTruthy();
    click(btn("I'm Ready!"));
    expect(screen.queryByRole('dialog', { name: 'Focus break' })).toBeNull();

    answerQuickTap(1);
    expect(screen.getByText('Question 2 of 5')).toBeTruthy();
    click(btn('Exit level'));
    expect(screen.getByRole('heading', { name: 'Faith Village' })).toBeTruthy();
  });
  it('opens on the title scene, lets the player choose an adventurer, then shows the journeys', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Fokus Quest' })).toBeTruthy();
    click(btn('Turn sounds on'));
    expect(btn('Turn sounds off').getAttribute('aria-pressed')).toBe('true');
    click(btn('Start Adventure'));

    expect(screen.getByRole('heading', { name: 'Choose your adventurer' })).toBeTruthy();
    expect(radio('Choose Ammar').getAttribute('aria-checked')).toBe('true');
    click(radio('Choose Aisyah'));
    expect(radio('Choose Aisyah').getAttribute('aria-checked')).toBe('true');
    click(btn('Continue'));

    expect(screen.getByText('Choose your journey')).toBeTruthy();
    expect(btn(/Journey B: Quran Reading/)).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.settings.avatar).toBe(1);
    expect(saved.settings.sound).toBe(true);
  });
  it('shows real totals in the HUD and on the Rewards screen', () => {
    seed();
    render(<App skipIntro />);
    expect(screen.getByLabelText('70 experience points')).toBeTruthy();
    expect(screen.getByLabelText('5 total stars')).toBeTruthy();
    const bar = screen.getByRole('progressbar', { name: 'Overall learning progress' });
    expect(bar.getAttribute('aria-valuenow')).toBe('2');
    expect(bar.getAttribute('aria-valuemax')).toBe('5');

    click(btn('Rewards'));
    expect(screen.getByRole('heading', { name: 'My learning progress' })).toBeTruthy();
    expect(btn('Rewards').getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('img', { name: '70 XP earned' })).toBeTruthy();
    expect(screen.getByRole('img', { name: '5 / 15 Stars collected' })).toBeTruthy(); // 5 levels x 3 stars
    expect(screen.getByRole('img', { name: '2 / 5 Levels completed' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'First Level: earned' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Pillar Explorer: finish Faith Village' })).toBeTruthy();

    // Continue Adventure opens the next unfinished level.
    click(btn('Continue Adventure'));
    expect(screen.getByRole('heading', { name: 'Level 3: Discover the Six Pillars of Faith' })).toBeTruthy();
  });

  it('continues the next quest from the Journeys tab and hides the navigation during play', () => {
    seed();
    render(<App skipIntro />);
    click(btn('Journeys'));
    expect(screen.getByRole('heading', { name: 'Choose your journey' })).toBeTruthy();
    expect(screen.getByText('2 of 5 levels')).toBeTruthy();
    expect(screen.getByText('Coming soon')).toBeTruthy();
    click(btn(/Journey A: Islamic Studies/));

    expect(btn('Faith Village. Playable').className).toContain('s-in-progress');
    expect(btn('Prayer Garden. Hidden in the mist').className).toContain('s-locked');

    click(btn('Continue quest'));
    expect(screen.getByRole('heading', { name: 'Level 3: Discover the Six Pillars of Faith' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).toBeNull();

    click(btn('Exit level'));
    expect(screen.getByRole('heading', { name: 'Faith Village' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeTruthy();
  });

  it('explains locked worlds instead of offering a Play button', () => {
    render(<App skipIntro />);
    click(btn(/Journey A: Islamic Studies/));
    click(btn('Prayer Garden. Hidden in the mist'));
    expect(screen.getByRole('heading', { name: 'Hidden in the mist' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
    click(btn('Okay'));
    expect(btn('Faith Village. Playable')).toBeTruthy();
  });

  it('lets the player choose an explorer avatar and keeps the choice', () => {
    render(<App skipIntro />);
    click(btn('Open player profile'));
    expect(screen.getByRole('heading', { name: 'Ammar' })).toBeTruthy();
    click(radio('Choose Aisyah'));
    expect(radio('Choose Aisyah').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Aisyah' })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).settings.avatar).toBe(1);
    click(radio('Choose Nur'));
    expect(screen.getByRole('heading', { name: 'Nur' })).toBeTruthy();
    expect(radio('Choose Aisyah').getAttribute('aria-checked')).toBe('false');
  });

  it('shows the Faith Village stones with the real level state and opens a level from its stone', () => {
    seed();
    render(<App skipIntro />);
    click(btn(/Journey A: Islamic Studies/));
    click(btn('Faith Village. Playable'));

    const map = screen.getByRole('group', { name: 'Faith Village map' });
    const stone = (n: number) => within(map).getByRole('button', { name: new RegExp(`^Level ${n}:`) });
    expect(stone(1).getAttribute('aria-label')).toContain('Completed, 3 of 3 stars');
    expect(stone(2).getAttribute('aria-label')).toContain('Completed, 2 of 3 stars');
    expect(stone(3).getAttribute('aria-label')).toContain('Ready to play');
    expect(stone(3).className).toContain('s-next');
    expect((stone(4) as HTMLButtonElement).disabled).toBe(true);
    expect((stone(5) as HTMLButtonElement).disabled).toBe(true);

    click(stone(3));
    expect(screen.getByRole('heading', { name: 'Level 3: Discover the Six Pillars of Faith' })).toBeTruthy();
  });
});
