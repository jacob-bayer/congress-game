/**
 * Guards on the shipped political layer (docs/politics/00-synthesis.md §3, "New boundary tests").
 * Each file is checked as soon as it exists; the cross-file checks wait until both facts files do.
 */
import { describe, expect, it } from 'vitest';
import { bannedWordsIn, compilePolitics, contentStrings, coverageAudit, indexDataset, VEHICLES, validatePoliticsContent, validatePositions, validateProcedure, type PositionsFile } from '../engine';
import { content, politicsFacts, positionsRaw, procedureRaw } from './politics';
import { politicsReport } from './politics-report';
import { shippedDataset } from './shipped';

const index = indexDataset(shippedDataset());
const banned = content.bannedWords;

describe('politics content', () => {
  it('validates', () => expect(validatePoliticsContent(content)).toEqual([]));
  it('passes the vocabulary lint', () => {
    expect(contentStrings(content).flatMap((s) => bannedWordsIn(s.text, banned).map((w) => `${s.path}: "${w}"`))).toEqual([]);
  });
});

describe.skipIf(procedureRaw === undefined)('procedure.json', () => {
  it('validates (seats sum to chamber sizes, eligibility tagged once per vehicle)', () => expect(validateProcedure(procedureRaw)).toEqual([]));
});

describe.skipIf(positionsRaw === undefined)('positions.json', () => {
  it('validates (source, asOf, evidence, reviewers; inferred never rules-out)', () => expect(validatePositions(positionsRaw)).toEqual([]));
  it('our own words (rationale, notes) pass the vocabulary lint', () => {
    const recs = (positionsRaw as PositionsFile).positions ?? [];
    const hits = recs.flatMap((r) => [r.rationale, r.notes].filter((t): t is string => !!t).flatMap((t) => bannedWordsIn(t, banned).map((w) => `${r.id}: "${w}"`)));
    expect(hits).toEqual([]);
  });
});

describe.skipIf(politicsFacts() === null)('the compiled layer', () => {
  const p = () => compilePolitics(politicsFacts()!, content, index);
  it('compiles against the shipped game', () => expect(p).not.toThrow());
  it('every shipped option has an area', () => {
    const politics = p();
    expect(index.options.filter((o) => !politics.areaOf.has(o.id)).map((o) => o.id)).toEqual([]);
  });
  it('every shipped option has an eligibility tag for every vehicle', () => {
    const politics = p();
    const missing = index.options.flatMap((o) => VEHICLES.filter((v) => !politics.eligibility.get(o.id)?.[v]?.status).map((v) => `${o.id}/${v}`));
    expect(missing).toEqual([]);
  });
  it('drafts compile too (the ?politics=drafts view and check:politics)', () => expect(() => compilePolitics(politicsFacts()!, content, index, { includeDrafts: true })).not.toThrow());
  it('the check:politics report runs and finds no validation errors', () => expect(politicsReport('2026-12-24').errors).toEqual([]));
  it('every shipped position has two reviewers (drafts are left out)', () => {
    for (const pos of p().positions.values()) expect(new Set(pos.reviewers).size).toBeGreaterThanOrEqual(2);
  });
  it('the coverage audit is within tolerance, or the difference is documented', () => {
    const audit = coverageAudit(p());
    expect({ ok: audit.ok, difference: audit.difference }).toMatchObject({ ok: true });
  });
});
