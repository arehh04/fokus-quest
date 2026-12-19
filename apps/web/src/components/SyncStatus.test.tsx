// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { SyncStatusKey } from '@fokus-quest/shared';
import { SyncStatusView } from './SyncStatus';

afterEach(cleanup);

describe('SyncStatusView', () => {
  const cases: [SyncStatusKey, string][] = [
    ['saved_local', 'Saved on this device'],
    ['pending', 'Sync pending'],
    ['saved_server', 'Progress saved to server'],
    ['rejected', 'Some progress could not be synced'],
  ];
  it.each(cases)('shows the exact wording for %s', (status, text) => {
    render(<SyncStatusView state={{ status }} />);
    expect(screen.getByRole('status').textContent).toBe(text);
  });
});
