import { h, s, setText } from '../dom';
import type { ChamberSeatsDisplay } from './display';
import { STANDING_SHAPES, standingGlyph, type StandingShape } from './glyphs';

/**
 * The seat chart (trades, lead decision Dec 24): one chart per chamber, every seat a dot. A dot's shape
 * is its caucus's standing on the plan and its color is the seat holders' party (Democrats blue,
 * Republicans red, independents gray; tokens --party-d/r/i, keyed by `data-party`), but nothing
 * depends on telling the colors apart. All wording arrives already filled (adapter-trades.ts).
 */

const PITCH = 11;
const DOT = 4;
const GAP = 6;

/** Rows of dots: 15 for the House, 5 for the Senate. */
export const seatRows = (size: number) => (size > 200 ? 15 : 5);

export interface SeatLayout {
  width: number;
  height: number;
  /** One per party group, then the vacant seats; each seat's center. Vacant seats have no party. */
  groups: { party?: string; shape: StandingShape | 'vacant'; seats: { cx: number; cy: number }[] }[];
  /** The threshold's stepped line (SVG path data), or null when there are fewer seats than the threshold. */
  step: string | null;
}

/**
 * Where every seat goes: filled column by column (top to bottom), grouped by party, each group
 * starting a new column. The stepped line marks the threshold exactly: every seat to the left of
 * (or above) it is one of the first `threshold` seats. Pure, so it can be tested.
 */
export function seatLayout(d: ChamberSeatsDisplay, rows: number): SeatLayout {
  let x = 0;
  let seat = 0;
  let step: string | null = null;
  const groups: SeatLayout['groups'] = [];
  const blocks: { party?: string; seats: number; shape: StandingShape | 'vacant' }[] = [
    ...d.groups.map((g) => ({ party: g.party, seats: g.seats, shape: STANDING_SHAPES[g.standing] ?? 'unknown' })),
    ...(d.vacancies ? [{ seats: d.vacancies, shape: 'vacant' as const }] : []),
  ];
  for (const b of blocks) {
    const seats: { cx: number; cy: number }[] = [];
    for (let i = 0; i < b.seats; i++) {
      const c = Math.floor(i / rows);
      const row = i % rows;
      seats.push({ cx: x + c * PITCH + PITCH / 2, cy: row * PITCH + PITCH / 2 });
      seat++;
      if (seat === d.threshold) {
        // Right of this seat's column down to its row, then left one column, then down to the bottom.
        const right = x + (c + 1) * PITCH;
        const left = x + c * PITCH;
        const yRow = (row + 1) * PITCH;
        const bottom = rows * PITCH;
        step = row === rows - 1 ? `M${right} -3V${bottom + 3}` : `M${right} -3V${yRow}H${left}V${bottom + 3}`;
      }
    }
    groups.push({ ...(b.party !== undefined ? { party: b.party } : {}), shape: b.shape, seats });
    x += Math.ceil(b.seats / rows) * PITCH + GAP;
  }
  return { width: x - GAP, height: rows * PITCH, groups, step };
}

/** One chamber's dots, one <g> per party group, so its color comes from one `data-party` (vacant seats have none). */
function chamberSvg(d: ChamberSeatsDisplay, rows: number): SVGSVGElement {
  const layout = seatLayout(d, rows);
  const r = DOT;
  const parts: SVGElement[] = layout.groups.map((g) => {
    const dots: SVGElement[] = [];
    for (const { cx, cy } of g.seats) {
      if (g.shape === 'half') {
        dots.push(s('path', { class: 'seat-fill', d: `M${cx} ${cy - r}A${r} ${r} 0 0 0 ${cx} ${cy + r}Z` }));
      }
      dots.push(s('circle', { class: `seat seat-${g.shape}`, cx, cy, r }));
      if (g.shape === 'offset') dots.push(s('circle', { class: 'seat-fill', cx, cy, r: 1.6 }));
      if (g.shape === 'ruled-out') dots.push(s('path', { class: 'seat-slash', d: `M${cx - 2.8} ${cy + 2.8}L${cx + 2.8} ${cy - 2.8}` }));
    }
    return s('g', { class: 'seat-group', 'data-party': g.party }, ...dots);
  });
  if (layout.step) parts.push(s('path', { class: 'seat-threshold', d: layout.step }));
  const { width, height } = layout;
  return s(
    'svg',
    { class: 'seat-svg', viewBox: `0 -4 ${width} ${height + 8}`, width, height: height + 8, 'aria-hidden': 'true', focusable: 'false' },
    ...parts,
  );
}

export function createSeatChart() {
  const body = h('div', { class: 'seat-chambers' });
  const caption = h('p', { class: 'caption seat-caption' });
  const el = h('section', { class: 'seat-chart' }, body, caption);
  let lastKey = '';
  return {
    el,
    update(chambers: ChamberSeatsDisplay[], captionText: string) {
      setText(caption, captionText);
      const key = JSON.stringify(chambers);
      if (key === lastKey) return;
      lastKey = key;
      body.replaceChildren(
        ...chambers.map((c) => {
          const total = c.groups.reduce((n, g) => n + g.seats, 0) + c.vacancies;
          return h(
            'figure',
            { class: 'seat-chamber', 'data-seats': total },
            h('figcaption', null, h('strong', null, c.name), ` · ${c.thresholdLabel}`),
            chamberSvg(c, seatRows(c.size)),
            h(
              'ul',
              { class: 'seat-legend' },
              c.groups.map((g) => h('li', { 'data-party': g.party }, standingGlyph(g.standing), `${g.label} ${g.seats}: ${g.standingLabel}`)),
              c.vacancies > 0 && h('li', null, h('span', { class: 'seat-vacant-key', 'aria-hidden': 'true' }), `Vacant ${c.vacancies}`),
            ),
          );
        }),
      );
    },
  };
}
