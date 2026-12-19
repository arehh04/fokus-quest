// Entry point for `npm run db:migrate` and the Docker `migrate` service.
// Runs db/migrate.ts, then db/seed/seed.ts (if present) so the catalog is seeded on every start.
// Both steps are idempotent.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const migrate = fileURLToPath(new URL('./migrate.ts', import.meta.url));
const seed = fileURLToPath(new URL('./seed/seed.ts', import.meta.url));

function run(script, args = []) {
  const result = spawnSync(process.execPath, ['--import', 'tsx', script, ...args], { stdio: 'inherit' });
  return result.status ?? 1;
}

if (!existsSync(migrate)) {
  console.log('db:migrate: no migrations yet (db/migrate.ts not found). Nothing to do.');
  process.exit(0);
}

const code = run(migrate, process.argv.slice(2));
if (code !== 0) process.exit(code);

if (existsSync(seed)) process.exit(run(seed));
process.exit(0);
