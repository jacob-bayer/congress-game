import { externalLink, h } from '../dom';
import type { LinkDisplay, ListDisplay, RatingDisplay, ReasonDisplay } from './display';

/** Small pieces several political-layer components draw: a rating, source links, a reason. */

export function ratingEl(rating: RatingDisplay, short = false): HTMLElement {
  return h('span', { class: `rating is-${rating.key}` }, short && rating.short ? rating.short : rating.label);
}

export function sourceLink(source: LinkDisplay): Node {
  return source.url ? externalLink(source.url, { class: 'source-link' }, source.text) : document.createTextNode(source.text);
}

/** "Source A; Source B", or nothing. */
export function sourceList(sources: LinkDisplay[]): Node[] {
  return sources.flatMap((source, i) => (i ? [document.createTextNode('; '), sourceLink(source)] : [sourceLink(source)]));
}

/** A finished reason sentence with its links underneath. */
export function reasonEl(tag: 'p' | 'li', reason: ReasonDisplay, extraClass = ''): HTMLElement {
  return h(
    tag,
    extraClass ? { class: extraClass } : null,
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
