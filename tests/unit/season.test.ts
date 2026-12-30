import { describe, expect, it } from 'vitest';
import { monthProfile, sameSeason, smooth, winters } from '../../src/data/season.ts';
import type { MonthsFile } from '../../src/data/types.ts';

const months = Array.from({ length: 24 }, (_, i) => `${2024 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`);
const flat = (v: number) => months.map(() => v);
const winter = (k: string) => [10, 11, 12, 1, 2, 3].includes(Number(k.slice(5)));
const m: MonthsFile = { dataTo: '2025-12', months, final: months.map(k => k < '2025-01'), production: flat(5000), consumption: flat(5000), pumping: flat(300), imports: months.map(k => (winter(k) ? 300 : 0)), exports: months.map(k => (winter(k) ? 100 : 250)) };

describe('seasons', () => {
  it('counts only winters with all six months, across the new year', () => { expect(winters(m)).toEqual([{ year: 2024, net: 1200, final: false }]); });
  it('averages each month over whole years, import positive', () => { const p = monthProfile(m, 5)!; expect([p.net[0], p.net[6], p.from, p.to]).toEqual([200, -250, 2024, 2025]); });
  it('does not bridge a gap', () => { expect(smooth([1, 2, null, 4, 5, 6], 2)).toEqual([null, 1.5, null, null, 4.5, 5.5]); });
  it('needs three earlier years for a usual range', () => {
    const s = Array.from({ length: 1500 }, () => 10);
    expect(sameSeason(s, '2020-01-01', 400)).toBeNull();
    expect(sameSeason(s, '2020-01-01', 1400)).toMatchObject({ lo: 10, hi: 10, years: 3 });
  });
});
