/**
 * Facts layer (docs/05): where numbers come from (the source manifest) and what is true (baseline
 * series, option effects, dated claims). No player-facing wording lives here.
 */
import type { Kind } from './types';
import { DATE_PATTERN, ID_PATTERN, isFiniteNumber, isNonEmptyString, isObject, Problems, YEAR_PATTERN } from './validation';

/** Amount per fiscal year; null marks a year with no published or estimated value. */
export type Series = Record<string, number | null>;

// ---- Sources: data/sources/manifest.json --------------------------------------------------------

export interface SourceEntry {
  id: string;
  title: string;
  publisher: string;
  /** Publication date: "2026", "2026-12" or "2026-12-10". */
  date: string;
  /** Where to find it (a page or a file). */
  url: string | null;
  /** A Wayback `id_` link to the exact archived copy, or null if none exists. */
  archiveUrl: string | null;
  /** SHA-256 of the local copy, for documents we keep in .scratches/. */
  sha256: string | null;
  /** When the local copy was downloaded. */
  retrieved: string | null;
  /** Expected local filename (under .scratches/), or null for web pages we don't keep. */
  filename: string | null;
  /** The entry this file belongs to, e.g. a spreadsheet that accompanies a report. */
  partOf?: string;
}

export interface Manifest {
  sources: SourceEntry[];
}

// ---- Facts: data/facts/*.json ---------------------------------------------------------------------

/** A citation: which source, where in it, and optionally a deep link. */
export interface FactSource {
  sourceId: string;
  /** e.g. a CBO option number, or "sheet 'Mandatory', row 14". */
  locator?: string;
  /** A deep link, such as the CBO page for one option. */
  url?: string;
}

export interface BaselineSeries {
  values: Series;
  source: FactSource;
  /** How the values were derived when they aren't published as such (e.g. GDP implied from ratios). */
  method?: string;
}

export interface BaselineAdjustment {
  id: string;
  description: string;
  /** Added to the baseline deficit, per fiscal year. */
  values: Series;
  source: FactSource;
  /** How the values were derived when they aren't published as such. */
  method?: string;
}

export interface Baseline {
  /** e.g. "billions of nominal dollars". */
  unit: string;
  deficit: BaselineSeries;
  gdp: BaselineSeries;
  adjustments: BaselineAdjustment[];
}

export const CONFIDENCE_LEVELS = ['cbo-year', 'cbo-10yr-estimated-years', 'secondary', 'scaled', 'rough'] as const;
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];

export interface OptionFact {
  kind: Kind;
  taxShare?: number;
  /** Deficit effect per fiscal year (positive = deficit goes down), normally FY2027–2036. */
  values: Series;
  /** 10-year total, or null if none is published. */
  total10: number | null;
  source: FactSource;
  confidence: Confidence;
  /** How the year values were derived; required unless confidence is cbo-year. */
  method?: string;
  /** When the numbers were last checked against the source. */
  verifiedOn?: string | null;
  notes?: string;
}

export interface OptionFacts {
  /** Keyed by stable fact id. */
  options: Record<string, OptionFact>;
}

export interface ContextClaim {
  id: string;
  /** The claim, in plain words, e.g. "Government funding runs out on March 19, 2027". */
  claim: string;
  value: string | number | boolean;
  asOf: string;
  source: FactSource;
}

export interface Context {
  claims: ContextClaim[];
}

/** Everything compileDataset needs from the facts side. */
export interface Facts {
  sources: Manifest;
  baseline: Baseline;
  options: OptionFacts;
  context: Context;
}

/** The facts bundle as read from JSON, before validateFacts has checked it. */
export type RawFacts = { [K in keyof Facts]: unknown };

// ---- Validation ----------------------------------------------------------------------------------

/** How far a cbo-year fact's 10-year total may drift from the sum of its rounded year values. */
export function total10Tolerance(total10: number): number {
  return Math.max(5, Math.abs(total10) * 0.005);
}

const SHA256_PATTERN = /^[0-9a-f]{64}$/;

function checkManifest(raw: unknown, problems: Problems): Set<string> {
  const ids = new Set<string>();
  if (!isObject(raw) || !Array.isArray(raw.sources)) {
    problems.add('sources (manifest): must be { "sources": [...] }');
    return ids;
  }
  raw.sources.forEach((entry, i) => {
    const where = `sources[${i}]`;
    if (!isObject(entry)) return problems.add(`${where}: must be an object`);
    const label = `${where} (${String(entry.id)})`;
    if (typeof entry.id !== 'string' || !ID_PATTERN.test(entry.id)) problems.add(`${where}: id ${JSON.stringify(entry.id)} must match ${ID_PATTERN}`);
    else if (ids.has(entry.id)) problems.add(`${label}: duplicate source id`);
    else ids.add(entry.id);
    for (const key of ['title', 'publisher'] as const) {
      if (!isNonEmptyString(entry[key])) problems.add(`${label}: "${key}" must be a non-empty string`);
    }
    if (typeof entry.date !== 'string' || !DATE_PATTERN.test(entry.date)) problems.add(`${label}: "date" must look like 2026, 2026-12 or 2026-12-10`);
    for (const key of ['url', 'filename'] as const) {
      if (entry[key] !== null && !isNonEmptyString(entry[key])) problems.add(`${label}: "${key}" must be a string or null`);
    }
    if (entry.archiveUrl !== null && !(typeof entry.archiveUrl === 'string' && /^https:\/\/web\.archive\.org\/web\/\d{14}id_\//.test(entry.archiveUrl))) {
      problems.add(`${label}: "archiveUrl" must be a Wayback id_ link (https://web.archive.org/web/<timestamp>id_/<url>) or null`);
    }
    if (entry.sha256 !== null && !(typeof entry.sha256 === 'string' && SHA256_PATTERN.test(entry.sha256))) {
      problems.add(`${label}: "sha256" must be 64 lowercase hex characters or null`);
    }
    if (entry.retrieved !== null && !(typeof entry.retrieved === 'string' && DATE_PATTERN.test(entry.retrieved))) {
      problems.add(`${label}: "retrieved" must be a date or null`);
    }
    if (entry.filename !== null && entry.sha256 === null) problems.add(`${label}: a local file ("filename") needs its "sha256"`);
    if (entry.partOf !== undefined && typeof entry.partOf !== 'string') problems.add(`${label}: "partOf" must be a source id`);
  });
  raw.sources.forEach((entry, i) => {
    if (isObject(entry) && typeof entry.partOf === 'string' && !ids.has(entry.partOf)) {
      problems.add(`sources[${i}] (${String(entry.id)}): "partOf" names unknown source "${entry.partOf}"`);
    }
  });
  return ids;
}

function checkSourceRef(where: string, value: unknown, sourceIds: Set<string>, problems: Problems) {
  if (!isObject(value)) return problems.add(`${where}: "source" must be { sourceId, locator?, url? }`);
  if (typeof value.sourceId !== 'string') problems.add(`${where}: "source.sourceId" must be a string`);
  else if (!sourceIds.has(value.sourceId)) problems.add(`${where}: source "${value.sourceId}" is not in data/sources/manifest.json`);
  if (value.locator !== undefined && !isNonEmptyString(value.locator)) problems.add(`${where}: "source.locator" must be a non-empty string`);
  if (value.url !== undefined && !isNonEmptyString(value.url)) problems.add(`${where}: "source.url" must be a non-empty string`);
}

function checkSeries(where: string, value: unknown, problems: Problems, { allowNull }: { allowNull: boolean }) {
  if (!isObject(value)) return problems.add(`${where}: must be an object keyed by fiscal year`);
  for (const [year, amount] of Object.entries(value)) {
    if (!YEAR_PATTERN.test(year)) problems.add(`${where}: key "${year}" is not a fiscal year`);
    else if (amount === null && allowNull) continue;
    else if (!isFiniteNumber(amount)) problems.add(`${where}["${year}"] must be a number${allowNull ? ' or null' : ''}`);
  }
}

function checkBaseline(raw: unknown, sourceIds: Set<string>, problems: Problems) {
  if (!isObject(raw)) return problems.add('baseline: must be an object');
  if (!isNonEmptyString(raw.unit)) problems.add('baseline: "unit" must be a non-empty string');
  for (const key of ['deficit', 'gdp'] as const) {
    const series = raw[key];
    if (!isObject(series)) {
      problems.add(`baseline.${key}: must be { values, source }`);
      continue;
    }
    checkSeries(`baseline.${key}.values`, series.values, problems, { allowNull: true });
    checkSourceRef(`baseline.${key}`, series.source, sourceIds, problems);
    if (series.method !== undefined && !isNonEmptyString(series.method)) problems.add(`baseline.${key}: "method" must be a non-empty string`);
  }
  if (!Array.isArray(raw.adjustments)) return problems.add('baseline: "adjustments" must be an array');
  const ids = new Set<string>();
  raw.adjustments.forEach((adj, i) => {
    const where = `baseline.adjustments[${i}]`;
    if (!isObject(adj)) return problems.add(`${where}: must be an object`);
    if (typeof adj.id !== 'string' || !ID_PATTERN.test(adj.id)) problems.add(`${where}: id ${JSON.stringify(adj.id)} must match ${ID_PATTERN}`);
    else if (ids.has(adj.id)) problems.add(`${where}: duplicate adjustment id "${adj.id}"`);
    else ids.add(adj.id);
    if (!isNonEmptyString(adj.description)) problems.add(`${where}: "description" must be a non-empty string`);
    checkSeries(`${where}.values`, adj.values, problems, { allowNull: true });
    checkSourceRef(where, adj.source, sourceIds, problems);
    if (adj.method !== undefined && !isNonEmptyString(adj.method)) problems.add(`${where}: "method" must be a non-empty string`);
  });
}

function checkOptionFacts(raw: unknown, sourceIds: Set<string>, problems: Problems) {
  if (!isObject(raw) || !isObject(raw.options)) return problems.add('options (facts): must be { "options": { <fact id>: {...} } }');
  for (const [id, fact] of Object.entries(raw.options)) {
    const where = `facts.options["${id}"]`;
    if (!ID_PATTERN.test(id)) problems.add(`${where}: fact id must match ${ID_PATTERN}`);
    if (!isObject(fact)) {
      problems.add(`${where}: must be an object`);
      continue;
    }
    if (fact.kind !== 'spending' && fact.kind !== 'tax') problems.add(`${where}: "kind" must be "spending" or "tax"`);
    if (fact.taxShare !== undefined && (!isFiniteNumber(fact.taxShare) || fact.taxShare < 0 || fact.taxShare > 1)) {
      problems.add(`${where}: "taxShare" must be a number from 0 to 1`);
    }
    checkSeries(`${where}.values`, fact.values, problems, { allowNull: true });
    if (fact.total10 !== null && !isFiniteNumber(fact.total10)) problems.add(`${where}: "total10" must be a number or null`);
    checkSourceRef(where, fact.source, sourceIds, problems);
    const confidence = fact.confidence;
    if (!CONFIDENCE_LEVELS.includes(confidence as Confidence)) problems.add(`${where}: "confidence" must be one of ${CONFIDENCE_LEVELS.join(', ')}`);
    if (confidence !== 'cbo-year' && !isNonEmptyString(fact.method)) problems.add(`${where}: "method" is required when confidence is "${String(confidence)}" (say how the year values were derived)`);
    if (fact.verifiedOn !== undefined && fact.verifiedOn !== null && !(typeof fact.verifiedOn === 'string' && DATE_PATTERN.test(fact.verifiedOn))) {
      problems.add(`${where}: "verifiedOn" must be a date or null`);
    }
    if (fact.notes !== undefined && typeof fact.notes !== 'string') problems.add(`${where}: "notes" must be a string`);

    if (!isObject(fact.values)) continue;
    const amounts = Object.values(fact.values).filter(isFiniteNumber);
    // Sign sanity (catches a series entered with CBO's own sign convention). With a 10-year total,
    // the years must add up in the same direction; a timing dip in one year is fine (a cut that
    // costs money in its first year). Without one, every value must point the same way.
    const sum = amounts.reduce((a, b) => a + b, 0);
    const direction = (v: number) => (v > 0 ? 'a saving' : 'a cost');
    if (isFiniteNumber(fact.total10) && fact.total10 !== 0) {
      if (sum !== 0 && Math.sign(sum) !== Math.sign(fact.total10)) {
        problems.add(`${where}: the year values add up to ${direction(sum)} but total10 is ${direction(fact.total10)}; positive means the deficit goes down`);
      }
    } else if (new Set(amounts.filter((v) => v !== 0).map(Math.sign)).size > 1) {
      problems.add(`${where}: values mix savings and costs and there is no total10 to say which way the option goes; positive means the deficit goes down`);
    }
    // A CBO year-by-year series must add up to its 10-year total.
    if (confidence === 'cbo-year') {
      const missing = Object.entries(fact.values).filter(([, v]) => v === null).map(([y]) => y);
      if (missing.length) problems.add(`${where}: confidence "cbo-year" needs every year; missing ${missing.join(', ')}`);
      if (!isFiniteNumber(fact.total10)) problems.add(`${where}: confidence "cbo-year" needs "total10"`);
      else {
        if (Math.abs(sum - fact.total10) > total10Tolerance(fact.total10)) {
          problems.add(`${where}: year values sum to ${Math.round(sum * 10) / 10}, but total10 is ${fact.total10}`);
        }
      }
    }
  }
}

function checkContext(raw: unknown, sourceIds: Set<string>, problems: Problems) {
  if (!isObject(raw) || !Array.isArray(raw.claims)) return problems.add('context: must be { "claims": [...] }');
  const ids = new Set<string>();
  raw.claims.forEach((claim, i) => {
    const where = `context.claims[${i}]`;
    if (!isObject(claim)) return problems.add(`${where}: must be an object`);
    if (typeof claim.id !== 'string' || !ID_PATTERN.test(claim.id)) problems.add(`${where}: id ${JSON.stringify(claim.id)} must match ${ID_PATTERN}`);
    else if (ids.has(claim.id)) problems.add(`${where}: duplicate claim id "${claim.id}"`);
    else ids.add(claim.id);
    if (!isNonEmptyString(claim.claim)) problems.add(`${where}: "claim" must be a non-empty string`);
    if (!['string', 'number', 'boolean'].includes(typeof claim.value)) problems.add(`${where}: "value" must be a string, number or boolean`);
    if (typeof claim.asOf !== 'string' || !DATE_PATTERN.test(claim.asOf)) problems.add(`${where}: "asOf" must be a date`);
    checkSourceRef(where, claim.source, sourceIds, problems);
  });
}

/** Checks the whole facts bundle (manifest included) and returns every problem found. */
export function validateFacts(raw: RawFacts): string[] {
  const problems = new Problems();
  const sourceIds = checkManifest(raw.sources, problems);
  checkBaseline(raw.baseline, sourceIds, problems);
  checkOptionFacts(raw.options, sourceIds, problems);
  checkContext(raw.context, sourceIds, problems);
  return problems.list;
}

/** Checks only the source manifest. */
export function validateManifest(raw: unknown): string[] {
  const problems = new Problems();
  checkManifest(raw, problems);
  return problems.list;
}
