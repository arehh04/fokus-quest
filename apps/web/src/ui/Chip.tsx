import type { HTMLAttributes } from 'react';
import './ui.css';

export function Chip({ tone, ...rest }: HTMLAttributes<HTMLSpanElement> & { tone?: 'pending' }) {
  return <span className="fq-chip" data-tone={tone} {...rest} />;
}

/** The required label on lesson content that has not been reviewed yet. */
export function PendingBadge() {
  return <Chip tone="pending">Pending qualified review</Chip>;
}
