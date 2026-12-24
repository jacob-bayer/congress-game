import { describe, expect, it } from 'vitest';
import { axisTicks, boxPaths, columnX, fillPaths, gridGeometry } from './waffle';

describe('waffle geometry (docs/01 §2.2)', () => {
  it('2015: 418 boxes = 27 full columns + 1 partial column of 13', () => {
    const g = gridGeometry(418);
    expect(g.columns).toBe(28);
    expect(418 - 27 * 15).toBe(13);
    expect(g.height).toBe(89);
    expect(g.width).toBe(27 * 6 + 2 + 5); // 27 pitches, a 1-unit gap after columns 10 and 20, one box
  });

  it('2030: 1,345 boxes = 89 full columns + 1 partial column of 10', () => {
    const g = gridGeometry(1345);
    expect(g.columns).toBe(90);
    expect(1345 - 89 * 15).toBe(10);
  });

  it('adds a 1-unit gap every 10 columns', () => {
    expect([columnX(0), columnX(9), columnX(10), columnX(19), columnX(20)]).toEqual([0, 54, 61, 115, 122]);
  });

  it('fills column by column, top to bottom', () => {
    const paths = boxPaths(17);
    expect(paths[0]).toBe('M0 0h5v5h-5z');
    expect(paths[14]).toBe('M0 84h5v5h-5z');
    expect(paths[15]).toBe('M6 0h5v5h-5z');
  });

  it('splits paths into contiguous tax, spending and empty runs', () => {
    const paths = boxPaths(5);
    const fills = fillPaths(paths, { total: 5, tax: 1, spending: 2, empty: 2 });
    expect(fills.tax).toBe(paths[0]);
    expect(fills.spending).toBe(paths[1]! + paths[2]!);
    expect(fills.empty).toBe(paths[3]! + paths[4]!);
  });

  it('labels the axis like the original: Billions, 150, 300 … 1,200', () => {
    expect(axisTicks(gridGeometry(418), 1).map((t) => t.value)).toEqual([null, 150, 300]);
    expect(axisTicks(gridGeometry(1345), 1).map((t) => t.value)).toEqual([null, 150, 300, 450, 600, 750, 900, 1050, 1200]);
    expect(axisTicks(gridGeometry(640), 5).map((t) => t.value)).toEqual([null, 750, 1500, 2250, 3000]);
  });
});
