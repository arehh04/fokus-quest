// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it } from 'vitest';
import { ProgressBar } from './ProgressBar';

afterEach(cleanup);

describe('ProgressBar', () => {
  it('exposes value, range and name', () => {
    render(<ProgressBar value={3} max={4} label="World progress" />);
    const p = screen.getByRole('progressbar', { name: 'World progress' });
    expect(p.getAttribute('aria-valuenow')).toBe('3');
    expect(p.getAttribute('aria-valuemax')).toBe('4');
  });
  it('clamps out-of-range values', () => {
    render(<ProgressBar value={9} max={4} label="Over" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('4');
  });
  it('has no axe violations', async () => {
    const { container } = render(<ProgressBar value={1} label="Progress" />);
    expect((await axe(container)).violations).toEqual([]);
  });
});
