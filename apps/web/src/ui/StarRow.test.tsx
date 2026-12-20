// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it } from 'vitest';
import { StarRow } from './StarRow';

afterEach(cleanup);

describe('StarRow', () => {
  it('announces the count', () => {
    render(<StarRow stars={2} />);
    expect(screen.getByRole('img', { name: '2 of 3 stars' })).toBeTruthy();
  });
  it('handles zero stars', () => {
    render(<StarRow stars={0} />);
    expect(screen.getByRole('img', { name: '0 of 3 stars' })).toBeTruthy();
  });
  it('has no axe violations', async () => {
    const { container } = render(<StarRow stars={3} />);
    expect((await axe(container)).violations).toEqual([]);
  });
});
