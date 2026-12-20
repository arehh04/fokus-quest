import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname);
const PUBLIC = join(__dirname, '..', 'public');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

// Built from parts so this file does not match itself.
const BANNED = [new RegExp(`${'scenes'}/[\\w-]+\\.(jpg|jpeg|png|webp)`), new RegExp('scene' + 'Url'), new RegExp('Hot' + 'spot')];

describe('no picture-based screens', () => {
  it('has no scene picture, scene URL helper or hotspot overlay in src', () => {
    const bad = files(SRC)
      .filter((f) => /\.(tsx?|css)$/.test(f) && f !== __filename)
      .filter((f) => BANNED.some((re) => re.test(readFileSync(f, 'utf8'))));
    expect(bad).toEqual([]);
  });

  it('has no scenes folder in public and no scenes rule in the service worker', () => {
    expect(existsSync(join(PUBLIC, 'scenes'))).toBe(false);
    expect(readFileSync(join(PUBLIC, 'sw.js'), 'utf8')).not.toMatch(/scenes/);
  });
});
