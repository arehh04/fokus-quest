import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildExports } from '../scripts/export-godot';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

describe('Godot export', () => {
  it('committed content pack and golden vectors match the shared code', async () => {
    const files = await buildExports();
    expect(Object.keys(files).length).toBeGreaterThan(10);
    for (const [rel, body] of Object.entries(files)) {
      const abs = join(ROOT, rel);
      expect(existsSync(abs), `${rel} is missing: run npm run export:godot -w @fokus-quest/shared`).toBe(true);
      expect(readFileSync(abs, 'utf8') === body, `${rel} is stale: run npm run export:godot -w @fokus-quest/shared`).toBe(true);
    }
  });
});
