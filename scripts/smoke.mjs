// pnpm smoke: headless-Chrome check that the page loads, options tick and the scoreboard adds up
// (docs/05, "Smoke" row). Not part of `pnpm test`. Uses the installed Google Chrome through
// playwright-core (no browser downloads) and its own Vite dev server on a free port, so it never
// touches a dev server you already have running.
//
// - 2010 fixture (?data=2010): exact numbers from docs/01 §5, which never change.
// - Shipped 2026 data: ticks a few options and compares the scoreboard with the engine's own
//   totals, so content and number edits don't break the smoke test.
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const failures = [];
const check = (ok, message) => {
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${message}`);
  if (!ok) failures.push(message);
};
const same = (actual, expected, message) => check(JSON.stringify(actual) === JSON.stringify(expected), `${message}: ${JSON.stringify(actual)}${JSON.stringify(actual) === JSON.stringify(expected) ? '' : ` (expected ${JSON.stringify(expected)})`}`);

const server = await createServer({
  root,
  logLevel: 'error',
  cacheDir: 'node_modules/.vite-smoke', // never share a running dev server's cache
  server: { host: '127.0.0.1', port: 5190, strictPort: false },
});
await server.listen();
const base = server.resolvedUrls.local[0];

let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  const board = () =>
    page.evaluate(() => ({
      subs: [...document.querySelectorAll('.grid-sub')].map((e) => e.textContent),
      split: [...document.querySelectorAll('.split-pct')].map((e) => e.textContent),
      checked: [...document.querySelectorAll('.check:checked')].map((c) => c.id.replace('opt-', '')),
      hash: location.hash,
    }));
  const tick = async (id) => {
    await page.click(`label[for="opt-${id}"] .title`);
    await page.waitForTimeout(60);
  };

  // ---- 2010 fixture: exact values ----
  console.log('2010 fixture');
  await page.goto(`${base}?data=2010`);
  await page.waitForSelector('.option');
  let b = await board();
  same(b.subs, ['Nothing saved yet', 'Nothing saved yet'], 'starts empty');
  same(b.split, ['0%', '0%'], 'split starts at 0%');
  await tick('d1');
  b = await board();
  same(b.subs, ['$401 billion left to close', '$1,328 billion left to close'], 'D1 alone (docs/01 §5.3)');
  await tick('m6');
  await tick('m7');
  b = await board();
  same(b.checked, ['d1', 'm7'], 'M7 replaces M6 in its exclusive group');
  same(b.subs, ['$315 billion left to close', '$1,159 billion left to close'], 'D1 + M7');
  same(b.hash, '#s=d1.m7', 'the share link follows the plan');
  await tick('t6');
  b = await board();
  same(b.split, ['38%', '62%'], 'tax/spending split of 2030 savings (115 / 301)');
  await page.click('.scoreboard button:has-text("Reset")');
  await page.waitForTimeout(60);
  b = await board();
  same([b.checked, b.subs, b.hash], [[], ['Nothing saved yet', 'Nothing saved yet'], ''], 'Reset clears everything');

  // ---- Shipped data: scoreboard agrees with the engine ----
  console.log('shipped data');
  await page.goto(base);
  await page.waitForSelector('.option');
  const ids = await page.evaluate(() => [...document.querySelectorAll('.check')].map((c) => c.id.replace('opt-', '')));
  check(ids.length > 10, `page lists ${ids.length} options`);
  // A spread of options from across the page: the first, a middle one, and the last two.
  const picks = [...new Set([ids[0], ids[Math.floor(ids.length / 2)], ids[ids.length - 2], ids[ids.length - 1]])];
  for (const id of picks) await tick(id);
  b = await board();
  const expected = await page.evaluate(async () => {
    const engine = await import('/src/engine/index.ts');
    const { shippedDataset } = await import('/src/data/shipped.ts');
    const index = engine.indexDataset(shippedDataset());
    const { selection } = engine.decodeSelection(index, location.hash);
    const totals = engine.computeTotals(index, selection);
    return {
      selected: [...selection].sort(),
      remaining: totals.years.map((t) => (t.closed ? null : engine.formatBillions(t.remaining))),
      split: [`${totals.split.taxPercent}%`, `${totals.split.spendingPercent}%`],
    };
  });
  same([...b.checked].sort(), expected.selected, `ticked ${picks.join(', ')}; checkboxes match the plan`);
  check(
    expected.remaining.every((r, i) => r === null || b.subs[i].includes(r)),
    `scoreboard shows the engine's remaining gaps: ${JSON.stringify(b.subs)} vs ${JSON.stringify(expected.remaining)}`,
  );
  same(b.split, expected.split, 'split matches the engine');

  // ---- Theme toggle still flips the page ----
  const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.click('.theme-toggle');
  const after = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(before !== after, `theme toggle changes the page (${before} → ${after})`);

  same(errors, [], 'no page errors');
} catch (e) {
  failures.push(String(e?.stack ?? e));
  console.error(e);
} finally {
  await browser?.close();
  await server.close();
}

if (failures.length) {
  console.error(`\nsmoke: ${failures.length} failure(s)`);
  process.exit(1);
}
console.log('\nsmoke: all checks passed');
