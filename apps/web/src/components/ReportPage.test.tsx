// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REPORT_DISCLAIMER } from '@fokus-quest/shared/agents/report';
import ReportPage from './ReportPage';
import { reportLink, reportTokenFromHash, type SessionReport } from '../lib/reportApi';

afterEach(cleanup);

const TOKEN = 'abcdefghijklmnopqrstuv';
const report: SessionReport = {
  intro: 'Today was a calm session.',
  source: 'template',
  disclaimer: 'ignored: the page always shows the fixed statement',
  facts: {
    levelsCompleted: 2,
    firstTryCorrect: 7,
    answers: 9,
    breaksTaken: 1,
    minutes: 12,
    practised: ['Shahada', 'Prayer'],
    revisitNext: ['Zakat'],
    adaptations: ['offer-hint', 'simplify-choices'],
  },
};

const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('ReportPage (Req 5.3, 5.4, 7.3, 7.5)', () => {
  it('shows facts from the API, the fixed assessment statement, and no editing controls', async () => {
    const fetchFn = vi.fn(() => json(200, { report })) as unknown as typeof fetch;
    render(<ReportPage token={TOKEN} fetchFn={fetchFn} />);
    await screen.findByText('Today was a calm session.');
    expect(fetchFn).toHaveBeenCalledWith(`/api/v1/reports/${TOKEN}`, expect.anything());
    expect(screen.getByText('7 of 9 answers')).toBeTruthy();
    expect(screen.getByText('12 min')).toBeTruthy();
    expect(screen.getByText('Zakat')).toBeTruthy();
    expect(screen.getByText('A hint was offered')).toBeTruthy();
    expect(screen.getByText(REPORT_DISCLAIMER)).toBeTruthy();
    expect(screen.queryByText(/ignored/)).toBeNull();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(document.querySelectorAll('input, textarea, select')).toHaveLength(0);
  });

  it('says so when the report is unknown, malformed or the server fails', async () => {
    render(<ReportPage token={TOKEN} fetchFn={(() => json(404, { error: { code: 'NOT_FOUND', message: 'x' } })) as unknown as typeof fetch} />);
    await screen.findByText(/report was not found/);
    cleanup();

    const never = vi.fn();
    render(<ReportPage token="short" fetchFn={never as unknown as typeof fetch} />);
    await screen.findByText(/report was not found/);
    expect(never).not.toHaveBeenCalled();
    cleanup();

    render(<ReportPage token={TOKEN} fetchFn={(() => json(500, {})) as unknown as typeof fetch} />);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/could not be loaded/));
  });
});

describe('report links', () => {
  it('reads the token from the hash and builds links without a player id', () => {
    expect(reportTokenFromHash(`#/report/${TOKEN}`)).toBe(TOKEN);
    expect(reportTokenFromHash('#/other')).toBeNull();
    expect(reportTokenFromHash('')).toBeNull();
    expect(reportLink(TOKEN, { origin: 'https://x.test', pathname: '/fokus/' })).toBe(`https://x.test/fokus/#/report/${TOKEN}`);
  });
});
