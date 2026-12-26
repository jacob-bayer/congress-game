/** optionKey (code review B7, test gap 1): the row's fingerprint changes whenever anything the row shows changes. */
import { describe, expect, it } from 'vitest';
import { optionKey } from './adapter';
import type { CellDisplay, OptionDisplay } from './display';

const cell: CellDisplay = {
  actor: { role: 'house-majority', label: 'House Majority', group: 'House', short: 'M' },
  stance: 'opposes',
  stanceLabel: 'Opposes',
  inferred: false,
  quote: 'A quote.',
  evidence: 'Statement',
  date: 'Dec 5, 2026',
  sources: [{ text: 'Publisher, Dec 5, 2026', url: 'https://example.test/a' }],
};
const display: OptionDisplay = {
  cells: [cell],
  ownTemplate: 'On its own: {rating}',
  own: { key: 'trade', label: 'Needs a trade' },
  notes: [],
  optionNotes: [],
  foot: 'Positions on this option alone.',
};

describe('optionKey', () => {
  const base = optionKey(display);
  const withCell = (patch: Partial<CellDisplay>) => optionKey({ ...display, cells: [{ ...cell, ...patch }] });

  it('is stable for the same display', () => {
    expect(optionKey(structuredClone(display))).toBe(base);
  });

  it('changes when a cell keeps its stance, quote and date but its sources, evidence or notes change', () => {
    expect(withCell({ sources: [{ text: 'Publisher, Dec 5, 2026', url: 'https://example.test/b' }] })).not.toBe(base);
    expect(withCell({ sources: [{ text: 'Another publisher, Dec 5, 2026', url: 'https://example.test/a' }] })).not.toBe(base);
    expect(withCell({ evidence: 'Our read' })).not.toBe(base);
    expect(withCell({ notes: ['A note.'] })).not.toBe(base);
  });

  it('changes with the rating, the vehicle note, the reasons and the footer', () => {
    expect(optionKey({ ...display, own: { key: 'path', label: 'Has a path' } })).not.toBe(base);
    expect(optionKey({ ...display, ineligible: 'Not on this bill' })).not.toBe(base);
    expect(optionKey({ ...display, notes: [{ gate: 'Bill', text: 'A reason.', sources: [{ text: 'Rules', url: 'https://example.test/r' }] }] })).not.toBe(base);
    expect(optionKey({ ...display, optionNotes: [{ text: 'A note.', sources: [] }] })).not.toBe(base);
    expect(optionKey({ ...display, foot: 'Another footer.' })).not.toBe(base);
  });
});
