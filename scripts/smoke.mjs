// pnpm smoke: headless-Chrome check that the page loads, options tick and the scoreboard adds up
// (docs/05, "Smoke" row). Not part of `pnpm test`. Uses the installed Google Chrome through
// playwright-core (no browser downloads) and its own Vite dev server on a free port, so it never
// touches a dev server you already have running.
//
// - 2010 fixture (?data=2010): exact numbers from docs/01 §5, which never change.
// - Shipped 2026 data: ticks a few options and compares the scoreboard with the engine's own
//   totals, so content and number edits don't break the smoke test.
//
// One function per area, run in order at the bottom: the 2010 fixture, shipped data, the theme
// toggle, Feedback, "Could it pass?" (the view, trades, the cap line, view links, panels and the
// debrief, stances), the shell, the budget list and ui-refactor's fixes. Several areas share the
// first page, in that order (the political layer starts on it after the theme toggle), so keep it.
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
const errors = [];
const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 390, height: 844 };

/** Fail the run on the page's uncaught errors (and, with `consoleErrors`, its console errors). */
const watch = (p, { consoleErrors = false } = {}) => {
  p.on('pageerror', (e) => errors.push(e.message));
  if (consoleErrors) p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return p;
};
const newPage = async (viewport, options) => watch(await browser.newPage({ viewport }), options);
/** Open a URL and wait until `selector` (by default the first option row) is there. */
const load = async (p, url, selector = '.option') => {
  await p.goto(url);
  await p.waitForSelector(selector);
};
const vehicleButton = (p, text) => p.locator('.vehicle-line button', { hasText: text }).first();
const checkedIds = (p) => p.evaluate(() => [...document.querySelectorAll('.check:checked')].map((c) => c.id));
const board = (p) =>
  p.evaluate(() => ({
    subs: [...document.querySelectorAll('.grid-sub')].map((e) => e.textContent),
    split: [...document.querySelectorAll('.split-pct')].map((e) => e.textContent),
    checked: [...document.querySelectorAll('.check:checked')].map((c) => c.id.replace('opt-', '')),
    hash: location.hash,
  }));
const tick = async (p, id) => {
  await p.click(`label[for="opt-${id}"] .title`);
  await p.waitForTimeout(60);
};


/** The 2010 fixture: exact values. */
async function fixture2010(page) {
  console.log('2010 fixture');
  await load(page, `${base}?data=2010`);
  let b = await board(page);
  same(b.subs, ['Nothing saved yet', 'Nothing saved yet'], 'starts empty');
  same(b.split, ['0%', '0%'], 'split starts at 0%');
  await tick(page, 'd1');
  b = await board(page);
  same(b.subs, ['$401 billion left to close', '$1,328 billion left to close'], 'D1 alone (docs/01 §5.3)');
  await tick(page, 'm6');
  await tick(page, 'm7');
  b = await board(page);
  same(b.checked, ['d1', 'm7'], 'M7 replaces M6 in its exclusive group');
  same(b.subs, ['$315 billion left to close', '$1,159 billion left to close'], 'D1 + M7');
  same(b.hash, '#s=d1.m7', 'the share link follows the plan');
  await tick(page, 't6');
  b = await board(page);
  same(b.split, ['38%', '62%'], 'tax/spending split of 2030 savings (115 / 301)');
  await page.click('.scoreboard button:has-text("Reset")');
  await page.waitForTimeout(60);
  b = await board(page);
  same([b.checked, b.subs, b.hash], [[], ['Nothing saved yet', 'Nothing saved yet'], ''], 'Reset clears everything');
}

/** Shipped data: the scoreboard agrees with the engine. */
async function shippedData(page) {
  console.log('shipped data');
  await load(page, base);
  const ids = await page.evaluate(() => [...document.querySelectorAll('.check')].map((c) => c.id.replace('opt-', '')));
  check(ids.length > 10, `page lists ${ids.length} options`);
  // A spread of options from across the page: the first, a middle one, and the last two.
  const picks = [...new Set([ids[0], ids[Math.floor(ids.length / 2)], ids[ids.length - 2], ids[ids.length - 1]])];
  for (const id of picks) await tick(page, id);
  const b = await board(page);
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
}

/** The theme toggle still flips the page. */
async function themeToggle(page) {
  const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.click('.theme-toggle');
  const after = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(before !== after, `theme toggle changes the page (${before} → ${after})`);
}

/** Feedback: button → dialog → Thanks, with the network mocked (nothing reaches the Worker). */
async function feedback() {
  console.log('feedback');
  const fb = await newPage(PHONE);
  await load(fb, `${base}#s=d1`);
  const endpoint = await fb.evaluate(async () => (await import('/src/net/feedback.ts')).FEEDBACK_ENDPOINT);
  check(!!endpoint && (await fb.isVisible('.feedback-btn')), `the Feedback button shows (endpoint ${endpoint})`);
  const posts = [];
  let status = 500;
  await fb.route((url) => url.href.startsWith(endpoint), (route) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    posts.push(JSON.parse(route.request().postData() ?? 'null'));
    return route.fulfill({ status, headers: { ...cors, 'Content-Type': 'application/json' }, body: status === 200 ? '{"ok":true}' : '{"error":"x"}' });
  });
  const state = () =>
    fb.evaluate(() => ({
      open: !!document.querySelector('#feedback')?.open,
      focus: document.activeElement?.id || document.activeElement?.className || '',
      error: document.querySelector('.feedback-error:not([hidden])')?.textContent ?? '',
      thanks: !document.querySelector('.feedback-thanks')?.hidden,
    }));
  await fb.click('.feedback-btn');
  let st = await state();
  same([st.open, st.focus], [true, 'feedback-message'], 'the button opens the dialog with focus in the text box');
  await fb.click('.feedback-form button[type="submit"]');
  st = await state();
  check(st.error.length > 0 && posts.length === 0, `an empty message isn't sent: "${st.error}"`);
  await fb.keyboard.press('Escape');
  st = await state();
  same([st.open, st.focus], [false, 'feedback-btn'], 'Escape closes it and focus returns to the button');
  await fb.click('.feedback-btn');
  await fb.fill('#feedback-message', '  Smoke test message  ');
  await fb.click('.feedback-form button[type="submit"]');
  await fb.waitForSelector('.feedback-error:not([hidden])');
  st = await state();
  check(st.open && !st.thanks && (await fb.inputValue('#feedback-message')).includes('Smoke'), `a failed send shows an error and keeps the text: "${st.error}"`);
  status = 200;
  await fb.click('.feedback-form button[type="submit"]');
  await fb.waitForSelector('.feedback-thanks:not([hidden])');
  same(posts.at(-1), { message: 'Smoke test message', page: '#s=d1' }, 'it posts only the trimmed message and the plan link');
  same(await fb.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'no horizontal scroll at phone width with the dialog open');
  await fb.click('.feedback-thanks button');
  st = await state();
  same([st.open, st.focus], [false, 'feedback-btn'], '"Thanks" closes back to the button');
  await fb.close();
}

/** "Could it pass?" (docs/politics/00-synthesis.md §1). */
async function politicalLayer(page) {
  // On the dev politics fixture (?politics=fixture), whose records ship, so stances and reasons show.
  // Falls back to the shipped data while that loader is missing.
  console.log('political layer');
  let polQuery = '?politics=fixture';
  await load(page, `${base}${polQuery}`);
  if (!(await page.evaluate(() => document.querySelector('.dev-badge') !== null))) polQuery = '';
  if (!polQuery) await load(page, base);
  const hasLayer = (await page.$('.view-toggle-btn[data-view="law"]')) !== null;
  check(hasLayer, `the page offers "Could it pass?"${polQuery ? ` (${polQuery})` : ' (shipped data)'}`);
  if (!hasLayer) return;
  await lawView(page, polQuery);
  await tradesLedger(polQuery);
  await capLine();
  await tradesShipped();
  await viewLinks(page);
  await panelsAndDebrief(polQuery);
  await stances();
}

/** The view on the first page: the empty plan, the strip, a "Why", the three panels, a bill and the share link. */
async function lawView(page, polQuery) {
  // An empty plan gets a neutral prompt, not a rating, in the strip and the debrief.
  await page.click('.split-link');
  await page.waitForTimeout(80);
  const emptyState = await page.evaluate(() => ({
    prompt: document.querySelector('.gate-strip .gate-empty:not([hidden])')?.textContent ?? '',
    gatesShown: !!document.querySelector('.gate-strip .gates')?.offsetParent,
  }));
  check(emptyState.prompt.length > 0 && !emptyState.gatesShown, `an empty plan shows a prompt, not a rating: "${emptyState.prompt}"`);
  await vehicleButton(page, 'Check my plan').click();
  await page.waitForTimeout(120);
  const emptyVerdict = await page.evaluate(() => document.querySelector('#debrief .debrief-verdict')?.textContent ?? '');
  same(emptyVerdict, emptyState.prompt, 'the debrief shows the same prompt for an empty plan');
  const more = page.locator('#debrief .plan-more');
  if (await more.count()) {
    await more.click();
    check((await page.locator('#debrief .plan-more').count()) === 0, '"and N more" expands the plan list');
  }
  await page.keyboard.press('Escape');
  await page.click('.view-toggle-btn[data-view="budget"]');
  await page.waitForTimeout(80);

  const polIds = await page.evaluate(() => [...document.querySelectorAll('.check')].map((c) => c.id.replace('opt-', '')));
  for (const id of [polIds[0], polIds[polIds.length - 1]]) await tick(page, id);
  const planBefore = await checkedIds(page);
  check(!(await page.isVisible('.gate-strip')), 'the gate strip is hidden in "Your budget"');
  await page.click('.split-link');
  await page.waitForTimeout(80);
  same(await page.getAttribute('.view-toggle-btn[data-view="law"]', 'aria-pressed'), 'true', 'the split link switches to "Could it pass?"');
  check((await page.evaluate(() => location.hash)).includes('v=law'), `the share link carries the view: ${await page.evaluate(() => location.hash)}`);
  const gates = await page.$$eval('.gate-strip .gate:not(.is-bill)', (els) => els.map((e) => e.textContent.trim()));
  check(gates.length === 3 && (await page.isVisible('.gate-strip .gate-overall')), `the gate strip shows three steps and an overall rating: ${JSON.stringify(gates)}`);
  same(await checkedIds(page), planBefore, 'switching views keeps the plan');

  if (polQuery) {
    // The fixture gives p14 an informational note (on real data: executive action for t3 and x6).
    const note = await page.evaluate(() => { const n = document.querySelector('.stance[data-id="p14"] .stance-note'); return n && !n.hidden ? n.textContent : ''; });
    check(note.length > 0, `an option note shows on its row: "${note}"`);
  }
  const why = page.locator('.stance .stance-why').first();
  await why.click();
  same(await why.getAttribute('aria-expanded'), 'true', 'a stance line\'s "Why" opens');
  const whyItems = await page.locator('.stance .why-panel').first().locator('.why-item').count();
  same(whyItems, 5, 'its panel lists the five actors');

  for (const [text, id] of [['Check my plan', 'debrief'], ['Where they stand', 'stand-table'], ['How we rate', 'method']]) {
    await vehicleButton(page, text).click();
    await page.waitForTimeout(120);
    const open = await page.evaluate((i) => { const d = document.getElementById(i); return !!d?.open && (d.querySelector('.sheet-body')?.textContent ?? '').trim().length > 40; }, id);
    check(open, `"${text}" opens its panel with content`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    check(!(await page.evaluate((i) => document.getElementById(i)?.open, id)), `Escape closes "${text}"`);
  }
  const debriefText = await page.evaluate(() => document.querySelector('#debrief .debrief-verdict')?.textContent ?? '');
  check(debriefText.length > 0, `the debrief has a verdict: "${debriefText}"`);

  // Pick a vehicle, then reload the share link: view, vehicle and plan all come back.
  const vehicles = await page.$$eval('#vehicle option', (os) => os.map((o) => o.value));
  const pick = vehicles.find((v) => v !== 'best');
  await page.selectOption('#vehicle', pick);
  await page.waitForTimeout(80);
  const shared = await page.evaluate(() => location.hash);
  check(shared.includes('v=law') && shared.includes(`veh=${pick}`), `the share link carries the vehicle: ${shared}`);
  const sharedPlan = await checkedIds(page);
  // Dimming for options the picked bill can't carry belongs to "Could it pass?" only.
  const titleColor = () => page.evaluate(() => [...document.querySelectorAll('.option .title')].map((t) => getComputedStyle(t).color));
  const lawColors = await titleColor();
  await page.click('.view-toggle-btn[data-view="budget"]');
  await page.waitForTimeout(80);
  const budgetColors = await titleColor();
  const ineligibleCount = (await page.$$('.option.is-ineligible')).length;
  check(
    new Set(lawColors).size > 1 && new Set(budgetColors).size === 1,
    `options ${pick} can't carry (${ineligibleCount}) are dimmed in "Could it pass?" only (title colors: ${new Set(lawColors).size} there, ${new Set(budgetColors).size} in "Your budget")`,
  );
  await page.click('.split-link');
  await page.waitForTimeout(80);
  const fresh = await newPage(PHONE);
  await load(fresh, `${base}${polQuery}${shared}`);
  const restored = await fresh.evaluate(() => ({
    law: document.querySelector('.view-toggle-btn[data-view="law"]')?.getAttribute('aria-pressed'),
    vehicle: document.querySelector('#vehicle')?.value,
    plan: [...document.querySelectorAll('.check:checked')].map((c) => c.id),
    hash: location.hash,
    overflow: document.documentElement.scrollWidth - innerWidth,
  }));
  same([restored.law, restored.vehicle, restored.plan, restored.hash], ['true', pick, sharedPlan, shared], 'the share link round-trips view, vehicle and plan');
  same(restored.overflow, 0, 'no horizontal scroll at phone width in "Could it pass?"');
  await fresh.close();
}

/** Trades: "What each side needs", a suggestion chip, "wanted by" tags and filter, the seat chart. */
async function tradesLedger(polQuery) {
  const tp = await newPage(DESKTOP);
  await load(tp, `${base}${polQuery}#s=${polQuery ? 'p1' : 'd1'}&v=law`, '.stance');
  const ledgerBefore = await tp.$$eval('.trades .ledger-row', (rs) => rs.map((r) => r.textContent));
  check(ledgerBefore.length > 0 && (await tp.isVisible('.trades')), `"What each side needs" lists ${ledgerBefore.length} actors`);
  const chip = tp.locator('.trades .chip').first();
  if (await chip.count()) {
    const id = await chip.getAttribute('data-option');
    await chip.click();
    await tp.waitForTimeout(100);
    const after = await tp.evaluate(() => ({ hash: location.hash, rows: [...document.querySelectorAll('.trades .ledger-row')].map((r) => r.textContent) }));
    check(after.hash.includes(id) && (await tp.isChecked(`#opt-${id}`)), `a suggestion chip adds ${id} to the plan: ${after.hash}`);
    check(JSON.stringify(after.rows) !== JSON.stringify(ledgerBefore), 'adding it changes the ledger');
  } else check(false, 'the ledger offers a suggestion chip for this plan');
  const tagged = await tp.$$eval('.wanted-tags', (ts) => ts.length);
  check(tagged > 0, `"Wanted by" tags show on ${tagged} rows`);
  const role = await tp.$eval('#wanted-filter option:nth-child(2)', (o) => o.value);
  await tp.selectOption('#wanted-filter', role);
  const shownRows = await tp.$$eval('.option', (os) => os.filter((o) => o.offsetParent !== null).length);
  const allRows = await tp.$$eval('.option', (os) => os.length);
  check(shownRows < allRows, `the "wanted by" filter narrows the list (${shownRows} of ${allRows})`);
  // Each stance block sits next to its row, not inside it: a hidden row must take its block with it.
  const strayStances = await tp.$$eval('.stance', (ss) =>
    ss.filter((s) => s.offsetParent !== null && document.getElementById(`opt-${s.dataset.id}`)?.closest('.option')?.offsetParent === null).map((s) => s.dataset.id),
  );
  same(strayStances, [], 'options the filter hides show no stance block');
  await tp.selectOption('#wanted-filter', '');
  await vehicleButton(tp, 'Check my plan').click();
  await tp.waitForTimeout(150);
  const seatCounts = await tp.$$eval('#debrief .seat-chamber', (fs) => fs.map((f) => f.querySelectorAll('circle.seat').length));
  same(seatCounts, [435, 100], 'the seat chart draws every House and Senate seat');
  // Party colors: Democrats and Republicans differ from each other and from ink, on the dots, the
  // legend glyphs and the balance boxes; vacant seats (no party) stay ink.
  const partyColors = await tp.evaluate(() => {
    const color = (sel) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el).color : null;
    };
    const box = (sel) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el).backgroundColor : null;
    };
    return {
      ink: color('#debrief .seat-svg'),
      dots: ['D', 'R'].map((p) => color(`#debrief .seat-group[data-party="${p}"] circle.seat`)),
      legend: ['D', 'R'].map((p) => color(`#debrief .seat-legend [data-party="${p}"] .glyph`)),
      boxes: ['D', 'R'].map((p) => box(`.balance-side[data-party="${p}"] .balance-box:not(.is-ruled)`)),
      labels: ['D', 'R'].map((p) => color(`.trades .balance-labels [data-party="${p}"]`)),
    };
  });
  const distinct = ([d, r], ink) => !!d && !!r && d !== r && d !== ink && r !== ink;
  check(
    distinct(partyColors.dots, partyColors.ink) && distinct(partyColors.legend, partyColors.ink) && JSON.stringify(partyColors.dots) === JSON.stringify(partyColors.legend),
    `seat dots and legend glyphs take their party's color: ${JSON.stringify(partyColors)}`,
  );
  // A side with no asks left draws no boxes, so compare the boxes there are with their side's label.
  check(
    distinct(partyColors.labels, partyColors.ink) && partyColors.boxes.every((c, i) => c === null || c === partyColors.labels[i]),
    `balance boxes and labels take their party's color: ${JSON.stringify({ boxes: partyColors.boxes, labels: partyColors.labels })}`,
  );
  // At phone width, with the debrief open (ledger, chips, seat chart): nothing scrolls sideways.
  await tp.setViewportSize({ width: 390, height: 844 });
  await tp.locator('#debrief .seat-chart').scrollIntoViewIfNeeded();
  const sheetOverflow = await tp.evaluate(() => {
    const body = document.querySelector('#debrief .sheet-body');
    return { page: document.documentElement.scrollWidth - innerWidth, scrollX, sheet: body.scrollWidth - body.clientWidth, sheetLeft: body.scrollLeft };
  });
  same(sheetOverflow, { page: 0, scrollX: 0, sheet: 0, sheetLeft: 0 }, 'no horizontal scroll at phone width with the debrief open');
  await tp.close();
}

/** A rating capped below every step (o2 on reconciliation, shipped data) names the cap under the strip. */
async function capLine() {
  const capPage = await newPage(DESKTOP);
  await load(capPage, `${base}#s=o2&v=law&veh=reconciliation`, '.gate-strip .gate');
  const capState = await capPage.evaluate(() => {
    const order = ['is-path', 'is-trade', 'is-long-shot', 'is-no-path'];
    const rank = (el) => order.findIndex((c) => el?.classList.contains(c));
    const gates = [...document.querySelectorAll('.gate-strip .gate:not(.is-bill) .rating')].map(rank);
    const overall = rank(document.querySelector('.gate-strip .gate-overall .rating'));
    const cap = document.querySelector('.gate-strip .gate-cap');
    return { capped: gates.every((g) => overall > g), shown: !!cap && !cap.hidden && cap.textContent.length > 0, text: cap?.textContent ?? '' };
  });
  check(capState.capped === capState.shown, `the cap line shows exactly when the overall rating is below every step (capped: ${capState.capped}): "${capState.text}"`);
  await capPage.close();
}

/** Trades (ux P1-1, P2-1, P2-2, P3 #7, #10, #11; shipped data). */
async function tradesShipped() {
  // Chips carry their budget effect; ones that would reopen a closed gap come last, under their own label.
  const tr = await newPage(DESKTOP);
  await tr.goto(`${base}#s=h11.r1.r16.r18&v=law`); // tax-only, closes both gaps
  await tr.waitForSelector('.trades .ledger-row');
  const chipRows = await tr.$$eval('.trades .ledger-row', (rs) =>
    rs.map((r) => [...r.querySelectorAll('.chip')].map((c) => ({ id: c.dataset.option, amounts: c.querySelectorAll('.chip-amount').length, reopening: !!c.closest('.is-reopening') }))),
  );
  const allChips = chipRows.flat();
  check(allChips.length > 0 && allChips.every((c) => c.amounts === 2), `every chip shows its budget effect in both years (${allChips.length} chips)`);
  check(
    chipRows.every((cs) => cs.every((c, i) => i === 0 || !cs[i - 1].reopening || c.reopening)),
    `chips that would reopen a gap come after the others in each row: ${JSON.stringify(chipRows.map((cs) => cs.map((c) => (c.reopening ? `${c.id}*` : c.id))))}`,
  );
  const reopener = allChips.find((c) => c.reopening);
  const openGaps = () => tr.$$eval('.grid-sub', (gs) => gs.filter((g) => /left to close/.test(g.textContent)).length);
  if (reopener) {
    const before = await openGaps();
    await tr.click(`.trades .chip[data-option="${reopener.id}"]`);
    await tr.waitForTimeout(120);
    check(before === 0 && (await openGaps()) > 0, `a chip under "Would reopen your gap" does reopen it (${reopener.id})`);
  } else check(false, 'this plan offers a chip that would reopen its gap');
  // A side that still needs asks but gets no chip says why (best bill: the funding bill).
  await tr.goto('about:blank');
  await load(tr, `${base}#s=o1.d1&v=law`, '.trades .ledger-row');
  const dead = await tr.$$eval('.trades .ledger-row', (rs) =>
    rs.filter((r) => /\d+ more asks? needed/.test(r.querySelector('.ledger-parts')?.textContent ?? '') && !r.querySelector('.chip')).map((r) => !!r.querySelector('.ledger-held')),
  );
  check(dead.length > 0 && dead.every(Boolean), `every side short of asks with no chip says why (${dead.length} rows)`);
  const spoken = await tr.$$eval('.trades .ledger-row.is-opposed', (rs) => rs.map((r) => r.textContent));
  check(spoken.length > 0 && spoken.every((t) => !/Opposed\.\s*Opposes/.test(t)), 'an opposed row says its standing once to screen readers');
  // A trade in place has its own glyph (not the "divided" half circle), in the rows and the key; unneeded sides are named.
  await tr.goto('about:blank');
  await load(tr, `${base}#s=o1.x1&v=law&veh=sixty-vote-bill`, '.trades .ledger-row');
  const offsetGlyphs = await tr.evaluate(() => ({
    rows: document.querySelectorAll('.trades .ledger-row.is-offset .glyph-offset').length,
    half: document.querySelectorAll('.trades .ledger-row.is-offset .glyph-half').length,
    key: document.querySelectorAll('.trades .ledger-key .glyph-offset').length,
    notNeeded: [...document.querySelectorAll('.trades .ledger-row.is-not-needed')].map((r) => r.textContent),
  }));
  check(offsetGlyphs.rows > 0 && offsetGlyphs.half === 0 && offsetGlyphs.key === 1, `a trade in place has its own glyph: ${JSON.stringify(offsetGlyphs)}`);
  check(offsetGlyphs.notNeeded.length > 0, `a side the bill doesn't need is named: ${JSON.stringify(offsetGlyphs.notNeeded)}`);
  const visibleScopes = () => tr.$$eval('.trades-scope', (cs) => cs.filter((c) => c.offsetParent !== null).map((c) => c.closest('#debrief .ledger') ? 'debrief rows' : c.closest('#debrief') ? 'debrief visuals' : 'ledger'));
  same(await visibleScopes(), [], 'no scope caption when the bill carries the whole plan');
  // When the chosen bill can't carry part of the plan, the ledger, its balance and the seat chart say they rate
  // only what it carries: one caption over the ledger, and in the debrief one over the balance and seat chart
  // and one over the rows.
  await tr.goto('about:blank');
  await load(tr, `${base}#s=o1.d1.h11.r1&v=law&veh=funding-bill`, '.trades .ledger-row');
  same(await visibleScopes(), ['ledger'], 'a bill that cannot carry the whole plan puts one scope caption over the ledger');
  await vehicleButton(tr, 'Check my plan').click();
  await tr.waitForTimeout(200);
  const debriefScopes = await tr.$$eval('#debrief .trades-scope', (cs) => cs.filter((c) => !c.hidden).map((c) => ({ text: c.textContent, beforeSeats: !!(c.compareDocumentPosition(document.querySelector('#debrief .seat-chart')) & Node.DOCUMENT_POSITION_FOLLOWING) })));
  check(
    debriefScopes.length === 2 && debriefScopes.every((c) => /2 of 4/.test(c.text)) && debriefScopes[0].beforeSeats,
    `the debrief has the caption above the seat chart and above the rows: ${JSON.stringify(debriefScopes)}`,
  );
  await tr.close();
}

/** Back to "Your budget" on the first page, and view switches and bad bills from the link. */
async function viewLinks(page) {
  // Back to "Your budget": the hash drops the view, and an old-style link still opens the budget view.
  await page.click('.view-toggle-btn[data-view="budget"]');
  await page.waitForTimeout(80);
  check(!(await page.evaluate(() => location.hash)).includes('v=law'), 'switching back drops v=law from the link');

  // A hash change (Back/Forward, an edited link) that switches the view is announced, and a bad bill gets a notice.
  const liveText = () => page.evaluate(() => document.querySelector('[role="status"]')?.textContent ?? '');
  const planPart = (await page.evaluate(() => location.hash)).replace(/^#/, '').split('&').filter((x) => x.startsWith('s=')).join('&');
  await page.evaluate((h) => (location.hash = h), `${planPart}&v=law`);
  await page.waitForTimeout(150);
  check((await liveText()).startsWith('Could it pass?'), `a hash change into "Could it pass?" is announced: "${await liveText()}"`);
  await page.evaluate((h) => (location.hash = h), `${planPart}&v=law&veh=reconcilation`);
  await page.waitForTimeout(150);
  const badVehicle = await page.evaluate(() => document.querySelector('.notice')?.textContent ?? '');
  check(/isn't in the game/.test(badVehicle) && (await liveText()).includes(badVehicle), `an unknown bill in the link shows a notice: "${badVehicle}"`);
  await page.evaluate((h) => (location.hash = h), planPart);
  await page.waitForTimeout(150);
  same(await liveText(), 'Your budget', 'a hash change back to "Your budget" is announced');
}

/** Debrief package: panels, the debrief, the gate strip, the vehicle line and the filter. */
async function panelsAndDebrief(polQuery) {
  console.log('panels and debrief');
  const dp = await newPage(DESKTOP);
  await load(dp, `${base}${polQuery}#s=${polQuery ? 'p1' : 'd1'}&v=law`, '.stance');
  const panelState = () =>
    dp.evaluate(() => ({
      open: [...document.querySelectorAll('dialog.sheet[open]')].map((d) => d.id),
      locked: document.documentElement.classList.contains('has-sheet'),
      focus: document.activeElement?.textContent?.trim().slice(0, 20) ?? '',
    }));
  // B4: one panel replacing another keeps the page locked once the first one's close event lands.
  await vehicleButton(dp, 'How we rate').click();
  await dp.evaluate(() => [...document.querySelectorAll('.vehicle-line button')].find((b) => b.textContent.includes('Where they stand')).click());
  await dp.waitForTimeout(80);
  same(await panelState(), { open: ['stand-table'], locked: true, focus: 'Where they stand' }, 'opening one panel from another closes the first and keeps the page locked');
  await dp.keyboard.press('Escape');
  await dp.waitForTimeout(80);
  same(await panelState(), { open: [], locked: false, focus: 'Where they stand ▸' }, 'closing it unlocks the page and returns focus to its opener');
  // B2: with a panel open the page is inert, so "Load this plan" is announced from inside the panel.
  await vehicleButton(dp, 'Check my plan').click();
  await dp.waitForTimeout(100);
  await dp.locator('#debrief .pol-actions .btn-primary').click();
  await dp.waitForTimeout(150);
  const spoken = await dp.evaluate(() => ({ panel: document.querySelector('#debrief .sheet-status')?.textContent ?? '', page: document.querySelector('[role="status"]:not(.sheet-status)')?.textContent ?? '' }));
  check(spoken.panel.length > 0 && spoken.page === '', `loading a plan in the debrief is announced inside the panel: "${spoken.panel}"`);
  await dp.keyboard.press('Escape');
  await dp.waitForTimeout(200);
  // B1 and B3: after Load, keyboard focus lands on "Back to my plan"; that button survives bill
  // switches, and loading another bill's plan never replaces the saved one.
  const own = polQuery ? 's=p1.p9' : 's=o1.d1';
  await dp.goto('about:blank');
  await load(dp, `${base}${polQuery}#${own}&v=law`, '.stance');
  const planIds = () => dp.evaluate(() => [...document.querySelectorAll('.check:checked')].map((c) => c.id.replace('opt-', '')));
  const ownIds = await planIds();
  const openDebrief = async () => {
    await vehicleButton(dp, 'Check my plan').click();
    await dp.waitForTimeout(100);
  };
  const actionsShown = () => dp.$$eval('#debrief .pol-actions [data-action]', (bs) => bs.map((b) => `${b.dataset.action}${b.getAttribute('aria-disabled') === 'true' ? ' (disabled)' : ''}`));
  await openDebrief();
  await dp.focus('#debrief [data-action="load"]');
  await dp.keyboard.press('Enter');
  await dp.waitForTimeout(100);
  same(await dp.evaluate(() => document.activeElement?.dataset.action ?? document.activeElement?.tagName), 'restore', 'after Load, keyboard focus is on "Back to my plan"');
  await dp.keyboard.press('Escape');
  const loadedOnBest = await planIds();
  const perBill = {};
  let other = null;
  for (const v of (await dp.$$eval('#vehicle option', (os) => os.map((o) => o.value))).filter((x) => x !== 'best')) {
    await dp.selectOption('#vehicle', v);
    await dp.waitForTimeout(60);
    await openDebrief();
    perBill[v] = await actionsShown();
    if (!other && perBill[v].includes('load')) other = v;
    await dp.keyboard.press('Escape');
    await dp.waitForTimeout(60);
  }
  check(Object.values(perBill).every((a) => a.includes('restore')), `"Back to my plan" stays on every bill after a Load: ${JSON.stringify(perBill)}`);
  if (other) {
    await dp.selectOption('#vehicle', other);
    await openDebrief();
    await dp.click('#debrief [data-action="load"]');
    await dp.waitForTimeout(100);
    const second = await planIds();
    await dp.click('#debrief [data-action="restore"]');
    await dp.waitForTimeout(100);
    same(await planIds(), ownIds, `after loading on ${other} too (${loadedOnBest.join('.')} → ${second.join('.')}), "Back to my plan" restores the original plan`);
    same(await dp.evaluate(() => document.activeElement?.dataset.action ?? ''), 'load', 'and focus moves to "Load this plan"');
    await dp.keyboard.press('Escape');
    await dp.waitForTimeout(200); // closing goes back over the panel's history entry: let that land
  }
  // P2-10: Back closes an open panel instead of leaving the page, and keeps a plan loaded inside it.
  await dp.goto('about:blank');
  await load(dp, `${base}${polQuery}#${own}&v=law`, '.stance');
  const back = async () => {
    await dp.evaluate(() => history.back());
    await dp.waitForTimeout(200);
  };
  const where = () => dp.evaluate(() => ({ url: location.href.replace(location.origin, ''), open: [...document.querySelectorAll('dialog.sheet[open]')].map((d) => d.id) }));
  const start = await where();
  await openDebrief();
  await back();
  same(await where(), start, 'Back with the debrief open closes it and stays on the page');
  await openDebrief();
  await dp.click('#debrief [data-action="load"]');
  await dp.waitForTimeout(100);
  const loaded = await where();
  await back();
  same([await where(), (await planIds()).length > 0], [{ ...loaded, open: [] }, true], 'Back after loading a plan in the debrief closes it and keeps the loaded plan');
  await vehicleButton(dp, 'How we rate').click();
  await dp.waitForTimeout(100);
  await dp.keyboard.press('Escape');
  await dp.waitForTimeout(200);
  await back();
  same(await dp.evaluate(() => location.href), 'about:blank', 'closing a panel with Escape leaves no extra history entry (the next Back leaves the page)');
  // With the view switch's own history entry (shell): Back closes the panel first and keeps the view; the next Back switches views.
  await load(dp, `${base}${polQuery}#${own}`);
  await dp.click('.split-link');
  await dp.waitForTimeout(100);
  await openDebrief();
  const law = () => dp.evaluate(() => ({ law: !!document.querySelector('.view-law'), open: !!document.querySelector('dialog.sheet[open]') }));
  await back();
  const first = await law();
  await back();
  same([first, await law()], [{ law: true, open: false }, { law: false, open: false }], 'Back closes the panel without changing the view, then the next Back returns to "Your budget"');
  // P3 #13: on a phone, dragging the sheet's handle row down closes it; a short drag springs back.
  await dp.setViewportSize({ width: 390, height: 844 });
  await load(dp, `${base}${polQuery}#${own}&v=law`, '.stance');
  const drag = async (dy) => {
    const box = await dp.locator('#debrief .sheet-head').boundingBox();
    const x = box.x + 40;
    const y = box.y + box.height / 2;
    await dp.mouse.move(x, y);
    await dp.mouse.down();
    for (let i = 1; i <= 6; i++) await dp.mouse.move(x, y + (dy * i) / 6), await dp.waitForTimeout(30);
    await dp.mouse.up();
    await dp.waitForTimeout(250);
    return dp.evaluate(() => ({ open: document.getElementById('debrief').open, transform: document.getElementById('debrief').style.transform }));
  };
  await openDebrief();
  same(await drag(30), { open: true, transform: '' }, 'a short drag on the phone sheet springs back');
  same(await drag(260), { open: false, transform: '' }, 'dragging the phone sheet down closes it');
  await dp.setViewportSize({ width: 1280, height: 900 });

  // P1-4: what the bill can carry is its own labelled line, not glued to the description.
  const carry = [];
  for (const v of (await dp.$$eval('#vehicle option', (os) => os.map((o) => o.value))).filter((x) => x !== 'best')) {
    await dp.selectOption('#vehicle', v);
    await dp.waitForTimeout(60);
    carry.push(await dp.evaluate(() => ({ carry: document.querySelector('.vehicle-carry:not([hidden])')?.textContent ?? '', desc: document.querySelector('.vehicle-desc')?.textContent ?? '' })));
  }
  check(carry.every((c) => /^\S.*: \S/.test(c.carry) && !c.desc.endsWith(c.carry.split(': ')[1])), `each bill says what it can carry on its own line: ${JSON.stringify(carry.map((c) => c.carry))}`);
  await dp.selectOption('#vehicle', 'best');

  // P1-2: when the bill can't carry the plan, the bill is the first step and the later ones read "not reached".
  await load(dp, `${base}#s=o2&v=law&veh=reconciliation`, '.gate-strip .gate');
  const strip = await dp.evaluate(() => ({
    steps: [...document.querySelectorAll('.gate-strip .gate')].map((g) => ({ bill: g.classList.contains('is-bill'), rated: !!g.querySelector('.rating'), skip: !!g.querySelector('.gate-skip') })),
    overall: document.querySelector('.gate-strip .gate-overall .rating')?.className ?? '',
  }));
  same(
    [strip.steps.map((s) => (s.bill ? 'bill' : s.rated ? 'rated' : s.skip ? 'not reached' : '?')), strip.overall.includes('is-no-path')],
    [['bill', 'not reached', 'not reached', 'not reached'], true],
    'a bill that can\'t carry the plan is the first step; the later steps read "not reached"',
  );
  await load(dp, `${base}#s=o2&v=law`, '.gate-strip .gate');
  same(await dp.$$eval('.gate-strip .gate.is-bill', (b) => b.length), 0, 'a bill that carries the whole plan is not a step');
  // P2-6: plain words. The picker says "Bill", the Senate step names its votes, and "ask" is explained once.
  const words = await dp.evaluate(() => ({
    picker: document.querySelector('label[for="vehicle"]')?.textContent ?? '',
    senate: [...document.querySelectorAll('.gate-strip .gate-name')].map((g) => g.textContent).find((t) => t.startsWith('Senate')) ?? '',
    asks: [...document.querySelectorAll('.asks-note')].filter((n) => n.offsetParent !== null).length,
  }));
  check(words.picker === 'Bill' && /^Senate \(\d+ votes\): $/.test(words.senate) && words.asks === 1, `the view uses plain words: ${JSON.stringify(words)}`);
  // P3 #4: the phone bar's third row reads "Label: rating" and says "Needs trade", not "Trade".
  const compactText = await dp.evaluate(() => document.querySelector('.compact-gates')?.textContent ?? '');
  check(/^House: .+ · Senate: .+ · President: .+$/.test(compactText) && !/(^|: )Trade\b/.test(compactText), `the phone bar names each step with its rating: "${compactText}"`);

  // P1-3: the "wanted by" filter counts each side in the menu, hides groups and sections it leaves
  // empty, and shows one empty state (with "Show all options") for any side with nothing listed.
  await load(dp, `${base}#s=o1&v=law`, '.stance');
  const filterRun = [];
  let emptyRole = null;
  for (const { value, label } of await dp.$$eval('#wanted-filter option', (os) => os.filter((o) => o.value).map((o) => ({ value: o.value, label: o.textContent })))) {
    await dp.selectOption('#wanted-filter', value);
    const r = await dp.evaluate(() => {
      const shown = (el) => el.offsetParent !== null;
      const options = [...document.querySelectorAll('.option')].filter(shown).length;
      const bare = [...document.querySelectorAll('.category, .group')].filter((c) => shown(c) && ![...c.querySelectorAll('.option')].some(shown)).length;
      const empty = document.querySelector('.filter-empty');
      return { options, bare, empty: empty && shown(empty) ? empty.querySelector('p').textContent : null };
    });
    filterRun.push({ label, ...r });
    if (r.options === 0) emptyRole ??= value;
  }
  check(
    filterRun.every((r) => r.label.endsWith(`(${r.options})`) && r.bare === 0 && (r.options === 0) === (r.empty !== null) && (r.empty === null || r.empty.includes(r.label.replace(/ \(\d+\)$/, '')))),
    `each side's count matches its rows, no empty group or section shows, and only a side with none gets the empty state: ${JSON.stringify(filterRun)}`,
  );
  if (emptyRole) {
    await dp.selectOption('#wanted-filter', emptyRole);
    await dp.click('.filter-empty button');
    const reset = await dp.evaluate(() => ({ value: document.getElementById('wanted-filter').value, hidden: [...document.querySelectorAll('.option')].filter((o) => o.offsetParent === null).length, focus: document.activeElement?.id }));
    same(reset, { value: '', hidden: 0, focus: 'wanted-filter' }, '"Show all options" clears the filter');
  }

  // P2-4 and P2-5: the debrief reads verdict → pictures → what each side needs → most ambitious plan →
  // what it would take → why (collapsed per step, options as bullets); the "+$" figure says what it is.
  await load(dp, `${base}#s=o1.o4.o5.d1.h4.h5.h6.h7.h15.h9.h17.h14.s5.s10&v=law`, '.stance');
  await openDebrief();
  const debrief = await dp.evaluate(() => {
    const d = document.getElementById('debrief');
    const heads = [...d.querySelectorAll('.pol-section > h3')];
    const parts = [
      ['verdict', d.querySelector('.debrief-verdict')],
      ['balance', d.querySelector('.debrief-visuals .balance')],
      ['seats', d.querySelector('.debrief-visuals .seat-chart')],
      ['needs', d.querySelector('.debrief-needs .ledger-rows')],
      ...heads.map((h) => [h.textContent, h]),
    ].filter(([, el]) => el);
    const ordered = parts.every(([, el], i) => i === 0 || parts[i - 1][1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    const steps = [...d.querySelectorAll('.debrief-why details.why-step')];
    return {
      order: parts.map(([name]) => name),
      ordered,
      steps: steps.map((s) => ({ open: s.open, rated: !!s.querySelector('summary .rating') })),
      bullets: d.querySelectorAll('.debrief-why .reason-items li').length,
      added: [...d.querySelectorAll('.concession-added')].map((p) => p.textContent),
      marks: [...d.querySelectorAll('.concession-asks .item-mark')].map((m) => m.textContent.trim()),
    };
  });
  check(debrief.ordered && debrief.order.slice(0, 4).join() === 'verdict,balance,seats,needs', `the debrief puts the pictures and what each side needs first: ${JSON.stringify(debrief.order)}`);
  check(debrief.steps.length > 0 && debrief.steps.every((s) => !s.open && s.rated) && debrief.bullets > 0, `"Why" has one collapsed, rated block per failing step, with options as bullets (${debrief.steps.length} steps, ${debrief.bullets} bullets)`);
  check(debrief.added.length > 0 && debrief.added.every((t) => !t.startsWith('+') && / more in /.test(t)), `"What it would take" says what its figures are: "${debrief.added[0]}"`);
  check(debrief.marks.some((m) => /your plan/.test(m)), `asks already in the plan are marked: ${JSON.stringify([...new Set(debrief.marks)])}`);
  await dp.keyboard.press('Escape');
  await dp.waitForTimeout(200);
  await dp.close();
}

/** Stance: the glyph key, glyph tooltips, the all-unknown line and the "Where they stand" table (shipped data). */
async function stances() {
  const sp = await newPage(DESKTOP);
  await load(sp, `${base}#s=o1&v=law`, '.stance');
  const key = await sp.$$eval('.vehicle-line .stance-key li', (ls) => ls.map((l) => l.textContent.trim()));
  check(key.length >= 5 && (await sp.isVisible('.vehicle-line .stance-key')), `the vehicle box shows the glyph key: ${JSON.stringify(key)}`);
  const titles = await sp.$$eval('.stance .stance-actor', (as) => as.map((a) => a.title));
  check(titles.length > 0 && titles.every((t) => /^[^:]+: \S/.test(t)), `every glyph has a tooltip in words (${titles.length}, e.g. "${titles[0]}")`);
  // Screen readers hear "House Democrats: Opposes.", not the drawn "·" separator, and "Why: <option>" without a stray space.
  const aria = await sp.locator('.stance[data-id="o1"]').ariaSnapshot();
  check(!/listitem: "?·/.test(aria) && /button "Why: [^"]+"/.test(aria), `the stance line reads cleanly: ${JSON.stringify(aria.split('\n').filter((l) => /listitem|button/.test(l)).map((l) => l.trim()))}`);
  // A row where no side has a known position says so in one line instead of five "?" glyphs; Why still lists all five.
  const none = await sp.$$eval('.stance', (ss) => ss.map((s) => ({ id: s.dataset.id, line: !!s.querySelector('.stance-none'), glyphs: s.querySelectorAll('.stance-actors .glyph').length, unknown: s.querySelectorAll('.stance-actors .glyph-unknown').length })));
  const lines = none.filter((r) => r.line);
  check(lines.length > 0 && lines.every((r) => r.glyphs === 0), `${lines.length} rows with no known position show one line, not glyphs`);
  same(none.filter((r) => !r.line && r.glyphs > 0 && r.unknown === r.glyphs).map((r) => r.id), [], 'no row shows only "?" glyphs');
  const noneWhy = sp.locator(`.stance[data-id="${lines[0]?.id}"] .stance-why`);
  await noneWhy.click();
  same(await sp.locator(`.stance[data-id="${lines[0]?.id}"] .why-item`).count(), 5, 'its "Why" still lists the five actors');
  // "Where they stand" fits its drawer on desktop and iPad: all five actor columns, no sideways scroll.
  for (const width of [1280, 820]) {
    await sp.setViewportSize({ width, height: 900 });
    await vehicleButton(sp, 'Where they stand').click();
    await sp.waitForTimeout(150);
    const fit = await sp.evaluate(() => {
      const wrap = document.querySelector('#stand-table .stand-wrap');
      const last = document.querySelector('#stand-table thead th:last-child').getBoundingClientRect();
      return { overflow: wrap.scrollWidth - wrap.clientWidth, lastInside: last.right <= wrap.getBoundingClientRect().right + 1 };
    });
    same(fit, { overflow: 0, lastInside: true }, `"Where they stand" fits the drawer at ${width}px`);
    if (width === 1280) {
      // Its intro speaks of rows (areas and option overrides), not of "this option".
      const intro = await sp.evaluate(async () => {
        const copy = (await import('/data/content/politics-2026.json')).default.copy;
        const ps = [...document.querySelectorAll('#stand-table .sheet-body > p')].map((p) => p.textContent);
        return { table: ps.includes(copy.tableIntro), option: ps.includes(copy.optionAloneFooter) };
      });
      same(intro, { table: true, option: false }, 'the table intro describes the table, not one option');
    }
    await sp.keyboard.press('Escape');
    await sp.waitForTimeout(80);
  }
  await sp.close();
}

/** Shell: scoreboard layout, history, toasts (package "shell"). */
async function shell() {
  console.log('shell');
  await shellLayout();
  await touchTargets();
  await copySummary();
}

/** Resizing, Reset and Undo, view history, overlapping links, the compact bar in "Could it pass?". */
async function shellLayout() {
  const sp = await newPage(DESKTOP);
  // ResizeObserver loop errors reach window.onerror but not Playwright's pageerror.
  await sp.addInitScript(() => {
    window.__errors = [];
    window.addEventListener('error', (e) => window.__errors.push(e.message));
  });
  await load(sp, `${base}#s=d1`);
  for (const width of [1100, 820, 721, 700, 390, 1280]) {
    await sp.setViewportSize({ width, height: 900 });
    await sp.waitForTimeout(80);
  }
  same(await sp.evaluate(() => window.__errors), [], 'resizing the window raises no errors (no ResizeObserver loop)');

  // Reset offers Undo, which brings back exactly the plan that was there; the Reset toast
  // replaces a stale overlap notice.
  const plan = () =>
    sp.evaluate(() => ({
      hash: location.hash,
      checked: [...document.querySelectorAll('.check:checked')].map((c) => c.id),
      toast: document.querySelector('.notice.is-visible .notice-text')?.textContent ?? '',
      undo: !!document.querySelector('.notice.is-visible .notice-action:not([hidden])'),
      focus: document.activeElement?.className ?? '',
    }));
  await load(sp, `${base}#s=i1.d1`);
  await sp.click('label[for="opt-o1"] .title'); // o1 includes i1, which comes off with a notice
  await sp.waitForTimeout(80);
  const withOverlap = await plan();
  check(withOverlap.toast.startsWith('Deselected'), `an overlap shows a notice: "${withOverlap.toast}"`);
  await sp.click('.scoreboard button:has-text("Reset")');
  await sp.waitForTimeout(80);
  const reset = await plan();
  same([reset.checked, reset.hash, reset.toast, reset.undo], [[], '', 'Plan reset.', true], 'Reset clears the plan and its notice offers Undo instead of the stale overlap text');
  await sp.click('.notice-action');
  await sp.waitForTimeout(80);
  const undone = await plan();
  same([undone.checked, undone.hash, undone.undo], [withOverlap.checked, withOverlap.hash, false], 'Undo restores exactly the previous plan');
  await sp.focus('.scoreboard button:has-text("Reset")');
  await sp.keyboard.press('Enter');
  await sp.waitForTimeout(80);
  same((await plan()).focus, 'notice-action', 'a Reset from the keyboard moves focus to Undo');
  await sp.keyboard.press('Enter');
  await sp.waitForTimeout(80);
  const keyUndone = await plan();
  same([keyUndone.hash, keyUndone.focus], [withOverlap.hash, 'btn'], 'Enter on Undo restores the plan and returns focus to Reset');
  await sp.click('.scoreboard button:has-text("Reset")');
  await sp.click('label[for="opt-d2"] .title');
  await sp.waitForTimeout(80);
  same((await plan()).undo, false, 'a change after Reset withdraws Undo');

  // A view switch adds a history entry: Back returns to the other view and keeps the plan, even
  // ticks made after the switch; Forward comes back. A pasted link still loads in full.
  const where = () => sp.evaluate(() => ({ view: document.querySelector('.view-law') ? 'law' : 'budget', hash: location.hash }));
  await load(sp, `${base}#s=o1.d1`);
  await sp.click('.split-link');
  await sp.waitForTimeout(80);
  await sp.click('label[for="opt-h6"] .title');
  await sp.waitForTimeout(80);
  const inLaw = await where();
  await sp.goBack();
  await sp.waitForTimeout(120);
  same(await where(), { view: 'budget', hash: '#s=o1.d1.h6' }, 'Back after switching views shows "Your budget" with the plan as it is now');
  await sp.goForward();
  await sp.waitForTimeout(120);
  same(await where(), inLaw, 'Forward returns to "Could it pass?"');
  await sp.evaluate(() => (location.hash = 's=r1'));
  await sp.waitForTimeout(120);
  same(await where(), { view: 'budget', hash: '#s=r1' }, 'a pasted link loads its own plan and view');
  await sp.goBack();
  await sp.waitForTimeout(120);
  same(await where(), inLaw, 'Back from a pasted link brings the previous plan and view back');

  // A link whose options overlap keeps the later one and says so (it used to drop them silently).
  await load(sp, `${base}#s=o1.o2.i1`);
  await sp.waitForTimeout(120);
  const dropped = await sp.evaluate(() => ({
    checked: [...document.querySelectorAll('.check:checked')].map((c) => c.id),
    notice: document.querySelector('.notice.is-visible .notice-text')?.textContent ?? '',
    live: document.querySelector('[role="status"]')?.textContent ?? '',
  }));
  check(
    JSON.stringify(dropped.checked) === '["opt-i1"]' && /2 options that can't be combined/.test(dropped.notice) && dropped.live.includes(dropped.notice),
    `a link with overlapping options keeps the last one and says so: ${JSON.stringify(dropped)}`,
  );

  // "Could it pass?" below 1000px tall: the full scoreboard scrolls away and the compact bar takes
  // over; on taller screens the scoreboard stays sticky.
  const stuck = async (height) => {
    await sp.setViewportSize({ width: 1280, height });
    await load(sp, `${base}#s=o1.d1&v=law`);
    await sp.mouse.wheel(0, 1800);
    await sp.waitForTimeout(400);
    return sp.evaluate(() => {
      const sb = document.querySelector('.scoreboard');
      const compact = document.querySelector('.compact');
      return {
        scoreboard: getComputedStyle(sb).position,
        compact: compact.classList.contains('is-revealed') && getComputedStyle(compact).display !== 'none',
        top: Math.round(Math.max(getComputedStyle(sb).position === 'sticky' ? sb.getBoundingClientRect().bottom : 0, compact.getBoundingClientRect().bottom)),
      };
    });
  };
  const laptop = await stuck(900);
  check(laptop.scoreboard === 'static' && laptop.compact && laptop.top < 130, `at 1280x900 in "Could it pass?" the compact bar replaces the sticky scoreboard: ${JSON.stringify(laptop)}`);
  const tall = await stuck(1100);
  check(tall.scoreboard === 'sticky' && !tall.compact, `at 1280x1100 the full scoreboard stays sticky: ${JSON.stringify(tall)}`);
  await sp.close();
}

async function touchTargets() {
  // Touch screens (iPad): "Could this pass?" answers taps well above and below its text, and its
  // hit area doesn't cover Reset or Copy link above it.
  const touch = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true });
  const tp2 = watch(await touch.newPage());
  await load(tp2, `${base}#s=d1`);
  const taps = await tp2.evaluate(() => {
    const link = document.querySelector('.split-link').getBoundingClientRect();
    const reset = document.querySelector('.scoreboard .actions .btn:not(.view-plan)').getBoundingClientRect();
    const at = (x, y) => document.elementFromPoint(x, y)?.closest('button')?.className ?? '';
    const x = link.left + link.width / 2;
    return { above: at(x, link.top - 10), below: at(x, link.bottom + 6), resetBottom: at(reset.left + reset.width / 2, reset.bottom - 1) };
  });
  check(/split-link/.test(taps.above) && /split-link/.test(taps.below) && taps.resetBottom === 'btn', `on a touch screen "Could this pass?" takes taps around its text, not Reset's: ${JSON.stringify(taps)}`);
  await touch.close();
}

async function copySummary() {
  // "Copy summary" in the completion panel: a factual paragraph that ends with the plan's link.
  const clip = await browser.newContext({ viewport: DESKTOP, permissions: ['clipboard-read', 'clipboard-write'] });
  const cp = watch(await clip.newPage());
  await load(cp, `${base}#s=h11.r1.r16.r18`);
  await cp.locator('.completion .copy-summary').click();
  await cp.waitForTimeout(80);
  const summary = await cp.evaluate(async () => ({ text: await navigator.clipboard.readText(), href: location.href }));
  check(
    summary.text.startsWith('My ') && summary.text.endsWith(` ${summary.href}`) && /closes the gap in/.test(summary.text) && !/Democrat|Republican/.test(summary.text),
    `"Copy summary" copies a plain summary ending in the link: "${summary.text}"`,
  );
  await clip.close();
}

/** Budget list: the options list and the completion panel. */
async function budgetList() {
  console.log('budget list');
  const bl = await newPage(DESKTOP, { consoleErrors: true });
  await load(bl, base);
  // An option that contains another, from the engine, so content edits don't break this.
  const pair = await bl.evaluate(async () => {
    const engine = await import('/src/engine/index.ts');
    const { shippedDataset } = await import('/src/data/shipped.ts');
    const index = engine.indexDataset(shippedDataset());
    for (const o of index.options) {
      const inner = [...(index.includes.get(o.id) ?? [])].find((id) => !index.includes.get(id)?.has(o.id));
      if (inner) return { big: o.id, small: inner };
    }
    return null;
  });
  check(!!pair, `the shipped data has an option that contains another: ${JSON.stringify(pair)}`);
  if (pair) {
    const { big, small } = pair;
    await load(bl, `${base}#s=${big}`);
    const covered = () =>
      bl.evaluate((id) => ({
        hash: location.hash,
        covered: document.querySelector(`.option[data-id="${id}"]`).classList.contains('is-covered'),
        disabled: document.getElementById(`opt-${id}`).getAttribute('aria-disabled'),
        note: document.querySelector(`.cover-line[data-id="${id}"] .cover-note`)?.textContent ?? '',
        focus: document.activeElement?.id ?? '',
      }), small);
    let c = await covered();
    check(c.covered && c.disabled === 'true' && c.note.startsWith('Included in your plan via'), `with ${big} picked, ${small} reads as included: "${c.note}"`);
    await bl.click(`label[for="opt-${small}"] .title`, { force: true });
    await bl.waitForTimeout(60);
    same((await covered()).hash, `#s=${big}`, 'clicking the included row changes nothing');
    await bl.click(`.cover-line[data-id="${small}"] .cover-btn`);
    await bl.waitForTimeout(60);
    c = await covered();
    same([c.hash, c.covered, c.focus], [`#s=${small}`, false, `opt-${small}`], '"Use this instead" swaps it in and keeps focus on its row');
  }
  // The intro leads with the task (desktop shows the context too); the 2010 fixture has no task line.
  const masthead = () =>
    bl.evaluate(() => ({
      first: document.querySelector('.masthead h1')?.nextElementSibling?.className ?? '',
      intro: !!document.querySelector('.masthead .intro')?.offsetParent,
      toggle: !!document.querySelector('.intro-toggle')?.offsetParent,
    }));
  same(await masthead(), { first: 'task', intro: true, toggle: false }, 'desktop: the task line comes first, then the context');
  check((await bl.$$eval('.jump-bar', (b) => b[0]?.getClientRects().length)) === 0, 'the section jump bar is hidden on desktop');
  await load(bl, `${base}?data=2010`);
  same(await masthead(), { first: 'intro', intro: true, toggle: false }, 'the 2010 fixture keeps its plain intro');

  // Per-option sources: a link on every option that has one, an "Estimate" tag exactly where the
  // figures aren't CBO's own year values; following the link doesn't tick the box.
  await load(bl, base);
  const cites = await bl.evaluate(async () => {
    const engine = await import('/src/engine/index.ts');
    const { shippedDataset } = await import('/src/data/shipped.ts');
    const index = engine.indexDataset(shippedDataset());
    const shown = (sel) => [...document.querySelectorAll(sel)].map((e) => e.closest('.option').dataset.id);
    return {
      links: shown('.opt-source-link'),
      withUrl: index.options.filter((o) => o.source?.url).map((o) => o.id),
      tags: shown('.estimate-tag'),
      estimates: index.options.filter((o) => o.confidence && o.confidence !== 'cbo-year').map((o) => o.id),
    };
  });
  same(cites.links, cites.withUrl, `every option with a source links to it (${cites.links.length})`);
  same(cites.tags, cites.estimates, `"Estimate" tags the options whose figures aren't CBO year values (${cites.tags.length})`);
  const first = await bl.$eval('.opt-source-link', (a) => a.closest('.option').dataset.id);
  await bl.context().route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  const tab = bl.context().waitForEvent('page', { timeout: 3000 }).catch(() => null);
  await bl.click(`.option[data-id="${first}"] .opt-source-link`);
  const opened = await tab;
  await opened?.close();
  check(!!opened && !(await bl.isChecked(`#opt-${first}`)), `a source link opens a new tab and doesn't tick ${first}`);
  const zeroBillions = await bl.$$eval('.option .num, .plan-table td', (cells) => cells.filter((c) => c.textContent.includes('$0 billion')).length);
  same(zeroBillions, 0, 'no option amount reads "$0 billion"');

  // The completion table on a phone: each choice's name gets the full width, its amounts go under it.
  const closing = await bl.evaluate(async () => {
    const engine = await import('/src/engine/index.ts');
    const { shippedDataset } = await import('/src/data/shipped.ts');
    const index = engine.indexDataset(shippedDataset());
    const plan = engine.closingPlan(index, (o) => o.kind === 'spending');
    return engine.encodeSelection(index, plan.reduce((sel, id) => engine.select(index, sel, id), engine.emptySelection));
  });
  await bl.close();
  const blPhone = await newPage(PHONE);
  await load(blPhone, `${base}#${closing}`, '.completion:not([hidden])');
  const stacked = await blPhone.evaluate(() => {
    const row = document.querySelector('.completion .plan-table tbody tr:not(.cat-row)');
    const [name, ...cells] = row.children;
    return {
      nameShare: Math.round((name.getBoundingClientRect().width / row.getBoundingClientRect().width) * 100),
      amountsBelow: cells.every((c) => c.getBoundingClientRect().top >= name.getBoundingClientRect().bottom - 1),
      prefix: cells.map((c) => c.querySelector('.plan-year')?.textContent ?? ''),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  check(stacked.nameShare >= 95 && stacked.amountsBelow && stacked.overflow === 0, `the phone completion table stacks each choice: ${JSON.stringify(stacked)}`);

  // On a phone the context folds behind "More context".
  const fold = () => blPhone.evaluate(() => [!!document.querySelector('.masthead .intro').offsetParent, document.querySelector('.intro-toggle').getAttribute('aria-expanded')]);
  same(await fold(), [false, 'false'], 'phone: the context starts folded under the task');
  await blPhone.click('.intro-toggle');
  same(await fold(), [true, 'true'], '"More context" shows it');

  // Phone section jump bar (in the compact bar): a chip per section; a tap lands the section just
  // under the bar and marks its chip. Hidden on wider screens.
  await blPhone.evaluate(() => scrollTo(0, 1500));
  await blPhone.waitForTimeout(300);
  const chips = await blPhone.$$eval('.jump-chip', (cs) => cs.map((c) => c.textContent));
  const sectionCount = await blPhone.$$eval('.category', (s) => s.length);
  check(chips.length === sectionCount && chips.length > 1, `the phone jump bar has a chip per section: ${JSON.stringify(chips)}`);
  const target = chips.at(-1);
  await blPhone.locator('.jump-chip', { hasText: target }).click();
  await blPhone.waitForTimeout(250);
  const landed = await blPhone.evaluate(() => {
    const barBottom = document.querySelector('.compact').getBoundingClientRect().bottom;
    const last = [...document.querySelectorAll('.category')].at(-1).getBoundingClientRect().top;
    return { gap: Math.round(last - barBottom), current: document.querySelector('.jump-chip.is-current')?.textContent ?? '', hash: location.hash };
  });
  check(landed.gap >= 0 && landed.gap <= 24 && landed.current === target && landed.hash === `#${closing}`, `tapping "${target}" lands its section under the bar and marks it, plan untouched: ${JSON.stringify(landed)}`);
  await blPhone.close();
}

/** ui-refactor: behavior fixes found while refactoring src/ui. */
async function uiRefactorFixes() {
  console.log('ui-refactor fixes');
  const up = await newPage(DESKTOP);
  // Compare in the debrief shows or hides its table and leaves the rest alone: a "Why" step the player
  // opened stays open (a re-render used to close it and jump the panel's scroll).
  await load(up, `${base}#s=o1.o4.o5.d1.h4.h5.h6.h7.h15.h9.h17.h14.s5.s10&v=law`, '.stance');
  await vehicleButton(up, 'Check my plan').click();
  await up.waitForTimeout(150);
  await up.locator('#debrief details.why-step summary').first().click();
  const compareState = () =>
    up.evaluate(() => ({
      whyOpen: document.querySelector('#debrief details.why-step')?.open ?? null,
      table: !document.getElementById('debrief-compare').hidden,
      expanded: document.querySelector('#debrief [aria-controls="debrief-compare"]').getAttribute('aria-expanded'),
      focus: document.activeElement?.textContent ?? '',
    }));
  await up.locator('#debrief .pol-actions button', { hasText: 'Compare' }).click();
  const shown = await compareState();
  await up.keyboard.press('Enter');
  same([shown, await compareState()], [{ whyOpen: true, table: true, expanded: 'true', focus: 'Compare' }, { whyOpen: true, table: false, expanded: 'false', focus: 'Compare' }], 'Compare shows and hides its table and keeps an opened "Why" step open');
  await up.close();
}

/**
 * How tall an element's tap area is (what elementFromPoint finds, a pseudo-element hit area
 * included), measured down a vertical line through it, and which other buttons or links that line
 * crosses within 30px.
 */
const tapArea = (p, el) =>
  p.evaluate((target) => {
    target.scrollIntoView({ block: 'center' });
    const r = target.getBoundingClientRect();
    const x = r.left + Math.min(r.width / 2, 20);
    let top = null;
    let bottom = null;
    for (let y = r.top - 30; y <= r.bottom + 30; y += 0.5) {
      const hit = document.elementFromPoint(x, y);
      if (hit && (hit === target || target.contains(hit))) {
        top ??= y;
        bottom = y;
      }
    }
    return top === null ? 0 : Math.round(bottom - top + 0.5);
  }, el);

/** fix-budget (wave 4): fixes from the ux re-test in the budget view and the app shell. */
async function fixBudget() {
  console.log('fix-budget');
  // P1-B: savings beyond a target read "past the target", never "surplus" (a plan past the target
  // still runs a deficit): grid titles, the compact bar, the completion panel and the live region.
  const past = 'o1.d2.h15.h7.h6.h9.s5.s3.r5.r7.r9.r10.r13.t1';
  const fp = await newPage(PHONE);
  await load(fp, `${base}#s=${past}`);
  const words = await fp.evaluate(() => ({
    titles: [...document.querySelectorAll('.grid-title')].map((e) => e.textContent),
    compact: [...document.querySelectorAll('.compact-status')].map((e) => e.textContent),
    summary: document.querySelector('.completion-summary').textContent,
    surplus: /surplus/i.test(document.body.textContent),
  }));
  check(
    words.titles.every((t) => /^\d{4}: \$[\d,]+ billion past the target$/.test(t)) &&
      words.compact.every((t) => /^\+\$[\d,]+B past target$/.test(t)) &&
      / \(\$[\d,]+ billion past the target\)/.test(words.summary) &&
      !/ a \$/.test(words.summary) &&
      !words.surplus,
    `a plan past both targets says "past the target", never "surplus": ${JSON.stringify(words)}`,
  );
  await fp.close();

  // P2-A: on a phone, closing both gaps far down the list puts "See your plan ↓" in the compact bar
  // (reachable by screen readers, the bar no taller) and shows a one-time toast with the same action.
  const touch = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true });
  const pp = watch(await touch.newPage());
  await load(pp, `${base}#s=${past.replace('.t1', '')}`);
  await pp.locator('label[for="opt-t1"]').scrollIntoViewIfNeeded();
  await pp.evaluate(() => window.scrollBy(0, 150));
  await pp.waitForTimeout(300);
  const barHeight = () => pp.evaluate(() => document.querySelector('.compact').offsetHeight);
  const before = await barHeight();
  const closedPlanButton = () => pp.evaluate(() => (document.querySelector('.compact-plan').hidden ? null : document.querySelector('.compact-plan').getBoundingClientRect().height));
  const hiddenBefore = await closedPlanButton();
  await pp.locator('label[for="opt-t1"] .title').tap();
  await pp.waitForTimeout(300);
  const closed = await pp.evaluate(() => {
    const b = document.querySelector('.compact-plan');
    return {
      shown: !b.hidden && b.getBoundingClientRect().height > 0,
      a11y: !b.closest('[aria-hidden="true"]'),
      toast: document.querySelector('.notice.is-visible .notice-text')?.textContent ?? null,
      action: document.querySelector('.notice.is-visible .notice-action:not([hidden])')?.textContent ?? null,
    };
  });
  closed.tap = await tapArea(pp, await pp.$('.compact-plan'));
  check(hiddenBefore === null && closed.shown && closed.a11y && closed.tap >= 44 && (await barHeight()) === before, `phone: closing both gaps shows "See your plan ↓" in the compact bar, a 44px target (bar ${before}px before and after): ${JSON.stringify(closed)}`);
  same([closed.toast, closed.action], ['Both gaps closed.', 'See your plan'], 'phone: a toast says both gaps closed and offers "See your plan"');
  await pp.locator('.compact-plan').tap();
  await pp.waitForTimeout(300);
  const landed = await pp.evaluate(() => ({ focus: document.activeElement?.id, top: Math.round(document.getElementById('your-plan').getBoundingClientRect().top), bar: document.querySelector('.compact').getBoundingClientRect().bottom }));
  check(landed.focus === 'completion-heading' && landed.top >= landed.bar && landed.top < landed.bar + 40, `the compact bar's "See your plan ↓" lands on the plan summary, clear of the bar: ${JSON.stringify(landed)}`);
  // One time only: reopening and closing again shows no new toast.
  await pp.locator('label[for="opt-t1"]').scrollIntoViewIfNeeded();
  await pp.locator('label[for="opt-t1"] .title').tap();
  await pp.waitForTimeout(150);
  await pp.locator('label[for="opt-t1"] .title').tap();
  await pp.waitForTimeout(150);
  check((await pp.evaluate(() => document.querySelector('.notice.is-visible')?.textContent ?? '')) === '', 'the "Both gaps closed" toast shows only the first time');
  await touch.close();

  // Desktop: the sticky scoreboard's own "See your plan ↓" is on screen, so no toast.
  const dp = await newPage(DESKTOP);
  await load(dp, `${base}#s=${past.replace('.t1', '')}`);
  await dp.locator('label[for="opt-t1"]').scrollIntoViewIfNeeded();
  await tick(dp, 't1');
  check((await dp.evaluate(() => document.querySelector('.notice.is-visible')?.textContent ?? '')) === '' && (await dp.locator('.scoreboard .view-plan').isVisible()), 'desktop: closing both gaps under the sticky scoreboard shows its "See your plan ↓", no toast');
  await dp.close();

  // P2-E: on touch screens every stand-alone button and link button in "Your budget" is a 44px target
  // (measured with elementFromPoint, so neighbors' tap areas don't eat into it); source links inside
  // an option's row get about 26px, no more, so taps on the row still tick it.
  for (const [name, viewport] of [['iPad', { width: 820, height: 1180 }], ['phone', PHONE]]) {
    const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: name === 'phone' });
    const tp = watch(await ctx.newPage());
    await load(tp, `${base}#s=${past}`);
    const sizes = {};
    for (const [label, selector] of [
      ['See your plan', '.scoreboard .view-plan'],
      ['Reset', '.scoreboard .actions .btn:not(.view-plan)'],
      ['Copy link', '.scoreboard .actions .btn:last-child'],
      ['Could this pass?', '.scoreboard .split-link'],
      ['Use this instead', '.cover-btn'],
      ['completion Copy link', '.completion .share-row .btn-primary'],
      ['Copy summary', '.completion .copy-summary'],
      ['completion Could this pass?', '.completion .completion-link'],
    ]) {
      sizes[label] = await tapArea(tp, await tp.$(selector));
    }
    // A source link on one line (a wrapped one is taller anyway; on a phone they all wrap).
    const oneLine = await tp.evaluateHandle(() => [...document.querySelectorAll('.opt-source-link')].find((a) => a.getClientRects().length === 1) ?? null);
    const source = (await oneLine.evaluate((a) => !!a)) ? await tapArea(tp, oneLine) : null;
    check(Object.values(sizes).every((px) => px >= 44) && (source === null || (source >= 24 && source < 34)), `${name}: 44px tap targets in "Your budget", source links about 26px (${source}px): ${JSON.stringify(sizes)}`);
    if (name === 'phone') {
      // The section chips: 44px targets that stop at the compact bar's edge, over neither the page
      // below the bar nor the "Could it pass?" row above them.
      await tp.goto(`${base}#s=${past}&v=law`);
      await tp.waitForSelector('.stance');
      await tp.evaluate(() => window.scrollTo(0, 4000));
      await tp.waitForTimeout(400);
      const chips = await tp.evaluate(() => {
        const chip = [...document.querySelectorAll('.jump-chip')].find((c) => c.getBoundingClientRect().left > 30);
        const r = chip.getBoundingClientRect();
        const x = r.left + r.width / 2;
        let top = null;
        let bottom = null;
        for (let y = r.top - 20; y <= r.bottom + 20; y += 0.5) {
          if (document.elementFromPoint(x, y) === chip) {
            top ??= y;
            bottom = y;
          }
        }
        const bar = document.querySelector('.compact').getBoundingClientRect();
        const law = document.querySelector('.compact-law').getBoundingClientRect();
        return {
          tap: Math.round(bottom - top + 0.5),
          belowBar: !document.elementFromPoint(x, bar.bottom + 1)?.closest('.compact'),
          lawRow: !!document.elementFromPoint(x, law.bottom - 0.5)?.closest('.compact-law'),
        };
      });
      check(chips.tap >= 44 && chips.belowBar && chips.lawRow, `phone: section chips are 44px targets inside the compact bar: ${JSON.stringify(chips)}`);
    }
    await ctx.close();
  }

  // Phone jump bar: a section the "wanted by" filter hides loses its chip; "Show all" or "Your
  // budget" brings it back.
  const jp = await newPage(PHONE);
  await jp.addInitScript(() => {
    window.__errors = [];
    window.addEventListener('error', (e) => window.__errors.push(e.message));
  });
  await load(jp, `${base}#s=o1&v=law`, '.stance');
  const chipsAndSections = () =>
    jp.evaluate(() => ({
      chips: [...document.querySelectorAll('.jump-chip')].map((c) => !c.hidden),
      sections: [...document.querySelectorAll('.category')].map((c) => c.getClientRects().length > 0),
      current: [...document.querySelectorAll('.jump-chip.is-current')].filter((c) => !c.hidden).length,
    }));
  await jp.selectOption('#wanted-filter', { index: 1 });
  await jp.evaluate(() => window.scrollTo(0, document.getElementById('options').getBoundingClientRect().top + window.scrollY + 300));
  await jp.waitForTimeout(300);
  const filtered = await chipsAndSections();
  // A side with no wanted option empties the list: no chips, and no empty row of them.
  const none = await jp.evaluate(() => [...document.querySelectorAll('#wanted-filter option')].findIndex((o) => / \(0\)$/.test(o.textContent)));
  let emptyRow = true;
  if (none > 0) {
    await jp.selectOption('#wanted-filter', { index: none });
    await jp.waitForTimeout(200);
    emptyRow = await jp.evaluate(() => document.querySelector('.jump-bar').getClientRects().length === 0);
  }
  await jp.locator('.view-toggle-btn[data-view="budget"]').click();
  await jp.waitForTimeout(300);
  const budget = await chipsAndSections();
  check(
    filtered.sections.includes(false) && JSON.stringify(filtered.chips) === JSON.stringify(filtered.sections) && filtered.current === 1 && emptyRow && budget.chips.every(Boolean) && budget.current === 1,
    `phone: the jump bar offers chips only for the sections on the page (filtered, emptied, then "Your budget"): ${JSON.stringify({ filtered, emptyRow, budget })}`,
  );
  // P3-10: screen readers reach the chips (a labelled navigation, the current one marked); a jump
  // moves focus to the section's heading, with no focus ring after a tap.
  await jp.evaluate(() => window.scrollTo(0, document.getElementById('options').getBoundingClientRect().top + window.scrollY + 300));
  await jp.waitForTimeout(300);
  const nav = await jp.evaluate(() => {
    const bar = document.querySelector('.jump-bar');
    return { tag: bar.tagName, label: bar.getAttribute('aria-label'), hidden: !!bar.closest('[aria-hidden="true"]'), current: [...bar.querySelectorAll('[aria-current="true"]')].map((c) => c.textContent) };
  });
  await jp.locator('.jump-chip').last().click();
  await jp.waitForTimeout(300);
  nav.focus = await jp.evaluate(() => ({ heading: document.activeElement === document.querySelector('.category:last-of-type h2'), ring: document.activeElement.matches(':focus-visible') }));
  check(nav.tag === 'NAV' && !!nav.label && !nav.hidden && nav.current.length === 1 && nav.focus.heading && !nav.focus.ring, `phone: the jump bar is a labelled navigation with the current chip marked, and a jump focuses the section heading: ${JSON.stringify(nav)}`);
  same(await jp.evaluate(() => window.__errors), [], 'filtering and jumping raise no errors (no ResizeObserver loop)');
  await jp.close();

  // P3-8: when the clipboard refuses, the page says on screen what to do instead.
  const deny = await newPage(DESKTOP);
  await deny.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) } });
    document.execCommand = () => false;
  });
  await load(deny, `${base}#s=o1`);
  await deny.locator('.scoreboard .actions .btn', { hasText: 'Copy link' }).click();
  await deny.waitForTimeout(150);
  const refused = await deny.evaluate(() => ({ button: document.querySelector('.scoreboard .actions .btn:last-child').textContent, toast: document.querySelector('.notice.is-visible')?.textContent ?? '' }));
  same(refused, { button: 'Copy failed', toast: 'Could not copy the link. Copy it from the address bar instead.' }, 'a refused copy shows what to do instead');
  await deny.close();

  // P3-14: each "Use this instead" names its option for screen readers, after the visible words.
  const cp = await newPage(DESKTOP);
  await load(cp, `${base}#s=o1`);
  const names = await cp.$$eval('.cover-btn', (bs) => bs.map((b) => b.textContent));
  check(names.length > 1 && names.every((n) => /^Use this instead \(.+\)$/.test(n)) && new Set(names).size === names.length, `each "Use this instead" has its own name: ${JSON.stringify(names)}`);
  await cp.close();
}

/** fix-politics (wave 4): fixes from the fresh re-test (ux-retest.md). Shipped data. */
async function fixPolitics() {
  console.log('fix-politics');
  const fp = await newPage(DESKTOP);
  // P1-A: every "Needs a trade" says which state it is, in the strip, the debrief, the picker and How we rate.
  await load(fp, `${base}#s=o1.x1&v=law&veh=sixty-vote-bill`, '.gate-strip .gate');
  const states = await fp.evaluate(() => ({
    strip: [...document.querySelectorAll('.gate-strip .gate .rating.is-trade')].map((r) => r.closest('.rated')?.querySelector('.rating-basis')?.textContent ?? null),
    picker: [...document.querySelectorAll('#vehicle option')].map((o) => o.textContent).filter((t) => /Needs a trade/.test(t)),
    offsetRow: document.querySelector('.trades .ledger-row.is-offset .ledger-parts')?.textContent ?? '',
    steps: [...document.querySelectorAll('.gate-strip .gate')].map((g) => [g.querySelector('.gate-name')?.textContent.trim(), g.querySelector('.rating')?.textContent]),
  }));
  check(states.strip.length > 0 && states.strip.every((b) => b && b.length > 0), `each "Needs a trade" step in the strip names its state: ${JSON.stringify(states.strip)}`);
  check(states.picker.length > 0 && states.picker.every((t) => /Needs a trade \(.+\)/.test(t)), `the bill picker names the state too: ${JSON.stringify(states.picker)}`);
  // rating-options A: a side with a trade in place has a path, so its row says the plain settled line, and the
  // House and Senate (Democrats: o1 opposed, x1 wanted) have a path while the President (no position on x1) needs a trade.
  check(/No more asks needed/.test(states.offsetRow) && !/Trade in place:/.test(states.offsetRow), `a trade in place has a path, so its ledger row needs no more asks: "${states.offsetRow}"`);
  same(states.steps.map(([, r]) => r), ['Has a path', 'Has a path', 'Needs a trade'], 'o1 + x1 on a bipartisan bill: House and Senate have a path (trade in place), the President needs a trade');
  // P3 #4, #14, #5, #1: the ledger key is labelled; the strip's separators aren't read aloud; a Why row says its
  // date once, with the short evidence label; the entry link uses the view's own name.
  const polish = await fp.evaluate(() => ({ key: document.querySelector('.trades .ledger-key')?.textContent ?? '', entry: document.querySelector('.split-link')?.textContent ?? '' }));
  check(/^Key:/.test(polish.key), `the ledger's key is labelled: "${polish.key}"`);
  same(polish.entry, 'Could it pass? ▸', 'the entry link uses the view\'s name');
  const stripAria = await fp.locator('.gate-strip .gates').ariaSnapshot();
  check(!/listitem: "?·/.test(stripAria), `the strip's steps read without a "·": ${JSON.stringify(stripAria.split('\n').map((l) => l.trim()))}`);
  await fp.locator('.stance[data-id="o1"] .stance-why').click();
  const metas = await fp.$$eval('.stance[data-id="o1"] .why-meta', (ms) => ms.map((m) => m.textContent));
  check(metas.length > 0 && metas.every((m) => (m.match(/\b[A-Z][a-z]{2} \d{1,2}, \d{4}/g) ?? []).length <= 1 && !/\(a budget/.test(m)), `each Why row says its date once, with a short evidence label: ${JSON.stringify(metas)}`);
  // P3 #6: italic (stale) dates in "Where they stand" are explained under the key.
  await vehicleButton(fp, 'Where they stand').click();
  await fp.waitForTimeout(150);
  const staleNote = await fp.evaluate(() => ({ italic: document.querySelectorAll('#stand-table .stand-date.is-stale-text').length, note: document.querySelector('#stand-table .stand-stale')?.textContent ?? '' }));
  check(staleNote.italic === 0 || /^Dates in italics /.test(staleNote.note), `italic dates in the table are explained: ${JSON.stringify(staleNote)}`);
  await fp.keyboard.press('Escape');
  await fp.waitForTimeout(150);
  await vehicleButton(fp, 'Check my plan').click();
  await fp.waitForTimeout(150);
  const debrief = await fp.evaluate(() => ({
    verdict: document.querySelector('#debrief .debrief-verdict')?.textContent ?? '',
    overlap: [...document.querySelectorAll('#debrief .pol-section > h3')].map((h) => h.textContent)[0] ?? '',
    wanted: [...document.querySelectorAll('#debrief .concession-asks .reason-lead')].map((p) => p.textContent),
  }));
  check(/^Your plan on .+: Needs a trade \(.+\)$/.test(debrief.verdict), `the verdict names the bill and the state: "${debrief.verdict}"`);
  check(/Needs a trade/.test(debrief.overlap) && !/with a path/.test(debrief.overlap), `the overlap plan is named by the rating it gets: "${debrief.overlap}"`);
  // P2-B: the asks lists say what each side wants.
  check(debrief.wanted.length > 0 && debrief.wanted.every((t) => /^Wanted by /.test(t)), `"What it would take" lists what each side wants: ${JSON.stringify(debrief.wanted)}`);
  await fp.keyboard.press('Escape');
  await fp.waitForTimeout(150);
  await vehicleButton(fp, 'How we rate').click();
  await fp.waitForTimeout(150);
  const method = await fp.$$eval('#method .plan-table td .rating.is-trade', (rs) => rs.map((r) => r.closest('.rated')?.querySelector('.rating-basis')?.textContent ?? null));
  check(method.length > 0 && method.every(Boolean), `How we rate shows the state after each "Needs a trade": ${JSON.stringify(method)}`);
  // Its text keeps a readable measure in the wide drawer (44em), while its tables use the full width.
  const measure = await fp.evaluate(() => {
    const p = document.querySelector('#method .sheet-body > p');
    const table = document.querySelector('#method .plan-table');
    return { ems: Math.round(p.getBoundingClientRect().width / parseFloat(getComputedStyle(p).fontSize)), tableWider: table.getBoundingClientRect().width > p.getBoundingClientRect().width };
  });
  same(measure, { ems: 44, tableWider: true }, 'How we rate keeps its lines to 44em in the wide drawer');
  await fp.keyboard.press('Escape');
  await fp.waitForTimeout(150);

  // Empty overlap plan (the funding bill today): no "Saves $0 billion", and nothing to load.
  await fp.selectOption('#vehicle', 'funding-bill');
  await fp.waitForTimeout(100);
  await vehicleButton(fp, 'Check my plan').click();
  await fp.waitForTimeout(150);
  const overlap = await fp.evaluate(() => {
    const section = document.querySelector('#debrief .debrief-rest .pol-section');
    return { figure: section?.querySelector('.debrief-figure')?.textContent ?? '', names: section?.querySelectorAll('.plan-names li').length ?? 0, load: !!section?.querySelector('[data-action="load"]') };
  });
  if (overlap.names === 0) check(!/\$0/.test(overlap.figure) && !overlap.load, `an empty overlap plan says why, with nothing to load: ${JSON.stringify(overlap)}`);
  else check(/^(On .+, it saves|Saves) /.test(overlap.figure), `the funding bill has an overlap plan: ${JSON.stringify(overlap)}`);
  await fp.keyboard.press('Escape');
  await fp.waitForTimeout(150);

  // Chip colors: a cost on a chip is ink, not the budget view's red.
  await load(fp, `${base}#s=o1.d2.h15.h7.h6.h9.s5.s3.r5.r7.r9.r10.r13.t1&v=law`, '.trades .chip');
  const chipInk = await fp.evaluate(() => {
    const cost = document.querySelector('.trades .chip-amount.is-cost');
    const ink = document.querySelector('.gate-strip .rating');
    return { cost: cost && getComputedStyle(cost).color, ink: ink && getComputedStyle(ink).color, text: cost?.textContent ?? '' };
  });
  check(!!chipInk.cost && chipInk.cost === chipInk.ink && /^\d{4}: −\$/.test(chipInk.text), `chip costs are ink with a minus sign: ${JSON.stringify(chipInk)}`);
  // P3 #3: a party's count needed in two places says where, so one ask clearing two asks makes sense.
  const tally = await fp.$$eval('.trades .balance-labels span', (s) => s.map((x) => x.textContent));
  check(tally.some((t) => /more asks needed \((House|Senate|President) \d+, (House|Senate|President) \d+\)$/.test(t)), `the balance splits a party's count by where it's needed: ${JSON.stringify(tally)}`);

  // P2-C: on a bill that can't carry part of the plan, tags mark those rows, and the strip offers to remove them
  // (with Undo, when the app wires it) or to switch to a bill that carries it all.
  await load(fp, `${base}#s=o1.d2.h15.h7.h6.h9.s5.s3.r5.r7.r9.r10.r13.t1&v=law&veh=reconciliation`, '.gate-strip .gate');
  const planIds = () => fp.evaluate(() => [...document.querySelectorAll('.check:checked')].map((c) => c.id.replace('opt-', '')).sort().join('.'));
  const before = await planIds();
  const gate = await fp.evaluate(() => ({
    tagged: [...document.querySelectorAll('.option.is-selected + .stance .ride-tag')].map((t) => t.closest('.stance').dataset.id),
    remove: (() => { const b = document.querySelector('.gate-remove'); return b && !b.hidden ? b.textContent : null; })(),
    switchTo: (() => { const b = document.querySelector('.gate-switch'); return b && !b.hidden ? b.textContent : null; })(),
  }));
  check(gate.tagged.length === 3, `each choice the bill can't carry is tagged on its row: ${JSON.stringify(gate.tagged)}`);
  check(gate.switchTo === 'Switch to a bipartisan bill', `the strip offers a bill that carries the whole plan: "${gate.switchTo}"`);
  if (gate.remove) {
    check(gate.remove === 'Remove these 3', `the strip offers "Remove these 3": "${gate.remove}"`);
    await fp.focus('.gate-remove');
    await fp.keyboard.press('Enter');
    await fp.waitForTimeout(150);
    const removed = await fp.evaluate(() => ({
      ids: [...document.querySelectorAll('.check:checked')].map((c) => c.id.replace('opt-', '')),
      toast: document.querySelector('.notice-text')?.textContent ?? '',
      focus: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '',
      gone: document.querySelector('.gate-actions')?.hidden ?? true,
    }));
    check(removed.ids.every((id) => !gate.tagged.includes(id)) && removed.ids.length === before.split('.').length - 3 && /^Removed 3 /.test(removed.toast) && removed.gone, `"Remove these 3" takes exactly those out and says so: ${JSON.stringify(removed)}`);
    same(removed.focus, 'Undo remove', 'from the keyboard, focus moves to Undo');
    await fp.keyboard.press('Enter');
    await fp.waitForTimeout(150);
    same(await planIds(), before, 'Undo puts the plan back exactly');
  } else console.log('  note: "Remove these N" is not wired by the app shell on this branch (PoliticsLayerActions.onRemove)');
  await fp.click('.gate-switch');
  await fp.waitForTimeout(150);
  same([await fp.$eval('#vehicle', (s) => s.value), await planIds()], ['sixty-vote-bill', before], 'switching bills keeps the plan');
  // P2-D: the bill picker comes before "What each side needs"; on wide screens the ledger is whole.
  const wide = await fp.evaluate(() => ({
    billFirst: !!(document.querySelector('.vehicle-line').compareDocumentPosition(document.querySelector('.trades')) & Node.DOCUMENT_POSITION_FOLLOWING),
    summary: !!document.querySelector('.ledger-summary').offsetParent,
    ledger: !!document.querySelector('.trades .ledger').offsetParent,
  }));
  same(wide, { billFirst: true, summary: false, ledger: true }, 'the bill picker comes first, and the whole ledger shows on wide screens');
  // B6 (code review): each option's glyph list is named after the option, so no two lists share a name.
  const listNames = await fp.$$eval('.stance-actors', (ls) => ls.map((l) => l.getAttribute('aria-label') ?? ''));
  check(listNames.length > 20 && new Set(listNames).size === listNames.length && listNames.every((n) => /^Where they stand: \S/.test(n)), `each glyph list names its option (${listNames.length} lists, e.g. "${listNames[0]}")`);
  const snapshot = await fp.locator('.stance[data-id="o1"]').ariaSnapshot();
  check(/list "Where they stand: [^"]+"/.test(snapshot), 'screen readers hear the option in the list name');
  await fp.close();

  // P2-D on a phone: the inline ledger is one summary line whose link opens the debrief at its ledger.
  const pp = await newPage(PHONE);
  await load(pp, `${base}#s=o1.d2.h15.h7.h6.h9.s5.s3.r5.r7.r9.r10.r13.t1&v=law`, '.gate-strip .gate');
  const narrow = await pp.evaluate(() => ({
    summary: document.querySelector('.ledger-summary').offsetParent ? document.querySelector('.ledger-summary-text').textContent : null,
    ledger: !!document.querySelector('.trades .ledger').offsetParent,
  }));
  check(!!narrow.summary && /more asks needed/.test(narrow.summary) && !narrow.ledger, `on a phone the ledger is one line: ${JSON.stringify(narrow)}`);
  await pp.locator('.ledger-summary-link').click();
  await pp.waitForTimeout(250);
  const needs = await pp.evaluate(() => {
    const d = document.getElementById('debrief');
    const head = d.querySelector('.sheet-head').getBoundingClientRect();
    return { open: d.open, focus: document.activeElement?.id, headShown: head.bottom > 0 && head.top >= d.getBoundingClientRect().top - 1, outerScroll: d.scrollHeight - d.clientHeight <= 1 };
  });
  // P3 #13: the sheet has one scroll area, so scrolling to the ledger keeps its head in place.
  same(needs, { open: true, focus: 'ledger-debrief-h', headShown: true, outerScroll: true }, '"What each side needs ▸" opens the debrief at its ledger, head still showing');
  await pp.close();

  // Touch screens: the law view's link buttons, chips, toggle and pickers are 44px targets (as fix-budget's are in
  // "Your budget"), and the per-option "Why" never reaches into the option row below it.
  for (const [name, viewport] of [['iPad', { width: 820, height: 1180 }], ['phone', PHONE]]) {
    const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: name === 'phone' });
    const tp = watch(await ctx.newPage());
    await load(tp, `${base}#s=o1.d2.h15.h7.h6.h9.s5.s3.r5.r7.r9.r10.r13.t1&v=law&veh=reconciliation`, '.stance');
    const sizes = {};
    for (const [label, selector] of [
      ['strip Why', '.gate-why'],
      ['Where they stand', '.vehicle-meta .link-btn'],
      ['How we rate', '.vehicle-meta .link-btn:last-of-type'],
      ['option Why', '.stance-why'],
      ['view toggle', '.view-toggle-btn'],
      ['Bill', '#vehicle'],
      ['Remove these 3', '.gate-remove'],
      ...(name === 'phone' ? [['What each side needs', '.ledger-summary-link']] : [['chip', '.trades .chip']]),
    ]) {
      sizes[label] = await tapArea(tp, await tp.$(selector));
    }
    const intoNextRow = await tp.evaluate(() => {
      let px = 0;
      for (const why of [...document.querySelectorAll('.stance-why')].filter((w) => w.offsetParent)) {
        const stance = why.closest('.stance');
        const next = [stance.nextElementSibling, stance.nextElementSibling?.nextElementSibling].find((e) => e?.matches?.('.option'));
        if (!next) continue;
        why.scrollIntoView({ block: 'center' });
        const w = why.getBoundingClientRect();
        const r = next.getBoundingClientRect();
        for (let y = r.top; y <= Math.min(r.bottom, w.bottom + 60); y += 0.5) {
          const hit = document.elementFromPoint(w.left + Math.min(w.width / 2, 20), y);
          if (hit && (hit === why || why.contains(hit))) px += 0.5;
        }
      }
      return px;
    });
    check(Object.values(sizes).every((px) => px >= 44) && intoNextRow === 0, `${name}: 44px tap targets in "Could it pass?", none reaching the next row: ${JSON.stringify({ ...sizes, intoNextRow })}`);
    await ctx.close();
  }
}

try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await newPage(DESKTOP, { consoleErrors: true });
  await fixture2010(page);
  await shippedData(page);
  await themeToggle(page);
  await feedback();
  await politicalLayer(page);
  await shell();
  await budgetList();
  await uiRefactorFixes();
  await fixBudget();
  await fixPolitics();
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
