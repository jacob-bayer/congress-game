import {
  areaCell,
  areaOverrides,
  atLeast,
  cellsFor,
  describeConcession,
  describeReason,
  describeTradeBasis,
  eligibilityFor,
  formatBillions,
  optionNotes,
  selectedOverlaps,
  STANCES,
  tradeBases,
  wantedBy,
  worseRating,
  type Actor,
  type Assessment,
  type Cell,
  type Concession,
  type DatasetIndex,
  type Politics,
  type Rating,
  type Reason,
  type ResolvedSource,
  type Selection,
  type TradeBasis,
  type VehicleChoice,
  type VehicleInfo,
  type Vehicle,
} from '../../engine';
import type {
  ActorDisplay,
  AssessmentDisplay,
  BillActionsDisplay,
  CellDisplay,
  ConcessionDisplay,
  LegendItem,
  LinkDisplay,
  ListDisplay,
  OptionDisplay,
  RatingDisplay,
  ReasonDisplay,
  StandTableDisplay,
  StepDisplay,
} from './display';
import { fill, formatDate } from './text';

/**
 * Engine results → what the components render. Words come from content (`p.content`) and from the
 * engine's describe* helpers; this file only picks and arranges them.
 */

/** A rating's words; for "Needs a trade", `bases` (tradeBases) add which state it is (ux P1-A). */
export function ratingDisplay(p: Politics, rating: Rating, bases: readonly TradeBasis[] = []): RatingDisplay {
  const r = p.content.ratings[rating];
  const basis = describeTradeBasis(p, bases);
  return { key: rating, label: r.label, short: r.short, ...(basis ? { basis, basisTemplate: p.content.copy.ratingBasis } : {}) };
}

/** A rating as plain text, with its basis: "Needs a trade (trade in place)". `short` uses the phone bar's form. */
export function ratingText(r: RatingDisplay, short = false): string {
  const label = short && r.short ? r.short : r.label;
  return r.basis && r.basisTemplate ? fill(r.basisTemplate, { rating: label, basis: r.basis }) : label;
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

/** An actor's short tag: "House D", or "President" for the President (whose group is the President alone). */
export function actorTag(actor: ActorDisplay): string {
  return actor.group === actor.short ? actor.short : `${actor.group} ${actor.short}`;
}

/** An option's title, or its id if the dataset doesn't have it. */
export const optionTitle = (index: DatasetIndex, id: string) => index.optionsById.get(id)?.title ?? id;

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
    const evidence = p.content.evidenceShort[pos.evidence];
    display.evidence = pos.fit === 'exact' ? evidence : `${evidence} · ${p.content.fits[pos.fit]}`;
    display.date = formatDate(pos.asOf);
    if (cell.stale) display.stale = fill(p.content.copy.lastConfirmed, { date: formatDate(pos.asOf) });
    if (pos.notes) display.notes = [pos.notes];
  }
  return display;
}

/**
 * Splits a content template at one list placeholder and fills each side with `render`, so the list
 * between them can be drawn as bullets. The words are still content's, filled by the engine.
 */
function splitAround(template: string, name: string, render: (part: string) => string): { lead: string; tail: string } | null {
  const at = template.indexOf(`{${name}}`);
  if (at < 0) return null;
  const tail = render(template.slice(at + name.length + 2)).trim();
  return { lead: render(template.slice(0, at)).trim(), tail: /^[.,;:]?$/.test(tail) ? '' : tail };
}

export function reasonDisplay(p: Politics, index: DatasetIndex, gate: string, reason: Reason): ReasonDisplay {
  const d = describeReason(p, index, reason);
  const display: ReasonDisplay = { gate, text: d.text, sources: d.sources.map(linkDisplay) };
  // Two or more option titles read better as bullets (ux P2-4): the same sentence, split around them.
  for (const [name, param] of Object.entries(reason.params)) {
    if (param.type !== 'options' || param.ids.length < 2) continue;
    const reasons = p.content.reasons;
    const parts = splitAround(reasons[reason.template], name, (part) =>
      describeReason({ ...p, content: { ...p.content, reasons: { ...reasons, [reason.template]: part } } }, index, reason).text,
    );
    // The engine marks asks a bigger option in the plan already includes (copy.askCovered): keep the mark.
    const covered = new Set(param.covered ?? []);
    if (parts) display.list = { ...parts, items: param.ids.map((id) => (covered.has(id) ? { text: optionTitle(index, id), mark: p.content.copy.askCovered } : { text: optionTitle(index, id) })) };
    break;
  }
  return display;
}

/**
 * "What it would take", one row: the parties' concession, what it adds over the most ambitious plan
 * (ux P2-5: say what the "+$" figure is), and their asks as bullets, each marked when the player's
 * plan already has it or a bigger option in the plan includes it.
 */
export function concessionDisplay(p: Politics, index: DatasetIndex, c: Concession, selection: Selection): ConcessionDisplay {
  const copy = p.content.copy;
  const d = describeConcession(p, index, c);
  // Contained, as the budget list words it ("Included in your plan via …"): an option in the plan lists
  // this one and not the other way round. Options that list each other only overlap (one replaces the other).
  const covered = (id: string) => selectedOverlaps(index, selection, id).includedIn.length > 0;
  let asks: ListDisplay | null = null;
  if (c.asks.length > 0) {
    const parts = splitAround(copy.concessionAsks, 'asks', (part) => describeConcession({ ...p, content: { ...p.content, copy: { ...copy, concessionAsks: part } } }, index, c).asks);
    const items = c.asks.map((id) => {
      const mark = selection.has(id) ? copy.askInPlan : covered(id) ? copy.askCovered : undefined;
      return mark ? { text: optionTitle(index, id), mark } : { text: optionTitle(index, id) };
    });
    asks = parts ? { ...parts, items } : { lead: d.asks, items: [], tail: '' };
  }
  return {
    heading: d.heading,
    added: fill(copy.concessionAdded, { near: formatBillions(c.added.near), nearYear: index.nearYear, long: formatBillions(c.added.long), longYear: index.longYear }),
    asks,
  };
}

/**
 * The dates of the positions bearing on the plan: "Positions dated May 2025 to Dec 2026", or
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
  const billRating = (a.ineligible.length ? [rules.ineligible] : []).concat(a.contested.length ? [rules.contestedCap] : []).reduce<Rating | null>((w, r) => (w ? worseRating(w, r) : r), null);
  const reached = a.ineligible.length === 0;
  const steps: StepDisplay[] = [
    ...(billRating
      ? [{ kind: 'bill' as const, label: copy.gateBill, rating: ratingDisplay(p, billRating, tradeBases(a, 'bill')), reached: true, reasons: billReasons.map((r) => reasonDisplay(p, index, copy.gateBill, r)) }]
      : []),
    ...a.gates.map((g) => ({
      kind: 'gate' as const,
      label: g.label,
      rating: ratingDisplay(p, g.rating, tradeBases(a, g.gate)),
      reached,
      reasons: g.rating === 'path' ? [] : g.reasons.map((r) => reasonDisplay(p, index, g.label, r)),
    })),
  ];
  // The cap line under the strip: what the bill can't carry, when that alone sets the overall rating.
  const capped = a.gates.every((g) => !atLeast(a.overall, g.rating));
  const capReasons = capped ? billReasons : [];
  const overall = ratingDisplay(p, a.overall, tradeBases(a));
  return {
    ...(capReasons.length > 0 ? { cap: capReasons.map((r) => describeReason(p, index, r).text).join(' ') } : {}),
    overall,
    steps,
    notReached: copy.gateNotReached,
    asOf: positionsDate(p, a.asOf, a.asOfNewest),
    stale: a.stale,
    verdict: fill(copy.debriefVerdict, { rating: ratingText(overall), vehicle: vehicle.short }),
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
    own: ratingDisplay(p, own.overall, tradeBases(own)),
    notes: own.reasons.filter((r) => ELIGIBILITY_TEMPLATES.has(r.template)).map((r) => reasonDisplay(p, index, vehicle.name, r)),
    optionNotes: optionNotes(p, optionId).map((n) => ({ text: n.text, sources: n.sources.map(linkDisplay) })),
    foot: p.content.copy.optionAloneFooter,
  };
  if (choice !== 'best' && eligibilityFor(p, optionId, choice).status === 'ineligible') display.dimmed = true;
  // A tag on each option the bill in use can't carry: every such row once the player picks a bill, and the
  // plan's own ones under "Best available" (ux-retest P2-C). A selected one also says it stays in the plan.
  const selected = selection.has(optionId);
  if (inUse && (choice !== 'best' || selected) && eligibilityFor(p, optionId, inUse).status === 'ineligible') {
    const bill = vehicleInfo(p, inUse).short;
    display.rideTag = fill(p.content.copy.rideTag, { vehicle: bill });
    if (selected) display.ineligible = fill(p.content.copy.notOnVehicle, { vehicle: bill });
  }
  return display;
}

/**
 * The bill gate's actions (ux-retest P2-C), when the bill in use can't carry part of the plan: remove those
 * options (the app offers Undo), or switch to the best-rated other bill that can carry all of it. Empty otherwise.
 */
export function billActionsDisplay(p: Politics, selection: Selection, a: Assessment): BillActionsDisplay {
  if (a.ineligible.length === 0) return {};
  const copy = p.content.copy;
  const bill = vehicleInfo(p, a.vehicle).short;
  const n = a.ineligible.length;
  const count = n.toLocaleString('en-US');
  const out: BillActionsDisplay = {
    remove: {
      ids: [...a.ineligible],
      label: n === 1 ? copy.removeIneligibleOne : fill(copy.removeIneligible, { count }),
      name: fill(copy.removeIneligibleName, { vehicle: bill }),
      notice: n === 1 ? fill(copy.removedNoticeOne, { vehicle: bill }) : fill(copy.removedNotice, { count, vehicle: bill }),
    },
  };
  let carrier: Assessment['byVehicle'][number] | null = null;
  for (const b of a.byVehicle) {
    if (b.vehicle === a.vehicle || ![...selection].every((id) => eligibilityFor(p, id, b.vehicle).status !== 'ineligible')) continue;
    if (!carrier || !atLeast(carrier.overall, b.overall)) carrier = b; // ties keep table order
  }
  if (carrier) out.switchTo = { vehicle: carrier.vehicle, label: fill(copy.switchVehicle, { vehicle: vehicleInfo(p, carrier.vehicle).short }) };
  return out;
}

/**
 * A fingerprint, so a row's DOM is rebuilt only when what it shows changed. All of it: a cell can
 * switch records (scoped ↔ unscoped) with the same stance, quote and date but other sources (code
 * review B7), and an open "Why" panel would keep the old ones.
 */
export function optionKey(d: OptionDisplay): string {
  return JSON.stringify(d);
}

/** Short tags for the roles that want an option: "House D", "President". */
export function wantedTags(p: Politics, optionId: string): { role: string; short: string }[] {
  return wantedBy(p, optionId)
    .filter((w) => w.stance === 'wants')
    .map((w) => ({ role: w.role, short: actorTag(actorDisplay(p.actorsByRole.get(w.role)!)) }));
}

/** The glyph key ("● Wants / Open to …"): one entry per shape, plus the dashed outline of "our read". */
export function stanceLegend(p: Politics): LegendItem[] {
  return [
    ...STANCES.filter((s) => s !== 'open').map((s) => ({ stance: s, label: s === 'wants' ? `${p.content.stances.wants.label} / ${p.content.stances.open.label}` : p.content.stances[s].label })),
    { stance: 'opposes', label: p.content.evidence.inferred, inferred: true },
  ];
}

/** "Where they stand": one row per policy area, then its option-level overrides, one column per actor. */
export function standTableDisplay(p: Politics, index: DatasetIndex, legend: LegendItem[]): StandTableDisplay {
  const copy = p.content.copy;
  const rows: StandTableDisplay['rows'] = [];
  for (const area of p.areas) {
    rows.push({ area: area.label, cells: p.actors.map((a) => cellDisplay(p, areaCell(p, area.id, a.role))) });
    for (const o of areaOverrides(p, area.id)) {
      rows.push({ area: fill(copy.tableOverride, { option: optionTitle(index, o.optionId) }), cells: o.cells.map((c) => cellDisplay(p, c)), sub: true });
    }
  }
  const { days, nearDeadlineDays } = p.content.staleness;
  const anyStale = rows.some((r) => r.cells.some((c) => c.stale));
  return {
    intro: [p.checkedOn ? fill(copy.positionsAsOf, { date: formatDate(p.checkedOn) }) : '', copy.tableIntro].filter(Boolean),
    legend,
    ...(anyStale ? { staleNote: fill(copy.tableStale, { days: String(days), near: String(nearDeadlineDays) }) } : {}),
    areaHeading: copy.tableArea,
    actors: p.actors.map(actorDisplay),
    rows,
  };
}
