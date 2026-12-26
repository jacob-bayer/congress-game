/**
 * Trade help (Dec 24, user request): the trade rule as a ledger with suggestions, the party balance,
 * and the seat chart's numbers. Counts and ids only; politics-describe.ts turns them into sentences.
 */
import type { DatasetIndex } from './dataset';
import { computeTotals, select, selectedOptions, selectWithChanges, type Selection } from './engine';
import {
  ROLES,
  type ChamberSeats,
  type HeldAsks,
  type LedgerEffect,
  type LedgerRow,
  type LedgerSuggestion,
  type PartyBalance,
  type Politics,
  type Role,
  type RoleStanding,
  type Share,
  type Vehicle,
} from './politics-types';
import { eligibilityFor, netTaxIncrease, partyOfRole, partyOrder, ratingRank, resolve, standingOf } from './politics-cells';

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
const standingRank = (p: Politics, s: RoleStanding) => ratingRank(p.content.rules.gate.whole[s.standing]);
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
