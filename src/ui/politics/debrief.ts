import {
  describeLeftOut,
  describeOverlapEmpty,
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
import { assessmentDisplay, optionTitle } from './adapter';
import { compareTable, planNames, savesLine, takeSection, whenSection, whySection } from './debrief-sections';
import { stepItems } from './gate-strip';

/** What a Load in the debrief puts in place: the overlap plan, or the player's own plan put back. */
export type LoadKind = 'overlap' | 'restore';

export interface DebriefActions {
  /** Replace the plan with these option ids. */
  onLoad(ids: string[], kind: LoadKind): void;
}

/**
 * The debrief (synthesis §1 step 5, §4.5), in the order a non-specialist reads it (ux P2-4, lead
 * decision): the verdict and its steps; the pictures (the balance of asks and the seat charts, which
 * the layer places in `slots.visuals`); what each side needs (`slots.needs`); the most ambitious plan
 * every needed signer is at least open to, and what each side would have to accept (always in pairs,
 * fixed order, then both); then every reason, collapsed per step; and when the blocked pieces could pass.
 */
export function createDebrief(index: DatasetIndex, p: Politics, actions: DebriefActions, emptyText: string) {
  const copy = p.content.copy;
  const head = h('div', { class: 'debrief-head' });
  const visuals = h('div', { class: 'debrief-visuals' });
  const needs = h('div', { class: 'debrief-needs' });
  const rest = h('div', { class: 'debrief-rest' });
  const el = h('div', { class: 'debrief' }, head, visuals, needs, rest);
  // overlapPlan and whatItWouldTake depend only on the vehicle, so they're computed once per vehicle.
  const cache = new Map<VehicleChoice, { overlap: OverlapPlan; take: Concession[] }>();
  let restoreIds: string[] | null = null;
  let comparing = false;
  let showAll = false;

  const plans = (choice: VehicleChoice) => {
    let hit = cache.get(choice);
    if (!hit) {
      hit = { overlap: overlapPlan(p, index, choice), take: whatItWouldTake(p, index, choice) };
      cache.set(choice, hit);
    }
    return hit;
  };

  function render(selection: Selection, totals: Totals, a: Assessment, choice: VehicleChoice) {
    const view = assessmentDisplay(p, index, a);
    const { overlap, take } = plans(choice);
    const empty = selection.size === 0;
    const sameAsPlan = overlap.ids.length === selection.size && overlap.ids.every((id) => selection.has(id));

    // ---- Verdict, and the steps as in the gate strip (which the panel covers on phones)
    head.replaceChildren(
      empty ? h('p', { class: 'debrief-verdict is-empty' }, emptyText) : h('p', { class: 'debrief-verdict' }, view.verdict),
      empty ? '' : h('ol', { class: 'gates debrief-steps', 'aria-label': copy.viewLaw }, stepItems(view)),
      // When the bill alone sets the rating, say what it can't carry right away: the pictures below
      // rate only what the bill can carry.
      !empty && view.cap ? h('p', { class: 'debrief-cap' }, view.cap) : '',
      empty ? '' : h('p', { class: view.stale ? 'asof is-stale' : 'asof' }, view.asOf),
    );
    visuals.hidden = needs.hidden = empty;

    // ---- The overlap plan
    // "Back to my plan" stays until the player acts: they click it or change the plan by hand. Loading
    // another overlap plan (say, after switching bills) never replaces the saved plan (code review B3).
    const button = (label: string, action: 'load' | 'restore', primary: boolean) =>
      h('button', { type: 'button', class: primary ? 'btn btn-primary' : 'btn', 'data-action': action }, label);
    // The buttons are rebuilt by the render a Load causes: put keyboard focus on the new one (B1).
    const refocus = (action: 'load' | 'restore') =>
      (el.querySelector<HTMLButtonElement>(`.pol-actions [data-action="${action}"]`) ?? el.querySelector<HTMLButtonElement>('.pol-actions button'))?.focus();
    // No option on this bill qualifies (the funding bill, today): say so instead of "Saves $0 billion …", and offer
    // nothing to load or compare, since loading an empty plan would only clear the player's.
    const none = overlap.ids.length === 0;
    const load = !none && !(restoreIds && sameAsPlan) && button('Load this plan', 'load', true);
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
    const ratings = { mine: empty ? null : view.overall, overlap: assessmentDisplay(p, index, overlap.assessment).overall };
    const table = compareTable(p, index, totals, overlap, ratings, comparing);
    const compare = h('button', { type: 'button', class: 'btn', 'aria-expanded': String(comparing), 'aria-controls': 'debrief-compare' }, 'Compare');
    // Only the table shows or hides: a re-render would also close any "Why" step the player opened.
    compare.addEventListener('click', () => {
      comparing = !comparing;
      table.hidden = !comparing;
      compare.setAttribute('aria-expanded', String(comparing));
    });
    const titles = overlap.ids.map((id) => optionTitle(index, id));
    const leftOut = describeLeftOut(p, overlap);
    const overlapSection = h(
      'section',
      { class: 'pol-section' },
      h('h3', null, copy.debriefOverlap),
      h(
        'p',
        { class: 'debrief-figure' },
        // Under "Best available" the overlap plan may ride a different bill than the player's plan: say which.
        none ? describeOverlapEmpty(p, overlap) : savesLine(index, overlap.near, overlap.long, overlap.vehicle !== a.vehicle ? p.vehiclesById.get(overlap.vehicle)?.short : undefined),
      ),
      titles.length > 0 && planNames(titles, showAll, () => (showAll = true)),
      none ? '' : h('p', { class: 'caption' }, copy.overlapCaption),
      leftOut ? h('p', { class: 'caption' }, leftOut) : '',
      (load || back || !none) && h('div', { class: 'pol-actions' }, load || '', back || '', none ? '' : compare),
      none ? '' : table,
    );

    rest.replaceChildren(
      overlapSection,
      takeSection(p, index, take, selection),
      (!empty && whySection(copy.debriefWhy, view.steps)) || '',
      whenSection(p, windowsFor(p, a.ruledOutAreas)) ?? '',
    );
  }

  return {
    el,
    render,
    /** Where the layer puts the balance of asks and the seat charts, and the ledger: they're built once. */
    slots: { visuals, needs },
    /** Forget a pending "Back to my plan" (e.g. the player changed the plan by hand). */
    clearRestore() {
      restoreIds = null;
    },
  };
}
