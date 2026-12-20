import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  dependencies: Record<string, string>;
};
const credits = readFileSync(new URL('../../../THIRD_PARTY_ASSETS.md', import.meta.url), 'utf8');

describe('THIRD_PARTY_ASSETS.md', () => {
  it.each(Object.keys(pkg.dependencies))('lists runtime dependency %s', (name) => {
    expect(credits).toContain(`\`${name}\``);
  });
});
