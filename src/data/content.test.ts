/**
 * Guards on the shipped content (docs/05, "Content" and "Compile" rows). These check rules, never
 * specific numbers, so editing content keeps them green as long as the rules hold.
 */
import { describe, expect, it } from 'vitest';
import {
  chooseBoxScale,
  closingPlan,
  computeTotals,
  decodeSelection,
  emptySelection,
  encodeSelection,
  ID_PATTERN,
  indexDataset,
  select,
  toggle,
  validateContent,
  validateFacts,
  type Option,
  type Selection,
} from '../engine';
import { content, facts, shippedDataset } from './shipped';

const dataset = shippedDataset();
const index = indexDataset(dataset);

describe('facts and content', () => {
  it('validate with no problems', () => {
    expect(validateFacts(facts)).toEqual([]);
    expect(validateContent(content)).toEqual([]);
  });

  // docs/05 "Compile" row: the gaps computed from the baseline match the published targets
  // (docs/03, Content: $790B in FY2030 and $1,370B in FY2036). If a fact correction or a rule change
  // moves them, update docs/03 and this test together, deliberately.
  it('the computed gaps match the published targets', () => {
    expect(dataset.years).toEqual(['2030', '2036']);
    expect(dataset.targets).toEqual({ '2030': 790, '2036': 1370 });
  });
});

describe('shipped content', () => {
  it('is real content, not the placeholder', () => {
    expect(dataset.placeholder).not.toBe(true);
    expect(dataset.title).not.toMatch(/PLACEHOLDER/i);
  });

  it('uses the box scale the docs/03 #4 rule gives for its long-term gap', () => {
    expect(dataset.boxScale).toBe(chooseBoxScale(dataset.targets[index.longYear]!));
  });

  it('has short, link-safe option ids', () => {
    for (const o of index.options) {
      expect(o.id).toMatch(ID_PATTERN);
      expect(o.id.length, `id "${o.id}" is long for share links`).toBeLessThanOrEqual(12);
    }
  });

  // docs/03 feasibility rule: after overlap exclusions, a spending-only plan and a tax-only plan
  // must each be able to close both years.
  it.each([
    ['spending-only', (o: Option) => o.kind === 'spending'],
    ['tax-only', (o: Option) => o.kind === 'tax'],
  ])('a %s plan can close both years', (_route, include) => {
    const plan = closingPlan(index, include);
    expect(plan, 'no plan of this kind closes both gaps').not.toBeNull();
    const selection = plan!.reduce<Selection>((sel, id) => select(index, sel, id), emptySelection);
    expect(selection.size).toBe(plan!.length);
    expect(computeTotals(index, selection).done).toBe(true);
  });

  it('round-trips share links', () => {
    let sel: Selection = emptySelection;
    let seed = 11;
    for (let i = 0; i < 300; i++) {
      seed = (seed * 48271) % 2147483647;
      sel = toggle(index, sel, index.options[seed % index.options.length]!.id);
      const decoded = decodeSelection(index, `#${encodeSelection(index, sel)}`);
      expect([...decoded.selection].sort()).toEqual([...sel].sort());
    }
  });
});
