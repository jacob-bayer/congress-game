import { describe, expect, it } from 'vitest';
import { emptySelection, indexDataset, select, type Dataset, type Option } from '../engine';
import { removeFromPlan } from './plan-edits';

const opt = (id: string, savings: number): Option => ({ type: 'option', id, title: `Option ${id}`, savings: { '2030': savings, '2036': savings }, kind: 'spending' });
const dataset: Dataset = {
  id: 'test',
  title: 'Test',
  intro: '',
  unit: 'billions',
  years: ['2030', '2036'],
  targets: { '2030': 10, '2036': 10 },
  boxScale: 1,
  notes: [],
  sources: [],
  categories: [{ id: 'c', title: 'C', items: [opt('a', 1), opt('b', 2), opt('c', 3), opt('d', 4)] }],
};
const index = indexDataset(dataset);
const plan = ['a', 'b', 'c'].reduce((sel, id) => select(index, sel, id), emptySelection);

describe('removeFromPlan: the shell side of onRemove (the bill gate\'s "Remove these N")', () => {
  it('takes the given options out and leaves the rest of the plan as it was', () => {
    const { selection, removed } = removeFromPlan(index, plan, ['c', 'a']);
    expect([...selection]).toEqual(['b']);
    // In plan (page) order, whatever order the ids came in.
    expect(removed.map((o) => o.id)).toEqual(['a', 'c']);
  });

  it('ignores ids that are not in the plan, and never changes the plan it was given', () => {
    const { selection, removed } = removeFromPlan(index, plan, ['d', 'b']);
    expect([...selection].sort()).toEqual(['a', 'c']);
    expect(removed.map((o) => o.id)).toEqual(['b']);
    expect([...plan].sort()).toEqual(['a', 'b', 'c']);
    expect(removeFromPlan(index, plan, ['d']).removed).toEqual([]);
  });
});
