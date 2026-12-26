import {
  areaCell,
  areaOverrides,
  assessPlan,
  STANCES,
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
import { assessmentDisplay, cellDisplay, ledgerDisplay, optionDisplay, optionKey, ownAssessment, seatsDisplay, vehicleInfo, wantedTags } from './adapter';
import { createViewToggle, linkButton } from './controls';
import { createDebrief, type LoadKind } from './debrief';
import type { AssessmentDisplay } from './display';
import { createCompactGates, createGateStrip } from './gate-strip';
import { renderMethod } from './method';
import { createSheetGroup } from './sheet';
import { createStanceBlock } from './stance-line';
import { renderStanceKey, renderStandTable, type LegendItem, type StandTableDisplay } from './stand-table';
import { fill, formatDate } from './text';
import { createLedger, createSeatChart } from './trades';
import { createVehicleLine } from './vehicle-line';

export interface PoliticsLayerActions {
  /** Switch views. `then` runs after the switch (e.g. open the debrief). */
  onView(view: View, then?: () => void): void;
  onVehicle(choice: VehicleChoice): void;
  /** Replace the plan (Load in the debrief). */
  onLoad(ids: string[], kind: LoadKind): void;
  /** Add one option to the plan (a suggestion chip in "What each side needs"). */
  onAdd(id: string): void;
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

  // ---- Panels: drawer on desktop, bottom sheet on phones; at most one open at a time
  const panels = createSheetGroup();
  const debriefSheet = panels.create({ id: 'debrief', title: copy.debriefTitle });
  const tableSheet = panels.create({ id: 'stand-table', title: copy.tableTitle, wide: true });
  const methodSheet = panels.create({ id: 'method', title: copy.methodTitle, wide: true });
  const debrief = createDebrief(index, p, { onLoad: actions.onLoad }, emptyText);
  debriefSheet.body.append(debrief.el);

  // ---- Trades: "What each side needs" under the gate strip and in the debrief, seats in the debrief
  const ledger = createLedger((id) => actions.onAdd(id), { id: 'ledger-main', compact: true });
  const trades = h('section', { class: 'trades law-only', 'aria-label': copy.ledgerTitle }, ledger.el);
  // "Ask" is used everywhere in this view: say once, under the ledger's heading, what one is (ux P2-6).
  const asksNote = h('p', { class: 'caption asks-note' }, copy.asksExplained);
  const ledgerHeading = ledger.el.querySelector('.ledger-title');
  if (ledgerHeading) ledgerHeading.after(asksNote);
  else trades.append(asksNote);
  const debriefLedger = createLedger((id) => actions.onAdd(id), { id: 'ledger-debrief' });
  const seatChart = createSeatChart();
  // In the debrief the pictures come first (ux P2-4): the ledger's balance of asks moves up beside the
  // seat charts, and the ledger's rows follow as "What each side needs". The ledger still updates its
  // own balance element wherever it sits.
  const debriefBalance = debriefLedger.el.querySelector<HTMLElement>('.balance');
  debrief.slots.visuals.append(...(debriefBalance ? [debriefBalance] : []), seatChart.el);
  debrief.slots.needs.append(debriefLedger.el);
  const renderTrades = () => {
    if (!assessment) return;
    const empty = selection.size === 0;
    trades.hidden = empty;
    if (empty) return;
    const d = ledgerDisplay(p, index, selection, assessment.vehicle);
    ledger.update(d);
    if (debriefSheet.isOpen) {
      debriefLedger.update(d);
      seatChart.update(seatsDisplay(p, index, selection, assessment.vehicle), copy.seatCaption);
    }
  };

  let tableBuilt = false;
  let methodBuilt = false;
  const openTable = (from: HTMLElement | null) => {
    if (!tableBuilt) {
      tableSheet.body.append(renderStandTable(standTable()));
      tableBuilt = true;
    }
    tableSheet.open(from);
  };
  const openMethod = (from: HTMLElement | null) => {
    if (!methodBuilt) {
      methodSheet.body.append(renderMethod(p));
      methodBuilt = true;
    }
    methodSheet.open(from);
  };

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

  // ---- Scoreboard: the gate strip (with the view toggle) and the compact bar's third row
  const toggle = createViewToggle({ budget: copy.viewBudget, law: copy.viewLaw }, (view) => actions.onView(view));
  const strip = createGateStrip({ heading: copy.viewLaw, beta: copy.betaLabel, why: 'Why' }, (b) => openDebrief(b), toggle.el);
  const compact = createCompactGates(copy.viewLaw, () => openDebrief(strip.why));

  // ---- Entry points in "Your budget": one quiet line under the split, the same in the completion panel
  const entry = (extraClass: string, then?: () => void) => {
    const b = h('button', { type: 'button', class: `link-btn view-link budget-only ${extraClass}` }, copy.entryLink);
    b.addEventListener('click', () => actions.onView('law', then));
    return b;
  };
  const completionCheck = linkButton('Check my plan', (b) => openDebrief(b), 'view-link law-only');
  const splitLink = entry('split-link');
  const completionLink = entry('completion-link', () => openDebrief(completionCheck));

  // ---- Vehicle line, above the first section
  const vehicleLine = createVehicleLine(
    [{ key: 'best', label: p.content.bestAvailable }, ...p.vehicles.map((v) => ({ key: v.id, label: v.name }))],
    { vehicle: copy.vehicleLabel, table: copy.tableTitle, method: copy.methodTitle, check: 'Check my plan', canCarry: copy.methodCanCarry },
    {
      onVehicle: (key) => actions.onVehicle(key as VehicleChoice),
      onTable: (b) => openTable(b),
      onMethod: (b) => openMethod(b),
      onCheck: (b) => openDebrief(b),
    },
  );
  // The glyph key ("● Wants / Open to …"), drawn last in the vehicle box (CSS order), so the row
  // glyphs are readable without opening the table.
  const legend: LegendItem[] = [
    ...STANCES.filter((s) => s !== 'open').map((s) => ({ stance: s, label: s === 'wants' ? `${p.content.stances.wants.label} / ${p.content.stances.open.label}` : p.content.stances[s].label })),
    { stance: 'opposes', label: p.content.evidence.inferred, inferred: true },
  ];
  vehicleLine.el.append(renderStanceKey(copy.tableTitle, legend));

  // ---- One stance block per option, placed by sections.ts after the option's label
  const blocks = new Map<string, { block: ReturnType<typeof createStanceBlock>; row: HTMLElement; key: string }>();
  const tagsById = new Map(index.options.map((o) => [o.id, wantedTags(p, o.id)]));
  const decorate = (option: Option, row: HTMLElement) => {
    const block = createStanceBlock(option.id, option.title, { heading: copy.tableTitle, why: 'Why', method: copy.methodTitle, none: copy.stanceNoneFound }, (b) => openMethod(b));
    blocks.set(option.id, { block, row, key: '' });
    const tags = tagsById.get(option.id) ?? [];
    if (tags.length) {
      block.el.insertBefore(
        h('p', { class: 'wanted-tags' }, h('span', { class: 'pol-label' }, copy.wantedBy), tags.map((t) => h('span', { class: 'tag' }, t.short))),
        block.el.children[1] ?? null,
      );
    }
    return block.el;
  };

  // "Show options wanted by: [actor]": hides the other rows in this view only (the plan never changes).
  // Every side is listed with its count, and one empty-state template serves every side (ux P1-3).
  const wantedCount = (role: string) => [...tagsById.values()].filter((tags) => tags.some((t) => t.role === role)).length;
  const filter = h(
    'select',
    { id: 'wanted-filter', class: 'select' },
    h('option', { value: '' }, copy.filterAll),
    p.actors.map((a) => h('option', { value: a.role }, `${a.label} (${wantedCount(a.role)})`)),
  );
  const filterEmptyText = h('p', null);
  const showAll = h('button', { type: 'button', class: 'btn' }, copy.filterShowAll);
  const filterEmpty = h('div', { class: 'filter-empty', hidden: true }, filterEmptyText, showAll);
  /** Groups and sections, with their rows: hidden too once the filter leaves them empty. */
  let containers: Map<HTMLElement, HTMLElement[]> | null = null;
  const applyFilter = () => {
    const role = filter.value;
    let shown = 0;
    for (const [id, entry] of blocks) {
      const hidden = !!role && !(tagsById.get(id) ?? []).some((t) => t.role === role);
      entry.row.classList.toggle('is-filtered', hidden);
      entry.block.el.classList.toggle('is-filtered', hidden);
      if (!hidden) shown++;
    }
    if (!containers) {
      containers = new Map();
      for (const { row } of blocks.values()) {
        for (const box of [row.closest<HTMLElement>('.group'), row.closest<HTMLElement>('.category')]) {
          if (box) containers.set(box, [...(containers.get(box) ?? []), row]);
        }
      }
    }
    for (const [box, rows] of containers) box.classList.toggle('is-filtered', rows.every((r) => r.classList.contains('is-filtered')));
    const actor = p.actors.find((a) => a.role === role);
    filterEmpty.hidden = !role || shown > 0;
    filterEmptyText.textContent = actor && shown === 0 ? fill(copy.filterEmpty, { actor: actor.label }) : '';
  };
  filter.addEventListener('change', applyFilter);
  showAll.addEventListener('click', () => {
    filter.value = '';
    applyFilter();
    filter.focus();
  });
  vehicleLine.el.append(h('div', { class: 'vehicle-field wanted-field' }, h('label', { for: 'wanted-filter' }, copy.wantedFilter), filter), filterEmpty);

  // Own ratings depend only on the vehicle choice.
  const ownCache = new Map<VehicleChoice, Map<string, Assessment>>();
  const own = (id: string) => {
    let byId = ownCache.get(choice);
    if (!byId) ownCache.set(choice, (byId = new Map()));
    let a = byId.get(id);
    if (!a) byId.set(id, (a = ownAssessment(p, index, id, choice)));
    return a;
  };

  function standTable(): StandTableDisplay {
    const rows: StandTableDisplay['rows'] = [];
    for (const area of p.areas) {
      rows.push({ area: area.label, cells: p.actors.map((a) => cellDisplay(p, areaCell(p, area.id, a.role))) });
      for (const o of areaOverrides(p, area.id)) {
        const title = index.optionsById.get(o.optionId)?.title ?? o.optionId;
        rows.push({ area: fill(copy.tableOverride, { option: title }), cells: o.cells.map((c) => cellDisplay(p, c)), sub: true });
      }
    }
    return {
      intro: [p.checkedOn ? fill(copy.positionsAsOf, { date: formatDate(p.checkedOn) }) : '', copy.tableIntro].filter(Boolean),
      legend,
      areaHeading: copy.tableArea,
      actors: p.actors.map((a) => ({ role: a.role, label: a.label, group: a.group ?? a.shortLabel, short: a.shortLabel })),
      rows,
    };
  }

  return {
    toggle,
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
    openDebrief,
    update(next: Selection, nextTotals: Totals, nextChoice: VehicleChoice) {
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
        strip.update(display);
        compact.update(display);
      }

      const vehicle = vehicleInfo(p, assessment.vehicle);
      vehicleLine.update({
        chosen: choice,
        picked: choice === 'best' && selection.size > 0 ? `(${vehicle.short})` : undefined,
        description: vehicle.description,
        canCarry: vehicle.canCarry,
        note: vehicle.note,
        ratings: Object.fromEntries(assessment.byVehicle.map((b) => [b.vehicle, p.content.ratings[b.overall].label])),
      });

      // The bill in use: the one picked, or the plan's best one (none yet for an empty plan).
      const inUse = choice !== 'best' ? choice : selection.size > 0 ? assessment.vehicle : undefined;
      for (const [id, entry] of blocks) {
        const d = optionDisplay(p, index, id, selection, choice, own(id), inUse);
        const key = optionKey(d);
        entry.row.classList.toggle('is-ineligible', !!d.ineligible);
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
