import { h, setText } from '../dom';
import type { BalanceDisplay, LedgerDisplay, SuggestionDisplay } from './display';
import { glyph, standingGlyph } from './glyphs';

/**
 * Trades (lead decision, Dec 24): "What each side needs", one row per needed actor with up to three
 * suggestions that add an option, and the balance of asks between the two parties. Shapes and text
 * carry the meaning. The balance also tints each party (Democrats blue, Republicans red; tokens
 * --party-d/r/i, keyed by `data-party`), but nothing depends on telling the colors apart. All wording
 * arrives already filled from content (adapter-trades.ts), so these components compose no political copy.
 */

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
    /** The ledger's heading, for a caption placed right after it. */
    heading,
    /** The balance of asks, which the debrief moves up beside the seat charts; it keeps updating there. */
    balance: balance.el,
    update(d: LedgerDisplay) {
      setText(heading, d.title);
      balance.update(d.balance, d.scope);
      setText(ownScope, d.scope ?? '');
      ownScope.hidden = !d.scope || el.contains(balance.el);
      const fingerprint = JSON.stringify([d.rows, d.key, d.notNeeded]);
      if (fingerprint === lastKey) return;
      lastKey = fingerprint;
      // "Key: ◉ Trade in place ○ Opposes": labelled, so it doesn't read as a stray row (ux-retest P3 #4).
      key.replaceChildren(...(d.key.length ? [h('span', { class: 'ledger-key-label' }, `${d.keyLabel}:`)] : []), ...d.key.map((k) => h('span', null, standingGlyph(k.standing), ` ${k.label}`)));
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
function createBalance(id: string) {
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
