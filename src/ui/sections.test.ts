import { describe, expect, it } from 'vitest';
import type { Option } from '../engine';
import { coveredNote, replacesNote } from './sections';

const opt = (id: string, title: string): Option => ({ type: 'option', id, title, savings: { '2030': 1, '2036': 2 }, kind: 'spending' });
const big = opt('big', 'Cut the whole budget');
const other = opt('other', 'Freeze the budget');
const third = opt('third', 'Trim grants');

describe('covered options (P2-3)', () => {
  it('names the selected option that contains this one', () => {
    expect(coveredNote({ includedIn: [big], overlaps: [] })).toBe('Included in your plan via “Cut the whole budget”.');
  });

  it('names a selected option that overlaps, with the verb agreeing', () => {
    expect(coveredNote({ includedIn: [], overlaps: [big] })).toBe('Overlaps with “Cut the whole budget”, which is in your plan.');
    expect(coveredNote({ includedIn: [], overlaps: [big, other] })).toBe(
      'Overlaps with “Cut the whole budget” and “Freeze the budget”, which are in your plan.',
    );
  });

  it('lists several, and both relations in one note', () => {
    expect(coveredNote({ includedIn: [big, other, third], overlaps: [] })).toBe(
      'Included in your plan via “Cut the whole budget”, “Freeze the budget” and “Trim grants”.',
    );
    expect(coveredNote({ includedIn: [big], overlaps: [third] })).toBe(
      'Included in your plan via “Cut the whole budget”. Overlaps with “Trim grants”, which is in your plan.',
    );
  });

  it('is null when nothing in the plan covers the option', () => {
    expect(coveredNote({ includedIn: [], overlaps: [] })).toBeNull();
  });

  it('says what picking a bigger option replaces', () => {
    expect(replacesNote([third])).toBe('Choosing it replaces “Trim grants” in your plan.');
    expect(replacesNote([])).toBeNull();
  });
});
