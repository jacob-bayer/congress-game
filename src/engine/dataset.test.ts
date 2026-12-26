import { describe, expect, it } from 'vitest';
import raw2010 from '../data/budget-2010.json';
import rawPlaceholder from './placeholder.fixture.json';
import { chooseBoxScale, DatasetError, ID_PATTERN, parseDataset } from './dataset';
import { index2010, indexPlaceholder } from './fixtures';

const clone = <T>(x: T): T => structuredClone(x);
const problemsOf = (raw: unknown): string[] => {
  try {
    parseDataset(raw);
    return [];
  } catch (e) {
    if (e instanceof DatasetError) return e.problems;
    throw e;
  }
};

describe('fixture datasets', () => {
  it.each([
    ['2010 fixture', raw2010],
    ['placeholder fixture', rawPlaceholder],
  ])('%s parses cleanly', (_name, raw) => {
    expect(problemsOf(raw)).toEqual([]);
  });

  it('2010 matches the inventory counts in docs/01 §4.7', () => {
    const ds = index2010.dataset;
    expect(index2010.options).toHaveLength(40);
    expect(ds.categories.map((c) => [c.title, c.items.flatMap((i) => (i.type === 'group' ? i.options : [i])).length])).toEqual([
      ['Domestic Programs and Foreign Aid', 8],
      ['Military', 7],
      ['Health Care', 5],
      ['Social Security', 5],
      ['Existing Taxes', 8],
      ['New Taxes and Tax Reform', 7],
    ]);
    const groups = ds.categories.flatMap((c) => c.items.filter((i) => i.type === 'group'));
    const exclusive = groups.filter((g) => g.exclusive);
    expect(exclusive.map((g) => [g.label, g.options.length])).toEqual([
      ['Foreign troop levels', 2],
      ['Medicare costs', 2],
      ['Changing the retirement age', 2],
      ['Modifying estate taxes', 3],
      ['Investment taxes', 2],
      ['Closing tax loopholes', 2],
    ]);
    expect(groups.filter((g) => !g.exclusive).map((g) => [g.label, g.options.length])).toEqual([['The Bush tax cuts', 2]]);
  });

  it('2010 targets, years and scale', () => {
    expect(index2010.dataset.years).toEqual(['2015', '2030']);
    expect(index2010.dataset.targets).toEqual({ '2015': 418, '2030': 1345 });
    expect([index2010.nearYear, index2010.longYear]).toEqual(['2015', '2030']);
  });

  it('2010 kinds: sections 1–4 are spending except H4 (a tax expenditure); sections 5–6 are tax', () => {
    const taxIds = index2010.options.filter((o) => o.kind === 'tax').map((o) => o.id);
    expect(taxIds).toEqual(['h4', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7']);
  });

  it('2010 keeps the two options that share a title apart by id and group', () => {
    const obama = index2010.options.filter((o) => o.title === "President Obama's proposal");
    expect(obama.map((o) => [o.id, index2010.groupOf.get(o.id)!.label])).toEqual([
      ['t2', 'Modifying estate taxes'],
      ['t4', 'Investment taxes'],
    ]);
  });

  it('the placeholder fixture is clearly marked, and 2010 is not', () => {
    expect(indexPlaceholder.dataset.placeholder).toBe(true);
    expect(indexPlaceholder.dataset.title).toMatch(/PLACEHOLDER/);
    expect(index2010.dataset.placeholder).toBeUndefined();
  });

  it.each([
    ['2010 fixture', index2010],
    ['placeholder fixture', indexPlaceholder],
  ])('%s box scale follows the docs/03 #4 rule', (_name, ix) => {
    expect(ix.dataset.boxScale).toBe(chooseBoxScale(ix.dataset.targets[ix.longYear]!));
  });

  it('every option id is short and link-safe', () => {
    for (const o of [...index2010.options, ...indexPlaceholder.options]) {
      expect(o.id).toMatch(ID_PATTERN);
      expect(o.id.length, `id "${o.id}" is long for share links`).toBeLessThanOrEqual(12);
    }
  });
});

describe('chooseBoxScale (docs/03 #4)', () => {
  it.each([
    [418, 1],
    [1345, 1],
    [1500, 1],
    [1501, 5],
    [3200, 5],
    [7500, 5],
    [7501, 10],
    [15000, 10],
    [15001, 25],
    [37500, 25],
    [100000, 25],
  ])('long-term gap $%iB → $%iB per box', (target, scale) => {
    expect(chooseBoxScale(target)).toBe(scale);
  });
});

describe('parseDataset rejects bad data with useful messages', () => {
  const firstOption = (raw: typeof raw2010) => raw.categories[0]!.items[0] as Record<string, unknown>;

  it('rejects a non-object', () => {
    expect(() => parseDataset(null)).toThrow(DatasetError);
    expect(() => parseDataset([])).toThrow(/not an object/);
  });

  it('an empty or non-string task line (optional)', () => {
    for (const task of ['', 3]) {
      const raw = { ...clone(raw2010), task };
      expect(problemsOf(raw).join()).toMatch(/"task" must be a non-empty string/);
    }
    expect(problemsOf({ ...clone(raw2010), task: 'Close both gaps.' })).toEqual([]);
  });

  it('an empty short section title (optional)', () => {
    const raw = clone(raw2010) as typeof raw2010 & { categories: Array<Record<string, unknown>> };
    raw.categories[0]!.shortTitle = '';
    expect(problemsOf(raw).join()).toMatch(/categories\[0\]: "shortTitle" must be a non-empty string/);
    raw.categories[0]!.shortTitle = 'Domestic';
    expect(problemsOf(raw)).toEqual([]);
  });

  it('duplicate option ids', () => {
    const raw = clone(raw2010);
    firstOption(raw).id = 'd2';
    expect(problemsOf(raw).join()).toMatch(/duplicate id "d2"/);
  });

  it('ids that are not link-safe', () => {
    for (const id of ['D1', 'a b', '-x', '', 'a.b', 'a,b']) {
      const raw = clone(raw2010);
      firstOption(raw).id = id;
      expect(problemsOf(raw).join()).toMatch(/must match/);
    }
  });

  it('a bad kind and an out-of-range taxShare', () => {
    const raw = clone(raw2010);
    firstOption(raw).kind = 'cut';
    firstOption(raw).taxShare = 1.5;
    const problems = problemsOf(raw);
    expect(problems.some((p) => /"kind"/.test(p))).toBe(true);
    expect(problems.some((p) => /"taxShare"/.test(p))).toBe(true);
  });

  it('missing or unknown years in savings', () => {
    const raw = clone(raw2010);
    firstOption(raw).savings = { '2015': 17, '2031': 4 };
    const problems = problemsOf(raw).join('\n');
    expect(problems).toMatch(/missing a number for 2030/);
    expect(problems).toMatch(/unknown year "2031"/);
  });

  it('a group with fewer than two options', () => {
    const raw = clone(raw2010);
    const group = raw.categories[1]!.items[5] as { options: unknown[] };
    group.options = group.options.slice(0, 1);
    expect(problemsOf(raw).join()).toMatch(/at least 2 options/);
  });

  it('bad years, targets and scale', () => {
    const raw = clone(raw2010) as Record<string, unknown>;
    raw.years = ['2015', '2030', '2045'];
    expect(problemsOf(raw).join()).toMatch(/"years" must be two/);

    const raw2 = clone(raw2010) as Record<string, unknown>;
    raw2.targets = { '2015': 0, '2030': 1345 };
    raw2.boxScale = 0;
    const problems = problemsOf(raw2).join('\n');
    expect(problems).toMatch(/"targets"\[2015\] must be > 0/);
    expect(problems).toMatch(/"boxScale" must be a positive number/);
  });

  it('bad sources', () => {
    const raw = clone(raw2010) as Record<string, unknown>;
    raw.sources = [{ url: 'https://example.com' }];
    expect(problemsOf(raw).join()).toMatch(/sources\[0\] must be \{ text, url\? \}/);
  });

  it('reports every problem at once', () => {
    const raw = clone(raw2010) as Record<string, unknown>;
    raw.title = '';
    raw.notes = 'not a list';
    (raw.categories as typeof raw2010.categories)[0]!.items[1]!.kind = 'x';
    expect(problemsOf(raw).length).toBeGreaterThanOrEqual(3);
  });
});
