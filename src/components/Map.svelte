<script lang="ts">
  import { geoAzimuthalEqualArea, geoContains, geoPath } from 'd3-geo';
  import type { FeatureCollection, MultiLineString, MultiPolygon, Position } from 'geojson';
  import { untrack } from 'svelte';
  import cantonsRaw from '../geo/cantons.json';
  import neighboursRaw from '../geo/neighbours.json';
  import waterRaw from '../geo/water.json';
  import { fill, totalOf } from '../data/parse.ts';
  import { areaOf, yearSum } from '../data/measured.ts';
  import { winterBorders } from '../data/season.ts';
  import { BORDERS, GREEN, LAKES, SOURCES, regionOf, type Border, type Lake } from '../data/types.ts';
  import { at, curve, pathOf, reversed, type Point } from '../lib/flows.ts';
  import { cubic, euro, gwh, mw, perHead, percent, twh } from '../lib/format.ts';
  import { lang, t } from '../lib/i18n.ts';
  import { dams, grid, lower, plants, stations } from '../lib/geo.svelte.ts';
  import { files } from '../lib/remote.svelte.ts';
  import { app } from '../lib/state.svelte.ts';
  import type { Kind } from '../lib/kinds.ts';
  import { classOf, LINE, VOLTAGES } from '../lib/voltages.ts';
  import GridLayer from './GridLayer.svelte';

  type LonLat = [number, number];
  const cantons = cantonsRaw as unknown as FeatureCollection, neighbours = neighboursRaw as unknown as FeatureCollection, water = waterRaw as unknown as FeatureCollection;
  /** Borders of the neighbours, without the straight edges where the file was cut off: those are no borders. */
  const rings = neighbours.features.flatMap(f => (f.geometry.type === 'Polygon' ? f.geometry.coordinates : (f.geometry as MultiPolygon).coordinates.flat())), all = rings.flat();
  const cut = [0, 1].map(k => all.reduce((r, p) => [Math.min(r[0]!, p[k]!), Math.max(r[1]!, p[k]!)], [Infinity, -Infinity]));
  const onCut = (a: Position, b: Position) => [0, 1].some(k => cut[k]!.some(e => Math.abs(a[k]! - e) < 1e-3 && Math.abs(b[k]! - e) < 1e-3));
  const borders: MultiLineString = { type: 'MultiLineString', coordinates: rings.flatMap(r => { const out: Position[][] = [[r[0]!]]; for (let i = 1; i < r.length; i++) { if (onCut(r[i - 1]!, r[i]!)) out.push([r[i]!]); else out.at(-1)!.push(r[i]!); } return out.filter(l => l.length > 1); }) };
  /** From the neighbour into Switzerland. `text` is the place of the label at the outer end. */
  const ROUTES: Record<Border, { a: LonLat; c: LonLat; b: LonLat }> = {
    DE: { a: [8.75, 48.02], c: [8.35, 47.75], b: [8.3, 47.3] }, FR: { a: [5.75, 47.15], c: [6.35, 47.05], b: [7.0, 46.8] },
    IT: { a: [8.75, 45.72], c: [8.95, 46.0], b: [8.65, 46.4] }, AT: { a: [10.6, 47.3], c: [10.1, 47.3], b: [9.5, 47.0] },
  };
  const LAKE_AT: Record<Lake, LonLat> = { VS: [7.55, 46.2], GR: [9.75, 46.7], TI: [8.8, 46.3], REST: [8.25, 47.02] };

  let width = $state(0), height = $state(0);
  const small = $derived(width < 560);
  const projection = $derived.by(() => {
    if (!width || !height) return null;
    const x = small ? 34 : 110, y = small ? 46 : 84;
    return geoAzimuthalEqualArea().rotate([-8.2, -46.8]).fitExtent([[x, y], [width - x, height - y]], cantons);
  });
  const path = $derived(projection && geoPath(projection).digits(1));
  const xy = (p: LonLat): Point => { const [x, y] = projection!(p)!; return { x, y }; };
  const scale = $derived(small ? 0.55 : Math.min(1.2, width / 1000));

  // Zoom, on the grid tab only.
  let view = $state.raw({ k: 1, x: 0, y: 0 });
  const zoomable = $derived(app.tab === 'grid' || (app.tab === 'lakes' && app.dams));
  const points = $derived(app.tab === 'grid'
    ? { items: (plants.value?.plants ?? []).map((p, i) => ({ p, i })).filter(x => app.kinds.includes(x.p.k as Kind)).map(({ p, i }) => ({ i, n: p.n, v: p.mw, at: p.at, fill: `var(--${p.k})` })), full: 1200, fmt: mw }
    : { items: (dams.value?.dams ?? []).map((d, i) => ({ i, n: 'l' in d && d.l ? `${d.n} (${d.l})` : d.n, v: d.v, at: d.at, fill: 'var(--storage)', dim: app.lake !== null && regionOf(d.c) !== app.lake })), full: 400, fmt: cubic });
  /** Substations of the voltages switched on, and the one chosen. */
  const squares = $derived(app.tab === 'grid' && app.stations ? (stations.value?.stations ?? []).map((s, i) => ({ i, n: s.n || t('st.unnamed'), kv: s.kv, at: s.at, on: i === app.site || s.kv.some(v => app.lines.includes(classOf(v, !!s.rail))) })).filter(s => s.on) : []);
  $effect(() => { if (app.tab === 'grid' && app.stations) void stations.load(); });
  $effect(() => { if (app.tab === 'grid' && app.lines.some(v => v !== '380' && v !== '220')) void lower.load(); });
  /** Drawn once and then only moved, so that zooming stays smooth. Lowest voltage first, highest on top. */
  const wires = $derived.by(() => {
    if (app.tab !== 'grid' || !path) return [];
    const all = { ...lower.value?.lines, ...grid.value?.lines } as Record<string, number[][][] | undefined>, fine = geoPath(projection!).digits(2);
    return VOLTAGES.filter(v => app.lines.includes(v)).reverse().map(v => ({ v, d: fine({ type: 'MultiLineString', coordinates: all[v] ?? [] }) ?? '' }));
  });
  const lens = $derived(zoomable ? view : { k: 1, x: 0, y: 0 });
  function look(k: number, x: number, y: number) { k = Math.min(12, Math.max(1, k)); view = { k, x: Math.min(0, Math.max(width * (1 - k), x)), y: Math.min(0, Math.max(height * (1 - k), y)) }; }
  // A smaller window or a turned phone must not leave the map outside its frame.
  $effect(() => { if (width && height) untrack(() => look(view.k, view.x, view.y)); });
  function zoomAt(px: number, py: number, by: number) { const k = Math.min(12, Math.max(1, view.k * by)), f = k / view.k; look(k, px - (px - view.x) * f, py - (py - view.y) * f); }
  const spot = (e: MouseEvent): [number, number] => { const b = (e.currentTarget as Element).getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const fingers = new Map<number, Point>();
  let dragged = false, layer = $state<GridLayer>();
  function down(e: PointerEvent) { if (!zoomable || e.button > 0) return; const [x, y] = spot(e); if (!fingers.size) dragged = false; fingers.set(e.pointerId, { x, y }); }
  function move(e: PointerEvent) {
    if (e.pointerType === 'mouse' && !e.buttons) fingers.delete(e.pointerId); // let go outside the map
    const [x, y] = spot(e), was = fingers.get(e.pointerId);
    if (!was) { layer?.hover(x, y); return; }
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    if (!other && (view.k === 1 || (!dragged && Math.hypot(x - was.x, y - was.y) < 5))) return;
    dragged = true; (e.currentTarget as Element).setPointerCapture(e.pointerId);
    if (other) { const a = Math.hypot(was.x - other.x, was.y - other.y); if (a > 0) zoomAt((x + other.x) / 2, (y + other.y) / 2, Math.hypot(x - other.x, y - other.y) / a); }
    else look(view.k, view.x + x - was.x, view.y + y - was.y);
    fingers.set(e.pointerId, { x, y });
  }
  const up = (e: PointerEvent) => { fingers.delete(e.pointerId); };
  function click(e: MouseEvent) {
    if (app.tab === 'cantons') { const p = projection?.invert?.(spot(e)), hit = p && cantons.features.find(f => geoContains(f, p))?.properties!.id; app.showCanton(!hit || hit === app.canton ? null : hit); return; }
    if (dragged) { dragged = false; return; } if (zoomable) { const hit = layer?.find(...spot(e)); if (hit?.square) app.chooseSite(hit.i); else app.choose(hit?.i ?? null); return; } const [x, y] = spot(e), hit = tanks.find(k => Math.abs(k.x - x) < Math.max(22, k.side / 2) && Math.abs(k.y - y) < k.side / 2 + 20); if (hit) app.showLake(app.lake === hit.id ? null : hit.id); }

  /** Net import by border: of the day shown, or of the whole winter. */
  const net = $derived.by((): { v: Partial<Record<Border, number | null>>; top: number; text: (v: number) => string } | null => {
    const d = app.days;
    if (!d) return null;
    if (app.replay) return { v: Object.fromEntries(BORDERS.map(b => [b, d.flows[b][app.index]])), top: 110, text: gwh };
    if (app.tab !== 'winter') return null;
    const w = winterBorders(d, app.winterShown);
    return w && { v: w.by, top: 11000, text: twh };
  });
  const flows = $derived.by(() => {
    if (!projection || !net) return [];
    return BORDERS.map(id => {
      const v = net.v[id] ?? null, r = ROUTES[id], into = curve(xy(r.a), xy(r.c), xy(r.b), 0, 0);
      const way = (v ?? 0) >= 0 ? into : reversed(into), w = (4 + (30 * Math.abs(v ?? 0)) / net.top) * Math.max(0.6, scale), head = Math.min(way.length * 0.45, w * 0.8 + 8);
      const a = xy(r.a), still = v === null || Math.abs(v) < net.top / 200;
      const text = v === null ? t('status.noData') : still ? t('f.none') : `${t(v > 0 ? 'f.import' : 'f.export')} ${net.text(Math.abs(v))}`;
      const half = text.length * (small ? 3.3 : 3.7) + 8; // half the width of the label, so that it stays on the map
      return { id, v, way, w, head, text, tip: at(way, way.length), neck: at(way, way.length - head), still,
        label: { x: Math.max(half, Math.min(width - half, a.x)), y: id === 'IT' ? Math.min(height - 24, a.y + 24) : Math.max(18, a.y - 32 * Math.max(0.8, scale)) } };
    });
  });
  const body = (f: (typeof flows)[number]) => pathOf({ points: f.way.points.filter((p, i, all) => i === 0 || Math.hypot(p.x - f.tip.x, p.y - f.tip.y) >= f.head * 0.9 || i < all.length / 3), length: 0 });
  const arrow = (f: (typeof flows)[number]) => { const { x, y, angle } = f.neck, w = f.w * 0.95 + 3, nx = -Math.sin(angle) * w, ny = Math.cos(angle) * w; return `M${f.tip.x} ${f.tip.y}L${x + nx} ${y + ny}L${x - nx} ${y - ny}z`; };

  const centre = $derived.by((): { big: string; small: string }[] => {
    const d = app.days;
    if (!d) return [];
    const p = totalOf(d, app.index), c = d.consumption[app.index], e = d.price[app.index];
    if (app.tab === 'overview') return [{ small: t('m.production'), big: p === null ? t('status.noData') : gwh(p) }, { small: t('m.consumption'), big: c == null ? t('status.noData') : gwh(c) }];
    if (app.tab === 'price') return [{ small: t('p.base'), big: e == null ? t('status.noData') : euro(e) }];
    if (app.tab === 'trade') { const n = d.net[app.index]; return [{ small: t(n != null && n < 0 ? 'm.netOut' : 'm.net'), big: n == null ? t('status.noData') : gwh(Math.abs(n)) }]; }
    return [];
  });
  /** Cantons tab: one hue, from the colour of the land to full. */
  const shades = $derived.by(() => {
    const m = files.measured.value;
    if (app.tab === 'cantons' && !app.model && m) { // cantons reported together carry the figure of the group
      const by = app.shade === 'made' ? 'made' : 'use', v = Object.fromEntries(cantons.features.map(c => { const id = c.properties!.id as string; return [id, yearSum(m, m.groups[areaOf(m, id)!]![by])]; }));
      return { v, lo: 0, hi: Math.max(...Object.values(v)), fmt: gwh, cap: t(`q.${by}`), on: app.canton ? areaOf(m, app.canton)!.split('-') : [] };
    }
    const f = files.cantons.value;
    if (app.tab !== 'cantons' || !f || (!app.model && files.measured.state !== 'failed')) return null;
    const v = Object.fromEntries(Object.entries(f.cantons).map(([id, c]) => [id, app.shade === 'made' ? GREEN.reduce((s, g) => s + c.made[g], 0) : c[app.shade]])), all = Object.values(v);
    // Consumption per person has no canton near zero, so its scale starts at the lowest one. The key shows both ends.
    return { v, lo: app.shade === 'head' ? Math.min(...all) : 0, hi: Math.max(...all), fmt: app.shade === 'head' ? perHead : gwh, cap: t(`k.${app.shade}`), on: app.canton ? [app.canton] : [] };
  });
  /** Codes on the canton map. Cantons reported together carry one label, "BE+JU", repeated where they lie apart. */
  const codes = $derived.by(() => {
    if (!shades || !path) return [];
    const m = app.model ? null : files.measured.value, out: { id: string; text: string; x: number; y: number }[] = [], HIDE = ['AI', 'AR', 'BS', 'OW', 'NW', 'ZG', 'SH', 'GL', 'BL'];
    for (const f of [...cantons.features].sort((a, b) => path.area(b) - path.area(a))) {
      const id = f.properties!.id as string, text = (m && areaOf(m, id)?.replaceAll('-', '+')) || id, [x, y] = path.centroid(f);
      if ((small && HIDE.includes(id)) || out.some(o => o.text === text && Math.hypot(o.x - x, o.y - y) < 72)) continue;
      out.push({ id, text, x, y });
    }
    return out;
  });
  const tint = (id: string) => { if (!shades) return undefined; const x = (shades.v[id]! - shades.lo) / (shades.hi - shades.lo); return `color-mix(in oklab, var(--shade) ${(6 + 86 * x).toFixed(0)}%, var(--land))`; };
  /** Overview: production of the day, one bar for each source. */
  const mix = $derived.by(() => {
    const d = app.days;
    if (app.tab !== 'overview' || !d) return null;
    const v = SOURCES.map(id => ({ id, v: d.production[id][app.index] ?? null }));
    return { v, top: 110 }; // fixed scale, so that days can be compared while the year plays
  });
  const tanks = $derived.by(() => {
    const f = files.lakes.value;
    if (app.tab !== 'lakes' || app.dams || !f || !projection) return [];
    const i = f.days.length - 1, unit = (small ? 74 : 158 * scale) / Math.sqrt(f.max.VS[i] ?? 1);
    return LAKES.map(id => ({ id, ...xy(LAKE_AT[id]), side: Math.sqrt(f.max[id][i] ?? 0) * unit, pct: fill(f, i, [id]) }));
  });
</script>

<!-- The same figures are in the panel, which is the way in for the keyboard and screen readers. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div class={['map', zoomable && 'zoom', (tanks.length > 0 || shades) && 'pick']} bind:clientWidth={width} bind:clientHeight={height} role="img" aria-label={t('a11y.map')}
  onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onpointerleave={() => layer?.leave()} style:touch-action={lens.k > 1 ? 'none' : undefined} onclick={click} onwheel={e => { if (zoomable) { e.preventDefault(); zoomAt(...spot(e), Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0018))); } }}>
  {#if projection && path}
    <svg {width} {height} aria-hidden="true">
      <g transform={`translate(${lens.x} ${lens.y}) scale(${lens.k})`} style:--k={lens.k}>
        {#each neighbours.features as f (f.properties!.id)}<path class="abroad" d={path(f)} />{/each}<path class="borders" d={path(borders)} />
        {#each cantons.features as f (f.properties!.id)}<path class={['canton', shades && 'shaded']} d={path(f)} style:fill={tint(f.properties!.id)} />{/each}
        {#each water.features as f, i (i)}<path class="water" d={path(f)} />{/each}
        {#each cantons.features.filter(f => shades?.on.includes(f.properties!.id)) as f (f.properties!.id)}<path class="chosen" d={path(f)} />{/each}
        {#each wires as w (w.v)}<path class="wire" d={w.d} stroke-width={LINE[w.v].w * (small ? 0.65 : 1)} stroke-dasharray={LINE[w.v].dash} />{#if LINE[w.v].gap}<path class="wire gap" d={w.d} stroke-width={LINE[w.v].gap! * (small ? 0.65 : 1)} />{/if}{/each}
      </g>
      {#if zoomable}<GridLayer bind:this={layer} {...points} {squares} xy={p => { const q = xy(p); return { x: q.x * lens.k + lens.x, y: q.y * lens.k + lens.y }; }} zoom={lens.k} {small} {width} {height} />{/if}
      {#each flows as f (f.id)}
        {#if !f.still}<path class="flow" d={body(f)} stroke-width={f.w} /><path class="head" d={arrow(f)} /><path class="run" d={body(f)} stroke-width={Math.max(1.5, f.w * 0.22)} />{/if}
        <text class="name" x={f.label.x} y={f.label.y}>{(neighbours.features.find(n => n.properties!.id === f.id)?.properties as Record<string, string> | undefined)?.[lang] ?? f.id}<tspan x={f.label.x} dy="16" class="v">{f.text}</tspan></text>
      {/each}
      {#each centre as c, i (i)}
        {const p = $derived(xy([8.1, 46.72]))}
        {const x = $derived(p.x + (centre.length > 1 ? (i ? 1 : -1) * (small ? 52 : 96 * scale) : 0))}
        <text class="mid" {x} y={p.y}>{c.small}<tspan {x} dy={small ? 20 : 30} class="big">{c.big}</tspan></text>
      {/each}
      {#if mix}
        {const p = $derived(xy([8.1, 46.72]))}{const row = $derived(small ? 13 : 21)}{const len = $derived(small ? 46 : 110 * scale)}{const x = $derived(p.x - (small ? 50 : 105 * scale))}{const y = $derived(p.y + (small ? 32 : 50))}
        {#each mix.v as s, i (s.id)}<text class="src" x={x - 6} y={y + row * i + (small ? 9.5 : 14)}>{t(`s.${s.id}`)}</text><rect x={x} y={y + row * i + 2} width={Math.max(0, Math.min(1, (s.v ?? 0) / mix.top)) * len} height={row - 5} fill={`var(--${s.id})`} /><text class="src val" x={x + Math.max(0, Math.min(1, (s.v ?? 0) / mix.top)) * len + 5} y={y + row * i + (small ? 9.5 : 14)}>{s.v === null ? '–' : gwh(s.v)}</text>{/each}
      {/if}
      {#if shades}
        {#each codes as c (c.id)}<text class="code" x={c.x} y={c.y + 4}>{c.text}</text>{/each}
        <g transform={`translate(${small ? 12 : 24} ${height - (small ? 34 : 58)})`}><defs><linearGradient id="shade"><stop offset="0" stop-color="color-mix(in oklab, var(--shade) 6%, var(--land))" /><stop offset="1" stop-color="color-mix(in oklab, var(--shade) 92%, var(--land))" /></linearGradient></defs>
          <text class="cap" y="-7">{shades.cap}</text><rect width={small ? 130 : 220} height="10" fill="url(#shade)" /><text class="cap" y="25">{shades.fmt(shades.lo)}</text><text class="cap end" x={small ? 130 : 220} y="25">{shades.fmt(shades.hi)}</text></g>
      {/if}
      {#each tanks as k (k.id)}
        <g class={[app.lake && app.lake !== k.id && 'dim', app.lake === k.id && 'on']} transform={`translate(${k.x - k.side / 2} ${k.y - k.side / 2})`}>
          <rect class="tank" width={k.side} height={k.side} />
          {#if k.pct !== null}<rect class="fill" y={k.side * (1 - k.pct / 100)} width={k.side} height={(k.side * k.pct) / 100} />{/if}
          <text class="mid" x={k.side / 2} y={-8}>{t(`l.${k.id}`)}</text><text class="pct" x={k.side / 2} y={k.side - 9}>{k.pct === null ? '–' : percent(k.pct, 0)}</text>
        </g>
      {/each}
    </svg>
  {/if}
</div>
{#if zoomable}<div class="buttons"><button onclick={() => zoomAt(width / 2, height / 2, 1.6)} aria-label={t('g.in')}>+</button><button onclick={() => zoomAt(width / 2, height / 2, 1 / 1.6)} aria-label={t('g.out')}>−</button></div>{/if}

<style>
  .map { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--abroad); }
  .zoom { cursor: grab; touch-action: pan-y; }
  svg { position: absolute; inset: 0; }
  path { vector-effect: non-scaling-stroke; }
  .abroad { fill: var(--abroad); } .borders { fill: none; stroke: var(--paper); stroke-width: 1; }
  .canton { fill: var(--land); stroke: var(--line); stroke-width: 0.8; }
  .water { fill: var(--water); opacity: 0.55; }
  .wire { fill: none; stroke: var(--ink-2); stroke-linejoin: round; } .wire.gap { stroke: var(--paper); }
  .flow, .run { fill: none; stroke: var(--flow); stroke-linecap: butt; }
  .head { fill: var(--flow); }
  .run { stroke: var(--on-flow); stroke-dasharray: 4 18; opacity: 0.8; animation: run 0.9s linear infinite; }
  @keyframes run { from { stroke-dashoffset: 22; } to { stroke-dashoffset: 0; } }
  @media (prefers-reduced-motion: reduce) { .run { animation: none; opacity: 0; } }
  text { text-anchor: middle; font-size: 14px; fill: var(--ink); paint-order: stroke; stroke: var(--halo); stroke-width: 4px; stroke-linejoin: round; }
  .name { font-weight: 650; stroke: var(--abroad); } .v { font-weight: 450; }
  .mid { font-size: 14px; font-weight: 600; } .big { font-size: 28px; font-weight: 700; }
  .shaded { stroke: var(--paper); stroke-width: 1; } .chosen { fill: none; stroke: var(--ink); stroke-width: 3; }
  .code { font-size: 12px; font-weight: 650; } .cap { text-anchor: start; font-size: 13px; stroke: var(--abroad); } .end { text-anchor: end; }
  .src { text-anchor: end; font-size: 13px; } .val { text-anchor: start; font-weight: 650; }
  .pick { cursor: pointer; } .dim { opacity: 0.45; } .on .tank { stroke: var(--ink); stroke-width: 3.5; }
  .tank { fill: var(--paper); stroke: var(--ink-2); stroke-width: 1.5; } .fill { fill: var(--water); }
  .pct { font-size: 20px; font-weight: 700; stroke: none; }
  .buttons { position: absolute; right: 14px; bottom: 14px; display: grid; gap: 4px; }
  .buttons button { width: 40px; height: 40px; font-size: 22px; line-height: 1; border: 1px solid var(--ink-3); border-radius: 4px; background: var(--paper); }
  @media (max-width: 760px) { text { font-size: 12.5px; } .mid { font-size: 12px; } .big { font-size: 18px; } .pct { font-size: 14px; } .src { font-size: 11px; } .code { font-size: 10.5px; } .cap { font-size: 12px; } }
</style>
