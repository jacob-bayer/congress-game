import { describe, expect, it } from 'vitest';
import { formatBillions, formatBillionsShort, formatNumber } from './format';

describe('format', () => {
  it('formats billions like the original', () => {
    expect(formatBillions(17)).toBe('$17 billion');
    expect(formatBillions(1345)).toBe('$1,345 billion');
    expect(formatBillions(0)).toBe('$0 billion');
  });

  it('keeps one decimal for fractional amounts and drops float noise', () => {
    expect(formatBillions(2.5)).toBe('$2.5 billion');
    expect(formatBillions(0.1 + 0.2)).toBe('$0.3 billion');
    expect(formatBillions(112.49999999)).toBe('$112.5 billion');
  });

  it('uses a real minus sign for negatives', () => {
    expect(formatBillions(-5)).toBe('−$5 billion');
    expect(formatBillionsShort(-1200)).toBe('−$1,200B');
  });

  it('has a compact form and plain numbers for axes', () => {
    expect(formatBillionsShort(1328)).toBe('$1,328B');
    expect(formatNumber(1050)).toBe('1,050');
  });
});
