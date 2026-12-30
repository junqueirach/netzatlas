<script lang="ts">
  // Columns above and below zero, each readable by touch, pointer or keyboard.
  import { t } from '../lib/i18n.ts';
  import Save from './Save.svelte';
  let { label, rows, fmt, on, choose, soft, up = 'var(--import)', down = 'var(--export)', save }: { label: string; rows: { key: string; name: string; v: number; /** Shown under the axis, at the first bar of a month. */ tick?: string }[]; fmt: (v: number) => string; on?: string; choose?: (key: string) => void; soft?: string; up?: string; down?: string; save: { title: string; source: string; unit: string } } = $props();
  const H = 130;
  let width = $state(0), svg = $state<SVGSVGElement>(), at = $state<number | null>(null);
  const hi = $derived(Math.max(0, ...rows.map(r => r.v))), lo = $derived(Math.min(0, ...rows.map(r => r.v)));
  const y = (v: number) => 4 + ((hi - v) / (hi - lo || 1)) * (H - 8), w = $derived(width / Math.max(1, rows.length));
  const i = $derived(at ?? (rows.some(r => r.key === on) ? rows.findIndex(r => r.key === on) : rows.length - 1)) , mark = $derived(at ?? (on === undefined || rows.some(r => r.key === on) ? i : -1)), every = $derived(Math.ceil(44 / Math.max(1, w)));
  /** The first bar with room for its label on the left. */
  const from = $derived(Math.max(0, Math.ceil((Math.min(7, rows[0]?.name.length ?? 0) * 3.3 - w / 2) / Math.max(1, w))));
  const move = (e: PointerEvent) => { const b = (e.currentTarget as Element).getBoundingClientRect(); at = Math.max(0, Math.min(rows.length - 1, Math.floor((e.clientX - b.left) / w))); };
</script>

<div class="read" aria-hidden="true">{rows[i]?.name} <b>{rows[i] ? fmt(rows[i]!.v) : '–'}</b></div>
<div class="plot" style:--up={up} style:--down={down} bind:clientWidth={width}>
  <svg bind:this={svg} {width} height={H + 18} aria-hidden="true">
    {#each rows as r, k (r.key)}<rect class={[r.v < 0 && 'out', k === mark && 'on', r.key === soft && 'soft']} x={k * w + 1} width={Math.max(1, w - 2)} y={Math.min(y(0), y(r.v))} height={Math.max(1, Math.abs(y(r.v) - y(0)))} />{#if r.tick}<text x={Math.max(14, Math.min(width - 14, k * w + w / 2))} y={H + 14}>{r.tick}</text>{:else if r.tick === undefined && k >= from && (k - from) % every === 0}<text x={k * w + w / 2} y={H + 14}>{r.name.length > 7 ? r.key.slice(-4) : r.name}</text>{/if}{/each}
    <line x1="0" x2={width} y1={y(0)} y2={y(0)} />
  </svg>
  <input type="range" min="0" max={rows.length - 1} value={i} aria-label={t('chart.read', { label })} aria-valuetext={rows[i] ? `${rows[i]!.name}: ${fmt(rows[i]!.v)}` : ''} oninput={e => { at = Number(e.currentTarget.value); choose?.(rows[at]!.key); }} onpointermove={move} onpointerleave={() => (at = null)} onclick={() => { if (at !== null) choose?.(rows[at]!.key); }} onblur={() => (at = null)} />
</div>
<div class="tool"><Save {svg} table={() => ({ title: save.title, source: save.source, head: [t('save.time'), `${label} (${save.unit})`], rows: rows.map(r => [/^\d{4}-\d\d-\d\d$/.test(r.key) ? r.key : r.name, r.v]) })} /></div>

<style>
  .read { font-size: 13px; color: var(--ink-2); } b { color: var(--ink); }
  .plot { position: relative; height: 148px; } .tool { display: flex; margin: 2px 0 14px; } svg { position: absolute; inset: 0; width: 100%; }
  rect { fill: var(--up); opacity: 0.6; } rect.out { fill: var(--down); opacity: 0.75; } rect.on { opacity: 1; } rect.soft { stroke: var(--ink); stroke-dasharray: 3 2; }
  line { stroke: var(--ink-2); } text { font-size: 12px; fill: var(--ink-2); text-anchor: middle; }
  input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; touch-action: pan-y; } .plot:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
