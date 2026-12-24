/**
 * The political layer's rules (docs/politics/00-synthesis.md §4). Pure: no DOM, no JSON imports.
 * STUB: signatures are final; bodies land in step 2.
 */
import type { DatasetIndex } from './dataset';
import type { Selection } from './engine';
import type {
  Assessment,
  Cell,
  Concession,
  CoverageAudit,
  Described,
  EligibilityCell,
  OverlapPlan,
  Politics,
  PoliticsContent,
  PoliticsFacts,
  Reason,
  Role,
  StaleCell,
  Vehicle,
  Window,
} from './politics-types';

const todo = (name: string): never => {
  throw new Error(`${name} is not implemented yet`);
};

export class PoliticsError extends Error {
  constructor(readonly problems: string[]) {
    super(`Can't compile the political layer:\n  - ${problems.join('\n  - ')}`);
    this.name = 'PoliticsError';
  }
}

export interface CompileOptions {
  /** YYYY-MM-DD. Cells get `stale` flags against it; omit to skip staleness. */
  today?: string;
  /** Keep records with fewer than two reviewers (dev only; drafts never ship). */
  includeDrafts?: boolean;
}

/** Validates facts and content against each other and the compiled game; resolves areas, overrides and thresholds. Throws a PoliticsError listing every problem. */
export function compilePolitics(facts: PoliticsFacts, content: PoliticsContent, index: DatasetIndex, options: CompileOptions = {}): Politics {
  void facts, content, index, options;
  return todo('compilePolitics');
}

/** Rates a plan on one vehicle, or on the best available one when `vehicle` is omitted or 'best'. */
export function assessPlan(p: Politics, index: DatasetIndex, selection: Selection, vehicle?: Vehicle | 'best'): Assessment {
  void p, index, selection, vehicle;
  return todo('assessPlan');
}

/** An option's rating on its own ("On its own: Needs a trade"). */
export function assessOption(p: Politics, index: DatasetIndex, optionId: string, vehicle?: Vehicle | 'best'): Assessment {
  void p, index, optionId, vehicle;
  return todo('assessOption');
}

/** Each actor's cell for one option, in actor order. Scoped cells are evaluated on `selection` plus the option. */
export function cellsFor(p: Politics, index: DatasetIndex, optionId: string, selection?: Selection): Cell[] {
  void p, index, optionId, selection;
  return todo('cellsFor');
}

/** The "Where they stand" table: one actor's area-level cell (scoped cells shown as coded). */
export function areaCell(p: Politics, areaId: string, role: Role): Cell {
  void p, areaId, role;
  return todo('areaCell');
}

/** Option-level overrides within an area, for the table's sub-rows. */
export function areaOverrides(p: Politics, areaId: string): Array<{ optionId: string; cells: Cell[] }> {
  void p, areaId;
  return todo('areaOverrides');
}

export function eligibilityFor(p: Politics, optionId: string, vehicle: Vehicle): EligibilityCell {
  void p, optionId, vehicle;
  return todo('eligibilityFor');
}

/** §4.5: the most ambitious plan every needed signer is at least open to, via paretoPlans(). */
export function overlapPlan(p: Politics, index: DatasetIndex, vehicle?: Vehicle | 'best'): OverlapPlan {
  void p, index, vehicle;
  return todo('overlapPlan');
}

/** §4.5: per party (fixed order), then both: relax `opposes` cells to `open` and rerun the overlap plan. */
export function whatItWouldTake(p: Politics, index: DatasetIndex, vehicle?: Vehicle | 'best'): Concession[] {
  void p, index, vehicle;
  return todo('whatItWouldTake');
}

/** The first forcing-event window content maps to each area. */
export function windowsFor(p: Politics, areaIds: readonly string[]): Window[] {
  void p, areaIds;
  return todo('windowsFor');
}

/** A reason as finished text (content template filled with option titles, actor and party labels, numbers) plus its links. */
export function describeReason(p: Politics, index: DatasetIndex, reason: Reason): Described {
  void p, index, reason;
  return todo('describeReason');
}

export function describeWindow(p: Politics, window: Window): Described {
  void p, window;
  return todo('describeWindow');
}

/** "If Republicans accepted [areas]" plus the asks line. */
export function describeConcession(p: Politics, index: DatasetIndex, concession: Concession): { heading: string; asks: string } {
  void p, index, concession;
  return todo('describeConcession');
}

/** §4.6: stance × evidence counts per role, and the two parties' "no public position" shares. */
export function coverageAudit(p: Politics): CoverageAudit {
  void p;
  return todo('coverageAudit');
}

/** §5: shipped cells older than the content threshold on `today` (YYYY-MM-DD). */
export function staleCells(p: Politics, today: string): StaleCell[] {
  void p, today;
  return todo('staleCells');
}

/** Schema checks for each file alone (guard tests run them as soon as a file exists). Each returns every problem found. */
export function validatePositions(raw: unknown): string[] {
  void raw;
  return todo('validatePositions');
}
export function validateProcedure(raw: unknown): string[] {
  void raw;
  return todo('validateProcedure');
}
export function validatePoliticsContent(raw: unknown): string[] {
  void raw;
  return todo('validatePoliticsContent');
}
