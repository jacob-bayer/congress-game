/**
 * `pnpm check:politics` (docs/politics/00-synthesis.md §3, §4.6, §5): a readable report on the real
 * political-layer files. Run by scripts/check-politics.mjs, which loads this module through Vite so
 * the same import.meta.glob loader the app uses resolves the files.
 *
 * `errors` holds validation and compile problems only. Coverage gaps, drafts and stale cells are
 * reported but are not errors: they are the normal state of a layer under review.
 */
import {
  compilePolitics,
  coverageAudit,
  indexDataset,
  PoliticsError,
  ROLES,
  staleCells,
  STANCES,
  validatePoliticsContent,
  validatePositions,
  validateProcedure,
  type CoverageAudit,
  type Politics,
  type PositionsFile,
  type StaleCell,
} from '../engine';
import { content, politicsFacts, positionsRaw, procedureRaw } from './politics';
import { shippedDataset } from './shipped';

export interface PoliticsReport {
  text: string;
  errors: string[];
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

function auditLines(p: Politics, audit: CoverageAudit): string[] {
  const head = ['role'.padEnd(18), ...STANCES.map((s) => s.padStart(11)), 'no-pos'.padStart(8)].join('');
  const rows = audit.rows.map((r) => {
    const label = `${r.role} (${r.party})`.padEnd(18);
    const cells = STANCES.map((s) => {
      const c = r.counts[s];
      const n = Object.values(c).reduce((a, b) => a + b, 0);
      const inferred = c.inferred ? `${n}(${c.inferred}i)` : String(n);
      return inferred.padStart(11);
    });
    return label + cells.join('') + pct(r.noPositionShare).padStart(8);
  });
  const parties = Object.entries(audit.noPositionByParty)
    .map(([code, share]) => `${code} ${pct(share)}`)
    .join(', ');
  const verdict = audit.ok
    ? audit.difference <= audit.tolerance
      ? 'within tolerance'
      : `outside tolerance, documented: ${audit.documentedReason}`
    : 'OUTSIDE TOLERANCE (the guard test in src/data/politics.test.ts fails)';
  return [
    `  ${head}`,
    ...rows.map((r) => `  ${r}`),
    `  counts are areas (${p.areas.length}); "(Ni)" = N of them inferred`,
    `  no public position by party: ${parties}; difference ${pct(audit.difference)} vs tolerance ${pct(audit.tolerance)}: ${verdict}`,
  ];
}

/** Areas where no role has any record (area-level or an option override). */
function uncodedAreas(p: Politics): string[] {
  return p.areas.filter((a) => !ROLES.some((role) => a.optionIds.some((o) => (p.cellIndex.get(role)?.get(o)?.length ?? 0) > 0))).map((a) => `${a.id} (${a.label})`);
}

function staleLines(p: Politics, today: string, keep: (s: StaleCell) => boolean = () => true): string[] {
  const stale = staleCells(p, today).filter(keep);
  if (!stale.length) return ['  none'];
  return stale.map((s) => `  ${s.position.padEnd(30)} ${s.role.padEnd(16)} asOf ${s.asOf}  ${s.ageDays}d > ${s.limitDays}d${s.deadline ? ` (near deadline ${s.deadline})` : ''}`);
}

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function politicsReport(today: string = localToday()): PoliticsReport {
  const out: string[] = [`Political layer check, ${today}`, ''];
  const errors: string[] = [];

  errors.push(...validatePoliticsContent(content).map((e) => `content: ${e}`));
  if (procedureRaw === undefined) out.push('data/facts/procedure.json: missing (the layer is off)');
  else errors.push(...validateProcedure(procedureRaw).map((e) => `procedure.json: ${e}`));
  if (positionsRaw === undefined) out.push('data/facts/positions.json: missing (the layer is off)');
  else errors.push(...validatePositions(positionsRaw).map((e) => `positions.json: ${e}`));

  const facts = politicsFacts();
  if (facts && !errors.length) {
    const index = indexDataset(shippedDataset());
    let shipped: Politics | null = null;
    let all: Politics | null = null;
    try {
      shipped = compilePolitics(facts, content, index, { today });
      all = compilePolitics(facts, content, index, { today, includeDrafts: true });
    } catch (e) {
      if (e instanceof PoliticsError) errors.push(...e.problems.map((m) => `compile: ${m}`));
      else throw e;
    }
    if (shipped && all) {
      const records = (positionsRaw as PositionsFile).positions;
      out.push(`## What ships: ${shipped.positions.size} of ${records.length} records (two distinct reviewers)`);
      for (const role of ROLES) {
        const ids = [...shipped.positions.values()].filter((r) => r.actor === role).map((r) => r.id);
        if (ids.length) out.push(`  ${role}: ${ids.join(', ')}`);
      }
      out.push('', ...auditLines(shipped, coverageAudit(shipped)), '');

      out.push(`## Drafts held for reviewers: ${shipped.drafts.length}`);
      const byId = new Map(records.map((r) => [r.id, r]));
      for (const role of ROLES) {
        const drafts = shipped.drafts.map((id) => byId.get(id)!).filter((r) => r.actor === role);
        if (drafts.length) out.push(`  ${role} (${drafts.length}): ${drafts.map((r) => `${r.id} [${r.reviewers.join('+') || 'no reviewer'}]`).join(', ')}`);
      }
      out.push('', '  If every draft shipped:', ...auditLines(all, coverageAudit(all)).map((l) => `  ${l}`), '');

      const uncoded = uncodedAreas(all);
      out.push(`## Uncoded areas (no record for any role, drafts included): ${uncoded.length} of ${all.areas.length}`, ...uncoded.map((a) => `  ${a}`), '');

      out.push(`## Stale cells, shipped (limit ${content.staleness.days}d, ${content.staleness.nearDeadlineDays}d within ${content.staleness.deadlineWithinDays}d of a deadline)`, ...staleLines(shipped, today), '');
      out.push('## Stale cells among drafts (would be stale if they shipped today)', ...staleLines(all, today, (c) => !shipped!.positions.has(c.position)), '');
    }
  }

  if (errors.length) out.push(`## Validation errors: ${errors.length}`, ...errors.map((e) => `  - ${e}`));
  else out.push('Validation: OK (coverage gaps, drafts and stale cells are not errors)');
  return { text: out.join('\n'), errors };
}
