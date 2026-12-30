import { dayName, dayNumber } from './parse.ts';
import { BORDERS, type Border, type DaysFile, type MonthsFile, type Series } from './types.ts';

/** Net imports of each winter half-year, October to March, GWh. Only winters with all six months. Positive is import. */
export function winters(m: MonthsFile): { year: number; net: number; final: boolean }[] {
  const at = new Map(m.months.map((k, i) => [k, i])), out: { year: number; net: number; final: boolean }[] = [];
  for (let y = Number(m.months[0]!.slice(0, 4)); y <= Number(m.dataTo.slice(0, 4)); y++) {
    let net = 0, final = true, n = 0;
    for (const k of [`${y}-10`, `${y}-11`, `${y}-12`, `${y + 1}-01`, `${y + 1}-02`, `${y + 1}-03`]) {
      const i = at.get(k), into = i === undefined ? null : m.imports[i], exp = i === undefined ? null : m.exports[i];
      if (into == null || exp == null) break;
      net += into - exp; final &&= m.final[i!]!; n++;
    }
    if (n === 6) out.push({ year: y, net, final });
  }
  return out;
}
/** Mean of each calendar month over the last `years` complete years, GWh: what Switzerland is short of or has over. */
export function monthProfile(m: MonthsFile, years: number): { net: number[]; from: number; to: number } | null {
  const full = [...new Set(m.months.map(k => k.slice(0, 4)))].filter(y => m.months.filter((k, i) => k.startsWith(y) && m.imports[i] != null && m.exports[i] != null).length === 12).slice(-years);
  if (!full.length) return null;
  const net = Array.from({ length: 12 }, (_, k) => full.reduce((s, y) => { const i = m.months.indexOf(`${y}-${String(k + 1).padStart(2, '0')}`); return s + (m.imports[i] ?? NaN) - (m.exports[i] ?? NaN); }, 0) / full.length);
  return net.some(Number.isNaN) ? null : { net, from: Number(full[0]), to: Number(full.at(-1)) };
}
/** Sum by border from 1 October of `year` to 31 March, or to the last day with data. */
export function winterBorders(f: DaysFile, year: number): { by: Record<Border, number>; to: string; whole: boolean } | null {
  const a = dayNumber(`${year}-10-01`) - dayNumber(f.start), last = dayNumber(`${year + 1}-03-31`) - dayNumber(f.start), b = Math.min(last, f.net.length - 1);
  if (a < 0 || b < a) return null;
  const by = {} as Record<Border, number>;
  for (const k of BORDERS) { let s = 0; for (let i = a; i <= b; i++) { const v = f.flows[k][i]; if (v == null) return null; s += v; } by[k] = s; }
  return { by, to: dayName(b + dayNumber(f.start)), whole: b === last };
}
/** Moving mean over `n` days, blank until there are enough. */
export const smooth = (s: Series, n: number): Series => s.map((_, i) => { if (i < n - 1) return null; let sum = 0; for (let k = i - n + 1; k <= i; k++) { const v = s[k]; if (v == null) return null; sum += v; } return sum / n; });
/** Values of the same days in earlier years, lowest and highest, for "is this unusual?". Within `reach` days of the date. */
export function sameSeason(s: Series, start: string, i: number, reach = 7): { lo: number; mid: number; hi: number; years: number } | null {
  const day = new Date(dayNumber(start) * 86400e3 + i * 86400e3), all: number[] = []; let years = 0;
  for (let back = 1; back <= 5; back++) {
    const c = Math.round(Date.UTC(day.getUTCFullYear() - back, day.getUTCMonth(), day.getUTCDate()) / 86400e3) - dayNumber(start);
    if (c - reach < 0) break;
    years++;
    for (let k = c - reach; k <= c + reach; k++) { const v = s[k]; if (v != null) all.push(v); }
  }
  if (years < 3) return null;
  all.sort((a, b) => a - b);
  const q = (p: number) => all[Math.round(p * (all.length - 1))]!;
  return { lo: q(0.1), mid: q(0.5), hi: q(0.9), years };
}
