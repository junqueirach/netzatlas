import type { Area, MeasuredFile } from './types.ts';

/** Id of the area a canton is reported in: "ZH" is in "SH-ZH". */
export const areaOf = (f: MeasuredFile, canton: string): string | null => Object.keys(f.groups).find(g => g.split('-').includes(canton)) ?? null;
/** One area, or everything in the control area, cantons or not. */
export function areaData(f: MeasuredFile, id: string | null): Area {
  if (id) return f.groups[id]!;
  const all = Object.values(f.groups), days = (k: 'made' | 'use') => all[0]![k].map((_, i) => all.reduce((s, a) => s + a[k][i]!, 0)), hours = (k: 'dayMade' | 'dayUse') => all[0]![k].map((m, i) => m.map((_, h) => all.reduce((s, a) => s + a[k][i]![h]!, 0)));
  return { made: days('made'), use: days('use'), dayMade: hours('dayMade'), dayUse: hours('dayUse') };
}
const place = (f: MeasuredFile, day: string) => Math.round((Date.parse(day) - Date.parse(f.start)) / 86400e3);
/** First day of the last twelve months, as a position in the daily series. */
export const yearFrom = (f: MeasuredFile): number => place(f, `${f.months[0]}-01`);
export const yearSum = (f: MeasuredFile, s: number[]): number => s.slice(yearFrom(f)).reduce((a, v) => a + v, 0);
/** Mean of each full week, counted back from the last day. `at` is the position of the first day of the first week. */
export function weeks(f: MeasuredFile, s: number[]): { at: number; v: number[] } {
  const n = Math.floor((s.length - yearFrom(f)) / 7), at = s.length - 7 * n;
  return { at, v: Array.from({ length: n }, (_, k) => s.slice(at + 7 * k, at + 7 * k + 7).reduce((a, x) => a + x, 0) / 7) };
}
