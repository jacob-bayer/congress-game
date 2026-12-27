/**
 * What the "Where they stand" surfaces show from the shipped positions (stance package): research
 * notes stay out of the UI, player-facing notes still reach it, and source links never use headlines.
 */
import { describe, expect, it } from 'vitest';
import { areaCell, areaOverrides, indexDataset, validatePositions, type PositionsFile } from '../engine';
import { cellDisplay, linkDisplay } from '../ui/politics/adapter';
import { positionsRaw, shippedPolitics } from './politics';
import { shippedDataset } from './shipped';

const index = indexDataset(shippedDataset());
const p = shippedPolitics(index);
const records = ((positionsRaw as PositionsFile | undefined)?.positions ?? []);

describe.skipIf(!p)('research notes', () => {
  /** Every cell the table and the Why panels can show, as the components receive it. */
  const shown = () => {
    const politics = p!;
    const cells = politics.areas.flatMap((area) => [
      ...politics.actors.map((a) => areaCell(politics, area.id, a.role)),
      ...areaOverrides(politics, area.id).flatMap((o) => o.cells),
    ]);
    return JSON.stringify(cells.map((c) => cellDisplay(politics, c)));
  };

  it('exist in the shipped data (maintainer notes were moved out of "notes")', () => {
    expect(records.filter((r) => r.researchNotes).length).toBeGreaterThan(0);
  });

  it('never reach what the UI renders', () => {
    const text = shown();
    const leaks = records.filter((r) => r.researchNotes && text.includes(JSON.stringify(r.researchNotes).slice(1, -1)));
    expect(leaks.map((r) => r.id)).toEqual([]);
  });

  it('leave the player-facing notes of the same records in place', () => {
    const text = shown();
    const kept = records.filter((r) => r.researchNotes && r.notes);
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.filter((r) => !text.includes(JSON.stringify(r.notes).slice(1, -1))).map((r) => r.id)).toEqual([]);
  });

  it('must be a non-empty string when present', () => {
    const raw = structuredClone(positionsRaw) as PositionsFile;
    (raw.positions[0] as unknown as Record<string, unknown>).researchNotes = '';
    expect(validatePositions(raw).some((m) => m.includes('"researchNotes" must be a non-empty string'))).toBe(true);
  });
});

describe.skipIf(!p)('source link text on shipped data', () => {
  it('is "Publisher, date" for every source a position cites, never a headline', () => {
    const politics = p!;
    const cited = politics.areas.flatMap((area) => [
      ...politics.actors.map((a) => areaCell(politics, area.id, a.role)),
      ...areaOverrides(politics, area.id).flatMap((o) => o.cells),
    ]).flatMap((c) => c.sources);
    expect(cited.length).toBeGreaterThan(0);
    const headlines = cited.filter((s) => s.title !== s.publisher).map((s) => linkDisplay(s).text).filter((t) => cited.some((s) => s.title === t));
    expect(headlines).toEqual([]);
    expect(cited.filter((s) => !linkDisplay(s).text.startsWith(`${s.publisher}, `)).map((s) => s.sourceId)).toEqual([]);
  });
});
