<script lang="ts">
  import { dateMs, fmtDay, mw, whole } from '../lib/format.ts';
  import { plants, stations } from '../lib/geo.svelte.ts';
  import { t } from '../lib/i18n.ts';
  import type { Kind } from '../lib/kinds.ts';
  import { app } from '../lib/state.svelte.ts';

  const f = $derived(stations.value), s = $derived(app.site === null ? null : (f?.stations[app.site] ?? null));
  const km = (a: number[], b: number[]) => Math.hypot((a[0]! - b[0]!) * 76.2, (a[1]! - b[1]!) * 111.2);
  const near = $derived(s ? (plants.value?.plants ?? []).map((p, i) => ({ p, i })).filter(x => km(x.p.at, s.at) <= 1.5) : []);
</script>

{#if s && f}
  <div class="card">
    <strong>{s.n || t('st.unnamed')}</strong>
    <span>{t(s.rail ? 'st.rail' : 'st.public')}, {s.c}</span>
    <span>{t('st.owner', { v: s.o })}</span>
    <span>{t('st.voltages', { v: s.kv.join(' / ') })}</span>
    {#if s.li.length}<details><summary>{t('st.lines', { n: whole(s.li.length) })}</summary><ul>{#each s.li as l (l)}<li>{l}</li>{/each}</ul></details>{:else}<span>{t('st.noNames')}</span>{/if}
    <span class="time">{t('st.derived')}</span>
    {#if near.length}<h3>{t('st.near')}</h3><ul>{#each near as x (x.i)}<li><button onclick={() => app.choose(x.i, x.p.k as Kind)}><i style:background={`var(--${x.p.k})`}></i><span>{x.p.n} <em>{t(`s.${x.p.k as Kind}`)}</em></span><b>{mw(x.p.mw)}</b></button></li>{/each}</ul>{/if}
    <p class="gap">{t('st.live')}</p>
    <span class="time">{t('g.linesNote', { date: fmtDay(dateMs(f.asOf)) })}</span>
  </div>
{/if}

<style>
  .card { display: grid; gap: 3px; border-left: 3px solid var(--ink-3); padding: 2px 0 2px 10px; margin: 8px 0 12px; } strong { font-size: 17px; } h3 { margin: 6px 0 0; font-size: 14px; }
  ul { list-style: none; margin: 0; padding: 0; } li { padding: 2px 0; } summary { cursor: pointer; min-height: 28px; } b { font-weight: 600; white-space: nowrap; }
  li button { display: grid; grid-template-columns: 12px 1fr auto; gap: 8px; align-items: center; width: 100%; padding: 3px 0; border: 0; background: none; text-align: left; } i { width: 11px; height: 11px; border-radius: 50%; } em { font-style: normal; color: var(--ink-2); font-size: 13px; }
</style>
