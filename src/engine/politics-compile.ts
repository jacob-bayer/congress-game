/**
 * compilePolitics(facts, content, index): validates the political layer's files against each other
 * and the compiled game, and resolves areas, option overrides, eligibility and vote thresholds.
 * Thresholds are computed from seats, vacancies and the VP; none is typed in anywhere.
 */
import { byPageOrder, type DatasetIndex } from './dataset';
import type { FactSource, SourceEntry } from './facts';
import {
  ROLES,
  VEHICLES,
  type Actor,
  type AreaInfo,
  type Chamber,
  type ChamberNeed,
  type ChamberRecord,
  type CompiledPosition,
  type EligibilityCell,
  type Politics,
  type PoliticsContent,
  type PoliticsFacts,
  type Role,
  type Vehicle,
  type VehicleContent,
  type VehicleInfo,
  type VoteRule,
} from './politics-types';
import { validatePoliticsContent, validatePositions, validateProcedure } from './politics-validate';
import { fillTemplate } from './template';
import type { Option } from './types';
import { FULL_DATE_PATTERN } from './validation';

export class PoliticsError extends Error {
  constructor(readonly problems: string[]) {
    super(`Can't compile the political layer:\n  - ${problems.join('\n  - ')}`);
    this.name = 'PoliticsError';
  }
}

/**
 * The facts compilePolitics takes: the source manifest and context claims as compileDataset has
 * already validated them, and positions.json and procedure.json as read (validated here).
 */
export type RawPoliticsFacts = Pick<PoliticsFacts, 'sources' | 'context'> & { positions: unknown; procedure: unknown };

export interface CompileOptions {
  /** YYYY-MM-DD. Cells get `stale` flags against it; omit to skip staleness. */
  today?: string;
  /** Keep records with fewer than two reviewers (dev only; drafts never ship). */
  includeDrafts?: boolean;
}

/** The fact an option presents. */
export const factIdOf = (option: Option): string => option.factId ?? option.id;

/** Caucus → seats (independents count with the caucus they sit with). */
export function caucusSeats(chamber: ChamberRecord): Map<string, number> {
  const seats = new Map<string, number>();
  for (const s of chamber.seats) {
    const caucus = s.caucusesWith ?? s.party;
    seats.set(caucus, (seats.get(caucus) ?? 0) + s.seats);
  }
  return seats;
}

/**
 * Votes a rule needs in a chamber, assuming every member votes. Majority: more than half of those
 * serving (a tie in the Senate goes to the VP's side). Cloture: three-fifths of senators duly
 * chosen and sworn (Senate Rule XXII). Override: two-thirds (U.S. Const. art. I §7).
 */
export function chamberNeed(chamber: Chamber, record: ChamberRecord, rule: VoteRule, vpParty: string): ChamberNeed {
  const seats = caucusSeats(record);
  const serving = [...seats.values()].reduce((a, b) => a + b, 0);
  const majorityParty = record.majority;
  const minorityParty = [...seats.keys()].find((c) => c !== majorityParty) ?? majorityParty;
  const majoritySeats = seats.get(majorityParty) ?? 0;
  const minoritySeats = minorityParty === majorityParty ? 0 : (seats.get(minorityParty) ?? 0);
  const threshold =
    rule === 'majority' ? Math.floor(serving / 2) + 1 : rule === 'cloture' ? Math.ceil((3 * serving) / 5) : Math.ceil((2 * serving) / 3);
  const tieBreak = chamber === 'senate' && rule === 'majority' && serving % 2 === 0 && vpParty === majorityParty && majoritySeats === serving / 2;
  const need = Math.max(0, threshold - (tieBreak ? 1 : 0) - majoritySeats);
  return { chamber, rule, serving, threshold, majorityParty, majoritySeats, minorityParty, minoritySeats, need, tieBreak, reachable: need <= minoritySeats };
}

const PARTY_FORMS: readonly string[] = ['plural', 'adjective', 'short'];

/** Fills `{party}`, `{party.short}`, `{chamber}` in an actor label. Either name takes any party form (`{chamber.short}` is the chamber). */
function actorLabel(template: string, content: PoliticsContent, party: string, chamber: Chamber | null): string {
  return fillTemplate(template, (name, form) => {
    if (form !== undefined && !PARTY_FORMS.includes(form)) return undefined;
    if (name === 'chamber') return chamber ? content.chambers[chamber] : '';
    if (name === 'party') return content.parties[party]?.[(form ?? 'plural') as 'plural' | 'adjective' | 'short'] ?? party;
    return undefined;
  });
}

const LONG_DATE = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const MONTH_DAY = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

/** Fills `{deadline}` ("March 19, 2027") and `{deadline.short}` ("March 19") from the vehicle's deadline claim. */
function withDeadline(v: VehicleContent, iso: string | undefined): VehicleContent {
  if (!iso) return v;
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d!));
  const fillIn = (s: string) =>
    fillTemplate(s, (name, form) => (name === 'deadline' && (form === undefined || form === 'full' || form === 'short') ? (form === 'short' ? MONTH_DAY : LONG_DATE).format(date) : undefined));
  const out: VehicleContent = { ...v, name: fillIn(v.name), short: fillIn(v.short), description: fillIn(v.description), canCarry: fillIn(v.canCarry) };
  if (v.note !== undefined) out.note = fillIn(v.note);
  return out;
}

export function roleChamber(role: Role): Chamber | null {
  return role === 'president' ? null : role.startsWith('house') ? 'house' : 'senate';
}

/**
 * Role → option id → candidate records, most specific first: an option override (scoped, then
 * unscoped), then the area's record (scoped, then unscoped). A scoped record applies only when its
 * scope fires on the plan; otherwise resolution falls through to the next candidate.
 */
export function buildCellIndex(positions: Iterable<CompiledPosition>): Politics['cellIndex'] {
  const rank = (p: CompiledPosition) => ('factIds' in p.appliesTo ? 0 : 2) + (p.scope ? 0 : 1);
  const index: Politics['cellIndex'] = new Map(ROLES.map((r) => [r, new Map()]));
  for (const p of positions) {
    const byOption = index.get(p.actor)!;
    for (const optionId of p.optionIds) {
      if (!byOption.has(optionId)) byOption.set(optionId, []);
      byOption.get(optionId)!.push(p);
    }
  }
  for (const byOption of index.values()) for (const list of byOption.values()) list.sort((a, b) => rank(a) - rank(b));
  return index;
}

export function compilePolitics(rawFacts: RawPoliticsFacts, rawContent: unknown, index: DatasetIndex, options: CompileOptions = {}): Politics {
  const problems = [...validatePositions(rawFacts.positions), ...validateProcedure(rawFacts.procedure), ...validatePoliticsContent(rawContent)];
  if (problems.length) throw new PoliticsError(problems);
  const facts = rawFacts as PoliticsFacts;
  const content = rawContent as PoliticsContent;

  const { positions: positionsFile, procedure } = facts;
  const sources = new Map<string, SourceEntry>(facts.sources.sources.map((s) => [s.id, s]));
  const claims = new Map(facts.context.claims.map((c) => [c.id, c]));
  const cite = (where: string, s: FactSource | undefined) => {
    if (s && !sources.has(s.sourceId)) problems.push(`${where}: source "${s.sourceId}" is not in data/sources/manifest.json`);
  };

  // Fact ids → shipped options.
  const optionsOfFact = new Map<string, string[]>();
  for (const o of index.options) {
    const f = factIdOf(o);
    if (!optionsOfFact.has(f)) optionsOfFact.set(f, []);
    optionsOfFact.get(f)!.push(o.id);
  }
  const knownFact = (where: string, f: string) => {
    if (!optionsOfFact.has(f)) problems.push(`${where}: fact "${f}" is not used by any shipped option`);
  };

  // Areas: positions.json and content must list the same ids.
  for (const [areaId, factIds] of Object.entries(positionsFile.areas)) {
    if (!(areaId in content.areas)) problems.push(`positions.areas["${areaId}"] has no label in content.areas`);
    for (const f of factIds) knownFact(`positions.areas["${areaId}"]`, f);
  }
  for (const areaId of Object.keys(content.areas)) if (!(areaId in positionsFile.areas)) problems.push(`content.areas["${areaId}"] is not an area in positions.json`);

  // Positions.
  positionsFile.positions.forEach((rec, i) => {
    const where = `positions[${i}] (${rec.id})`;
    cite(where, rec.source);
    rec.additionalSources?.forEach((s) => cite(where, s));
    if ('factIds' in rec.appliesTo) for (const f of rec.appliesTo.factIds) knownFact(where, f);
  });

  // Procedure.
  const parties = new Set<string>();
  for (const name of ['house', 'senate'] as const) {
    const c = procedure[name];
    cite(`procedure.${name}`, c.source);
    c.vacancies.forEach((v, i) => cite(`procedure.${name}.vacancies[${i}]`, v.source));
    for (const s of c.seats) parties.add(s.caucusesWith ?? s.party).add(s.party);
  }
  parties.add(procedure.president.party).add(procedure.vicePresident.party);
  for (const party of parties) if (!(party in content.parties)) problems.push(`content.parties has no labels for party "${party}" (used in procedure.json)`);
  for (const key of ['president', 'vicePresident', 'filibuster', 'budgetResolution'] as const) cite(`procedure.${key}`, procedure[key].source);
  cite('procedure.rules.cloture', procedure.rules.cloture);
  cite('procedure.rules.override', procedure.rules.override);
  for (const v of VEHICLES) procedure.vehicles[v].citations.forEach((c, i) => cite(`procedure.vehicles["${v}"].citations[${i}]`, c));

  // Eligibility: every shipped fact × every vehicle, exactly once (duplicates are caught by validateProcedure).
  const eligibilityOfFact = new Map<string, Partial<Record<Vehicle, EligibilityCell>>>();
  procedure.eligibility.forEach((rule, i) => {
    const where = `procedure.eligibility[${i}] (${rule.id})`;
    cite(where, rule.source);
    for (const f of rule.factIds) {
      knownFact(where, f);
      if (!eligibilityOfFact.has(f)) eligibilityOfFact.set(f, {});
      const cell: EligibilityCell = { status: rule.status, rule: rule.id };
      if (rule.source) cell.source = rule.source;
      eligibilityOfFact.get(f)![rule.vehicle] = cell;
    }
  });
  for (const f of optionsOfFact.keys()) {
    const missing = VEHICLES.filter((v) => !eligibilityOfFact.get(f)?.[v]);
    if (missing.length) problems.push(`procedure.eligibility: fact "${f}" has no tag for ${missing.join(', ')}`);
  }

  // Content → claims.
  content.windows.forEach((w, i) => {
    if (!claims.has(w.claim)) problems.push(`content.windows[${i}] (${w.id}): claim "${w.claim}" is not in data/facts/context.json`);
  });
  content.optionNotes?.forEach((n, i) => {
    const where = `content.optionNotes[${i}] (${n.id})`;
    n.factIds.forEach((f) => knownFact(where, f));
    for (const ids of Object.values(n.claims)) for (const id of ids) if (!claims.has(id)) problems.push(`${where}: claim "${id}" is not in data/facts/context.json`);
  });
  content.vehicles.forEach((v, i) => {
    if (v.deadline === undefined) return;
    const value = claims.get(v.deadline)?.value;
    if (!claims.has(v.deadline)) problems.push(`content.vehicles[${i}] (${v.id}): claim "${v.deadline}" is not in data/facts/context.json`);
    else if (typeof value !== 'string' || !FULL_DATE_PATTERN.test(value)) problems.push(`content.vehicles[${i}] (${v.id}): claim "${v.deadline}" has no YYYY-MM-DD value`);
  });
  for (const id of content.staleness.deadlines) if (!claims.has(id)) problems.push(`content.staleness.deadlines: claim "${id}" is not in data/facts/context.json`);

  if (problems.length) throw new PoliticsError(problems);

  // ---- Build ---------------------------------------------------------------------------------------
  const vp = procedure.vicePresident.party;
  const majorityOf = (c: Chamber) => procedure[c].majority;
  const minorityOf = (c: Chamber) => [...caucusSeats(procedure[c]).keys()].find((p) => p !== procedure[c].majority)!;
  const partyOf = (role: Role): string => {
    if (role === 'president') return procedure.president.party;
    const chamber = roleChamber(role)!;
    return role.endsWith('majority') ? majorityOf(chamber) : minorityOf(chamber);
  };
  const actors: Actor[] = ROLES.map((role) => {
    const chamber = roleChamber(role);
    const party = partyOf(role);
    return {
      role,
      chamber,
      party,
      label: actorLabel(content.actorLabels[role], content, party, chamber),
      shortLabel: actorLabel(content.actorShortLabels[role], content, party, chamber),
      inlineLabel: actorLabel(content.actorInlineLabels?.[role] ?? content.actorLabels[role], content, party, chamber),
      group: chamber ? content.chambers[chamber] : null,
    };
  });

  const houseNeed = chamberNeed('house', procedure.house, 'majority', vp);
  const vehicles: VehicleInfo[] = content.vehicles.map((raw) => {
    const v = withDeadline(raw, raw.deadline ? (claims.get(raw.deadline)!.value as string) : undefined);
    const rule = procedure.vehicles[v.id];
    const senateRule: VoteRule = rule.senate === 'cloture' && procedure.filibuster.inEffect ? 'cloture' : 'majority';
    return { ...v, senateRule, citations: rule.citations, house: houseNeed, senate: chamberNeed('senate', procedure.senate, senateRule, vp) };
  });
  const override = { house: chamberNeed('house', procedure.house, 'two-thirds', vp), senate: chamberNeed('senate', procedure.senate, 'two-thirds', vp) };

  const pageOrder = (ids: Iterable<string>) => [...new Set(ids)].sort(byPageOrder(index));
  const areaOf = new Map<string, string>();
  const areas: AreaInfo[] = Object.keys(content.areas).map((id) => {
    const factIds = positionsFile.areas[id]!;
    const optionIds = pageOrder(factIds.flatMap((f) => optionsOfFact.get(f) ?? []));
    for (const o of optionIds) areaOf.set(o, id);
    return { id, label: content.areas[id]!.label, inlineLabel: content.areas[id]!.inline ?? content.areas[id]!.label, factIds, optionIds };
  });
  const areasById = new Map(areas.map((a) => [a.id, a]));

  const positions = new Map<string, CompiledPosition>();
  const drafts: string[] = [];
  for (const rec of positionsFile.positions) {
    if (rec.reviewers.length < 2 && !options.includeDrafts) {
      drafts.push(rec.id);
      continue;
    }
    const optionIds = 'area' in rec.appliesTo ? areasById.get(rec.appliesTo.area)!.optionIds : pageOrder(rec.appliesTo.factIds.flatMap((f) => optionsOfFact.get(f) ?? []));
    positions.set(rec.id, { ...rec, optionIds });
  }

  const eligibility = new Map<string, Record<Vehicle, EligibilityCell>>();
  for (const o of index.options) eligibility.set(o.id, eligibilityOfFact.get(factIdOf(o)) as Record<Vehicle, EligibilityCell>);

  const optionNotes: Politics['optionNotes'] = new Map();
  for (const n of content.optionNotes ?? [])
    for (const f of n.factIds)
      for (const o of optionsOfFact.get(f) ?? []) {
        if (!optionNotes.has(o)) optionNotes.set(o, []);
        optionNotes.get(o)!.push({ id: n.id, text: n.text, claims: n.claims[f]! });
      }

  const verified = [...positions.values()].map((p) => p.verifiedOn).sort();
  return {
    content,
    actors,
    actorsByRole: new Map(actors.map((a) => [a.role, a])),
    vehicles,
    vehiclesById: new Map(vehicles.map((v) => [v.id, v])),
    override,
    areas,
    areasById,
    areaOf,
    positions,
    drafts,
    eligibility,
    procedure,
    sources,
    claims,
    checkedOn: verified.length ? verified[verified.length - 1]! : null,
    today: options.today ?? null,
    optionNotes,
    cellIndex: buildCellIndex(positions.values()),
  };
}
