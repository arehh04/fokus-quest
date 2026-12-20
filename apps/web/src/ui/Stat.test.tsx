// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it } from 'vitest';
import { Stat, StatList } from './Stat';

afterEach(cleanup);

describe('Stat', () => {
  it('pairs a label with its value', () => {
    render(
      <StatList>
        <Stat label="Stars" value={7} />
      </StatList>,
    );
    expect(screen.getByText('Stars').tagName).toBe('DT');
    expect(screen.getByText('7').tagName).toBe('DD');
  });
  it('has no axe violations', async () => {
    const { container } = render(
      <StatList>
        <Stat label="Stars" value={7} />
      </StatList>,
    );
    expect((await axe(container)).violations).toEqual([]);
  });
});
