import { externalLink, h } from '../dom';
import type { LinkDisplay, ListDisplay, RatingDisplay, ReasonDisplay } from './display';
import { fillNodes } from './text';

/** Small pieces several political-layer components draw: a rating, source links, a reason. */

/**
 * A rating, and for "Needs a trade" which state it is, muted after it: "Needs a trade (trade in place)" (ux P1-A).
 * `basis: false` leaves the state off where the steps right before it already say it (the strip's overall).
 */
export function ratingEl(rating: RatingDisplay, short = false, options: { basis?: boolean } = {}): HTMLElement {
  const el = h('span', { class: `rating is-${rating.key}` }, short && rating.short ? rating.short : rating.label);
  if (!rating.basis || !rating.basisTemplate || options.basis === false) return el;
  return h('span', { class: 'rated' }, fillNodes(rating.basisTemplate, { rating: el, basis: h('span', { class: 'rating-basis' }, rating.basis) }));
}

export function sourceLink(source: LinkDisplay): Node {
  return source.url ? externalLink(source.url, { class: 'source-link' }, source.text) : document.createTextNode(source.text);
}

/** "Source A; Source B", or nothing. */
export function sourceList(sources: LinkDisplay[]): Node[] {
  return sources.flatMap((source, i) => (i ? [document.createTextNode('; '), sourceLink(source)] : [sourceLink(source)]));
}

/** A finished reason sentence with its links underneath. */
export function reasonEl(reason: ReasonDisplay, className?: string): HTMLElement {
  return h(
    'p',
    className ? { class: className } : null,
    reason.text,
    reason.sources.length > 0 && h('span', { class: 'reason-sources' }, sourceList(reason.sources)),
  );
}

/** A sentence around a list of options: the lead, the options as bullets, then any tail. */
export function listEl(list: ListDisplay): HTMLElement[] {
  const out: HTMLElement[] = [
    h('p', { class: 'reason-lead' }, list.lead),
    h(
      'ul',
      { class: 'reason-items' },
      list.items.map((item) => h('li', null, item.text, item.mark ? h('span', { class: 'item-mark' }, ` ${item.mark}`) : '')),
    ),
  ];
  if (list.tail) out.push(h('p', { class: 'reason-tail' }, list.tail));
  return out;
}
