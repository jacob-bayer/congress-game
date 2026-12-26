/**
 * Seat chart geometry (code review test gap 7): every seat is drawn once, and the threshold's
 * stepped line has exactly `threshold` seats before it, in both row layouts. Synthetic chambers.
 */
import { describe, expect, it } from 'vitest';
import type { ChamberSeatsDisplay } from './display';
import { seatLayout, seatRows } from './seat-chart';

const chamber = (size: number, seats: [string, number, string][], vacancies: number, threshold: number): ChamberSeatsDisplay => ({
  name: 'Chamber',
  size,
  groups: seats.map(([party, n, standing]) => ({ label: party, party, seats: n, standing, standingLabel: standing })),
  vacancies,
  threshold,
  thresholdLabel: `${threshold} needed`,
});

/** Seats before the step: left of its last vertical segment, or left of its first one and above its corner. */
function seatsBefore(step: string, seats: { cx: number; cy: number }[]): number {
  const corner = /^M([\d.]+) -3V([\d.]+)H([\d.]+)V/.exec(step);
  if (corner) {
    const [right, row, left] = corner.slice(1).map(Number) as [number, number, number];
    return seats.filter((s) => s.cx < left || (s.cx < right && s.cy < row)).length;
  }
  const straight = Number(/^M([\d.]+) -3V/.exec(step)![1]);
  return seats.filter((s) => s.cx < straight).length;
}

describe('seatLayout', () => {
  const cases: [string, ChamberSeatsDisplay][] = [
    ['a large chamber with vacancies', chamber(435, [['D', 230, 'supports'], ['R', 203, 'opposed']], 2, 217)],
    ['the same, threshold in the second group', chamber(435, [['D', 200, 'divided'], ['R', 235, 'offset']], 0, 290)],
    ['a small chamber, independents beside their caucus', chamber(100, [['D', 45, 'supports'], ['I', 2, 'supports'], ['R', 53, 'ruled-out']], 0, 60)],
    ['a small chamber, simple majority', chamber(100, [['R', 52, 'supports'], ['D', 48, 'opposed']], 0, 51)],
    ['a threshold on the last row of a column', chamber(100, [['R', 52, 'supports'], ['D', 48, 'opposed']], 0, 50)],
  ];

  it.each(cases)('%s: draws every seat once and puts the step after exactly the threshold', (_, d) => {
    const rows = seatRows(d.size);
    const layout = seatLayout(d, rows);
    const seats = layout.groups.flatMap((g) => g.seats);
    expect(seats).toHaveLength(d.size);
    expect(new Set(seats.map((s) => `${s.cx},${s.cy}`)).size).toBe(d.size);
    expect(layout.groups.map((g) => g.seats.length)).toEqual([...d.groups.map((g) => g.seats), ...(d.vacancies ? [d.vacancies] : [])]);
    expect(layout.step).not.toBeNull();
    expect(seatsBefore(layout.step!, seats)).toBe(d.threshold);
    for (const s of seats) {
      expect(s.cx).toBeLessThan(layout.width);
      expect(s.cy).toBeLessThan(layout.height);
    }
  });

  it('uses 15 rows for a large chamber and 5 for a small one', () => {
    expect(seatRows(435)).toBe(15);
    expect(seatRows(100)).toBe(5);
    const layout = seatLayout(chamber(100, [['R', 52, 'supports'], ['D', 48, 'opposed']], 0, 51), 5);
    expect(Math.max(...layout.groups.flatMap((g) => g.seats.map((s) => s.cy)))).toBeLessThan(5 * 11);
  });

  it('starts each group in a new column, and vacant seats have no party', () => {
    const layout = seatLayout(chamber(435, [['D', 230, 'supports'], ['R', 203, 'opposed']], 2, 217), 15);
    const [d, r, vacant] = layout.groups;
    expect(Math.min(...r!.seats.map((s) => s.cx))).toBeGreaterThan(Math.max(...d!.seats.map((s) => s.cx)));
    expect(r!.seats[0]!.cy).toBe(d!.seats[0]!.cy);
    expect(vacant).toMatchObject({ shape: 'vacant' });
    expect(vacant).not.toHaveProperty('party');
  });

  it('draws no step when the chamber has fewer seats than the threshold', () => {
    expect(seatLayout(chamber(10, [['D', 10, 'supports']], 0, 11), 5).step).toBeNull();
  });
});
