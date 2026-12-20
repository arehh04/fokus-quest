// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { resolveReducedMotion } from './motion';

describe('resolveReducedMotion', () => {
  it('lets the player setting win over the system preference', () => {
    expect(resolveReducedMotion(false, true)).toBe(false);
    expect(resolveReducedMotion(true, false)).toBe(true);
  });
  it('falls back to the system preference when unset', () => {
    expect(resolveReducedMotion(null, true)).toBe(true);
    expect(resolveReducedMotion(undefined, false)).toBe(false);
  });
});
