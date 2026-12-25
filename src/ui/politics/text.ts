/**
 * Filling content copy. The UI writes no political copy: every sentence comes from
 * data/content/politics-2026.json, and reasons arrive finished from the engine's describe*
 * helpers. The short copy strings (e.g. "Positions as of {date}", "On its own: {rating}") take
 * plain values the UI already has (a date, a rating label, a vehicle name) and are filled here.
 */

/** Replaces `{name}` placeholders. An unknown placeholder is left as is, so a content typo shows on screen instead of vanishing. */
export function fill(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => params[name] ?? whole);
}

/** Like `fill`, but a parameter may be a DOM node (a styled rating, say). */
export function fillNodes(template: string, params: Record<string, string | Node>): (string | Node)[] {
  const out: (string | Node)[] = [];
  let last = 0;
  for (const m of template.matchAll(/\{(\w+)\}/g)) {
    const value = params[m[1]!];
    if (value === undefined) continue;
    if (m.index! > last) out.push(template.slice(last, m.index));
    out.push(value);
    last = m.index! + m[0].length;
  }
  if (last < template.length) out.push(template.slice(last));
  return out;
}

const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** "2026-12-05" → "Dec 5, 2026"; "2025-05" → "May 2025"; "2026" → "2026". Anything else is shown as given. */
export function formatDate(iso: string): string {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d] = m;
  if (!mo) return y!;
  const date = new Date(Date.UTC(Number(y), Number(mo) - 1, d ? Number(d) : 1));
  return d ? DAY.format(date) : MONTH.format(date);
}
