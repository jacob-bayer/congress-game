/**
 * Rating a plan (docs/politics/00-synthesis.md §4.3–4.4): each chamber's gate and the President's
 * (with the veto override), eligibility on the vehicle, and the structured reasons behind each rating.
 */
import type { DatasetIndex } from './dataset';
import { selectedOptions, type Selection } from './engine';
import {
  ROLES,
  TRADE_BASES,
  type Assessment,
  type ChamberNeed,
  type Gate,
  type GateResult,
  type OverrideResult,
  type Politics,
  type Reason,
  type ReasonParam,
  type ReasonSource,
  type Role,
  type RoleStep,
  type Share,
  type Standing,
  type TradeBasis,
  type Vehicle,
} from './politics-types';
import {
  betterRating,
  canRide,
  eligibilityFor,
  isStale,
  netTaxIncrease,
  ratingRank,
  resolve,
  ridingOptions,
  standingOf,
  worseRating,
  worstOf,
  type StandingCalc,
} from './politics-cells';
import { fillTemplate } from './template';
import type { Option } from './types';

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
    .filter((o) => !ctx.selected.has(o.id) && canRide(ctx.p, o.id, ctx.vehicle))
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
    case 'divided': {
      // A trade in place on part of the plan is said first; the divided or unknown items are what keep it below Has a path.
      const offset = s.opposedAreas.length ? [reason('standing-offset', s.wanted, { areas: { type: 'areas', ids: s.opposedAreas } })] : [];
      for (const r of offset) r.sources = positionSources(calc, [...s.opposed, ...s.wanted]);
      return [...offset, ...(s.divided.length ? [reason('standing-divided', s.divided)] : []), ...(s.unknown.length ? [reason('standing-no-position', s.unknown)] : [])];
    }
    case 'supports':
      return [];
  }
}

/** The gate's name, `{threshold}` filled with the votes it needs (empty for the President's gate). */
const gateLabel = (p: Politics, gate: Gate, threshold?: number) =>
  fillTemplate(p.content.gateLabels[gate], (name, form) => (name === 'threshold' && form === undefined ? (threshold === undefined ? '' : String(threshold)) : undefined));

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

// ---- Which state a "Needs a trade" is (ux P1-A) -------------------------------------------------------

/** The basis a step rated "Needs a trade" gets from the standing behind it (null for a standing that never names one). */
const STANDING_BASIS: Record<Standing, TradeBasis | null> = { supports: null, divided: 'divided', offset: 'offset', opposed: 'opposed', 'ruled-out': null };
/** The basis a "Needs a trade" from this standing shows ("How we rate" lists them beside the table). */
export const standingTradeBasis = (standing: Standing): TradeBasis | null => STANDING_BASIS[standing];

const inOrder = (set: ReadonlySet<TradeBasis>): TradeBasis[] => TRADE_BASES.filter((b) => set.has(b));

/** The bases of a gate rated "Needs a trade": the standing of each step there that rates it (the override's, if it sets the gate). */
function gateBases(g: GateResult): Set<TradeBasis> {
  const out = new Set<TradeBasis>();
  if (g.rating !== 'trade') return out;
  const steps = g.steps.some((s) => s.rating === 'trade') ? g.steps : g.override?.rating === 'trade' ? g.override.steps : [];
  for (const s of steps) {
    const b = s.rating === 'trade' ? STANDING_BASIS[s.standing.standing] : null;
    if (b) out.add(b);
  }
  return out;
}

/**
 * Why a plan, one of its gates or its bill step rates "Needs a trade", in TRADE_BASES order; empty when it
 * rates anything else. The rule is unchanged: this only names which state the rating is, so the words can.
 */
export function tradeBases(a: Pick<Assessment, 'overall' | 'gates' | 'contested' | 'ineligible'>, scope: 'plan' | 'bill' | Gate = 'plan'): TradeBasis[] {
  if (scope === 'bill') return a.contested.length && !a.ineligible.length ? ['contested'] : [];
  if (scope !== 'plan') {
    const g = a.gates.find((x) => x.gate === scope);
    return g ? inOrder(gateBases(g)) : [];
  }
  if (a.overall !== 'trade') return [];
  const out = new Set<TradeBasis>();
  for (const g of a.gates) for (const b of gateBases(g)) out.add(b);
  if (a.contested.length) out.add('contested');
  return inOrder(out);
}

type VehicleAssessment = Omit<Assessment, 'chosen' | 'byVehicle'>;

export function assessOn(p: Politics, index: DatasetIndex, plan: readonly Option[], vehicle: Vehicle): VehicleAssessment {
  const { rules } = p.content;
  const status = (o: Option) => eligibilityFor(p, o.id, vehicle);
  const ineligible = plan.filter((o) => status(o).status === 'ineligible');
  const contested = plan.filter((o) => status(o).status === 'contested');
  const riding = ridingOptions(p, plan, vehicle);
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
  const byVehicle = all.map((a) => ({ vehicle: a.vehicle, overall: a.overall, bases: tradeBases(a) }));
  if (vehicle && vehicle !== 'best') return { ...all.find((a) => a.vehicle === vehicle)!, chosen: 'player', byVehicle };
  const best = all.reduce((b, a) => (ratingRank(a.overall) < ratingRank(b.overall) ? a : b));
  return { ...best, chosen: 'best-available', byVehicle };
}

/** An option's rating on its own ("On its own: Needs a trade"). */
export function assessOption(p: Politics, index: DatasetIndex, optionId: string, vehicle?: Vehicle | 'best'): Assessment {
  return assessPlan(p, index, new Set([optionId]), vehicle);
}
