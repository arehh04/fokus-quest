// AC-37 scripted checks against the web-debug export (default http://localhost:8090). Writes screenshots and results.json
// to build/a11y/. It reports facts; game/docs/accessibility.md interprets them. Exit code 0 when the script itself ran to the
// end (a recorded unsupported interaction is a result, not a script failure).
//   a. keyboard only: first run, title, hub walk, level 1 (ported), then the board of level 6 (opened with the debug hook)
//   b. accessibility tree from Chrome (CDP Accessibility.getFullAXTree)
//   c. text size "large" screenshots at 360x800 and 1280x720
//   d. reduced motion: Chrome emulation of prefers-reduced-motion
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.argv[2] ?? process.env.GAME_URL ?? 'http://localhost:8090').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../build/a11y');
mkdirSync(OUT, { recursive: true });
const results = { base: BASE, keyboard: {}, tree: {}, textSize: [], reducedMotion: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const launch = () =>
  chromium.launch({
    executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });

async function open(browser, viewport, contextOptions = {}) {
  const ctx = await browser.newContext({ viewport, ...contextOptions });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.fokusTest?.state === 'function', null, { timeout: 90000 });
  const g = {
    page,
    ctx,
    state: async () => {
      await page.evaluate(() => window.fokusTest.state());
      return JSON.parse(await page.evaluate(() => window.fokusTestLast));
    },
    call: (fn, ...args) => page.evaluate(([f, a]) => window.fokusTest[f](...a), [fn, args]),
  };
  await sleep(500);
  return g;
}

// Tab until the focused control matches, using only the keyboard.
async function tabTo(g, match, max = 40) {
  for (let i = 0; i < max; i++) {
    const s = await g.state();
    if (s.focus && match(s.focus)) return true;
    await g.page.keyboard.press('Tab');
    await sleep(80);
  }
  return false;
}

async function keyboardLevel(g, log, { board }) {
  for (let guard = 0; guard < 300; guard++) {
    const s = await g.state();
    const lv = s.level;
    if (!lv) return { done: false, why: 'no level' };
    if (lv.stage === 'progress' && !lv.busy) return { done: true };
    if (lv.busy) { await sleep(150); continue; }
    if (lv.stage === 'discover') {
      if (!(await tabTo(g, (f) => /^(Next|Start playing)$/.test(f.text)))) return { done: false, why: 'no Next button reachable by Tab (discover)' };
      await g.page.keyboard.press('Enter');
    } else if (lv.stage === 'understand') {
      if (!(await tabTo(g, (f) => /^(Start review|Continue)$/.test(f.text)))) return { done: false, why: 'no Continue button reachable by Tab (understand)' };
      await g.page.keyboard.press('Enter');
    } else if (board) {
      const b = s.board;
      if (!b?.hint) return { done: false, why: 'no hint move' };
      if (!s.focus?.board && !(await tabTo(g, (f) => f.board))) return { done: false, why: 'the board cannot take focus with Tab' };
      const [ax, ay, bx, by] = b.hint;
      const cx = b.cursor % b.cols, cy = Math.floor(b.cursor / b.cols);
      if (b.selected >= 0) {
        const key = bx > ax ? 'ArrowRight' : bx < ax ? 'ArrowLeft' : by > ay ? 'ArrowDown' : 'ArrowUp';
        await g.page.keyboard.press(key);
      } else if (b.cursor < 0 || cx !== ax || cy !== ay) {
        const key = b.cursor < 0 ? 'ArrowRight' : cx < ax ? 'ArrowRight' : cx > ax ? 'ArrowLeft' : cy < ay ? 'ArrowDown' : 'ArrowUp';
        await g.page.keyboard.press(key);
      } else {
        await g.page.keyboard.press('Enter');
      }
    } else if (s.quick) {
      if (s.quick.answered) {
        if (!(await tabTo(g, (f) => /^(Next|Finish)$/.test(f.text)))) return { done: false, why: 'no Next button (quick tap)' };
      } else {
        if (!(await tabTo(g, (f) => f.text === s.quick.correct && !f.disabled))) return { done: false, why: 'answer option not reachable by Tab' };
        await g.page.keyboard.press('Enter');
        await sleep(80);
        if (!(await tabTo(g, (f) => f.text === 'Check answer'))) return { done: false, why: 'no Check button' };
      }
      await g.page.keyboard.press('Enter');
    } else {
      return { done: false, why: `view not covered by this script (stage ${lv.stage})` };
    }
    await sleep(120);
  }
  return { done: false, why: 'did not finish in 300 steps' };
}

const browser = await launch();
try {
  // a. keyboard only, fresh profile
  {
    const g = await open(browser, { width: 1280, height: 720 });
    const k = results.keyboard;
    k.settingsContinue = await tabTo(g, (f) => f.text === 'Continue');
    await g.page.keyboard.press('Enter');
    await sleep(300);
    k.titlePlay = await tabTo(g, (f) => f.text === 'Play');
    await g.page.keyboard.press('Enter');
    await sleep(500);
    let s = await g.state();
    k.hubOpened = s.avatar !== null;
    // Walk the avatar to level 1 (260, 780) with the arrow keys.
    const hold = async (key, pred) => {
      await g.page.keyboard.down(key);
      for (let i = 0; i < 80; i++) { s = await g.state(); if (pred(s.avatar)) break; await sleep(50); }
      await g.page.keyboard.up(key);
    };
    await hold('ArrowLeft', (a) => a[0] <= 300);
    await g.page.keyboard.press('Enter');
    await sleep(300);
    s = await g.state();
    k.hubCardOpenedByKeyboard = s.cardOpen === true;
    if (k.hubCardOpenedByKeyboard) {
      await g.page.keyboard.press('Enter');
      await sleep(500);
    }
    s = await g.state();
    k.level1Started = s.level?.id === 'faith-village-1';
    await g.page.screenshot({ path: join(OUT, 'kb-level1.png') });
    if (k.level1Started) {
      const r = await keyboardLevel(g, null, { board: false });
      k.level1Completed = r.done;
      k.level1Note = r.why ?? '';
      s = await g.state();
      k.level1Stars = s.progress.stars['faith-village-1'] ?? 0;
    }
    // Board level: opened with the debug hook (levels 2 to 5 are not played here), then keyboard only.
    await g.call('start', 'faith-village-6');
    await sleep(500);
    const r6 = await keyboardLevel(g, null, { board: true });
    k.level6BoardCompleted = r6.done;
    k.level6Note = r6.why ?? '';
    s = await g.state();
    k.level6Stars = s.progress.stars['faith-village-6'] ?? 0;
    await g.page.screenshot({ path: join(OUT, 'kb-level6.png') });

    // b. accessibility tree of the same page
    const cdp = await g.ctx.newCDPSession(g.page);
    await cdp.send('Accessibility.enable');
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const roles = {};
    for (const n of nodes) roles[n.role?.value ?? '?'] = (roles[n.role?.value ?? '?'] ?? 0) + 1;
    const named = nodes.filter((n) => n.name?.value && !['RootWebArea', 'generic'].includes(n.role?.value));
    results.tree = {
      nodeCount: nodes.length,
      roles,
      namedNodes: named.map((n) => `${n.role?.value}: ${n.name.value}`).slice(0, 20),
      hasButtonRole: (roles.button ?? 0) > 0,
    };
    await g.ctx.close();
  }

  // c. large text at two window sizes
  for (const vp of [{ width: 360, height: 800 }, { width: 1280, height: 720 }]) {
    const g = await open(browser, vp);
    await g.call('settle');
    await g.call('setting', 'textSize', 'large');
    const tag = `${vp.width}x${vp.height}`;
    await g.call('settle');
    await sleep(400);
    await g.page.screenshot({ path: join(OUT, `large-${tag}-hub.png`) });
    for (const id of ['faith-village-1', 'faith-village-6']) {
      await g.call('start', id);
      await sleep(400);
      await g.page.screenshot({ path: join(OUT, `large-${tag}-${id}-intro.png`) });
      await g.call('skipTo', 'play');
      await sleep(500);
      await g.page.screenshot({ path: join(OUT, `large-${tag}-${id}-play.png`) });
    }
    results.textSize.push({ viewport: tag, textSize: (await g.state()).textSize });
    await g.ctx.close();
  }

  // d. reduced motion: with the media query on, a board swap must not leave the input gate closed for tween time.
  for (const mode of ['no-preference', 'reduce']) {
    const g = await open(browser, { width: 1280, height: 720 }, { reducedMotion: mode });
    await g.call('settle');
    await g.call('start', 'faith-village-6');
    await sleep(300);
    await g.call('skipTo', 'play');
    await sleep(300);
    const before = await g.state();
    await g.call('answer', true);
    const t0 = Date.now();
    let busyMs = 0;
    for (let i = 0; i < 100; i++) {
      const s = await g.state();
      if (!s.level.busy) break;
      busyMs = Date.now() - t0;
      await sleep(30);
    }
    results.reducedMotion[mode] = { reducedMotionFlag: before.reducedMotion, busyMs };
    await g.ctx.close();
  }
} finally {
  await browser.close();
}
writeFileSync(join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
