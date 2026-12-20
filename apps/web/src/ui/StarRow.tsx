import './ui.css';

export function StarRow({ stars, max = 3 }: { stars: number; max?: number }) {
  return (
    <span className="fq-stars" role="img" aria-label={`${stars} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className="fq-star" data-on={i < stars} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}
