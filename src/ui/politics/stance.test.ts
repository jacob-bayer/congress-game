/**
 * The words behind the stance glyphs (stance-line.ts): what screen readers hear and what a hover
 * shows, and how source links are worded. Pure helpers, tested on hand-made values (no DOM needed).
 */
import { describe, expect, it } from 'vitest';
import type { ResolvedSource } from '../../engine';
import { linkDisplay } from './adapter';
import type { CellDisplay } from './display';
import { cellText, noKnownPositions, stanceListLabel, whyDate } from './stance-line';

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

describe('noKnownPositions: when one line replaces five "?" glyphs', () => {
  const none = (a = HOUSE_D) => cell({ actor: a, stance: 'none', stanceLabel: 'No public position found' });

  it('is true only when every actor is unknown', () => {
    expect(noKnownPositions([none(), none(HOUSE_R)])).toBe(true);
    expect(noKnownPositions([none(), cell({ actor: HOUSE_R })])).toBe(false);
  });

  it('treats any known stance, our read included, as a position', () => {
    for (const stance of ['wants', 'open', 'divided', 'opposes', 'rules-out']) {
      expect(noKnownPositions([none(), cell({ actor: HOUSE_R, stance, inferred: true })])).toBe(false);
    }
  });

  it('is false for an empty list, so a row never claims a search it has no cells for', () => {
    expect(noKnownPositions([])).toBe(false);
  });
});

describe('linkDisplay: source link text', () => {
  const source = (over: Partial<ResolvedSource> = {}): ResolvedSource => ({
    sourceId: 'x',
    url: 'https://example.org/a',
    archiveUrl: null,
    title: 'A Headline in the Publisher’s Own Words',
    publisher: 'Example Committee Democrats',
    date: '2026-04-03',
    ...over,
  });

  it('reads "Publisher, date", never the headline', () => {
    expect(linkDisplay(source())).toEqual({ text: 'Example Committee Democrats, Apr 3, 2026', url: 'https://example.org/a' });
  });

  it('is built the same way for every source, whatever its title', () => {
    const short = linkDisplay(source({ title: 'Short' }));
    const long = linkDisplay(source({ title: 'x'.repeat(120) }));
    expect(short.text).toBe(long.text);
  });

  it('keeps partial dates as given in the manifest', () => {
    expect(linkDisplay(source({ date: '2026-12' })).text).toBe('Example Committee Democrats, Dec 2026');
    expect(linkDisplay(source({ date: '2025' })).text).toBe('Example Committee Democrats, 2025');
  });

  it('falls back to the title only when there is no publisher, and to the archive when there is no URL', () => {
    expect(linkDisplay(source({ publisher: '', url: null, archiveUrl: 'https://web.archive.org/x' }))).toEqual({ text: 'A Headline in the Publisher’s Own Words', url: 'https://web.archive.org/x' });
  });
});

describe('stanceListLabel (code review B6)', () => {
  it('names each option\'s list after the option, so 64 lists don\'t share one name', () => {
    expect(stanceListLabel('Where they stand', 'Freeze the defense budget')).toBe('Where they stand: Freeze the defense budget');
    expect(stanceListLabel('Where they stand', 'A')).not.toBe(stanceListLabel('Where they stand', 'B'));
  });
});

describe('whyDate: a Why row shows its date once (ux-retest P3 #5)', () => {
  const date = 'Apr 3, 2026';
  it('shows it when nothing else on the row does', () => {
    expect(whyDate({ date, sources: [{ text: 'Office of Management and Budget' }] })).toBe(date);
  });
  it('leaves it to a source link that ends with it, or to the stale line', () => {
    expect(whyDate({ date, sources: [{ text: `Office of Management and Budget, ${date}` }] })).toBeUndefined();
    expect(whyDate({ date, stale: `Last confirmed ${date}`, sources: [] })).toBeUndefined();
  });
});
