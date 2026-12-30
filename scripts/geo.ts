// Builds the map files in src/geo from federal geodata and Natural Earth. They change rarely, so they live in the repository.
import { rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { geoContains } from 'd3-geo';
import { get } from './lib/http.ts';
import { sitesOf, type End, type Station } from './lib/sites.ts';
import { unzip } from './lib/zip.ts';

type P = [number, number];
const OUT = new URL('../src/geo/', import.meta.url);
/** LV95 to WGS84: swisstopo's published approximation, good to about a metre. */
export function wgs84(e: number, n: number): P {
  const y = (e - 2600000) / 1e6, x = (n - 1200000) / 1e6;
  const lon = 2.6779094 + 4.728982 * y + 0.791484 * y * x + 0.1306 * y * x * x - 0.0436 * y ** 3;
  const lat = 16.9023892 + 3.238272 * x - 0.270978 * y * y - 0.002528 * x * x - 0.0447 * y * y * x - 0.014 * x ** 3;
  return [(lon * 100) / 36, (lat * 100) / 36];
}
const round = (p: P): P => [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4];
/** Douglas-Peucker in degrees, with longitude shortened as at 47° N. */
function simplify(line: P[], tol: number): P[] {
  const keep = new Uint8Array(line.length); keep[0] = keep[line.length - 1] = 1;
  const stack: [number, number][] = [[0, line.length - 1]], K = 0.68;
  while (stack.length) {
    const [a, b] = stack.pop()!, [ax, ay] = line[a]!, dx = (line[b]![0] - ax) * K, dy = line[b]![1] - ay, len = Math.hypot(dx, dy);
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) { const px = (line[i]![0] - ax) * K, py = line[i]![1] - ay, d = len ? Math.abs(px * dy - py * dx) / len : Math.hypot(px, py); if (d > far) { far = d; at = i; } }
    if (at > 0 && far > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return line.filter((_, i) => keep[i]);
}
const area = (r: P[]) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
/** Polygons only. `turn` gives rings the direction d3-geo expects: the outer ring clockwise. */
function polygons(g: { type: string; coordinates: unknown }, tol: number, least: number): P[][][] {
  const list = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as P[][][];
  const signed = (r: P[]) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  return list.map(poly => poly.map(r => simplify(r.map(p => [p[0], p[1]] as P), tol).map(round)).filter((r, i) => r.length > 3 && (i === 0 || area(r) > least)).map((r, i) => ((signed(r) < 0) === (i === 0) ? r : r.reverse()))).filter(p => p[0] && area(p[0]) > least);
}
const feature = (properties: object, coordinates: P[][][]) => ({ type: 'Feature', properties, geometry: { type: 'MultiPolygon', coordinates } });
const write = async (name: string, value: unknown) => { const s = JSON.stringify(value); await writeFile(new URL(`${name}.json`, OUT), s); console.log(`${name}.json ${(s.length / 1024).toFixed(0)} KB`); };
/** CSV with quoted fields that may hold commas and line breaks. */
function table(b: Buffer, code = 'utf-8'): Record<string, string>[] {
  const s = new TextDecoder(code, { fatal: true }).decode(b).replace(/^\uFEFF/, ''), all: string[][] = [[]]; let cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += c; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { all.at(-1)!.push(cell); cell = ''; } else if (c === '\n') { all.at(-1)!.push(cell.replace(/\r$/, '')); cell = ''; all.push([]); } else cell += c;
  }
  if (cell || all.at(-1)!.length) all.at(-1)!.push(cell);
  const [head, ...rest] = all.filter(r => r.length > 1);
  return rest.map(r => Object.fromEntries(head!.map((h, i) => [h, r[i] ?? ''])));
}
const zipOf = async (n: string) => unzip(await get(`https://data.geo.admin.ch/ch.bfe.${n}/${n}/${n}_2056.csv.zip`));
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';

const bern = wgs84(2600000, 1200000);
if (Math.hypot(bern[0] - 7.4386, bern[1] - 46.9511) > 0.001) throw new Error(`conversion is off: ${bern}`);

const [cantonsRaw, countriesRaw, lakesRaw, lakesEurope, gridZip, register, hydro, nuclear, wind, dams] = await Promise.all([
  get('https://api3.geo.admin.ch/rest/services/api/MapServer/identify?geometryType=esriGeometryEnvelope&geometry=5.8,45.7,10.6,47.9&imageDisplay=1000,600,96&mapExtent=5.8,45.7,10.6,47.9&tolerance=0&layers=all:ch.swisstopo.swissboundaries3d-kanton-flaeche.fill&returnGeometry=true&geometryFormat=geojson&sr=4326&limit=50'),
  get(`${NE}ne_10m_admin_0_countries.geojson`), get(`${NE}ne_10m_lakes.geojson`), get(`${NE}ne_10m_lakes_europe.geojson`),
  get('https://www.geodienste.ch/downloads/geopackage/elektrische_anlagen_ueber_36kv/Broker/deu/elektrische_anlagen_ueber_36kv_v1_0_Broker_gpkg_lv95.zip'),
  zipOf('elektrizitaetsproduktionsanlagen'), zipOf('statistik-wasserkraftanlagen'), zipOf('kernkraftwerke'), zipOf('windenergieanlagen'), zipOf('stauanlagen-bundesaufsicht'),
]);

const cantons = JSON.parse(cantonsRaw.toString()).results as { properties: { ak: string; name: string }; geometry: { type: string; coordinates: unknown } }[];
if (cantons.length !== 26) throw new Error(`${cantons.length} cantons`);
const cantonShapes = cantons.map(c => ({ id: c.properties.ak, ...feature({ id: c.properties.ak, name: c.properties.name }, polygons(c.geometry, 0.002, 2e-5)) }));
await write('cantons', { type: 'FeatureCollection', features: cantonShapes.map(({ id: _, ...f }) => f) });

/** Neighbours are cut to a frame around the country, ring by ring (Sutherland-Hodgman). */
const FRAME = [3.2, 44.2, 13.2, 49.4] as const;
function clip(r: P[]): P[] {
  const cut = (ps: P[], inside: (p: P) => boolean, meet: (a: P, b: P) => P) => ps.flatMap((p, i) => { const q = ps[(i + ps.length - 1) % ps.length]!; return inside(p) ? (inside(q) ? [p] : [meet(q, p), p]) : inside(q) ? [meet(q, p)] : []; });
  const vx = (x: number) => (a: P, b: P): P => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])], hy = (y: number) => (a: P, b: P): P => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];
  let p = r.slice(0, -1);
  p = cut(p, q => q[0] >= FRAME[0], vx(FRAME[0])); p = cut(p, q => q[0] <= FRAME[2], vx(FRAME[2])); p = cut(p, q => q[1] >= FRAME[1], hy(FRAME[1])); p = cut(p, q => q[1] <= FRAME[3], hy(FRAME[3]));
  return p.length > 2 ? [...p, p[0]!] : [];
}
const near = (JSON.parse(countriesRaw.toString()).features as { properties: Record<string, string>; geometry: { type: string; coordinates: unknown } }[]).filter(f => ['DEU', 'FRA', 'ITA', 'AUT', 'LIE'].includes(f.properties.ADM0_A3!));
await write('neighbours', { type: 'FeatureCollection', features: near.map(f => {
  const list = ((f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as P[][][]).map(p => p.map(clip).filter(r => r.length)).filter(p => p.length);
  return feature({ id: f.properties.ISO_A2_EH, de: f.properties.NAME_DE, fr: f.properties.NAME_FR, it: f.properties.NAME_IT, en: f.properties.NAME_EN }, polygons({ type: 'MultiPolygon', coordinates: list }, 0.004, 1e-4));
}) });
const water = ([lakesRaw, lakesEurope].flatMap(b => JSON.parse(b.toString()).features) as { properties: { name: string | null }; geometry: { type: string; coordinates: unknown } }[]).filter(f => { const p = JSON.stringify(f.geometry.coordinates).match(/-?\d+(\.\d+)?/g)!; return +p[0]! > 5.8 && +p[0]! < 10.6 && +p[1]! > 45.7 && +p[1]! < 47.9; });
await write('water', { type: 'FeatureCollection', features: water.map(f => feature({ name: f.properties.name }, polygons(f.geometry, 0.002, 1e-4))) });

// Power lines above 36 kV in operation. GeoPackage geometry is a short header, then WKB.
/** Lines are grouped by voltage. "Andere" with a voltage of 0 are earthing wires and fibre cables, not power lines. */
const kvOf = (v: string, other: string | null) => (v === 'Andere' ? +(other ?? 0) : +/\d+/.exec(v)![0]);
const groupOf = (v: string, other: string | null, net: string): string | null => {
  const kv = kvOf(v, other);
  return !kv ? null : net === 'Bahnstrom' ? 'rail' : kv >= 380 ? '380' : kv >= 220 ? '220' : kv >= 110 ? '110' : '50';
};
/** The source holds many short pieces, often several on the same route. Joined into long lines, so that dash patterns show and nothing is drawn twice. */
function joined(pieces: P[][]): P[][] {
  const key = (p: P) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`, at = new Map<string, P>(), next = new Map<string, Set<string>>();
  for (const l of pieces) for (let i = 1; i < l.length; i++) {
    const a = key(l[i - 1]!), b = key(l[i]!); if (a === b) continue;
    at.set(a, round(l[i - 1]!)); at.set(b, round(l[i]!));
    for (const [x, y] of [[a, b], [b, a]] as const) { if (!next.has(x)) next.set(x, new Set()); next.get(x)!.add(y); }
  }
  const out: P[][] = [], cut = (a: string, b: string) => { next.get(a)!.delete(b); next.get(b)!.delete(a); };
  const walk = (from: string) => {
    const line = [from];
    for (let here = from; next.get(here)!.size;) {
      const p = at.get(here)!, was = line.length > 1 ? at.get(line.at(-2)!)! : null;
      // At a junction go on as straight as possible.
      const bend = (k: string) => { if (!was) return 0; const q = at.get(k)!, u = [p[0] - was[0], p[1] - was[1]] as const, w = [q[0] - p[0], q[1] - p[1]] as const; return -(u[0] * w[0] + u[1] * w[1]) / (Math.hypot(...u) * Math.hypot(...w)); };
      const to = [...next.get(here)!].sort((x, y) => bend(x) - bend(y))[0]!; cut(here, to); line.push(to); here = to;
    }
    out.push(line.map(k => at.get(k)!));
  };
  for (const [k, s] of next) if (s.size % 2) while (s.size % 2) walk(k);
  for (const [k, s] of next) while (s.size) walk(k);
  return out;
}
const tmp = join(tmpdir(), `netzatlas-${process.pid}.gpkg`);
await writeFile(tmp, [...unzip(gridZip)].find(([n]) => n.endsWith('.gpkg'))![1]);
const pieces: Record<string, P[][]> = { 380: [], 220: [], 110: [], 50: [], rail: [] };
const ends: End[] = [], stations: Station[] = [];
const skipped: Record<string, number> = {}, skip = (why: string) => { skipped[why] = (skipped[why] ?? 0) + 1; };
try {
  const db = new DatabaseSync(tmp, { readOnly: true });
  for (const r of db.prepare('select wkb_geometry g, spannung v, spannung_andere o, bezeichnung name, betriebsstatus b, stromnetz_typ n from leitung').all() as { g: Uint8Array; v: string; o: string | null; name: string | null; b: string; n: string }[]) {
    const group = groupOf(r.v, r.o, r.n);
    if (r.b !== 'inBetrieb') { skip(r.b); continue; } if (!group || /^(Erdung|LWL)/i.test(r.name ?? '')) { skip('no power line'); continue; }
    const b = Buffer.from(r.g); let p = 8 + [0, 32, 48, 48, 64][(b[3]! >> 1) & 7]!;
    const read = () => {
      const le = b[p] === 1, u = (o: number) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o)), f = (o: number) => (le ? b.readDoubleLE(o) : b.readDoubleBE(o));
      const raw = u(p + 1), kind = (raw & 0xffff) % 1000, dim = 2 + (raw & 0x80000000 || (raw & 0xffff) / 1000 >= 1 ? 1 : 0), n = u(p + 5); p += 9;
      if (kind === 5) { for (let k = 0; k < n; k++) read(); return; }
      if (kind !== 2) throw new Error(`geometry type ${raw}`);
      const c: P[] = [], raws: P[] = []; for (let k = 0; k < n; k++, p += 8 * dim) { raws.push([f(p), f(p + 8)]); c.push(wgs84(f(p), f(p + 8))); }
      for (const q of [raws[0]!, raws.at(-1)!]) ends.push({ e: q[0], n: q[1], kv: kvOf(r.v, r.o), net: r.n === 'Bahnstrom' ? 'rail' : 'public', name: r.name });
      pieces[group]!.push(c);
    };
    read();
  }
  // Where a cable meets an overhead line (Übergangsbauwerk) nothing is switched or transformed.
  for (const r of db.prepare("select wkb_geometry g, bezeichnung name, eigentuemer owner, stromnetz_typ_de net from station_punkt where station_typ_de <> 'Uebergangsbauwerk'").all() as { g: Uint8Array; name: string | null; owner: string | null; net: string }[]) {
    const b = Buffer.from(r.g), p = 8 + [0, 32, 48, 48, 64][(b[3]! >> 1) & 7]!, f = (o: number) => (b[p] === 1 ? b.readDoubleLE(o) : b.readDoubleBE(o));
    stations.push({ name: r.name, owner: r.owner, net: r.net === 'Bahnstrom' ? 'rail' : 'public', e: f(p + 5), n: f(p + 13) });
  }
  db.close();
} finally { await rm(tmp, { force: true }); }
/** Pieces shorter than about 150 m are below one pixel at the closest zoom of a phone: mostly links inside substations. */
const drawn = Object.fromEntries(Object.entries(pieces).map(([k, l]) => [k, joined(l).map(c => simplify(c, 0.0008)).filter(c => { let d = 0; for (let i = 1; i < c.length; i++) d += Math.hypot((c[i]![0] - c[i - 1]![0]) * 0.68, c[i]![1] - c[i - 1]![1]); return d > 0.0014; })]));
const asOf = new Date().toISOString().slice(0, 10);
// Two files: the lower voltages are fetched only when someone switches them on.
await write('grid', { asOf, lines: { 380: drawn['380'], 220: drawn['220'] } });
await write('grid-lower', { asOf, lines: { 110: drawn['110'], 50: drawn['50'], rail: drawn.rail } });
console.log('  lines', Object.entries(drawn).map(([k, l]) => `${k}: ${pieces[k]!.length} pieces, ${l.length} lines, ${l.reduce((s, c) => s + c.length, 0)} points`).join('; '), 'left out', skipped);

type Kind = 'river' | 'storage' | 'pumped' | 'nuclear' | 'wind' | 'solar' | 'biomass' | 'waste' | 'gas';
const plants: { n: string; k: Kind; mw: number; c: string; at: P; y?: number }[] = []; const lost: Record<string, { n: number; mw: number }> = {};
const add = (n: string, k: Kind, mw: number, c: string, x: string, y: string, year?: string) => {
  if (!(+x > 2.4e6)) { const l = (lost[k] ??= { n: 0, mw: 0 }); l.n++; l.mw += mw; return; }
  plants.push({ n: n.trim(), k, mw: Math.round(mw * 10) / 10, c, at: round(wgs84(+x, +y)), ...(year ? { y: +year.slice(0, 4) } : {}) });
};
const spec = new Map(table(hydro.get('TechnicalSpecification.csv')!).map(r => [r.hydropowerPlantR, r]));
const HYDRO: Record<string, Kind> = { t1: 'river', t2: 'pumped', t3: 'storage', t4: 'pumped' };
const types = table(hydro.get('HydropowerPlantTypeCatalogue.csv')!).map(r => `${r.ID} ${r.DE}`);
for (const r of table(hydro.get('HydropowerPlant.csv')!)) { const s = spec.get(r.WASTANumber); if (s?.OperationalStatusCode === 'os1' && +s.PerformanceTurbineMaximum! >= 1) add(r.Name!, HYDRO[r.TypeCode!]!, +s.PerformanceTurbineMaximum!, r.Canton!, r._x!, r._y!, r.BeginningOfOperation); }
const site = new Map(table(nuclear.get('NuclearPowerPlant.csv')!).map(r => [r.ID, r]));
for (const r of table(nuclear.get('NuclearPowerReactor.csv')!)) if (r.PhaseOfLife === 'pol2') { const s = site.get(r.nuclearPowerPlantR1)!; add(r.Name!, 'nuclear', +r.NetElectricalOutput!, s.Canton!, s._x!, s._y!, /(\d{4})/.exec(r.OperationPhase!)?.[1]); }
for (const r of table([...wind].find(([n]) => n.endsWith('Plant.Facility.csv'))![1])) if (r.operationalStatus === 'operationalStatus_normalbetrieb') add(r.name!, 'wind', +r.ratedPower! / 1000, '', r.x!, r.y!);
const kinds = new Map(table(register.get('SubCategoryCatalogue.csv')!).map(r => [r.Catalogue_id, r.en!]));
const solar: Record<string, { n: number; mw: number }> = {};
for (const r of table(register.get('ElectricityProductionPlant.csv')!)) {
  const k = kinds.get(r.SubCategory!)!, mw = +r.TotalPower! / 1000;
  if (k === 'Photovoltaic') { const s = (solar[r.Canton!] ??= { n: 0, mw: 0 }); s.n++; s.mw += mw; if (mw >= 1) add(r.Municipality!, 'solar', mw, r.Canton!, r._x!, r._y!, r.BeginningOfOperation); }
  else if (/Biomass|Waste|gas|oil/i.test(k) && mw >= 1) add(r.Municipality!, /Biomass/i.test(k) ? 'biomass' : /Waste/i.test(k) ? 'waste' : 'gas', mw, r.Canton!, r._x!, r._y!, r.BeginningOfOperation);
}
for (const s of Object.values(solar)) s.mw = Math.round(s.mw * 10) / 10;
plants.sort((a, b) => b.mw - a.mw);
await write('plants', { asOf: new Date().toISOString().slice(0, 10), plants, solar, lost });
console.log(types.join(' | ')); const sum: Record<string, [number, number]> = {}; for (const p of plants) { const s = (sum[p.k] ??= [0, 0]); s[0]++; s[1] += p.mw; } console.log(sum, 'without a place', lost); console.log(plants.slice(0, 12).map(p => `${p.n} ${p.k} ${p.mw} ${p.at}`).join('\n'));

// Dams under federal supervision that hold back a lake for hydropower. River weirs (dt1) and water below 1 million m3 are left out.
/** Better known names of the lakes, added by hand: the file names the dam only. */
const LAKE_OF: Record<string, string> = { 'Grande Dixence': 'Lac des Dix', Rossens: 'Lac de la Gruyère', 'Punt dal Gall': 'Lago di Livigno', Schräh: 'Wägitalersee', Contra: 'Lago di Vogorno', Rhodannenberg: 'Klöntalersee' };
const cantonAt = (p: P): string => {
  const inside = cantonShapes.find(c => geoContains(c as never, p));
  if (inside) return inside.id;
  let best = '', d = Infinity; // a dam on the border: the nearest canton
  for (const c of cantonShapes) for (const q of c.geometry.coordinates.flat(2)) { const h = Math.hypot((q[0] - p[0]) * 0.68, q[1] - p[1]); if (h < d) { d = h; best = c.id; } }
  return best;
};
const { sites, left } = sitesOf(stations, ends);
await write('stations', { asOf, left, stations: sites.map(s => { const at = round(wgs84(s.e, s.n)); return { n: s.names.join(' / '), o: s.owners.join(', '), c: cantonAt(at), at, kv: s.kv, ...(s.net === 'rail' ? { rail: true } : {}), li: s.lines }; }) });
console.log(`${stations.length} stations, ${sites.length} sites, ${left} without a line close by; without a name ${sites.filter(s => !s.names.length).length}`, [...kinds.values()].join(' | '));
const old = (n: string) => table(dams.get(n)!, 'windows-1252');
const walls = new Map<string, Record<string, string>[]>(); for (const d of old('Dam.csv')) walls.set(d.facilityR2!, [...(walls.get(d.facilityR2!) ?? []), d]);
const works = new Map(old('Facility.csv').map(f => [f.xtf_id, f]));
const lakes = old('Reservoir.csv').flatMap(r => {
  const f = works.get(r.facilityR3)!, own = (walls.get(r.facilityR3!) ?? []).filter(d => d.DamType !== 'dt1').sort((a, b) => +b.DamHeight! - +a.DamHeight!), d = own[0];
  if (f.FacilityAim !== 'fa2' || !d || !(+r.ImpoundmentVolume! >= 1)) return [];
  const at = round(wgs84(+d.x!, +d.y!));
  return [{ n: r.ReservoirName!, ...(LAKE_OF[r.ReservoirName!] ? { l: LAKE_OF[r.ReservoirName!] } : {}), v: +r.ImpoundmentVolume!, h: +d.DamHeight!, y: +f.BeginningOfOperation!.slice(0, 4), c: cantonAt(at), at }];
}).sort((a, b) => b.v - a.v);
for (const n of Object.keys(LAKE_OF)) if (!lakes.some(l => l.n === n)) throw new Error(`no dam ${n}`);
await write('dams', { asOf: new Date().toISOString().slice(0, 10), dams: lakes });
console.log(`${lakes.length} dams`, lakes.slice(0, 45).map(l => `${l.n} ${l.c}`).join(', '));
