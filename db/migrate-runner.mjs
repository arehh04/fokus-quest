// Entry point for `npm run db:migrate` and the Docker `migrate` service.
// Task 3.1 adds db/migrate.ts. Until it exists this script exits 0 with a clear message,
// so `docker compose up` works before any migration is written.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const migrate = fileURLToPath(new URL('./migrate.ts', import.meta.url));

if (!existsSync(migrate)) {
  console.log('db:migrate: no migrations yet (db/migrate.ts not found). Nothing to do.');
  process.exit(0);
}

const result = spawnSync(process.execPath, ['--import', 'tsx', migrate, ...process.argv.slice(2)], {
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
