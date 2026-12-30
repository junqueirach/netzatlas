import { describe, expect, it } from 'vitest';
import { clock, columnsOf, measured, parseSheet } from '../../scripts/lib/swissgrid.ts';
import { areaData, areaOf, weeks } from '../../src/data/measured.ts';

const AREAS = ['AG', 'FR', 'GL', 'GR', 'LU', 'NE', 'SO', 'SG', 'TI', 'TG', 'VS', 'AI, AR', 'BL, BS', 'BE, JU', 'SZ, ZG', 'OW, NW, UR', 'GE, VD', 'SH, ZH'];
const heads = ['', 'Summe endverbrauchte Energie Regelblock Schweiz\nTotal', 'Summe produzierte Energie Regelblock Schweiz\nTotal', 'Summe verbrauchte Energie Regelblock Schweiz\nTotal',
  ...AREAS.flatMap(a => { const w = a.includes(',') ? 'Kantone' : 'Kanton'; return [`Produktion ${w} ${a}\nx`, `Verbrauch ${w} ${a}\nx`]; }), 'Produktion Kantonsübergreifend\nx', 'Verbrauch Kantonsübergreifend\nx', 'Produktion Regelzone CH - Ausländische Gebiete\nx', 'Verbrauch Regelzone CH - Ausländische Gebiete\nx'];
const letters = (c: number) => (c >= 26 ? String.fromCharCode(64 + Math.floor(c / 26)) : '') + String.fromCharCode(65 + (c % 26));
/** A sheet with 1000 kWh made and 2000 kWh used in every area and quarter hour. `off` is added to the national sum. */
function sheet(times: string[], off = 0) {
  const strings = [...heads, ...times], row = (r: number, t: number) => `<row r="${r}"><c r="A${r}" t="s"><v>${heads.length + t}</v></c>${heads.slice(1).map((_, i) => { const c = i + 1; return `<c r="${letters(c)}${r}"><v>${c === 2 ? 20000 + off : c === 3 ? 40000 : c === 1 ? 5 : c % 2 ? 2000 : 1000}</v></c>`; }).join('')}</row>`;
  return parseSheet(`<row r="1">${heads.map((_, c) => (c ? `<c r="${letters(c)}1" t="s"><v>${c}</v></c>` : '')).join('')}</row>${times.map((_, i) => row(i + 3, i)).join('')}`, strings);
}
const day = (d: string, hours: number[]) => hours.flatMap(h => ['00', '15', '30', '45'].map(m => `${d} ${String(h).padStart(2, '0')}:${m}`));
const H = Array.from({ length: 24 }, (_, i) => i);

describe('the Swissgrid workbook', () => {
  it('reads both ways of writing the time', () => { expect(clock('25.10.2026 02:45')).toEqual({ day: '2026-10-25', hour: 2 }); expect(clock(46023)).toEqual({ day: '2026-01-01', hour: 0 }); expect(clock(46023 + 1 / 96)).toEqual({ day: '2026-01-01', hour: 0 }); expect(clock(46023 + 23 / 24)).toEqual({ day: '2026-01-01', hour: 23 }); });
  it('stops when an area is missing, cantons or not', () => { const t = (l: string[]) => new Map(l.map((h, i) => [i, h])); expect(columnsOf(t(heads)).groups).toHaveLength(20); expect(() => columnsOf(t(heads.filter(h => !h.includes('übergreifend'))))).toThrow('changed'); expect(() => columnsOf(t(heads.filter(h => !h.includes('Kanton GL'))))).toThrow('changed'); });
  it('leaves out a last day that is not complete, and stops at a hole before it', () => {
    const whole = day('01.06.2026', H), half = day('02.06.2026', H.slice(0, 10));
    expect([...sheet([...whole, ...half]).days.keys()]).toEqual(['2026-06-01']); expect(() => sheet([...half, ...day('03.06.2026', H)])).toThrow('40 quarter hours');
  });
  it('stops when the areas do not add up to the country', () => { expect(() => sheet(day('01.06.2026', H), 500)).toThrow('add up'); });
  it('keeps 23 and 25 hours at the clock changes, and the average hour stays right', () => {
    const spring = measured([sheet(day('29.03.2026', H.filter(h => h !== 2)))], {}), autumn = measured([sheet(day('25.10.2026', [...H.slice(0, 3), 2, ...H.slice(3)]))], {});
    expect(spring.groups.GL!.use).toEqual([0.18]); expect(autumn.groups.GL!.use).toEqual([0.2]); // 92 and 100 quarter hours of 2000 kWh
    expect(autumn.groups.GL!.dayUse[0]).toEqual(H.map(() => 8)); // MW
  });
  it('finds the area of a canton, sums the country and makes full weeks', () => {
    const f = measured([sheet(Array.from({ length: 16 }, (_, i) => day(`${String(i + 1).padStart(2, '0')}.06.2026`, H)).flat())], {});
    expect(areaOf(f, 'ZH')).toBe('SH-ZH'); expect(areaOf(f, 'GL')).toBe('GL'); expect(areaData(f, null).made[0]).toBeCloseTo(2, 1); expect(weeks(f, f.groups.GL!.use)).toMatchObject({ at: 2, v: [expect.closeTo(0.19, 2), expect.closeTo(0.19, 2)] });
  });
});
