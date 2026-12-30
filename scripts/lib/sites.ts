// Substations from the federal data set of installations above 36 kV. It gives neither their voltage nor the lines they join,
// so both are read from the lines that end close by.
export type Net = 'public' | 'rail';
export interface Station { name: string | null; owner: string | null; net: Net; /** LV95, metres. */ e: number; n: number }
export interface End { e: number; n: number; kv: number; net: Net; name: string | null }
export interface Site { names: string[]; owners: string[]; net: Net; e: number; n: number; kv: number[]; lines: string[] }
/** Entries closer than this are one site: several owners, or a yard for each voltage. */
export const SAME_SITE_M = 200;
/** A line that ends this close to a station is taken to join it. */
export const REACH_M = 150;

const unique = (list: (string | null)[]) => [...new Set(list.map(s => s?.trim()).filter((s): s is string => !!s))];
const far = (a: { e: number; n: number }, b: { e: number; n: number }) => Math.hypot(a.e - b.e, a.n - b.n);

export function sitesOf(stations: Station[], ends: End[]): { sites: Site[]; left: number } {
  const seen = new Set<Station>(), sites: Site[] = []; let left = 0;
  for (const first of stations) {
    if (seen.has(first)) continue;
    const own = [first]; seen.add(first);
    for (let i = 0; i < own.length; i++) for (const s of stations) if (!seen.has(s) && s.net === first.net && far(s, own[i]!) < SAME_SITE_M) { seen.add(s); own.push(s); }
    const near = ends.filter(x => x.net === first.net && own.some(s => far(s, x) < REACH_M));
    if (!near.length) { left += own.length; continue; }
    const mean = (k: 'e' | 'n') => own.reduce((a, s) => a + s[k], 0) / own.length;
    sites.push({ names: unique(own.map(s => s.name)), owners: unique(own.map(s => s.owner)), net: first.net, e: mean('e'), n: mean('n'),
      kv: [...new Set(near.map(x => x.kv))].sort((a, b) => b - a), lines: unique(near.map(x => x.name)).sort((a, b) => a.localeCompare(b, 'de', { numeric: true })) });
  }
  return { sites: sites.sort((a, b) => b.kv[0]! - a.kv[0]! || b.lines.length - a.lines.length), left };
}
