import { BORDERS, LAKES, SOURCES, type DaysFile, type Lake, type LakesFile, type MonthsFile, type Quality, type Series, type Source } from './types.ts';
import { GREEN, type Canton, type CantonsFile, type Green } from './types.ts';

const DAY = 86400e3;
/** Calendar days are counted in UTC, so that daylight saving time never moves one. */
export const dayNumber = (d: string): number => Math.round(Date.parse(`${d}T00:00:00Z`) / DAY);
export const dayName = (n: number): string => new Date(n * DAY).toISOString().slice(0, 10);

/** Rows by column name. Drops the byte-order mark. The files quote names at most, never commas. */
export function rows(csv: string): Record<string, string>[] {
  const [head, ...lines] = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(l => l.split(',').map(c => c.trim().replace(/^"|"$/g, '')));
  return lines.map(l => Object.fromEntries(head!.map((h, i) => [h, l[i] ?? ''])));
}
/** Blank, NA and NULL are "no data", never zero. */
export function num(s: string | undefined): number | null {
  if (s === undefined || s === '' || s === 'NA' || s === 'NULL') return null;
  const v = Number(s);
  if (!Number.isFinite(v)) throw new Error(`not a number: ${s}`);
  return v;
}
function need(list: Record<string, string>[], ...columns: string[]): Record<string, string>[] {
  for (const c of columns) if (!list[0] || !(c in list[0])) throw new Error(`column ${c} is missing`);
  return list;
}

/** The file ends at the last row with all these values: rows may be prepared before their figures. */
function filled(list: Record<string, string>[], columns: string[]): Record<string, string>[] {
  const last = list.findLastIndex(r => columns.every(c => num(r[c]) !== null));
  if (last < 0) throw new Error('no complete row');
  return list.slice(0, last + 1);
}

const NAMES: Record<string, Source> = { Kernkraft: 'nuclear', Flusskraft: 'river', Speicherkraft: 'storage', Thermische: 'thermal', Photovoltaik: 'solar', Wind: 'wind' };

export function parseDays(csv: { production: string; measured: string; modelled: string; flows: string; price: string }, start = '2017-01-01'): DaysFile {
  const flows = need(rows(csv.flows), 'Date', 'Nettoimport', ...BORDERS.flatMap(b => [`${b}_CH_GWh`, `CH_${b}_GWh`]));
  const measured = need(rows(csv.measured), 'Datum', 'Landesverbrauch_GWh').filter(r => num(r.Landesverbrauch_GWh) !== null);
  // Later days hold forecasts and a storage value that is partial or blank.
  const dataTo = flows.filter(r => num(r.DE_CH_GWh) !== null).map(r => r.Date!).sort().at(-1)!;
  const measuredTo = measured.map(r => r.Datum!).sort().at(-1)!;
  const first = dayNumber(start), n = dayNumber(dataTo) - first + 1;
  const empty = (): Series => Array<number | null>(n).fill(null);
  const put = (s: Series, day: string, v: number | null) => { const i = dayNumber(day) - first; if (i >= 0 && i < n) s[i] = v; };

  const production = Object.fromEntries(SOURCES.map(s => [s, empty()])) as Record<Source, Series>;
  for (const r of need(rows(csv.production), 'Datum', 'Energietraeger', 'Produktion_GWh')) {
    const source = NAMES[r.Energietraeger!];
    if (!source) throw new Error(`unknown source: ${r.Energietraeger}`);
    put(production[source], r.Datum!, num(r.Produktion_GWh));
  }
  const consumption = empty();
  for (const r of need(rows(csv.modelled), 'Datum', 'Landesverbrauch_geschaetzt_SG_GWh')) if (r.Datum! > measuredTo) put(consumption, r.Datum!, num(r.Landesverbrauch_geschaetzt_SG_GWh));
  for (const r of measured) put(consumption, r.Datum!, num(r.Landesverbrauch_GWh));
  const net = Object.fromEntries(BORDERS.map(b => [b, empty()])) as DaysFile['flows'];
  for (const r of flows) for (const b of BORDERS) {
    const into = num(r[`${b}_CH_GWh`]), out = num(r[`CH_${b}_GWh`]);
    put(net[b], r.Date!, into === null || out === null ? null : Math.round((into - out) * 100) / 100);
  }
  const total = empty();
  for (const r of flows) put(total, r.Date!, num(r.Nettoimport));
  const price = empty();
  for (const r of need(rows(csv.price), 'Datum', 'Baseload_EUR_MWh')) put(price, r.Datum!, num(r.Baseload_EUR_MWh));
  return { start, dataTo, measuredTo, production, consumption, flows: net, net: total, price };
}

export const qualityOf = (f: Pick<DaysFile, 'measuredTo'>, day: string): Quality => (day <= f.measuredTo ? 'measured' : 'estimated');
/** Sum over the sources, or null when one of them is missing. */
export function totalOf(f: DaysFile, i: number): number | null {
  let sum = 0;
  for (const s of SOURCES) { const v = f.production[s][i]; if (v == null) return null; sum += v; }
  return sum;
}
/** The borders and the published net import disagree: the day is still being revised. */
export function unsettled(f: DaysFile, i: number): boolean {
  const net = f.net[i];
  if (net == null) return false;
  let sum = 0;
  for (const b of BORDERS) { const v = f.flows[b][i]; if (v == null) return false; sum += v; }
  return Math.abs(sum - net) > 1;
}

const LAKE_COLUMNS: Record<Lake, string> = { VS: 'Wallis', GR: 'Graubuenden', TI: 'Tessin', REST: 'UebrigCH' };
export function parseLakes(csv: string): LakesFile {
  const columns = LAKES.flatMap(l => [`${LAKE_COLUMNS[l]}_speicherinhalt_gwh`, `${LAKE_COLUMNS[l]}_max_speicherinhalt_gwh`]), list = filled(need(rows(csv), 'Datum', ...columns), columns);
  const of = (suffix: string) => Object.fromEntries(LAKES.map(l => [l, list.map(r => num(r[`${LAKE_COLUMNS[l]}_${suffix}`]))])) as Record<Lake, Series>;
  // A row dated Monday holds the state at the end of the Sunday before.
  const days = list.map(r => dayName(dayNumber(r.Datum!) - 1));
  return { dataTo: days.at(-1)!, days, stored: of('speicherinhalt_gwh'), max: of('max_speicherinhalt_gwh') };
}
/** Share of the maximum over the lakes asked for, weighted by their size. */
export function fill(f: LakesFile, i: number, lakes: readonly Lake[] = LAKES): number | null {
  let stored = 0, max = 0;
  for (const l of lakes) { const s = f.stored[l][i], m = f.max[l][i]; if (s == null || !m) return null; stored += s; max += m; }
  return (100 * stored) / max;
}

export function parseMonths(csv: string): MonthsFile {
  const list = filled(need(rows(csv), 'Jahr', 'Monat', 'Definitiv', 'Landeserzeugung_GWh', 'Verbrauch_Speicherpumpen_GWh', 'Einfuhr_GWh', 'Ausfuhr_GWh', 'Landesverbrauch_GWh'), ['Einfuhr_GWh', 'Ausfuhr_GWh', 'Landeserzeugung_GWh', 'Landesverbrauch_GWh']);
  const months = list.map(r => `${r.Jahr}-${r.Monat!.padStart(2, '0')}`), of = (c: string) => list.map(r => num(r[c]));
  return { dataTo: months.at(-1)!, months, final: list.map(r => r.Definitiv === '1'), production: of('Landeserzeugung_GWh'), consumption: of('Landesverbrauch_GWh'), pumping: of('Verbrauch_Speicherpumpen_GWh'), imports: of('Einfuhr_GWh'), exports: of('Ausfuhr_GWh') };
}

/** The Energie Reporter files for the cantons and for the country. */
export function parseCantons(cantons: string, country: string): CantonsFile {
  const E = 'elec_consumption', R = 'renelec_production', kinds = GREEN.map(g => `${R}_${g}_mwh_per_year`);
  const read = (r: Record<string, string>): Canton => {
    const v = (k: string, by = 1000) => { const x = num(r[k]); if (x === null) throw new Error(`${r.canton ?? 'country'}: no ${k}`); return x / by; };
    return { use: v(`${E}_mwh_per_year`), home: v(`${E}_households_mwh_per_year`), head: v(`${E}_mwh_per_year_per_capita`, 1), made: Object.fromEntries(GREEN.map(g => [g, v(`${R}_${g}_mwh_per_year`)])) as Record<Green, number> };
  };
  const list = need(rows(cantons), 'canton', `${E}_mwh_per_year`, `${E}_date_until`, `${R}_date_until`, ...kinds), all = need(rows(country), `${E}_mwh_per_year`, ...kinds)[0]!, one = list[0]!;
  if (list.length !== 26) throw new Error(`${list.length} cantons`);
  const out: CantonsFile = { dataTo: one[`${E}_date_until`]!, use: { from: one[`${E}_date_from`]!, to: one[`${E}_date_until`]! }, made: { from: one[`${R}_date_from`]!, to: one[`${R}_date_until`]! }, all: read(all), cantons: Object.fromEntries(list.map(r => [r.canton!, read(r)])) };
  const sum = Object.values(out.cantons).reduce((s, c) => s + c.use, 0);
  if (Math.abs(sum / out.all.use - 1) > 0.005) throw new Error(`cantons add up to ${sum}, the country is ${out.all.use}`);
  return out;
}
