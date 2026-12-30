import { dayName, dayNumber, fill } from './parse.ts';
import { LAKES, type Lake, type LakesFile, type Series } from './types.ts';

/** Level in % at the end of a day. Between two weekly readings it is interpolated, so that years are compared on the same calendar day. */
export function levelOn(f: LakesFile, day: number, lakes: readonly Lake[] = LAKES): number | null {
  const at = f.days.findLastIndex(d => dayNumber(d) <= day);
  if (at < 0) return null;
  const a = dayNumber(f.days[at]!), va = fill(f, at, lakes);
  if (a === day) return va;
  const next = f.days[at + 1];
  if (!next) return null;
  const b = dayNumber(next), vb = fill(f, at + 1, lakes);
  return va === null || vb === null || b - a > 14 ? null : va + ((vb - va) * (day - a)) / (b - a);
}
/** The same calendar day in another year. 29 February becomes 1 March. */
export const inYear = (day: number, y: number): number => { const d = new Date(day * 86400e3); return Date.UTC(y, d.getUTCMonth(), d.getUTCDate()) / 86400e3; };
const yearOf = (day: string) => Number(day.slice(0, 4));
const middle = (v: number[]) => { const s = [...v].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2; };

export interface Standing { from: number; to: number; n: number; lower: number; median: number }
/** Where the latest level stands among the same calendar day of all earlier years. */
export function standing(f: LakesFile, lakes: readonly Lake[] = LAKES): Standing | null {
  const now = fill(f, f.days.length - 1, lakes), day = dayNumber(f.dataTo), to = yearOf(f.dataTo) - 1, years: [number, number][] = [];
  for (let y = yearOf(f.days[0]!); y <= to; y++) { const v = levelOn(f, inYear(day, y), lakes); if (v !== null) years.push([y, v]); }
  if (now === null || years.length < 5) return null;
  const v = years.map(e => e[1]);
  return { from: years[0]![0], to: years.at(-1)![0], n: v.length, lower: v.filter(x => x < now).length, median: middle(v) };
}
export interface YearView { days: string[]; now: Series; other: Series; lo: Series; hi: Series; median: Series }
/** One point a week through the calendar year of the latest reading, with the range of all earlier years. */
export function yearView(f: LakesFile, other: number, lakes: readonly Lake[] = LAKES): YearView {
  const year = yearOf(f.dataTo), first = yearOf(f.days[0]!), out: YearView = { days: [], now: [], other: [], lo: [], hi: [], median: [] };
  let day = dayNumber(f.days.find(d => yearOf(d) === year)!);
  for (; yearOf(dayName(day)) === year; day += 7) {
    const past: number[] = [];
    for (let y = first; y < year; y++) { const v = levelOn(f, inYear(day, y), lakes); if (v !== null) past.push(v); }
    out.days.push(dayName(day)); out.now.push(levelOn(f, day, lakes)); out.other.push(levelOn(f, inYear(day, other), lakes));
    out.lo.push(past.length ? Math.min(...past) : null); out.hi.push(past.length ? Math.max(...past) : null); out.median.push(past.length ? middle(past) : null);
  }
  return out;
}
const energy = (f: LakesFile, i: number, lakes: readonly Lake[]) => lakes.reduce<number | null>((s, l) => { const v = f.stored[l][i]; return s === null || v == null ? null : s + v; }, 0);
/** Change of the stored energy from one Sunday to the next, in GWh. */
export function weekly(f: LakesFile, weeks: number, lakes: readonly Lake[] = LAKES): { day: string; v: number }[] {
  const out: { day: string; v: number }[] = [];
  for (let i = Math.max(1, f.days.length - weeks); i < f.days.length; i++) { const a = energy(f, i - 1, lakes), b = energy(f, i, lakes); if (a !== null && b !== null && dayNumber(f.days[i]!) - dayNumber(f.days[i - 1]!) === 7) out.push({ day: f.days[i]!, v: b - a }); }
  return out;
}
/** Lowest and highest reading of the last 53 Sundays. */
export function extremes(f: LakesFile, lakes: readonly Lake[] = LAKES): { low: { day: string; v: number }; high: { day: string; v: number; since: number } } | null {
  const last = f.days.length - 1; let low = -1, high = -1;
  for (let i = Math.max(0, last - 52); i <= last; i++) { const v = fill(f, i, lakes); if (v === null) continue; if (low < 0 || v < fill(f, low, lakes)!) low = i; if (high < 0 || v > fill(f, high, lakes)!) high = i; }
  return low < 0 ? null : { low: { day: f.days[low]!, v: fill(f, low, lakes)! }, high: { day: f.days[high]!, v: fill(f, high, lakes)!, since: energy(f, last, lakes)! - energy(f, high, lakes)! } };
}
