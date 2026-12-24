import { h } from '../dom';
import type { ActorDisplay, CellDisplay } from './display';
import { stanceGlyph } from './glyphs';

export interface StandTableDisplay {
  /** "Positions as of …", the method summary, etc. */
  intro: string[];
  legend: { stance: string; label: string; inferred?: boolean }[];
  /** Column header for the area column, e.g. "Policy area". */
  areaHeading: string;
  actors: ActorDisplay[];
  /** `sub` rows are option-level overrides shown under their area. */
  rows: { area: string; cells: CellDisplay[]; notes?: string[]; sub?: boolean }[];
}

function cell(c: CellDisplay): HTMLElement {
  const word = h('span', { class: 'stand-word' }, c.stanceLabel);
  const source = c.sources.find((s) => s.url);
  const label = source ? h('a', { href: source.url!, target: '_blank', rel: 'noopener noreferrer', title: source.text }, word) : word;
  return h(
    'td',
    null,
    h('span', { class: 'stand-cell' }, stanceGlyph(c.stance, { inferred: c.inferred }), label),
    c.date && h('span', { class: c.stale ? 'stand-date is-stale-text' : 'stand-date' }, c.date),
  );
}

/** The full "Where they stand" table: one row per policy area, one column per actor in the fixed order. */
export function renderStandTable(d: StandTableDisplay): DocumentFragment {
  const frag = document.createDocumentFragment();
  frag.append(
    ...d.intro.map((p) => h('p', null, p)),
    h(
      'ul',
      { class: 'stand-legend', 'aria-label': 'Key' },
      d.legend.map((l) => h('li', null, stanceGlyph(l.stance, { inferred: l.inferred }), l.label)),
    ),
    h(
      'div',
      { class: 'stand-wrap', tabindex: '0', role: 'region', 'aria-label': d.areaHeading },
      h(
        'table',
        { class: 'stand-table' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, d.areaHeading), d.actors.map((a) => h('th', { scope: 'col' }, a.label)))),
        h(
          'tbody',
          null,
          d.rows.map((row) =>
            h(
              'tr',
              row.sub ? { class: 'is-sub' } : null,
              h('th', { scope: 'row' }, row.area, (row.notes ?? []).map((n) => h('span', { class: 'stand-date' }, n))),
              row.cells.map(cell),
            ),
          ),
        ),
      ),
    ),
  );
  return frag;
}
