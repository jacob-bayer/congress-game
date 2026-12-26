/**
 * The dataset the app ships, compiled from the facts and content layers (docs/05). The loader and
 * the data guard tests both use this, so they never depend on where the data lives.
 */
import manifest from '../../data/sources/manifest.json';
import baseline from '../../data/facts/baseline.json';
import options from '../../data/facts/options.json';
import context from '../../data/facts/context.json';
import game from '../../data/content/game-2026.json';
import { compileDataset, type Dataset, type Facts } from '../engine';

/**
 * The facts bundle, typed. JSON imports widen string literals (an option's `kind` reads as string), so the
 * type is asserted here; compileDataset validates every field, and the data guard tests compile it.
 */
export const facts = { sources: manifest, baseline, options, context } as unknown as Facts;
/** The game content as read; compileDataset validates it. */
export const content = game;

export function shippedDataset(): Dataset {
  return compileDataset(facts, content);
}
