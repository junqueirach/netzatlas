import { describe, expect, it } from 'vitest';
import { extremes, inYear, levelOn, standing, weekly, yearView } from '../../src/data/lakes.ts';
import { dayName, dayNumber } from '../../src/data/parse.ts';
import type { LakesFile } from '../../src/data/types.ts';

/** Weekly Sundays from 2 Jan 2000; `level` gives GWh out of 100 for Valais, the rest stand at 50. */
function make(to: string, level: (day: string) => number): LakesFile {
  const days: string[] = []; for (let d = dayNumber('2000-01-02'); d <= dayNumber(to); d += 7) days.push(dayName(d));
  const flat = (v: number) => days.map(() => v);
  return { dataTo: days.at(-1)!, days, stored: { VS: days.map(level), GR: flat(50), TI: flat(50), REST: flat(50) }, max: { VS: flat(100), GR: flat(100), TI: flat(100), REST: flat(100) } };
}
describe('lakes', () => {
  it('interpolates between Sundays and does not go past the last one', () => {
    const f = make('2000-01-16', d => ({ '2000-01-02': 70, '2000-01-09': 63, '2000-01-16': 56 })[d]!);
    expect(levelOn(f, dayNumber('2000-01-02'), ['VS'])).toBe(70);
    expect(levelOn(f, dayNumber('2000-01-05'), ['VS'])).toBeCloseTo(67);
    expect(levelOn(f, dayNumber('2000-01-17'), ['VS'])).toBeNull();
    expect(levelOn(f, dayNumber('2000-01-01'), ['VS'])).toBeNull();
  });
  it('ranks the latest level among earlier years only', () => {
    const f = make('2010-12-26', d => Number(d.slice(0, 4)) - 1980), s = standing(f, ['VS'])!;
    expect(s).toMatchObject({ from: 2000, to: 2009, n: 10, lower: 10 }); expect(s.median).toBeCloseTo(24.5, 0);
    expect(standing(make('2010-12-26', d => (d.startsWith('2010') ? 5 : 50)), ['VS'])!.lower).toBe(0);
  });
  it('gives the range of earlier years, and nothing for weeks still to come', () => {
    const v = yearView(make('2010-06-27', d => Number(d.slice(0, 4)) - 1980), 2009, ['VS']);
    expect(v.days[0]).toBe('2010-01-03'); expect(v.days).toHaveLength(52);
    expect([v.lo[10], v.hi[10], v.other[10], v.now[10]]).toEqual([20, 29, 29, 30]); expect(v.now.at(-1)).toBeNull(); expect(v.hi.at(-1)).not.toBeNull();
  });
  it('measures the weekly change and the way down from the high', () => {
    const f = make('2001-01-28', d => (d === '2001-01-14' ? 80 : d === '2001-01-28' ? 60 : 70));
    expect(weekly(f, 2, ['VS']).map(w => w.v)).toEqual([-10, -10]); expect(extremes(f, ['VS'])).toMatchObject({ low: { v: 60 }, high: { day: '2001-01-14', v: 80, since: -20 } });
  });
  it('moves 29 February to 1 March in other years', () => expect(dayName(inYear(dayNumber('2024-02-29'), 2023))).toBe('2023-03-01'));
});
