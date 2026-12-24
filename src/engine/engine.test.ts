import { describe, expect, it } from 'vitest';
import {
  boxCounts,
  computeTotals,
  deselect,
  emptySelection,
  select,
  selectedOptions,
  splitOf,
  toggle,
  yearTotals,
  type Selection,
  type YearTotals,
} from './engine';
import type { DatasetIndex } from './dataset';
import type { Category, Option } from './types';
import { index2010 as ix, indexPlaceholder, pick, seededRandom } from './fixtures';

const saved = (sel: Selection, index: DatasetIndex = ix) =>
  computeTotals(index, sel).years.map((t) => t.saved);

describe('selection', () => {
  it('toggles a standalone option on and off', () => {
    let sel = toggle(ix, emptySelection, 'd1');
    expect([...sel]).toEqual(['d1']);
    sel = toggle(ix, sel, 'd1');
    expect(sel.size).toBe(0);
  });

  it('never mutates the selection it was given', () => {
    const before = pick(['d1', 'm6']);
    const snapshot = [...before];
    toggle(ix, before, 'm7');
    toggle(ix, before, 'd1');
    select(ix, before, 'd2');
    deselect(ix, before, 'm6');
    expect([...before]).toEqual(snapshot);
  });

  it('select and deselect are idempotent', () => {
    const sel = pick(['d1']);
    expect(select(ix, sel, 'd1')).toBe(sel);
    expect(deselect(ix, sel, 'd2')).toBe(sel);
  });

  it('throws on unknown ids', () => {
    expect(() => toggle(ix, emptySelection, 'zz')).toThrow(/Unknown option/);
    expect(() => select(ix, emptySelection, 'zz')).toThrow();
    expect(() => deselect(ix, emptySelection, 'zz')).toThrow();
  });

  describe('exclusive groups (choose one or none)', () => {
    it('selecting an alternative replaces the other', () => {
      const sel = toggle(ix, pick(['m6']), 'm7');
      expect(sel.has('m7')).toBe(true);
      expect(sel.has('m6')).toBe(false);
    });

    it('clicking the selected alternative again leaves none selected', () => {
      const sel = toggle(ix, pick(['m7']), 'm7');
      expect(sel.has('m6') || sel.has('m7')).toBe(false);
    });

    it('works for the three-way estate tax group and leaves other picks alone', () => {
      let sel = pick(['d1', 't1', 't6']);
      sel = toggle(ix, sel, 't3');
      expect(selectedOptions(ix, sel).map((o) => o.id)).toEqual(['d1', 't3', 't6']);
      sel = toggle(ix, sel, 't2');
      expect(selectedOptions(ix, sel).map((o) => o.id)).toEqual(['d1', 't2', 't6']);
    });

    it('groups are independent of each other', () => {
      const sel = pick(['m7', 'h3', 's2', 't3', 't5', 'n3']);
      expect(sel.size).toBe(6);
    });
  });

  it('non-exclusive group (the Bush tax cuts) allows both options', () => {
    const sel = pick(['t6', 't7']);
    expect(sel.has('t6') && sel.has('t7')).toBe(true);
  });

  it('keeps the invariant under random clicking', () => {
    const rand = seededRandom(42);
    let sel: Selection = emptySelection;
    for (let i = 0; i < 2000; i++) {
      const option = ix.options[Math.floor(rand() * ix.options.length)]!;
      sel = toggle(ix, sel, option.id);
      for (const category of ix.dataset.categories) {
        for (const item of category.items) {
          if (item.type === 'group' && item.exclusive) {
            expect(item.options.filter((o) => sel.has(o.id)).length).toBeLessThanOrEqual(1);
          }
        }
      }
      const totals = computeTotals(ix, sel);
      for (const t of totals.years) {
        expect(t.tax + t.spending - t.added).toBe(t.saved);
        expect(t.remaining - t.surplus).toBe(t.target - t.saved);
        const boxes = boxCounts(t, ix.dataset.boxScale);
        expect(boxes.tax + boxes.spending + boxes.empty).toBe(boxes.total);
      }
      const { taxPercent, spendingPercent } = totals.split;
      expect(taxPercent + spendingPercent).toBe(sel.size === 0 ? 0 : 100);
    }
  });
});

describe('2010 spot checks (docs/01 §5.3)', () => {
  it('starts with nothing saved and both gaps open', () => {
    const totals = computeTotals(ix, emptySelection);
    expect(totals.years.map((t) => [t.year, t.target, t.saved, t.remaining])).toEqual([
      ['2015', 418, 0, 418],
      ['2030', 1345, 0, 1345],
    ]);
    expect(totals.done).toBe(false);
    expect(totals.split).toMatchObject({ year: '2030', taxPercent: 0, spendingPercent: 0 });
  });

  it('D1 alone: $17B/$17B saved, $401B/$1,328B left, 4.1% and 1.3% of the gaps', () => {
    const [y2015, y2030] = computeTotals(ix, pick(['d1'])).years;
    expect([y2015!.saved, y2030!.saved]).toEqual([17, 17]);
    expect([y2015!.remaining, y2030!.remaining]).toEqual([401, 1328]);
    expect(y2015!.shareOfGap * 100).toBeCloseTo(4.1, 1);
    expect(y2030!.shareOfGap * 100).toBeCloseTo(1.3, 1);
  });

  it('H2 → H3 (Medicare age 68 → 70): 2015 unchanged, 2030 +$48B', () => {
    const [a2015, a2030] = saved(pick(['h2']));
    const [b2015, b2030] = saved(pick(['h2', 'h3']));
    expect([a2015, a2030]).toEqual([8, 56]);
    expect(b2015).toBe(a2015);
    expect(b2030! - a2030!).toBe(48);
  });

  it('M6 → M7 (troops 60k → 30k): 2015 +$35B, 2030 +$20B', () => {
    const [a2015, a2030] = saved(pick(['m6']));
    const [b2015, b2030] = saved(pick(['m6', 'm7']));
    expect(b2015! - a2015!).toBe(35);
    expect(b2030! - a2030!).toBe(20);
  });

  it('S1 → S2 (Social Security age 68 → 70): 2015 unchanged, 2030 +$176B', () => {
    const [a2015, a2030] = saved(pick(['s1']));
    const [b2015, b2030] = saved(pick(['s1', 's2']));
    expect(b2015).toBe(a2015);
    expect(a2015).toBe(13);
    expect(b2030! - a2030!).toBe(176);
  });

  it('T6 + T7 (both Bush tax cut halves): $226B/$367B, 54% and 27% of the gaps', () => {
    const totals = computeTotals(ix, pick(['t6', 't7']));
    expect(totals.years.map((t) => t.saved)).toEqual([226, 367]);
    expect(Math.round(totals.years[0]!.shareOfGap * 100)).toBe(54);
    expect(Math.round(totals.years[1]!.shareOfGap * 100)).toBe(27);
  });

  const planA = ['h5', 's2', 'h3', 'm7', 'm5', 'm2', 's3', 'm1', 'd8', 'd7'];

  it('Plan A (spending only): $268B/$1,346B; 2015 is $150B short, 2030 closed by $1B', () => {
    const totals = computeTotals(ix, pick(planA));
    const [y2015, y2030] = totals.years;
    expect(y2015).toMatchObject({ saved: 268, closed: false, remaining: 150, surplus: 0 });
    expect(y2030).toMatchObject({ saved: 1346, closed: true, remaining: 0, surplus: 1 });
    expect(totals.done).toBe(false);
    expect(totals.split).toMatchObject({ taxPercent: 0, spendingPercent: 100 });
  });

  it('Plan B (A + T7): $440B/$1,598B, done; tax is 39.1%/15.8% of savings and 41.1%/18.7% of each gap', () => {
    const totals = computeTotals(ix, pick([...planA, 't7']));
    const [y2015, y2030] = totals.years;
    expect([y2015!.saved, y2030!.saved]).toEqual([440, 1598]);
    expect(totals.done).toBe(true);
    expect([y2015!.surplus, y2030!.surplus]).toEqual([22, 253]);

    // Reading (a), share of the plan, per year:
    expect(splitOf(y2015!).tax * 100).toBeCloseTo(39.1, 1);
    expect(splitOf(y2030!).tax * 100).toBeCloseTo(15.8, 1);
    // Reading (b), share of the gap, for comparison:
    expect((y2015!.tax / y2015!.target) * 100).toBeCloseTo(41.1, 1);
    expect((y2030!.tax / y2030!.target) * 100).toBeCloseTo(18.7, 1);

    // docs/03 #1: the readout is the share of the plan, from the long-term year.
    expect(totals.split).toMatchObject({ year: '2030', taxPercent: 16, spendingPercent: 84 });
  });
});

describe('2010 maximums (docs/01 §5.4)', () => {
  /** Independent of the engine: standalone + non-exclusive options, plus the best alternative per exclusive group. */
  function maxOf(category: Category, year: string): number {
    let total = 0;
    for (const item of category.items) {
      if (item.type === 'option') total += item.savings[year]!;
      else if (!item.exclusive) total += item.options.reduce((s, o) => s + o.savings[year]!, 0);
      else total += Math.max(0, ...item.options.map((o) => o.savings[year]!));
    }
    return total;
  }
  const byId = (id: string) => ix.dataset.categories.find((c) => c.id === id)!;

  it.each([
    ['domestic', 147, 166],
    ['military', 191, 349],
    ['health', 86, 836],
    ['social-security', 49, 400],
    ['existing-taxes', 358, 617],
    ['new-taxes', 365, 919],
  ])('%s: $%iB / $%iB', (id, max2015, max2030) => {
    expect([maxOf(byId(id), '2015'), maxOf(byId(id), '2030')]).toEqual([max2015, max2030]);
  });

  /** Clicks every option in page order. The strongest alternative comes last in every 2010 group. */
  const clickAll = (options: Option[]) => pick(options.map((o) => o.id));
  const inCategories = (...ids: string[]) =>
    ix.options.filter((o) => ids.includes(ix.categoryOf.get(o.id)!.id));

  it('spending sections: $473B (113%) / $1,751B (130%)', () => {
    const totals = computeTotals(ix, clickAll(inCategories('domestic', 'military', 'health', 'social-security')));
    expect(totals.years.map((t) => t.saved)).toEqual([473, 1751]);
    expect(totals.years.map((t) => Math.round(t.shareOfGap * 100))).toEqual([113, 130]);
  });

  it('tax sections: $723B (173%) / $1,536B (114%)', () => {
    const totals = computeTotals(ix, clickAll(inCategories('existing-taxes', 'new-taxes')));
    expect(totals.years.map((t) => t.saved)).toEqual([723, 1536]);
    expect(totals.years.map((t) => Math.round(t.shareOfGap * 100))).toEqual([173, 114]);
  });

  it('everything: $1,196B / $3,287B', () => {
    const sel = clickAll(ix.options);
    expect(saved(sel)).toEqual([1196, 3287]);
    expect(sel.size).toBe(40 - 7); // one alternative dropped from each of the six exclusive groups (13 → 6)
  });

  it('either route alone closes both gaps, even with H4 counted as a tax (docs/03 #2)', () => {
    for (const kind of ['spending', 'tax'] as const) {
      const totals = computeTotals(ix, clickAll(ix.options.filter((o) => o.kind === kind)));
      expect(totals.done).toBe(true);
    }
    const spendingOnly = computeTotals(ix, clickAll(ix.options.filter((o) => o.kind === 'spending')));
    expect(spendingOnly.years.map((t) => t.saved)).toEqual([473 - 41, 1751 - 157]);
  });
});

describe('tax/spending split (docs/03 #1–2)', () => {
  it('counts tax expenditures in a spending section as tax (H4)', () => {
    const totals = computeTotals(ix, pick(['h4']));
    expect(totals.byYear['2030']).toMatchObject({ tax: 157, spending: 0 });
    expect(totals.split).toMatchObject({ taxPercent: 100, spendingPercent: 0 });
  });

  it('applies taxShare to hybrids', () => {
    const t = yearTotals(indexPlaceholder, pick(['p4'], indexPlaceholder), '2046');
    expect(t).toMatchObject({ saved: 400, tax: 160, spending: 240 });
    expect(splitOf(t)).toMatchObject({ taxPercent: 40, spendingPercent: 60 });
  });

  it('keeps fractional sums free of floating-point noise', () => {
    const t = yearTotals(indexPlaceholder, pick(['p4', 'p5', 'p1'], indexPlaceholder), '2031');
    expect(t.saved).toBe(80 + 2.5 + 120);
    expect(t.tax).toBe(32);
    expect(t.spending).toBe(170.5);
  });

  it('uses the long-term year, which differs from the near-term one', () => {
    const totals = computeTotals(ix, pick(['h5', 't7'])); // 29/562 spending, 172/252 tax
    expect(splitOf(totals.years[0]!).taxPercent).toBe(86);
    expect(totals.split).toMatchObject({ year: '2030', taxPercent: 31, spendingPercent: 69 });
  });

  it('percentages always sum to 100 once something is saved', () => {
    for (const [tax, spending] of [[1, 2], [1, 1], [0.5, 99.5], [1, 199], [3, 997]] as const) {
      const s = splitOf({ year: 'y', tax, spending } as YearTotals);
      expect(s.taxPercent + s.spendingPercent).toBe(100);
    }
  });

  it('treats a negative component as zero', () => {
    const s = splitOf({ year: 'y', tax: -10, spending: 50 } as YearTotals);
    expect(s).toMatchObject({ taxPercent: 0, spendingPercent: 100 });
    expect(splitOf({ year: 'y', tax: -10, spending: 0 } as YearTotals)).toMatchObject({ taxPercent: 0, spendingPercent: 0 });
  });
});

describe('options that add to the deficit (negative values)', () => {
  // Placeholder fixture p16: −$38B / −$45B. p1: $120B / $300B spending. Targets $700B / $3,200B at $5B per box.
  const ix26 = indexPlaceholder;

  it('lowers the totals and grows the remaining gap beyond the original', () => {
    const [near, long] = computeTotals(ix26, pick(['p16'], ix26)).years;
    expect(near).toMatchObject({ saved: -38, added: 38, tax: 0, spending: 0, remaining: 738, surplus: 0, closed: false });
    expect(long).toMatchObject({ saved: -45, added: 45, remaining: 3245 });
    expect(near!.remaining).toBeGreaterThan(near!.target);
  });

  it('offsets savings', () => {
    const [near] = computeTotals(ix26, pick(['p1', 'p16'], ix26)).years;
    expect(near).toMatchObject({ saved: 82, spending: 120, added: 38, remaining: 618 });
  });

  it('leaves costs out of the tax/spending split', () => {
    expect(computeTotals(ix26, pick(['p16'], ix26)).split).toMatchObject({ taxPercent: 0, spendingPercent: 0 });
    // $300B spending + $1,400B tax in 2046; the $45B cost doesn't shift the shares.
    const withCost = computeTotals(ix26, pick(['p1', 'p15', 'p16'], ix26)).split;
    const without = computeTotals(ix26, pick(['p1', 'p15'], ix26)).split;
    expect(withCost).toEqual(without);
    expect(withCost).toMatchObject({ taxPercent: 82, spendingPercent: 18 });
  });

  it('fills boxes from net savings, and none when the plan is net negative', () => {
    const scale = ix26.dataset.boxScale;
    expect(boxCounts(computeTotals(ix26, pick(['p16'], ix26)).years[0]!, scale)).toMatchObject({ tax: 0, spending: 0, empty: 140 });
    // $82B net at $5B per box → 16 boxes, all spending.
    expect(boxCounts(computeTotals(ix26, pick(['p1', 'p16'], ix26)).years[0]!, scale)).toMatchObject({ spending: 16, tax: 0, empty: 124 });
  });

  it('can still be undone: closing a gap needs more savings once costs are added', () => {
    const plan = ['p7', 'p3', 'p4', 'p8', 'p15'];
    expect(computeTotals(ix26, pick(plan, ix26)).done).toBe(true);
    const near = computeTotals(ix26, pick([...plan, 'p16'], ix26)).years[0]!;
    expect(near.saved).toBe(380 + 60 + 80 + 250 + 200 - 38);
  });
});

describe('box counts', () => {
  const boxes = (sel: Selection, year: string, index: DatasetIndex = ix) =>
    boxCounts(computeTotals(index, sel).byYear[year]!, index.dataset.boxScale);

  it('2010 grids hold 418 and 1,345 boxes at $1B each', () => {
    expect(boxes(emptySelection, '2015')).toEqual({ total: 418, tax: 0, spending: 0, empty: 418 });
    expect(boxes(emptySelection, '2030')).toEqual({ total: 1345, tax: 0, spending: 0, empty: 1345 });
  });

  it('at $1B per box an open year fills exactly one box per billion, by kind', () => {
    expect(boxes(pick(['d1']), '2015')).toEqual({ total: 418, tax: 0, spending: 17, empty: 401 });
    expect(boxes(pick(['d1', 't6']), '2015')).toEqual({ total: 418, tax: 54, spending: 17, empty: 347 });
    expect(boxes(pick(['d1', 't6']), '2030')).toEqual({ total: 1345, tax: 115, spending: 17, empty: 1213 });
  });

  it('a closed year shows a full grid (Plan A 2030)', () => {
    expect(boxes(pick(['h5', 's2', 'h3', 'm7', 'm5', 'm2', 's3', 'm1', 'd8', 'd7']), '2030')).toEqual({
      total: 1345, tax: 0, spending: 1345, empty: 0,
    });
  });

  it('an over-closed year splits the full grid by that year’s shares (Plan B)', () => {
    const planB = pick(['h5', 's2', 'h3', 'm7', 'm5', 'm2', 's3', 'm1', 'd8', 'd7', 't7']);
    expect(boxes(planB, '2015')).toEqual({ total: 418, tax: 163, spending: 255, empty: 0 }); // 172/440 of 418 = 163.4
    expect(boxes(planB, '2030')).toEqual({ total: 1345, tax: 212, spending: 1133, empty: 0 }); // 252/1598 of 1345 = 212.1
  });

  describe('coarser scales', () => {
    const at = (saved: number, target = 3200, tax = 0): YearTotals => ({
      year: 'y', target, saved, tax, spending: saved - tax, added: 0,
      remaining: Math.max(0, target - saved), surplus: Math.max(0, saved - target),
      closed: saved >= target, shareOfGap: saved / target,
    });

    it('rounds the grid size up', () => {
      expect(boxCounts(at(0, 3200), 5).total).toBe(640);
      expect(boxCounts(at(0, 3201), 5).total).toBe(641);
      expect(boxCounts(at(0, 700), 5).total).toBe(140);
    });

    it('shows at least one box once anything is saved', () => {
      expect(boxCounts(at(2), 5)).toMatchObject({ spending: 1, empty: 639 });
      expect(boxCounts(at(0.1), 25)).toMatchObject({ spending: 1 });
    });

    it('never shows a full grid for a year that is not closed', () => {
      expect(boxCounts(at(3199), 5)).toMatchObject({ spending: 639, empty: 1 });
      expect(boxCounts(at(3200), 5)).toMatchObject({ spending: 640, empty: 0 });
    });

    it('rounds to the nearest box and splits by kind', () => {
      expect(boxCounts(at(12), 5)).toMatchObject({ spending: 2 });
      expect(boxCounts(at(13), 5)).toMatchObject({ spending: 3 });
      expect(boxCounts(at(100, 3200, 40), 5)).toMatchObject({ tax: 8, spending: 12, empty: 620 });
    });

    it('shows nothing for zero or negative savings', () => {
      expect(boxCounts(at(0), 5)).toMatchObject({ tax: 0, spending: 0, empty: 640 });
      expect(boxCounts(at(-20), 5)).toMatchObject({ tax: 0, spending: 0, empty: 640 });
    });

    it('the placeholder fixture uses $5B boxes', () => {
      const ixp = indexPlaceholder;
      expect(boxes(emptySelection, '2031', ixp).total).toBe(140);
      expect(boxes(emptySelection, '2046', ixp).total).toBe(640);
      expect(boxes(pick(['p4'], ixp), '2046', ixp)).toEqual({ total: 640, tax: 32, spending: 48, empty: 560 });
    });
  });
});
