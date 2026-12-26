/**
 * compileDataset(facts, content): joins the facts layer and the content layer into the Dataset the
 * engine and UI use (docs/05 §4). Pure. Throws a CompileError listing every problem, with paths
 * that point at the file and entry to fix.
 */
import type { Content, ContentOption, TargetRule } from './content';
import { validateContent } from './content';
import { chooseBoxScale, DatasetError, parseDataset } from './dataset';
import type { Baseline, Facts, OptionFact, RawFacts, SourceEntry } from './facts';
import { validateFacts } from './facts';
import type { Category, Dataset, Group, Item, Option } from './types';
import { isFiniteNumber } from './validation';

export class CompileError extends Error {
  constructor(readonly problems: string[]) {
    super(`Can't compile the dataset:\n  - ${problems.join('\n  - ')}`);
    this.name = 'CompileError';
  }
}

/**
 * The gap to close in each target year: the baseline deficit (plus adjustments) minus the goal
 * (a percent of that year's GDP), rounded to `roundTo` billions.
 */
export function computeGaps(baseline: Baseline, rule: TargetRule): { gaps: Record<string, number>; problems: string[] } {
  const gaps: Record<string, number> = {};
  const problems: string[] = [];
  for (const year of rule.years) {
    const deficit = baseline.deficit.values[year];
    const gdp = baseline.gdp.values[year];
    if (!isFiniteNumber(deficit)) problems.push(`baseline.deficit.values has no number for ${year} (content.targets.years needs it)`);
    if (!isFiniteNumber(gdp)) problems.push(`baseline.gdp.values has no number for ${year} (content.targets.years needs it)`);
    let adjusted = isFiniteNumber(deficit) ? deficit : 0;
    for (const adj of baseline.adjustments) {
      const v = adj.values[year];
      if (!isFiniteNumber(v)) problems.push(`baseline.adjustments "${adj.id}" has no number for ${year} (write 0 if it doesn't apply that year)`);
      else adjusted += v;
    }
    if (!isFiniteNumber(deficit) || !isFiniteNumber(gdp)) continue;
    const raw = adjusted - (rule.deficitPctOfGdp / 100) * gdp;
    const gap = Math.round(raw / rule.roundTo) * rule.roundTo;
    if (gap <= 0) problems.push(`the computed ${year} gap is ${Math.round(raw)}: the baseline deficit is already at or below ${rule.deficitPctOfGdp}% of GDP`);
    gaps[year] = gap;
  }
  return { gaps, problems };
}

/** Half-up rounding to a step (Math.round), without floating-point noise: 13.3 → 13, 8.5 → 9. */
export function roundToStep(value: number, step: number): number {
  return Number((Math.round(value / step) * step).toFixed(9));
}

function compileOption(o: ContentOption, fact: OptionFact, years: readonly string[], sources: Map<string, SourceEntry>, rounding?: number): Option {
  const value = (y: string) => (rounding ? roundToStep(fact.values[y] as number, rounding) : (fact.values[y] as number));
  const option: Option = {
    type: 'option',
    id: o.id,
    title: o.title,
    savings: Object.fromEntries(years.map((y) => [y, value(y)])),
    kind: fact.kind,
    confidence: fact.confidence,
  };
  if (o.factId !== o.id) option.factId = o.factId; // omitted when equal: factId defaults to id
  if (o.description !== undefined) option.description = o.description;
  if (fact.taxShare !== undefined) option.taxShare = fact.taxShare;
  if (o.excludes !== undefined) option.excludes = o.excludes;
  if (o.sourceLabel !== undefined) {
    const url = fact.source.url ?? sources.get(fact.source.sourceId)?.url ?? null;
    option.source = url ? { text: o.sourceLabel, url } : { text: o.sourceLabel };
  }
  return option;
}

/**
 * Builds the Dataset from raw JSON. Both inputs are validated first, then every
 * cross-reference (fact ids, source ids, claim ids, target-year coverage) is checked, the gaps are
 * computed from the baseline, and the result goes through parseDataset as a final check.
 */
export function compileDataset(rawFacts: RawFacts, rawContent: unknown): Dataset {
  const problems = [...validateFacts(rawFacts), ...validateContent(rawContent)];
  if (problems.length) throw new CompileError(problems);
  const facts = rawFacts as Facts;
  const content = rawContent as Content;

  const sources = new Map(facts.sources.sources.map((s) => [s.id, s]));
  const claimIds = new Set(facts.context.claims.map((c) => c.id));
  const years = content.targets.years;

  content.sources.forEach((s, i) => {
    if (!sources.has(s.sourceId)) problems.push(`content.sources[${i}]: source "${s.sourceId}" is not in data/sources/manifest.json`);
  });
  for (const id of content.claims ?? []) {
    if (!claimIds.has(id)) problems.push(`content.claims: "${id}" is not a claim in data/facts/context.json`);
  }
  content.options.forEach((o, i) => {
    const fact = facts.options.options[o.factId];
    if (!fact) return problems.push(`content.options[${i}] (${o.id}): factId "${o.factId}" is not in data/facts/options.json`);
    for (const year of years) {
      if (!isFiniteNumber(fact.values[year])) {
        problems.push(`facts.options["${o.factId}"].values has no number for ${year}, which option "${o.id}" needs (content.targets.years)`);
      }
    }
  });
  const { gaps, problems: gapProblems } = computeGaps(facts.baseline, content.targets);
  problems.push(...gapProblems);
  for (const section of content.sections) {
    if (!content.options.some((o) => o.section === section.id)) problems.push(`content.sections "${section.id}": has no options`);
  }
  if (problems.length) throw new CompileError(problems);

  const groups = new Map(content.groups.map((g) => [g.id, g]));
  const toOption = (o: ContentOption) => compileOption(o, facts.options.options[o.factId]!, years, sources, content.optionRounding);

  const categories: Category[] = content.sections.map((section) => {
    const inSection = content.options.filter((o) => o.section === section.id);
    const placed = new Set<string>();
    const items: Item[] = [];
    for (const o of inSection) {
      if (o.group === undefined) {
        items.push(toOption(o));
        continue;
      }
      if (placed.has(o.group)) continue;
      placed.add(o.group);
      const g = groups.get(o.group)!;
      const group: Group = { type: 'group', id: g.id, label: g.label, exclusive: g.exclusive, options: inSection.filter((m) => m.group === g.id).map(toOption) };
      items.push(group);
    }
    const category: Category = { id: section.id, title: section.title, items };
    if (section.shortTitle !== undefined) category.shortTitle = section.shortTitle;
    if (section.intro !== undefined) category.intro = section.intro;
    return category;
  });

  const dataset: Dataset = {
    id: content.id,
    title: content.title,
    intro: content.intro,
    unit: facts.baseline.unit,
    years: [years[0], years[1]],
    targets: gaps,
    boxScale: chooseBoxScale(gaps[years[1]]!, content.boxScale.choices, content.boxScale.maxBoxes),
    notes: content.notes,
    sources: content.sources.map((s) => {
      const url = sources.get(s.sourceId)!.url;
      return url ? { text: s.text, url } : { text: s.text };
    }),
    categories,
  };
  if (content.placeholder !== undefined) dataset.placeholder = content.placeholder;
  if (content.task !== undefined) dataset.task = content.task;
  if (content.credits !== undefined) dataset.credits = content.credits;

  try {
    return parseDataset(dataset);
  } catch (e) {
    if (e instanceof DatasetError) throw new CompileError(e.problems.map((p) => `compiled dataset: ${p}`));
    throw e;
  }
}
