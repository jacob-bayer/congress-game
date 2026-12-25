import { formatBillions, taxFraction, type Category, type DatasetIndex, type Group, type Option, type Selection } from '../engine';
import { h } from './dom';

export interface SectionActions {
  onToggle(id: string): void;
  /**
   * Optional extra block placed right after an option's row (its <label>), not inside it, so its
   * own buttons and links never tick the box. The political layer's stance line uses it.
   */
  decorate?(option: Option, row: HTMLElement): Node | null;
}

/** The kind most options in a category have; used to flag the exceptions. */
function majorityKind(category: Category): 'tax' | 'spending' {
  const options = category.items.flatMap((item) => (item.type === 'group' ? item.options : [item]));
  const tax = options.filter((o) => taxFraction(o) >= 0.5).length;
  return tax > options.length / 2 ? 'tax' : 'spending';
}

/** True when the option adds to the deficit in any target year. */
const addsToDeficit = (option: Option) => Object.values(option.savings).some((v) => v < 0);

/**
 * "Counts as a tax increase" etc. Shown only where the kind differs from the rest of the section
 * (e.g. a tax break under Health Care), and for options that add to the deficit.
 */
export function kindNote(option: Option, sectionKind: 'tax' | 'spending'): string | null {
  if (addsToDeficit(option)) return 'Adds to the deficit';
  const fraction = taxFraction(option);
  if (fraction > 0 && fraction < 1) {
    const taxPct = Math.round(fraction * 100);
    return `Counts as ${taxPct}% tax increase, ${100 - taxPct}% spending cut`;
  }
  const kind = fraction === 1 ? 'tax' : 'spending';
  if (kind === sectionKind) return null;
  return kind === 'tax' ? 'Counts as a tax increase' : 'Counts as a spending cut';
}

/** "Saves $17 billion in 2015 and adds $38 billion to the deficit in 2030." */
export function amountsPhrase(option: Option, years: readonly string[]): string {
  const parts = years.map((year) => {
    const v = option.savings[year] ?? 0;
    return v < 0 ? `adds ${formatBillions(-v)} to the deficit in ${year}` : `saves ${formatBillions(v)} in ${year}`;
  });
  const sentence = parts.join(' and ');
  return `${sentence[0]!.toUpperCase()}${sentence.slice(1)}.`;
}

function kindPhrase(option: Option): string {
  if (addsToDeficit(option)) return '';
  const fraction = taxFraction(option);
  if (fraction === 1) return 'Tax increase.';
  if (fraction === 0) return 'Spending cut.';
  const taxPct = Math.round(fraction * 100);
  return `${taxPct}% tax increase, ${100 - taxPct}% spending cut.`;
}

export function createSections(index: DatasetIndex, actions: SectionActions) {
  const { years } = index.dataset;
  const rows = new Map<string, { row: HTMLElement; input: HTMLInputElement }>();
  let firstOption = true;

  function optionRow(option: Option, sectionKind: 'tax' | 'spending') {
    const base = `opt-${option.id}`;
    const input = h('input', { type: 'checkbox', id: base, class: 'check', 'aria-labelledby': `${base}-title` });
    input.addEventListener('change', () => actions.onToggle(option.id));

    const hint = firstOption
      ? h('span', { class: 'hint', 'aria-hidden': 'true' }, h('span', { class: 'hint-arrow' }, '↑'), 'Check this box')
      : null;
    firstOption = false;

    const note = kindNote(option, sectionKind);
    const kind = taxFraction(option) >= 0.5 ? 'tax' : 'spending';
    const title = (id: string) => `“${index.optionsById.get(id)!.title}”`;
    const lists = (a: string, b: string) => index.includes.get(a)?.has(b) ?? false;
    const conflicts = index.options.filter((o) => index.conflicts.get(option.id)?.has(o.id)).map((o) => o.id);
    const includes = conflicts.filter((id) => lists(option.id, id) && !lists(id, option.id));
    const includedIn = conflicts.filter((id) => lists(id, option.id) && !lists(option.id, id));
    const overlaps = conflicts.filter((id) => lists(id, option.id) && lists(option.id, id));
    const overlapNote = [
      includes.length ? `Already includes ${includes.map(title).join(', ')}.` : '',
      includedIn.length ? `Already included in ${includedIn.map(title).join(', ')}.` : '',
      overlaps.length ? `Overlaps with ${overlaps.map(title).join(', ')}.` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const row = h(
      'label',
      { class: `option kind-${kind}${addsToDeficit(option) ? ' is-cost' : ''}`, for: base, 'data-id': option.id },
      h('span', { class: 'control' }, input, hint),
      h(
        'span',
        { class: 'text' },
        h('span', { class: 'title', id: `${base}-title` }, option.title),
        option.description && h('span', { class: 'desc', id: `${base}-desc` }, option.description),
        note && h('span', { class: 'kind-note' }, note),
        overlapNote && h('span', { class: 'overlap-note', id: `${base}-overlap` }, overlapNote),
        h('span', { class: 'visually-hidden', id: `${base}-sr` }, `${amountsPhrase(option, years)} ${kindPhrase(option)}`.trim()),
      ),
      h(
        'span',
        { class: 'nums', 'aria-hidden': 'true' },
        years.map((year) => {
          const value = option.savings[year] ?? 0;
          return h('span', { class: `num${value < 0 ? ' is-cost' : ''}` }, h('span', { class: 'num-year' }, `${year}: `), formatBillions(value));
        }),
      ),
    );
    // Screen readers hear the amounts and kind, the description, then any overlap ("Already
    // includes …"), so the deselection a click may cause is never a surprise.
    input.setAttribute(
      'aria-describedby',
      [`${base}-sr`, option.description && `${base}-desc`, overlapNote && `${base}-overlap`].filter(Boolean).join(' '),
    );
    rows.set(option.id, { row, input });
    const extra = actions.decorate?.(option, row);
    return extra ? [row, extra] : row;
  }

  function groupBlock(group: Group, sectionKind: 'tax' | 'spending') {
    const labelId = `grp-${group.id}`;
    return h(
      'div',
      { class: `group${group.exclusive ? ' is-exclusive' : ''}`, role: 'group', 'aria-labelledby': labelId },
      h('p', { class: 'group-label', id: labelId }, group.label, group.exclusive ? ': choose one or none' : ''),
      group.options.map((o) => optionRow(o, sectionKind)),
    );
  }

  const el = h(
    'div',
    { class: 'categories' },
    index.dataset.categories.map((category) => {
      const headingId = `cat-${category.id}`;
      const sectionKind = majorityKind(category);
      return h(
        'section',
        { class: 'category', 'aria-labelledby': headingId },
        h(
          'div',
          { class: 'category-head' },
          h('h2', { class: 'category-title', id: headingId }, category.title),
          h(
            'div',
            { class: 'col-head', 'aria-hidden': 'true' },
            h('span', { class: 'col-caption' }, 'Projected savings to deficit in:'),
            years.map((year) => h('span', { class: 'col-year' }, year)),
          ),
        ),
        category.intro && h('p', { class: 'category-intro' }, category.intro),
        h(
          'div',
          { class: 'category-items' },
          category.items.map((item) => (item.type === 'group' ? groupBlock(item, sectionKind) : optionRow(item, sectionKind))),
        ),
      );
    }),
  );

  return {
    el,
    update(selection: Selection) {
      for (const [id, { row, input }] of rows) {
        const on = selection.has(id);
        if (input.checked !== on) input.checked = on;
        row.classList.toggle('is-selected', on);
      }
    },
  };
}
