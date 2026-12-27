/**
 * Player-facing sentences. The engine writes no copy of its own: every describe* helper fills a
 * template from data/content/politics-2026.json with option titles, actor and party labels and numbers.
 */
import type { DatasetIndex } from './dataset';
import { selectedOptions, type Selection } from './engine';
import type { FactSource } from './facts';
import type {
  ChamberSeats,
  Concession,
  Described,
  LedgerEffect,
  LedgerRow,
  OverlapPlan,
  PartyBalance,
  Politics,
  Reason,
  ReasonParam,
  Role,
  TradeBasis,
  Vehicle,
  Window,
} from './politics-types';
import { resolveSource, ridingOptions } from './politics-cells';
import { PARAM_FORMS, TEMPLATE_PARAMS } from './politics-validate';
import { fillTemplate, joinList } from './template';

// ---- Copy -----------------------------------------------------------------------------------------------

/** A template whose only placeholder is `{count}`, filled with `n` ("1,234"). */
const countText = (template: string, n: number) => fillTemplate(template, (name) => (name === 'count' ? n.toLocaleString('en-US') : undefined));

/** Option titles in quotes, joined; ids in `marked` get `mark` after their title. */
const titles = (index: DatasetIndex, ids: string[], marked?: ReadonlySet<string>, mark?: string) =>
  joinList(ids.map((id) => `“${index.optionsById.get(id)?.title ?? id}”${marked?.has(id) ? ` ${mark}` : ''}`));
const areaLabels = (p: Politics, index: DatasetIndex, ids: string[]) => joinList(ids.map((id) => p.areasById.get(id)?.inlineLabel ?? `“${index.optionsById.get(id)?.title ?? id}”`));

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

/** A reason as finished text (content template filled with option titles, actor and party labels, numbers) plus its links. */
export function describeReason(p: Politics, index: DatasetIndex, reason: Reason): Described {
  const kinds = TEMPLATE_PARAMS[reason.template];
  const text = fillTemplate(p.content.reasons[reason.template], (name, form) => {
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
  if (!window.window) return { text: fillTemplate(p.content.copy.noWindow, (n) => (n === 'area' ? area : undefined)), sources: [], area, date: null };
  const claim = window.window.claimRecord;
  return { text: window.window.text, sources: [resolveSource(p, claim.source)], area, date: typeof claim.value === 'string' ? claim.value : null };
}

/** "If Republicans accepted [areas]" plus the asks line. */
export function describeConcession(p: Politics, index: DatasetIndex, concession: Concession): { heading: string; asks: string } {
  const { copy, parties } = p.content;
  const partyNames = joinList(concession.parties.map((c) => parties[c]?.plural ?? c));
  const areas = areaLabels(p, index, concession.conceded);
  const heading =
    concession.parties.length === 1
      ? fillTemplate(copy.concessionOne, (n) => (n === 'party' ? partyNames : n === 'areas' ? areas : undefined))
      : fillTemplate(copy.concessionBoth, (n) => (n === 'areas' ? areas : undefined));
  const asks = fillTemplate(copy.concessionAsks, (n) => (n === 'party' ? partyNames : n === 'asks' ? titles(index, concession.asks) : undefined));
  return { heading, asks };
}

/**
 * The words that say which state a "Needs a trade" is ("trade in place; bill rules unsettled"), from
 * content.tradeBases in the given order, or null when there are none (any other rating). Same words for every actor.
 */
export function describeTradeBasis(p: Politics, bases: readonly TradeBasis[]): string | null {
  return bases.length ? bases.map((b) => p.content.tradeBases[b]).join('; ') : null;
}

// ---- Debrief copy ---------------------------------------------------------------------------------------

/** The line in place of the overlap plan's savings when it has no options on its bill ("No option the funding bill can carry qualifies, …"). */
export function describeOverlapEmpty(p: Politics, plan: OverlapPlan): string {
  const v = p.vehiclesById.get(plan.vehicle)!;
  return fillTemplate(p.content.copy.overlapEmpty, (n, form) => (n === 'vehicle' ? (form === 'short' ? v.short : v.name) : undefined));
}

/** The line under the overlap plan naming how many options were left out, or null when none were. */
export function describeLeftOut(p: Politics, plan: OverlapPlan): string | null {
  const n = plan.leftOut.length;
  if (n === 0) return null;
  const { copy } = p.content;
  return n === 1 ? copy.overlapLeftOutOne : countText(copy.overlapLeftOut, n);
}

/** Notes content attaches to an option for the politics view (e.g. executive action), each with the sources of the claims behind it. Empty when it has none. */
export function optionNotes(p: Politics, optionId: string): Array<{ id: string; text: string } & Pick<Described, 'sources'>> {
  return (p.optionNotes.get(optionId) ?? []).map((n) => ({
    id: n.id,
    text: n.text,
    sources: n.claims.map((c) => p.claims.get(c)!.source).filter((s): s is FactSource => s !== undefined).map((s) => resolveSource(p, s)),
  }));
}

// ---- Trade copy -----------------------------------------------------------------------------------------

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
  if (row.standing === 'offset') return fillTemplate(copy.ledgerOffset, (n) => (n === 'rating' ? rating : undefined));
  if (row.standing === 'divided' && row.divided.length) {
    return fillTemplate(copy.ledgerDivided, (n) => (n === 'rating' ? rating : n === 'count' ? row.divided.length.toLocaleString('en-US') : undefined));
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
    out.push(fillTemplate(copy.ledgerHeldVehicle, (n, form) => (n === 'options' ? titles(index, held.offVehicle) : n === 'vehicle' ? (form === 'short' ? v.short : v.name) : n === 'carrier' ? carrier : undefined)));
  }
  if (held.replacing.length) {
    out.push(fillTemplate(copy.ledgerHeldReplace, (n) => (n === 'options' ? titles(index, held.replacing) : n === 'replaced' ? titles(index, held.replaced) : undefined)));
  }
  if (held.undercut.length) out.push(fillTemplate(copy.ledgerHeldUndercut, (n) => (n === 'options' ? titles(index, held.undercut) : undefined)));
  if (!out.length) out.push(fillTemplate(held.anyWanted ? copy.ledgerHeldAllIn : copy.ledgerHeldNone, (n) => (n === 'actor' ? actor : undefined)));
  return out.join(' ');
}

/** The line for a role the vehicle's gates don't count (only a minority can be one; ux P3 #11). */
function describeNotNeeded(p: Politics, role: Role, vehicle: Vehicle): string {
  const v = p.vehiclesById.get(vehicle)!;
  const chamber = p.content.chambers[role.startsWith('house') ? 'house' : 'senate'];
  return fillTemplate(p.content.copy.ledgerNotNeeded, (n, form) =>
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
    fillTemplate(copy.ledgerEffect, (n) =>
      n === 'actor' ? p.actorsByRole.get(e.role)!.inlineLabel : n === 'what' ? (e.kind === 'asks' ? shortfallText(p, e.shortfall) : p.content.standings[e.standing]) : undefined,
    );
  return {
    opposed: row.opposedAreas.length ? fillTemplate(copy.ledgerOpposed, (n) => (n === 'areas' ? areaLabels(p, index, row.opposedAreas) : undefined)) : null,
    wanted: row.wanted.length ? fillTemplate(copy.ledgerWanted, (n) => (n === 'options' ? titles(index, row.wanted) : undefined)) : null,
    shortfall: settledText(p, row) ?? shortfallText(p, row.shortfall),
    rulesOut: row.ruledOut.length ? fillTemplate(copy.ledgerRulesOut, (n) => (n === 'actor' ? actor.inlineLabel : n === 'options' ? titles(index, row.ruledOut) : undefined)) : null,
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
  const count = ridingOptions(p, plan, vehicle).length;
  if (count === plan.length) return null;
  const v = p.vehiclesById.get(vehicle)!;
  return fillTemplate(p.content.copy.ledgerScope, (n, form) =>
    n === 'vehicle' ? (form === 'short' ? v.short : v.name) : n === 'count' ? count.toLocaleString('en-US') : n === 'total' ? plan.length.toLocaleString('en-US') : undefined,
  );
}

/**
 * The balance bar's label for one party. Given the ledger, a count needed in more than one place says where
 * ("Democrats: 5 more asks needed (House 2, Senate 3)"): one ask can count in both chambers, so the total can
 * drop by two after one pick (ux-retest P3 #3).
 */
export function describeBalance(p: Politics, b: PartyBalance, ledger: readonly LedgerRow[] = []): string {
  const { copy, parties } = p.content;
  const name = parties[b.party]?.plural ?? b.party;
  const t = b.shortfall === 0 ? copy.balanceSettled : b.shortfall === 1 ? copy.balanceLabelOne : copy.balanceLabel;
  const total = fillTemplate(t, (n) => (n === 'party' ? name : n === 'count' ? b.shortfall.toLocaleString('en-US') : undefined));
  const short = ledger.filter((r) => b.roles.includes(r.role) && r.shortfall > 0);
  if (short.length < 2) return total;
  const parts = short.map((r) => {
    const actor = p.actorsByRole.get(r.role)!;
    return fillTemplate(copy.balanceSplitPart, (n) => (n === 'where' ? (actor.group ?? actor.shortLabel) : n === 'count' ? r.shortfall.toLocaleString('en-US') : undefined));
  });
  return fillTemplate(copy.balanceSplit, (n) => (n === 'total' ? total : n === 'parts' ? parts.join(', ') : undefined));
}

/** "218 needed" under a chamber chart. */
export function describeSeatThreshold(p: Politics, seats: ChamberSeats): string {
  return countText(p.content.copy.seatThreshold, seats.threshold);
}
