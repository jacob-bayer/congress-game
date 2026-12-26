/**
 * Content layer (docs/05): the game design and the words players read. Numbers come from facts;
 * content only refers to them (by fact id, source id and claim id).
 */
import { ID_PATTERN, isFiniteNumber, isNonEmptyString, isObject, Problems, YEAR_PATTERN } from './validation';

/** How the gaps are computed from the baseline: gap = baseline deficit − goal × GDP, rounded. */
export interface TargetRule {
  /** [near term, long term] fiscal years. */
  years: [string, string];
  /** The goal: a deficit of this percent of GDP in each target year. */
  deficitPctOfGdp: number;
  /** Round each gap to this many billions (e.g. 10 gives $790B, not $789B). */
  roundTo: number;
}

/** docs/03 #4: the smallest choice that keeps the long-term grid at or under maxBoxes. */
export interface BoxScaleRule {
  choices: number[];
  maxBoxes: number;
}

export interface ContentSection {
  id: string;
  title: string;
  /** A one- or two-word label for the phone section jump bar, e.g. "Health". Defaults to `title`. */
  shortTitle?: string;
  intro?: string;
}

export interface ContentGroup {
  id: string;
  /** Topic label; the UI adds "choose one or none" for exclusive groups. */
  label: string;
  exclusive: boolean;
}

export interface ContentOption {
  /** Share-link id. Never reuse a retired one. */
  id: string;
  /** The fact this option presents. */
  factId: string;
  section: string;
  group?: string;
  title: string;
  description?: string;
  /** Citation text shown with the option. Without it, the option shows no citation. */
  sourceLabel?: string;
  excludes?: string[];
}

export interface FooterSource {
  sourceId: string;
  text: string;
}

export interface Content {
  id: string;
  placeholder?: boolean;
  title: string;
  /** The player's task in one sentence, shown first under the title (before `intro`). */
  task?: string;
  intro: string;
  notes: string[];
  credits?: string;
  /** The "Sources:" list in the footer; links come from the manifest. */
  sources: FooterSource[];
  /** Context claims (data/facts/context.json) the copy relies on. */
  claims?: string[];
  targets: TargetRule;
  /**
   * Round each option's target-year values to this many billions (1 = whole billions, the way the
   * page shows them). Facts keep CBO's full precision. Omit to use the values as they are.
   */
  optionRounding?: number;
  boxScale: BoxScaleRule;
  /** Page order of the sections. */
  sections: ContentSection[];
  groups: ContentGroup[];
  /** Page order within each section follows this array; a group sits where its first option is. */
  options: ContentOption[];
}

export interface RetiredId {
  id: string;
  /** What the id used to mean, so it is never reused for something else. */
  was: string;
}

export interface RetiredIds {
  retired: RetiredId[];
}

function claim(ids: Set<string>, id: unknown, where: string, kind: string, problems: Problems): boolean {
  if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
    problems.add(`${where}: ${kind} id ${JSON.stringify(id)} must match ${ID_PATTERN}`);
    return false;
  }
  if (ids.has(id)) {
    problems.add(`${where}: duplicate ${kind} id "${id}"`);
    return false;
  }
  ids.add(id);
  return true;
}

/**
 * Checks content on its own: shape, ids, and references within the content (sections, groups,
 * excludes). References into facts are checked by compileDataset.
 */
export function validateContent(raw: unknown): string[] {
  const problems = new Problems();
  if (!isObject(raw)) return ['content: must be an object'];

  for (const key of ['id', 'title', 'intro'] as const) {
    if (!isNonEmptyString(raw[key])) problems.add(`content: "${key}" must be a non-empty string`);
  }
  if (raw.placeholder !== undefined && typeof raw.placeholder !== 'boolean') problems.add('content: "placeholder" must be true or false');
  if (raw.task !== undefined && !isNonEmptyString(raw.task)) problems.add('content: "task" must be a non-empty string');
  if (raw.credits !== undefined && typeof raw.credits !== 'string') problems.add('content: "credits" must be a string');
  if (!Array.isArray(raw.notes) || !raw.notes.every((n) => typeof n === 'string')) problems.add('content: "notes" must be an array of strings');
  if (!Array.isArray(raw.sources)) problems.add('content: "sources" must be an array');
  else {
    raw.sources.forEach((s, i) => {
      if (!isObject(s) || !isNonEmptyString(s.sourceId) || !isNonEmptyString(s.text)) problems.add(`content.sources[${i}]: must be { sourceId, text }`);
    });
  }
  if (raw.claims !== undefined && !(Array.isArray(raw.claims) && raw.claims.every((c) => typeof c === 'string'))) {
    problems.add('content: "claims" must be an array of claim ids');
  }

  const t = raw.targets;
  if (!isObject(t)) problems.add('content.targets: must be { years, deficitPctOfGdp, roundTo }');
  else {
    const years = t.years;
    if (!(Array.isArray(years) && years.length === 2 && years.every((y) => typeof y === 'string' && YEAR_PATTERN.test(y)) && years[0] < years[1])) {
      problems.add('content.targets.years: must be two fiscal years, near term first, e.g. ["2030", "2036"]');
    }
    if (!isFiniteNumber(t.deficitPctOfGdp) || t.deficitPctOfGdp < 0 || t.deficitPctOfGdp > 20) {
      problems.add('content.targets.deficitPctOfGdp: must be a percentage of GDP, e.g. 4');
    }
    if (!isFiniteNumber(t.roundTo) || t.roundTo <= 0) problems.add('content.targets.roundTo: must be a positive number of billions, e.g. 10');
  }

  if (raw.optionRounding !== undefined && (!isFiniteNumber(raw.optionRounding) || raw.optionRounding <= 0)) {
    problems.add('content.optionRounding: must be a positive number of billions, e.g. 1');
  }

  const b = raw.boxScale;
  if (!isObject(b) || !Array.isArray(b.choices) || b.choices.length === 0 || !b.choices.every((c) => isFiniteNumber(c) && c > 0) || !isFiniteNumber(b.maxBoxes) || b.maxBoxes < 1) {
    problems.add('content.boxScale: must be { choices: [1, 5, 10, 25], maxBoxes: 1500 }');
  } else if (!b.choices.every((c, i, all) => i === 0 || (c as number) > (all[i - 1] as number))) {
    problems.add('content.boxScale.choices: must be in increasing order');
  }

  // Sections, groups and options share one id namespace in the compiled dataset.
  const ids = new Set<string>();
  const sectionIds = new Set<string>();
  const groups = new Map<string, Record<string, unknown>>();

  if (!Array.isArray(raw.sections) || raw.sections.length === 0) problems.add('content: "sections" must be a non-empty array');
  else {
    raw.sections.forEach((s, i) => {
      const where = `content.sections[${i}]`;
      if (!isObject(s)) return problems.add(`${where}: must be an object`);
      if (claim(ids, s.id, where, 'section', problems)) sectionIds.add(s.id as string);
      if (!isNonEmptyString(s.title)) problems.add(`${where}: "title" must be a non-empty string`);
      if (s.shortTitle !== undefined && !isNonEmptyString(s.shortTitle)) problems.add(`${where}: "shortTitle" must be a non-empty string`);
      if (s.intro !== undefined && typeof s.intro !== 'string') problems.add(`${where}: "intro" must be a string`);
    });
  }

  if (!Array.isArray(raw.groups)) problems.add('content: "groups" must be an array');
  else {
    raw.groups.forEach((g, i) => {
      const where = `content.groups[${i}]`;
      if (!isObject(g)) return problems.add(`${where}: must be an object`);
      if (claim(ids, g.id, where, 'group', problems)) groups.set(g.id as string, g);
      if (!isNonEmptyString(g.label)) problems.add(`${where}: "label" must be a non-empty string`);
      if (typeof g.exclusive !== 'boolean') problems.add(`${where}: "exclusive" must be true or false`);
    });
  }

  if (!Array.isArray(raw.options) || raw.options.length === 0) return [...problems.list, 'content: "options" must be a non-empty array'];

  const optionIds = new Set<string>();
  const groupMembers = new Map<string, { sections: Set<string>; count: number }>();
  raw.options.forEach((o, i) => {
    const where = `content.options[${i}]`;
    if (!isObject(o)) return problems.add(`${where}: must be an object`);
    const label = `${where} (${String(o.id)})`;
    if (claim(ids, o.id, where, 'option', problems)) optionIds.add(o.id as string);
    if (!isNonEmptyString(o.factId)) problems.add(`${label}: "factId" must name a fact in data/facts/options.json`);
    if (typeof o.section !== 'string' || !sectionIds.has(o.section)) problems.add(`${label}: section ${JSON.stringify(o.section)} is not one of content.sections`);
    if (o.group !== undefined) {
      if (typeof o.group !== 'string' || !groups.has(o.group)) problems.add(`${label}: group ${JSON.stringify(o.group)} is not one of content.groups`);
      else {
        const m = groupMembers.get(o.group) ?? { sections: new Set<string>(), count: 0 };
        m.count++;
        if (typeof o.section === 'string') m.sections.add(o.section);
        groupMembers.set(o.group, m);
      }
    }
    if (!isNonEmptyString(o.title)) problems.add(`${label}: "title" must be a non-empty string`);
    if (o.description !== undefined && typeof o.description !== 'string') problems.add(`${label}: "description" must be a string`);
    if (o.sourceLabel !== undefined && !isNonEmptyString(o.sourceLabel)) problems.add(`${label}: "sourceLabel" must be a non-empty string`);
    if (o.excludes !== undefined && !(Array.isArray(o.excludes) && o.excludes.every((e) => typeof e === 'string'))) {
      problems.add(`${label}: "excludes" must be an array of option ids`);
    }
  });

  raw.options.forEach((o, i) => {
    if (!isObject(o) || !Array.isArray(o.excludes)) return;
    for (const other of o.excludes) {
      if (other === o.id) problems.add(`content.options[${i}] (${String(o.id)}): an option can't exclude itself`);
      else if (typeof other === 'string' && !optionIds.has(other)) problems.add(`content.options[${i}] (${String(o.id)}): "excludes" names "${other}", which is not an option id`);
    }
  });

  for (const [id] of groups) {
    const m = groupMembers.get(id);
    if (!m || m.count < 2) problems.add(`content.groups "${id}": needs at least 2 options (has ${m?.count ?? 0})`);
    else if (m.sections.size > 1) problems.add(`content.groups "${id}": its options are spread over sections ${[...m.sections].join(', ')}; a group must sit in one section`);
  }
  return problems.list;
}

/** Checks data/content/retired-ids.json. */
export function validateRetiredIds(raw: unknown): string[] {
  const problems = new Problems();
  if (!isObject(raw) || !Array.isArray(raw.retired)) return ['retired ids: must be { "retired": [{ id, was }] }'];
  const seen = new Set<string>();
  raw.retired.forEach((r, i) => {
    const where = `retired[${i}]`;
    if (!isObject(r)) return problems.add(`${where}: must be { id, was }`);
    claim(seen, r.id, where, 'retired', problems);
    if (!isNonEmptyString(r.was)) problems.add(`${where} (${String(r.id)}): "was" must say what the id used to mean`);
  });
  return problems.list;
}
