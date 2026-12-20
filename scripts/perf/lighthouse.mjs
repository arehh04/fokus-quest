// Lighthouse (mobile preset) on the title screen, median of N runs.
// Usage: node scripts/perf/lighthouse.mjs [url] [runs]   (CHROME_PATH defaults to /usr/bin/google-chrome)
// Budgets come from baseline.md: performance >= 0.90, accessibility = 1.00. Exits 1 when missed.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';

const url = process.argv[2] ?? 'http://localhost:8080/';
const runs = Number(process.argv[3] ?? 3);
const chromePath = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const out = process.env.PERF_OUT ?? join(tmpdir(), 'fokus-lighthouse');

// chrome-launcher mistakes this machine for WSL and writes the profile under the cwd, so run from the temp dir.
process.chdir(tmpdir());

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const rows = [];
for (let i = 0; i < runs; i++) {
  const chrome = await launch({
    chromePath,
    userDataDir: mkdtempSync(join(tmpdir(), 'lh-')),
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  try {
    const r = await lighthouse(url, { port: chrome.port, output: 'json', formFactor: 'mobile', logLevel: 'error' });
    const a = r.lhr.audits;
    rows.push({
      perf: r.lhr.categories.performance.score,
      a11y: r.lhr.categories.accessibility.score,
      bestPractices: r.lhr.categories['best-practices'].score,
      fcp: a['first-contentful-paint'].numericValue,
      lcp: a['largest-contentful-paint'].numericValue,
      tbt: a['total-blocking-time'].numericValue,
      cls: a['cumulative-layout-shift'].numericValue,
      si: a['speed-index'].numericValue,
      bytes: a['total-byte-weight'].numericValue,
    });
    writeFileSync(`${out}-${i + 1}.json`, JSON.stringify(r.lhr));
  } finally {
    await chrome.kill();
  }
}
console.table(rows);
const m = Object.fromEntries(Object.keys(rows[0]).map((k) => [k, median(rows.map((r) => r[k]))]));
console.log('median', JSON.stringify(m));
if (m.perf < 0.9 || m.a11y < 1) {
  console.error('Budget missed: need performance >= 0.90 and accessibility = 1.00');
  process.exit(1);
}
