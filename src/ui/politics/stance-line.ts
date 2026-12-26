import { h, setText } from '../dom';
import { disclosure, linkButton } from './controls';
import type { CellDisplay, LinkDisplay, OptionDisplay, RatingDisplay, ReasonDisplay } from './display';
import { stanceGlyph } from './glyphs';
import { fillNodes } from './text';

export interface StanceLabels {
  /** "Where they stand" */
  heading: string;
  /** "Why" */
  why: string;
  /** "How we rate" */
  method: string;
  /** "No public position found for any side": replaces the glyph line when every cell is unknown. */
  none: string;
}

export function ratingEl(rating: RatingDisplay, short = false): HTMLElement {
  return h('span', { class: `rating is-${rating.key}` }, short && rating.short ? rating.short : rating.label);
}

export function sourceLink(source: LinkDisplay): Node {
  return source.url ? h('a', { class: 'source-link', href: source.url, target: '_blank', rel: 'noopener noreferrer' }, source.text) : document.createTextNode(source.text);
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

/** "House Democrats: Opposes", plus the evidence for "our read" cells: what a glyph means, in words. */
export function cellText(cell: CellDisplay): string {
  return `${cell.actor.label}: ${cell.stanceLabel}${cell.inferred && cell.evidence ? ` (${cell.evidence})` : ''}`;
}

/** True when no actor has a known position, so five "?" glyphs would say nothing (one line says it instead). */
export function noKnownPositions(cells: readonly Pick<CellDisplay, 'stance'>[]): boolean {
  return cells.length > 0 && cells.every((c) => c.stance === 'none');
}

/**
 * The glyph line, grouped by institution: "President ○ · House D ● R ○ · Senate D ● R ◐". Screen
 * readers hear one item per actor ("House Democrats: Opposes") instead of the abbreviations; a
 * pointer hovering over an actor gets the same words as a tooltip.
 */
export function glyphLine(cells: CellDisplay[], labelledBy?: string): HTMLUListElement {
  const groups = new Map<string, CellDisplay[]>();
  for (const cell of cells) {
    if (!groups.has(cell.actor.group)) groups.set(cell.actor.group, []);
    groups.get(cell.actor.group)!.push(cell);
  }
  return h(
    'ul',
    { class: 'stance-actors', ...(labelledBy ? { 'aria-labelledby': labelledBy } : {}) },
    [...groups].map(([group, members]) => {
      const solo = members.length === 1 && members[0]!.actor.short === group;
      return h(
        'li',
        { class: 'stance-group' },
        h('span', { class: 'stance-chamber', 'aria-hidden': 'true' }, group),
        members.map((cell) =>
          h(
            'span',
            { class: 'stance-actor', title: cellText(cell) },
            solo ? null : h('span', { 'aria-hidden': 'true' }, cell.actor.short),
            stanceGlyph(cell.stance, { inferred: cell.inferred }),
            h('span', { class: 'visually-hidden' }, `${cellText(cell)}.`),
          ),
        ),
      );
    }),
  );
}

function whyItem(cell: CellDisplay): HTMLElement {
  const meta: Node[] = [];
  const push = (node: Node | string | undefined) => {
    if (!node) return;
    if (meta.length) meta.push(document.createTextNode(' · '));
    meta.push(typeof node === 'string' ? document.createTextNode(node) : node);
  };
  push(cell.evidence);
  push(cell.date);
  for (const source of cell.sources) push(sourceLink(source));
  return h(
    'li',
    { class: 'why-item' },
    h('span', { class: 'why-actor' }, cell.actor.label),
    h('span', { class: 'why-stance' }, stanceGlyph(cell.stance, { inferred: cell.inferred }), cell.stanceLabel),
    (cell.quote || cell.reason) && h('p', { class: 'why-reason' }, cell.quote ? h('q', null, cell.quote) : cell.reason),
    meta.length > 0 && h('p', { class: 'why-meta' }, meta),
    cell.stale && h('p', { class: 'why-note is-stale-text' }, cell.stale),
    (cell.notes ?? []).map((note) => h('p', { class: 'why-note' }, note)),
  );
}

/**
 * The block under one option row in "Could it pass?": the glyph line, "Why ▸", the vehicle note
 * when the option can't ride on the chosen vehicle, and the expandable one-row-per-actor panel.
 * It sits after the option's <label> (not inside it), so its buttons and links never tick the box.
 */
export function createStanceBlock(optionId: string, optionTitle: string, labels: StanceLabels, onMethod: (button: HTMLButtonElement) => void) {
  const base = `stance-${optionId}`;
  const headingId = `${base}-h`;
  const line = h('div', { class: 'stance-line' }, h('span', { class: 'pol-label', id: headingId }, labels.heading));
  const why = linkButton(labels.why, () => {}, 'stance-why');
  // "Why" alone is ambiguous in a list of 64 rows; screen readers hear which option it is about. A
  // label, not hidden text: hidden text is absolutely positioned, so Chrome joins it with a stray space.
  why.setAttribute('aria-label', `${labels.why}: ${optionTitle}`);
  const vehicle = h('p', { class: 'stance-vehicle', hidden: true });
  const info = h('p', { class: 'stance-note', hidden: true });
  const panel = h('div', { class: 'why-panel', id: `${base}-why` });
  const el = h('div', { class: 'stance law-only', 'data-id': optionId }, line, vehicle, info, panel);

  let current: OptionDisplay | null = null;
  let glyphs: HTMLElement | null = null;
  let panelDirty = true;

  const renderPanel = () => {
    if (!current || !panelDirty) return;
    panelDirty = false;
    const method = linkButton(labels.method, (b) => onMethod(b));
    panel.replaceChildren(
      h('p', { class: 'why-own' }, fillNodes(current.ownTemplate, { rating: ratingEl(current.own) })),
      ...current.notes.map((note) => reasonEl('p', note, 'why-own')),
      h('ul', { class: 'why-list' }, current.cells.map(whyItem)),
      h('p', { class: 'why-foot' }, current.foot ? `${current.foot} ` : '', method),
    );
  };
  const toggle = disclosure(why, panel, renderPanel);

  return {
    el,
    update(display: OptionDisplay) {
      current = display;
      panelDirty = true;
      // Five "?" in a row is noise (most rows, in places): one plain line instead, "Why ▸" still lists each actor.
      const next = noKnownPositions(display.cells) ? h('span', { class: 'stance-none' }, labels.none) : glyphLine(display.cells, headingId);
      if (glyphs) glyphs.replaceWith(next);
      else line.insertBefore(next, null);
      glyphs = next;
      if (!why.isConnected) line.append(why);
      vehicle.hidden = !display.ineligible;
      setText(vehicle, display.ineligible ?? '');
      info.hidden = display.optionNotes.length === 0;
      info.replaceChildren(
        ...display.optionNotes.flatMap((n, i) => [
          i ? ' ' : '',
          n.text,
          n.sources.length > 0 ? h('span', { class: 'reason-sources' }, sourceList(n.sources)) : '',
        ]),
      );
      if (toggle.open) renderPanel();
    },
  };
}
