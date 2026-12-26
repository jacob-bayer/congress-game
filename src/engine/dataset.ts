import type { Category, Dataset, Group, Option } from './types';
import { ID_PATTERN, isFiniteNumber, isNonEmptyString, isObject } from './validation';

export { ID_PATTERN };

/** Allowed waffle scales, in billions per box (docs/03 #4). */
export const BOX_SCALES = [1, 5, 10, 25] as const;
/** Upper bound on the long-term grid's box count when choosing a scale. */
export const MAX_LONG_TERM_BOXES = 1500;

/**
 * docs/03 #4: the smallest of $1B / $5B / $10B / $25B per box that keeps the long-term grid at
 * ≤ ~1,500 boxes. Falls back to the largest scale if even that is too fine. Content can supply its
 * own choices and limit (the box-scale rule in data/content).
 */
export function chooseBoxScale(
  longTermTarget: number,
  choices: readonly number[] = BOX_SCALES,
  maxBoxes: number = MAX_LONG_TERM_BOXES,
): number {
  for (const scale of choices) {
    if (Math.ceil(longTermTarget / scale) <= maxBoxes) return scale;
  }
  return choices[choices.length - 1]!;
}

/** Lookup tables derived from a dataset. Build once per dataset and pass to the engine functions. */
export interface DatasetIndex {
  dataset: Dataset;
  /** Every option, in page order. */
  options: Option[];
  optionsById: Map<string, Option>;
  /** Option id → its group, for options that sit in a group. */
  groupOf: Map<string, Group>;
  /** Option id → its category. */
  categoryOf: Map<string, Category>;
  /** Option id → position in page order (used to encode links canonically). */
  order: Map<string, number>;
  /** Option id → ids it overlaps with, in both directions (`excludes` made symmetric). */
  conflicts: Map<string, Set<string>>;
  /** Option id → ids it lists in its own `excludes` (i.e. the options it already contains). */
  includes: Map<string, Set<string>>;
  nearYear: string;
  longYear: string;
}

/** Compares two option ids by page order, for sort(). Engine-internal (index.ts doesn't export it). */
export const byPageOrder =
  (index: DatasetIndex) =>
  (a: string, b: string): number =>
    index.order.get(a)! - index.order.get(b)!;

export function indexDataset(dataset: Dataset): DatasetIndex {
  const options: Option[] = [];
  const optionsById = new Map<string, Option>();
  const groupOf = new Map<string, Group>();
  const categoryOf = new Map<string, Category>();
  const order = new Map<string, number>();

  const add = (option: Option, category: Category, group?: Group) => {
    order.set(option.id, options.length);
    options.push(option);
    optionsById.set(option.id, option);
    categoryOf.set(option.id, category);
    if (group) groupOf.set(option.id, group);
  };

  for (const category of dataset.categories) {
    for (const item of category.items) {
      if (item.type === 'group') {
        for (const option of item.options) add(option, category, item);
      } else {
        add(item, category);
      }
    }
  }

  const conflicts = new Map<string, Set<string>>();
  const includes = new Map<string, Set<string>>();
  const link = (map: Map<string, Set<string>>, a: string, b: string) => {
    if (!map.has(a)) map.set(a, new Set());
    map.get(a)!.add(b);
  };
  for (const option of options) {
    for (const other of option.excludes ?? []) {
      if (other === option.id || !optionsById.has(other)) continue; // parseDataset rejects these
      link(includes, option.id, other);
      link(conflicts, option.id, other);
      link(conflicts, other, option.id);
    }
  }

  return {
    dataset,
    options,
    conflicts,
    includes,
    optionsById,
    groupOf,
    categoryOf,
    order,
    nearYear: dataset.years[0],
    longYear: dataset.years[1],
  };
}

export class DatasetError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid dataset:\n  - ${problems.join('\n  - ')}`);
    this.name = 'DatasetError';
  }
}

/**
 * Checks raw JSON against the schema in `types.ts` and returns it typed, or throws a `DatasetError`
 * listing every problem found. Content editors get one complete report instead of fixing one error
 * at a time.
 */
export function parseDataset(raw: unknown): Dataset {
  const problems: string[] = [];
  const fail = (msg: string) => problems.push(msg);

  if (!isObject(raw)) throw new DatasetError(['dataset is not an object']);

  for (const key of ['id', 'title', 'intro', 'unit'] as const) {
    if (!isNonEmptyString(raw[key])) fail(`"${key}" must be a non-empty string`);
  }
  if (raw.placeholder !== undefined && typeof raw.placeholder !== 'boolean') fail('"placeholder" must be a boolean');
  if (raw.task !== undefined && !isNonEmptyString(raw.task)) fail('"task" must be a non-empty string');
  if (raw.credits !== undefined && typeof raw.credits !== 'string') fail('"credits" must be a string');

  const years = raw.years;
  const yearsOk =
    Array.isArray(years) && years.length === 2 && years.every(isNonEmptyString) && years[0] !== years[1];
  if (!yearsOk) fail('"years" must be two distinct strings: [near term, long term]');
  const yearList: string[] = yearsOk ? (years as string[]) : [];

  const checkYearAmounts = (where: string, value: unknown, { positive }: { positive: boolean }) => {
    if (!isObject(value)) return fail(`${where} must be an object keyed by year`);
    for (const year of yearList) {
      const amount = value[year];
      if (!isFiniteNumber(amount)) fail(`${where} is missing a number for ${year}`);
      else if (positive && amount <= 0) fail(`${where}[${year}] must be > 0`);
    }
    for (const key of Object.keys(value)) {
      if (yearsOk && !yearList.includes(key)) fail(`${where} has an unknown year "${key}"`);
    }
  };

  checkYearAmounts('"targets"', raw.targets, { positive: true });

  if (!isFiniteNumber(raw.boxScale) || raw.boxScale <= 0) fail('"boxScale" must be a positive number');

  const checkSourceRef = (where: string, value: unknown) => {
    if (!isObject(value) || !isNonEmptyString(value.text)) return fail(`${where} must be { text, url? }`);
    if (value.url !== undefined && !isNonEmptyString(value.url)) fail(`${where}.url must be a non-empty string`);
  };

  if (!Array.isArray(raw.notes) || !raw.notes.every((n) => typeof n === 'string')) {
    fail('"notes" must be an array of strings');
  }
  if (!Array.isArray(raw.sources)) fail('"sources" must be an array');
  else raw.sources.forEach((s, i) => checkSourceRef(`sources[${i}]`, s));

  const seenIds = new Map<string, string>();
  const optionIds = new Set<string>();
  const excludeRefs: Array<{ where: string; from: unknown; to: unknown }> = [];
  const claimId = (id: unknown, where: string) => {
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
      fail(`${where}: id ${JSON.stringify(id)} must match ${ID_PATTERN}`);
      return;
    }
    const previous = seenIds.get(id);
    if (previous) fail(`${where}: duplicate id "${id}" (also used by ${previous})`);
    else seenIds.set(id, where);
  };

  const checkOption = (option: unknown, where: string) => {
    if (!isObject(option)) return fail(`${where} must be an object`);
    if (option.type !== 'option') fail(`${where}: "type" must be "option"`);
    claimId(option.id, where);
    const label = `${where} (${String(option.id)})`;
    if (!isNonEmptyString(option.title)) fail(`${label}: "title" must be a non-empty string`);
    if (option.factId !== undefined && !isNonEmptyString(option.factId)) fail(`${label}: "factId" must be a non-empty string`);
    if (option.description !== undefined && typeof option.description !== 'string') {
      fail(`${label}: "description" must be a string`);
    }
    checkYearAmounts(`${label}.savings`, option.savings, { positive: false });
    if (option.kind !== 'spending' && option.kind !== 'tax') fail(`${label}: "kind" must be "spending" or "tax"`);
    if (option.taxShare !== undefined && (!isFiniteNumber(option.taxShare) || option.taxShare < 0 || option.taxShare > 1)) {
      fail(`${label}: "taxShare" must be a number from 0 to 1`);
    }
    if (option.source !== undefined) checkSourceRef(`${label}.source`, option.source);
    if (option.confidence !== undefined && typeof option.confidence !== 'string') fail(`${label}: "confidence" must be a string`);
    if (typeof option.id === 'string') optionIds.add(option.id);
    if (option.excludes !== undefined) {
      if (!Array.isArray(option.excludes)) fail(`${label}: "excludes" must be an array of option ids`);
      else for (const to of option.excludes) excludeRefs.push({ where: label, from: option.id, to });
    }
  };

  if (!Array.isArray(raw.categories) || raw.categories.length === 0) {
    fail('"categories" must be a non-empty array');
  } else {
    let optionCount = 0;
    raw.categories.forEach((category, ci) => {
      const where = `categories[${ci}]`;
      if (!isObject(category)) return fail(`${where} must be an object`);
      claimId(category.id, where);
      if (!isNonEmptyString(category.title)) fail(`${where}: "title" must be a non-empty string`);
      if (category.shortTitle !== undefined && !isNonEmptyString(category.shortTitle)) fail(`${where}: "shortTitle" must be a non-empty string`);
      if (category.intro !== undefined && typeof category.intro !== 'string') fail(`${where}: "intro" must be a string`);
      if (!Array.isArray(category.items) || category.items.length === 0) {
        return fail(`${where}: "items" must be a non-empty array`);
      }
      category.items.forEach((item, ii) => {
        const itemWhere = `${where}.items[${ii}]`;
        if (isObject(item) && item.type === 'group') {
          claimId(item.id, itemWhere);
          if (!isNonEmptyString(item.label)) fail(`${itemWhere}: "label" must be a non-empty string`);
          if (typeof item.exclusive !== 'boolean') fail(`${itemWhere}: "exclusive" must be true or false`);
          if (!Array.isArray(item.options) || item.options.length < 2) {
            return fail(`${itemWhere}: a group needs at least 2 options`);
          }
          item.options.forEach((option, oi) => {
            optionCount++;
            checkOption(option, `${itemWhere}.options[${oi}]`);
          });
        } else {
          optionCount++;
          checkOption(item, itemWhere);
        }
      });
    });
    if (optionCount === 0) fail('dataset has no options');
  }

  // `excludes` can point forward, so check it once every option id is known.
  for (const { where, from, to } of excludeRefs) {
    if (typeof to !== 'string') fail(`${where}: "excludes" entries must be option ids`);
    else if (to === from) fail(`${where}: an option can't exclude itself`);
    else if (!optionIds.has(to)) fail(`${where}: "excludes" names "${to}", which is not an option id`);
  }

  if (problems.length === 0 && isFiniteNumber(raw.boxScale) && yearsOk && isObject(raw.targets)) {
    const longTarget = raw.targets[yearList[1]!] as number;
    // A cheap sanity check, not the rule itself: a scale that makes the long grid enormous is a typo.
    if (Math.ceil(longTarget / raw.boxScale) > 5000) fail(`"boxScale" ${raw.boxScale} makes the long-term grid too large`);
  }

  if (problems.length > 0) throw new DatasetError(problems);
  return raw as unknown as Dataset;
}
