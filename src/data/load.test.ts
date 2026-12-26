/**
 * loadDataset (src/data/load.ts): which dataset and political layer each URL gets, in dev (Vitest
 * runs with import.meta.env.DEV true) and with DEV stubbed to false, as in a production build.
 * dev-only.test.ts checks the source patterns that keep the fixtures out of the bundle.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadDataset } from './load';
import { shippedPolitics } from './politics';
import { shippedDataset } from './shipped';
import { indexDataset } from '../engine';

const shipped = shippedDataset();
const shippedLayer = shippedPolitics(indexDataset(shipped))!;

let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('loadDataset in dev', () => {
  it('serves the shipped 2026 game and political layer by default', async () => {
    const loaded = await loadDataset('');
    expect(loaded.dataset).toEqual(shipped);
    expect(loaded.devLabel).toBeUndefined();
    expect(loaded.politics?.positions.size).toBe(shippedLayer.positions.size);
    expect(warn).not.toHaveBeenCalled();
  });

  it('reads window.location.search when no search is given', async () => {
    vi.stubGlobal('window', { location: { search: '?data=2010' } });
    expect((await loadDataset()).dataset.id).toBe('2010');
  });

  it('?data=2026 is the default, without a warning', async () => {
    const loaded = await loadDataset('?data=2026');
    expect(loaded.dataset).toEqual(shipped);
    expect(warn).not.toHaveBeenCalled();
  });

  it('?data=2010 loads the 2010 fixture, labeled, with no political layer', async () => {
    const loaded = await loadDataset('?data=2010');
    expect(loaded.dataset.id).toBe('2010');
    expect(loaded.devLabel).toMatch(/^Dev fixture: 2010/);
    expect(loaded).not.toHaveProperty('politics');
  });

  it('?politics=fixture loads the placeholder game with the synthetic layer, labeled', async () => {
    const loaded = await loadDataset('?politics=fixture');
    expect(loaded.dataset.placeholder).toBe(true);
    expect(loaded.devLabel).toMatch(/^Dev fixture: synthetic politics/);
    expect(loaded.politics?.drafts).toEqual([]);
    expect(loaded.politics?.positions.size).toBeGreaterThan(0);
  });

  it('?politics=fixture wins over ?data=', async () => {
    expect((await loadDataset('?data=2010&politics=fixture')).dataset.placeholder).toBe(true);
  });

  it('?politics=drafts includes the draft records, labeled', async () => {
    const loaded = await loadDataset('?politics=drafts');
    expect(loaded.dataset).toEqual(shipped);
    expect(loaded.devLabel).toMatch(/^Dev: draft positions/);
    expect(loaded.politics?.drafts).toEqual([]);
    expect(loaded.politics?.positions.size).toBe(shippedLayer.positions.size + shippedLayer.drafts.length);
    for (const id of shippedLayer.drafts) expect(loaded.politics?.positions.has(id), id).toBe(true);
  });

  it('warns about an unknown ?data= and loads 2026', async () => {
    const loaded = await loadDataset('?data=1999');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Unknown dataset "1999"'));
    expect(loaded.dataset).toEqual(shipped);
    expect(loaded.politics).toBeDefined();
  });

  it('warns about an unknown ?politics= and loads the shipped layer', async () => {
    const loaded = await loadDataset('?politics=everything');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Unknown politics mode "everything"'));
    expect(loaded.devLabel).toBeUndefined();
    expect(loaded.politics?.positions.size).toBe(shippedLayer.positions.size);
  });
});

describe('loadDataset in a production build (DEV false)', () => {
  beforeEach(() => {
    vi.stubEnv('DEV', false);
  });

  it.each(['?politics=fixture', '?data=2010', '?politics=drafts', '?data=1999&politics=nope'])('ignores %s and serves the shipped game, silently', async (search) => {
    const loaded = await loadDataset(search);
    expect(loaded.dataset).toEqual(shipped);
    expect(loaded.devLabel).toBeUndefined();
    expect(loaded.politics?.positions.size).toBe(shippedLayer.positions.size);
    expect(loaded.politics?.drafts).toEqual(shippedLayer.drafts);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('the political layer as load.ts compiles it', () => {
  const shippedPoliticsMock = vi.fn();
  /** load.ts with ./politics replaced, so its compile can be watched or made to fail. */
  async function loaderWith(impl: (...args: unknown[]) => unknown) {
    shippedPoliticsMock.mockReset().mockImplementation(impl);
    vi.resetModules();
    vi.doMock('./politics', () => ({ shippedPolitics: shippedPoliticsMock }));
    return (await import('./load')).loadDataset;
  }
  afterEach(() => {
    vi.doUnmock('./politics');
    vi.resetModules();
    vi.useRealTimers();
  });

  it("is compiled for the player's local date, not the UTC one", async () => {
    vi.stubEnv('TZ', 'America/New_York'); // Node applies a TZ change at once
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 24, 23, 30)); // 11:30 pm in New York: already Dec 25 in UTC
    const load = await loaderWith(() => null);
    await load('');
    await load('?politics=drafts');
    expect(shippedPoliticsMock.mock.calls.map((c) => c[1])).toEqual([
      { today: '2026-12-24', includeDrafts: false },
      { today: '2026-12-24', includeDrafts: true },
    ]);
  });

  it('is left out when its facts are missing', async () => {
    const load = await loaderWith(() => null);
    const loaded = await load('');
    expect(loaded).not.toHaveProperty('politics');
    expect(loaded.dataset).toEqual(shipped);
  });

  it('is left out, with the error logged, when it fails to compile; the game still loads', async () => {
    const load = await loaderWith(() => {
      throw new Error('positions.json: bad record');
    });
    const loaded = await load('');
    expect(loaded).not.toHaveProperty('politics');
    expect(loaded.dataset).toEqual(shipped);
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ message: 'positions.json: bad record' }));
    expect(await load('?politics=drafts')).not.toHaveProperty('politics');
  });
});
