/**
 * Dev-only data never ships. vite.config.ts fails a production build when a module matching
 * DEV_ONLY_MODULES lands in the bundle; these tests keep that pattern and the loader honest without
 * running a build.
 */
import { describe, expect, it } from 'vitest';
import { DEV_ONLY_MODULES } from '../../vite.config';
import { assessPlan, coverageAudit, emptySelection, indexDataset, ROLES } from '../engine';
import { fixturePolitics } from './politics-fixture';
import { fs, repoRoot } from '../test-support/node';

const srcFiles = fs.readdirSync(new URL('src/', repoRoot), { recursive: true }).map((f) => `src/${f}`);

describe('the build guard pattern', () => {
  it('covers every fixture and dev-only loader in src', () => {
    const devOnly = srcFiles.filter((f) => /\.fixture\.json$|budget-2010\.json$|politics-fixture\.ts$/.test(f));
    expect(devOnly.length).toBeGreaterThanOrEqual(8);
    expect(devOnly.filter((f) => !DEV_ONLY_MODULES.test(f))).toEqual([]);
  });
  it('does not match the shipped loader and data modules', () => {
    for (const f of ['src/data/load.ts', 'src/data/politics.ts', 'src/data/shipped.ts', 'data/content/politics-2026.json', 'data/facts/positions.json']) expect(DEV_ONLY_MODULES.test(f), f).toBe(false);
  });
});

describe('the loader reaches dev-only modules only behind import.meta.env.DEV', () => {
  const load = fs.readFileSync(new URL('src/data/load.ts', repoRoot), 'utf8');
  it('has no static import of a dev-only module', () => {
    const statics = [...load.matchAll(/^import\s[^;]*from\s+'([^']+)'/gm)].map((m) => m[1]!);
    expect(statics.filter((s) => DEV_ONLY_MODULES.test(s))).toEqual([]);
  });
  it('guards every dynamic import of one', () => {
    const lines = load.split('\n');
    lines.forEach((line, i) => {
      const m = line.match(/import\('([^']+)'\)/);
      if (!m || !DEV_ONLY_MODULES.test(m[1]!)) return;
      const guard = lines.slice(Math.max(0, i - 3), i).join('\n');
      expect(guard, `load.ts:${i + 1}`).toMatch(/import\.meta\.env\.DEV &&/);
    });
  });
  it('the drafts mode is guarded too', () => expect(load).toMatch(/import\.meta\.env\.DEV && politicsMode === 'drafts'/));
});

describe('?politics=fixture', () => {
  const { dataset, politics } = fixturePolitics('2026-12-24');
  const index = indexDataset(dataset);
  it('compiles on the placeholder dataset with every record shipped', () => {
    expect(dataset.placeholder).toBe(true);
    expect(politics.drafts).toEqual([]);
    expect(politics.positions.size).toBeGreaterThanOrEqual(20);
  });
  it('fills most area cells for every role', () => {
    for (const row of coverageAudit(politics).rows) expect(row.noPositionShare, row.role).toBeLessThanOrEqual(0.5);
    expect(new Set([...politics.positions.values()].map((p) => p.actor))).toEqual(new Set(ROLES));
  });
  it('rates plans', () => expect(assessPlan(politics, index, emptySelection).overall).toBe('path'));
});
