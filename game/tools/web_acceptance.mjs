// AC-19: loads the web-debug export through nginx (default http://localhost:8090), completes first-run, plays one ported level
// (faith-village-1) and one board level (faith-village-6) through window.fokusTest, waits for the sync, then checks that
// GET /api/v1/players/:id/progress shows the same stars and XP as the game. Exit code 0 only when every check passes.
// Usage: node game/tools/web_acceptance.mjs [baseUrl]   (CHROME_PATH defaults to /usr/bin/google-chrome)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.argv[2] ?? process.env.GAME_URL ?? 'http://localhost:8090').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../build/web-acceptance');
mkdirSync(OUT, { recursive: true });

const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') pageErrors.push(m.text());
});

const state = async () => {
  await page.evaluate(() => window.fokusTest.state());
  return JSON.parse(await page.evaluate(() => window.fokusTestLast));
};
const call = (fn, ...args) => page.evaluate(([f, a]) => window.fokusTest[f](...a), [fn, args]);
async function until(pred, what, ms = 30000) {
  const t0 = Date.now();
  for (;;) {
    const s = await state();
    if (await pred(s)) return s;
    if (Date.now() - t0 > ms) throw new Error(`timeout waiting for ${what}: ${JSON.stringify(s.level ?? s.screen)}`);
    await sleep(100);
  }
}

async function playLevel(id) {
  await call('start', id);
  await until((s) => s.level?.id === id, `level ${id} to start`);
  for (let guard = 0; guard < 400; guard++) {
    const s = await state();
    const lv = s.level;
    if (lv.stage === 'progress' && !lv.busy) return s;
    if (lv.busy) {
      await sleep(100);
      continue;
    }
    if (lv.stage === 'discover') await call('skipTo', 'play');
    else if (lv.stage === 'understand') await call('skipTo', 'progress');
    else await call('answer', true);
    await sleep(60);
  }
  throw new Error(`level ${id} did not finish`);
}

try {
  const wasm = await page.goto(BASE + '/', { waitUntil: 'load' });
  check(wasm?.ok() === true, 'index page loads');
  await page.waitForFunction(() => typeof window.fokusTest?.state === 'function', null, { timeout: 90000 });
  check(true, 'window.fokusTest is present (web-debug export)');
  await page.screenshot({ path: join(OUT, '01-first-run.png') });

  await call('settle');
  const hub = await until((s) => s.screen !== '' && s.playerId !== undefined, 'hub');
  check(hub.screen.length > 0, `first run completed, screen ${hub.screen}`);
  await page.screenshot({ path: join(OUT, '02-hub.png') });

  // The API creates the player on the first sync; wait for the id.
  const withId = await until((s) => s.playerId !== '', 'player id from the API', 60000);
  check(/^[0-9a-f-]{36}$/.test(withId.playerId), `player created on the API (${withId.playerId})`);

  const s1 = await playLevel('faith-village-1');
  check(s1.progress.stars['faith-village-1'] === 2, `ported level 1 finished with 2 stars (game: ${s1.progress.stars['faith-village-1']})`);
  await page.screenshot({ path: join(OUT, '03-level-1-done.png') });

  const s6 = await playLevel('faith-village-6');
  check(s6.progress.stars['faith-village-6'] === 2, `board level 6 finished with 2 stars (game: ${s6.progress.stars['faith-village-6']})`);
  await page.screenshot({ path: join(OUT, '04-level-6-done.png') });

  await call('settle');
  const synced = await until((s) => s.sync.status === 'saved_server' && s.sync.queued === 0, 'sync to finish', 60000).catch(async () => state());
  console.log('sync state', JSON.stringify(synced.sync));
  check(synced.sync.status === 'saved_server', 'sync reports saved_server');

  const res = await page.request.get(`${BASE}/api/v1/players/${synced.playerId}/progress`);
  check(res.ok(), 'GET /api/v1/players/:id/progress answers 200');
  const server = await res.json();
  const best = (id) => server.levels.find((l) => l.levelId === id)?.bestStars;
  check(best('faith-village-1') === 2, `server: level 1 bestStars ${best('faith-village-1')} (expected 2)`);
  check(best('faith-village-6') === 2, `server: level 6 bestStars ${best('faith-village-6')} (expected 2)`);
  check(server.xpTotal === synced.progress.xp && server.xpTotal > 0, `server xpTotal ${server.xpTotal} equals game xp ${synced.progress.xp}`);
  check(pageErrors.length === 0, `no console errors${pageErrors.length ? ': ' + pageErrors.slice(0, 3).join(' | ') : ''}`);
} catch (e) {
  check(false, String(e));
  await page.screenshot({ path: join(OUT, 'failure.png') }).catch(() => {});
} finally {
  await browser.close();
}
console.log(failures.length === 0 ? 'web_acceptance: passed' : `web_acceptance: ${failures.length} failed`);
process.exit(failures.length === 0 ? 0 : 1);
