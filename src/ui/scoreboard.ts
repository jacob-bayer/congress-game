import { boxCounts, gridBoxCount, formatBillions, formatBillionsShort, formatNumber, type DatasetIndex, type Kind, type Totals, type YearTotals } from '../engine';
import { h, s, setText } from './dom';
import { pastTargetPhrase } from './messages';
import { axisTicks, BLOCK_COLUMNS, boxPaths, columnX, fillPaths, gridGeometry } from './waffle';

export interface ScoreboardActions {
  /** `viaKeyboard`: pressed with Enter or Space rather than clicked or tapped. */
  onReset(button: HTMLButtonElement, viaKeyboard: boolean): void;
  onCopyLink(button: HTMLButtonElement): void;
  onViewPlan(): void;
}

/** Narrowest a grid block may get, so its title has room to wrap onto two lines. */
const MIN_BLOCK_WIDTH = 150;
/** Below this scale, let titles wrap rather than shrink the boxes further. */
const MIN_READABLE_SCALE = 0.6;
/** Never draw boxes larger than the original's 5px. */
const MAX_SCALE = 1;

/** "Projected 2030 shortfall: $790 billion": a grid's title until its gap is closed, and its longest. */
const shortfallTitle = (year: string, target: number) => `Projected ${year} shortfall: ${formatBillions(target)}`;

/**
 * Title and subtitle for one year's grid. An over-closed year's title says how far past the target
 * it is (docs/03 #7; never "surplus", ux-retest P1-B).
 */
export function gridHeadline(t: YearTotals): { title: string; sub: string } {
  if (!t.closed) {
    let sub = t.saved > 0 || t.added > 0 ? `${formatBillions(t.remaining)} left to close` : 'Nothing saved yet';
    // "Counting", not "including": the added amount can exceed what's left when savings cover most of it.
    if (t.added > 0) sub += `, counting ${formatBillions(t.added)} your choices add to the deficit`;
    return { title: shortfallTitle(t.year, t.target), sub };
  }
  if (t.surplus > 0) {
    return { title: `${t.year}: ${pastTargetPhrase(t.surplus)}`, sub: `Gap of ${formatBillions(t.target)} closed` };
  }
  return { title: `${t.year} gap closed`, sub: `Saved exactly ${formatBillions(t.target)}` };
}

/** What a screen reader hears for one grid. */
export function gridLabel(t: YearTotals): string {
  let parts = `${formatBillions(t.tax)} from tax increases and ${formatBillions(t.spending)} from spending cuts`;
  if (t.added > 0) parts += `, minus ${formatBillions(t.added)} your choices add to the deficit`;
  if (!t.closed) {
    return `${t.year}: ${formatBillions(t.saved)} saved toward the ${formatBillions(t.target)} shortfall (${parts}). ${formatBillions(t.remaining)} left.`;
  }
  const past = t.surplus > 0 ? `, ${pastTargetPhrase(t.surplus)}` : '';
  return `${t.year}: gap closed${past}. ${formatBillions(t.saved)} saved (${parts}).`;
}

function createGrid(index: DatasetIndex, year: string, near: boolean, legend?: HTMLElement) {
  const scale = index.dataset.boxScale;
  const target = index.dataset.targets[year]!;
  const geometry = gridGeometry(gridBoxCount(target, scale));
  const paths = boxPaths(geometry.boxes);

  const tax = s('path', { class: 'box-tax' });
  const spending = s('path', { class: 'box-spending' });
  const empty = s('path', { class: 'box-empty' });
  const svg = s(
    'svg',
    {
      class: 'waffle',
      viewBox: `0 0 ${geometry.width} ${geometry.height}`,
      preserveAspectRatio: 'xMinYMin meet',
      role: 'img',
      focusable: 'false',
    },
    tax,
    spending,
    empty,
  );
  const axis = h(
    'div',
    { class: 'axis', 'aria-hidden': 'true' },
    axisTicks(geometry, scale).map((tick) =>
      h(
        'span',
        { class: 'tick', style: `left:${((tick.x / geometry.width) * 100).toFixed(3)}%` },
        tick.value === null ? 'Billions' : formatNumber(tick.value),
      ),
    ),
  );
  const title = h('p', { class: 'grid-title' });
  // Invisible copy of the (longest) shortfall title, measured by layout() so the block's width stays
  // put when the title switches to "past the target" or the subtitle changes length.
  const sizer = h('span', { class: 'title-sizer', 'aria-hidden': 'true' }, shortfallTitle(year, target));
  const sub = h('p', { class: 'grid-sub' });
  const figure = h('div', { class: 'grid-figure' }, svg, axis);
  const el = h(
    'div',
    { class: `grid-block ${near ? 'is-near' : 'is-long'}`, 'data-year': year },
    sizer,
    title,
    h('div', { class: 'grid-sub-row' }, sub, legend),
    figure,
  );

  return {
    el,
    figure,
    sizer,
    geometry,
    update(t: YearTotals) {
      const counts = boxCounts(t, scale);
      const fills = fillPaths(paths, counts);
      tax.setAttribute('d', fills.tax);
      spending.setAttribute('d', fills.spending);
      empty.setAttribute('d', fills.empty);
      const headline = gridHeadline(t);
      setText(title, headline.title);
      setText(sub, headline.sub);
      el.classList.toggle('is-closed', t.closed);
      svg.setAttribute('aria-label', gridLabel(t));
      return counts;
    },
  };
}

function splitRow(kind: Kind, label: string) {
  const pct = h('span', { class: 'split-pct' }, '0%');
  const el = h(
    'p',
    { class: `split-row kind-${kind}` },
    pct,
    h('span', { class: 'split-label' }, h('span', { class: `swatch swatch-${kind}`, 'aria-hidden': 'true' }), label),
  );
  return { el, pct };
}

/** One year's status in the compact bar, short for a phone: "$460B left", "+$11B past target", "Closed". */
export function compactStatus(t: YearTotals): string {
  if (!t.closed) return `${formatBillionsShort(t.remaining)} left`;
  return t.surplus > 0 ? `+${formatBillionsShort(t.surplus)} past target` : 'Closed';
}

/**
 * Compact bar for narrow or short screens (docs/03 #5), revealed once the full scoreboard has
 * scrolled away. Its readout repeats the scoreboard, so that part is hidden from screen readers; its
 * "See your plan ↓" button, shown once both gaps are closed, is not (ux-retest P2-A: on a phone the
 * scoreboard's own button is thousands of pixels up the page by then).
 */
function createCompactBar(index: DatasetIndex, onViewPlan: () => void) {
  const rows = index.dataset.years.map((year) => {
    const tax = h('span', { class: 'bar-tax' });
    const spending = h('span', { class: 'bar-spending' });
    const status = h('span', { class: 'compact-status' });
    const el = h('div', { class: 'compact-year' }, h('span', { class: 'compact-label' }, year), h('span', { class: 'bar' }, tax, spending), status);
    return { el, tax, spending, status };
  });
  const taxPct = h('span', { class: 'kind-tax' });
  const spendingPct = h('span', { class: 'kind-spending' });
  const split = h('div', { class: 'compact-split', 'aria-hidden': 'true' }, h('span', null, 'Tax ', taxPct), h('span', null, 'Spending ', spendingPct));
  // Beside the split on wider screens; on phones, at the start of the section chips' row, so the bar
  // doesn't grow when it appears (compact.css).
  const viewPlan = h('button', { type: 'button', class: 'btn btn-primary compact-plan', hidden: true, onclick: onViewPlan }, 'See your plan ↓');
  const inner = h('div', { class: 'compact-inner' }, h('div', { class: 'compact-years', 'aria-hidden': 'true' }, rows.map((r) => r.el)), split, viewPlan);
  const el = h('div', { class: 'compact' }, inner);

  return {
    el,
    /** Adds a row that repeats something shown elsewhere (the "Could it pass?" row): hidden from screen readers. */
    addMirror(row: HTMLElement) {
      row.setAttribute('aria-hidden', 'true');
      inner.append(row);
    },
    /** Adds the phone section chips, the bar's last row. */
    addJumpBar(bar: HTMLElement) {
      inner.append(bar);
    },
    update(totals: Totals) {
      totals.years.forEach((t, i) => {
        const row = rows[i]!;
        const counts = boxCounts(t, index.dataset.boxScale);
        row.tax.style.width = `${(counts.tax / counts.total) * 100}%`;
        row.spending.style.width = `${(counts.spending / counts.total) * 100}%`;
        setText(row.status, compactStatus(t));
        row.el.classList.toggle('is-closed', t.closed);
      });
      setText(taxPct, `${totals.split.taxPercent}%`);
      setText(spendingPct, `${totals.split.spendingPercent}%`);
      el.classList.toggle('is-done', totals.done);
      viewPlan.hidden = !totals.done;
    },
  };
}

/**
 * Reset and Copy link, as the scoreboard and the foot of the option list both show them. Disabled
 * while the plan is empty: aria-disabled rather than disabled, since a disabled button drops
 * keyboard focus to <body> right after you press Reset.
 */
export function createPlanButtons(actions: Pick<ScoreboardActions, 'onReset' | 'onCopyLink'>) {
  const reset = h('button', { type: 'button', class: 'btn' }, 'Reset');
  // A click from the keyboard (Enter, Space) has no pointer behind it, so its detail is 0.
  reset.addEventListener('click', (event) => actions.onReset(reset, event.detail === 0));
  const copy = h('button', { type: 'button', class: 'btn' }, 'Copy link');
  copy.addEventListener('click', () => actions.onCopyLink(copy));
  return {
    reset,
    copy,
    update(selectionSize: number) {
      reset.setAttribute('aria-disabled', String(selectionSize === 0));
      copy.setAttribute('aria-disabled', String(selectionSize === 0));
    },
  };
}

export function createScoreboard(index: DatasetIndex, actions: ScoreboardActions) {
  const ds = index.dataset;
  // The original put this legend above the long grid's top-right corner.
  const legend = h('p', { class: 'legend' }, `Each box represents ${formatBillions(ds.boxScale)}`);
  const near = createGrid(index, index.nearYear, true);
  const long = createGrid(index, index.longYear, false, legend);
  const grids = h('div', { class: 'sb-grids' }, near.el, long.el);

  const tax = splitRow('tax', 'Savings from tax increases');
  const spending = splitRow('spending', 'Savings from spending cuts');
  const buttons = createPlanButtons(actions);
  const viewPlan = h('button', { type: 'button', class: 'btn btn-primary view-plan', hidden: true, onclick: () => actions.onViewPlan() }, 'See your plan ↓');

  const split = h(
    'div',
    { class: 'split' },
    tax.el,
    spending.el,
    h('p', { class: 'split-basis' }, `Share of your ${index.longYear} savings`),
    h('div', { class: 'actions' }, viewPlan, buttons.reset, buttons.copy),
  );

  const el = h(
    'section',
    { class: 'scoreboard', 'aria-labelledby': 'scoreboard-heading' },
    h('h2', { id: 'scoreboard-heading', class: 'visually-hidden' }, 'Your progress'),
    h('div', { class: 'sb-main' }, grids, split),
  );

  const compact = createCompactBar(index, () => actions.onViewPlan());

  /**
   * Sizes both grids on one shared scale (docs/03 #4) so the long-term gap looks as much bigger as
   * it is. Side by side, each block is as wide as its grid or its title, whichever is wider, and the
   * two must fit the row: find the largest scale that fits. On tight rows the titles may wrap.
   * Stacked (mobile), the wider grid fills the column.
   */
  function layout() {
    const available = grids.clientWidth;
    if (!available) return;
    const blocks = [
      { grid: near, w: near.geometry.width },
      { grid: long, w: long.geometry.width },
    ];
    const stacked = getComputedStyle(grids).flexDirection === 'column';
    let scale: number;
    if (stacked) {
      scale = Math.min(MAX_SCALE, available / Math.max(...blocks.map((b) => b.w)));
      for (const b of blocks) b.grid.el.style.width = '';
    } else {
      const room = available - (parseFloat(getComputedStyle(grids).columnGap) || 0);
      let titles = blocks.map((b) => b.grid.sizer.offsetWidth);
      const width = (sc: number) => blocks.reduce((sum, b, i) => sum + Math.max(titles[i]!, b.w * sc), 0);
      if (width(MIN_READABLE_SCALE) > room) titles = titles.map((t) => Math.min(t, MIN_BLOCK_WIDTH));
      let lo = 0.2;
      let hi = MAX_SCALE;
      if (width(hi) <= room) lo = hi;
      for (let i = 0; i < 24 && hi - lo > 1e-3; i++) {
        const mid = (lo + hi) / 2;
        if (width(mid) <= room) lo = mid;
        else hi = mid;
      }
      scale = lo;
      blocks.forEach((b, i) => (b.grid.el.style.width = `${Math.floor(Math.max(titles[i]!, b.w * scale))}px`));
    }
    // Tick labels sit every 10 columns; when that gets tight, drop the first value label (it would
    // collide with the "Billions" unit at the origin, which stays), then every other value.
    const tickSpacing = columnX(BLOCK_COLUMNS) * scale;
    for (const { grid, w } of blocks) {
      grid.figure.style.width = `${w * scale}px`;
      grid.figure.style.setProperty('--grid-h', `${grid.geometry.height * scale}px`);
      grid.figure.classList.toggle('axis-tight', tickSpacing < 48);
      grid.figure.classList.toggle('axis-sparse', tickSpacing < 30);
    }
  }

  // layout() depends only on the grids' width (the flex direction changes only at a width
  // breakpoint), but it changes their height. Run it only when the width changed, and on the next
  // frame: resizing the observed element's children inside the callback re-triggers the observer
  // in the same frame ("ResizeObserver loop completed with undelivered notifications").
  let observedWidth = -1;
  let layoutFrame = 0;
  new ResizeObserver((entries) => {
    const width = entries[entries.length - 1]!.contentRect.width;
    if (width === observedWidth) return;
    observedWidth = width;
    cancelAnimationFrame(layoutFrame);
    layoutFrame = requestAnimationFrame(layout);
  }).observe(grids);

  return {
    el,
    compact: compact.el,
    /** Where the layer adds its "Could this pass?" link: the end of the split readout. */
    split,
    /** Adds the compact bar's "Could it pass?" row (a mirror of the gate strip, hidden from screen readers). */
    addCompactMirror: compact.addMirror,
    /** Adds the phone section chips to the compact bar. */
    addJumpBar: compact.addJumpBar,
    /** True while the scoreboard's own "See your plan ↓" is on screen (desktop: always, once shown). */
    viewPlanOnScreen() {
      if (viewPlan.hidden) return false;
      const r = viewPlan.getBoundingClientRect();
      return r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
    },
    layout,
    update(totals: Totals, selectionSize: number) {
      near.update(totals.byYear[index.nearYear]!);
      long.update(totals.byYear[index.longYear]!);
      setText(tax.pct, `${totals.split.taxPercent}%`);
      setText(spending.pct, `${totals.split.spendingPercent}%`);
      buttons.update(selectionSize);
      viewPlan.hidden = !totals.done;
      compact.update(totals);
    },
  };
}
