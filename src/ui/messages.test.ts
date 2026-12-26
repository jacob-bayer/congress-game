import { describe, expect, it } from 'vitest';
import type { Option, SelectionChange, Totals, YearTotals } from '../engine';
import { droppedIdsMessage, joinAnd, linkNotices, planSummary, progressText, removedMessage, savedPhrase, toggleAnnouncement, unknownIdsMessage, unknownVehicleMessage } from './messages';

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
      'My Fix the Budget plan closes the gap in 2030 and 2036 with 14 choices. It saves $820 billion in 2030 ($30 billion past the target) and $1,400 billion in 2036 ($30 billion past the target). 38% of the 2036 savings come from tax increases and 62% from spending cuts. https://example.test/#s=d1',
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

describe('sentence pieces', () => {
  it('joins a list for a sentence', () => {
    expect(joinAnd([])).toBe('');
    expect(joinAnd(['A'])).toBe('A');
    expect(joinAnd(['A', 'B'])).toBe('A and B');
    expect(joinAnd(['A', 'B', 'C'])).toBe('A, B and C');
  });

  it('says what a year saves, and how far past the target (no "surplus", no "a $11 billion")', () => {
    const [near, long] = totals([['2030', 790, 820], ['2036', 1370, 1370]], [0, 100]).years;
    expect(savedPhrase(near!)).toBe('$820 billion in 2030 ($30 billion past the target)');
    expect(savedPhrase(totals([['2030', 790, 801]], [0, 100]).years[0]!)).toBe('$801 billion in 2030 ($11 billion past the target)');
    expect(savedPhrase(long!)).toBe('$1,370 billion in 2036');
  });
});

describe('progressText: where the plan stands', () => {
  it('says what is left, what is closed and how far past the target, one sentence per year', () => {
    expect(progressText(totals([['2030', 790, 100], ['2036', 1370, 0]], [0, 0]))).toBe('2030: $690 billion left. 2036: $1,370 billion left.');
    expect(progressText(totals([['2030', 790, 820], ['2036', 1370, 1370]], [0, 100]))).toBe('2030 gap closed, $30 billion past the target. 2036 gap closed.');
  });
});

describe('toggleAnnouncement: what a tick changed, in one message', () => {
  const opt = (id: string, title: string): Option => ({ type: 'option', id, title, savings: { '2030': 1, '2036': 2 }, kind: 'spending' });
  const a = opt('a', 'Cut A');
  const b = opt('b', 'Cut B');
  const open = totals([['2030', 790, 100], ['2036', 1370, 0]], [0, 0]);
  const change = (selected: Option[], deselected: SelectionChange['deselected']): SelectionChange => ({ selection: new Set(selected.map((o) => o.id)), selected, deselected });

  it('names what was selected, replaced in its group, or removed, then the progress', () => {
    expect(toggleAnnouncement({ change: change([a], []), overlaps: [], totals: open, justClosed: false })).toBe('Selected Cut A. 2030: $690 billion left. 2036: $1,370 billion left.');
    expect(toggleAnnouncement({ change: change([a], [{ option: b, reason: { type: 'group', by: a, group: { type: 'group', id: 'g', label: 'Cuts', exclusive: true, options: [a, b] } } }]), overlaps: [], totals: open, justClosed: false })).toBe(
      'Selected Cut A. Replaced Cut B. 2030: $690 billion left. 2036: $1,370 billion left.',
    );
    expect(toggleAnnouncement({ change: change([], [{ option: a, reason: { type: 'toggled' } }]), overlaps: [], totals: open, justClosed: false })).toBe(
      'Removed Cut A. 2030: $690 billion left. 2036: $1,370 billion left.',
    );
  });

  it('adds the overlap notices, the closing line and the verdict, in that order', () => {
    const closed = totals([['2030', 790, 820], ['2036', 1370, 1370]], [0, 100]);
    expect(toggleAnnouncement({ change: change([a], []), overlaps: ['Deselected “Cut B”: already included in “Cut A”.'], totals: closed, justClosed: true, verdict: 'Your plan: Long shot (a bipartisan bill)' })).toBe(
      'Selected Cut A. Deselected “Cut B”: already included in “Cut A”. 2030 gap closed, $30 billion past the target. 2036 gap closed. You closed both gaps. Your plan summary is at the end of the page. Your plan: Long shot (a bipartisan bill)',
    );
  });
});

describe('removedMessage: what taking options out of the plan says', () => {
  const opt = (id: string, title: string): Option => ({ type: 'option', id, title, savings: { '2030': 1, '2036': 2 }, kind: 'spending' });
  it('names one option, counts several in the toast and lists them for screen readers', () => {
    expect(removedMessage([opt('a', 'Cut A')])).toEqual({ toast: 'Removed “Cut A” from your plan.', announcement: 'Removed “Cut A” from your plan.' });
    expect(removedMessage([opt('a', 'Cut A'), opt('b', 'Cut B'), opt('c', 'Cut C')])).toEqual({
      toast: 'Removed 3 options from your plan.',
      announcement: 'Removed “Cut A”, “Cut B” and “Cut C” from your plan.',
    });
  });
});
