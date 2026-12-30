<script lang="ts">
  import { dateMs, fmtDay, mw, whole } from '../lib/format.ts';
  import { grid, lower, plants, stations } from '../lib/geo.svelte.ts';
  import { t } from '../lib/i18n.ts';
  import { app } from '../lib/state.svelte.ts';
  import { KINDS, type Kind } from '../lib/kinds.ts';
  import NoFile from './NoFile.svelte';
  import Search from './Search.svelte';
  import StationCard from './StationCard.svelte';
  import { LINE, VOLTAGES } from '../lib/voltages.ts';
  void grid.load(); void plants.load();
  const f = $derived(plants.value);
  const kinds = $derived(KINDS.map(k => { const l = (f?.plants ?? []).filter(p => p.k === k); return { k, n: l.length, mw: l.reduce((s, p) => s + p.mw, 0) }; }).sort((a, b) => b.mw - a.mw)), top = $derived(Math.max(1, ...kinds.map(k => k.mw)));
  const all = $derived((f?.plants ?? []).map((p, i) => ({ p, i, k: p.k as Kind }))), largest = $derived(all.filter(x => app.kinds.includes(x.k)).slice(0, 25)), picked = $derived(app.pick === null ? null : (f?.plants[app.pick] ?? null));
  $effect(() => { if (picked && !app.kinds.includes(picked.k as Kind)) app.choose(null); }); // its type was switched off
  const small = $derived(Object.values(f?.solar ?? {}).reduce((s, c) => ({ n: s.n + c.n, mw: s.mw + c.mw }), { n: 0, mw: 0 }));
  const lost = $derived(Object.values(f?.lost ?? {}).reduce((s, c) => ({ n: s.n + c.n, mw: s.mw + c.mw }), { n: 0, mw: 0 }));
</script>

{#if f}
  <p class="time">{t('g.fetched', { date: fmtDay(dateMs(f.asOf)) })}</p>
  <div aria-live="polite">
    {#if app.site !== null}<StationCard />
    {:else if picked}<div class="card"><strong>{picked.n}</strong><span>{t(`s.${picked.k as Kind}`)}{picked.c ? `, ${picked.c}` : ''}</span><span>{t('g.power', { v: mw(picked.mw) })}</span>{#if 'y' in picked && picked.y}<span>{t('g.since', { y: String(picked.y) })}</span>{/if}</div>
    {:else}<p class="time">{t('g.hint')}</p>{/if}
  </div>
  <h2>{t('g.lines')}</h2>
  <ul class="switches">{#each VOLTAGES as v (v)}{const l = $derived(LINE[v])}<li><label><input type="checkbox" checked={app.lines.includes(v)} onchange={() => app.showLine(v)} /><svg width="44" height="10" aria-hidden="true"><line x2="44" y1="5" y2="5" stroke-width={l.w} stroke-dasharray={l.dash} />{#if l.gap}<line class="core" x2="44" y1="5" y2="5" stroke-width={l.gap} />{/if}</svg>{t(`v.${v}`)}</label></li>{/each}</ul>
  {#if grid.state === 'failed' || lower.state === 'failed'}<NoFile file={{ state: 'failed' }} />{/if}
  {#if grid.value}<p class="time">{t('g.linesNote', { date: fmtDay(dateMs(grid.value.asOf)) })}</p>{/if}
  <h2>{t('st.title')}</h2>
  <ul class="switches"><li><label><input type="checkbox" checked={app.stations} onchange={e => app.showStations(e.currentTarget.checked)} /><svg width="44" height="14" aria-hidden="true"><rect x="16.5" y="1.5" width="11" height="11" /></svg>{t('st.show')}</label></li></ul>
  {#if app.stations && stations.value}
    <Search label={t('st.find')} items={stations.value.stations.map((s, i) => ({ i, name: s.n || `${t('st.unnamed')}, ${s.o}`, note: `${s.kv.join(' / ')} kV, ${s.c}` }))} chosen={app.site} pick={i => app.chooseSite(i, true)} />
    <p class="time">{t('st.which')} {t('st.left', { n: whole(stations.value.left) })}</p>
  {:else if app.stations}<NoFile file={stations} />{/if}
  <h2>{t('g.kinds')}</h2>
  <ul class="switches"><li><label><input type="checkbox" checked={app.kinds.length === KINDS.length} indeterminate={app.kinds.length > 0 && app.kinds.length < KINDS.length} onchange={e => app.showKinds(e.currentTarget.checked ? KINDS : [])} />{t('v.plants')}</label></li></ul>
  <ul class="bars kinds">{#each kinds as k (k.k)}<li><label><input type="checkbox" checked={app.kinds.includes(k.k)} onchange={() => app.showKind(k.k)} />{t(`s.${k.k}`)} <em>{t('g.count', { n: whole(k.n) })}</em></label><span class="mw">{mw(k.mw)}</span><span class="track"><span class="bar" style:width={`${(100 * k.mw) / top}%`} style:background={`var(--${k.k})`}></span></span></li>{/each}</ul>
  <p class="time">{t('g.size')}</p>
  <p class="gap">{t('g.solar', { n: whole(small.n), mw: mw(small.mw) })}</p>
  <Search label={t('g.find')} items={all.map(x => ({ i: x.i, name: x.p.n, note: `${t(`s.${x.k}`)}, ${mw(x.p.mw)}` }))} chosen={app.pick} pick={i => app.choose(i, f.plants[i]!.k as Kind)} />
  <h2>{t('g.largest')}</h2>
  <ul class="list">{#each largest as { p, i, k } (i)}<li><button aria-pressed={app.pick === i} onclick={() => app.choose(i)}><i style:background={`var(--${p.k})`}></i><span>{p.n} <em>{t(`s.${k}`)}{p.c ? `, ${p.c}` : ''}</em></span><b>{mw(p.mw)}</b></button></li>{/each}</ul>
  <div class="notes"><p>{t('g.lost', { n: whole(lost.n), mw: mw(lost.mw) })}</p><p>{t('src', { s: `${t('org')}, geodienste.ch, swisstopo` })}</p></div>
{:else}<NoFile file={plants} />{/if}

<style>
  .switches { list-style: none; margin: 0 0 8px; padding: 0; } .switches label { display: flex; align-items: center; gap: 10px; min-height: 36px; cursor: pointer; } .switches input { width: 18px; height: 18px; margin: 0; accent-color: var(--ink); } .kinds li { align-items: center; } .kinds label { display: flex; align-items: center; gap: 8px; min-height: 30px; cursor: pointer; } .kinds input { width: 18px; height: 18px; margin: 0; accent-color: var(--ink); }
  .card { display: grid; gap: 3px; border-left: 3px solid var(--ink-3); padding: 2px 0 2px 10px; margin: 8px 0 12px; } .card strong { font-size: 17px; }
  line { stroke: var(--ink-2); } .core { stroke: var(--paper); } rect { fill: var(--paper); stroke: var(--ink); stroke-width: 1.4; } .list button { display: grid; grid-template-columns: 12px 1fr auto; gap: 8px; align-items: center; width: 100%; min-height: 34px; border: 0; border-bottom: 1px solid var(--track); background: none; text-align: left; padding: 2px 4px; } .list button[aria-pressed='true'] { background: var(--land-on); }
  .list i { width: 11px; height: 11px; border-radius: 50%; } b { font-weight: 600; white-space: nowrap; }
</style>
