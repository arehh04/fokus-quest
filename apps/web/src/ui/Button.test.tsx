// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

afterEach(cleanup);

describe('Button', () => {
  it('is a named button that fires onClick and defaults to type=button', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Continue</Button>);
    const b = screen.getByRole('button', { name: 'Continue' });
    expect(b.getAttribute('type')).toBe('button');
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });
  it('does not fire when disabled', () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Go</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onClick).not.toHaveBeenCalled();
  });
  it('has no axe violations', async () => {
    const { container } = render(<Button variant="secondary">Play</Button>);
    expect((await axe(container)).violations).toEqual([]);
  });
});
