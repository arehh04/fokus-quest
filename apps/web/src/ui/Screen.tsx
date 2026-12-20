import type { HTMLAttributes, ReactNode } from 'react';
import './ui.css';

export function Screen({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return <main className={['fq-screen', className].filter(Boolean).join(' ')} {...rest} />;
}

export function ScreenHeader({ title, start, end }: { title: string; start?: ReactNode; end?: ReactNode }) {
  return (
    <header className="fq-screen-header">
      {start}
      <h1>{title}</h1>
      {end}
    </header>
  );
}
