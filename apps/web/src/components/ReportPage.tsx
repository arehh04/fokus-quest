import { useEffect, useState } from 'react';
import { REPORT_DISCLAIMER, type ReportAdaptationKind, type ReportFacts } from '@fokus-quest/shared/agents/report';
import { fetchReport, ReportNotFound, type SessionReport } from '../lib/reportApi';
import { Card } from '../ui';
import { PendingBadge } from './Bits';
import '../screens/report.css';

const ADAPTATION_TEXT: Record<ReportAdaptationKind, string> = {
  'simplify-choices': 'Fewer choices were shown',
  'offer-hint': 'A hint was offered',
  'switch-activity': 'The activity was switched',
  'offer-break': 'A short break was offered',
  'gentle-nudge': 'A gentle nudge was shown',
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="report-stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function List({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <Card className="report-list">
      <h2>{title}</h2>
      {items.length === 0 ? (
        <p className="note">{empty}</p>
      ) : (
        <ul>
          {items.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Statistics come from the server facts only. The introduction is text, never a source of numbers. */
export function ReportView({ report }: { report: SessionReport }) {
  const f: ReportFacts = report.facts;
  return (
    <article className="report" aria-labelledby="report-title">
      <h1 id="report-title">Learning report</h1>
      <p className="report-intro">{report.intro}</p>
      <p className="note">{report.source === 'llm' ? 'Introduction written with AI help and checked by the game.' : 'Introduction from a fixed template.'}</p>

      <dl className="report-stats">
        <Stat label="Levels completed" value={f.levelsCompleted} />
        <Stat label="Right on the first try" value={`${f.firstTryCorrect} of ${f.answers} answers`} />
        <Stat label="Breaks taken" value={f.breaksTaken} />
        <Stat label="Time played" value={`${f.minutes} min`} />
      </dl>

      <List title="Practised" items={f.practised} empty="Nothing practised yet." />
      <List title="Good to revisit next" items={f.revisitNext} empty="Nothing to revisit. Well done." />
      <List title="Focus support used" items={f.adaptations.map((a) => ADAPTATION_TEXT[a])} empty="No extra support was needed." />

      <p className="report-disclaimer">{REPORT_DISCLAIMER}</p>
      <PendingBadge />
    </article>
  );
}

type Load = { state: 'loading' } | { state: 'ready'; report: SessionReport } | { state: 'missing' } | { state: 'error' };

/** Read-only page opened from a link. It has no editing controls. */
export default function ReportPage({ token, fetchFn }: { token: string; fetchFn?: typeof fetch }) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  useEffect(() => {
    let live = true;
    setLoad({ state: 'loading' });
    fetchReport(token, fetchFn)
      .then((report) => live && setLoad({ state: 'ready', report }))
      .catch((e: unknown) => live && setLoad({ state: e instanceof ReportNotFound ? 'missing' : 'error' }));
    return () => {
      live = false;
    };
  }, [token, fetchFn]);

  return (
    <main className="app report-page">
      {load.state === 'loading' && <p role="status">Loading report</p>}
      {load.state === 'missing' && <p role="alert">This report was not found. Check the link.</p>}
      {load.state === 'error' && <p role="alert">The report could not be loaded. Please try again later.</p>}
      {load.state === 'ready' && <ReportView report={load.report} />}
    </main>
  );
}
