/** Small JSON-shape checks shared by the dataset, facts, content and manifest validators. */

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
export const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Lowercase letters, digits and hyphens; must start with a letter or digit. Keeps share links clean. */
export const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
/** A fiscal year key, e.g. "2030". */
export const YEAR_PATTERN = /^\d{4}$/;
/** "2026", "2026-12" or "2026-12-10". */
export const DATE_PATTERN = /^\d{4}(-\d{2}(-\d{2})?)?$/;
/** A full date only: "2026-12-10". */
export const FULL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Collects every problem instead of stopping at the first, so editors get one complete report. */
export class Problems {
  readonly list: string[] = [];
  add(message: string) {
    this.list.push(message);
  }
  get ok() {
    return this.list.length === 0;
  }
}
