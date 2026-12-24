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
import { assessmentDisplay, cellDisplay, optionDisplay, optionKey, ownAssessment, vehicleInfo } from './adapter';
import { createViewToggle, linkButton } from './controls';
import { createDebrief } from './debrief';
import type { AssessmentDisplay } from './display';
import { createCompactGates, createGateStrip } from './gate-strip';
import { renderMethod } from './method';
import { createSheet } from './sheet';
import { createStanceBlock } from './stance-line';
import { renderStandTable, type StandTableDisplay } from './stand-table';
import { fill, formatDate } from './text';
import { createVehicleLine } from './vehicle-line';

export interface PoliticsLayerActions {
  /** Switch views. `then` runs after the switch (e.g. open the debrief). */
  onView(view: View, then?: () => void): void;
  onVehicle(choice: VehicleChoice): void;
  /** Replace the plan (Load in the debrief). */
  onLoad(ids: string[], kind: 'overlap' | 'restore'): void;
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

  // ---- Panels: drawer on desktop, bottom sheet on phones
  const debriefSheet = createSheet({ id: 'debrief', title: copy.debriefTitle });
  const tableSheet = createSheet({ id: 'stand-table', title: copy.tableTitle, wide: true });
  const methodSheet = createSheet({ id: 'method', title: copy.methodTitle, wide: true });
  const debrief = createDebrief(index, p, { onLoad: actions.onLoad }, emptyText);
  debriefSheet.body.append(debrief.el);

  let tableBuilt = false;
  let methodBuilt = false;
  const openTable = (from: HTMLElement | null) => {
    if (!tableBuilt) {
      tableSheet.body.append(renderStandTable(standTable()));
      tableBuilt = true;
    }
    methodSheet.close();
    debriefSheet.close();
    tableSheet.open(from);
  };
  const openMethod = (from: HTMLElement | null) => {
    if (!methodBuilt) {
      methodSheet.body.append(renderMethod(p));
      methodBuilt = true;
    }
    tableSheet.close();
    debriefSheet.close();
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
    tableSheet.close();
    methodSheet.close();
    debrief.render(selection, totals, assessment, choice);
    debriefSheet.open(from);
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
    { vehicle: 'Vehicle', table: copy.tableTitle, method: copy.methodTitle, check: 'Check my plan' },
    {
      onVehicle: (key) => actions.onVehicle(key as VehicleChoice),
      onTable: (b) => openTable(b),
      onMethod: (b) => openMethod(b),
      onCheck: (b) => openDebrief(b),
    },
  );

  // ---- One stance block per option, placed by sections.ts after the option's label
  const blocks = new Map<string, { block: ReturnType<typeof createStanceBlock>; row: HTMLElement; key: string }>();
  const decorate = (option: Option, row: HTMLElement) => {
    const block = createStanceBlock(option.id, option.title, { heading: copy.tableTitle, why: 'Why', method: copy.methodTitle }, (b) => openMethod(b));
    blocks.set(option.id, { block, row, key: '' });
    return block.el;
  };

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
      intro: [p.checkedOn ? fill(copy.positionsAsOf, { date: formatDate(p.checkedOn) }) : '', copy.optionAloneFooter].filter(Boolean),
      legend: [
        ...STANCES.filter((s) => s !== 'open').map((s) => ({ stance: s, label: s === 'wants' ? `${p.content.stances.wants.label} / ${p.content.stances.open.label}` : p.content.stances[s].label })),
        { stance: 'opposes', label: p.content.evidence.inferred, inferred: true },
      ],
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
      for (const s of [debriefSheet, tableSheet, methodSheet]) s.close();
    },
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
        description: [vehicle.description, vehicle.canCarry].filter(Boolean).join(' '),
        note: vehicle.note,
        ratings: Object.fromEntries(assessment.byVehicle.map((b) => [b.vehicle, p.content.ratings[b.overall].label])),
      });

      for (const [id, entry] of blocks) {
        const d = optionDisplay(p, index, id, selection, choice, own(id));
        const key = optionKey(d);
        entry.row.classList.toggle('is-ineligible', !!d.ineligible);
        if (key === entry.key) continue;
        entry.key = key;
        entry.block.update(d);
      }

      if (debriefSheet.isOpen) debrief.render(selection, totals, assessment, choice);
    },
  };
}

export type PoliticsLayer = ReturnType<typeof createPoliticsLayer>;
