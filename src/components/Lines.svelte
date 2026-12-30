<script lang="ts">
  // Line chart with a reading line. The pointer, touch and arrow keys all move the same hidden slider.
  import type { Series } from '../data/types.ts';
  import { inside } from '../lib/format.ts';
  import { t } from '../lib/i18n.ts';
  import Save from './Save.svelte';

  interface Line { label: string; values: Series; color?: string; width?: number; dash?: string; faint?: number; legend?: boolean }
  let { label, lines, when, ticks, fmt, height = 110, domain, reference, band, fill = false, resting, exact, save }: {
    label: string; lines: Line[]; when: (i: number) => string; ticks: { i: number; label: string }[]; fmt: (v: number) => string;
    height?: number; domain?: [number, number]; reference?: { v: number; label: string }; fill?: boolean;
    /** Shaded range behind the lines. */
    band?: { label: string; lo: Series; hi: Series };
    /** Point read out while nothing is selected. Default: the last value. */
    resting?: number;
    /** Format of the value read out, when finer than the axis. */
    exact?: (v: number) => string;
    /** Makes the chart downloadable. `stamp` is the machine-readable name of a point. */
    save?: { title: string; source: string; unit: string; stamp: (i: number) => string };
  } = $props();

  const LEFT = 46, TOP = 8;
  let svg = $state<SVGSVGElement>();
  let width = $state(0);
  let at = $state<number | null>(null);
  const n = $derived(Math.max(1, ...lines.map(l => l.values.length)));
  const range = $derived.by((): [number, number] => {
    if (domain) return domain;
    let lo = 0, hi = reference?.v ?? 0;
    for (const l of lines) for (const v of l.values) if (v !== null) { if (v < lo) lo = v; if (v > hi) hi = v; }
    return [lo, hi === lo ? lo + 1 : hi];
  });
  const marks = $derived.by(() => {
    const span = range[1] - range[0], raw = span / 4, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => s >= raw)!;
    const out: number[] = [];
    for (let v = Math.ceil(range[0] / step) * step; v <= range[1] + step * 1e-6; v += step) out.push(Math.abs(v) < step / 1e6 ? 0 : v);
    return out;
  });
  const x = (i: number) => LEFT + ((width - LEFT - 6) * i) / Math.max(1, n - 1);
  const y = (v: number) => TOP + (height - TOP - 4) * (1 - (v - range[0]) / (range[1] - range[0]));
  /** A gap in the data is a gap in the line. */
  const path = (s: Series) => { let d = '', pen = false; s.forEach((v, i) => { if (v === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; pen = true; }); return d; };
  const lastIndex = $derived(Math.max(0, ...lines.map(l => l.values.findLastIndex(v => v !== null))));
  const index = $derived(Math.min(n - 1, at ?? resting ?? lastIndex));
  const read = (l: Line) => { const v = l.values[index]; return v == null ? '–' : (exact ?? fmt)(v); };
  const move = (e: PointerEvent) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); at = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left - LEFT) / (b.width - LEFT - 6)) * (n - 1)))); };
</script>

<div class="chart">
  <div class="read" aria-hidden="true">
    <span class="when">{when(index)}</span>
    {#each lines as l (l.label)}{#if l.legend !== false}<span class="key"><svg width="16" height="8"><line x1="0" x2="16" y1="4" y2="4" stroke={l.color ?? 'var(--ink)'} stroke-width={l.width ?? 2} stroke-dasharray={l.dash} opacity={l.faint ?? 1} /></svg>{#if lines.length > 1}{l.label}&nbsp;{/if}<b>{read(l)}</b></span>{/if}{/each}
    {#if band}<span class="key"><i></i>{band.label}&nbsp;<b>{band.lo[index] == null ? '–' : `${(exact ?? fmt)(band.lo[index]!)} – ${(exact ?? fmt)(band.hi[index]!)}`}</b></span>{/if}
  </div>
  <div class="tool">
    {#if save}{const s = $derived(save)}<Save {svg} legend={lines.filter(l => l.legend !== false).map(l => ({ label: l.label, color: l.color ?? 'var(--ink)' }))}
      table={() => ({ title: s.title, source: s.source, head: [t('save.time'), ...lines.map(l => `${l.label} (${s.unit})`), ...(band ? [`${band.label}, min (${s.unit})`, `${band.label}, max (${s.unit})`] : [])], rows: Array.from({ length: n }, (_, i) => [s.stamp(i), ...lines.map(l => l.values[i] ?? null), ...(band ? [band.lo[i] ?? null, band.hi[i] ?? null] : [])]) })} />{/if}
  </div>
  <div class="plot" bind:clientWidth={width} style:height={`${height + 18}px`}>
    {#if width > 0}
      <svg bind:this={svg} {width} height={height + 18} aria-hidden="true">
        {#each marks as m (m)}<line class="grid" x1={LEFT} x2={width - 6} y1={y(m)} y2={y(m)} /><text class="y" x={LEFT - 6} y={y(m) + 4}>{fmt(m)}</text>{/each}
        {#if band}<path class="band" d={band.lo.map((v, i) => (v === null ? '' : `M${x(i - 0.5)} ${y(v)}H${x(i + 0.5)}V${y(band.hi[i]!)}H${x(i - 0.5)}z`)).join('')} fill="var(--band)" />{/if}
        {#if range[0] < 0}<line class="zero" x1={LEFT} x2={width - 6} y1={y(0)} y2={y(0)} />{/if}
        {#if fill && lines[0]}<path d={`M${x(0)} ${y(0)}` + path(lines[0].values.map(v => v ?? 0)).replace('M', 'L') + `L${x(lines[0].values.length - 1)} ${y(0)}z`} fill={lines[0].color ?? 'var(--ink)'} opacity="0.14" />{/if}
        {#each lines as l (l.label)}<path d={path(l.values)} fill="none" stroke={l.color ?? 'var(--ink)'} stroke-width={l.width ?? 2} stroke-dasharray={l.dash} stroke-linejoin="round" opacity={l.faint ?? 1} />{/each}
        {#each lines as l (l.label)}{#each l.values as v, i (i)}{#if v !== null && l.values[i - 1] == null && l.values[i + 1] == null}<circle cx={x(i)} cy={y(v)} r="2.8" fill={l.color ?? 'var(--ink)'} />{/if}{/each}{/each}
        {#if reference}<line class="ref" x1={LEFT} x2={width - 6} y1={y(reference.v)} y2={y(reference.v)} /><text class="reflabel" x={width - 6} y={y(reference.v) + (y(reference.v) < 16 ? 14 : -5)}>{reference.label}</text>{/if}
        {#if at !== null}<line class="cross" x1={x(index)} x2={x(index)} y1={TOP - 4} y2={height} />{#each lines as l (l.label)}{#if l.legend !== false && l.values[index] != null}<circle cx={x(index)} cy={y(l.values[index]!)} r="3.5" fill={l.color ?? 'var(--ink)'} />{/if}{/each}{/if}
        {#each ticks.filter(k => k.i < n) as k (k.i)}<text class="x" x={inside(x(k.i), k.label, width)} y={height + 14}>{k.label}</text>{/each}
      </svg>
    {/if}
    <input type="range" min="0" max={n - 1} value={index} aria-label={label} aria-valuetext={`${when(index)}. ${lines.filter(l => l.legend !== false).map(l => `${l.label} ${read(l)}`).join('. ')}`}
      oninput={e => (at = Number(e.currentTarget.value))} onpointermove={move} onpointerleave={() => (at = null)} onblur={() => (at = null)} />
  </div>
</div>

<style>
  .chart { margin: 4px 0 10px; display: flex; flex-direction: column; }
  .tool { display: flex; order: 2; }
  .read { display: flex; flex-wrap: wrap; gap: 0 12px; font-size: 13px; color: var(--ink-2); min-height: 19px; }
  .key { white-space: nowrap; display: inline-flex; align-items: center; }
  .key svg { margin-right: 4px; }
  .key i { width: 16px; height: 10px; margin-right: 4px; background: var(--band); border: 1px solid var(--line); }
  b { color: var(--ink); font-weight: 600; }
  .plot { position: relative; }
  .plot > svg { position: absolute; inset: 0; width: 100%; }
  text { font-size: 12px; fill: var(--ink-2); }
  .y { text-anchor: end; }
  .x { text-anchor: start; }
  .grid { stroke: var(--line); stroke-width: 0.6; }
  .zero { stroke: var(--ink-3); stroke-width: 1; }
  .ref { stroke: var(--ink); stroke-width: 1; stroke-dasharray: 5 3; }
  .reflabel { text-anchor: end; fill: var(--ink); paint-order: stroke; stroke: var(--paper); stroke-width: 3px; }
  .cross { stroke: var(--ink-2); stroke-width: 1; }
  input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: crosshair; touch-action: pan-y; }
  .plot:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
