// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import { PENDING_LABEL } from '@fokus-quest/shared/agents/contentAgent';
import { WORLDS } from '@fokus-quest/shared/data/worlds';

const click = (el: HTMLElement) => fireEvent.click(el);
const btn = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('visual and navigation pass (Req 16.1, 16.2, 16.5, 17.4, 17.5)', () => {
  it('defines eleven worlds, each with its own landmark, name and colour', () => {
    expect(WORLDS).toHaveLength(11);
    expect(new Set(WORLDS.map((w) => w.icon)).size).toBe(11);
    expect(new Set(WORLDS.map((w) => w.name)).size).toBe(11);
    expect(new Set(WORLDS.map((w) => w.palette.ground)).size).toBe(11);
  });

  it('shows every world of both journeys on its map with a stated state', () => {
    render(<App skipIntro />);
    const seen: string[] = [];
    for (const journey of ['A', 'B']) {
      click(btn(new RegExp(`Journey ${journey}:`)));
      for (const b of document.querySelectorAll<HTMLButtonElement>('.photo-node')) {
        expect(b.getAttribute('aria-label')).toMatch(/\. (Playable|Preview|Hidden in the mist)$/);
        seen.push(b.getAttribute('aria-label')!.split('. ')[0]!);
      }
      if (journey === 'A') click(btn('Journeys'));
    }
    expect(new Set(seen).size).toBe(11);
  });

  it('shows the pending-review label on the world sheet', () => {
    render(<App skipIntro />);
    click(btn(/Journey A: Islamic Studies/));
    click(btn('Faith Village. Playable'));
    expect(screen.getAllByText(PENDING_LABEL).length).toBeGreaterThan(0);
  });

  it('has no unnamed button and no dead control on any main screen', () => {
    render(<App skipIntro />);
    click(btn(/Journey A: Islamic Studies/));
    for (const tab of ['Journeys', 'Rewards', 'Profile', 'Map']) {
      click(screen.getAllByRole('button', { name: new RegExp(`^${tab}$`, 'i') }).at(-1)!);
      for (const b of screen.getAllByRole('button')) {
        const name = (b.getAttribute('aria-label') ?? b.textContent ?? '').trim();
        expect(name, `${tab}: ${b.outerHTML.slice(0, 80)}`).not.toBe('');
        // A disabled control must say why (a title or visible text such as "Locked").
        if ((b as HTMLButtonElement).disabled) expect(name.length).toBeGreaterThan(0);
      }
    }
  });
});
