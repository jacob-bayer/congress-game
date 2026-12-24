/**
 * Share-link ids (docs/05, "Content" and "Id stability" rows). Option ids appear in share links, so
 * an id that shipped must never vanish silently or come back meaning something else.
 *
 * data/content/shipped-ids.json is an append-only registry of every id that has ever shipped.
 * There is no snapshot to update: an id can only leave the page by being retired.
 */
import { describe, expect, it } from 'vitest';
import retiredRaw from '../../data/content/retired-ids.json';
import registryRaw from '../../data/content/shipped-ids.json';
import { ID_PATTERN, indexDataset, validateRetiredIds, type RetiredIds } from '../engine';
import { shippedDataset } from './shipped';

const active = indexDataset(shippedDataset()).options.map((o) => o.id);
const retired = (retiredRaw as RetiredIds).retired.map((r) => r.id);
const registry: string[] = registryRaw.ids;

describe('option ids', () => {
  it('retired-ids.json is valid', () => {
    expect(validateRetiredIds(retiredRaw)).toEqual([]);
  });

  it('shipped-ids.json is a sorted list of unique, link-safe ids', () => {
    expect(registry.filter((id) => !ID_PATTERN.test(id))).toEqual([]);
    expect(registry.filter((id, i) => registry.indexOf(id) !== i)).toEqual([]);
    const sorted = [...registry].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    expect(registry, 'keep shipped-ids.json sorted').toEqual(sorted);
  });

  it('every active id is in the registry', () => {
    expect(active.filter((id) => !registry.includes(id)).map((id) => `add '${id}' to shipped-ids.json`)).toEqual([]);
  });

  it('every registry id is active or retired', () => {
    const gone = registry.filter((id) => !active.includes(id) && !retired.includes(id));
    expect(gone.map((id) => `'${id}' was removed: retire it in retired-ids.json or restore it`)).toEqual([]);
  });

  it('no id is both active and retired', () => {
    expect(active.filter((id) => retired.includes(id)).map((id) => `'${id}' is active but listed in retired-ids.json`)).toEqual([]);
  });

  it('every retired id is in the registry', () => {
    expect(retired.filter((id) => !registry.includes(id)).map((id) => `add '${id}' to shipped-ids.json`)).toEqual([]);
  });
});
