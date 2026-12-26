import { h, s, setText } from '../dom';
import { glyph, type GlyphShape } from './glyphs';
import type { ActorDisplay } from './display';

/**
 * Trades (lead decision, Dec 24): "What each side needs" (one row per needed actor, with up to three
 * suggestions that add an option), the balance of asks between the two parties, and a seat chart per
 * chamber. Shapes and text carry the meaning. The seat chart and the balance also tint each party
 * (Democrats blue, Republicans red, independents gray; tokens --party-d/r/i, keyed by `data-party`),
 * but nothing depends on telling the colors apart. All wording arrives already filled from content
 * (adapter.ts), so these components compose no political copy.
 */

/**
 * The glyph for an actor's standing on the plan: the stance glyphs' shapes, plus one of its own for a
 * trade in place (`offset`): the opposed ring with a dot for the ask that offsets it, so it never reads
 * as "divided" (ux P2-2, P3 #10).
 */
export type StandingShape = GlyphShape | 'offset';
export const STANDING_SHAPES: Record<string, StandingShape> = {
  supports: 'filled',
  divided: 'half',
  offset: 'offset',
  opposed: 'empty',
  'ruled-out': 'ruled-out',
};

export function standingGlyph(standing: string): SVGSVGElement {
  const shape = STANDING_SHAPES[standing] ?? 'unknown';
  if (shape !== 'offset') return glyph(shape);
  return s(
    'svg',
    { class: 'glyph glyph-offset', viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' },
    s('circle', { class: 'glyph-ring', cx: 8, cy: 8, r: 6 }),
    s('circle', { class: 'glyph-fill', cx: 8, cy: 8, r: 2.6 }),
  );
}

export interface LedgerRowDisplay {
  actor: ActorDisplay;
  standing: string;
  standingLabel: string;
  /** The visible text already says the standing ("Opposes: …", a rules-out line), so screen readers skip the label (ux P3 #7). */
  standingInText: boolean;
  /** "Opposes Medicare premiums", "Gets “x” they want": either may be absent. */
  parts: string[];
  /** "2 more asks needed" / "No more asks needed". */
  shortfall: string;
  settled: boolean;
  /** "the President has ruled out …, which a trade can't offset". */
  rulesOut?: string;
  /** Why a side short of asks gets no chip: its asks can't ride this bill, would replace part of the plan, … */
  held?: string;
  /** Chips that reopen no closed gap, then (under their own label) those that would. */
  suggestions: SuggestionDisplay[];
  reopening: SuggestionDisplay[];
}

/** One suggestion chip: the option, its budget effect in each target year, and what it would cost other needed sides. */
export interface SuggestionDisplay {
  id: string;
  title: string;
  /** "2030: −$339B" (short, shown) and "2030: −$339 billion" (read out); `reopens` marks a year whose closed gap it reopens. */
  amounts: { text: string; long: string; cost: boolean; reopens: boolean }[];
  /** "Then Senate Democrats: 1 more ask needed" */
  effects: string[];
}

export interface BalanceDisplay {
  title: string;
  /** The two parties, in the fixed order. `party` is the code ("D"), for the party color. */
  parties: { party: string; label: string; shortfall: number; ruledOut: number; text: string }[];
  /** "= one more ask that side needs", drawn after a box. */
  key: string;
  /** "= a ruled-out item, …", drawn after ⊘ (shown only when one is on the bar). */
  keyRuledOut: string;
}

export interface LedgerDisplay {
  title: string;
  /**
   * Set when the bill can't carry the whole plan ("These rate only the choices in your plan that the funding bill
   * can carry: 2 of 4."). The ledger, its balance and the seat chart rate only what the bill carries, as the gates do.
   */
  scope?: string;
  suggestLabel: string;
  /** "Would reopen your gap:" */
  reopensLabel: string;
  rows: LedgerRowDisplay[];
  /** What each glyph in the rows means: the standings present, in a fixed order. */
  key: { standing: string; label: string }[];
  /** One muted line per side whose votes this bill doesn't need ("House Republicans: not needed to pass the House on …"). */
  notNeeded: string[];
  balance: BalanceDisplay;
}

/** One row per needed actor: where it stands, what it opposes and gets, and what would offset the rest. */
export function createLedger(onAdd: (optionId: string, button: HTMLButtonElement) => void, options: { id: string; compact?: boolean }) {
  const headingId = `${options.id}-h`;
  const heading = h('h3', { class: 'ledger-title', id: headingId, tabindex: '-1' });
  const list = h('ul', { class: 'ledger-rows', 'aria-labelledby': headingId });
  const balance = createBalance(`${options.id}-balance`);
  // The glyphs' key. Hidden from screen readers: every row already says its standing in words.
  const key = h('p', { class: 'ledger-key', 'aria-hidden': 'true' });
  // The scope caption sits at the top of the balance, so it heads the whole ledger here and, where the debrief
  // moves the balance up beside the seat chart, heads both of those. This copy, under the heading, shows only
  // when the balance has been moved out, for the rows left behind.
  const ownScope = h('p', { class: 'caption trades-scope', hidden: true });
  const el = h('section', { class: `ledger${options.compact ? ' is-compact' : ''}`, 'aria-labelledby': headingId }, heading, ownScope, balance.el, list, key);
  let lastKey = '';

  const chip = (sug: SuggestionDisplay) => {
    const b = h(
      'button',
      { type: 'button', class: 'chip', 'data-option': sug.id },
      h('span', { class: 'chip-title' }, '+ ', sug.title),
      h(
        'span',
        { class: 'chip-meta' },
        h(
          'span',
          { 'aria-hidden': 'true' },
          sug.amounts.map((a, i) => [i > 0 ? ' · ' : '', h('span', { class: `chip-amount${a.cost ? ' is-cost' : ''}${a.reopens ? ' is-reopen' : ''}` }, a.text)]),
        ),
        h('span', { class: 'visually-hidden' }, ` ${sug.amounts.map((a) => a.long).join(', ')}.`),
      ),
      sug.effects.map((e) => h('span', { class: 'chip-effect' }, ` ${e}.`)),
    );
    b.addEventListener('click', () => {
      onAdd(sug.id, b);
      // The rows re-render without this chip: keep keyboard focus in the ledger.
      if (!b.isConnected) heading.focus({ preventScroll: true });
    });
    return b;
  };
  // A labelled group, so a screen reader names it ("Would reopen your gap") when focus moves onto its chips.
  const suggestRow = (label: string, chips: SuggestionDisplay[], extraClass: string, labelId: string) =>
    chips.length > 0 &&
    h(
      'div',
      { class: `ledger-suggest${extraClass}`, role: 'group', 'aria-labelledby': labelId },
      h('span', { class: 'ledger-suggest-label', id: labelId }, label),
      chips.map(chip),
    );

  return {
    el,
    update(d: LedgerDisplay) {
      setText(heading, d.title);
      balance.update(d.balance, d.scope);
      setText(ownScope, d.scope ?? '');
      ownScope.hidden = !d.scope || el.contains(balance.el);
      const fingerprint = JSON.stringify([d.rows, d.key, d.notNeeded]);
      if (fingerprint === lastKey) return;
      lastKey = fingerprint;
      key.replaceChildren(...d.key.map((k) => h('span', null, standingGlyph(k.standing), ` ${k.label}`)));
      list.replaceChildren(
        ...d.rows.map((row, i) =>
          h(
            'li',
            { class: `ledger-row is-${row.standing}${row.settled ? ' is-settled' : ''}` },
            h(
              'p',
              { class: 'ledger-line' },
              h('span', { class: 'ledger-actor' }, standingGlyph(row.standing), h('strong', null, row.actor.label)),
              h('span', { class: 'visually-hidden' }, row.standingInText ? ':' : `: ${row.standingLabel}.`),
              ' ',
              h('span', { class: 'ledger-parts' }, [...row.parts, row.rulesOut ? '' : row.shortfall].filter(Boolean).join(' · ')),
            ),
            row.rulesOut && h('p', { class: 'ledger-rulesout' }, row.rulesOut),
            row.held && h('p', { class: 'ledger-held' }, row.held),
            suggestRow(d.suggestLabel, row.suggestions, '', `${options.id}-${i}-add`),
            suggestRow(d.reopensLabel, row.reopening, ' is-reopening', `${options.id}-${i}-reopen`),
          ),
        ),
        ...d.notNeeded.map((line) => h('li', { class: 'ledger-row is-not-needed' }, h('p', { class: 'ledger-line' }, line))),
      );
    },
  };
}

/**
 * The balance of asks: one diverging row of boxes, one box per ask still needed, the first party's to
 * the left of the center line and the second party's to the right. A rules-out shows as a ⊘ box. Every
 * box looks the same for both parties; only the side and the label say whose it is.
 */
export function createBalance(id: string) {
  const scope = h('p', { class: 'caption trades-scope', hidden: true });
  const title = h('p', { class: 'balance-title', id: `${id}-t` });
  const left = h('span', { class: 'balance-side is-left', 'aria-hidden': 'true' });
  const right = h('span', { class: 'balance-side is-right', 'aria-hidden': 'true' });
  const labels = h('p', { class: 'balance-labels' });
  const key = h('p', { class: 'balance-key' });
  const el = h(
    'div',
    { class: 'balance', role: 'group', 'aria-labelledby': `${id}-t` },
    scope,
    title,
    h('div', { class: 'balance-bar' }, left, h('span', { class: 'balance-mid', 'aria-hidden': 'true' }), right),
    labels,
    key,
  );
  const boxes = (n: number, ruled: number) => [
    ...Array.from({ length: ruled }, () => h('span', { class: 'balance-box is-ruled' }, glyph('ruled-out'))),
    ...Array.from({ length: n }, () => h('span', { class: 'balance-box' })),
  ];
  return {
    el,
    /** `scope`: the caption saying the bill can't carry the whole plan (see LedgerDisplay.scope). */
    update(d: BalanceDisplay, scopeText?: string) {
      setText(scope, scopeText ?? '');
      scope.hidden = !scopeText;
      setText(title, d.title);
      const [a, b] = d.parties;
      if (a) left.dataset.party = a.party;
      if (b) right.dataset.party = b.party;
      left.replaceChildren(...(a ? boxes(a.shortfall, a.ruledOut).reverse() : []));
      right.replaceChildren(...(b ? boxes(b.shortfall, b.ruledOut) : []));
      labels.replaceChildren(...d.parties.map((p, i) => h('span', { class: i === 0 ? 'is-left' : 'is-right', 'data-party': p.party }, p.text)));
      const anyRuled = d.parties.some((p) => p.ruledOut > 0);
      key.replaceChildren(
        h('span', null, h('span', { class: 'balance-box', 'aria-hidden': 'true' }), ` ${d.key}`),
        anyRuled ? h('span', null, h('span', { class: 'balance-box is-ruled', 'aria-hidden': 'true' }, glyph('ruled-out')), ` ${d.keyRuledOut}`) : '',
      );
    },
  };
}

// ---- Seat chart ------------------------------------------------------------------------------------

export interface SeatGroupDisplay {
  /** "Democrats" */
  label: string;
  /** The seat holders' party code ("D", "I"), for the party color. */
  party: string;
  seats: number;
  standing: string;
  standingLabel: string;
}

export interface ChamberSeatsDisplay {
  name: string;
  size: number;
  groups: SeatGroupDisplay[];
  vacancies: number;
  threshold: number;
  /** "218 needed" */
  thresholdLabel: string;
}

const PITCH = 11;
const DOT = 4;
const GAP = 6;

/**
 * One chamber: every seat a dot, filled column by column (top to bottom) and grouped by party, each
 * group starting a new column. A dot's shape is its caucus's standing on the plan and its color is the
 * seat holders' party. A stepped line marks the threshold exactly: every seat to the left of (or above)
 * it is one of the first `threshold` seats.
 */
function chamberSvg(d: ChamberSeatsDisplay, rows: number): SVGSVGElement {
  const parts: SVGElement[] = [];
  let col = 0;
  let x = 0;
  let seat = 0;
  let step: string | null = null;
  const groups: { label: string; party?: string; seats: number; shape: StandingShape | 'vacant'; x0: number }[] = [
    ...d.groups.map((g) => ({ label: g.label, party: g.party, seats: g.seats, shape: STANDING_SHAPES[g.standing] ?? 'unknown', x0: 0 })),
    ...(d.vacancies ? [{ label: '', seats: d.vacancies, shape: 'vacant' as const, x0: 0 }] : []),
  ];
  const r = DOT;
  for (const g of groups) {
    g.x0 = x;
    // One <g> per party group, so its color comes from one `data-party` (vacant seats have none).
    const dots: SVGElement[] = [];
    for (let i = 0; i < g.seats; i++) {
      const c = Math.floor(i / rows);
      const row = i % rows;
      const cx = x + c * PITCH + PITCH / 2;
      const cy = row * PITCH + PITCH / 2;
      const cls = `seat seat-${g.shape}`;
      if (g.shape === 'half') {
        dots.push(s('path', { class: 'seat-fill', d: `M${cx} ${cy - r}A${r} ${r} 0 0 0 ${cx} ${cy + r}Z` }));
      }
      dots.push(s('circle', { class: cls, cx, cy, r }));
      if (g.shape === 'offset') dots.push(s('circle', { class: 'seat-fill', cx, cy, r: 1.6 }));
      if (g.shape === 'ruled-out') dots.push(s('path', { class: 'seat-slash', d: `M${cx - 2.8} ${cy + 2.8}L${cx + 2.8} ${cy - 2.8}` }));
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
    parts.push(s('g', { class: 'seat-group', 'data-party': g.party }, ...dots));
    const cols = Math.ceil(g.seats / rows);
    col += cols;
    x += cols * PITCH + GAP;
  }
  const width = x - GAP;
  const height = rows * PITCH;
  if (step) parts.push(s('path', { class: 'seat-threshold', d: step }));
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
          const rows = c.size > 200 ? 15 : 5;
          const total = c.groups.reduce((n, g) => n + g.seats, 0) + c.vacancies;
          return h(
            'figure',
            { class: 'seat-chamber', 'data-seats': total },
            h('figcaption', null, h('strong', null, c.name), ` · ${c.thresholdLabel}`),
            chamberSvg(c, rows),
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
