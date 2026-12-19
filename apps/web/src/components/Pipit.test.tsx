// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Pipit, { PipitBird } from './Pipit';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stubSpeech() {
  const speak = vi.fn();
  vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn() });
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string, public lang = '') {} });
  Object.defineProperty(window, 'speechSynthesis', { value: { speak, cancel: vi.fn() }, configurable: true });
  return speak;
}

describe('Pipit', () => {
  it('renders four visibly different moods', () => {
    const shapes = (['cheer', 'calm', 'proud', 'gentle'] as const).map((mood) => {
      const { container, unmount } = render(<PipitBird mood={mood} />);
      const svg = container.querySelector('svg')!;
      expect(svg.getAttribute('data-mood')).toBe(mood);
      const html = svg.innerHTML;
      unmount();
      return html;
    });
    expect(new Set(shapes).size).toBe(4);
  });

  it('shows the line and speaks it only after a tap with sound on', () => {
    const speak = stubSpeech();
    render(<Pipit mood="cheer" text="Great job, keep going." soundOn />);
    expect(screen.getByText('Great job, keep going.')).toBeTruthy();
    expect(speak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /hear pipit/i }));
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it('disables the speak control while sound is off', () => {
    const speak = stubSpeech();
    render(<Pipit mood="calm" text="Take your time." soundOn={false} />);
    const btn = screen.getByRole('button') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    fireEvent.click(btn);
    expect(speak).not.toHaveBeenCalled();
  });

  it('disables the speak control and keeps the text when the browser has no speech', () => {
    Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
    render(<Pipit mood="gentle" text="Here when you are ready." soundOn />);
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Here when you are ready.')).toBeTruthy();
  });
});
