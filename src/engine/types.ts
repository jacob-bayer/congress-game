/**
 * Dataset schema: docs/01 §6, extended per docs/03 (per-option `kind`, optional `taxShare`, `source`).
 *
 * Amounts are in billions of dollars (the dataset's `unit` says which year's dollars). A dataset has
 * exactly two target years: `years[0]` is the near-term year and `years[1]` the long-term one.
 */

export type Kind = 'spending' | 'tax';

/** Amount per target year, keyed by the year string (e.g. `{ "2015": 17, "2030": 17 }`). */
export type YearAmounts = Record<string, number>;

export interface SourceRef {
  text: string;
  url?: string;
}

export interface Option {
  type: 'option';
  /** Short, stable id (lowercase letters, digits, hyphens). It is what share links encode. */
  id: string;
  /** The fact (data/facts/options.json) this option presents; the political layer keys on it. Defaults to `id`. */
  factId?: string;
  title: string;
  description?: string;
  /**
   * Deficit savings in each target year (single-year figures, not cumulative). Negative values are
   * options that add to the deficit (e.g. restoring a lapsed subsidy).
   */
  savings: YearAmounts;
  /** Set per option, regardless of which category it sits in. Tax expenditures count as `tax`. */
  kind: Kind;
  /** For true hybrids: the fraction (0–1) of the savings that counts as tax. Overrides `kind` in the split. */
  taxShare?: number;
  source?: SourceRef;
  /**
   * Ids of options this one overlaps with, typically because it already contains them (a Pentagon
   * topline cut contains a specific weapons cut). Symmetric: selecting either side deselects the
   * other, even if only one side lists it.
   */
  excludes?: string[];
  /**
   * How solid the figures are: a facts `confidence` level (docs/05), e.g. "cbo-year" for CBO's own
   * year values. Anything else shows an "Estimate" tag on the option's row.
   */
  confidence?: string;
}

export interface Group {
  type: 'group';
  id: string;
  /** Topic label without the "CHOOSE ONE OR NONE" suffix; the UI adds it for exclusive groups. */
  label: string;
  /** true = at most one option in the group may be selected. */
  exclusive: boolean;
  options: Option[];
}

export type Item = Option | Group;

export interface Category {
  id: string;
  title: string;
  /** A one- or two-word label for the phone section jump bar ("Health"). The UI falls back to `title`. */
  shortTitle?: string;
  /** Optional short note under the section header (e.g. the Social Security trust fund date). */
  intro?: string;
  /** Rendered in order; groups appear inline among standalone options. */
  items: Item[];
}

export interface Dataset {
  /** Short dataset id, e.g. "2010" or "2026". */
  id: string;
  /** Marks dummy content; the UI shows a banner. */
  placeholder?: boolean;
  title: string;
  /** The player's task in one sentence, shown first (in bold) under the title. Optional. */
  task?: string;
  intro: string;
  /** e.g. "billions of 2010 dollars". */
  unit: string;
  /** Exactly two target years: [near term, long term]. */
  years: [string, string];
  /** The gap (shortfall) to close in each target year. */
  targets: YearAmounts;
  /** Billions of dollars per waffle box, shared by both grids (docs/03 #4). */
  boxScale: number;
  notes: string[];
  sources: SourceRef[];
  credits?: string;
  categories: Category[];
}
