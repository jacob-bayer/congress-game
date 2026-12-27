import { describe, expect, it } from 'vitest';
import type { Option } from '../engine';
import { amountsPhrase, coveredNote, estimateNote, isEstimate, optionAmount, replacesNote, startsLater } from './option-text';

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

describe('per-option sources (P2-16)', () => {
  it('tags every figure that is not a CBO year value as an estimate', () => {
    expect(isEstimate({ ...big, confidence: 'cbo-year' })).toBe(false);
    for (const confidence of ['cbo-10yr-estimated-years', 'secondary', 'scaled', 'rough']) {
      expect(isEstimate({ ...big, confidence }), confidence).toBe(true);
    }
  });

  it('never tags a dataset that has no confidence levels (the 2010 fixture)', () => {
    expect(isEstimate(big)).toBe(false);
  });

  it('explains the tag with the dataset years', () => {
    expect(estimateNote(['2030', '2036'])).toBe('Not the Congressional Budget Office’s own figures for 2030 and 2036; derived from the source.');
  });
});

describe('zero amounts (P3 #6)', () => {
  const years = ['2030', '2036'];
  const later = { ...big, savings: { '2030': 0, '2036': 43 } };

  it('shows "$0", not "$0 billion"', () => {
    expect(optionAmount(0)).toBe('$0');
    expect(optionAmount(43)).toBe('$43 billion');
    expect(optionAmount(-5)).toBe('−$5 billion');
  });

  it('says when savings start after the near-term year', () => {
    expect(startsLater(later, years, '2030')).toBe(true);
    expect(startsLater(later, years, '2036')).toBe(false);
    expect(startsLater({ ...big, savings: { '2030': 0, '2036': 0 } }, years, '2030')).toBe(false);
    expect(startsLater(big, years, '2030')).toBe(false);
  });

  it('reads a zero as "saves nothing" for screen readers', () => {
    expect(amountsPhrase(later, years)).toBe('Saves nothing in 2030 and saves $43 billion in 2036.');
    expect(amountsPhrase({ ...big, savings: { '2030': 17, '2036': -38 } }, years)).toBe('Saves $17 billion in 2030 and adds $38 billion to the deficit in 2036.');
  });
});
