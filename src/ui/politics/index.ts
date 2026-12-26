import {
  assessOption,
  assessPlan,
  type Assessment,
  type DatasetIndex,
  type Option,
  type Politics,
  type Selection,
  type Totals,
  type VehicleChoice,
  type View,
} from '../../engine';
import { h } from '../dom';
import { assessmentDisplay, billActionsDisplay, optionDisplay, optionKey, ratingDisplay, ratingText, stanceLegend, standTableDisplay, vehicleInfo, wantedTags } from './adapter';
import { ledgerDisplay, seatsDisplay } from './adapter-trades';
import { createViewToggle, linkButton } from './controls';
import { createDebrief, type LoadKind } from './debrief';
import type { AssessmentDisplay } from './display';
import { createCompactGates, createGateStrip } from './gate-strip';
import { createLedger } from './ledger';
import { renderMethod } from './method';
import { createSeatChart } from './seat-chart';
import { createSheetGroup, type Sheet } from './sheet';
import { createStanceBlock } from './stance-line';
import { renderStanceKey, renderStandTable } from './stand-table';
import { createVehicleLine } from './vehicle-line';
import { createWantedFilter } from './wanted-filter';

export interface PoliticsLayerActions {
  /** Switch views. `then` runs after the switch (e.g. open the debrief). */
  onView(view: View, then?: () => void): void;
  onVehicle(choice: VehicleChoice): void;
  /** Replace the plan (Load in the debrief). */
  onLoad(ids: string[], kind: LoadKind): void;
  /** Add one option to the plan (a suggestion chip in "What each side needs"). */
  onAdd(id: string): void;
  /**
   * Remove these options from the plan: the bill gate's "Remove these N" (ux-retest P2-C). The app removes them,
   * announces `notice` and shows it in its toast with Undo (as Reset does), returning focus to `returnFocus`;
   * `viaKeyboard` moves focus to Undo. Optional: without it the strip offers no remove button.
   */
  onRemove?(ids: string[], notice: string, returnFocus: HTMLElement, viaKeyboard: boolean): void;
}

/**
 * The opt-in "Could it pass?" view (docs/politics/00-synthesis.md §1). It adds elements to the page
 * but never touches the plan: the app owns the selection, the view and the vehicle, and calls
 * `update` after each change while this view is showing.
 */
export function createPoliticsLayer(index: DatasetIndex, p: Politics, actions: PoliticsLayerActions) {
  const copy = p.content.copy;
  /** The neutral state for an empty plan (lead decision): no rating until something is picked. */
  const emptyText = copy.emptyPlan;
  // Two labels the content file doesn't carry, each used in two places.
  const WHY = 'Why';
  const CHECK = 'Check my plan';

  // ---- Panels: drawer on desktop, bottom sheet on phones; at most one open at a time
  const panels = createSheetGroup();
  const debriefSheet = panels.create({ id: 'debrief', title: copy.debriefTitle });
  const tableSheet = panels.create({ id: 'stand-table', title: copy.tableTitle, wide: true });
  const methodSheet = panels.create({ id: 'method', title: copy.methodTitle, wide: true });
  const debrief = createDebrief(index, p, { onLoad: actions.onLoad }, emptyText);
  debriefSheet.body.append(debrief.el);

  // ---- Trades: "What each side needs" under the gate strip and in the debrief, seats in the debrief
  const ledger = createLedger((id) => actions.onAdd(id), { id: 'ledger-main', compact: true });
  // On phones the inline ledger collapses to one line (ux-retest P2-D): the balance of asks, and "What each side
  // needs ▸", which opens the debrief at its ledger. CSS picks which shows; wider screens keep the whole ledger.
  const summaryText = h('span', { class: 'ledger-summary-text' });
  const summary = h('p', { class: 'ledger-summary' }, summaryText, ' ', linkButton(copy.ledgerTitle, (b) => openNeeds(b), 'ledger-summary-link'));
  // A plain box, not a region: the ledger inside is already a region named "What each side needs" (ux-retest P3 #14).
  const trades = h('div', { class: 'trades law-only' }, summary, ledger.el);
  // "Ask" is used everywhere in this view: say once, under the ledger's heading, what one is (ux P2-6).
  const asksNote = h('p', { class: 'caption asks-note' }, copy.asksExplained);
  ledger.heading.after(asksNote);
  const debriefLedger = createLedger((id) => actions.onAdd(id), { id: 'ledger-debrief' });
  const seatChart = createSeatChart();
  // In the debrief the pictures come first (ux P2-4): the ledger's balance of asks moves up beside the
  // seat charts, and the ledger's rows follow as "What each side needs". The ledger still updates its
  // own balance element wherever it sits.
  debrief.slots.visuals.append(debriefLedger.balance, seatChart.el);
  debrief.slots.needs.append(debriefLedger.el);
  const renderTrades = () => {
    if (!assessment) return;
    const empty = selection.size === 0;
    trades.hidden = empty;
    if (empty) return;
    const d = ledgerDisplay(p, index, selection, assessment.vehicle);
    ledger.update(d);
    summaryText.textContent = d.balance.parties.map((b) => b.text).join(' · ');
    if (debriefSheet.isOpen) {
      debriefLedger.update(d);
      seatChart.update(seatsDisplay(p, index, selection, assessment.vehicle), copy.seatCaption);
    }
  };

  // The table and "How we rate" don't change with the plan: each is built the first time it opens.
  const builtOnFirstOpen = (sheet: Sheet, build: () => Node) => {
    let built = false;
    return (from: HTMLElement | null) => {
      if (!built) {
        sheet.body.append(build());
        built = true;
      }
      sheet.open(from);
    };
  };
  const openTable = builtOnFirstOpen(tableSheet, () => renderStandTable(standTableDisplay(p, index, legend), copy.keyLabel));
  const openMethod = builtOnFirstOpen(methodSheet, () => renderMethod(p));

  // ---- State mirrored from the app (set by update)
  let selection: Selection = new Set();
  let totals: Totals | null = null;
  let choice: VehicleChoice = 'best';
  let assessment: Assessment | null = null;
  let display: AssessmentDisplay | null = null;

  const openDebrief = (from: HTMLElement | null) => {
    if (!assessment || !totals) return;
    debrief.render(selection, totals, assessment, choice);
    debriefSheet.open(from);
    renderTrades();
  };
  /** The debrief, scrolled to "What each side needs" (the phone ledger's summary line opens it). */
  const openNeeds = (from: HTMLElement) => {
    openDebrief(from);
    debriefLedger.heading.scrollIntoView({ block: 'start' });
    debriefLedger.heading.focus({ preventScroll: true });
  };

  // ---- Scoreboard: the gate strip (with the view toggle) and the compact bar's third row
  const toggle = createViewToggle({ budget: copy.viewBudget, law: copy.viewLaw }, (view) => actions.onView(view));
  const strip = createGateStrip(
    { heading: copy.viewLaw, beta: copy.betaLabel, why: WHY },
    {
      onWhy: (b) => openDebrief(b),
      // The button goes once its options are out of the plan: focus returns to the strip's "Why" after the toast.
      ...(actions.onRemove ? { onRemove: (ids: string[], notice: string, viaKeyboard: boolean) => actions.onRemove!(ids, notice, strip.why, viaKeyboard) } : {}),
      onSwitch: (vehicle) => actions.onVehicle(vehicle as VehicleChoice),
    },
    toggle.el,
  );
  const compact = createCompactGates(copy.viewLaw, () => openDebrief(strip.why));

  // ---- Entry points in "Your budget": one quiet line under the split, the same in the completion panel
  const entry = (extraClass: string, then?: () => void) => {
    const b = h('button', { type: 'button', class: `link-btn view-link budget-only ${extraClass}` }, copy.entryLink);
    b.addEventListener('click', () => actions.onView('law', then));
    return b;
  };
  const completionCheck = linkButton(CHECK, (b) => openDebrief(b), 'view-link law-only');
  const splitLink = entry('split-link');
  const completionLink = entry('completion-link', () => openDebrief(completionCheck));

  // ---- Vehicle line, above the first section
  const vehicleLine = createVehicleLine(
    [{ key: 'best', label: p.content.bestAvailable }, ...p.vehicles.map((v) => ({ key: v.id, label: v.name }))],
    { vehicle: copy.vehicleLabel, table: copy.tableTitle, method: copy.methodTitle, check: CHECK, canCarry: copy.methodCanCarry },
    {
      onVehicle: (key) => actions.onVehicle(key as VehicleChoice),
      onTable: (b) => openTable(b),
      onMethod: (b) => openMethod(b),
      onCheck: (b) => openDebrief(b),
    },
  );
  // The glyph key ("● Wants / Open to …"), drawn last in the vehicle box (CSS order), so the row
  // glyphs are readable without opening the table.
  const legend = stanceLegend(p);
  vehicleLine.el.append(renderStanceKey(copy.tableTitle, legend));

  // ---- One stance block per option, placed by sections.ts after the option's label
  const blocks = new Map<string, { block: ReturnType<typeof createStanceBlock>; row: HTMLElement; key: string }>();
  const tagsById = new Map(index.options.map((o) => [o.id, wantedTags(p, o.id)]));
  const decorate = (option: Option, row: HTMLElement) => {
    const block = createStanceBlock(option.id, option.title, { heading: copy.tableTitle, why: WHY, method: copy.methodTitle, none: copy.stanceNoneFound }, (b) => openMethod(b));
    blocks.set(option.id, { block, row, key: '' });
    const tags = tagsById.get(option.id) ?? [];
    if (tags.length) {
      block.el.querySelector('.stance-line')!.after(
        h('p', { class: 'wanted-tags' }, h('span', { class: 'pol-label' }, copy.wantedBy), tags.map((t) => h('span', { class: 'tag' }, t.short))),
      );
    }
    return block.el;
  };

  // "Show options wanted by: [actor]", in the vehicle box.
  const filter = createWantedFilter(p, tagsById, blocks);
  vehicleLine.el.append(filter.field, filter.empty);

  // Own ratings depend only on the vehicle choice.
  const ownCache = new Map<VehicleChoice, Map<string, Assessment>>();
  const own = (id: string) => {
    let byId = ownCache.get(choice);
    if (!byId) ownCache.set(choice, (byId = new Map()));
    let a = byId.get(id);
    if (!a) byId.set(id, (a = assessOption(p, index, id, choice)));
    return a;
  };

  return {
    strip: strip.el,
    compactRow: compact.el,
    vehicleLine: vehicleLine.el,
    trades,
    splitLink,
    completionLinks: [completionLink, completionCheck],
    sheets: [debriefSheet.el, tableSheet.el, methodSheet.el],
    decorate,
    /** The verdict sentence, for announcements ("Your plan: Long shot (a bipartisan bill)"). */
    get verdict() {
      return selection.size === 0 ? emptyText : (display?.verdict ?? '');
    },
    /** Focus targets for view switches. */
    focusLaw: () => toggle.el.querySelector<HTMLButtonElement>('[data-view="law"]'),
    focusBudget: () => splitLink,
    closeAll() {
      panels.closeAll();
    },
    /** Where announcements go while a panel is open (the page behind it is inert); null otherwise. */
    liveRegion: () => panels.liveRegion(),
    /** The player changed the plan by hand: a pending "Back to my plan" no longer applies. */
    planEdited() {
      debrief.clearRestore();
    },
    update(next: Selection, nextTotals: Totals, nextChoice: VehicleChoice) {
      // The bill picker comes before "What each side needs", which depends on the bill (ux-retest P2-D),
      // whichever order the app placed them in.
      if (trades.parentNode && trades.parentNode === vehicleLine.el.parentNode && vehicleLine.el.nextElementSibling !== trades) trades.before(vehicleLine.el);
      selection = next;
      totals = nextTotals;
      choice = nextChoice;
      toggle.update('law');
      assessment = assessPlan(p, index, selection, choice);
      display = assessmentDisplay(p, index, assessment);
      if (selection.size === 0) {
        strip.empty(emptyText);
        compact.empty(emptyText);
      } else {
        strip.update(display, billActionsDisplay(p, selection, assessment));
        compact.update(display);
      }

      const vehicle = vehicleInfo(p, assessment.vehicle);
      vehicleLine.update({
        chosen: choice,
        picked: choice === 'best' && selection.size > 0 ? `(${vehicle.short})` : undefined,
        description: vehicle.description,
        canCarry: vehicle.canCarry,
        note: vehicle.note,
        ratings: Object.fromEntries(assessment.byVehicle.map((b) => [b.vehicle, ratingText(ratingDisplay(p, b.overall, b.bases))])),
      });

      // The bill in use: the one picked, or the plan's best one (none yet for an empty plan).
      const inUse = choice !== 'best' ? choice : selection.size > 0 ? assessment.vehicle : undefined;
      for (const [id, entry] of blocks) {
        const d = optionDisplay(p, index, id, selection, choice, own(id), inUse);
        const key = optionKey(d);
        entry.row.classList.toggle('is-ineligible', !!d.dimmed);
        if (key === entry.key) continue;
        entry.key = key;
        entry.block.update(d);
      }

      if (debriefSheet.isOpen) debrief.render(selection, totals, assessment, choice);
      renderTrades();
      // The app has just replaced the URL (plan or bill changed): Back from a panel must keep it.
      panels.syncUrl();
    },
  };
}

export type PoliticsLayer = ReturnType<typeof createPoliticsLayer>;
