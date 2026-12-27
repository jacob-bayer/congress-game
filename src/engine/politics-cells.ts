/**
 * The political layer's building blocks (docs/politics/00-synthesis.md §4.1–4.2): rating order, the
 * record that decides each actor's cell, eligibility, each role's standing on a plan, and party order.
 * Pure. The other politics-* modules build on these; only politics.ts decides what is public.
 */
import type { DatasetIndex } from './dataset';
import { select, selectedOptions, taxFraction, type Selection } from './engine';
import type { FactSource } from './facts';
import {
  RATINGS,
  ROLES,
  type Cell,
  type CompiledPosition,
  type EligibilityCell,
  type Politics,
  type Rating,
  type ResolvedSource,
  type Role,
  type RoleStanding,
  type StaleCell,
  type Stance,
  type Vehicle,
} from './politics-types';
import type { Option } from './types';
import { FULL_DATE_PATTERN } from './validation';

// ---- Ratings ----------------------------------------------------------------------------------------

/** A rating's place in RATINGS order: lower is better. */
export const ratingRank = (r: Rating) => RATINGS.indexOf(r);
/** The worse of two ratings. */
export const worseRating = (a: Rating, b: Rating): Rating => (ratingRank(a) >= ratingRank(b) ? a : b);
/** The better of two ratings. */
export const betterRating = (a: Rating, b: Rating): Rating => (ratingRank(a) <= ratingRank(b) ? a : b);
/** true when `a` is at least as good as `b`. */
export const atLeast = (a: Rating, b: Rating): boolean => ratingRank(a) <= ratingRank(b);
export const worstOf = (list: Rating[]): Rating => list.reduce(worseRating, 'path');

export const EPS = 1e-9;

// ---- Cells --------------------------------------------------------------------------------------------

/** The `net-tax-increase` scope: the plan's tax-kind savings (costs included) sum above zero in either target year. */
export function netTaxIncrease(index: DatasetIndex, options: readonly Option[]): boolean {
  return [index.nearYear, index.longYear].some((y) => options.reduce((sum, o) => sum + (o.savings[y] ?? 0) * taxFraction(o), 0) > EPS);
}

/** The record that decides one actor's cell for one option, or null (no public position). */
export function resolve(p: Politics, role: Role, optionId: string, scopeFires: boolean): CompiledPosition | null {
  for (const c of p.cellIndex.get(role)?.get(optionId) ?? []) if (!c.scope || scopeFires) return c;
  return null;
}

/** The record shown when no plan is in view (scoped records count as coded). */
export const shown = (p: Politics, role: Role, optionId: string): CompiledPosition | null => p.cellIndex.get(role)?.get(optionId)?.[0] ?? null;

export function resolveSource(p: Politics, s: FactSource): ResolvedSource {
  const entry = p.sources.get(s.sourceId);
  const r: ResolvedSource = {
    sourceId: s.sourceId,
    url: s.url ?? entry?.url ?? null,
    archiveUrl: entry?.archiveUrl ?? null,
    title: entry?.title ?? s.sourceId,
    publisher: entry?.publisher ?? '',
    date: entry?.date ?? '',
  };
  if (s.locator !== undefined) r.locator = s.locator;
  return r;
}

/** Days since 1970 for "2026", "2026-12" or "2026-12-10" (partial dates count from their start). */
function dayNumber(date: string): number {
  const [y, m = '01', d = '01'] = date.split('-');
  return Date.UTC(Number(y), Number(m) - 1, Number(d)) / 86_400_000;
}

export function staleInfo(p: Politics, pos: CompiledPosition, today: string): StaleCell | null {
  const { staleness, windows } = p.content;
  const t = dayNumber(today);
  const areaIds = new Set(pos.optionIds.map((o) => p.areaOf.get(o)).filter((a): a is string => a !== undefined));
  const deadlines = [...staleness.deadlines, ...windows.filter((w) => w.areas.some((a) => areaIds.has(a))).map((w) => w.claim)];
  let limitDays = staleness.days;
  let deadline: string | undefined;
  for (const id of deadlines) {
    const value = p.claims.get(id)?.value;
    if (typeof value !== 'string' || !FULL_DATE_PATTERN.test(value)) continue; // e.g. "FY2028": no exact date to count down to
    const until = dayNumber(value) - t;
    if (until >= 0 && until <= staleness.deadlineWithinDays) {
      limitDays = staleness.nearDeadlineDays;
      deadline = id;
      break;
    }
  }
  const ageDays = Math.round(t - dayNumber(pos.asOf));
  if (ageDays <= limitDays) return null;
  const cell: StaleCell = { position: pos.id, role: pos.actor, asOf: pos.asOf, ageDays, limitDays };
  if (deadline) cell.deadline = deadline;
  return cell;
}

export const isStale = (p: Politics, pos: CompiledPosition | null) => !!(pos && p.today && staleInfo(p, pos, p.today));

function cellFrom(p: Politics, role: Role, pos: CompiledPosition | null): Cell {
  return {
    role,
    stance: pos?.stance ?? 'none',
    position: pos,
    via: !pos ? 'none' : 'factIds' in pos.appliesTo ? 'option' : 'area',
    sources: pos ? [pos.source, ...(pos.additionalSources ?? [])].map((s) => resolveSource(p, s)) : [],
    stale: isStale(p, pos),
  };
}

/**
 * Each actor's cell for one option, in actor order. Scoped cells are evaluated on `selection` plus the
 * option; with `vehicle` (the bill in use), only over the options that can go on it, as assessPlan counts them.
 */
export function cellsFor(p: Politics, index: DatasetIndex, optionId: string, selection: Selection = new Set(), vehicle?: Vehicle): Cell[] {
  const plan = selectedOptions(index, select(index, selection, optionId));
  const riding = vehicle ? ridingOptions(p, plan, vehicle) : plan;
  const fires = netTaxIncrease(index, riding);
  return ROLES.map((role) => cellFrom(p, role, resolve(p, role, optionId, fires)));
}

export function areaRecord(p: Politics, areaId: string, role: Role): CompiledPosition | null {
  let found: CompiledPosition | null = null;
  for (const pos of p.positions.values()) {
    if (pos.actor !== role || !('area' in pos.appliesTo) || pos.appliesTo.area !== areaId) continue;
    if (pos.scope) return pos; // scoped first: the commitment that applies whenever it fires
    found = pos;
  }
  return found;
}

/** The "Where they stand" table: one actor's area-level cell (a scoped record is shown as coded). */
export function areaCell(p: Politics, areaId: string, role: Role): Cell {
  return cellFrom(p, role, areaRecord(p, areaId, role));
}

/** Option-level overrides within an area, for the table's sub-rows: each option's cells, overrides applied. */
export function areaOverrides(p: Politics, areaId: string): Array<{ optionId: string; cells: Cell[] }> {
  const area = p.areasById.get(areaId);
  if (!area) return [];
  return area.optionIds
    .filter((id) => ROLES.some((role) => p.cellIndex.get(role)?.get(id)?.some((c) => 'factIds' in c.appliesTo)))
    .map((optionId) => ({ optionId, cells: ROLES.map((role) => cellFrom(p, role, shown(p, role, optionId))) }));
}

export function eligibilityFor(p: Politics, optionId: string, vehicle: Vehicle): EligibilityCell {
  const cell = p.eligibility.get(optionId)?.[vehicle];
  if (!cell) throw new Error(`No eligibility for option "${optionId}" on ${vehicle}`);
  return cell;
}

/** Whether an option can go on the vehicle (eligible or contested). */
export const canRide = (p: Politics, optionId: string, vehicle: Vehicle): boolean => eligibilityFor(p, optionId, vehicle).status !== 'ineligible';

/** The options that can go on the vehicle, in the order given. */
export const ridingOptions = (p: Politics, options: readonly Option[], vehicle: Vehicle): Option[] => options.filter((o) => canRide(p, o.id, vehicle));

// ---- Standing (§4.2) --------------------------------------------------------------------------------

export interface StandingCalc {
  standing: RoleStanding;
  /** Option id → the record that decided it. */
  cells: Map<string, CompiledPosition | null>;
}

export function standingOf(p: Politics, role: Role, options: readonly Option[], fires: boolean): StandingCalc {
  const s: RoleStanding = { role, standing: 'supports', ruledOut: [], opposed: [], opposedAreas: [], wanted: [], divided: [], unknown: [], positions: [] };
  const cells = new Map<string, CompiledPosition | null>();
  const areas = new Set<string>();
  const positions = new Set<string>();
  for (const o of options) {
    const pos = resolve(p, role, o.id, fires);
    cells.set(o.id, pos);
    if (pos) positions.add(pos.id);
    const stance: Stance = pos?.stance ?? 'none';
    if (stance === 'rules-out') s.ruledOut.push(o.id);
    else if (stance === 'opposes') {
      s.opposed.push(o.id);
      areas.add(p.areaOf.get(o.id) ?? o.id);
    } else if (stance === 'wants') s.wanted.push(o.id);
    else if (stance === 'divided') s.divided.push(o.id);
    else if (stance === 'none') s.unknown.push(o.id);
  }
  s.opposedAreas = [...areas];
  s.positions = [...positions];
  // 1. a fired rules-out; 2. the trade rule (each wanted item offsets one opposed area): more opposed areas than
  // wanted items; 3. divided or no position on any item, even with every opposed area offset; 4. a trade in place
  // (every opposed area offset and a known position on every item); 5. supports. rating-options B: a trade in
  // place counts only once every item has a known position, so a missing position never helps a plan and adding
  // an item a side opposes never improves that side's standing.
  if (s.ruledOut.length) s.standing = 'ruled-out';
  else if (s.opposedAreas.length > s.wanted.length) s.standing = 'opposed';
  else if (s.divided.length || s.unknown.length) s.standing = 'divided';
  else if (s.opposedAreas.length) s.standing = 'offset';
  return { standing: s, cells };
}

/** The two parties in fixed order: the House majority's caucus first (a fact, not a preference). */
export function partyOrder(p: Politics): [string, string] {
  const { house } = p.vehicles[0]!;
  return [house.majorityParty, house.minorityParty];
}

export const partyOfRole = (p: Politics, role: Role) => p.actorsByRole.get(role)!.party;

/** Roles that want or are open to an option (its shown cell, no plan), actor order: for tags and filters. */
export function wantedBy(p: Politics, optionId: string): Array<{ role: Role; stance: 'wants' | 'open' }> {
  return ROLES.flatMap((role) => {
    const stance = shown(p, role, optionId)?.stance;
    return stance === 'wants' || stance === 'open' ? [{ role, stance }] : [];
  });
}
