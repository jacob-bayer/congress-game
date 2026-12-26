import { describe, expect, it } from 'vitest';
import type { YearTotals } from '../engine';
import { compactStatus, gridHeadline, gridLabel } from './scoreboard';

/** One year's totals the way computeTotals builds them, from tax, spending and added amounts. */
function year(target: number, tax: number, spending: number, added = 0): YearTotals {
  const saved = tax + spending - added;
  return {
    year: '2030',
    target,
    saved,
    tax,
    spending,
    added,
    remaining: Math.max(0, target - saved),
    surplus: Math.max(0, saved - target),
    closed: saved >= target,
    shareOfGap: saved / target,
  };
}

describe('gridHeadline: the title and subtitle over each grid', () => {
  it('starts with the projected shortfall and nothing saved', () => {
    expect(gridHeadline(year(790, 0, 0))).toEqual({ title: 'Projected 2030 shortfall: $790 billion', sub: 'Nothing saved yet' });
  });

  it('counts down what is left to close', () => {
    expect(gridHeadline(year(790, 0, 330)).sub).toBe('$460 billion left to close');
  });

  it('says what choices that add to the deficit do to what is left', () => {
    expect(gridHeadline(year(790, 0, 205, 38)).sub).toBe('$623 billion left to close, counting $38 billion your choices add to the deficit');
    // The added amount can be larger than what's left; "counting" stays true.
    expect(gridHeadline(year(790, 300, 450, 50)).sub).toBe('$90 billion left to close, counting $50 billion your choices add to the deficit');
    // Costs alone: nothing saved, and more than the shortfall left.
    expect(gridHeadline(year(790, 0, 0, 45)).sub).toBe('$835 billion left to close, counting $45 billion your choices add to the deficit');
  });

  it('says how far past the target a plan goes (never "surplus": the plan still runs a deficit), or an exact close', () => {
    expect(gridHeadline(year(790, 400, 500))).toEqual({ title: '2030: $110 billion past the target', sub: 'Gap of $790 billion closed' });
    expect(gridHeadline(year(790, 390, 400))).toEqual({ title: '2030 gap closed', sub: 'Saved exactly $790 billion' });
  });
});

describe('gridLabel: what a screen reader hears for a grid', () => {
  it('names both kinds and any added cost', () => {
    expect(gridLabel(year(790, 0, 205, 38))).toBe(
      '2030: $167 billion saved toward the $790 billion shortfall ($0 billion from tax increases and $205 billion from spending cuts, minus $38 billion your choices add to the deficit). $623 billion left.',
    );
  });

  it('says how far past the target a closed year goes', () => {
    expect(gridLabel(year(790, 400, 500))).toBe('2030: gap closed, $110 billion past the target. $900 billion saved ($400 billion from tax increases and $500 billion from spending cuts).');
    expect(gridLabel(year(790, 390, 400))).toBe('2030: gap closed. $790 billion saved ($390 billion from tax increases and $400 billion from spending cuts).');
  });
});

describe('compactStatus: each year in the compact bar', () => {
  it('says what is left, how far past the target, or closed', () => {
    expect(compactStatus(year(790, 0, 330))).toBe('$460B left');
    expect(compactStatus(year(790, 400, 401))).toBe('+$11B past target');
    expect(compactStatus(year(790, 390, 400))).toBe('Closed');
  });
});
