/**
 * The words behind the stance glyphs (stance-line.ts): what screen readers hear and what a hover
 * shows. Pure helpers, tested on hand-made display values (no DOM needed).
 */
import { describe, expect, it } from 'vitest';
import type { CellDisplay } from './display';
import { cellText } from './stance-line';

const actor = (role: string, label: string, group: string, short: string) => ({ role, label, group, short });
const HOUSE_D = actor('house-majority', 'House Democrats', 'House', 'D');
const HOUSE_R = actor('house-minority', 'House Republicans', 'House', 'R');

function cell(over: Partial<CellDisplay> & Pick<CellDisplay, 'actor'>): CellDisplay {
  return { stance: 'opposes', stanceLabel: 'Opposes', inferred: false, sources: [], ...over };
}

describe('cellText: what a glyph means, in words', () => {
  it('names the actor and the stance', () => {
    expect(cellText(cell({ actor: HOUSE_D }))).toBe('House Democrats: Opposes');
    expect(cellText(cell({ actor: HOUSE_D, stance: 'none', stanceLabel: 'No public position found' }))).toBe('House Democrats: No public position found');
  });

  it('adds the evidence only for "our read" cells, which the glyph marks with a dashed outline', () => {
    expect(cellText(cell({ actor: HOUSE_D, evidence: 'Official statement' }))).toBe('House Democrats: Opposes');
    expect(cellText(cell({ actor: HOUSE_D, inferred: true, evidence: 'Our read' }))).toBe('House Democrats: Opposes (Our read)');
  });

  it('uses one template for both parties', () => {
    const d = cellText(cell({ actor: HOUSE_D, inferred: true, evidence: 'Our read' }));
    const r = cellText(cell({ actor: HOUSE_R, inferred: true, evidence: 'Our read' }));
    expect(r).toBe(d.replace('House Democrats', 'House Republicans'));
  });
});
