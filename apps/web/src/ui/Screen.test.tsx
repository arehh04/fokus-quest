// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it } from 'vitest';
import { Screen, ScreenHeader } from './Screen';

afterEach(cleanup);

describe('Screen and ScreenHeader', () => {
  it('renders a main landmark with a level-one heading', () => {
    render(
      <Screen>
        <ScreenHeader title="Map" end={<button>Settings</button>} />
      </Screen>,
    );
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Map' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
  });
  it('has no axe violations', async () => {
    const { container } = render(
      <Screen>
        <ScreenHeader title="Map" />
      </Screen>,
    );
    expect((await axe(container)).violations).toEqual([]);
  });
});
