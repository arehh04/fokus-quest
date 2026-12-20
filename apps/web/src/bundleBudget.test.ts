// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

/**
 * Size budgets for the production build (Req 17, FEAT-005). Needs `npm run build` first, so it is
 * skipped when dist/ does not exist (a plain `npm test` on a fresh checkout).
 * Baseline before the polish: JS 113.7 kB gzip, CSS 17.9 kB gzip, dist 3.84 MB with 14 scene JPEGs.
 */
const dist = join(__dirname, '..', 'dist');
const BUDGET = { jsGzip: 180_000, cssGzip: 20_000, distTotal: 2_000_000 };

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe.skipIf(!existsSync(dist))('bundle budget', () => {
  const files = existsSync(dist) ? walk(dist) : [];
  const gz = (ext: string) =>
    files.filter((f) => f.endsWith(ext)).reduce((n, f) => n + gzipSync(readFileSync(f)).length, 0);

  it('keeps JavaScript under budget', () => expect(gz('.js')).toBeLessThanOrEqual(BUDGET.jsGzip));
  it('keeps CSS under budget', () => expect(gz('.css')).toBeLessThanOrEqual(BUDGET.cssGzip));
  it('keeps the whole build under budget', () =>
    expect(files.reduce((n, f) => n + statSync(f).size, 0)).toBeLessThanOrEqual(BUDGET.distTotal));
  it('ships no scene pictures', () => expect(files.filter((f) => /\.(jpe?g|png|webp)$/.test(f) && !f.includes('/icons/'))).toEqual([]));
});
