import type { DatasetIndex } from './dataset';
import type { Group, Option } from './types';

/**
 * Runtime state is just the set of selected option ids (docs/01 §6), with the invariant "at most one
 * selected per exclusive group". Every function here is pure and returns a new set.
 */
export type Selection = ReadonlySet<string>;

export const emptySelection: Selection = new Set<string>();

function requireOption(index: DatasetIndex, id: string): Option {
  const option = index.optionsById.get(id);
  if (!option) throw new Error(`Unknown option id "${id}"`);
  return option;
}

/** Why an option was deselected as a side effect (or directly) of a click. */
export type DeselectReason =
  /** The player unchecked it. */
  | { type: 'toggled' }
  /** Another alternative in the same exclusive group was picked. */
  | { type: 'group'; by: Option; group: Group }
  /**
   * It overlaps with the option just picked (`excludes`). `relation` says which side contains the
   * other, from the listing: `included-in` = the deselected option is part of `by`; `includes` = the
   * deselected option contains `by`; `overlaps` = both list each other.
   */
  | { type: 'overlap'; by: Option; relation: 'included-in' | 'includes' | 'overlaps' };

export interface Deselection {
  option: Option;
  reason: DeselectReason;
}

/** The result of one click: the new selection plus what changed, for notices and announcements. */
export interface SelectionChange {
  selection: Selection;
  selected: Option[];
  /** In page order. */
  deselected: Deselection[];
}

function overlapRelation(index: DatasetIndex, removed: string, by: string): 'included-in' | 'includes' | 'overlaps' {
  const byListsRemoved = index.includes.get(by)?.has(removed) ?? false;
  const removedListsBy = index.includes.get(removed)?.has(by) ?? false;
  if (byListsRemoved && removedListsBy) return 'overlaps';
  return byListsRemoved ? 'included-in' : 'includes';
}

/**
 * Selects an option and reports what it displaced: the other alternatives of an exclusive group,
 * and any option it overlaps with through `excludes` (in either direction).
 */
export function selectWithChanges(index: DatasetIndex, selection: Selection, id: string): SelectionChange {
  const option = requireOption(index, id);
  if (selection.has(id)) return { selection, selected: [], deselected: [] };
  const next = new Set(selection);
  const deselected: Deselection[] = [];
  const group = index.groupOf.get(id);
  if (group?.exclusive) {
    for (const other of group.options) {
      if (other.id !== id && next.delete(other.id)) deselected.push({ option: other, reason: { type: 'group', by: option, group } });
    }
  }
  for (const otherId of index.conflicts.get(id) ?? []) {
    if (next.delete(otherId)) {
      deselected.push({
        option: requireOption(index, otherId),
        reason: { type: 'overlap', by: option, relation: overlapRelation(index, otherId, id) },
      });
    }
  }
  next.add(id);
  deselected.sort((a, b) => index.order.get(a.option.id)! - index.order.get(b.option.id)!);
  return { selection: next, selected: [option], deselected };
}

/**
 * A click on an option's checkbox. Clicking the selected alternative in an exclusive group deselects
 * it, so "none" is always reachable (docs/03, Mechanics).
 */
export function toggleWithChanges(index: DatasetIndex, selection: Selection, id: string): SelectionChange {
  const option = requireOption(index, id);
  if (!selection.has(id)) return selectWithChanges(index, selection, id);
  const next = new Set(selection);
  next.delete(id);
  return { selection: next, selected: [], deselected: [{ option, reason: { type: 'toggled' } }] };
}

/** Selects an option, deselecting its exclusive-group alternatives and anything it overlaps with. */
export function select(index: DatasetIndex, selection: Selection, id: string): Selection {
  return selectWithChanges(index, selection, id).selection;
}

export function deselect(index: DatasetIndex, selection: Selection, id: string): Selection {
  requireOption(index, id);
  if (!selection.has(id)) return selection;
  const next = new Set(selection);
  next.delete(id);
  return next;
}

export function toggle(index: DatasetIndex, selection: Selection, id: string): Selection {
  return toggleWithChanges(index, selection, id).selection;
}

const quoted = (options: Option[]) => {
  const names = options.map((o) => `“${o.title}”`);
  return names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};

/**
 * Short notices for side-effect deselections, one per cause, e.g. "Deselected “A” and “B”: already
 * included in “X”." Plain unchecks and exclusive-group swaps get none (the group layout already
 * makes those obvious).
 */
export function describeDeselections(deselected: Deselection[]): string[] {
  const byCause = new Map<string, { by: Option; relation: 'included-in' | 'includes' | 'overlaps'; options: Option[] }>();
  for (const { option, reason } of deselected) {
    if (reason.type !== 'overlap') continue;
    const key = `${reason.by.id}|${reason.relation}`;
    if (!byCause.has(key)) byCause.set(key, { by: reason.by, relation: reason.relation, options: [] });
    byCause.get(key)!.options.push(option);
  }
  return [...byCause.values()].map(({ by, relation, options }) => {
    const removed = quoted(options);
    const plural = options.length > 1;
    switch (relation) {
      case 'included-in':
        return `Deselected ${removed}: already included in “${by.title}”.`;
      case 'includes':
        return `Deselected ${removed}, which already ${plural ? 'include' : 'includes'} “${by.title}”.`;
      case 'overlaps':
        return `Deselected ${removed}: ${plural ? 'they overlap' : 'it overlaps'} with “${by.title}”.`;
    }
  });
}

/** The notice for a single deselection, or null when none is needed. */
export function describeDeselection(deselection: Deselection): string | null {
  return describeDeselections([deselection])[0] ?? null;
}

/** Selected options in page order. */
export function selectedOptions(index: DatasetIndex, selection: Selection): Option[] {
  return index.options.filter((option) => selection.has(option.id));
}

/** The selected options an option overlaps with (`excludes`), sorted by how they relate to it. */
export interface SelectedOverlaps {
  /** Selected options that already contain it (they list it, it doesn't list them). */
  includedIn: Option[];
  /** Selected options that overlap with it both ways (each lists the other). */
  overlaps: Option[];
  /** Selected options it contains (it lists them): picking it replaces them and loses nothing. */
  includes: Option[];
}

/**
 * How an option relates to the current plan through `excludes`, each list in page order. When
 * `includedIn` or `overlaps` is non-empty, the plan already covers the option: picking it would
 * deselect those options. All three are empty for a selected option.
 */
export function selectedOverlaps(index: DatasetIndex, selection: Selection, id: string): SelectedOverlaps {
  requireOption(index, id);
  const result: SelectedOverlaps = { includedIn: [], overlaps: [], includes: [] };
  if (selection.has(id)) return result;
  const conflicts = index.conflicts.get(id);
  if (!conflicts) return result;
  for (const other of selectedOptions(index, selection)) {
    if (!conflicts.has(other.id)) continue;
    const relation = overlapRelation(index, id, other.id);
    if (relation === 'included-in') result.includedIn.push(other);
    else if (relation === 'overlaps') result.overlaps.push(other);
    else result.includes.push(other);
  }
  return result;
}

/** Fraction of an option's savings that counts as a tax increase (docs/03 #2). */
export function taxFraction(option: Option): number {
  if (option.taxShare !== undefined) return option.taxShare;
  return option.kind === 'tax' ? 1 : 0;
}

/** Strips floating-point noise from sums of fractional (taxShare) amounts. */
const clean = (x: number) => Math.round(x * 1e6) / 1e6;

export interface YearTotals {
  year: string;
  /** The gap to close. */
  target: number;
  /** Net savings from the selected options: tax + spending − added. Can be negative. */
  saved: number;
  /** Savings from tax increases (options with positive savings in this year only). */
  tax: number;
  /** Savings from spending cuts (options with positive savings in this year only). */
  spending: number;
  /** What the selected cost-increasing options add to the deficit in this year (≥ 0). */
  added: number;
  /** Gap still open: max(0, target − saved). Exceeds the target when the plan adds to the deficit. */
  remaining: number;
  /** Savings beyond the gap: max(0, saved − target). */
  surplus: number;
  /** saved ≥ target. */
  closed: boolean;
  /** saved / target (can exceed 1, or be negative). */
  shareOfGap: number;
}

export interface Split {
  /** The year the split is computed from (the long-term year, docs/03 #1). */
  year: string;
  /** Tax and spending as fractions of the plan's savings in `year`. Both 0 when nothing is saved. */
  tax: number;
  spending: number;
  /** Whole percentages that always sum to 100 (or are both 0). */
  taxPercent: number;
  spendingPercent: number;
}

export interface Totals {
  /** In dataset order: [near term, long term]. */
  years: YearTotals[];
  byYear: Record<string, YearTotals>;
  /** Both gaps closed. */
  done: boolean;
  /** Share of the player's plan, from the long-term year's savings (docs/03 #1). */
  split: Split;
}

export function yearTotals(index: DatasetIndex, selection: Selection, year: string): YearTotals {
  const target = index.dataset.targets[year];
  if (target === undefined) throw new Error(`No target for year ${year}`);
  let tax = 0;
  let spending = 0;
  let added = 0;
  for (const option of selectedOptions(index, selection)) {
    const amount = option.savings[year] ?? 0;
    if (amount < 0) {
      added -= amount;
      continue;
    }
    const t = amount * taxFraction(option);
    tax += t;
    spending += amount - t;
  }
  tax = clean(tax);
  spending = clean(spending);
  added = clean(added);
  const saved = clean(tax + spending - added);
  return {
    year,
    target,
    saved,
    tax,
    spending,
    added,
    remaining: clean(Math.max(0, target - saved)),
    surplus: clean(Math.max(0, saved - target)),
    closed: saved >= target,
    shareOfGap: saved / target,
  };
}

/**
 * Tax vs. spending as shares of the plan's savings in one year. Only savings count: options that add
 * to the deficit are left out of the split (they show up in the totals and the remaining gap), so
 * the shares always stay within 0–100%.
 */
export function splitOf(totals: YearTotals): Split {
  const tax = Math.max(0, totals.tax);
  const spending = Math.max(0, totals.spending);
  const sum = tax + spending;
  if (sum <= 0) return { year: totals.year, tax: 0, spending: 0, taxPercent: 0, spendingPercent: 0 };
  const taxShare = tax / sum;
  const taxPercent = Math.round(taxShare * 100);
  return { year: totals.year, tax: taxShare, spending: 1 - taxShare, taxPercent, spendingPercent: 100 - taxPercent };
}

export function computeTotals(index: DatasetIndex, selection: Selection): Totals {
  const years = index.dataset.years.map((year) => yearTotals(index, selection, year));
  const byYear = Object.fromEntries(years.map((t) => [t.year, t]));
  const long = byYear[index.longYear]!;
  return { years, byYear, done: years.every((t) => t.closed), split: splitOf(long) };
}

export interface BoxCounts {
  /** Boxes in the grid: the target divided by the scale, rounded up. */
  total: number;
  tax: number;
  spending: number;
  empty: number;
}

/**
 * How many waffle boxes to fill, and in which color.
 *
 * - The grid has ceil(target / scale) boxes.
 * - A closed (or over-closed) year shows a full grid (docs/03 #7); an open one never does.
 * - Otherwise filled = round(net saved / scale), and at least one box once anything is saved, so
 *   every selection gives visible feedback even at a coarse scale. Costs (negative options) offset
 *   savings; a plan that is net negative fills nothing.
 * - Filled boxes are split between tax and spending in proportion to that year's savings. At $1B per
 *   box on an open year with no costs that is exact: one box per billion of each kind.
 */
/** Boxes in a grid: the target divided by the scale, rounded up. */
export function gridBoxCount(target: number, scale: number): number {
  return Math.ceil(clean(target / scale));
}

export function boxCounts(totals: YearTotals, scale: number): BoxCounts {
  const total = gridBoxCount(totals.target, scale);
  let filled: number;
  if (totals.closed) filled = total;
  else if (totals.saved <= 0) filled = 0;
  else filled = Math.min(total - 1, Math.max(1, Math.round(totals.saved / scale)));

  const t = Math.max(0, totals.tax);
  const s = Math.max(0, totals.spending);
  const tax = t + s > 0 ? Math.round((filled * t) / (t + s)) : 0;
  return { total, tax, spending: filled - tax, empty: total - filled };
}
