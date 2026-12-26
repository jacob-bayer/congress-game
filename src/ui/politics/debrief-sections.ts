import {
  describeWindow,
  formatBillions,
  type Concession,
  type DatasetIndex,
  type OverlapPlan,
  type Politics,
  type Selection,
  type Totals,
  type Window as PassWindow,
} from '../../engine';
import { h } from '../dom';
import { concessionDisplay, linkDisplay } from './adapter';
import { linkButton } from './controls';
import type { LinkDisplay, RatingDisplay, ReasonDisplay, StepDisplay } from './display';
import { listEl, ratingEl, sourceList } from './parts';
import { formatDate } from './text';

/** The debrief's sections that keep no state of their own (debrief.ts composes them). */

/** A part of a whole as a whole percentage; 0 when there is no whole. */
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** "Saves $X in 2030 and $Y in 2036: 41% of the 2036 gap.", naming the bill when it isn't the plan's. */
export function savesLine(index: DatasetIndex, near: number, long: number, vehicle?: string): string {
  const { nearYear, longYear } = index;
  return `${vehicle ? `On ${vehicle}, it saves` : 'Saves'} ${formatBillions(near)} in ${nearYear} and ${formatBillions(long)} in ${longYear}: ${pct(long, index.dataset.targets[longYear]!)}% of the ${longYear} gap.`;
}

/** How many of the plan's option names show before "and N more ▸" (lead decision). */
const SHOWN = 8;

/** The overlap plan's option names; past SHOWN + 1 the rest wait behind "and N more ▸". */
export function planNames(names: string[], showAll: boolean, onShowAll: () => void): HTMLElement {
  const items = (list: string[]) => list.map((n) => h('li', null, n));
  if (names.length <= SHOWN + 1 || showAll) return h('ul', { class: 'plan-names' }, items(names));
  const more = linkButton(`and ${names.length - SHOWN} more`, () => {
    onShowAll();
    const full = h('ul', { class: 'plan-names', tabindex: '-1' }, items(names));
    more.closest('ul')?.replaceWith(full);
    full.focus({ preventScroll: true }); // the button is gone: keep focus in place
  }, 'plan-more');
  more.setAttribute('aria-expanded', 'false');
  return h('ul', { class: 'plan-names' }, items(names.slice(0, SHOWN)), h('li', { class: 'plan-more-item' }, more));
}

/** "Compare": the player's plan beside the overlap plan. `mine` is null for an empty plan. */
export function compareTable(p: Politics, index: DatasetIndex, totals: Totals, overlap: OverlapPlan, ratings: { mine: RatingDisplay | null; overlap: RatingDisplay }, shown: boolean): HTMLTableElement {
  const copy = p.content.copy;
  const { nearYear, longYear } = index;
  return h(
    'table',
    { class: 'plan-table', id: 'debrief-compare', hidden: !shown },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, ''), h('th', { scope: 'col', class: 'n' }, 'Your plan'), h('th', { scope: 'col', class: 'n' }, copy.debriefOverlap))),
    h(
      'tbody',
      null,
      h('tr', null, h('th', { scope: 'row' }, nearYear), h('td', { class: 'n' }, formatBillions(totals.byYear[nearYear]!.saved)), h('td', { class: 'n' }, formatBillions(overlap.near))),
      h('tr', null, h('th', { scope: 'row' }, longYear), h('td', { class: 'n' }, formatBillions(totals.byYear[longYear]!.saved)), h('td', { class: 'n' }, formatBillions(overlap.long))),
      h(
        'tr',
        null,
        h('th', { scope: 'row' }, `Share of the ${longYear} gap`),
        h('td', { class: 'n' }, `${pct(totals.byYear[longYear]!.saved, index.dataset.targets[longYear]!)}%`),
        h('td', { class: 'n' }, `${pct(overlap.long, index.dataset.targets[longYear]!)}%`),
      ),
      h('tr', null, h('th', { scope: 'row' }, copy.viewLaw), h('td', { class: 'n' }, ratings.mine ? ratingEl(ratings.mine) : '—'), h('td', { class: 'n' }, ratingEl(ratings.overlap))),
    ),
  );
}

/** "What it would take": pairs in fixed order, then both. */
export function takeSection(p: Politics, index: DatasetIndex, take: Concession[], selection: Selection): HTMLElement {
  return h(
    'section',
    { class: 'pol-section' },
    h('h3', null, p.content.copy.debriefTake),
    h(
      'ul',
      { class: 'concessions' },
      take.map((c) => {
        const d = concessionDisplay(p, index, c, selection);
        return h('li', null, h('p', { class: 'concession-head' }, h('strong', null, d.heading)), h('p', { class: 'concession-added' }, d.added), d.asks && h('div', { class: 'concession-asks' }, listEl(d.asks)));
      }),
    ),
  );
}

function reasonEls(reason: ReasonDisplay): HTMLElement[] {
  return reason.list ? listEl(reason.list) : [h('p', null, reason.text)];
}

function uniqueSources(reasons: ReasonDisplay[]): LinkDisplay[] {
  const seen = new Set<string>();
  return reasons.flatMap((r) => r.sources).filter((s) => !seen.has(s.text) && !!seen.add(s.text));
}

/**
 * "Why": every failing step, in order, each collapsed under its rating ("Senate (60): Long shot ▸"),
 * with its reasons and its sources inside (ux P2-4). Steps that have a path have nothing to explain,
 * so with none failing there is no section (null).
 */
export function whySection(heading: string, steps: StepDisplay[]): HTMLElement | null {
  const failing = steps.filter((step) => step.reasons.length > 0);
  if (failing.length === 0) return null;
  return h(
    'section',
    { class: 'pol-section debrief-why' },
    h('h3', null, heading),
    failing.map((step) => {
      const sources = uniqueSources(step.reasons);
      return h(
        'details',
        { class: 'why-step' },
        h('summary', null, h('span', { class: 'reason-gate' }, `${step.label}: `), ratingEl(step.rating)),
        h('div', { class: 'why-step-body' }, step.reasons.flatMap(reasonEls), sources.length > 0 && h('p', { class: 'reason-sources' }, sourceList(sources))),
      );
    }),
  );
}

/** "When the rest could pass": one line per ruled-out area, with its date and sources; null when there are none. */
export function whenSection(p: Politics, windows: PassWindow[]): HTMLElement | null {
  if (windows.length === 0) return null;
  return h(
    'section',
    { class: 'pol-section' },
    h('h3', null, p.content.copy.debriefWhen),
    h(
      'ul',
      { class: 'windows-list' },
      windows.map((w) => {
        const d = describeWindow(p, w);
        const sources = d.sources.map(linkDisplay);
        return h(
          'li',
          null,
          w.window ? [h('strong', null, p.areasById.get(w.area)?.label ?? w.area), ': '] : null,
          d.text,
          w.window && typeof w.window.claimRecord.value === 'string' ? ` (${formatDate(w.window.claimRecord.value)})` : '',
          sources.length > 0 && h('span', { class: 'reason-sources' }, sourceList(sources)),
        );
      }),
    ),
  );
}
