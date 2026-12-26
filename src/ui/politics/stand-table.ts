import { h } from '../dom';
import type { ActorDisplay, CellDisplay } from './display';
import { stanceGlyph } from './glyphs';

/** One entry of the glyph key: "● Wants / Open to". */
export interface LegendItem {
  stance: string;
  label: string;
  inferred?: boolean;
}

export interface StandTableDisplay {
  /** "Positions as of …", the method summary, etc. */
  intro: string[];
  legend: LegendItem[];
  /** Column header for the area column, e.g. "Policy area". */
  areaHeading: string;
  actors: ActorDisplay[];
  /** `sub` rows are option-level overrides shown under their area. */
  rows: { area: string; cells: CellDisplay[]; notes?: string[]; sub?: boolean }[];
}

function cell(c: CellDisplay): HTMLElement {
  // "No public position found" in most cells would crowd out the positions there are (and pushed the
  // last column out of the drawer): those cells show the "?" glyph, explained by the key, with the
  // words kept for screen readers and as a tooltip.
  const none = c.stance === 'none';
  const word = h('span', { class: none ? 'stand-word is-none' : 'stand-word' }, c.stanceLabel);
  const source = c.sources.find((s) => s.url);
  const label = source ? h('a', { href: source.url!, target: '_blank', rel: 'noopener noreferrer', title: source.text }, word) : word;
  return h(
    'td',
    null,
    h('span', { class: none ? 'stand-cell is-none' : 'stand-cell', ...(none ? { title: c.stanceLabel } : {}) }, stanceGlyph(c.stance, { inferred: c.inferred }), label),
    // Keep "Nov 10," together so narrow phone columns wrap a date onto two lines, not three.
    c.date && h('span', { class: c.stale ? 'stand-date is-stale-text' : 'stand-date' }, c.date.replace(/^(\S+) /, '$1\u00a0')),
  );
}

function legendList(items: LegendItem[], attrs: Record<string, string>): HTMLUListElement {
  return h('ul', { class: 'stand-legend', ...attrs }, items.map((l) => h('li', null, stanceGlyph(l.stance, { inferred: l.inferred }), l.label)));
}

/**
 * The glyph key on its own, for the vehicle box: "WHERE THEY STAND ● Wants / Open to ◐ Divided …".
 * The label repeats the one on every option row, so the key reads as the key to those lines.
 */
export function renderStanceKey(label: string, items: LegendItem[]): HTMLElement {
  return h('div', { class: 'stance-key' }, h('span', { class: 'pol-label', 'aria-hidden': 'true' }, label), legendList(items, { 'aria-label': `${label}: key` }));
}

/** The full "Where they stand" table: one row per policy area, one column per actor in the fixed order. */
export function renderStandTable(d: StandTableDisplay): DocumentFragment {
  const frag = document.createDocumentFragment();
  frag.append(
    ...d.intro.map((p) => h('p', null, p)),
    legendList(d.legend, { 'aria-label': 'Key' }),
    h(
      'div',
      { class: 'stand-wrap', tabindex: '0', role: 'region', 'aria-label': d.areaHeading },
      h(
        'table',
        { class: 'stand-table' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, d.areaHeading), d.actors.map((a) =>
              h(
                'th',
                { scope: 'col' },
                h('span', { class: 'stand-th-full' }, a.label),
                // Phones show glyphs only, so the columns can be narrow: "House D" (the full label stays for screen readers).
                h('span', { class: 'stand-th-short', 'aria-hidden': 'true' }, a.group === a.short ? a.short : `${a.group} ${a.short}`),
              ),
            ))),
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
