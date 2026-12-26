/** Minimal DOM helpers for building the page without a framework. */

export type Child = Node | string | number | null | undefined | false | Child[];
type AttrValue = string | number | boolean | null | undefined;
type Attrs = Record<string, AttrValue | ((event: Event) => void)>;

function apply(el: Element, attrs: Attrs | null | undefined, children: Child[]) {
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
      else if (value === false || value === null || value === undefined) continue;
      else if (value === true) el.setAttribute(key, '');
      else el.setAttribute(key, String(value));
    }
  }
  append(el, children);
}

function append(el: Element, children: Child[]) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(el, child);
    else el.append(child instanceof Node ? child : String(child));
  }
}

/** `h('p', { class: 'x', onclick: fn }, 'text', child)`. Keys starting with `on` become listeners. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Attrs | null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  apply(el, attrs, children);
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function s<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs?: Attrs | null,
  ...children: Child[]
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  apply(el, attrs, children);
  return el;
}

/** A link that opens in a new tab, without giving that page a handle on this one (`rel="noopener noreferrer"`). */
export function externalLink(href: string, attrs: { class?: string; title?: string } | null, ...children: Child[]): HTMLAnchorElement {
  return h('a', { class: attrs?.class, href, target: '_blank', rel: 'noopener noreferrer', title: attrs?.title }, ...children);
}

/** Closes a modal <dialog> on a click on its backdrop, which lands on the <dialog> itself (its content fills the rest). */
export function closeOnBackdrop(dialog: HTMLDialogElement) {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}

/** Sets text only when it changed, so screen readers and layout aren't disturbed needlessly. */
export function setText(el: Element, text: string) {
  if (el.textContent !== text) el.textContent = text;
}
