/**
 * Schema checks for the political layer's three files, each on its own, so a guard test can check a
 * teammate's file the moment it exists. Cross-file checks (fact ids, source ids, claim ids, coverage)
 * live in compilePolitics. Every function returns every problem found.
 */
import {
  ELIGIBILITY_STATUSES,
  EVIDENCE,
  FITS,
  GATES,
  RATINGS,
  REASON_TEMPLATES,
  ROLES,
  SCOPES,
  STANCES,
  STANDINGS,
  TRADE_BASES,
  VEHICLES,
  type PoliticsCopy,
  type ReasonTemplate,
} from './politics-types';
import { PLACEHOLDER, placeholders } from './template';
import { DATE_PATTERN, FULL_DATE_PATTERN, ID_PATTERN, isFiniteNumber, isNonEmptyString, isObject, Problems } from './validation';

/** Party codes: "D", "R", "I". */
export const PARTY_PATTERN = /^[A-Z][A-Za-z]{0,3}$/;

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);
const listOf = (list: readonly string[]) => list.join(', ');

function checkSource(where: string, value: unknown, problems: Problems) {
  if (!isObject(value)) return problems.add(`${where} must be { sourceId, locator? }`);
  if (!isNonEmptyString(value.sourceId)) problems.add(`${where}.sourceId must be a non-empty string`);
  if (value.locator !== undefined && !isNonEmptyString(value.locator)) problems.add(`${where}.locator must be a non-empty string`);
  if (value.url !== undefined && !isNonEmptyString(value.url)) problems.add(`${where}.url must be a non-empty string`);
}

function checkDated(where: string, value: Record<string, unknown>, problems: Problems) {
  if (typeof value.asOf !== 'string' || !DATE_PATTERN.test(value.asOf)) problems.add(`${where}.asOf must be a date (2026, 2026-12 or 2026-12-10)`);
  checkSource(`${where}.source`, value.source, problems);
}

// ---- positions.json ---------------------------------------------------------------------------------

export function validatePositions(raw: unknown): string[] {
  const problems = new Problems();
  if (!isObject(raw)) return ['positions: must be { "areas": {...}, "positions": [...] }'];

  const areaIds = new Set<string>();
  const areaOfFact = new Map<string, string>();
  if (!isObject(raw.areas)) problems.add('positions.areas must be an object: area id → [fact ids]');
  else {
    for (const [areaId, factIds] of Object.entries(raw.areas)) {
      const where = `positions.areas["${areaId}"]`;
      if (!ID_PATTERN.test(areaId)) problems.add(`${where}: area id must match ${ID_PATTERN}`);
      areaIds.add(areaId);
      if (!Array.isArray(factIds) || factIds.length === 0) {
        problems.add(`${where} must be a non-empty array of fact ids`);
        continue;
      }
      for (const factId of factIds) {
        if (!isNonEmptyString(factId)) problems.add(`${where}: ${JSON.stringify(factId)} is not a fact id`);
        else if (areaOfFact.has(factId)) problems.add(`${where}: fact "${factId}" is already in area "${areaOfFact.get(factId)}" (every fact belongs to exactly one area)`);
        else areaOfFact.set(factId, areaId);
      }
    }
  }

  if (!Array.isArray(raw.positions)) {
    problems.add('positions.positions must be an array');
    return problems.list;
  }
  const ids = new Set<string>();
  /** "role|target|scoped" → record id, for the one-record-per-cell rule. */
  const cells = new Map<string, string>();
  raw.positions.forEach((rec, i) => {
    const where = `positions[${i}]`;
    if (!isObject(rec)) return problems.add(`${where} must be an object`);
    const label = `${where} (${String(rec.id)})`;
    if (typeof rec.id !== 'string' || !ID_PATTERN.test(rec.id)) problems.add(`${where}: id ${JSON.stringify(rec.id)} must match ${ID_PATTERN}`);
    else if (ids.has(rec.id)) problems.add(`${label}: duplicate position id`);
    else ids.add(rec.id);

    if (!oneOf(ROLES, rec.actor)) problems.add(`${label}: "actor" must be a role (${listOf(ROLES)})`);
    if (!oneOf(STANCES, rec.stance)) problems.add(`${label}: "stance" must be one of ${listOf(STANCES)}`);
    if (!oneOf(EVIDENCE, rec.evidence)) problems.add(`${label}: "evidence" must be one of ${listOf(EVIDENCE)}`);
    if (!oneOf(FITS, rec.fit)) problems.add(`${label}: "fit" must be one of ${listOf(FITS)}`);
    if (rec.scope !== undefined && !oneOf(SCOPES, rec.scope)) problems.add(`${label}: "scope" must be one of ${listOf(SCOPES)}`);

    // What it covers.
    const targets: string[] = [];
    const applies = rec.appliesTo;
    if (!isObject(applies) || (applies.area === undefined) === (applies.factIds === undefined)) {
      problems.add(`${label}: "appliesTo" must be { "area": <id> } or { "factIds": [...] }`);
    } else if (applies.area !== undefined) {
      if (typeof applies.area !== 'string' || !areaIds.has(applies.area)) problems.add(`${label}: appliesTo.area ${JSON.stringify(applies.area)} is not in positions.areas`);
      else targets.push(`area:${applies.area}`);
    } else if (!Array.isArray(applies.factIds) || applies.factIds.length === 0 || !applies.factIds.every(isNonEmptyString)) {
      problems.add(`${label}: appliesTo.factIds must be a non-empty array of fact ids`);
    } else {
      if (new Set(applies.factIds).size !== applies.factIds.length) problems.add(`${label}: appliesTo.factIds lists a fact twice`);
      for (const f of applies.factIds as string[]) targets.push(`fact:${f}`);
    }
    if (oneOf(ROLES, rec.actor)) {
      for (const target of targets) {
        const key = `${rec.actor}|${target}|${rec.scope ? 'scoped' : 'unscoped'}`;
        const other = cells.get(key);
        if (other) problems.add(`${label}: ${rec.actor} already has ${rec.scope ? 'a scoped' : 'an unscoped'} record for ${target.replace(':', ' ')} ("${other}")`);
        else cells.set(key, String(rec.id));
      }
    }

    // Evidence and sourcing (§4.1).
    if (rec.quote !== undefined && !isNonEmptyString(rec.quote)) problems.add(`${label}: "quote" must be a non-empty string`);
    if (rec.rationale !== undefined && !isNonEmptyString(rec.rationale)) problems.add(`${label}: "rationale" must be a non-empty string`);
    if (rec.evidence === 'inferred') {
      if (rec.rationale === undefined) problems.add(`${label}: inferred evidence needs a "rationale" (our read)`);
      if (rec.stance === 'rules-out') problems.add(`${label}: an inferred stance is capped at "opposes"; "rules-out" needs formal evidence or repeated official statements`);
    } else if (rec.quote === undefined) {
      problems.add(`${label}: ${String(rec.evidence)} evidence needs a verbatim "quote"`);
    }
    checkSource(`${label}.source`, rec.source, problems);
    const extra = rec.additionalSources;
    if (extra !== undefined && !Array.isArray(extra)) problems.add(`${label}: "additionalSources" must be an array`);
    const extraCount = Array.isArray(extra) ? extra.length : 0;
    if (Array.isArray(extra)) extra.forEach((s, j) => checkSource(`${label}.additionalSources[${j}]`, s, problems));
    if (rec.evidence === 'reported' && extraCount < 1) problems.add(`${label}: reported evidence needs a second outlet in "additionalSources"`);
    if (rec.stance === 'rules-out' && rec.evidence !== 'inferred' && rec.evidence !== 'formal' && !(rec.evidence === 'official' && extraCount >= 1)) {
      problems.add(`${label}: "rules-out" needs formal evidence, or official evidence repeated (a second statement in "additionalSources")`);
    }

    // Dates and review.
    if (typeof rec.asOf !== 'string' || !DATE_PATTERN.test(rec.asOf)) problems.add(`${label}: "asOf" must be the statement's date`);
    if (typeof rec.verifiedOn !== 'string' || !FULL_DATE_PATTERN.test(rec.verifiedOn)) problems.add(`${label}: "verifiedOn" must be a full date (YYYY-MM-DD)`);
    else if (typeof rec.asOf === 'string' && DATE_PATTERN.test(rec.asOf) && rec.verifiedOn < rec.asOf) problems.add(`${label}: "verifiedOn" is before "asOf"`);
    if (!Array.isArray(rec.reviewers) || !rec.reviewers.every(isNonEmptyString)) problems.add(`${label}: "reviewers" must be an array of names (two to ship)`);
    else if (new Set(rec.reviewers).size !== rec.reviewers.length) problems.add(`${label}: "reviewers" names someone twice`);
    if (rec.notes !== undefined && typeof rec.notes !== 'string') problems.add(`${label}: "notes" must be a string`);
    if (rec.researchNotes !== undefined && !isNonEmptyString(rec.researchNotes)) problems.add(`${label}: "researchNotes" must be a non-empty string`);
  });
  return problems.list;
}

// ---- procedure.json ---------------------------------------------------------------------------------

function checkChamber(name: 'house' | 'senate', raw: unknown, problems: Problems) {
  const where = `procedure.${name}`;
  if (!isObject(raw)) return problems.add(`${where} must be an object`);
  checkDated(where, raw, problems);
  if (!Number.isInteger(raw.size) || (raw.size as number) <= 0) problems.add(`${where}.size must be a positive whole number`);
  const caucuses = new Map<string, number>();
  let filled = 0;
  if (!Array.isArray(raw.seats) || raw.seats.length === 0) problems.add(`${where}.seats must be a non-empty array`);
  else {
    const parties = new Set<string>();
    raw.seats.forEach((s, i) => {
      const w = `${where}.seats[${i}]`;
      if (!isObject(s)) return problems.add(`${w} must be { party, seats, caucusesWith? }`);
      if (typeof s.party !== 'string' || !PARTY_PATTERN.test(s.party)) return problems.add(`${w}.party must be a party code like "D"`);
      if (parties.has(s.party)) problems.add(`${w}: party "${s.party}" is listed twice`);
      parties.add(s.party);
      if (!Number.isInteger(s.seats) || (s.seats as number) < 0) return problems.add(`${w}.seats must be a whole number ≥ 0`);
      if (s.caucusesWith !== undefined && (typeof s.caucusesWith !== 'string' || !PARTY_PATTERN.test(s.caucusesWith))) problems.add(`${w}.caucusesWith must be a party code`);
      const caucus = typeof s.caucusesWith === 'string' ? s.caucusesWith : s.party;
      caucuses.set(caucus, (caucuses.get(caucus) ?? 0) + (s.seats as number));
      filled += s.seats as number;
    });
    if (caucuses.size !== 2) problems.add(`${where}: needs exactly two caucuses (found ${[...caucuses.keys()].join(', ') || 'none'})`);
  }
  if (!Array.isArray(raw.vacancies)) problems.add(`${where}.vacancies must be an array (empty when every seat is filled)`);
  else {
    raw.vacancies.forEach((v, i) => {
      const w = `${where}.vacancies[${i}]`;
      if (!isObject(v)) return problems.add(`${w} must be { seat, lastHeldBy, since, source }`);
      if (!isNonEmptyString(v.seat)) problems.add(`${w}.seat must be a non-empty string`);
      if (typeof v.lastHeldBy !== 'string' || !PARTY_PATTERN.test(v.lastHeldBy)) problems.add(`${w}.lastHeldBy must be a party code`);
      if (typeof v.since !== 'string' || !DATE_PATTERN.test(v.since)) problems.add(`${w}.since must be a date`);
      checkSource(`${w}.source`, v.source, problems);
    });
    if (Number.isInteger(raw.size) && caucuses.size > 0 && filled + raw.vacancies.length !== raw.size) {
      problems.add(`${where}: seats (${filled}) plus vacancies (${raw.vacancies.length}) must equal size (${String(raw.size)})`);
    }
  }
  if (typeof raw.majority !== 'string' || !caucuses.has(raw.majority)) problems.add(`${where}.majority must be one of the chamber's caucuses`);
  else if (caucuses.size === 2) {
    const [other] = [...caucuses.keys()].filter((c) => c !== raw.majority);
    if (caucuses.get(raw.majority)! < caucuses.get(other!)!) problems.add(`${where}.majority "${raw.majority}" holds fewer seats than "${other}"`);
  }
}

export function validateProcedure(raw: unknown): string[] {
  const problems = new Problems();
  if (!isObject(raw)) return ['procedure: must be an object'];
  checkChamber('house', raw.house, problems);
  checkChamber('senate', raw.senate, problems);
  for (const key of ['president', 'vicePresident'] as const) {
    const v = raw[key];
    if (!isObject(v)) problems.add(`procedure.${key} must be { party, asOf, source }`);
    else {
      if (typeof v.party !== 'string' || !PARTY_PATTERN.test(v.party)) problems.add(`procedure.${key}.party must be a party code`);
      checkDated(`procedure.${key}`, v, problems);
    }
  }
  for (const [key, flag] of [['filibuster', 'inEffect'], ['budgetResolution', 'adopted']] as const) {
    const v = raw[key];
    if (!isObject(v)) problems.add(`procedure.${key} must be { ${flag}, asOf, source }`);
    else {
      if (typeof v[flag] !== 'boolean') problems.add(`procedure.${key}.${flag} must be true or false`);
      checkDated(`procedure.${key}`, v, problems);
    }
  }
  if (!isObject(raw.rules)) problems.add('procedure.rules must be { cloture, override } citations');
  else for (const key of ['cloture', 'override'] as const) checkSource(`procedure.rules.${key}`, raw.rules[key], problems);

  if (!isObject(raw.vehicles)) problems.add(`procedure.vehicles must be keyed by vehicle (${listOf(VEHICLES)})`);
  else {
    for (const v of VEHICLES) {
      const rule = raw.vehicles[v];
      if (!isObject(rule)) {
        problems.add(`procedure.vehicles["${v}"] is missing`);
        continue;
      }
      if (rule.senate !== 'cloture' && rule.senate !== 'majority') problems.add(`procedure.vehicles["${v}"].senate must be "cloture" or "majority"`);
      if (!Array.isArray(rule.citations) || rule.citations.length === 0) problems.add(`procedure.vehicles["${v}"].citations must cite the rule`);
      else rule.citations.forEach((c, i) => checkSource(`procedure.vehicles["${v}"].citations[${i}]`, c, problems));
    }
    for (const key of Object.keys(raw.vehicles)) if (!oneOf(VEHICLES, key)) problems.add(`procedure.vehicles: unknown vehicle "${key}"`);
  }

  if (!Array.isArray(raw.eligibility)) problems.add('procedure.eligibility must be an array of tagging rules');
  else {
    const ids = new Set<string>();
    const covered = new Map<string, string>();
    raw.eligibility.forEach((rule, i) => {
      const where = `procedure.eligibility[${i}]`;
      if (!isObject(rule)) return problems.add(`${where} must be an object`);
      const label = `${where} (${String(rule.id)})`;
      if (typeof rule.id !== 'string' || !ID_PATTERN.test(rule.id)) problems.add(`${where}: id must match ${ID_PATTERN}`);
      else if (ids.has(rule.id)) problems.add(`${label}: duplicate rule id`);
      else ids.add(rule.id);
      if (!oneOf(VEHICLES, rule.vehicle)) problems.add(`${label}: "vehicle" must be one of ${listOf(VEHICLES)}`);
      if (!oneOf(ELIGIBILITY_STATUSES, rule.status)) problems.add(`${label}: "status" must be one of ${listOf(ELIGIBILITY_STATUSES)}`);
      if (rule.status !== 'eligible' && rule.source === undefined) problems.add(`${label}: a ${String(rule.status)} tag needs a "source" (the rule or ruling)`);
      if (rule.source !== undefined) checkSource(`${label}.source`, rule.source, problems);
      if (rule.notes !== undefined && typeof rule.notes !== 'string') problems.add(`${label}: "notes" must be a string`);
      if (!Array.isArray(rule.factIds) || rule.factIds.length === 0 || !rule.factIds.every(isNonEmptyString)) {
        return problems.add(`${label}: "factIds" must be a non-empty array of fact ids`);
      }
      for (const f of rule.factIds as string[]) {
        const key = `${f}|${String(rule.vehicle)}`;
        const other = covered.get(key);
        if (other) problems.add(`${label}: fact "${f}" on ${String(rule.vehicle)} is already tagged by "${other}"`);
        else covered.set(key, String(rule.id));
      }
    });
  }
  return problems.list;
}

// ---- politics-2026.json -----------------------------------------------------------------------------

/** What each reason template is given, and of what type (forms such as `.adjective` depend on it). */
export type ParamKind = 'number' | 'options' | 'areas' | 'actor' | 'party' | 'chamber' | 'vehicle' | 'rating' | 'date';
export const TEMPLATE_PARAMS: Record<ReasonTemplate, Record<string, ParamKind>> = {
  ineligible: { vehicle: 'vehicle', options: 'options' },
  contested: { vehicle: 'vehicle', options: 'options' },
  'threshold-majority': { chamber: 'chamber', threshold: 'number', majorityParty: 'party', majoritySeats: 'number' },
  'threshold-minority': { chamber: 'chamber', threshold: 'number', majorityParty: 'party', majoritySeats: 'number', need: 'number', minorityParty: 'party' },
  'threshold-unreachable': { chamber: 'chamber', threshold: 'number', majorityParty: 'party', majoritySeats: 'number', minorityParty: 'party', minoritySeats: 'number' },
  'president-signs': {},
  override: {
    houseThreshold: 'number',
    houseNeed: 'number',
    houseMinority: 'party',
    senateThreshold: 'number',
    senateNeed: 'number',
    senateMinority: 'party',
    cap: 'rating',
  },
  'standing-ruled-out': { actor: 'actor', options: 'options' },
  'standing-opposed': { actor: 'actor', options: 'options', areas: 'areas' },
  'standing-offset': { actor: 'actor', areas: 'areas', options: 'options' },
  'standing-divided': { actor: 'actor', options: 'options' },
  'standing-no-position': { actor: 'actor', options: 'options' },
  asks: { actor: 'actor', options: 'options' },
};

/** Forms a placeholder may ask for, per param kind: `{party.adjective}`. The first is the default. */
export const PARAM_FORMS: Partial<Record<ParamKind, readonly string[]>> = {
  party: ['plural', 'adjective', 'short'],
  vehicle: ['name', 'short'],
  rating: ['label', 'short'],
  actor: ['label', 'inline'],
  date: ['full', 'short'],
};

/** Placeholders each copy string may use (plain strings; filled by the describe* helpers). */
export const COPY_PARAMS: Record<keyof PoliticsCopy, readonly string[]> = {
  viewBudget: [],
  viewLaw: [],
  entryLink: [],
  betaLabel: [],
  gateBill: [],
  gateNotReached: [],
  ratingBasis: ['rating', 'basis'],
  removeIneligible: ['count'],
  removeIneligibleOne: [],
  removeIneligibleName: ['vehicle'],
  removedNotice: ['count', 'vehicle'],
  removedNoticeOne: ['vehicle'],
  switchVehicle: ['vehicle'],
  positionsAsOf: ['date'],
  lastConfirmed: ['date'],
  onItsOwn: ['rating'],
  optionAloneFooter: [],
  stanceNoneFound: [],
  notOnVehicle: ['vehicle'],
  rideTag: ['vehicle'],
  vehicleLabel: [],
  debriefTitle: [],
  debriefVerdict: ['rating', 'vehicle'],
  debriefWhy: [],
  debriefOverlap: [],
  overlapCaption: [],
  overlapEmpty: ['vehicle'],
  overlapLeftOut: ['count'],
  overlapLeftOutOne: [],
  emptyPlan: [],
  positionsRange: ['from', 'to'],
  balanceKey: [],
  balanceKeyRuledOut: [],
  ledgerTitle: [],
  asksExplained: [],
  ledgerOpposed: ['areas'],
  ledgerWanted: ['options'],
  ledgerShortfall: ['count'],
  ledgerShortfallOne: [],
  ledgerSettled: [],
  ledgerRulesOut: ['actor', 'options'],
  ledgerOffset: ['rating'],
  ledgerDivided: ['count', 'rating'],
  ledgerSuggest: [],
  keyLabel: [],
  ledgerReopens: [],
  ledgerEffect: ['actor', 'what'],
  ledgerHeldVehicle: ['options', 'vehicle', 'carrier'],
  ledgerHeldReplace: ['options', 'replaced'],
  ledgerHeldUndercut: ['options'],
  ledgerHeldNone: ['actor'],
  ledgerHeldAllIn: ['actor'],
  ledgerNotNeeded: ['actor', 'chamber', 'vehicle'],
  ledgerScope: ['vehicle', 'count', 'total'],
  askCovered: [],
  askInPlan: [],
  balanceTitle: [],
  balanceLabel: ['party', 'count'],
  balanceLabelOne: ['party'],
  balanceSplit: ['total', 'parts'],
  balanceSplitPart: ['where', 'count'],
  balanceSettled: ['party'],
  wantedBy: [],
  wantedFilter: [],
  filterAll: [],
  filterEmpty: ['actor'],
  filterShowAll: [],
  seatCaption: [],
  seatThreshold: ['count'],
  debriefTake: [],
  concessionOne: ['party', 'areas'],
  concessionBoth: ['areas'],
  concessionAsks: ['party', 'asks'],
  concessionAdded: ['near', 'nearYear', 'long', 'longYear'],
  debriefWhen: [],
  noWindow: ['area'],
  tableTitle: [],
  tableArea: [],
  tableOverride: ['option'],
  tableIntro: [],
  tableStale: ['days', 'near'],
  methodTitle: [],
  methodNote: [],
  methodVehicles: [],
  methodCanCarry: [],
  methodOverride: ['house', 'senate'],
  methodRatings: [],
  shareWhole: [],
  sharePart: [],
  methodTrade: [],
  methodTradeBases: [],
  methodEvidence: [],
  methodCoverage: [],
  coverageNoPosition: ['share'],
  coverageDifference: ['diff', 'tolerance'],
};

function checkTemplate(where: string, text: unknown, allowed: Record<string, ParamKind>, problems: Problems) {
  if (!isNonEmptyString(text)) return problems.add(`${where} must be a non-empty string`);
  for (const { name, form } of placeholders(text)) {
    const kind = allowed[name];
    if (!kind) problems.add(`${where}: unknown placeholder {${name}} (allowed: ${Object.keys(allowed).join(', ') || 'none'})`);
    else if (form !== undefined && !(PARAM_FORMS[kind] ?? []).includes(form)) problems.add(`${where}: {${name}.${form}} is not a form of a ${kind} param`);
  }
  const stray = text.replace(PLACEHOLDER, '');
  if (/[{}]/.test(stray)) problems.add(`${where}: has a stray brace`);
}

function checkLabels(where: string, raw: unknown, keys: readonly string[], problems: Problems, shape: 'string' | readonly string[] = 'string') {
  if (!isObject(raw)) return problems.add(`${where} must be an object keyed by ${listOf(keys)}`);
  for (const key of keys) {
    const v = raw[key];
    if (shape === 'string') {
      if (!isNonEmptyString(v)) problems.add(`${where}["${key}"] must be a non-empty string`);
    } else if (!isObject(v) || !shape.every((f) => isNonEmptyString(v[f]))) {
      problems.add(`${where}["${key}"] must be { ${shape.join(', ')} }`);
    }
  }
  for (const key of Object.keys(raw)) if (!keys.includes(key)) problems.add(`${where}: unknown key "${key}"`);
}

export function validatePoliticsContent(raw: unknown): string[] {
  const problems = new Problems();
  if (!isObject(raw)) return ['content: must be an object'];
  if (!isNonEmptyString(raw.id)) problems.add('content.id must be a non-empty string');

  if (!isObject(raw.parties) || Object.keys(raw.parties).length < 2) problems.add('content.parties must label at least two parties');
  else {
    for (const [code, labels] of Object.entries(raw.parties)) {
      if (!PARTY_PATTERN.test(code)) problems.add(`content.parties: "${code}" is not a party code`);
      if (!isObject(labels) || !['plural', 'adjective', 'short'].every((f) => isNonEmptyString(labels[f]))) problems.add(`content.parties["${code}"] must be { plural, adjective, short }`);
    }
  }
  checkLabels('content.chambers', raw.chambers, ['house', 'senate'], problems);
  if (raw.actorInlineLabels !== undefined) {
    if (!isObject(raw.actorInlineLabels)) problems.add('content.actorInlineLabels must map roles to labels');
    else
      for (const [role, label] of Object.entries(raw.actorInlineLabels)) {
        if (!(ROLES as readonly string[]).includes(role)) problems.add(`content.actorInlineLabels: "${role}" is not a role`);
        else if (!isNonEmptyString(label)) problems.add(`content.actorInlineLabels["${role}"] must be a non-empty string`);
        else checkTemplate(`content.actorInlineLabels["${role}"]`, label, { party: 'party', chamber: 'chamber' }, problems);
      }
  }
  for (const key of ['actorLabels', 'actorShortLabels'] as const) {
    checkLabels(`content.${key}`, raw[key], ROLES, problems);
    if (isObject(raw[key])) for (const role of ROLES) checkTemplate(`content.${key}["${role}"]`, raw[key][role], { party: 'party', chamber: 'chamber' }, problems);
  }

  if (!Array.isArray(raw.vehicles)) problems.add(`content.vehicles must list ${listOf(VEHICLES)} in table order`);
  else {
    const seen = new Set<string>();
    raw.vehicles.forEach((v, i) => {
      const where = `content.vehicles[${i}]`;
      if (!isObject(v)) return problems.add(`${where} must be an object`);
      if (!oneOf(VEHICLES, v.id)) problems.add(`${where}.id must be one of ${listOf(VEHICLES)}`);
      else if (seen.has(v.id)) problems.add(`${where}: vehicle "${v.id}" is listed twice`);
      else seen.add(v.id);
      if (v.deadline !== undefined && !isNonEmptyString(v.deadline)) problems.add(`${where}.deadline must be a claim id`);
      const allowed: Record<string, ParamKind> = v.deadline !== undefined ? { deadline: 'date' } : {};
      for (const f of ['name', 'short', 'description', 'canCarry'] as const) checkTemplate(`${where}.${f}`, v[f], allowed, problems);
      if (v.note !== undefined) checkTemplate(`${where}.note`, v.note, allowed, problems);
    });
    for (const v of VEHICLES) if (!seen.has(v)) problems.add(`content.vehicles is missing "${v}"`);
  }
  if (!isNonEmptyString(raw.bestAvailable)) problems.add('content.bestAvailable must be a non-empty string');

  if (!isObject(raw.areas)) problems.add('content.areas must be an object: area id → { label }');
  else
    for (const [id, a] of Object.entries(raw.areas)) {
      if (!isObject(a) || !isNonEmptyString(a.label)) problems.add(`content.areas["${id}"] must be { label, inline? }`);
      else if (a.inline !== undefined && !isNonEmptyString(a.inline)) problems.add(`content.areas["${id}"].inline must be a non-empty string`);
    }

  checkLabels('content.stances', raw.stances, STANCES, problems, ['label', 'glyph']);
  checkLabels('content.evidence', raw.evidence, EVIDENCE, problems);
  checkLabels('content.evidenceShort', raw.evidenceShort, EVIDENCE, problems);
  checkLabels('content.fits', raw.fits, FITS, problems);
  checkLabels('content.standings', raw.standings, STANDINGS, problems);
  checkLabels('content.ratings', raw.ratings, RATINGS, problems, ['label', 'short']);
  checkLabels('content.tradeBases', raw.tradeBases, TRADE_BASES, problems);
  checkLabels('content.gateLabels', raw.gateLabels, GATES, problems);
  if (isObject(raw.gateLabels)) for (const g of GATES) checkTemplate(`content.gateLabels["${g}"]`, raw.gateLabels[g], { threshold: 'number' }, problems);
  checkLabels('content.eligibility', raw.eligibility, ELIGIBILITY_STATUSES, problems);

  const rules = raw.rules;
  if (!isObject(rules)) problems.add('content.rules must hold the rating tables');
  else {
    if (!isObject(rules.gate)) problems.add('content.rules.gate must be { whole, part }');
    else {
      for (const share of ['whole', 'part'] as const) {
        const table = rules.gate[share];
        if (!isObject(table)) {
          problems.add(`content.rules.gate.${share} must map each standing to a rating`);
          continue;
        }
        for (const s of STANDINGS) if (!oneOf(RATINGS, table[s])) problems.add(`content.rules.gate.${share}["${s}"] must be one of ${listOf(RATINGS)}`);
      }
    }
    for (const key of ['overrideCap', 'contestedCap', 'ineligible', 'overlapFloor'] as const) {
      if (!oneOf(RATINGS, rules[key])) problems.add(`content.rules.${key} must be one of ${listOf(RATINGS)}`);
    }
  }

  if (!isObject(raw.reasons)) problems.add('content.reasons must hold a template per reason');
  else {
    for (const t of REASON_TEMPLATES) checkTemplate(`content.reasons["${t}"]`, raw.reasons[t], TEMPLATE_PARAMS[t], problems);
    for (const key of Object.keys(raw.reasons)) if (!oneOf(REASON_TEMPLATES, key)) problems.add(`content.reasons: unknown template "${key}"`);
  }

  if (!Array.isArray(raw.windows)) problems.add('content.windows must be an array, in date order');
  else {
    const ids = new Set<string>();
    const areas = isObject(raw.areas) ? raw.areas : {};
    raw.windows.forEach((w, i) => {
      const where = `content.windows[${i}]`;
      if (!isObject(w)) return problems.add(`${where} must be an object`);
      if (typeof w.id !== 'string' || !ID_PATTERN.test(w.id)) problems.add(`${where}.id must match ${ID_PATTERN}`);
      else if (ids.has(w.id)) problems.add(`${where}: duplicate window id "${w.id}"`);
      else ids.add(w.id);
      if (!isNonEmptyString(w.claim)) problems.add(`${where}.claim must be a claim id in data/facts/context.json`);
      if (!isNonEmptyString(w.text)) problems.add(`${where}.text must be a non-empty string`);
      if (!Array.isArray(w.areas) || w.areas.length === 0) problems.add(`${where}.areas must be a non-empty array of area ids`);
      else for (const a of w.areas) if (typeof a !== 'string' || !(a in areas)) problems.add(`${where}.areas: "${String(a)}" is not in content.areas`);
    });
  }

  if (raw.optionNotes !== undefined) {
    if (!Array.isArray(raw.optionNotes)) problems.add('content.optionNotes must be an array of { id, factIds, text }');
    else {
      const seen = new Set<string>();
      raw.optionNotes.forEach((n, i) => {
        const where = `content.optionNotes[${i}]`;
        if (!isObject(n)) return problems.add(`${where} must be { id, factIds, text }`);
        if (!isNonEmptyString(n.id) || !/^[a-z0-9-]+$/.test(n.id)) problems.add(`${where}.id must be lowercase letters, digits and hyphens`);
        else if (seen.has(n.id)) problems.add(`${where}: duplicate id "${n.id}"`);
        else seen.add(n.id);
        if (!Array.isArray(n.factIds) || n.factIds.length === 0 || !n.factIds.every(isNonEmptyString)) problems.add(`${where}.factIds must be a non-empty array of fact ids`);
        if (!isNonEmptyString(n.text)) problems.add(`${where}.text must be a non-empty string`);
        if (!isObject(n.claims)) problems.add(`${where}.claims must map each fact id to the context.json claim ids that back it`);
        else if (Array.isArray(n.factIds)) {
          for (const f of n.factIds) {
            const c = n.claims[f as string];
            if (!Array.isArray(c) || c.length === 0 || !c.every(isNonEmptyString)) problems.add(`${where}.claims["${String(f)}"] must list at least one claim id`);
          }
          for (const f of Object.keys(n.claims)) if (!n.factIds.includes(f)) problems.add(`${where}.claims: "${f}" is not in factIds`);
        }
      });
    }
  }

  if (!isObject(raw.copy)) problems.add('content.copy must be an object');
  else {
    for (const [key, allowed] of Object.entries(COPY_PARAMS)) {
      checkTemplate(`content.copy.${key}`, raw.copy[key], Object.fromEntries(allowed.map((a) => [a, a === 'rating' ? 'rating' : a === 'vehicle' ? 'vehicle' : 'number'])), problems);
    }
    for (const key of Object.keys(raw.copy)) if (!(key in COPY_PARAMS)) problems.add(`content.copy: unknown key "${key}"`);
  }

  const st = raw.staleness;
  if (!isObject(st)) problems.add('content.staleness must be { days, nearDeadlineDays, deadlineWithinDays, deadlines }');
  else {
    for (const key of ['days', 'nearDeadlineDays', 'deadlineWithinDays'] as const) {
      if (!Number.isInteger(st[key]) || (st[key] as number) <= 0) problems.add(`content.staleness.${key} must be a positive whole number of days`);
    }
    if (!Array.isArray(st.deadlines) || !st.deadlines.every(isNonEmptyString)) problems.add('content.staleness.deadlines must be an array of claim ids');
  }
  const cov = raw.coverage;
  if (!isObject(cov) || !isFiniteNumber(cov.tolerance) || cov.tolerance < 0 || cov.tolerance > 1) problems.add('content.coverage.tolerance must be a share from 0 to 1');
  else if (cov.documentedReason !== undefined && !isNonEmptyString(cov.documentedReason)) problems.add('content.coverage.documentedReason must be a non-empty string');
  if (!Array.isArray(raw.bannedWords) || raw.bannedWords.length === 0 || !raw.bannedWords.every(isNonEmptyString)) problems.add('content.bannedWords must be a non-empty array of words');
  return problems.list;
}

// ---- Vocabulary lint (§4.6) ---------------------------------------------------------------------------

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The banned words or phrases that appear in `text` (case-insensitive, whole words). */
export function bannedWordsIn(text: string, banned: readonly string[]): string[] {
  return banned.filter((word) => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(word)}($|[^\\p{L}\\p{N}])`, 'iu').test(text));
}

/** Every player-facing string in the content file, with a path for error messages. */
export function contentStrings(raw: unknown, path = 'content'): Array<{ path: string; text: string }> {
  if (typeof raw === 'string') return [{ path, text: raw }];
  if (Array.isArray(raw)) return raw.flatMap((v, i) => contentStrings(v, `${path}[${i}]`));
  if (isObject(raw)) {
    return Object.entries(raw)
      .filter(([k]) => k !== 'bannedWords' && k !== '$comment')
      .flatMap(([k, v]) => contentStrings(v, `${path}.${k}`));
  }
  return [];
}
