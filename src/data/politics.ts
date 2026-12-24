/**
 * The political layer the app ships (docs/politics/00-synthesis.md §3). positions.json and
 * procedure.json are optional: until both exist, there is no layer and the game works unchanged.
 * import.meta.glob resolves to {} for a missing file, so the build never depends on them.
 */
import politicsContent from '../../data/content/politics-2026.json';
import { compilePolitics, type CompileOptions, type DatasetIndex, type Politics, type PoliticsContent, type PoliticsFacts } from '../engine';
import { facts } from './shipped';

const files = import.meta.glob<unknown>(['../../data/facts/positions.json', '../../data/facts/procedure.json'], { eager: true, import: 'default' });

/** The raw files, or undefined while a teammate hasn't added them yet. */
export const positionsRaw: unknown = files['../../data/facts/positions.json'];
export const procedureRaw: unknown = files['../../data/facts/procedure.json'];
export const content = politicsContent as unknown as PoliticsContent;

/** The facts bundle compilePolitics takes, or null until both files exist. */
export function politicsFacts(): PoliticsFacts | null {
  if (positionsRaw === undefined || procedureRaw === undefined) return null;
  return { sources: facts.sources, positions: positionsRaw, procedure: procedureRaw, context: facts.context } as unknown as PoliticsFacts;
}

/** Compiles the shipped layer, or returns null when its facts aren't there yet. Throws on invalid data. */
export function shippedPolitics(index: DatasetIndex, options: CompileOptions = {}): Politics | null {
  const f = politicsFacts();
  return f ? compilePolitics(f, content, index, options) : null;
}
