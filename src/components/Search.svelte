<script lang="ts" module>
  export interface Item { i: number; name: string; note: string }
</script>
<script lang="ts">
  // The way to a plant or substation for the keyboard and for screen readers, and to those too small to click.
  import { tick } from 'svelte';
  import { t } from '../lib/i18n.ts';

  let { label, items, chosen, pick }: { label: string; items: Item[]; chosen: number | null; pick: (i: number) => void } = $props();
  let asked = $state(''), many = $state(8);
  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const q = $derived(plain(asked));
  const found = $derived(q.length < 2 ? [] : items.map(s => ({ s, at: plain(s.name).indexOf(q) })).filter(x => x.at >= 0).sort((a, b) => a.at - b.at).map(x => x.s));
  async function choose(i: number) { pick(i); await tick(); document.querySelector('.panel .card')?.scrollIntoView({ block: 'nearest' }); }
</script>

<label><span>{label}</span><input type="search" bind:value={asked} oninput={() => (many = 8)} autocomplete="off" /></label>
{#if q.length > 1}
  <ul aria-live="polite">
    {#each found.slice(0, many) as s (s.i)}<li><button aria-pressed={chosen === s.i} onclick={() => choose(s.i)}><span>{s.name}</span><em>{s.note}</em></button></li>{:else}<li>{t('find.none')}</li>{/each}
  </ul>
  {#if found.length > many}<button class="more" onclick={() => (many += 24)}>{t('find.more')}</button>{/if}
{/if}

<style>
  label { display: grid; gap: 3px; margin: 8px 0; } input { font: inherit; color: inherit; width: 100%; min-height: 38px; padding: 0 10px; border: 1px solid var(--ink-3); border-radius: 4px; background: var(--paper); }
  ul { list-style: none; margin: 0 0 8px; padding: 0; } li button { display: flex; justify-content: space-between; gap: 10px; width: 100%; min-height: 34px; padding: 4px; border: 0; border-bottom: 1px solid var(--track); background: none; text-align: left; }
  li button[aria-pressed='true'] { background: var(--land-on); } em { font-style: normal; color: var(--ink-2); font-size: 13px; text-align: right; }
  .more { border: 1px solid var(--ink-3); background: none; border-radius: 18px; padding: 0 12px; min-height: 36px; margin: 0 0 8px; }
</style>
