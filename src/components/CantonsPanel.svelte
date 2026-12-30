<script lang="ts">
  import { GREEN, type Canton } from '../data/types.ts';
  import { dateMs, fmtDay, gwh, mw, perHead, percent } from '../lib/format.ts';
  import { plants } from '../lib/geo.svelte.ts';
  import { cantonName, lang, t } from '../lib/i18n.ts';
  import { files } from '../lib/remote.svelte.ts';
  import { app, SHADES } from '../lib/state.svelte.ts';
  import MeasuredPanel from './MeasuredPanel.svelte';
  import NoFile from './NoFile.svelte';
  import Save from './Save.svelte';
  import Term from './Term.svelte';
  void plants.load();
  const COLOR = { water: 'water-power', solar: 'solar', waste: 'waste', biomass: 'biomass', wind: 'wind' } as const;
  const f = $derived(files.cantons.value), c = $derived(f ? (app.canton ? f.cantons[app.canton] ?? null : f.all) : null);
  const made = (x: Canton) => GREEN.reduce((s, g) => s + x.made[g], 0);
  const ids = $derived(f ? Object.keys(f.cantons).sort((a, b) => cantonName(a).localeCompare(cantonName(b), lang)) : []);
  const value = (x: Canton) => (app.shade === 'made' ? made(x) : x[app.shade]);
  const ranked = $derived(f ? Object.entries(f.cantons).map(([id, x]) => ({ id, v: value(x) })).sort((a, b) => b.v - a.v) : []);
  const fmt = $derived(app.shade === 'head' ? perHead : gwh);
  const nuclear = $derived((plants.value?.plants ?? []).filter(p => p.k === 'nuclear' && p.c === app.canton).map(p => `${p.n} (${mw(p.mw)})`).join(', '));
  const span = (p: { from: string; to: string }) => t('k.period', { from: fmtDay(dateMs(p.from)), to: fmtDay(dateMs(p.to)) });
</script>

{#if files.measured.state !== 'failed'}<div class="set" role="group" aria-label={t('q.basis')}><button aria-pressed={!app.model} onclick={() => app.showModel(false)}>{t('q.metered')}</button><button aria-pressed={app.model} onclick={() => app.showModel(true)}>{t('k.estimate')}</button></div>{/if}
{#if !app.model && files.measured.state !== 'failed'}{#if files.measured.value}<MeasuredPanel f={files.measured.value} />{:else}<NoFile file={files.measured} />{/if}
{:else if f && c}
  <label>{t('k.choose')} <select value={app.canton ?? ''} onchange={e => app.showCanton(e.currentTarget.value || null)}><option value="">{t('l.all')}</option>{#each ids as id (id)}<option value={id}>{cantonName(id)}</option>{/each}</select></label>
  <p class="hero">{gwh(c.use)}</p>
  <p class="herolabel">{t('k.use')}</p>
  <p class="time">{span(f.use)}</p>
  <div class="gap"><Term label={t('k.estimate')} help={t('k.method')} /></div>
  <ul class="bars">
    {#each [['home', c.home], ['other', c.use - c.home]] as const as [k, v] (k)}<li><span>{t(`k.${k}`)} <em>{percent((100 * v) / c.use, 0)}</em></span><span class="mw">{gwh(v)}</span><span class="track"><span class="bar" style:width={`${(100 * v) / c.use}%`} style:background="var(--shade)"></span></span></li>{/each}
  </ul>
  <p><strong>{perHead(c.head)}</strong> {t('k.head')}.{#if app.canton}{' '}{t('k.average', { v: perHead(f.all.head) })}.{/if}</p>

  <h2>{t('k.bySource')}</h2>
  <p class="time">{gwh(made(c))}, {span(f.made)}</p>
  <ul class="bars">{#each GREEN as g (g)}<li><span>{t(`n.${g}`)} <em>{percent((100 * c.made[g]) / (made(c) || 1), 0)}</em></span><span class="mw">{gwh(c.made[g])}</span><span class="track"><span class="bar" style:width={`${(100 * c.made[g]) / Math.max(1, ...Object.values(c.made))}%`} style:background={`var(--${COLOR[g]})`}></span></span></li>{/each}</ul>
  <p>{t('k.cover', { p: percent((100 * made(c)) / c.use, 0) })}</p>
  <p class="time">{t('k.nuclear')}{#if nuclear}{' '}{t('k.here', { list: nuclear })}{/if} {t('k.half')}</p>

  <h2>{t('k.rank')}</h2>
  <label>{t('k.shadeBy')} <select value={app.shade} onchange={e => app.showShade(SHADES.find(s => s === e.currentTarget.value)!)}>{#each SHADES as s (s)}<option value={s}>{t(`k.${s}`)}</option>{/each}</select></label>
  <ul class="rank">{#each ranked as r (r.id)}<li><button aria-pressed={app.canton === r.id} onclick={() => app.showCanton(app.canton === r.id ? null : r.id)}><span>{cantonName(r.id)}</span><b>{fmt(r.v)}</b><i><i style:width={`${(100 * r.v) / ranked[0]!.v}%`}></i></i></button></li>{/each}</ul>
  <Save table={() => ({ title: t('tab.cantons'), source: `Energie Reporter (geoimpact, EnergieSchweiz), CC BY 4.0, ${t('k.estimate')}, ${f.use.to}`, head: [t('k.choose'), `${t('k.use')} (GWh)`, `${t('k.home')} (GWh)`, `${t('k.head')} (MWh)`, ...GREEN.map(g => `${t(`n.${g}`)} (GWh)`)], rows: ids.map(id => { const x = f.cantons[id]!; return [cantonName(id), x.use, x.home, x.head, ...GREEN.map(g => x.made[g])]; }) })} />
  <div class="notes"><p>{t('src', { s: 'Energie Reporter' })} (<a href="https://www.energiereporter.ch" rel="noopener">energiereporter.ch</a>), geoimpact, EnergieSchweiz</p></div>
{:else}<NoFile file={files.cantons} />{/if}

<style>
  .set { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 10px 0; }
  .set button { min-height: 36px; padding: 0 11px; border: 1px solid var(--ink-3); border-radius: 18px; background: none; font-size: 14px; }
  .set button[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  label { display: block; margin: 8px 0; } select { font: inherit; color: inherit; background: var(--paper); border: 1px solid var(--ink-3); border-radius: 4px; min-height: 38px; max-width: 100%; padding: 0 8px; margin-left: 6px; }
  .rank { list-style: none; margin: 0 0 10px; padding: 0; } .rank button { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; width: 100%; padding: 5px 4px; border: 0; background: none; text-align: left; } .rank button[aria-pressed='true'] { background: var(--land-on); }
  .rank b { font-weight: 600; } .rank button > i { grid-column: 1 / -1; height: 6px; background: var(--track); } .rank i i { display: block; height: 100%; background: var(--shade); }
</style>
