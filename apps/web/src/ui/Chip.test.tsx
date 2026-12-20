// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it } from 'vitest';
import { PendingBadge, Chip } from './Chip';

afterEach(cleanup);

describe('Chip', () => {
  it('shows the pending-review label', () => {
    render(<PendingBadge />);
    expect(screen.getByText('Pending qualified review')).toBeTruthy();
  });
  it('carries its tone', () => {
    render(<Chip tone="pending">Tag</Chip>);
    expect(screen.getByText('Tag').getAttribute('data-tone')).toBe('pending');
  });
  it('has no axe violations', async () => {
    const { container } = render(<PendingBadge />);
    expect((await axe(container)).violations).toEqual([]);
  });
});
