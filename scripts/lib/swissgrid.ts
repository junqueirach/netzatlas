// Reads Swissgrid's yearly workbook "EnergieUebersichtCH": quarter-hour energy in kWh, by canton or group of cantons.
import type { MeasuredFile } from '../../src/data/types.ts';
import { unzip } from './zip.ts';

export interface Year { groups: string[]; /** For each day: 24 hours of kWh for each column. */ days: Map<string, Float64Array[]>; /** Quarter hours in each day: 96, or 92 and 100 at the clock changes. */ quarters: Map<string, number> }
const text = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<');
const column = (letters: string) => { let n = 0; for (const c of letters) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };

/** Swiss clock time, as "01.01.2025 00:15" or as an Excel day number. */
export function clock(v: string | number): { day: string; hour: number } {
  if (typeof v === 'number') { const minutes = Math.round(v * 1440); return { day: new Date((Math.floor(minutes / 1440) - 25569) * 86400e3).toISOString().slice(0, 10), hour: Math.floor((minutes % 1440) / 60) }; }
  const m = /^(\d\d)\.(\d\d)\.(\d{4}) (\d\d):\d\d/.exec(v.trim());
  if (!m) throw new Error(`time not understood: ${v}`);
  return { day: `${m[3]}-${m[2]}-${m[1]}`, hour: +m[4]! };
}
/** Columns are found by their German title, not by position. "X" is production and use that belong to no single canton, "A" the foreign areas inside the control area. */
export function columnsOf(titles: Map<number, string>): { groups: string[]; at: Map<number, [group: number, side: 0 | 1]>; /** Columns of national production and consumption, to check the sum. */ totals: [number, number] } {
  const totals = ['produzierte', 'verbrauchte'].map(w => [...titles].find(([, x]) => x.startsWith(`Summe ${w} Energie Regelblock Schweiz`))?.[0] ?? -1) as [number, number];
  const groups: string[] = [], at = new Map<number, [number, 0 | 1]>();
  for (const [c, title] of titles) {
    const m = /^(Produktion|Verbrauch) (?:Kantone? ([A-Z]{2}(?:, ?[A-Z]{2})*)|(Kantonsübergreifend)|(Regelzone CH))/.exec(title.trim());
    if (!m) continue;
    const id = m[2] ? m[2].split(/, ?/).join('-') : m[3] ? 'X' : 'A';
    if (!groups.includes(id)) groups.push(id);
    at.set(c, [groups.indexOf(id), m[1] === 'Produktion' ? 0 : 1]);
  }
  const cantons = groups.flatMap(g => (g.length > 1 ? g.split('-') : []));
  if (new Set(cantons).size !== 26 || cantons.length !== 26 || !groups.includes('X') || !groups.includes('A') || at.size !== groups.length * 2 || totals.includes(-1)) throw new Error(`the workbook has changed: ${groups.join(' ')}`);
  return { groups, at, totals };
}
/** 96, or 92 and 100 on the last Sundays of March and October. */
export function quartersOf(day: string): number {
  const d = new Date(`${day}T00:00:00Z`), lastSunday = d.getUTCDay() === 0 && d.getUTCDate() > 24;
  return lastSunday && d.getUTCMonth() === 2 ? 92 : lastSunday && d.getUTCMonth() === 9 ? 100 : 96;
}
export function parseSheet(sheet: string, strings: string[]): Year {
  const titles = new Map<number, string>(), first = /<row r="1"[\s\S]*?<\/row>/.exec(sheet)?.[0] ?? '';
  for (const m of first.matchAll(/<c r="([A-Z]+)1"([^>]*)>(?:<f[\s\S]*?<\/f>)?<v>([^<]*)<\/v>/g)) titles.set(column(m[1]!), / t="s"/.test(m[2]!) ? strings[+m[3]!] ?? '' : m[3]!);
  const { groups, at, totals } = columnsOf(titles), days = new Map<string, Float64Array[]>(), quarters = new Map<string, number>(), national = new Map<string, [number, number]>();
  // Time stamps are Swiss clock time at the start of the quarter hour. In October the hour from 2 to 3 comes twice, in March it is missing.
  // Until 2025 they are texts, from 2026 numbers.
  const cell = /<c r="([A-Z]+)(\d+)"([^>]*)>(?:<f[^>]*>[^<]*<\/f>|<f[^>]*\/>)?<v>([^<]*)<\/v>/g;
  let sum: [number, number] = [0, 0], row = 0, hours: Float64Array[] | null = null, hour = 0, today = '';
  for (let m = cell.exec(sheet); m; m = cell.exec(sheet)) {
    const r = +m[2]!; if (r < 3) continue;
    if (m[1] === 'A') {
      const time = / t="s"/.test(m[3]!) ? clock(strings[+m[4]!] ?? '') : clock(+m[4]!), day = time.day;
      row = r; hour = time.hour;
      hours = days.get(day) ?? null; if (!hours) { hours = Array.from({ length: at.size }, () => new Float64Array(24)); days.set(day, hours); national.set(day, [0, 0]); }
      today = day; sum = national.get(day)!;
      continue;
    }
    const k = column(m[1]!), side = totals.indexOf(k), c = at.get(k); if ((!c && side < 0) || !hours) continue;
    if (r !== row) throw new Error(`row ${r} has no time`);
    // Only quarter hours with a national consumption count: rows are prepared before their figures.
    if (side === 1 && +m[4]! > 0) quarters.set(today, (quarters.get(today) ?? 0) + 1);
    if (side >= 0) sum[side]! += +m[4]!; else hours[c![0] * 2 + c![1]]![hour]! += +m[4]!;
  }
  for (const [d, h] of days) if (h.every(x => x.every(v => v === 0))) { days.delete(d); quarters.delete(d); } // rows prepared for the rest of the year
  // The newest day may be half filled: it waits for the next file. A hole earlier on stops the job.
  const names = [...days.keys()].sort();
  for (const d of names) if (quarters.get(d) !== quartersOf(d)) { if (d !== names.at(-1)) throw new Error(`${d} has ${quarters.get(d) ?? 0} quarter hours`); days.delete(d); quarters.delete(d); }
  for (const [d, h] of days) for (const side of [0, 1] as const) { const areas = groups.reduce((s, _, g) => s + h[g * 2 + side]!.reduce((a, v) => a + v, 0), 0), all = national.get(d)![side]; if (Math.abs(areas - all) > 1 + all * 1e-6) throw new Error(`${d}: the areas add up to ${areas.toFixed(0)} kWh, the country is ${all.toFixed(0)}`); }
  return { groups, days, quarters };
}
export function readWorkbook(zip: Buffer): Year {
  const files = unzip(zip), strings = [...(files.get('sharedStrings.xml')?.toString('utf8') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => text(m[1]!));
  const sheet = [...files].filter(([n]) => /^sheet\d+\.xml$/.test(n)).sort((a, b) => b[1].length - a[1].length)[0];
  if (!sheet) throw new Error('no sheet in the workbook');
  return parseSheet(sheet[1].toString('utf8'), strings);
}
/** Days in GWh for all years given, and the average day of each of the last twelve months in MW. */
export function measured(years: Year[], from: Record<string, string>): MeasuredFile {
  const groups = years[0]!.groups, days = new Map(years.flatMap(y => { if (y.groups.join() !== groups.join()) throw new Error('groups differ between the years'); return [...y.days]; }).sort((a, b) => (a[0] < b[0] ? -1 : 1))), names = [...days.keys()];
  const start = names[0]!, dataTo = names.at(-1)!;
  if ((Date.parse(dataTo) - Date.parse(start)) / 86400e3 + 1 !== names.length) throw new Error('days are missing');
  const daily = (k: number) => names.map(d => Math.round(days.get(d)![k]!.reduce((s, v) => s + v, 0) / 1e4) / 100);
  const months = [...new Set(names.map(d => d.slice(0, 7)))].slice(-12);
  // An hour of the average day is the energy of that hour divided by how often it came: at the clock changes once less or once more.
  const quarters = new Map(years.flatMap(y => [...y.quarters]));
  const times = (list: string[], h: number) => list.length + (h === 2 ? list.reduce((s, d) => s + (quarters.get(d)! - 96) / 4, 0) : 0);
  const typical = (k: number) => months.map(m => { const list = names.filter(d => d.startsWith(m)); return Array.from({ length: 24 }, (_, h) => Math.round(list.reduce((s, d) => s + days.get(d)![k]![h]!, 0) / 1000 / times(list, h))); });
  return { dataTo, start, from, months, groups: Object.fromEntries(groups.map((g, i) => [g, { made: daily(i * 2), use: daily(i * 2 + 1), dayMade: typical(i * 2), dayUse: typical(i * 2 + 1) }])) };
}
