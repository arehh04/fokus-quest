import type { ReactNode } from 'react';
import { Button, type ButtonProps } from './Button';

/** An icon-only button. The accessible name is required. */
export function IconButton({ label, icon, ...rest }: Omit<ButtonProps, 'children' | 'aria-label'> & { label: string; icon: ReactNode }) {
  return (
    <Button {...rest} aria-label={label} className="fq-icon-btn">
      <span aria-hidden="true">{icon}</span>
    </Button>
  );
}
