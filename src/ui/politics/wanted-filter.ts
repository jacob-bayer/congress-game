import type { Politics } from '../../engine';
import { h } from '../dom';
import { fill } from './text';

/** One option's row and its stance block, which the filter hides together. */
export interface FilterRow {
  row: HTMLElement;
  block: { el: HTMLElement };
}

/**
 * "Show options wanted by: [actor]": hides the other rows in this view only (the plan never changes).
 * Every side is listed with its count, groups and sections the filter leaves empty are hidden too, and
 * one empty-state template, with "Show all options", serves every side (ux P1-3). `rows` is read on
 * each change, so it may still be filling up when this is built.
 */
export function createWantedFilter(p: Politics, tagsById: ReadonlyMap<string, readonly { role: string }[]>, rows: ReadonlyMap<string, FilterRow>) {
  const copy = p.content.copy;
  const wanted = (id: string, role: string) => (tagsById.get(id) ?? []).some((t) => t.role === role);
  const wantedCount = (role: string) => [...tagsById.keys()].filter((id) => wanted(id, role)).length;
  const select = h(
    'select',
    { id: 'wanted-filter', class: 'select' },
    h('option', { value: '' }, copy.filterAll),
    p.actors.map((a) => h('option', { value: a.role }, `${a.label} (${wantedCount(a.role)})`)),
  );
  const emptyText = h('p', null);
  const showAll = h('button', { type: 'button', class: 'btn' }, copy.filterShowAll);
  const empty = h('div', { class: 'filter-empty', hidden: true }, emptyText, showAll);
  const field = h('div', { class: 'vehicle-field wanted-field' }, h('label', { for: 'wanted-filter' }, copy.wantedFilter), select);

  /** Groups and sections, with their rows: hidden too once the filter leaves them empty. */
  let containers: Map<HTMLElement, HTMLElement[]> | null = null;
  const apply = () => {
    const role = select.value;
    let shown = 0;
    for (const [id, entry] of rows) {
      const hidden = !!role && !wanted(id, role);
      entry.row.classList.toggle('is-filtered', hidden);
      entry.block.el.classList.toggle('is-filtered', hidden);
      if (!hidden) shown++;
    }
    if (!containers) {
      containers = new Map();
      for (const { row } of rows.values()) {
        for (const box of [row.closest<HTMLElement>('.group'), row.closest<HTMLElement>('.category')]) {
          if (box) containers.set(box, [...(containers.get(box) ?? []), row]);
        }
      }
    }
    for (const [box, boxRows] of containers) box.classList.toggle('is-filtered', boxRows.every((r) => r.classList.contains('is-filtered')));
    const actor = p.actors.find((a) => a.role === role);
    empty.hidden = !role || shown > 0;
    emptyText.textContent = actor && shown === 0 ? fill(copy.filterEmpty, { actor: actor.label }) : '';
  };
  select.addEventListener('change', apply);
  showAll.addEventListener('click', () => {
    select.value = '';
    apply();
    select.focus();
  });

  /** `field` (the labelled menu) and `empty` (the empty state) go in the vehicle box, in that order. */
  return { field, empty };
}
