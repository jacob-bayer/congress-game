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
  RATINGS,
} from '../../engine';
import type { ActorDisplay, AssessmentDisplay, CellDisplay, LinkDisplay, OptionDisplay, RatingDisplay, ReasonDisplay } from './display';
import { fill, formatDate } from './text';

/**
 * Engine results → what the components render. Words come from content (`p.content`) and from the
 * engine's describe* helpers; this file only picks and arranges them.
 */

export function ratingDisplay(p: Politics, rating: Rating): RatingDisplay {
  const r = p.content.ratings[rating];
  return { key: rating, label: r.label, short: r.short };
}

export function linkDisplay(s: ResolvedSource): LinkDisplay {
  const text = s.title && s.title.length <= 70 ? s.title : s.publisher || s.title;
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

const ELIGIBILITY_TEMPLATES = new Set(['ineligible', 'contested']);

/** Every step below Has a path, in institution order, with eligibility first (synthesis §4.4 "Reasons"). */
export function assessmentDisplay(p: Politics, index: DatasetIndex, a: Assessment): AssessmentDisplay {
  const vehicle = vehicleInfo(p, a.vehicle);
  const reasons: ReasonDisplay[] = [
    ...a.reasons.filter((r) => ELIGIBILITY_TEMPLATES.has(r.template)).map((r) => reasonDisplay(p, index, vehicle.name, r)),
    ...a.gates.filter((g) => g.rating !== 'path').flatMap((g) => g.reasons.map((r) => reasonDisplay(p, index, g.label, r))),
  ];
  const date = a.asOf ?? p.checkedOn;
  // "House: Has a path · … → No path in 2027" reads as a contradiction unless the cap is named.
  const rank = (r: Rating) => RATINGS.indexOf(r);
  const capped = a.gates.every((g) => rank(a.overall) > rank(g.rating));
  const capReasons = capped ? a.reasons.filter((r) => ELIGIBILITY_TEMPLATES.has(r.template)) : [];
  return {
    ...(capReasons.length > 0 ? { cap: capReasons.map((r) => describeReason(p, index, r).text).join(' ') } : {}),
    overall: ratingDisplay(p, a.overall),
    gates: a.gates.map((g) => ({ label: g.label, rating: ratingDisplay(p, g.rating) })),
    reasons,
    asOf: date ? fill(p.content.copy.positionsAsOf, { date: formatDate(date) }) : '',
    stale: a.stale,
    verdict: fill(p.content.copy.debriefVerdict, { rating: p.content.ratings[a.overall].label, vehicle: vehicle.short }),
  };
}

/**
 * One option's stance block. With "Best available" nothing is dimmed and the own rating is on the
 * option's best vehicle; with a vehicle the player picked, options that can't ride it are dimmed.
 */
export function optionDisplay(p: Politics, index: DatasetIndex, optionId: string, selection: Selection, choice: VehicleChoice, own: Assessment): OptionDisplay {
  const vehicle = vehicleInfo(p, own.vehicle);
  const display: OptionDisplay = {
    cells: cellsFor(p, index, optionId, selection).map((c) => cellDisplay(p, c)),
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
