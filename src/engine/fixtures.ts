/**
 * Test helpers. Imported only by *.test.ts files, never by the app, so nothing here reaches the
 * production bundle (vite.config.ts fails the build if a fixture does).
 */
import raw2010 from '../data/budget-2010.json';
import raw2026 from '../data/budget-2026.json';
import rawPlaceholder from './placeholder.fixture.json';
import { indexDataset, parseDataset } from './dataset';
import { emptySelection, select, type Selection } from './engine';

/** The 2010 NYT puzzle (dev/test fixture). */
export const index2010 = indexDataset(parseDataset(raw2010));
/**
 * The shipped 2026 content, owned by the content editor. Tests on it check content rules only
 * (it parses, follows the box-scale and feasibility rules, isn't a placeholder), never its values.
 */
export const index2026 = indexDataset(parseDataset(raw2026));
/**
 * The dummy dataset the app was built against, frozen as a test fixture: $5B boxes, an exclusive
 * and a non-exclusive group, an overlap (p7 excludes p1 and p6), a hybrid (p4), a fractional amount
 * (p5) and a cost-increasing option (p16). Tests that need known values use this.
 */
export const indexPlaceholder = indexDataset(parseDataset(rawPlaceholder));

/** Selects ids in order, the way a player clicking them would. */
export function pick(ids: string[], index = index2010): Selection {
  return ids.reduce<Selection>((sel, id) => select(index, sel, id), emptySelection);
}

/** Small seeded PRNG (mulberry32) so randomized tests are reproducible. */
export function seededRandom(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
