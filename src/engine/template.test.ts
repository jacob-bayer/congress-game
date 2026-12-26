import { describe, expect, it } from 'vitest';
import { fillTemplate, joinList, placeholders } from './template';

describe('template', () => {
  it('finds {name} and {name.form} placeholders, letters only', () => {
    expect(placeholders('{a} and {party.short}, not {1}, {a_b} or {x.y.z}')).toEqual([{ name: 'a' }, { name: 'party', form: 'short' }]);
  });

  it('fills what the lookup knows and leaves the rest as written', () => {
    const lookup = (name: string, form?: string) => (name === 'count' ? '1,234' : name === 'party' && form !== 'foo' ? `P(${form ?? ''})` : undefined);
    expect(fillTemplate('{count} more; {party} {party.short} {party.foo} {other} {{count}}', lookup)).toBe('1,234 more; P() P(short) {party.foo} {other} {1,234}');
  });

  it('does not read $ patterns in the filled value', () => {
    expect(fillTemplate('{a}', () => '$& $1')).toBe('$& $1');
  });

  it('joins lists as "A", "A and B", "A, B and C"', () => {
    expect([[], ['A'], ['A', 'B'], ['A', 'B', 'C'], ['A', 'B', 'C', 'D']].map(joinList)).toEqual(['', 'A', 'A and B', 'A, B and C', 'A, B, C and D']);
  });
});
