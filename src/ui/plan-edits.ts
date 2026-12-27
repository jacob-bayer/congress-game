import { deselect, type DatasetIndex, type Option, type Selection } from '../engine';

/**
 * Takes options out of the plan (the bill gate's "Remove these N", via the app's `onRemove`): the
 * plan without them, and the ones that were in it, in plan order. Ids not in the plan are ignored;
 * removing never deselects anything else.
 */
export function removeFromPlan(index: DatasetIndex, selection: Selection, ids: readonly string[]): { selection: Selection; removed: Option[] } {
  const wanted = new Set(ids);
  const removed = index.options.filter((o) => wanted.has(o.id) && selection.has(o.id));
  const next = removed.reduce((plan, o) => deselect(index, plan, o.id), selection);
  return { selection: next, removed };
}
