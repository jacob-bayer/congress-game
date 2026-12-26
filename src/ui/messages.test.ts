import { describe, expect, it } from 'vitest';
import type { Totals, YearTotals } from '../engine';
import { droppedIdsMessage, linkNotices, planSummary, unknownIdsMessage, unknownVehicleMessage } from './messages';

describe('link notices', () => {
  it('count options that no longer exist, and options a later choice replaced', () => {
    expect(unknownIdsMessage(1)).toBe('This link included 1 option that no longer exists; it was skipped.');
    expect(unknownIdsMessage(3)).toBe('This link included 3 options that no longer exist; they were skipped.');
    expect(droppedIdsMessage(1)).toBe("This link included 1 option that can't be combined with a later choice in it; it was skipped.");
    expect(droppedIdsMessage(2)).toBe("This link included 2 options that can't be combined with later choices in it; they were skipped.");
  });

  it('name the fallback for an unknown bill', () => {
    expect(unknownVehicleMessage('Best available')).toBe('This link named a bill that isn\'t in the game; showing "Best available" instead.');
  });

  it('list every problem with a link, and nothing for a clean one', () => {
    expect(linkNotices({ unknown: [], dropped: [] }, 'Best available')).toEqual([]);
    expect(linkNotices({ unknown: ['zz'], dropped: ['o1', 'o2'], unknownVehicle: 'x' }, 'Best available')).toEqual([
      unknownIdsMessage(1),
      droppedIdsMessage(2),
      unknownVehicleMessage('Best available'),
    ]);
    // Without the political layer, a bill in the link means nothing.
    expect(linkNotices({ unknown: [], dropped: [], unknownVehicle: 'x' })).toEqual([]);
  });
});

/** Totals shaped like computeTotals' output, from each year's target and net savings. */
function totals(years: [string, number, number][], split: [number, number]): Totals {
  const list: YearTotals[] = years.map(([year, target, saved]) => ({
    year,
    target,
    saved,
    tax: 0,
    spending: saved,
    added: 0,
    remaining: Math.max(0, target - saved),
    surplus: Math.max(0, saved - target),
    closed: saved >= target,
    shareOfGap: saved / target,
  }));
  return {
    years: list,
    byYear: Object.fromEntries(list.map((t) => [t.year, t])),
    split: { year: '2036', tax: split[0] / 100, spending: split[1] / 100, taxPercent: split[0], spendingPercent: split[1] },
    done: list.every((t) => t.closed),
  };
}

describe('planSummary: the text "Copy summary" copies', () => {
  const url = 'https://example.test/#s=d1';

  it('states what a finished plan saves, its split and its link, with no politics', () => {
    expect(planSummary({ title: 'Fix the Budget', totals: totals([['2030', 790, 820], ['2036', 1370, 1400]], [38, 62]), choices: 14, url })).toBe(
      'My Fix the Budget plan closes the gap in 2030 and 2036 with 14 choices. It saves $820 billion in 2030 (a $30 billion surplus) and $1,400 billion in 2036 (a $30 billion surplus). 38% of the 2036 savings come from tax increases and 62% from spending cuts. https://example.test/#s=d1',
    );
    expect(planSummary({ title: 'Fix the Budget', totals: totals([['2030', 790, 790], ['2036', 1370, 1370]], [0, 100]), choices: 1, url })).toContain(
      'with 1 choice. It saves $790 billion in 2030 and $1,370 billion in 2036. 0% of the 2036 savings',
    );
  });

  it('says what is left for an unfinished plan', () => {
    expect(planSummary({ title: 'Fix the Budget', totals: totals([['2030', 790, 800], ['2036', 1370, 900]], [10, 90]), choices: 3, url })).toBe(
      'My Fix the Budget plan so far: 3 choices, the 2030 gap closed and $470 billion left to close in 2036. https://example.test/#s=d1',
    );
  });
});
