import type { DatasetIndex } from './dataset';
import { emptySelection, select, type Selection } from './engine';

/**
 * Share links put the selection in the URL hash as `#s=<id>.<id>.<id>` (docs/03 #8). Ids are written
 * in page order, so the same plan always gives the same link. `.` is used as the separator because
 * it is never percent-encoded and chat apps don't strip it from the middle of a link.
 */
const PARAM = 's';
const SEPARATOR = '.';

/** Returns the hash body (no leading `#`), or '' for an empty selection. */
export function encodeSelection(index: DatasetIndex, selection: Selection): string {
  const ids = index.options.filter((o) => selection.has(o.id)).map((o) => o.id);
  return ids.length ? `${PARAM}=${ids.join(SEPARATOR)}` : '';
}

/**
 * Whether a URL hash belongs to the plan (and should drive the selection). An empty hash means "no
 * plan", since an empty selection is written as no hash at all. A hash without the `s` parameter,
 * such as `#options`, is an in-page anchor and must not touch the plan.
 */
export function isPlanHash(hash: string): boolean {
  const body = hash.replace(/^#/, '');
  return body === '' || new URLSearchParams(body).has(PARAM);
}

export interface DecodedSelection {
  selection: Selection;
  /** Ids in the link that this dataset doesn't have (e.g. a link made with other data). */
  unknown: string[];
}

/**
 * Reads a selection from a URL hash (with or without the leading `#`). Forgiving by design: unknown
 * ids are skipped and reported, duplicates are ignored, case and stray whitespace don't matter, and
 * `,` works as a separator too. If a link names two alternatives from one exclusive group, the later
 * one wins, as if they had been clicked in that order.
 */
export function decodeSelection(index: DatasetIndex, hash: string): DecodedSelection {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const raw = params.get(PARAM);
  if (!raw) return { selection: emptySelection, unknown: [] };

  let selection: Selection = emptySelection;
  const unknown: string[] = [];
  for (const part of raw.split(/[.,]/)) {
    const id = part.trim().toLowerCase();
    if (!id) continue;
    if (index.optionsById.has(id)) selection = select(index, selection, id);
    else if (!unknown.includes(id)) unknown.push(id);
  }
  return { selection, unknown };
}
