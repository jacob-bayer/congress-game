import {
  describeConcession,
  describeLeftOut,
  describeWindow,
  formatBillions,
  overlapPlan,
  whatItWouldTake,
  windowsFor,
  type Assessment,
  type Concession,
  type DatasetIndex,
  type OverlapPlan,
  type Politics,
  type Selection,
  type Totals,
  type VehicleChoice,
} from '../../engine';
import { h } from '../dom';
import { assessmentDisplay, linkDisplay } from './adapter';
import type { ReasonDisplay } from './display';
import { ratingEl, sourceList } from './stance-line';
import { formatDate } from './text';

export interface DebriefActions {
  /** Replace the plan with these option ids: the overlap plan, or the player's own plan put back. */
  onLoad(ids: string[], kind: 'overlap' | 'restore'): void;
}

/** Every failing step, grouped by step in institution order: "1. Senate: … 2. President: …". */
function reasonList(reasons: ReasonDisplay[]): HTMLElement {
  const groups: { gate: string; items: ReasonDisplay[] }[] = [];
  for (const r of reasons) {
    const last = groups[groups.length - 1];
    if (last && last.gate === r.gate) last.items.push(r);
    else groups.push({ gate: r.gate, items: [r] });
  }
  return h(
    'ol',
    { class: 'debrief-reasons' },
    groups.map((g) =>
      h(
        'li',
        null,
        h('span', { class: 'reason-gate' }, `${g.gate}: `),
        g.items.map((item, i) => [i ? ' ' : '', item.text]),
        (() => {
          const sources = g.items.flatMap((i) => i.sources);
          const seen = new Set<string>();
          const unique = sources.filter((s) => !seen.has(s.text) && seen.add(s.text));
          return unique.length > 0 && h('span', { class: 'reason-sources' }, sourceList(unique));
        })(),
      ),
    ),
  );
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/**
 * The debrief (synthesis §1 step 5, §4.5): the verdict and every reason, the most ambitious plan
 * every needed signer is at least open to, what each side would have to accept (always in pairs,
 * fixed order, then both), and when the blocked pieces could pass.
 */
export function createDebrief(index: DatasetIndex, p: Politics, actions: DebriefActions, emptyText: string) {
  const copy = p.content.copy;
  const { nearYear, longYear } = index;
  const el = h('div', { class: 'debrief' });
  // overlapPlan and whatItWouldTake depend only on the vehicle, so they're computed once per vehicle.
  const cache = new Map<VehicleChoice, { overlap: OverlapPlan; take: Concession[] }>();
  let restoreIds: string[] | null = null;
  let comparing = false;
  let showAll = false;
  /** How many of the plan's option names show before "and N more ▸" (lead decision). */
  const SHOWN = 8;

  const plans = (choice: VehicleChoice) => {
    let hit = cache.get(choice);
    if (!hit) {
      hit = { overlap: overlapPlan(p, index, choice), take: whatItWouldTake(p, index, choice) };
      cache.set(choice, hit);
    }
    return hit;
  };

  const savesLine = (near: number, long: number, vehicle?: string) =>
    `${vehicle ? `On ${vehicle}, it saves` : 'Saves'} ${formatBillions(near)} in ${nearYear} and ${formatBillions(long)} in ${longYear}: ${pct(long, index.dataset.targets[longYear]!)}% of the ${longYear} gap.`;

  function render(selection: Selection, totals: Totals, a: Assessment, choice: VehicleChoice) {
    const view = assessmentDisplay(p, index, a);
    const { overlap, take } = plans(choice);
    const empty = selection.size === 0;
    const sameAsPlan = overlap.ids.length === selection.size && overlap.ids.every((id) => selection.has(id));

    // ---- Verdict and why
    const reasons = view.steps.flatMap((step) => step.reasons);
    const why = !empty && reasons.length > 0 && h('section', { class: 'pol-section' }, h('h3', null, copy.debriefWhy), reasonList(reasons));

    // ---- The overlap plan
    // "Back to my plan" stays until the player acts: they click it or change the plan by hand. Loading
    // another overlap plan (say, after switching bills) never replaces the saved plan (code review B3).
    const button = (label: string, action: 'load' | 'restore', primary: boolean) =>
      h('button', { type: 'button', class: primary ? 'btn btn-primary' : 'btn', 'data-action': action }, label);
    // The buttons are rebuilt by the render a Load causes: put keyboard focus on the new one (B1).
    const refocus = (action: 'load' | 'restore') =>
      (el.querySelector<HTMLButtonElement>(`.pol-actions [data-action="${action}"]`) ?? el.querySelector<HTMLButtonElement>('.pol-actions button'))?.focus();
    const load = !(restoreIds && sameAsPlan) && button('Load this plan', 'load', true);
    if (load) {
      if (sameAsPlan) load.setAttribute('aria-disabled', 'true');
      load.addEventListener('click', () => {
        if (load.getAttribute('aria-disabled') === 'true') return;
        restoreIds ??= [...selection];
        actions.onLoad(overlap.ids, 'overlap');
        refocus('restore');
      });
    }
    const back = restoreIds && button('Back to my plan', 'restore', !load);
    if (back) {
      back.addEventListener('click', () => {
        const ids = restoreIds ?? [];
        restoreIds = null;
        actions.onLoad(ids, 'restore');
        refocus('load');
      });
    }
    const compare = h('button', { type: 'button', class: 'btn', 'aria-expanded': String(comparing), 'aria-controls': 'debrief-compare' }, 'Compare');
    compare.addEventListener('click', () => {
      comparing = !comparing;
      render(selection, totals, a, choice);
      el.querySelector<HTMLButtonElement>('[aria-controls="debrief-compare"]')?.focus();
    });
    const titles = overlap.ids.map((id) => index.optionsById.get(id)?.title ?? id);
    const planList = (names: string[]) => {
      if (names.length <= SHOWN + 1 || showAll) return h('p', { class: 'plan-names' }, names.join(' · '));
      const more = h('button', { type: 'button', class: 'link-btn plan-more', 'aria-expanded': 'false' }, `and ${names.length - SHOWN} more`, h('span', { class: 'caret', 'aria-hidden': 'true' }, ' ▸'));
      more.addEventListener('click', () => {
        showAll = true;
        const full = h('p', { class: 'plan-names', tabindex: '-1' }, names.join(' · '));
        more.parentElement?.replaceWith(full);
        full.focus({ preventScroll: true }); // the button is gone: keep focus in place
      });
      return h('p', { class: 'plan-names' }, `${names.slice(0, SHOWN).join(' · ')} · `, more);
    };
    const overlapView = assessmentDisplay(p, index, overlap.assessment);
    const compareTable = h(
      'table',
      { class: 'plan-table', id: 'debrief-compare', hidden: !comparing },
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
        h('tr', null, h('th', { scope: 'row' }, copy.viewLaw), h('td', { class: 'n' }, empty ? '—' : ratingEl(view.overall)), h('td', { class: 'n' }, ratingEl(overlapView.overall))),
      ),
    );
    const overlapSection = h(
      'section',
      { class: 'pol-section' },
      h('h3', null, copy.debriefOverlap),
      h(
        'p',
        { class: 'debrief-figure' },
        // Under "Best available" the overlap plan may ride a different bill than the player's plan: say which.
        savesLine(overlap.near, overlap.long, overlap.vehicle !== a.vehicle ? p.vehiclesById.get(overlap.vehicle)?.short : undefined),
      ),
      titles.length > 0 && planList(titles),
      h('p', { class: 'caption' }, copy.overlapCaption),
      (() => {
        const leftOut = describeLeftOut(p, overlap);
        return leftOut ? h('p', { class: 'caption' }, leftOut) : '';
      })(),
      h('div', { class: 'pol-actions' }, load || '', back || '', compare),
      compareTable,
    );

    // ---- What it would take: pairs in fixed order, then both
    const takeSection = h(
      'section',
      { class: 'pol-section' },
      h('h3', null, copy.debriefTake),
      h(
        'ul',
        { class: 'concessions' },
        take.map((c) => {
          const d = describeConcession(p, index, c);
          return h(
            'li',
            null,
            h('strong', null, d.heading),
            ` → +${formatBillions(c.added.near)} in ${nearYear}, +${formatBillions(c.added.long)} in ${longYear}`,
            c.asks.length > 0 && h('span', { class: 'reason-sources' }, d.asks),
          );
        }),
      ),
    );

    // ---- When the rest could pass
    const windows = windowsFor(p, a.ruledOutAreas);
    const whenSection =
      windows.length > 0 &&
      h(
        'section',
        { class: 'pol-section' },
        h('h3', null, copy.debriefWhen),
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

    el.replaceChildren(
      empty ? h('p', { class: 'debrief-verdict is-empty' }, emptyText) : h('p', { class: 'debrief-verdict' }, view.verdict),
      empty ? '' : h('p', { class: view.stale ? 'asof is-stale' : 'asof' }, view.asOf),
      why || '',
      overlapSection,
      takeSection,
      whenSection || '',
    );
  }

  return {
    el,
    render,
    /** Forget a pending "Back to my plan" (e.g. the player changed the plan by hand). */
    clearRestore() {
      restoreIds = null;
    },
    get restoreIds() {
      return restoreIds;
    },
  };
}
