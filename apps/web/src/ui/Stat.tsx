import './ui.css';

/** A labelled number. Must sit inside a <dl>; use StatList for that. */
export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="fq-stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function StatList({ children }: { children: React.ReactNode }) {
  return <dl style={{ display: 'flex', gap: 'var(--space-4)', margin: 0 }}>{children}</dl>;
}
