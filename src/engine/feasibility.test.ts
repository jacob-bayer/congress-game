import { describe, expect, it } from 'vitest';
import { computeTotals } from './engine';
import { closingPlan, maxSavings, paretoPlans } from './feasibility';
import { index2010, index2026, indexPlaceholder, pick } from './fixtures';
import type { DatasetIndex } from './dataset';
import type { Option } from './types';

const isSpending = (o: Option) => o.kind === 'spending';
const isTax = (o: Option) => o.kind === 'tax';

describe('feasibility', () => {
  it('reproduces the 2010 maximums (docs/01 §5.4)', () => {
    expect([maxSavings(index2010, '2015'), maxSavings(index2010, '2030')]).toEqual([1196, 3287]);
    const inSections = (...ids: string[]) => (o: Option) => ids.includes(index2010.categoryOf.get(o.id)!.id);
    const spendingSections = inSections('domestic', 'military', 'health', 'social-security');
    expect([maxSavings(index2010, '2015', spendingSections), maxSavings(index2010, '2030', spendingSections)]).toEqual([473, 1751]);
    const taxSections = inSections('existing-taxes', 'new-taxes');
    expect([maxSavings(index2010, '2015', taxSections), maxSavings(index2010, '2030', taxSections)]).toEqual([723, 1536]);
  });

  it('respects overlaps: the placeholder topline cut never stacks with the cuts it contains', () => {
    for (const plan of paretoPlans(indexPlaceholder)) {
      expect(plan.ids.includes('p7') && (plan.ids.includes('p1') || plan.ids.includes('p6'))).toBe(false);
    }
  });

  it('leaves cost-increasing options out of the best plans', () => {
    for (const plan of paretoPlans(indexPlaceholder)) expect(plan.ids).not.toContain('p16');
  });

  it('returns null when nothing can close both gaps', () => {
    expect(closingPlan(index2010, (o) => o.id === 'd1')).toBeNull();
  });
});

/**
 * docs/03 (Content, feasibility rule): after overlap exclusions, a spending-only plan and a tax-only
 * plan must each be able to close both years. Runs on the shipped 2026 content, so a content change
 * that breaks the rule fails here, and on the fixtures, so the check itself stays exercised.
 */
describe.each([
  ['2010 fixture', index2010],
  ['shipped 2026', index2026],
  ['placeholder fixture', indexPlaceholder],
])('feasibility rule: %s', (_name, index: DatasetIndex) => {
  it.each([
    ['spending-only', isSpending],
    ['tax-only', isTax],
  ])('a %s plan can close both years', (_route, include) => {
    const plan = closingPlan(index, include);
    expect(plan, 'no plan of this kind closes both gaps').not.toBeNull();
    // The plan is real: clicking it in reproduces it exactly and closes both gaps.
    const selection = pick(plan!, index);
    expect(selection.size).toBe(plan!.length);
    expect(computeTotals(index, selection).done).toBe(true);
  });
});
