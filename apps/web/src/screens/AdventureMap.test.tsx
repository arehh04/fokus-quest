// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultProgress } from '@fokus-quest/shared/progress';
import { LEVELS } from '@fokus-quest/shared/data/content';
import type { Progress } from '@fokus-quest/shared/types';
import AdventureMap, { REVEAL_MS } from './AdventureMap';
import { MotionProvider } from '../design/MotionProvider';

const withMotion = (ui: React.ReactElement, reduced = false) => <MotionProvider reduced={reduced}>{ui}</MotionProvider>;

const village = LEVELS.filter((l) => l.worldId === 'faith-village');
const revealing: Progress = {
  ...defaultProgress(),
  completed: village.map((l) => l.id),
  revealed: ['prayer-garden'],
  pendingReveal: 'prayer-garden',
};
const fresh = defaultProgress();

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('on-map cloud reveal (Req 16.3, 16.6)', () => {
  it('parts the mist, then reports completion after the animation time', () => {
    const done = vi.fn();
    render(withMotion(<AdventureMap journey="A" progress={revealing} justRevealed="prayer-garden" onRevealDone={done} onOpenWorld={() => {}} />));
    expect(document.querySelector('.am-fog[data-parting="true"]')).toBeTruthy();
    expect(done).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(REVEAL_MS));
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('skips on demand', () => {
    const done = vi.fn();
    render(withMotion(<AdventureMap journey="A" progress={revealing} justRevealed="prayer-garden" onRevealDone={done} onOpenWorld={() => {}} />));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('shows the final state at once under reduced motion', () => {
    const done = vi.fn();
    render(withMotion(<AdventureMap journey="A" progress={revealing} justRevealed="prayer-garden" reducedMotion onRevealDone={done} onOpenWorld={() => {}} />, true));
    expect(done).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.am-fog[data-parting="true"]')).toBeNull();
  });
});

describe('Pipit flight to the next quest (Req 16.4, 16.6)', () => {
  it('starts away from the quest, then lands there with a catalog line', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 0));
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
    render(withMotion(<AdventureMap journey="A" progress={fresh} questWorldId="faith-village" justRevealed={null} onOpenWorld={() => {}} />));
    const pipit = document.querySelector('.am-pipit') as HTMLElement;
    expect(pipit.dataset.landing).toBe('false');
    const startTop = pipit.style.getPropertyValue('--y');
    act(() => void vi.advanceTimersByTime(5));
    expect(pipit.dataset.landing).toBe('true');
    expect(pipit.style.getPropertyValue('--y')).not.toBe(startTop);
    expect(pipit.querySelector('.am-pipit-bubble')?.textContent?.length).toBeGreaterThan(0);
    vi.unstubAllGlobals();
  });

  it('lands immediately under reduced motion and is absent without a next quest', () => {
    const { unmount } = render(withMotion(<AdventureMap journey="A" progress={fresh} questWorldId="faith-village" justRevealed={null} reducedMotion onOpenWorld={() => {}} />, true));
    expect((document.querySelector('.am-pipit') as HTMLElement).dataset.landing).toBe('true');
    unmount();
    render(withMotion(<AdventureMap journey="A" progress={fresh} justRevealed={null} onOpenWorld={() => {}} />));
    expect(document.querySelector('.am-pipit')).toBeNull();
  });
});
