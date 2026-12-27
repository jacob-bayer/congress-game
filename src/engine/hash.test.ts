import { describe, expect, it } from 'vitest';
import { emptySelection, toggle, type Selection } from './engine';
import { decodeSelection, encodeSelection, isPlanHash } from './hash';
import { index2010 as ix, indexPlaceholder, pick, seededRandom } from './fixtures';

const ids = (sel: Selection) => ix.options.filter((o) => sel.has(o.id)).map((o) => o.id);

describe('encodeSelection', () => {
  it('is empty for an empty selection', () => {
    expect(encodeSelection(ix, emptySelection)).toBe('');
  });

  it('writes short ids in page order, whatever order they were picked in', () => {
    expect(encodeSelection(ix, pick(['n7', 'd1', 'm7', 't6']))).toBe('s=d1.m7.t6.n7');
  });

  it('ignores ids the dataset does not have', () => {
    expect(encodeSelection(ix, new Set(['d1', 'zz']))).toBe('s=d1');
  });
});

describe('decodeSelection', () => {
  it('reads a hash with or without the leading #', () => {
    expect(ids(decodeSelection(ix, '#s=d1.m7').selection)).toEqual(['d1', 'm7']);
    expect(ids(decodeSelection(ix, 's=d1.m7').selection)).toEqual(['d1', 'm7']);
  });

  it('returns nothing for empty or unrelated hashes', () => {
    for (const hash of ['', '#', '#s=', '#foo=bar', '#d1.m7', '#s=...']) {
      const { selection, unknown } = decodeSelection(ix, hash);
      expect(selection.size).toBe(0);
      expect(unknown).toEqual([]);
    }
  });

  it('skips and reports unknown ids, once each', () => {
    const { selection, unknown } = decodeSelection(ix, '#s=d1.zz.p1.zz');
    expect(ids(selection)).toEqual(['d1']);
    expect(unknown).toEqual(['zz', 'p1']);
  });

  it('ignores duplicates', () => {
    expect(ids(decodeSelection(ix, '#s=d1.d1.d1').selection)).toEqual(['d1']);
  });

  it('enforces exclusive groups: the later alternative wins', () => {
    expect(ids(decodeSelection(ix, '#s=m6.m7').selection)).toEqual(['m7']);
    expect(ids(decodeSelection(ix, '#s=m7.m6').selection)).toEqual(['m6']);
    expect(ids(decodeSelection(ix, '#s=t1.t2.t3.t6.t7').selection)).toEqual(['t3', 't6', 't7']);
  });

  it('reports the alternatives a later one replaced, in link order', () => {
    expect(decodeSelection(ix, '#s=m6.m7').dropped).toEqual(['m6']);
    expect(decodeSelection(ix, '#s=t1.t2.t3.t6.t7').dropped).toEqual(['t1', 't2']);
    // Picked again later: kept, so not dropped. Unknown and repeated ids aren't dropped either.
    expect(decodeSelection(ix, '#s=m6.m7.m6').dropped).toEqual(['m7']);
    expect(decodeSelection(ix, '#s=d1.d1.zz.m7').dropped).toEqual([]);
    expect(decodeSelection(ix, '').dropped).toEqual([]);
  });

  it('is forgiving about case, spaces, commas and percent-encoding', () => {
    expect(ids(decodeSelection(ix, '#s=D1, M7').selection)).toEqual(['d1', 'm7']);
    expect(ids(decodeSelection(ix, '#s=d1%2Em7%2Cn7').selection)).toEqual(['d1', 'm7', 'n7']);
  });

  it('coexists with other hash parameters', () => {
    expect(ids(decodeSelection(ix, '#x=1&s=d1.n7&y=2').selection)).toEqual(['d1', 'n7']);
  });

  it('round-trips random selections, for every dataset', () => {
    for (const index of [ix, indexPlaceholder]) {
      const rand = seededRandom(7);
      let sel: Selection = emptySelection;
      for (let i = 0; i < 500; i++) {
        sel = toggle(index, sel, index.options[Math.floor(rand() * index.options.length)]!.id);
        const decoded = decodeSelection(index, `#${encodeSelection(index, sel)}`);
        expect([...decoded.selection].sort()).toEqual([...sel].sort());
        expect(decoded.unknown).toEqual([]);
        expect(decoded.dropped).toEqual([]);
      }
    }
  });

  it('a full 2010 plan fits in a short link', () => {
    const everything = pick(ix.options.map((o) => o.id));
    expect(encodeSelection(ix, everything).length).toBeLessThan(110);
  });
});

describe('isPlanHash: which hashes may change the plan', () => {
  it.each(['', '#', '#s=', '#s=d1.m7', 's=d1', '#x=1&s=d1', '#s=zz'])('%j is a plan hash', (hash) => {
    expect(isPlanHash(hash)).toBe(true);
  });

  it.each(['#options', '#your-plan', 'options', '#d1.m7', '#foo=bar', '#S=d1', '#sx=d1'])('%j is an in-page anchor, not a plan', (hash) => {
    expect(isPlanHash(hash)).toBe(false);
  });

  it('every link the app writes is a plan hash', () => {
    for (const sel of [emptySelection, pick(['d1']), pick(ix.options.map((o) => o.id))]) {
      const hash = encodeSelection(ix, sel);
      expect(isPlanHash(hash ? `#${hash}` : '')).toBe(true);
    }
  });
});
