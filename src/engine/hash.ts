import type { DatasetIndex } from './dataset';
import { emptySelection, select, type Selection } from './engine';
import { VEHICLES, type Vehicle } from './politics-types';

/**
 * Share links put the selection in the URL hash as `#s=<id>.<id>.<id>` (docs/03 #8). Ids are written
 * in page order, so the same plan always gives the same link. `.` is used as the separator because
 * it is never percent-encoded and chat apps don't strip it from the middle of a link.
 */
const PARAM = 's';
const SEPARATOR = '.';
/** The political layer's view (`v=law`) and vehicle (`veh=<vehicle id>`). Both are omitted at their defaults, so old links stay valid. */
const VIEW_PARAM = 'v';
const VEHICLE_PARAM = 'veh';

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
  if (body === '') return true;
  const params = new URLSearchParams(body);
  return params.has(PARAM) || params.has(VIEW_PARAM) || params.has(VEHICLE_PARAM);
}

export interface DecodedSelection {
  selection: Selection;
  /** Ids in the link that this dataset doesn't have (e.g. a link made with other data). */
  unknown: string[];
  /**
   * Known ids in the link that the plan doesn't keep, because a later id in the same link replaced
   * them: another alternative of their exclusive group, or an option they overlap with. In link order.
   */
  dropped: string[];
}

/**
 * Reads a selection from a URL hash (with or without the leading `#`). Forgiving by design: unknown
 * ids are skipped and reported, duplicates are ignored, case and stray whitespace don't matter, and
 * `,` works as a separator too. If a link names two alternatives from one exclusive group, or two
 * overlapping options, the later one wins, as if they had been clicked in that order; the earlier
 * one is reported as dropped.
 */
export function decodeSelection(index: DatasetIndex, hash: string): DecodedSelection {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const raw = params.get(PARAM);
  if (!raw) return { selection: emptySelection, unknown: [], dropped: [] };

  let selection: Selection = emptySelection;
  const unknown: string[] = [];
  const known: string[] = [];
  for (const part of raw.split(/[.,]/)) {
    const id = part.trim().toLowerCase();
    if (!id) continue;
    if (index.optionsById.has(id)) {
      selection = select(index, selection, id);
      if (!known.includes(id)) known.push(id);
    } else if (!unknown.includes(id)) unknown.push(id);
  }
  return { selection, unknown, dropped: known.filter((id) => !selection.has(id)) };
}

/** Which view the page shows: the budget sandbox (default) or "Could it pass?". */
export type View = 'budget' | 'law';
/** A vehicle the player chose, or 'best' to let the engine pick (the default). */
export type VehicleChoice = Vehicle | 'best';

export interface ShareState {
  view: View;
  vehicle: VehicleChoice;
}

export const defaultShareState: ShareState = { view: 'budget', vehicle: 'best' };

/**
 * The whole share link: the plan, then the view and vehicle when they aren't the defaults, e.g.
 * `s=d1.m7&v=law&veh=reconciliation`. A budget-view link is exactly what encodeSelection writes.
 * Returns '' for an empty plan in the default view.
 */
export function encodeShare(index: DatasetIndex, selection: Selection, state: Partial<ShareState> = {}): string {
  const parts: string[] = [];
  const plan = encodeSelection(index, selection);
  if (plan) parts.push(plan);
  if (state.view === 'law') parts.push(`${VIEW_PARAM}=law`);
  if (state.vehicle && state.vehicle !== 'best') parts.push(`${VEHICLE_PARAM}=${state.vehicle}`);
  return parts.join('&');
}

export interface DecodedShare extends DecodedSelection, ShareState {
  /** A `veh` value that isn't a known vehicle (it falls back to 'best'). */
  unknownVehicle?: string;
}

/** Reads the plan, view and vehicle. Old links (no `v`, no `veh`) open in the budget view with the best available vehicle. */
export function decodeShare(index: DatasetIndex, hash: string): DecodedShare {
  const decoded = decodeSelection(index, hash);
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const view: View = params.get(VIEW_PARAM)?.trim().toLowerCase() === 'law' ? 'law' : 'budget';
  const rawVehicle = params.get(VEHICLE_PARAM)?.trim().toLowerCase();
  const known = (VEHICLES as readonly string[]).includes(rawVehicle ?? '');
  const result: DecodedShare = { ...decoded, view, vehicle: known ? (rawVehicle as Vehicle) : 'best' };
  if (rawVehicle && !known && rawVehicle !== 'best') result.unknownVehicle = rawVehicle;
  return result;
}
