import {
  assessOption,
  cellsFor,
  describeReason,
  eligibilityFor,
  optionNotes,
  type Actor,
  type Assessment,
  type Cell,
  type DatasetIndex,
  type Politics,
  type Rating,
  type Reason,
  type ResolvedSource,
  type Selection,
  type VehicleChoice,
  type VehicleInfo,
  type Vehicle,
  RATINGS,
  chamberSeats,
  describeBalance,
  describeLedgerRow,
  describeSeatThreshold,
  partyBalance,
  tradeLedger,
  wantedBy,
} from '../../engine';
import type { ChamberSeatsDisplay, LedgerDisplay, LedgerRowDisplay } from './trades';
import type { ActorDisplay, AssessmentDisplay, CellDisplay, LinkDisplay, OptionDisplay, RatingDisplay, ReasonDisplay, StepDisplay } from './display';
import { fill, formatDate } from './text';

/**
 * Engine results → what the components render. Words come from content (`p.content`) and from the
 * engine's describe* helpers; this file only picks and arranges them.
 */

export function ratingDisplay(p: Politics, rating: Rating): RatingDisplay {
  const r = p.content.ratings[rating];
  return { key: rating, label: r.label, short: r.short };
}

/**
 * A source link reads "Publisher, date" ("House Budget Committee Democrats, Apr 3, 2026"), the same
 * way for every source: headlines are the publisher's voice, and some are partisan, so the game
 * never shows them as its own link text (neutrality, synthesis §4.6). The title is the fallback
 * only for a source with no publisher.
 */
export function linkDisplay(s: ResolvedSource): LinkDisplay {
  const who = s.publisher || s.title;
  const text = s.publisher && s.date ? `${who}, ${formatDate(s.date)}` : who;
  return { text, url: s.url ?? s.archiveUrl ?? undefined };
}

export function actorDisplay(actor: Actor): ActorDisplay {
  return { role: actor.role, label: actor.label, group: actor.group ?? actor.shortLabel, short: actor.shortLabel };
}

export function vehicleInfo(p: Politics, id: string): VehicleInfo {
  const v = p.vehiclesById.get(id as VehicleInfo['id']);
  if (!v) throw new Error(`Unknown vehicle ${id}`);
  return v;
}

export function cellDisplay(p: Politics, cell: Cell): CellDisplay {
  const actor = p.actorsByRole.get(cell.role)!;
  const pos = cell.position;
  const display: CellDisplay = {
    actor: actorDisplay(actor),
    stance: cell.stance,
    stanceLabel: p.content.stances[cell.stance].label,
    inferred: pos?.evidence === 'inferred',
    sources: cell.sources.map(linkDisplay),
  };
  if (pos) {
    if (pos.quote) display.quote = pos.quote;
    else if (pos.rationale) display.reason = pos.rationale;
    const evidence = p.content.evidence[pos.evidence];
    display.evidence = pos.fit === 'exact' ? evidence : `${evidence} · ${p.content.fits[pos.fit]}`;
    display.date = formatDate(pos.asOf);
    if (cell.stale) display.stale = fill(p.content.copy.lastConfirmed, { date: formatDate(pos.asOf) });
    if (pos.notes) display.notes = [pos.notes];
  }
  return display;
}

export function reasonDisplay(p: Politics, index: DatasetIndex, gate: string, reason: Reason): ReasonDisplay {
  const d = describeReason(p, index, reason);
  return { gate, text: d.text, sources: d.sources.map(linkDisplay) };
}

/**
 * The dates of the positions bearing on the plan: "Positions from May 2025 to Dec 2026", or
 * "Positions as of …" when there is one date. The oldest stays visible (lead decision, spec §5).
 */
function positionsDate(p: Politics, oldest: string | null, newest: string | null): string {
  const copy = p.content.copy;
  if (!oldest || !newest) return p.checkedOn ? fill(copy.positionsAsOf, { date: formatDate(p.checkedOn) }) : '';
  if (oldest === newest) return fill(copy.positionsAsOf, { date: formatDate(newest) });
  // Month and year, unless both fall in one month: then the full dates, so the range never reads "May to May".
  const sameMonth = oldest.slice(0, 7) === newest.slice(0, 7);
  const f = (d: string) => formatDate(sameMonth ? d : d.slice(0, 7));
  return fill(copy.positionsRange, { from: f(oldest), to: f(newest) });
}

const ELIGIBILITY_TEMPLATES = new Set(['ineligible', 'contested']);
const worse = (a: Rating, b: Rating): Rating => (RATINGS.indexOf(a) >= RATINGS.indexOf(b) ? a : b);

/**
 * Every step in order (synthesis §4.4 "Reasons"). When the bill can't carry part of the plan or its
 * eligibility is contested, the bill is the first step (ux P1-2, lead decision): otherwise three steps
 * rated "Has a path" on what the bill can carry sat beside an overall "No path in 2027". A bill that
 * can't carry the plan leaves the later steps not reached; the debrief still lists every failing step.
 */
export function assessmentDisplay(p: Politics, index: DatasetIndex, a: Assessment): AssessmentDisplay {
  const copy = p.content.copy;
  const rules = p.content.rules;
  const vehicle = vehicleInfo(p, a.vehicle);
  const billReasons = a.reasons.filter((r) => ELIGIBILITY_TEMPLATES.has(r.template));
  const billRating = (a.ineligible.length ? [rules.ineligible] : []).concat(a.contested.length ? [rules.contestedCap] : []).reduce<Rating | null>((w, r) => (w ? worse(w, r) : r), null);
  const reached = a.ineligible.length === 0;
  const steps: StepDisplay[] = [
    ...(billRating ? [{ kind: 'bill' as const, label: copy.gateBill, rating: ratingDisplay(p, billRating), reached: true, reasons: billReasons.map((r) => reasonDisplay(p, index, copy.gateBill, r)) }] : []),
    ...a.gates.map((g) => ({
      kind: 'gate' as const,
      label: g.label,
      rating: ratingDisplay(p, g.rating),
      reached,
      reasons: g.rating === 'path' ? [] : g.reasons.map((r) => reasonDisplay(p, index, g.label, r)),
    })),
  ];
  // The cap line under the strip: what the bill can't carry, when that alone sets the overall rating.
  const rank = (r: Rating) => RATINGS.indexOf(r);
  const capped = a.gates.every((g) => rank(a.overall) > rank(g.rating));
  const capReasons = capped ? billReasons : [];
  return {
    ...(capReasons.length > 0 ? { cap: capReasons.map((r) => describeReason(p, index, r).text).join(' ') } : {}),
    overall: ratingDisplay(p, a.overall),
    steps,
    notReached: copy.gateNotReached,
    asOf: positionsDate(p, a.asOf, a.asOfNewest),
    stale: a.stale,
    verdict: fill(copy.debriefVerdict, { rating: p.content.ratings[a.overall].label, vehicle: vehicle.short }),
  };
}

/**
 * One option's stance block. With "Best available" nothing is dimmed and the own rating is on the
 * option's best vehicle; with a vehicle the player picked, options that can't ride it are dimmed.
 * `inUse` is the bill the plan is rated on; the glyphs count only the options that can go on it.
 */
export function optionDisplay(
  p: Politics,
  index: DatasetIndex,
  optionId: string,
  selection: Selection,
  choice: VehicleChoice,
  own: Assessment,
  inUse?: Vehicle,
): OptionDisplay {
  const vehicle = vehicleInfo(p, own.vehicle);
  const display: OptionDisplay = {
    cells: cellsFor(p, index, optionId, selection, inUse).map((c) => cellDisplay(p, c)),
    ownTemplate: p.content.copy.onItsOwn,
    own: ratingDisplay(p, own.overall),
    notes: own.reasons.filter((r) => ELIGIBILITY_TEMPLATES.has(r.template)).map((r) => reasonDisplay(p, index, vehicle.name, r)),
    optionNotes: optionNotes(p, optionId).map((n) => ({ text: n.text, sources: n.sources.map(linkDisplay) })),
    foot: p.content.copy.optionAloneFooter,
  };
  if (choice !== 'best' && eligibilityFor(p, optionId, choice).status === 'ineligible') {
    display.ineligible = fill(p.content.copy.notOnVehicle, { vehicle: vehicle.short });
  }
  return display;
}

export function ownAssessment(p: Politics, index: DatasetIndex, optionId: string, choice: VehicleChoice): Assessment {
  return assessOption(p, index, optionId, choice);
}

/** A cheap fingerprint, so a row's DOM is rebuilt only when what it shows changed. */
export function optionKey(d: OptionDisplay): string {
  return JSON.stringify([d.cells.map((c) => [c.stance, c.inferred, c.quote ?? c.reason, c.date, c.stale]), d.own.key, d.ineligible, d.notes.map((n) => n.text), d.optionNotes.map((n) => [n.text, n.sources.map((s) => s.url)])]);
}

// ---- Trades: the ledger, the balance, the seat chart, "wanted by" ---------------------------------

const capitalize = (t: string) => (t ? t[0]!.toUpperCase() + t.slice(1) : t);

/** "What each side needs": the roles the vehicle needs, in party order, with the balance between the parties. */
export function ledgerDisplay(p: Politics, index: DatasetIndex, selection: Selection, vehicle: Vehicle): LedgerDisplay {
  const copy = p.content.copy;
  const ledger = tradeLedger(p, index, selection, vehicle);
  const rows: LedgerRowDisplay[] = ledger
    .filter((r) => r.needed)
    .map((r) => {
      const d = describeLedgerRow(p, index, r);
      return {
        actor: actorDisplay(p.actorsByRole.get(r.role)!),
        standing: r.standing,
        standingLabel: p.content.standings[r.standing],
        parts: [d.opposed, d.wanted].filter((x): x is string => !!x),
        shortfall: d.shortfall,
        settled: r.shortfall === 0 && r.ruledOut.length === 0,
        ...(d.rulesOut ? { rulesOut: capitalize(d.rulesOut) } : {}),
        suggestions: r.suggestions.map((id) => ({ id, title: index.optionsById.get(id)?.title ?? id })),
      };
    });
  return {
    title: copy.ledgerTitle,
    suggestLabel: copy.ledgerSuggest,
    rows,
    balance: {
      title: copy.balanceTitle,
      parties: partyBalance(p, ledger).map((b) => ({
        party: b.party,
        label: p.content.parties[b.party]?.plural ?? b.party,
        shortfall: b.shortfall,
        ruledOut: b.ruledOut,
        text: describeBalance(p, b),
      })),
      key: copy.balanceKey,
      keyRuledOut: copy.balanceKeyRuledOut,
    },
  };
}

/** Seats per chamber, majority caucus first (independents beside the caucus they sit with). */
export function seatsDisplay(p: Politics, index: DatasetIndex, selection: Selection, vehicle: Vehicle): ChamberSeatsDisplay[] {
  return chamberSeats(p, index, selection, vehicle).map((c) => {
    const majority = p.procedure[c.chamber].majority;
    const blocks = [...c.parties].sort(
      (a, b) => Number(b.caucus === majority) - Number(a.caucus === majority) || Number(b.party === b.caucus) - Number(a.party === a.caucus),
    );
    const name = p.actorsByRole.get(`${c.chamber}-majority`)?.group ?? c.chamber;
    return {
      name: capitalize(name),
      size: c.size,
      vacancies: c.vacancies,
      threshold: c.threshold,
      thresholdLabel: describeSeatThreshold(p, c),
      groups: blocks.map((b) => ({
        label: capitalize(p.content.parties[b.party]?.plural ?? b.party),
        party: b.party,
        seats: b.seats,
        standing: b.standing,
        standingLabel: p.content.standings[b.standing],
      })),
    };
  });
}

/** Short tags for the roles that want an option: "House D", "President". */
export function wantedTags(p: Politics, optionId: string): { role: string; short: string }[] {
  return wantedBy(p, optionId)
    .filter((w) => w.stance === 'wants')
    .map((w) => {
      const a = actorDisplay(p.actorsByRole.get(w.role)!);
      return { role: w.role, short: a.group === a.short ? a.short : `${a.group} ${a.short}` };
    });
}
