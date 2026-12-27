import { describe, expect, it } from 'vitest';
import { DatasetError, indexDataset, parseDataset } from './dataset';
import {
  computeTotals,
  describeDeselection,
  describeDeselections,
  emptySelection,
  select,
  selectedOverlaps,
  selectWithChanges,
  toggle,
  toggleWithChanges,
  type Selection,
} from './engine';
import { decodeSelection } from './hash';
import { seededRandom } from './fixtures';

/**
 * A small dataset shaped like the 2026 overlaps (docs/03, Content): a Pentagon topline cut that
 * already contains specific cuts, one pair that lists each other, and an exclusive group whose
 * member overlaps with an option outside the group.
 */
const opt = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
  type: 'option',
  id,
  title,
  savings: { '2030': 10, '2036': 20 },
  kind: 'spending',
  ...extra,
});
const raw = {
  id: 'test',
  title: 'Test',
  intro: 'Test',
  unit: 'billions',
  years: ['2030', '2036'],
  targets: { '2030': 100, '2036': 200 },
  boxScale: 1,
  notes: [],
  sources: [],
  categories: [
    {
      id: 'defense',
      title: 'Defense',
      items: [
        opt('top', "Reduce the Pentagon's budget", { excludes: ['f22', 'dome'] }),
        opt('f22', 'Retire the F-22'),
        opt('dome', 'Cancel Golden Dome', { excludes: ['top'] }), // listed both ways
        opt('pay', 'Smaller military pay raises'),
        {
          type: 'group',
          id: 'caps',
          label: 'Medicaid',
          exclusive: true,
          options: [opt('cap', 'Per-capita caps', { excludes: ['match'] }), opt('block', 'Block grants')],
        },
        opt('match', 'Lower the matching rate'),
      ],
    },
  ],
};
const ix = indexDataset(parseDataset(raw));
const ids = (sel: Selection) => ix.options.filter((o) => sel.has(o.id)).map((o) => o.id);
const pickAll = (list: string[]) => list.reduce<Selection>((sel, id) => select(ix, sel, id), emptySelection);

describe('excludes (overlapping options)', () => {
  it('selecting an option deselects the options it lists', () => {
    const change = selectWithChanges(ix, pickAll(['f22', 'pay']), 'top');
    expect(ids(change.selection)).toEqual(['top', 'pay']);
    expect(change.selected.map((o) => o.id)).toEqual(['top']);
    expect(change.deselected).toHaveLength(1);
    expect(change.deselected[0]!.option.id).toBe('f22');
    expect(change.deselected[0]!.reason).toMatchObject({ type: 'overlap', relation: 'included-in' });
    expect(describeDeselection(change.deselected[0]!)).toBe(
      "Deselected “Retire the F-22”: already included in “Reduce the Pentagon's budget”.",
    );
  });

  it('is symmetric: selecting a listed option deselects the one that lists it', () => {
    const change = selectWithChanges(ix, pickAll(['top']), 'f22');
    expect(ids(change.selection)).toEqual(['f22']);
    expect(change.deselected[0]!.reason).toMatchObject({ type: 'overlap', relation: 'includes' });
    expect(describeDeselection(change.deselected[0]!)).toBe(
      "Deselected “Reduce the Pentagon's budget”, which already includes “Retire the F-22”.",
    );
  });

  it('says "overlaps" when both sides list each other', () => {
    const change = selectWithChanges(ix, pickAll(['dome']), 'top');
    expect(describeDeselection(change.deselected[0]!)).toBe(
      "Deselected “Cancel Golden Dome”: it overlaps with “Reduce the Pentagon's budget”.",
    );
  });

  it('reports every option it displaces, in page order, with one notice per cause', () => {
    const change = selectWithChanges(ix, pickAll(['dome', 'f22', 'pay']), 'top');
    expect(change.deselected.map((d) => d.option.id)).toEqual(['f22', 'dome']);
    expect(ids(change.selection)).toEqual(['top', 'pay']);
    expect(describeDeselections(change.deselected)).toEqual([
      "Deselected “Retire the F-22”: already included in “Reduce the Pentagon's budget”.",
      "Deselected “Cancel Golden Dome”: it overlaps with “Reduce the Pentagon's budget”.",
    ]);
  });

  it('merges deselections that share a cause into one notice', () => {
    const extra = structuredClone(raw);
    (extra.categories[0]!.items[0] as Record<string, unknown>).excludes = ['f22', 'pay', 'match'];
    const ix2 = indexDataset(parseDataset(extra));
    const sel = ['f22', 'pay', 'match'].reduce<Selection>((acc, id) => select(ix2, acc, id), emptySelection);
    const change = selectWithChanges(ix2, sel, 'top');
    expect(describeDeselections(change.deselected)).toEqual([
      "Deselected “Retire the F-22”, “Smaller military pay raises” and “Lower the matching rate”: already included in “Reduce the Pentagon's budget”.",
    ]);
    // The other direction: picking a listed option deselects the option that lists it.
    expect(describeDeselections(selectWithChanges(ix2, pickAll(['top']), 'pay').deselected)).toEqual([
      "Deselected “Reduce the Pentagon's budget”, which already includes “Smaller military pay raises”.",
    ]);
  });

  it('composes with exclusive groups', () => {
    // block → cap: the group swap and the overlap with `match` both happen, both reported.
    const change = selectWithChanges(ix, pickAll(['block', 'match']), 'cap');
    expect(ids(change.selection)).toEqual(['cap']);
    expect(change.deselected.map((d) => [d.option.id, d.reason.type])).toEqual([
      ['block', 'group'],
      ['match', 'overlap'],
    ]);
    // Only the overlap needs a notice; the group layout already explains the swap.
    expect(change.deselected.map(describeDeselection)).toEqual([null, 'Deselected “Lower the matching rate”: already included in “Per-capita caps”.']);

    // match → back: deselects cap; block was already gone; the other group member is untouched.
    expect(ids(toggle(ix, pickAll(['cap']), 'match'))).toEqual(['match']);
    expect(ids(toggle(ix, pickAll(['block']), 'match'))).toEqual(['block', 'match']);
  });

  it('reports a plain uncheck as "toggled", with no notice', () => {
    const change = toggleWithChanges(ix, pickAll(['top']), 'top');
    expect(change.selection.size).toBe(0);
    expect(change.deselected.map((d) => d.reason.type)).toEqual(['toggled']);
    expect(describeDeselection(change.deselected[0]!)).toBeNull();
  });

  it('changes nothing when the option is already selected', () => {
    const sel = pickAll(['top']);
    const change = selectWithChanges(ix, sel, 'top');
    expect(change.selection).toBe(sel);
    expect(change.deselected).toEqual([]);
  });

  it('links resolve overlaps like clicks: the later option wins', () => {
    expect(ids(decodeSelection(ix, '#s=top.f22').selection)).toEqual(['f22']);
    expect(ids(decodeSelection(ix, '#s=f22.top').selection)).toEqual(['top']);
    expect(decodeSelection(ix, '#s=f22.dome.pay.top').dropped).toEqual(['f22', 'dome']);
  });

  it('never leaves two overlapping options selected under random clicking', () => {
    const rand = seededRandom(3);
    let sel: Selection = emptySelection;
    for (let i = 0; i < 1000; i++) {
      sel = toggle(ix, sel, ix.options[Math.floor(rand() * ix.options.length)]!.id);
      for (const id of sel) for (const other of ix.conflicts.get(id) ?? []) expect(sel.has(other)).toBe(false);
    }
  });

  describe('selectedOverlaps (the plan already covers an option)', () => {
    const rel = (sel: Selection, id: string) => {
      const o = selectedOverlaps(ix, sel, id);
      return { includedIn: o.includedIn.map((x) => x.id), overlaps: o.overlaps.map((x) => x.id), includes: o.includes.map((x) => x.id) };
    };
    const none = { includedIn: [], overlaps: [], includes: [] };

    it('names the selected option that already contains this one', () => {
      expect(rel(pickAll(['top']), 'f22')).toEqual({ ...none, includedIn: ['top'] });
    });
    it('names a selected option that overlaps both ways', () => {
      expect(rel(pickAll(['top']), 'dome')).toEqual({ ...none, overlaps: ['top'] });
      expect(rel(pickAll(['dome']), 'top')).toEqual({ ...none, overlaps: ['dome'] });
    });
    it('names the selected options this one contains, which it would replace', () => {
      expect(rel(pickAll(['f22', 'pay']), 'top')).toEqual({ ...none, includes: ['f22'] });
    });
    it('works across an exclusive group', () => {
      expect(rel(pickAll(['cap']), 'match')).toEqual({ ...none, includedIn: ['cap'] });
      expect(rel(pickAll(['block']), 'match')).toEqual(none);
    });
    it('is empty for a selected option and for one nothing in the plan touches', () => {
      expect(rel(pickAll(['top']), 'top')).toEqual(none);
      expect(rel(pickAll(['top']), 'pay')).toEqual(none);
      expect(rel(emptySelection, 'f22')).toEqual(none);
    });
    it('agrees with what a click would deselect', () => {
      const rand = seededRandom(7);
      let sel: Selection = emptySelection;
      for (let i = 0; i < 300; i++) {
        const id = ix.options[Math.floor(rand() * ix.options.length)]!.id;
        const o = selectedOverlaps(ix, sel, id);
        const expected = [...o.includedIn, ...o.overlaps, ...o.includes].map((x) => x.id).sort();
        const change = selectWithChanges(ix, sel, id);
        const actual = change.deselected.filter((d) => d.reason.type === 'overlap').map((d) => d.option.id).sort();
        expect(actual).toEqual(expected);
        sel = toggle(ix, sel, id);
      }
    });
    it('rejects an unknown id', () => {
      expect(() => selectedOverlaps(ix, emptySelection, 'nope')).toThrow(/Unknown option id/);
    });
  });

  it('totals count only what is selected after exclusions', () => {
    const totals = computeTotals(ix, pickAll(['f22', 'dome', 'pay', 'top']));
    expect(totals.years.map((t) => t.saved)).toEqual([20, 40]); // top + pay
  });

  describe('validation', () => {
    const withExcludes = (excludes: unknown) => {
      const copy = structuredClone(raw) as typeof raw;
      (copy.categories[0]!.items[3] as Record<string, unknown>).excludes = excludes;
      return copy;
    };
    const problems = (data: unknown) => {
      try {
        parseDataset(data);
        return '';
      } catch (e) {
        return (e as DatasetError).problems.join('\n');
      }
    };

    it('accepts the test dataset', () => {
      expect(problems(raw)).toBe('');
    });
    it('rejects an id that does not exist', () => {
      expect(problems(withExcludes(['nope']))).toMatch(/"excludes" names "nope", which is not an option id/);
    });
    it('rejects group and category ids (only options can be excluded)', () => {
      expect(problems(withExcludes(['caps']))).toMatch(/not an option id/);
      expect(problems(withExcludes(['defense']))).toMatch(/not an option id/);
    });
    it('rejects self-exclusion and non-arrays', () => {
      expect(problems(withExcludes(['pay']))).toMatch(/can't exclude itself/);
      expect(problems(withExcludes('f22'))).toMatch(/must be an array/);
      expect(problems(withExcludes([3]))).toMatch(/must be option ids/);
    });
    it('accepts forward references', () => {
      expect(problems(withExcludes(['match']))).toBe('');
    });
  });
});
