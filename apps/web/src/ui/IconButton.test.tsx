// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IconButton } from './IconButton';

afterEach(cleanup);

describe('IconButton', () => {
  it('uses the label as its accessible name and hides the glyph', () => {
    const onClick = vi.fn();
    render(<IconButton label="Settings" icon="⚙" onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
  it('has no axe violations', async () => {
    const { container } = render(<IconButton label="Close" icon="x" />);
    expect((await axe(container)).violations).toEqual([]);
  });
});
