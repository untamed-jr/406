import { describe, expect, it } from 'vitest';
import { formatYears, wallOrder } from '../../src/lib/past-masters';

describe('the Past Masters wall', () => {
  it('lists Past Masters by the year they first served, then by name', () => {
    const order = wallOrder([
      { name: 'C. Third', years: [1990] },
      { name: 'B. Second', years: [1987, 2001] },
      { name: 'A. First', years: [1990] },
    ]).map((m) => m.name);
    expect(order).toEqual(['B. Second', 'A. First', 'C. Third']);
  });

  it('does not reorder the list it is given', () => {
    const masters = [
      { name: 'B', years: [2000] },
      { name: 'A', years: [1990] },
    ];
    wallOrder(masters);
    expect(masters.map((m) => m.name)).toEqual(['B', 'A']);
  });

  it('writes the years of service in plain English', () => {
    expect(formatYears([1987])).toBe('1987');
    expect(formatYears([2001, 1987])).toBe('1987 and 2001');
    expect(formatYears([1987, 1995, 2003])).toBe('1987, 1995 and 2003');
  });
});
