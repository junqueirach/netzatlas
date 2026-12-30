<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../lib/state.svelte.ts';
  interface Item { /** Place in its file. */ i: number; n: string; v: number; fill: string; at: number[]; dim?: boolean }
  interface Square { i: number; n: string; kv: number[]; at: number[] }
  export interface Hit { i: number; square: boolean }
  let { items, squares = [], full, fmt, xy, zoom, small, width, height }: { items: Item[]; squares?: Square[]; /** Value of the largest circle. */ full: number; fmt: (v: number) => string; xy: (p: [number, number]) => { x: number; y: number }; zoom: number; small: boolean; width: number; height: number } = $props();
  const dots = $derived(items.map(p => ({ p, i: p.i, ...xy(p.at as [number, number]), r: Math.max(1.6, Math.sqrt(p.v / full) * (small ? 13 : 26)) * Math.sqrt(zoom) })).filter(d => d.x > -40 && d.y > -40 && d.x < width + 40 && d.y < height + 40));
  const boxes = $derived(squares.map(s => ({ s, i: s.i, ...xy(s.at as [number, number]), r: (s.kv[0]! >= 220 ? 4.2 : 3) * (small ? 0.65 : 1) * Math.sqrt(zoom) })).filter(d => d.x > -40 && d.y > -40 && d.x < width + 40 && d.y < height + 40));
  const names = $derived.by(() => {
    const out: { p: (typeof dots)[number]['p']; i: number; x: number; y: number; w: number }[] = [];
    for (const d of dots) {
      if (d.p.dim) continue;
      if (out.length >= (small ? 3 : 7) * Math.min(4, zoom)) break;
      const w = d.p.n.length * 7 + 8, y = d.y - d.r - 19;
      if (d.x - w / 2 < 4 || d.x + w / 2 > width - 4 || y < 14 || out.some(o => Math.abs(o.x - d.x) < (o.w + w) / 2 && Math.abs(o.y - y) < 34)) continue;
      out.push({ p: d.p, i: d.i, x: d.x, y, w });
    }
    return out;
  });
  let over = $state.raw<Hit | null>(null);
  const tip = $derived.by(() => {
    const square = over ? over.square : app.site !== null, i = over ? over.i : square ? app.site : app.pick;
    if (square) { const b = boxes.find(d => d.i === i); return b ? { ...b, square, n: b.s.n, text: `${b.s.kv.join(' / ')} kV` } : null; }
    const d = dots.find(d => d.i === i); return d ? { ...d, square, n: d.p.n, text: fmt(d.p.v) } : null;
  });
  export const leave = (): void => { over = null; };
  // What was under the pointer may be gone, or another one chosen in the list.
  $effect(() => { void [app.pick, app.site, app.tab, app.dams, app.stations, app.kinds]; untrack(leave); });
  /** What is under the pointer. Squares lie on top. */
  export function find(x: number, y: number): Hit | null {
    let best: Hit | null = null, score = small ? 14 : 8;
    for (const d of dots) { const gap = Math.hypot(d.x - x, d.y - y) - d.r, s = gap <= 0 ? d.r / 1000 - 1 : gap; if (s < score) { score = s; best = { i: d.i, square: false }; } }
    for (const b of boxes) { const gap = Math.max(Math.abs(b.x - x), Math.abs(b.y - y)) - b.r, s = gap <= 1 ? gap - 50 : gap; if (s < score) { score = s; best = { i: b.i, square: true }; } }
    return best;
  }
  export function hover(x: number, y: number): void { over = find(x, y); }
</script>

{#each dots as d (d.i)}<circle cx={d.x} cy={d.y} r={d.r} fill={d.p.fill} opacity={d.p.dim ? 0.25 : 1} />{/each}
{#each boxes as b (b.i)}<rect class="station" x={b.x - b.r} y={b.y - b.r} width={2 * b.r} height={2 * b.r} />{/each}
{#each names.filter(n => !tip || ((tip.square || n.i !== tip.i) && Math.hypot(n.x - tip.x, n.y - tip.y) > 90)) as n (n.i)}<text x={n.x} y={n.y}>{n.p.n}<tspan x={n.x} dy="14" class="v">{fmt(n.p.v)}</tspan></text>{/each}
{#if tip}{#if tip.square}<rect class="ring" x={tip.x - tip.r - 3} y={tip.y - tip.r - 3} width={2 * tip.r + 6} height={2 * tip.r + 6} />{:else}<circle class="ring" cx={tip.x} cy={tip.y} r={tip.r + 3} />{/if}<text class="tip" x={Math.max(80, Math.min(width - 80, tip.x))} y={Math.max(18, tip.y - tip.r - 21)}>{tip.n}<tspan x={Math.max(80, Math.min(width - 80, tip.x))} dy="14" class="v">{tip.text}</tspan></text>{/if}

<style>
  .station { fill: var(--paper); stroke: var(--ink); stroke-width: 1.4; }
  circle { fill-opacity: 0.75; stroke: var(--land); stroke-width: 0.8; } .ring { fill: none; stroke: var(--ink); stroke-width: 2; }
  text { text-anchor: middle; font-size: 13px; font-weight: 600; fill: var(--ink); paint-order: stroke; stroke: var(--halo); stroke-width: 3.5px; stroke-linejoin: round; } .v { font-weight: 400; } .tip { stroke: var(--paper); stroke-width: 7px; }
</style>
