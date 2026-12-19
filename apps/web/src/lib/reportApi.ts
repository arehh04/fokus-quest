import type { ReportFacts } from '@fokus-quest/shared/agents/report';

/** The read-only report as the API returns it. */
export interface SessionReport {
  facts: ReportFacts;
  intro: string;
  source: 'llm' | 'template';
  disclaimer: string;
}

export const REPORT_TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

export class ReportNotFound extends Error {}

/** Loads a report by its random token. Never takes a player id. */
export async function fetchReport(token: string, fetchFn: typeof fetch = fetch): Promise<SessionReport> {
  if (!REPORT_TOKEN.test(token)) throw new ReportNotFound();
  const res = await fetchFn(`/api/v1/reports/${token}`, { signal: AbortSignal.timeout(10_000) });
  if (res.status === 404) throw new ReportNotFound();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return ((await res.json()) as { report: SessionReport }).report;
}

/** `#/report/<token>` gives the token. The hash keeps the page working on a static host. */
export function reportTokenFromHash(hash: string): string | null {
  const m = /^#\/report\/([^/?#]+)$/.exec(hash);
  return m ? decodeURIComponent(m[1]!) : null;
}

export function reportLink(token: string, loc: Pick<Location, 'origin' | 'pathname'> = window.location): string {
  return `${loc.origin}${loc.pathname}#/report/${token}`;
}
