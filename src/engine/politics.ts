/**
 * The political layer's rules (docs/politics/00-synthesis.md §4). Pure: no DOM, no JSON imports.
 * Rules name roles, never parties; party codes only flow through to labels. The engine writes no
 * copy: reasons are structured, and the describe* helpers fill content templates.
 */
import type { DatasetIndex } from './dataset';
import { computeTotals, select, selectedOptions, selectWithChanges, taxFraction, type Selection } from './engine';
import type { FactSource } from './facts';
import { paretoPlans } from './feasibility';
import { buildCellIndex } from './politics-compile';
import {
  RATINGS,
  ROLES,
  type ChamberSeats,
  type LedgerEffect,
  type LedgerRow,
  type LedgerSuggestion,
  type PartyBalance,
  type Assessment,
  type Cell,
  type ChamberNeed,
  type CompiledPosition,
  type Concession,
  type CoverageAudit,
  type CoverageRow,
  type Described,
  type EligibilityCell,
  type Evidence,
  type Gate,
  type GateResult,
  type HeldAsks,
  type OverlapPlan,
  type OverrideResult,
  type Politics,
  type Rating,
  type Reason,
  type ReasonParam,
  type ReasonSource,
  type ResolvedSource,
  type Role,
  type RoleStanding,
  type RoleStep,
  type Share,
  type StaleCell,
  type Stance,
  type Vehicle,
  type Window,
} from './politics-types';
import { PARAM_FORMS, TEMPLATE_PARAMS } from './politics-validate';
import type { Option } from './types';

// ---- Ratings ----------------------------------------------------------------------------------------

const rank = (r: Rating) => RATINGS.indexOf(r);
/** The worse of two ratings. */
export const worseRating = (a: Rating, b: Rating): Rating => (rank(a) >= rank(b) ? a : b);
/** The better of two ratings. */
export const betterRating = (a: Rating, b: Rating): Rating => (rank(a) <= rank(b) ? a : b);
/** true when `a` is at least as good as `b`. */
export const atLeast = (a: Rating, b: Rating): boolean => rank(a) <= rank(b);
const worstOf = (list: Rating[]): Rating => list.reduce(worseRating, 'path');

const EPS = 1e-9;

// ---- Cells --------------------------------------------------------------------------------------------

/** The `net-tax-increase` scope: the plan's tax-kind savings (costs included) sum above zero in either target year. */
export function netTaxIncrease(index: DatasetIndex, options: readonly Option[]): boolean {
  return [index.nearYear, index.longYear].some((y) => options.reduce((sum, o) => sum + (o.savings[y] ?? 0) * taxFraction(o), 0) > EPS);
}

/** The record that decides one actor's cell for one option, or null (no public position). */
function resolve(p: Politics, role: Role, optionId: string, scopeFires: boolean): CompiledPosition | null {
  for (const c of p.cellIndex.get(role)?.get(optionId) ?? []) if (!c.scope || scopeFires) return c;
  return null;
}

/** The record shown when no plan is in view (scoped records count as coded). */
const shown = (p: Politics, role: Role, optionId: string): CompiledPosition | null => p.cellIndex.get(role)?.get(optionId)?.[0] ?? null;

function resolveSource(p: Politics, s: FactSource): ResolvedSource {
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

const FULL_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Days since 1970 for "2026", "2026-12" or "2026-12-10" (partial dates count from their start). */
function dayNumber(date: string): number {
  const [y, m = '01', d = '01'] = date.split('-');
  return Date.UTC(Number(y), Number(m) - 1, Number(d)) / 86_400_000;
}

function staleInfo(p: Politics, pos: CompiledPosition, today: string): StaleCell | null {
  const { staleness, windows } = p.content;
  const t = dayNumber(today);
  const areaIds = new Set(pos.optionIds.map((o) => p.areaOf.get(o)).filter((a): a is string => a !== undefined));
  const deadlines = [...staleness.deadlines, ...windows.filter((w) => w.areas.some((a) => areaIds.has(a))).map((w) => w.claim)];
  let limitDays = staleness.days;
  let deadline: string | undefined;
  for (const id of deadlines) {
    const value = p.claims.get(id)?.value;
    if (typeof value !== 'string' || !FULL_DATE.test(value)) continue; // e.g. "FY2028": no exact date to count down to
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

const isStale = (p: Politics, pos: CompiledPosition | null) => !!(pos && p.today && staleInfo(p, pos, p.today));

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
  const riding = vehicle ? plan.filter((o) => eligibilityFor(p, o.id, vehicle).status !== 'ineligible') : plan;
  const fires = netTaxIncrease(index, riding);
  return ROLES.map((role) => cellFrom(p, role, resolve(p, role, optionId, fires)));
}

function areaRecord(p: Politics, areaId: string, role: Role): CompiledPosition | null {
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

// ---- Standing (§4.2) --------------------------------------------------------------------------------

interface StandingCalc {
  standing: RoleStanding;
  /** Option id → the record that decided it. */
  cells: Map<string, CompiledPosition | null>;
}

function standingOf(p: Politics, role: Role, options: readonly Option[], fires: boolean): StandingCalc {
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
  // 1. a fired rules-out; 2. the trade rule (each wanted item offsets one opposed area); 3. divided or no position; 4. supports.
  if (s.ruledOut.length) s.standing = 'ruled-out';
  else if (s.opposedAreas.length) s.standing = s.wanted.length >= s.opposedAreas.length ? 'offset' : 'opposed';
  else if (s.divided.length || s.unknown.length) s.standing = 'divided';
  return { standing: s, cells };
}

// ---- Gates (§4.3–4.4) -------------------------------------------------------------------------------

const num = (value: number): ReasonParam => ({ type: 'number', value });
const opts = (ids: string[]): ReasonParam => ({ type: 'options', ids });
const party = (code: string): ReasonParam => ({ type: 'party', party: code });

interface Ctx {
  p: Politics;
  index: DatasetIndex;
  vehicle: Vehicle;
  standings: Map<Role, StandingCalc>;
  selected: Set<string>;
  fires: boolean;
  /** Each role's standing is explained once, at its first step below Has a path. */
  explained: Set<Role>;
}

function step(ctx: Ctx, role: Role, share: Share): RoleStep {
  const standing = ctx.standings.get(role)!.standing;
  return { role, share, standing, rating: ctx.p.content.rules.gate[share][standing.standing] };
}

/** A chamber vote needs the majority whole, plus the minority in part when the majority alone is short. */
function chamberSteps(ctx: Ctx, need: ChamberNeed): RoleStep[] {
  const steps = [step(ctx, `${need.chamber}-majority`, 'whole')];
  if (need.need > 0) steps.push(step(ctx, `${need.chamber}-minority`, 'part'));
  return steps;
}

function procedureSources(p: Politics, need: ChamberNeed): ReasonSource[] {
  const rec = p.procedure[need.chamber];
  const out: ReasonSource[] = [{ kind: 'procedure', id: need.chamber, source: rec.source, asOf: rec.asOf }];
  if (need.rule === 'cloture') out.push({ kind: 'procedure', id: 'rules.cloture', source: p.procedure.rules.cloture });
  if (need.rule === 'two-thirds') out.push({ kind: 'procedure', id: 'rules.override', source: p.procedure.rules.override });
  return out;
}

function thresholdReason(p: Politics, need: ChamberNeed): Reason {
  const base: Record<string, ReasonParam> = {
    chamber: { type: 'chamber', chamber: need.chamber },
    threshold: num(need.threshold),
    majorityParty: party(need.majorityParty),
    majoritySeats: num(need.majoritySeats),
  };
  const sources = procedureSources(p, need);
  if (!need.reachable) return { template: 'threshold-unreachable', params: { ...base, minorityParty: party(need.minorityParty), minoritySeats: num(need.minoritySeats) }, sources };
  if (need.need > 0) return { template: 'threshold-minority', params: { ...base, need: num(need.need), minorityParty: party(need.minorityParty) }, sources };
  return { template: 'threshold-majority', params: base, sources };
}

function positionSources(calc: StandingCalc, ids: string[]): ReasonSource[] {
  const seen = new Map<string, ReasonSource>();
  for (const id of ids) {
    const pos = calc.cells.get(id);
    if (pos && !seen.has(pos.id)) seen.set(pos.id, { kind: 'position', id: pos.id, source: pos.source, asOf: pos.asOf });
  }
  return [...seen.values()];
}

/**
 * Options a role wants that the plan doesn't include and the vehicle can carry, marking those a selected
 * option already includes (ux P3 #15: "Cut foreign aid" while "Adopt the president's cuts" is in the plan).
 */
function asksOf(ctx: Ctx, role: Role): ReasonParam {
  const { index } = ctx;
  const ids = index.options
    .filter((o) => !ctx.selected.has(o.id) && eligibilityFor(ctx.p, o.id, ctx.vehicle).status !== 'ineligible')
    .filter((o) => resolve(ctx.p, role, o.id, ctx.fires)?.stance === 'wants')
    .map((o) => o.id);
  const covered = ids.filter((id) => [...ctx.selected].some((sel) => index.includes.get(sel)?.has(id) && !index.includes.get(id)?.has(sel)));
  return covered.length ? { type: 'options', ids, covered } : opts(ids);
}

function standingReasons(ctx: Ctx, role: Role): Reason[] {
  if (ctx.explained.has(role)) return [];
  ctx.explained.add(role);
  const calc = ctx.standings.get(role)!;
  const s = calc.standing;
  const actor: ReasonParam = { type: 'actor', role };
  const reason = (template: Reason['template'], ids: string[], extra: Record<string, ReasonParam> = {}): Reason => ({
    template,
    params: { actor, options: opts(ids), ...extra },
    sources: positionSources(calc, ids),
  });
  switch (s.standing) {
    case 'ruled-out':
      return [reason('standing-ruled-out', s.ruledOut)];
    case 'opposed': {
      const out = [reason('standing-opposed', s.opposed, { areas: { type: 'areas', ids: s.opposedAreas } })];
      const asks = asksOf(ctx, role);
      if (asks.type === 'options' && asks.ids.length) out.push({ template: 'asks', params: { actor, options: asks }, sources: [] });
      return out;
    }
    case 'offset': {
      const r = reason('standing-offset', s.wanted, { areas: { type: 'areas', ids: s.opposedAreas } });
      r.sources = positionSources(calc, [...s.opposed, ...s.wanted]);
      return [r];
    }
    case 'divided':
      return [...(s.divided.length ? [reason('standing-divided', s.divided)] : []), ...(s.unknown.length ? [reason('standing-no-position', s.unknown)] : [])];
    case 'supports':
      return [];
  }
}

const gateLabel = (p: Politics, gate: Gate, threshold?: number) => p.content.gateLabels[gate].replace(/\{threshold\}/g, threshold === undefined ? '' : String(threshold));

function chamberGate(ctx: Ctx, need: ChamberNeed): GateResult {
  const steps = chamberSteps(ctx, need);
  const rating = need.reachable ? worstOf(steps.map((s) => s.rating)) : 'no-path';
  const reasons: Reason[] = [];
  if (rating !== 'path') {
    reasons.push(thresholdReason(ctx.p, need));
    for (const s of steps) if (s.rating !== 'path') reasons.push(...standingReasons(ctx, s.role));
  }
  return { gate: need.chamber, label: gateLabel(ctx.p, need.chamber, need.threshold), rating, need, steps, reasons };
}

function presidentGate(ctx: Ctx): GateResult {
  const { p } = ctx;
  const president = step(ctx, 'president', 'whole');
  const { house, senate } = p.override;
  const overrideSteps = [...chamberSteps(ctx, house), ...chamberSteps(ctx, senate)];
  const uncapped = house.reachable && senate.reachable ? worstOf(overrideSteps.map((s) => s.rating)) : 'no-path';
  const override: OverrideResult = { rating: worseRating(uncapped, p.content.rules.overrideCap), uncapped, house, senate, steps: overrideSteps };
  const rating = betterRating(president.rating, override.rating);
  const reasons: Reason[] = [];
  if (rating !== 'path') {
    reasons.push({ template: 'president-signs', params: {}, sources: [{ kind: 'procedure', id: 'president', source: p.procedure.president.source, asOf: p.procedure.president.asOf }] });
    reasons.push(...standingReasons(ctx, 'president'));
    reasons.push({
      template: 'override',
      params: {
        houseThreshold: num(house.threshold),
        houseNeed: num(house.need),
        houseMinority: party(house.minorityParty),
        senateThreshold: num(senate.threshold),
        senateNeed: num(senate.need),
        senateMinority: party(senate.minorityParty),
        cap: { type: 'rating', rating: p.content.rules.overrideCap },
      },
      sources: [...procedureSources(p, house), ...procedureSources(p, senate).filter((s) => s.id !== 'rules.override')],
    });
    for (const s of overrideSteps) if (s.rating !== 'path') reasons.push(...standingReasons(ctx, s.role));
  }
  return { gate: 'president', label: gateLabel(p, 'president'), rating, steps: [president], override, reasons };
}

type VehicleAssessment = Omit<Assessment, 'chosen' | 'byVehicle'>;

function assessOn(p: Politics, index: DatasetIndex, plan: readonly Option[], vehicle: Vehicle): VehicleAssessment {
  const { rules } = p.content;
  const status = (o: Option) => eligibilityFor(p, o.id, vehicle);
  const ineligible = plan.filter((o) => status(o).status === 'ineligible');
  const contested = plan.filter((o) => status(o).status === 'contested');
  const riding = plan.filter((o) => status(o).status !== 'ineligible');
  const fires = netTaxIncrease(index, riding);
  const standings = new Map(ROLES.map((role) => [role, standingOf(p, role, riding, fires)]));
  const ctx: Ctx = { p, index, vehicle, standings, selected: new Set(plan.map((o) => o.id)), fires, explained: new Set() };

  const info = p.vehiclesById.get(vehicle)!;
  const gates = [chamberGate(ctx, info.house), chamberGate(ctx, info.senate), presidentGate(ctx)];
  let overall = worstOf(gates.map((g) => g.rating));
  const reasons: Reason[] = [];
  const eligibilitySources = (list: Option[]): ReasonSource[] => {
    const seen = new Map<string, ReasonSource>();
    for (const o of list) {
      const cell = status(o);
      if (cell.source && !seen.has(cell.rule)) seen.set(cell.rule, { kind: 'eligibility', id: cell.rule, source: cell.source });
    }
    return [...seen.values()];
  };
  const vehicleParam: ReasonParam = { type: 'vehicle', vehicle };
  if (ineligible.length) {
    overall = worseRating(overall, rules.ineligible);
    reasons.push({ template: 'ineligible', params: { vehicle: vehicleParam, options: opts(ineligible.map((o) => o.id)) }, sources: eligibilitySources(ineligible) });
  }
  if (contested.length) {
    overall = worseRating(overall, rules.contestedCap);
    reasons.push({ template: 'contested', params: { vehicle: vehicleParam, options: opts(contested.map((o) => o.id)) }, sources: eligibilitySources(contested) });
  }
  for (const g of gates) reasons.push(...g.reasons);

  const ruledOut = new Set<string>();
  const bearing = new Set<string>();
  for (const { standing } of standings.values()) {
    for (const id of standing.ruledOut) ruledOut.add(p.areaOf.get(id) ?? id);
    for (const id of standing.positions) bearing.add(id);
  }
  const bearingPositions = [...bearing].map((id) => p.positions.get(id)!);
  const dates = bearingPositions.map((pos) => pos.asOf).sort();
  return {
    vehicle,
    overall,
    gates,
    ineligible: ineligible.map((o) => o.id),
    contested: contested.map((o) => o.id),
    reasons,
    ruledOutAreas: p.areas.map((a) => a.id).filter((a) => ruledOut.has(a)),
    asOf: dates[0] ?? null,
    asOfNewest: dates[dates.length - 1] ?? null,
    stale: bearingPositions.some((pos) => isStale(p, pos)),
  };
}

/** Rates a plan on one vehicle, or on the best available one (ties go to table order) when `vehicle` is omitted or 'best'. */
export function assessPlan(p: Politics, index: DatasetIndex, selection: Selection, vehicle?: Vehicle | 'best'): Assessment {
  const plan = selectedOptions(index, selection);
  const all = p.vehicles.map((v) => assessOn(p, index, plan, v.id));
  const byVehicle = all.map((a) => ({ vehicle: a.vehicle, overall: a.overall }));
  if (vehicle && vehicle !== 'best') return { ...all.find((a) => a.vehicle === vehicle)!, chosen: 'player', byVehicle };
  const best = all.reduce((b, a) => (rank(a.overall) < rank(b.overall) ? a : b));
  return { ...best, chosen: 'best-available', byVehicle };
}

/** An option's rating on its own ("On its own: Needs a trade"). */
export function assessOption(p: Politics, index: DatasetIndex, optionId: string, vehicle?: Vehicle | 'best'): Assessment {
  return assessPlan(p, index, new Set([optionId]), vehicle);
}

// ---- Debrief (§4.5) ---------------------------------------------------------------------------------

const vehiclesFor = (p: Politics, vehicle?: Vehicle | 'best'): Vehicle[] => (vehicle && vehicle !== 'best' ? [vehicle] : p.vehicles.map((v) => v.id));
const beats = (a: { near: number; long: number }, b: { near: number; long: number }) => a.long > b.long + EPS || (Math.abs(a.long - b.long) <= EPS && a.near > b.near + EPS);

/** §4.5: the most ambitious plan every needed signer is at least open to, via paretoPlans(). Ties: more near-term savings, then table order. */
export function overlapPlan(p: Politics, index: DatasetIndex, vehicle?: Vehicle | 'best'): OverlapPlan {
  const floor = p.content.rules.overlapFloor;
  const leftOut = uncodedOptions(p, index);
  const skip = new Set(leftOut);
  let best: OverlapPlan | null = null;
  for (const v of vehiclesFor(p, vehicle)) {
    const frontier = paretoPlans(index, (o) => !skip.has(o.id) && atLeast(assessOn(p, index, [o], v).overall, floor));
    const top = frontier.reduce((b, f) => (beats(f, b) ? f : b));
    if (best && !beats(top, best)) continue;
    const ids = [...top.ids].sort((a, b) => index.order.get(a)! - index.order.get(b)!);
    best = { vehicle: v, leftOut, ids, near: top.near, long: top.long, assessment: assessPlan(p, index, new Set(ids), v) };
  }
  return best!;
}

/** Shipped options with no coded stance (area record or option override) from any role, page order. */
export function uncodedOptions(p: Politics, index: DatasetIndex): string[] {
  return index.options.map((o) => o.id).filter((id) => !ROLES.some((role) => (p.cellIndex.get(role)?.get(id)?.length ?? 0) > 0));
}

/** The line under the overlap plan naming how many options were left out, or null when none were. */
export function describeLeftOut(p: Politics, plan: OverlapPlan): string | null {
  const n = plan.leftOut.length;
  if (n === 0) return null;
  const { copy } = p.content;
  return n === 1 ? copy.overlapLeftOutOne : fill(copy.overlapLeftOut, (name) => (name === 'count' ? n.toLocaleString('en-US') : undefined));
}

/** Notes content attaches to an option for the politics view (e.g. executive action), each with the sources of the claims behind it. Empty when it has none. */
export function optionNotes(p: Politics, optionId: string): Array<{ id: string; text: string } & Pick<Described, 'sources'>> {
  return (p.optionNotes.get(optionId) ?? []).map((n) => ({
    id: n.id,
    text: n.text,
    sources: n.claims.map((c) => p.claims.get(c)!.source).filter((s): s is FactSource => s !== undefined).map((s) => resolveSource(p, s)),
  }));
}

/** The two parties in fixed order: the House majority's caucus first (a fact, not a preference). */
export function partyOrder(p: Politics): [string, string] {
  const { house } = p.vehicles[0]!;
  return [house.majorityParty, house.minorityParty];
}

const partyOfRole = (p: Politics, role: Role) => p.actorsByRole.get(role)!.party;

/** A copy of the layer with these parties' `opposes` cells relaxed to `open` (`rules-out` stays). */
function relaxed(p: Politics, parties: ReadonlySet<string>): Politics {
  const positions = new Map(
    [...p.positions].map(([id, pos]) => [id, pos.stance === 'opposes' && parties.has(partyOfRole(p, pos.actor)) ? { ...pos, stance: 'open' as Stance } : pos]),
  );
  return { ...p, positions, cellIndex: buildCellIndex(positions.values()) };
}

/** §4.5: per party (fixed order), then both: relax that party's `opposes` cells (the President's too, for his party) to `open` and rerun the overlap plan. */
export function whatItWouldTake(p: Politics, index: DatasetIndex, vehicle?: Vehicle | 'best'): Concession[] {
  const base = overlapPlan(p, index, vehicle);
  const [a, b] = partyOrder(p);
  return [[a], [b], [a, b]].map((parties) => {
    const set = new Set(parties);
    const plan = overlapPlan(relaxed(p, set), index, vehicle);
    const roles = ROLES.filter((r) => set.has(partyOfRole(p, r)));
    const fires = netTaxIncrease(index, plan.ids.map((id) => index.optionsById.get(id)!));
    const conceded = new Set<string>();
    for (const id of plan.ids) if (roles.some((r) => resolve(p, r, id, fires)?.stance === 'opposes')) conceded.add(p.areaOf.get(id) ?? id);
    const asks = index.options
      .filter((o) => eligibilityFor(p, o.id, plan.vehicle).status !== 'ineligible')
      .filter((o) => roles.some((r) => resolve(p, r, o.id, false)?.stance === 'wants'))
      .map((o) => o.id);
    return {
      parties,
      plan,
      added: { near: plan.near - base.near, long: plan.long - base.long },
      conceded: p.areas.map((ar) => ar.id).filter((id) => conceded.has(id)),
      asks,
    };
  });
}

/** The first forcing-event window content maps to each area (windows are listed in date order). */
export function windowsFor(p: Politics, areaIds: readonly string[]): Window[] {
  return areaIds.map((area) => {
    const w = p.content.windows.find((x) => x.areas.includes(area));
    return { area, window: w ? { ...w, claimRecord: p.claims.get(w.claim)! } : null };
  });
}

// ---- Copy -----------------------------------------------------------------------------------------------

/** "A", "A and B", "A, B and C". */
function list(items: string[]): string {
  if (items.length <= 2) return items.join(' and ');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Option titles in quotes, joined; ids in `marked` get `mark` after their title. */
const titles = (index: DatasetIndex, ids: string[], marked?: ReadonlySet<string>, mark?: string) =>
  list(ids.map((id) => `“${index.optionsById.get(id)?.title ?? id}”${marked?.has(id) ? ` ${mark}` : ''}`));
const areaLabels = (p: Politics, index: DatasetIndex, ids: string[]) => list(ids.map((id) => p.areasById.get(id)?.inlineLabel ?? `“${index.optionsById.get(id)?.title ?? id}”`));

function renderParam(p: Politics, index: DatasetIndex, param: ReasonParam, form?: string): string {
  switch (param.type) {
    case 'number':
      return param.value.toLocaleString('en-US');
    case 'options':
      return titles(index, param.ids, param.covered && new Set(param.covered), p.content.copy.askCovered);
    case 'areas':
      return areaLabels(p, index, param.ids);
    case 'actor':
      return form === 'inline' ? p.actorsByRole.get(param.role)!.inlineLabel : p.actorsByRole.get(param.role)!.label;
    case 'party': {
      const labels = p.content.parties[param.party];
      return labels ? labels[(form ?? 'plural') as 'plural' | 'adjective' | 'short'] : param.party;
    }
    case 'chamber':
      return p.content.chambers[param.chamber];
    case 'vehicle': {
      const v = p.vehiclesById.get(param.vehicle)!;
      return form === 'short' ? v.short : v.name;
    }
    case 'rating':
      return p.content.ratings[param.rating][(form ?? 'label') as 'label' | 'short'];
  }
}

/** Fills `{name}` and `{name.form}` placeholders; unknown ones are left as written. */
function fill(template: string, value: (name: string, form?: string) => string | undefined): string {
  return template.replace(/\{([a-zA-Z]+)(?:\.([a-zA-Z]+))?\}/g, (whole, name: string, form?: string) => value(name, form) ?? whole);
}

/** A reason as finished text (content template filled with option titles, actor and party labels, numbers) plus its links. */
export function describeReason(p: Politics, index: DatasetIndex, reason: Reason): Described {
  const kinds = TEMPLATE_PARAMS[reason.template];
  const text = fill(p.content.reasons[reason.template], (name, form) => {
    const param = reason.params[name];
    const kind = kinds[name];
    if (!param || !kind || (form && !(PARAM_FORMS[kind] ?? []).includes(form))) return undefined;
    return renderParam(p, index, param, form);
  });
  return { text, sources: reason.sources.map((s) => resolveSource(p, s.source)) };
}

/** A window line: the window's text (the area is returned separately) or the filled noWindow copy. */
export function describeWindow(p: Politics, window: Window): Described & { area: string; date: string | null } {
  const area = p.areasById.get(window.area)?.label ?? window.area;
  if (!window.window) return { text: fill(p.content.copy.noWindow, (n) => (n === 'area' ? area : undefined)), sources: [], area, date: null };
  const claim = window.window.claimRecord;
  return { text: window.window.text, sources: [resolveSource(p, claim.source)], area, date: typeof claim.value === 'string' ? claim.value : null };
}

/** "If Republicans accepted [areas]" plus the asks line. */
export function describeConcession(p: Politics, index: DatasetIndex, concession: Concession): { heading: string; asks: string } {
  const { copy, parties } = p.content;
  const partyNames = list(concession.parties.map((c) => parties[c]?.plural ?? c));
  const areas = areaLabels(p, index, concession.conceded);
  const heading =
    concession.parties.length === 1
      ? fill(copy.concessionOne, (n) => (n === 'party' ? partyNames : n === 'areas' ? areas : undefined))
      : fill(copy.concessionBoth, (n) => (n === 'areas' ? areas : undefined));
  const asks = fill(copy.concessionAsks, (n) => (n === 'party' ? partyNames : n === 'asks' ? titles(index, concession.asks) : undefined));
  return { heading, asks };
}

// ---- Audits (§4.6, §5) ------------------------------------------------------------------------------

/** §4.6: stance × evidence counts per role over areas (the cell the table shows), and each party's "no public position" share. */
export function coverageAudit(p: Politics): CoverageAudit {
  const blank = (): Record<Evidence | 'none', number> => ({ formal: 0, official: 0, reported: 0, inferred: 0, none: 0 });
  const totals = new Map<string, { none: number; cells: number }>();
  const rows: CoverageRow[] = p.actors.map((actor) => {
    const counts: CoverageRow['counts'] = { wants: blank(), open: blank(), divided: blank(), opposes: blank(), 'rules-out': blank(), none: blank() };
    let none = 0;
    for (const area of p.areas) {
      const pos = areaRecord(p, area.id, actor.role);
      if (pos) counts[pos.stance][pos.evidence]++;
      else {
        counts.none.none++;
        none++;
      }
    }
    const t = totals.get(actor.party) ?? { none: 0, cells: 0 };
    totals.set(actor.party, { none: t.none + none, cells: t.cells + p.areas.length });
    return { role: actor.role, party: actor.party, counts, noPositionShare: p.areas.length ? none / p.areas.length : 0 };
  });
  const noPositionByParty = Object.fromEntries([...totals].map(([code, t]) => [code, t.cells ? t.none / t.cells : 0]));
  const shares = Object.values(noPositionByParty);
  const difference = shares.length ? Math.max(...shares) - Math.min(...shares) : 0;
  const { tolerance, documentedReason } = p.content.coverage;
  const audit: CoverageAudit = { rows, noPositionByParty, difference, tolerance, ok: difference <= tolerance + EPS || documentedReason !== undefined };
  if (documentedReason !== undefined) audit.documentedReason = documentedReason;
  return audit;
}

/** §5: shipped cells older than the content threshold on `today` (YYYY-MM-DD), oldest first. */
export function staleCells(p: Politics, today: string): StaleCell[] {
  return [...p.positions.values()]
    .map((pos) => staleInfo(p, pos, today))
    .filter((c): c is StaleCell => c !== null)
    .sort((a, b) => b.ageDays - a.ageDays);
}

// ---- Trade help (Dec 24, user request) ---------------------------------------------------------------

/** Each role's standing on a plan over the options the vehicle can carry, exactly as assessPlan computes it. */
function standingsFor(p: Politics, index: DatasetIndex, selection: Selection, vehicle: Vehicle): Map<Role, RoleStanding> {
  const riding = selectedOptions(index, selection).filter((o) => eligibilityFor(p, o.id, vehicle).status !== 'ineligible');
  const fires = netTaxIncrease(index, riding);
  return new Map(ROLES.map((role) => [role, standingOf(p, role, riding, fires).standing]));
}

/** Roles whose votes the vehicle needs: the President, each chamber's majority, and a minority when the majority alone is short. */
function neededRoles(p: Politics, vehicle: Vehicle): Set<Role> {
  const v = p.vehiclesById.get(vehicle)!;
  const roles = new Set<Role>(['president', 'house-majority', 'senate-majority']);
  if (v.house.need > 0) roles.add('house-minority');
  if (v.senate.need > 0) roles.add('senate-minority');
  return roles;
}

/** Party order (House majority's party first), then President, House, Senate within a party. */
function ledgerOrder(p: Politics): Role[] {
  const [a, b] = partyOrder(p);
  const within: Role[] = ['president', 'house-majority', 'house-minority', 'senate-majority', 'senate-minority'];
  return [a, b].flatMap((party) => within.filter((r) => partyOfRole(p, r) === party));
}

/** How a needed role's standing rates at a whole-share step; a worse rating is what "makes a role worse" means. */
const standingRank = (p: Politics, s: RoleStanding) => rank(p.content.rules.gate.whole[s.standing]);
/** Wanted items still missing: opposed areas minus wanted items, floored at 0. */
const shortfallOf = (s: RoleStanding) => Math.max(0, s.opposedAreas.length - s.wanted.length);

const rides = (p: Politics, optionId: string, vehicle: Vehicle) => eligibilityFor(p, optionId, vehicle).status !== 'ineligible';

/**
 * The other vehicle to name for asks this one can't carry: of those that carry at least one, the one that
 * carries the most of the plan, then the most of the asks, then table order. Null when none carries any.
 */
function carrierFor(p: Politics, asks: readonly string[], plan: Selection, vehicle: Vehicle): Vehicle | null {
  let best: { v: Vehicle; plan: number; asks: number } | null = null;
  for (const { id: v } of p.vehicles) {
    if (v === vehicle) continue;
    const n = { v, plan: [...plan].filter((id) => rides(p, id, v)).length, asks: asks.filter((id) => rides(p, id, v)).length };
    if (n.asks > 0 && (!best || n.plan > best.plan || (n.plan === best.plan && n.asks > best.asks))) best = n;
  }
  return best?.v ?? null;
}

/** What adding an option would cost each other needed role: a higher shortfall, a fired rules-out, or a worse standing. */
function effectsOf(p: Politics, role: Role, needed: Set<Role>, before: Map<Role, RoleStanding>, after: Map<Role, RoleStanding>): LedgerEffect[] {
  return ROLES.flatMap((r): LedgerEffect[] => {
    if (r === role || !needed.has(r)) return [];
    const was = before.get(r)!;
    const now = after.get(r)!;
    const effect = (kind: LedgerEffect['kind']): LedgerEffect[] => [{ role: r, kind, standing: now.standing, shortfall: shortfallOf(now) }];
    if (now.standing === 'ruled-out' && was.standing !== 'ruled-out') return effect('ruled-out');
    if (shortfallOf(now) > shortfallOf(was)) return effect('asks');
    if (standingRank(p, now) > standingRank(p, was)) return effect('standing');
    return [];
  });
}

/**
 * The trade rule as a ledger, one row per role (`needed` marks the roles the vehicle's gates count): opposed areas, wanted items in the
 * plan, the shortfall, any fired rules-out, and up to three suggestions. A suggestion is an option the
 * role wants that isn't selected, can ride the vehicle and can be added without dropping a selected
 * option. Each carries what adding it would do: the target years whose closed gap it would reopen, and
 * the other needed roles it would leave worse off. Ones that reopen no gap come first, then ones with
 * no effect on another role, then larger long-year savings. A row short of asks with no suggestion says
 * why in `held`: what it wants can't ride this vehicle, would replace part of the plan, would fire one of
 * its own rules-out cells, is all in the plan already, or doesn't exist in the game.
 */
export function tradeLedger(p: Politics, index: DatasetIndex, selection: Selection, vehicle: Vehicle): LedgerRow[] {
  const before = standingsFor(p, index, selection, vehicle);
  const needed = neededRoles(p, vehicle);
  const plan = selectedOptions(index, selection);
  const fires = netTaxIncrease(index, plan.filter((o) => eligibilityFor(p, o.id, vehicle).status !== 'ineligible'));
  const long = (id: string) => index.optionsById.get(id)!.savings[index.longYear] ?? 0;
  const closedBefore = computeTotals(index, selection).years.filter((t) => t.closed).map((t) => t.year);
  // One candidate can be suggested to several roles: work out its effect on the plan once.
  const afterCache = new Map<string, { standings: Map<Role, RoleStanding>; reopens: string[] }>();
  const afterAdding = (id: string) => {
    let a = afterCache.get(id);
    if (!a) {
      const next = select(index, selection, id);
      const closedAfter = new Set(computeTotals(index, next).years.filter((t) => t.closed).map((t) => t.year));
      afterCache.set(id, (a = { standings: standingsFor(p, index, next, vehicle), reopens: closedBefore.filter((y) => !closedAfter.has(y)) }));
    }
    return a;
  };
  return ledgerOrder(p).map((role) => {
    const s = before.get(role)!;
    const shortfall = shortfallOf(s);
    // A minority's votes are needed only in part (§4.3); the President and the majorities whole.
    const share: Share = role === 'house-minority' || role === 'senate-minority' ? 'part' : 'whole';
    let suggestions: LedgerSuggestion[] = [];
    let held: HeldAsks | null = null;
    if (needed.has(role) && shortfall > 0 && !s.ruledOut.length) {
      // Every option the role wants that the plan doesn't count yet is a suggestion, or held back for a reason the row names.
      const wanted = index.options.filter((o) => resolve(p, role, o.id, fires)?.stance === 'wants').map((o) => o.id);
      const offVehicle: string[] = [];
      const replacing: string[] = [];
      const replaced = new Set<string>();
      const undercut: string[] = [];
      const candidates: LedgerSuggestion[] = [];
      for (const id of wanted) {
        if (!rides(p, id, vehicle)) {
          offVehicle.push(id);
          continue;
        }
        if (selection.has(id)) continue;
        const { deselected } = selectWithChanges(index, selection, id);
        if (deselected.length) {
          replacing.push(id);
          for (const d of deselected) replaced.add(d.option.id);
          continue;
        }
        const after = afterAdding(id);
        if (after.standings.get(role)!.standing === 'ruled-out') {
          undercut.push(id);
          continue;
        }
        candidates.push({ id, reopens: after.reopens, effects: effectsOf(p, role, needed, before, after.standings) });
      }
      suggestions = candidates
        .sort(
          (a, b) =>
            Number(a.reopens.length > 0) - Number(b.reopens.length > 0) ||
            Number(a.effects.length > 0) - Number(b.effects.length > 0) ||
            long(b.id) - long(a.id) ||
            index.order.get(a.id)! - index.order.get(b.id)!,
        )
        .slice(0, 3);
      if (!suggestions.length) {
        const carrier = carrierFor(p, offVehicle, selection, vehicle);
        held = {
          offVehicle: carrier ? offVehicle.filter((id) => rides(p, id, carrier)) : [],
          carrier,
          replacing,
          replaced: index.options.map((o) => o.id).filter((id) => replaced.has(id)),
          undercut,
          anyWanted: wanted.length > 0,
        };
      }
    }
    return {
      role,
      party: partyOfRole(p, role),
      needed: needed.has(role),
      standing: s.standing,
      opposedAreas: p.areas.map((a) => a.id).filter((a) => s.opposedAreas.includes(a)),
      wanted: [...s.wanted],
      shortfall,
      ruledOut: [...s.ruledOut],
      divided: [...s.divided, ...s.unknown].sort((a, b) => index.order.get(a)! - index.order.get(b)!),
      share,
      rating: p.content.rules.gate[share][s.standing],
      suggestions,
      held,
    };
  });
}

/** One balance row per party over its needed roles (the President counts with his party), in party order. Counts only. */
export function partyBalance(p: Politics, ledger: readonly LedgerRow[]): PartyBalance[] {
  return partyOrder(p).map((party) => {
    const rows = ledger.filter((r) => r.party === party && r.needed);
    return {
      party,
      roles: rows.map((r) => r.role),
      opposed: rows.reduce((n, r) => n + r.opposedAreas.length, 0),
      wanted: rows.reduce((n, r) => n + r.wanted.length, 0),
      shortfall: rows.reduce((n, r) => n + r.shortfall, 0),
      ruledOut: rows.filter((r) => r.ruledOut.length > 0).length,
    };
  });
}

/** Seats by party per chamber (procedure.json, vacancies counted), the vehicle's threshold, and each caucus's standing on the plan. */
export function chamberSeats(p: Politics, index: DatasetIndex, selection: Selection, vehicle: Vehicle): ChamberSeats[] {
  const standings = standingsFor(p, index, selection, vehicle);
  const v = p.vehiclesById.get(vehicle)!;
  return (['house', 'senate'] as const).map((chamber) => {
    const rec = p.procedure[chamber];
    const need = v[chamber];
    return {
      chamber,
      size: rec.size,
      vacancies: rec.vacancies.length,
      threshold: need.threshold,
      rule: need.rule,
      parties: rec.seats.map((seat) => {
        const caucus = seat.caucusesWith ?? seat.party;
        const role: Role = caucus === rec.majority ? `${chamber}-majority` : `${chamber}-minority`;
        return { party: seat.party, caucus, seats: seat.seats, role, standing: standings.get(role)!.standing };
      }),
    };
  });
}

/** Roles that want or are open to an option (its shown cell, no plan), actor order: for tags and filters. */
export function wantedBy(p: Politics, optionId: string): Array<{ role: Role; stance: 'wants' | 'open' }> {
  return ROLES.flatMap((role) => {
    const stance = shown(p, role, optionId)?.stance;
    return stance === 'wants' || stance === 'open' ? [{ role, stance }] : [];
  });
}

const countText = (template: string, n: number) => fill(template, (name) => (name === 'count' ? n.toLocaleString('en-US') : undefined));

/** "2 more asks needed", "1 more ask needed" or the settled line. */
function shortfallText(p: Politics, n: number): string {
  const { copy } = p.content;
  return n === 0 ? copy.ledgerSettled : n === 1 ? copy.ledgerShortfallOne : countText(copy.ledgerShortfall, n);
}

/**
 * The settled line when it must agree with a step that still rates below Has a path (ux P2-2): a trade in
 * place, or a side divided (or with no position) on part of the plan. Null when "No more asks needed" says it all.
 */
function settledText(p: Politics, row: LedgerRow): string | null {
  if (row.shortfall > 0 || row.ruledOut.length || row.rating === 'path') return null;
  const { copy, ratings } = p.content;
  const rating = ratings[row.rating].label;
  if (row.standing === 'offset') return fill(copy.ledgerOffset, (n) => (n === 'rating' ? rating : undefined));
  if (row.standing === 'divided' && row.divided.length) {
    return fill(copy.ledgerDivided, (n) => (n === 'rating' ? rating : n === 'count' ? row.divided.length.toLocaleString('en-US') : undefined));
  }
  return null;
}

/** Why a row short of asks offers no suggestion, as sentences (ux P2-1). */
function describeHeld(p: Politics, index: DatasetIndex, row: LedgerRow, vehicle: Vehicle): string | null {
  const held = row.held;
  if (!held) return null;
  const { copy } = p.content;
  const actor = p.actorsByRole.get(row.role)!.inlineLabel;
  const v = p.vehiclesById.get(vehicle)!;
  const out: string[] = [];
  if (held.offVehicle.length && held.carrier) {
    const carrier = p.vehiclesById.get(held.carrier)!.short;
    out.push(fill(copy.ledgerHeldVehicle, (n, form) => (n === 'options' ? titles(index, held.offVehicle) : n === 'vehicle' ? (form === 'short' ? v.short : v.name) : n === 'carrier' ? carrier : undefined)));
  }
  if (held.replacing.length) {
    out.push(fill(copy.ledgerHeldReplace, (n) => (n === 'options' ? titles(index, held.replacing) : n === 'replaced' ? titles(index, held.replaced) : undefined)));
  }
  if (held.undercut.length) out.push(fill(copy.ledgerHeldUndercut, (n) => (n === 'options' ? titles(index, held.undercut) : undefined)));
  if (!out.length) out.push(fill(held.anyWanted ? copy.ledgerHeldAllIn : copy.ledgerHeldNone, (n) => (n === 'actor' ? actor : undefined)));
  return out.join(' ');
}

/** The line for a role the vehicle's gates don't count (only a minority can be one; ux P3 #11). */
function describeNotNeeded(p: Politics, role: Role, vehicle: Vehicle): string {
  const v = p.vehiclesById.get(vehicle)!;
  const chamber = p.content.chambers[role.startsWith('house') ? 'house' : 'senate'];
  return fill(p.content.copy.ledgerNotNeeded, (n, form) =>
    n === 'actor' ? p.actorsByRole.get(role)!.label : n === 'chamber' ? chamber : n === 'vehicle' ? (form === 'short' ? v.short : v.name) : undefined,
  );
}

/**
 * A ledger row's lines, filled from content: what it opposes and gets, the shortfall, a rules-out, why
 * no suggestion is offered (`held`), why a role isn't needed (`notNeeded`), and each suggestion's effects on other needed roles ("Then Senate
 * Democrats: 1 more ask needed"). `vehicle` is the bill the ledger was computed on.
 */
export function describeLedgerRow(
  p: Politics,
  index: DatasetIndex,
  row: LedgerRow,
  vehicle: Vehicle,
): {
  opposed: string | null;
  wanted: string | null;
  shortfall: string;
  rulesOut: string | null;
  held: string | null;
  /** For a role the vehicle doesn't need: "House Republicans: not needed to pass the House on a bipartisan bill." */
  notNeeded: string | null;
  suggestions: Array<{ id: string; effects: string[] }>;
} {
  const { copy } = p.content;
  const actor = p.actorsByRole.get(row.role)!;
  const effect = (e: LedgerEffect) =>
    fill(copy.ledgerEffect, (n) =>
      n === 'actor' ? p.actorsByRole.get(e.role)!.inlineLabel : n === 'what' ? (e.kind === 'asks' ? shortfallText(p, e.shortfall) : p.content.standings[e.standing]) : undefined,
    );
  return {
    opposed: row.opposedAreas.length ? fill(copy.ledgerOpposed, (n) => (n === 'areas' ? areaLabels(p, index, row.opposedAreas) : undefined)) : null,
    wanted: row.wanted.length ? fill(copy.ledgerWanted, (n) => (n === 'options' ? titles(index, row.wanted) : undefined)) : null,
    shortfall: settledText(p, row) ?? shortfallText(p, row.shortfall),
    rulesOut: row.ruledOut.length ? fill(copy.ledgerRulesOut, (n) => (n === 'actor' ? actor.inlineLabel : n === 'options' ? titles(index, row.ruledOut) : undefined)) : null,
    held: describeHeld(p, index, row, vehicle),
    notNeeded: row.needed ? null : describeNotNeeded(p, row.role, vehicle),
    suggestions: row.suggestions.map((sug) => ({ id: sug.id, effects: sug.effects.map(effect) })),
  };
}

/**
 * The caption over the ledger and the seat chart when the bill can't carry the whole plan: they rate only the
 * options it carries (as the gates do), so say how many those are. Null when it carries every choice.
 */
export function describeLedgerScope(p: Politics, index: DatasetIndex, selection: Selection, vehicle: Vehicle): string | null {
  const plan = selectedOptions(index, selection);
  const count = plan.filter((o) => rides(p, o.id, vehicle)).length;
  if (count === plan.length) return null;
  const v = p.vehiclesById.get(vehicle)!;
  return fill(p.content.copy.ledgerScope, (n, form) =>
    n === 'vehicle' ? (form === 'short' ? v.short : v.name) : n === 'count' ? count.toLocaleString('en-US') : n === 'total' ? plan.length.toLocaleString('en-US') : undefined,
  );
}

/** The balance bar's label for one party. */
export function describeBalance(p: Politics, b: PartyBalance): string {
  const { copy, parties } = p.content;
  const name = parties[b.party]?.plural ?? b.party;
  const t = b.shortfall === 0 ? copy.balanceSettled : b.shortfall === 1 ? copy.balanceLabelOne : copy.balanceLabel;
  return fill(t, (n) => (n === 'party' ? name : n === 'count' ? b.shortfall.toLocaleString('en-US') : undefined));
}

/** "218 needed" under a chamber chart. */
export function describeSeatThreshold(p: Politics, seats: ChamberSeats): string {
  return countText(p.content.copy.seatThreshold, seats.threshold);
}
