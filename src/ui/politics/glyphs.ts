import { s } from '../dom';

/**
 * Stance glyphs (docs/politics/00-synthesis.md §1 step 3, §4.6 "Display"): the shape carries the
 * stance. Drawn as inline SVG in `currentColor`, so they look the same in every font, follow the
 * theme, and survive forced-colors mode and grayscale printing. They are ink everywhere except the
 * seat-chart legend, where CSS tints them with the party color (src/styles/politics/trades.css, `data-party`).
 *
 *   ● wants or open to   ◐ divided   ○ opposes   ⊘ has ruled it out   ? no public position found
 *
 * An inferred ("our read") stance gets a dashed outline, so the evidence type shows at a glance too.
 * Glyphs are decorative: every caller pairs one with text (visible or visually hidden).
 */
export type GlyphShape = 'filled' | 'half' | 'empty' | 'ruled-out' | 'unknown';

/** The shape for each engine stance value. `wants` and `open` share one shape; the label tells them apart. */
const STANCE_SHAPES: Record<string, GlyphShape> = {
  wants: 'filled',
  open: 'filled',
  divided: 'half',
  opposes: 'empty',
  'rules-out': 'ruled-out',
  none: 'unknown',
};

const C = 8;
const R = 6;

export function glyph(shape: GlyphShape, options: { inferred?: boolean } = {}): SVGSVGElement {
  const outline = () => s('circle', { class: 'glyph-ring', cx: C, cy: C, r: R });
  const parts: SVGElement[] = [];
  switch (shape) {
    case 'filled':
      parts.push(s('circle', { class: 'glyph-fill', cx: C, cy: C, r: R }), outline());
      break;
    case 'half':
      // Left half filled: a semicircle from the top to the bottom through the left.
      parts.push(s('path', { class: 'glyph-fill', d: `M${C} ${C - R}A${R} ${R} 0 0 0 ${C} ${C + R}Z` }), outline());
      break;
    case 'empty':
      parts.push(outline());
      break;
    case 'ruled-out':
      parts.push(outline(), s('path', { class: 'glyph-ring', d: `M${C - 4.2} ${C + 4.2}L${C + 4.2} ${C - 4.2}` }));
      break;
    case 'unknown':
      // A question mark, drawn as a path so it doesn't depend on the font.
      parts.push(s('path', { class: 'glyph-ring glyph-q', d: 'M5.4 5.6a2.6 2.6 0 1 1 3.9 2.3c-.8.4-1.3.9-1.3 1.8v.6' }), s('circle', { class: 'glyph-fill', cx: 8, cy: 12.6, r: 1 }));
      break;
  }
  return s(
    'svg',
    {
      class: `glyph glyph-${shape}${options.inferred ? ' is-inferred' : ''}`,
      viewBox: '0 0 16 16',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    ...parts,
  );
}

export function stanceGlyph(stance: string, options: { inferred?: boolean } = {}): SVGSVGElement {
  return glyph(STANCE_SHAPES[stance] ?? 'unknown', options);
}

/**
 * The glyph for an actor's standing on the plan (the ledger, the seat chart): the stance glyphs'
 * shapes, plus one of its own for a trade in place (`offset`): the opposed ring with a dot for the
 * ask that offsets it, so it never reads as "divided" (ux P2-2, P3 #10).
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
