// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it } from 'vitest';
import { Card } from './Card';

afterEach(cleanup);

describe('Card', () => {
  it('renders a labelled region', () => {
    render(<Card aria-label="Quest card">Hello</Card>);
    expect(screen.getByRole('region', { name: 'Quest card' }).textContent).toBe('Hello');
  });
  it('has no axe violations', async () => {
    const { container } = render(<Card aria-label="Quest card">Hello</Card>);
    expect((await axe(container)).violations).toEqual([]);
  });
});
