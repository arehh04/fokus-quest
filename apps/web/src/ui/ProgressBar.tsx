import './ui.css';

export function ProgressBar({ value, max = 100, label }: { value: number; max?: number; label: string }) {
  const now = Math.min(max, Math.max(0, value));
  return (
    <div className="fq-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={now}>
      <span style={{ width: `${max > 0 ? (now / max) * 100 : 0}%` }} />
    </div>
  );
}
