// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONCEPTS } from '@fokus-quest/shared/data/content';
import { allowAiInTests } from './lib/aiApi';
import { createHttpTransport } from './offline/api';
import { createSyncEngine } from './offline/syncEngine';
import { openOfflineStore } from './offline/store';
import App from './App';
import ReportPage from './components/ReportPage';

const BASE = 'http://api.test';
const PID = '11111111-1111-4111-8111-111111111111';

const calls: { url: string; body: unknown }[] = [];
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
beforeEach(() => {
  localStorage.clear();
  calls.length = 0;
  // Relative API paths need an origin in Node's fetch.
  const real = globalThis.fetch;
  // jsdom's AbortSignal is not Node's, and Node's fetch refuses it, so the signal is dropped here.
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    real(typeof input === 'string' && input.startsWith('/') ? `${BASE}${input}` : input, { ...init, signal: undefined }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  allowAiInTests(false);
  vi.unstubAllGlobals();
});

const snapshot = { playerId: PID, asOfSeq: 0, xpTotal: 0, levels: [], worlds: [] };
const click = (el: HTMLElement) => fireEvent.click(el);
const btn = (name: string | RegExp) => screen.getByRole('button', { name });

function startFaithVillage1() {
  click(btn(/Journey A: Islamic Studies/));
  click(btn('Faith Village. Playable'));
  click(screen.getAllByRole('button', { name: /^(Play|Play again)$/ })[0]!);
}
function toPlay() {
  while (screen.queryByRole('button', { name: 'Next' })) click(btn('Next'));
  click(btn('Let us play'));
}

describe('AI paths in the game (Req 1.4, 4.1, 4.4, 8.5)', () => {
  it('uses a valid AI round plan at the Play boundary, and sends no content text', async () => {
    allowAiInTests(true);
    const plan = { activityType: 'quick-tap', itemIds: ['puasa', 'zakat', 'solat'], optionCount: 3, reasonKey: 'revisit_missed' };
    server.use(
      http.post(`${BASE}/api/v1/ai/quest-plan`, async ({ request }) => {
        calls.push({ url: request.url, body: await request.json() });
        return HttpResponse.json({ plan: { ...plan, source: 'llm' }, source: 'llm' });
      }),
    );
    render(<App skipIntro />);
    startFaithVillage1();
    await waitFor(() => expect(calls).toHaveLength(1));
    // The plan travels as identifiers and numbers only.
    const sent = JSON.stringify(calls[0]!.body);
    expect(sent).toContain('faith-village-1');
    for (const c of CONCEPTS.slice(0, 5)) expect(sent).not.toContain(c.prompt);

    toPlay();
    const first = document.getElementById('qt-prompt')!.textContent;
    expect(first).toBe(CONCEPTS.find((c) => c.id === 'puasa')!.prompt);
  });

  /** The first Play prompt of Faith Village level 1 with no AI at all. */
  function baselinePrompt(): string {
    const view = render(<App skipIntro />);
    startFaithVillage1();
    toPlay();
    const prompt = document.getElementById('qt-prompt')!.textContent!;
    view.unmount();
    localStorage.clear();
    return prompt;
  }

  it('plays the deterministic plan when the AI answers with an error', async () => {
    const baseline = baselinePrompt();
    allowAiInTests(true);
    server.use(http.post(`${BASE}/api/v1/ai/quest-plan`, () => HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status: 500 })));
    render(<App skipIntro />);
    startFaithVillage1();
    await new Promise((r) => setTimeout(r, 50));
    toPlay();
    expect(document.getElementById('qt-prompt')!.textContent).toBe(baseline);
  });

  it('rejects an out-of-scope AI plan and keeps the deterministic one', async () => {
    const baseline = baselinePrompt();
    allowAiInTests(true);
    server.use(
      http.post(`${BASE}/api/v1/ai/quest-plan`, () =>
        HttpResponse.json({ plan: { activityType: 'quick-tap', itemIds: ['ghost', 'zakat', 'solat'], optionCount: 3, reasonKey: 'revisit_missed', source: 'llm' }, source: 'llm' }),
      ),
    );
    render(<App skipIntro />);
    startFaithVillage1();
    await new Promise((r) => setTimeout(r, 50));
    toPlay();
    expect(document.getElementById('qt-prompt')!.textContent).toBe(baseline);
  });

  it('makes no AI request when the AI path is off', async () => {
    const seen = vi.fn();
    server.use(http.post(`${BASE}/api/v1/ai/*`, () => (seen(), HttpResponse.json({}))));
    render(<App skipIntro />);
    startFaithVillage1();
    toPlay();
    await new Promise((r) => setTimeout(r, 50));
    expect(seen).not.toHaveBeenCalled();
  });
});

describe('sync states over HTTP (Req 13.1 to 13.5)', () => {
  async function engineWith(handler: Parameters<typeof http.post>[1]) {
    server.use(
      http.post(`${BASE}/api/v1/players`, () => HttpResponse.json({ playerId: PID }, { status: 201 })),
      http.post(`${BASE}/api/v1/sync`, handler),
    );
    const store = await openOfflineStore(new IDBFactory(), 'it');
    const transport = createHttpTransport((input, init) => fetch(input, init));
    const timers: (() => void)[] = [];
    const engine = createSyncEngine({ store, transport, setTimer: (fn) => (timers.push(fn), timers.length), clearTimer: () => {} });
    const ev = await store.append('device', { sessionId: '33333333-3333-4333-8333-333333333333', type: 'session_started', payload: {} });
    return { store, engine, ev, timers };
  }

  it('goes from "Saved on this device" to "Progress saved to server" after acknowledgement', async () => {
    let ackId = '';
    const { engine, ev } = await engineWith(() => HttpResponse.json({ acknowledged: [ackId], rejected: [], progress: snapshot }));
    ackId = ev.eventId;
    await engine.refresh();
    expect(engine.state().status).toBe('saved_local');
    await engine.syncNow();
    expect(engine.state()).toMatchObject({ status: 'saved_server', queued: 0, rejected: 0 });
  });

  it('stays "Saved on this device" while the server is down, then recovers', async () => {
    let down = true;
    let ackId = '';
    const { engine, ev } = await engineWith(() =>
      down ? HttpResponse.json({}, { status: 503 }) : HttpResponse.json({ acknowledged: [ackId], rejected: [], progress: snapshot }),
    );
    ackId = ev.eventId;
    await engine.syncNow();
    expect(engine.state().status).toBe('saved_local');
    down = false;
    await engine.syncNow();
    expect(engine.state().status).toBe('saved_server');
  });

  it('shows "Some progress could not be synced" when the server rejects an event', async () => {
    let id = '';
    const { engine, ev } = await engineWith(() =>
      HttpResponse.json({ acknowledged: [], rejected: [{ eventId: id, code: 'VALIDATION_ERROR' }], progress: snapshot }),
    );
    id = ev.eventId;
    await engine.syncNow();
    expect(engine.state().status).toBe('rejected');
  });
});

describe('report page over HTTP (Req 7.3)', () => {
  it('loads a report by token and shows a not-found message for an unknown token', async () => {
    const token = 'abcdefghijklmnopqrstuv';
    server.use(
      http.get(`${BASE}/api/v1/reports/${token}`, () =>
        HttpResponse.json({
          report: {
            intro: 'A calm session.',
            source: 'template',
            disclaimer: 'x',
            facts: { levelsCompleted: 1, firstTryCorrect: 3, answers: 4, breaksTaken: 0, minutes: 5, practised: [], revisitNext: [], adaptations: [] },
          },
        }),
      ),
      http.get(`${BASE}/api/v1/reports/zzzzzzzzzzzzzzzzzzzz`, () => HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'n' } }, { status: 404 })),
    );
    render(<ReportPage token={token} />);
    await screen.findByText('A calm session.');
    cleanup();
    render(<ReportPage token="zzzzzzzzzzzzzzzzzzzz" />);
    await screen.findByText(/report was not found/);
  });
});
