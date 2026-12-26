import { formatBillions, selectedOptions, type DatasetIndex, type Selection, type Totals } from '../engine';
import { h } from './dom';
import { optionAmount } from './sections';

export interface CompletionActions {
  onCopyLink(button: HTMLButtonElement): void;
}

/** One sentence per year: "$440 billion in 2015 (a $22 billion surplus)". */
function yearPhrase(t: Totals['years'][number]) {
  const surplus = t.surplus > 0 ? ` (a ${formatBillions(t.surplus)} surplus)` : '';
  return `${formatBillions(t.saved)} in ${t.year}${surplus}`;
}

/**
 * A number cell. The year prefix ("2030: ") shows only on phones, where the table stacks each row
 * (name above, amounts below, like the option rows); screen readers get the column header instead.
 */
function amountCell(year: string, text: string, cls: string) {
  return h('td', { class: cls, role: 'cell' }, h('span', { class: 'plan-year', 'aria-hidden': 'true' }, `${year}: `), text);
}

/** Shown once both gaps are closed (docs/03 #8): the chosen options, the split and the share link. */
export function createCompletion(index: DatasetIndex, actions: CompletionActions) {
  const { years } = index.dataset;
  const summary = h('p', { class: 'completion-summary' });
  const split = h('p', { class: 'completion-split' });
  const tbody = h('tbody', { role: 'rowgroup' });
  const tfoot = h('tfoot', { role: 'rowgroup' });
  const link = h('input', { type: 'text', readonly: true, class: 'share-url', id: 'share-url', 'aria-label': 'Link to your plan' });
  link.addEventListener('focus', () => link.select());
  const copy = h('button', { type: 'button', class: 'btn btn-primary' }, 'Copy link');
  copy.addEventListener('click', () => actions.onCopyLink(copy));

  const heading = h('h2', { id: 'completion-heading', tabindex: '-1' }, 'You closed both gaps');
  const el = h(
    'section',
    { class: 'completion', id: 'your-plan', 'aria-labelledby': 'completion-heading', hidden: true },
    heading,
    summary,
    split,
    // Explicit roles: the phone layout restyles the rows as blocks, which drops table semantics in
    // some browsers (Safari).
    h(
      'table',
      { class: 'plan-table', role: 'table' },
      h('caption', { class: 'visually-hidden' }, 'Your choices and their savings'),
      h(
        'thead',
        { role: 'rowgroup' },
        h(
          'tr',
          { role: 'row' },
          h('th', { scope: 'col', role: 'columnheader' }, 'Your choices'),
          years.map((y) => h('th', { scope: 'col', class: 'n', role: 'columnheader' }, y)),
        ),
      ),
      tbody,
      tfoot,
    ),
    h('div', { class: 'share' }, h('label', { for: 'share-url', class: 'share-label' }, 'Share your plan'), h('div', { class: 'share-row' }, link, copy)),
  );

  return {
    el,
    heading,
    update(totals: Totals, selection: Selection, url: string) {
      el.hidden = !totals.done;
      if (!totals.done) return;
      summary.textContent = `Your plan saves ${totals.years.map(yearPhrase).join(' and ')}.`;
      const { split: sp } = totals;
      split.replaceChildren(
        h('strong', { class: 'kind-tax' }, `${sp.taxPercent}%`),
        ' of your ',
        sp.year,
        ' savings come from tax increases and ',
        h('strong', { class: 'kind-spending' }, `${sp.spendingPercent}%`),
        ' from spending cuts.',
      );

      const chosen = selectedOptions(index, selection);
      tbody.replaceChildren(
        ...index.dataset.categories.flatMap((category) => {
          const inCategory = chosen.filter((o) => index.categoryOf.get(o.id) === category);
          if (!inCategory.length) return [];
          return [
            h(
              'tr',
              { class: 'cat-row', role: 'row' },
              h('th', { scope: 'rowgroup', role: 'rowheader', colspan: String(years.length + 1) }, category.title),
            ),
            ...inCategory.map((o) => {
              const group = index.groupOf.get(o.id);
              return h(
                'tr',
                { role: 'row' },
                h('th', { scope: 'row', role: 'rowheader' }, o.title, group && h('span', { class: 'plan-group' }, ` (${group.label})`)),
                years.map((y) => {
                  const value = o.savings[y] ?? 0;
                  return amountCell(y, optionAmount(value), value < 0 ? 'n is-cost-cell' : 'n');
                }),
              );
            }),
          ];
        }),
      );
      tfoot.replaceChildren(
        h(
          'tr',
          { role: 'row' },
          h('th', { scope: 'row', role: 'rowheader' }, 'Total'),
          totals.years.map((t) => amountCell(t.year, formatBillions(t.saved), 'n')),
        ),
        h(
          'tr',
          { class: 'gap-row', role: 'row' },
          h('th', { scope: 'row', role: 'rowheader' }, 'Gap'),
          totals.years.map((t) => amountCell(t.year, formatBillions(t.target), 'n')),
        ),
      );
      link.value = url;
    },
  };
}
