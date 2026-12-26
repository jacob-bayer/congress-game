/** Checks the layer reports on itself (docs/politics/00-synthesis.md §4.6, §5): coverage balance and stale cells. */
import type { CoverageAudit, CoverageRow, Evidence, Politics, StaleCell } from './politics-types';
import { areaRecord, EPS, staleInfo } from './politics-cells';

// ---- Audits (§4.6, §5) ------------------------------------------------------------------------------

/** §4.6: stance × evidence counts per role over areas (the cell the table shows), and each party's "no public position" share. */
export function coverageAudit(p: Politics): CoverageAudit {
  const blank = (): Record<Evidence | 'none', number> => ({ formal: 0, official: 0, reported: 0, inferred: 0, none: 0 });
  const totals = new Map<string, { none: number; cells: number }>();
  const rows: CoverageRow[] = p.actors.map((actor) => {
    const counts: CoverageRow['counts'] = { wants: blank(), open: blank(), divided: blank(), opposes: blank(), 'rules-out': blank(), none: blank() };
    let none = 0;
    for (const area of p.areas) {
      const pos = areaRecord(p, area.id, actor.role);
      if (pos) counts[pos.stance][pos.evidence]++;
      else {
        counts.none.none++;
        none++;
      }
    }
    const t = totals.get(actor.party) ?? { none: 0, cells: 0 };
    totals.set(actor.party, { none: t.none + none, cells: t.cells + p.areas.length });
    return { role: actor.role, party: actor.party, counts, noPositionShare: p.areas.length ? none / p.areas.length : 0 };
  });
  const noPositionByParty = Object.fromEntries([...totals].map(([code, t]) => [code, t.cells ? t.none / t.cells : 0]));
  const shares = Object.values(noPositionByParty);
  const difference = shares.length ? Math.max(...shares) - Math.min(...shares) : 0;
  const { tolerance, documentedReason } = p.content.coverage;
  const audit: CoverageAudit = { rows, noPositionByParty, difference, tolerance, ok: difference <= tolerance + EPS || documentedReason !== undefined };
  if (documentedReason !== undefined) audit.documentedReason = documentedReason;
  return audit;
}

/** §5: shipped cells older than the content threshold on `today` (YYYY-MM-DD), oldest first. */
export function staleCells(p: Politics, today: string): StaleCell[] {
  return [...p.positions.values()]
    .map((pos) => staleInfo(p, pos, today))
    .filter((c): c is StaleCell => c !== null)
    .sort((a, b) => b.ageDays - a.ageDays);
}
