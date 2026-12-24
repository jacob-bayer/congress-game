/**
 * Waffle-grid geometry, matching the original (docs/01 §2.2): 5×5 boxes on a 6-unit pitch, 15 rows,
 * filled column by column (top to bottom, then left to right), with an extra 1-unit gap every 10
 * columns. Units are CSS pixels at full size; the SVG scales them. Pure: no DOM access.
 */
import type { BoxCounts } from '../engine';

export const ROWS = 15;
export const BOX = 5;
export const PITCH = 6;
export const BLOCK_COLUMNS = 10;
const BLOCK_GAP = 1;

export const columnX = (col: number) => col * PITCH + Math.floor(col / BLOCK_COLUMNS) * BLOCK_GAP;

export interface GridGeometry {
  boxes: number;
  columns: number;
  width: number;
  height: number;
}

export function gridGeometry(boxes: number): GridGeometry {
  const columns = Math.max(1, Math.ceil(boxes / ROWS));
  return { boxes, columns, width: columnX(columns - 1) + BOX, height: ROWS * PITCH - (PITCH - BOX) };
}

/** One closed subpath per box, in fill order. */
export function boxPaths(boxes: number): string[] {
  const paths: string[] = [];
  for (let i = 0; i < boxes; i++) {
    const col = Math.floor(i / ROWS);
    const row = i % ROWS;
    paths.push(`M${columnX(col)} ${row * PITCH}h${BOX}v${BOX}h-${BOX}z`);
  }
  return paths;
}

/**
 * Path data for the three fills. Tax boxes come first, then spending, then empty, which keeps each
 * color in one contiguous run (and puts them in the same order as the split readout).
 */
export function fillPaths(paths: string[], counts: BoxCounts) {
  const taxEnd = counts.tax;
  const spendingEnd = counts.tax + counts.spending;
  return {
    tax: paths.slice(0, taxEnd).join(''),
    spending: paths.slice(taxEnd, spendingEnd).join(''),
    empty: paths.slice(spendingEnd).join(''),
  };
}

export interface AxisTick {
  /** Offset from the grid's left edge, in grid units. */
  x: number;
  /** Dollar value at the tick (billions), or null for the "Billions" origin label. */
  value: number | null;
}

/** "Billions" at the origin, then a tick every 10 columns (150 boxes), like the original. */
export function axisTicks(geometry: GridGeometry, scale: number): AxisTick[] {
  const ticks: AxisTick[] = [{ x: 0, value: null }];
  for (let col = BLOCK_COLUMNS; col < geometry.columns; col += BLOCK_COLUMNS) {
    ticks.push({ x: columnX(col) - 1, value: col * ROWS * scale });
  }
  return ticks;
}
