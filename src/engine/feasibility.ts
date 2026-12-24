/**
 * What plans are possible at all. docs/03's feasibility rule: after overlap exclusions, a
 * spending-only plan and a tax-only plan must each be able to close both years. That is a content
 * property, so it's checked in tests against whatever dataset ships.
 *
 * Options interact only through exclusive groups and `excludes`, so the options split into small
 * independent clusters. Each cluster's valid sub-selections are enumerated, then clusters are
 * combined keeping only Pareto-optimal (near, long) totals. The result is exact.
 */
import type { DatasetIndex } from './dataset';
import type { Option } from './types';

export interface PlanPoint {
  near: number;
  long: number;
  ids: string[];
}

/** Clusters larger than this would make enumeration slow; real overlaps are a handful of options. */
const MAX_CLUSTER = 20;

function clusters(index: DatasetIndex, options: Option[]): Option[][] {
  const parent = new Map(options.map((o) => [o.id, o.id]));
  const find = (id: string): string => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root)!;
    parent.set(id, root);
    return root;
  };
  const union = (a: string, b: string) => {
    if (parent.has(a) && parent.has(b)) parent.set(find(a), find(b));
  };
  for (const o of options) {
    const group = index.groupOf.get(o.id);
    if (group?.exclusive) for (const other of group.options) union(o.id, other.id);
    for (const other of index.conflicts.get(o.id) ?? []) union(o.id, other);
  }
  const byRoot = new Map<string, Option[]>();
  for (const o of options) {
    const root = find(o.id);
    if (!byRoot.has(root)) byRoot.set(root, []);
    byRoot.get(root)!.push(o);
  }
  return [...byRoot.values()];
}

function compatible(index: DatasetIndex, a: Option, b: Option): boolean {
  const group = index.groupOf.get(a.id);
  if (group?.exclusive && group === index.groupOf.get(b.id)) return false;
  return !(index.conflicts.get(a.id)?.has(b.id) ?? false);
}

/** Keeps the points no other point beats in both years. */
function pareto(points: PlanPoint[]): PlanPoint[] {
  const sorted = [...points].sort((a, b) => b.near - a.near || b.long - a.long);
  const kept: PlanPoint[] = [];
  let bestLong = -Infinity;
  for (const p of sorted) {
    if (p.long > bestLong) {
      kept.push(p);
      bestLong = p.long;
    }
  }
  return kept;
}

/** Every Pareto-optimal plan built only from options that pass `include`. */
export function paretoPlans(index: DatasetIndex, include: (option: Option) => boolean = () => true): PlanPoint[] {
  const { nearYear, longYear } = index;
  let frontier: PlanPoint[] = [{ near: 0, long: 0, ids: [] }];
  for (const cluster of clusters(index, index.options.filter(include))) {
    if (cluster.length > MAX_CLUSTER) throw new Error(`Overlap cluster too large to enumerate (${cluster.length} options)`);
    const choices: PlanPoint[] = [];
    for (let mask = 0; mask < 1 << cluster.length; mask++) {
      const picked = cluster.filter((_, i) => mask & (1 << i));
      if (!picked.every((a, i) => picked.slice(i + 1).every((b) => compatible(index, a, b)))) continue;
      choices.push({
        near: picked.reduce((sum, o) => sum + (o.savings[nearYear] ?? 0), 0),
        long: picked.reduce((sum, o) => sum + (o.savings[longYear] ?? 0), 0),
        ids: picked.map((o) => o.id),
      });
    }
    frontier = pareto(
      frontier.flatMap((f) => pareto(choices).map((c) => ({ near: f.near + c.near, long: f.long + c.long, ids: [...f.ids, ...c.ids] }))),
    );
  }
  return frontier;
}

/** The most a plan restricted to `include` can save in one target year. */
export function maxSavings(index: DatasetIndex, year: string, include?: (option: Option) => boolean): number {
  const key = year === index.nearYear ? 'near' : year === index.longYear ? 'long' : null;
  if (!key) throw new Error(`Unknown year ${year}`);
  return Math.max(...paretoPlans(index, include).map((p) => p[key]));
}

/** A plan (option ids, page order) that closes both gaps using only options that pass `include`, or null. */
export function closingPlan(index: DatasetIndex, include?: (option: Option) => boolean): string[] | null {
  const { targets } = index.dataset;
  const plan = paretoPlans(index, include).find(
    (p) => p.near >= targets[index.nearYear]! - 1e-9 && p.long >= targets[index.longYear]! - 1e-9,
  );
  return plan ? [...plan.ids].sort((a, b) => index.order.get(a)! - index.order.get(b)!) : null;
}
