/**
 * The debrief (docs/politics/00-synthesis.md §4.5): the overlap plan every needed signer is at least
 * open to, what each party would have to accept for more, and the forcing-event windows.
 */
import type { DatasetIndex } from './dataset';
import { paretoPlans } from './feasibility';
import { buildCellIndex } from './politics-compile';
import { ROLES, type Concession, type OverlapPlan, type Politics, type Stance, type Vehicle, type Window } from './politics-types';
import { assessOn, assessPlan } from './politics-assess';
import { atLeast, eligibilityFor, EPS, netTaxIncrease, partyOfRole, partyOrder, resolve } from './politics-cells';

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
