import { describe, expect, it } from 'vitest';
import fixture from './compile.fixture.json';
import placeholder from './placeholder.fixture.json';
import { CompileError, compileDataset, computeGaps } from './compile';
import type { Content } from './content';
import { validateContent, validateRetiredIds } from './content';
import type { Facts } from './facts';
import { total10Tolerance, validateManifest } from './facts';

/** A fresh, mutable copy of the fixture's facts and content (the placeholder dataset, split in two). */
const parts = () => structuredClone(fixture) as unknown as { facts: Facts; content: Content };
const problemsOf = (facts: Facts, content: Content): string[] => {
  try {
    compileDataset(facts, content);
    return [];
  } catch (e) {
    if (e instanceof CompileError) return e.problems;
    throw e;
  }
};
const expectProblem = (facts: Facts, content: Content, pattern: RegExp) => {
  const problems = problemsOf(facts, content);
  expect(problems.join('\n'), `expected a problem matching ${pattern}`).toMatch(pattern);
};

describe('compileDataset', () => {
  it('rebuilds the placeholder dataset exactly from its facts and content', () => {
    const { facts, content } = parts();
    expect(compileDataset(facts, content)).toStrictEqual(placeholder);
  });

  it('computes the gaps from the baseline: deficit + adjustments − goal × GDP, rounded', () => {
    const { facts, content } = parts();
    // 2031: 1,950 + 50 − 4% × 32,500 = 700. 2046: 4,900 + 100 − 4% × 45,000 = 3,200.
    expect(computeGaps(facts.baseline, content.targets)).toEqual({ gaps: { '2031': 700, '2046': 3200 }, problems: [] });
    facts.baseline.gdp.values['2031'] = 32_640; // 2,000 − 1,305.6 = 694.4 → 690
    expect(computeGaps(facts.baseline, content.targets).gaps['2031']).toBe(690);
    content.targets.roundTo = 1;
    expect(computeGaps(facts.baseline, content.targets).gaps['2031']).toBe(694);
  });

  it('changing the goal is a one-line content edit', () => {
    const { facts, content } = parts();
    content.targets.deficitPctOfGdp = 3; // 2,000 − 975 = 1,025 → 1,030; 5,000 − 1,350 = 3,650
    const ds = compileDataset(facts, content);
    expect(ds.targets).toEqual({ '2031': 1030, '2046': 3650 });
    expect(ds.boxScale).toBe(5); // 3,650 / 5 = 730 boxes
  });

  it('changing the target years picks those years from every series', () => {
    const { facts, content } = parts();
    content.targets.years = ['2030', '2040'];
    for (const series of [facts.baseline.deficit, facts.baseline.gdp]) Object.assign(series.values, { '2030': 1000, '2040': 2000 });
    facts.baseline.gdp.values = { ...facts.baseline.gdp.values, '2030': 10_000, '2040': 20_000 };
    facts.baseline.adjustments[0]!.values = { '2030': 0, '2040': 0 };
    for (const fact of Object.values(facts.options.options)) {
      const sign = Math.sign(fact.values['2031'] ?? 1) || 1;
      fact.values = { ...fact.values, '2030': sign, '2040': 2 * sign };
    }
    const ds = compileDataset(facts, content);
    expect(ds.years).toEqual(['2030', '2040']);
    expect(ds.targets).toEqual({ '2030': 600, '2040': 1200 });
    expect(ds.categories[0]!.items[0]).toMatchObject({ savings: { '2030': 1, '2040': 2 } });
  });

  it('allows a timing dip against the 10-year direction (a cut that costs money in year one)', () => {
    const { facts, content } = parts();
    Object.assign(facts.options.options.p2!, { values: { '2027': -15, '2031': 40, '2046': 600 }, total10: 2500 });
    expect(problemsOf(facts, content)).toEqual([]);
  });

  it('rounds option values per content.optionRounding (half up), keeping facts exact', () => {
    const { facts, content } = parts();
    Object.assign(facts.options.options.p2!.values, { '2031': 8.5, '2046': 599.4 });
    Object.assign(facts.options.options.p16!.values, { '2031': -338.788, '2046': -44.5 });
    content.optionRounding = 1;
    const ds = compileDataset(facts, content);
    const all = ds.categories.flatMap((c) => c.items.flatMap((i) => (i.type === 'group' ? i.options : [i])));
    expect(all.find((o) => o.id === 'p2')!.savings).toEqual({ '2031': 9, '2046': 599 });
    expect(all.find((o) => o.id === 'p16')!.savings).toEqual({ '2031': -339, '2046': -44 });
    expect(all.find((o) => o.id === 'p5')!.savings).toEqual({ '2031': 3, '2046': 8 }); // 2.5 → 3, 7.5 → 8
    expect(facts.options.options.p2!.values['2031']).toBe(8.5);
  });

  it('applies the content box-scale rule to the computed long-term gap', () => {
    const { facts, content } = parts();
    content.boxScale = { choices: [10, 50], maxBoxes: 100 };
    expect(compileDataset(facts, content).boxScale).toBe(50); // 3,200 / 10 = 320 > 100
  });

  it('passes the optional task line through, and rejects an empty one', () => {
    const { facts, content } = parts();
    expect(compileDataset(facts, content).task).toBeUndefined();
    content.task = 'Close both gaps.';
    expect(compileDataset(facts, content).task).toBe('Close both gaps.');
    content.task = '';
    expect(validateContent(content)).toContain('content: "task" must be a non-empty string');
  });

  it('passes the optional short section title through, and rejects an empty one', () => {
    const { facts, content } = parts();
    expect(compileDataset(facts, content).categories[0]!.shortTitle).toBeUndefined();
    content.sections[0]!.shortTitle = 'Short';
    expect(compileDataset(facts, content).categories[0]!.shortTitle).toBe('Short');
    content.sections[0]!.shortTitle = '';
    expect(validateContent(content)).toContain('content.sections[0]: "shortTitle" must be a non-empty string');
  });

  it('shows a citation only when the content gives the option a source label', () => {
    const { facts, content } = parts();
    const ds = compileDataset(facts, content);
    const options = ds.categories.flatMap((c) => c.items.flatMap((i) => (i.type === 'group' ? i.options : [i])));
    expect(options.filter((o) => o.source).map((o) => o.id)).toEqual(['p1']);
    // A deep link on the fact wins over the source's own URL.
    facts.options.options.p1!.source.url = 'https://example.com/option-p1';
    expect(compileDataset(facts, content).categories[0]!.items[0]).toMatchObject({ source: { url: 'https://example.com/option-p1' } });
  });

  describe('throws precise errors', () => {
    it('for a content option whose fact is missing', () => {
      const { facts, content } = parts();
      content.options[0]!.factId = 'nope';
      expectProblem(facts, content, /content\.options\[0\] \(p1\): factId "nope" is not in data\/facts\/options\.json/);
    });

    it('for a fact without a value in a target year', () => {
      const { facts, content } = parts();
      facts.options.options.p3!.values['2046'] = null;
      expectProblem(facts, content, /facts\.options\["p3"\]\.values has no number for 2046, which option "p3" needs/);
    });

    it('for a source missing from the manifest, in facts and in the footer', () => {
      const { facts, content } = parts();
      facts.options.options.p2!.source.sourceId = 'ghost';
      content.sources[0]!.sourceId = 'phantom';
      const problems = problemsOf(facts, content).join('\n');
      expect(problems).toMatch(/facts\.options\["p2"\]: source "ghost" is not in data\/sources\/manifest\.json/);
      // Validation stops before cross-references when the facts themselves are broken, so check the footer on its own.
      const again = parts();
      again.content.sources[0]!.sourceId = 'phantom';
      expectProblem(again.facts, again.content, /content\.sources\[0\]: source "phantom" is not in data\/sources\/manifest\.json/);
    });

    it('for a claim id the context does not have', () => {
      const { facts, content } = parts();
      content.claims = ['placeholder-claim', 'no-such-claim'];
      expectProblem(facts, content, /content\.claims: "no-such-claim" is not a claim in data\/facts\/context\.json/);
    });

    it('for a baseline year the target rule needs', () => {
      const { facts, content } = parts();
      delete facts.baseline.gdp.values['2046'];
      expectProblem(facts, content, /baseline\.gdp\.values has no number for 2046/);
      const b = parts();
      delete b.facts.baseline.adjustments[0]!.values['2031'];
      expectProblem(b.facts, b.content, /baseline\.adjustments "placeholder-adjustment" has no number for 2031/);
    });

    it('for a goal the baseline already meets', () => {
      const { facts, content } = parts();
      content.targets.deficitPctOfGdp = 10;
      expectProblem(facts, content, /the computed 2031 gap is -1250: the baseline deficit is already at or below 10% of GDP/);
    });

    it('for broken content references', () => {
      const cases: Array<[(c: Content) => void, RegExp]> = [
        [(c) => { c.options[1]!.section = 'nowhere'; }, /content\.options\[1\] \(p2\): section "nowhere" is not one of content\.sections/],
        [(c) => { c.options[1]!.group = 'g-missing'; }, /content\.options\[1\] \(p2\): group "g-missing" is not one of content\.groups/],
        [(c) => { c.options[6]!.excludes = ['p1', 'p99']; }, /content\.options\[6\] \(p7\): "excludes" names "p99", which is not an option id/],
        [(c) => { c.options[6]!.excludes = ['p7']; }, /content\.options\[6\] \(p7\): an option can't exclude itself/],
        [(c) => { c.options[2]!.group = undefined; }, /content\.groups "x-ladder": needs at least 2 options \(has 1\)/],
        [(c) => { c.options[2]!.section = 'x-taxes'; }, /content\.groups "x-ladder": its options are spread over sections/],
        [(c) => { c.options[3]!.id = 'p1'; }, /content\.options\[3\]: duplicate option id "p1"/],
        [(c) => { c.options[3]!.id = 'x-ladder'; }, /content\.options\[3\]: duplicate option id "x-ladder"/],
        [(c) => { c.options[3]!.id = 'P4'; }, /content\.options\[3\]: option id "P4" must match/],
        [(c) => { c.sections.push({ id: 'empty', title: 'Empty' }); }, /content\.sections "empty": has no options/],
        [(c) => { c.targets.years = ['2046', '2031']; }, /content\.targets\.years: must be two fiscal years, near term first/],
        [(c) => { c.boxScale.choices = [5, 1]; }, /content\.boxScale\.choices: must be in increasing order/],
      ];
      for (const [mutate, pattern] of cases) {
        const { facts, content } = parts();
        mutate(content);
        expectProblem(facts, content, pattern);
      }
    });

    it('for facts that are untraceable or inconsistent', () => {
      const cases: Array<[(f: Facts) => void, RegExp]> = [
        [(f) => { delete f.options.options.p2!.method; }, /facts\.options\["p2"\]: "method" is required when confidence is "rough"/],
        [(f) => { (f.options.options.p2 as { confidence: string }).confidence = 'guess'; }, /facts\.options\["p2"\]: "confidence" must be one of cbo-year, /],
        [(f) => { f.options.options.p2!.values['2031'] = -5; }, /facts\.options\["p2"\]: values mix savings and costs and there is no total10/],
        [(f) => { Object.assign(f.options.options.p2!, { total10: -400 }); }, /facts\.options\["p2"\]: the year values add up to a saving but total10 is a cost/],
        [(f) => { f.options.options.p2!.taxShare = 2; }, /facts\.options\["p2"\]: "taxShare" must be a number from 0 to 1/],
        [(f) => { f.options.options.p2!.values = { '2031': 20, 'FY46': 600 }; }, /facts\.options\["p2"\]\.values: key "FY46" is not a fiscal year/],
        [(f) => { f.sources.sources[0]!.archiveUrl = 'https://web.archive.org/web/2026/https://example.com/'; }, /sources\[0\] \(placeholder-source\): "archiveUrl" must be a Wayback id_ link/],
        [(f) => { f.sources.sources[0]!.filename = 'x.pdf'; }, /sources\[0\] \(placeholder-source\): a local file \("filename"\) needs its "sha256"/],
        [(f) => { f.sources.sources.push({ ...f.sources.sources[0]! }); }, /duplicate source id/],
        [(f) => { f.context.claims[0]!.asOf = 'last week'; }, /context\.claims\[0\]: "asOf" must be a date/],
      ];
      for (const [mutate, pattern] of cases) {
        const { facts, content } = parts();
        mutate(facts);
        expectProblem(facts, content, pattern);
      }
    });

    it('for a CBO year-by-year series that does not add up to its 10-year total', () => {
      const { facts, content } = parts();
      const years = ['2027', '2028', '2029', '2030', '2031', '2032', '2033', '2034', '2035', '2036', '2046'];
      const values = Object.fromEntries(years.map((y, i) => [y, i < 10 ? 10 : 600]));
      Object.assign(facts.options.options.p2!, { values: { ...values, '2031': 10 }, total10: 100, confidence: 'cbo-year' });
      delete facts.options.options.p2!.method;
      // The year values include 2046 (600), so they sum to 700, not 100.
      expectProblem(facts, content, /facts\.options\["p2"\]: year values sum to 700, but total10 is 100/);
      facts.options.options.p2!.values['2033'] = null;
      expectProblem(facts, content, /confidence "cbo-year" needs every year; missing 2033/);
      expect(total10Tolerance(1000)).toBe(5);
      expect(total10Tolerance(4000)).toBe(20);
    });

    it('lists every problem at once', () => {
      const { facts, content } = parts();
      content.options[0]!.factId = 'nope';
      content.options[1]!.factId = 'nope-too';
      content.claims = ['ghost'];
      expect(problemsOf(facts, content).length).toBeGreaterThanOrEqual(3);
    });
  });
});

describe('validators on their own', () => {
  it('accept the fixture', () => {
    const { facts, content } = parts();
    expect(validateManifest(facts.sources)).toEqual([]);
    expect(validateContent(content)).toEqual([]);
  });

  it('check retired ids', () => {
    expect(validateRetiredIds({ retired: [{ id: 'd6', was: 'military pay raises' }] })).toEqual([]);
    expect(validateRetiredIds({ retired: [{ id: 'd6', was: 'x' }, { id: 'd6', was: 'y' }] }).join()).toMatch(/duplicate retired id "d6"/);
    expect(validateRetiredIds({ retired: [{ id: 'D6' }] }).join('\n')).toMatch(/must match[\s\S]*"was" must say/);
    expect(validateRetiredIds([])).toEqual(['retired ids: must be { "retired": [{ id, was }] }']);
  });
});
