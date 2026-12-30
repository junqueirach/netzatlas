<script lang="ts">
  import { areaData, areaOf, weeks, yearSum } from '../data/measured.ts';
  import { dayNumber } from '../data/parse.ts';
  import type { MeasuredFile } from '../data/types.ts';
  import { dateMs, fmtDay, fmtDayShort, fmtMonth, fmtMonthYear, gwh, mw, ofDay, whole } from '../lib/format.ts';
  import { plants } from '../lib/geo.svelte.ts';
  import { areaName, cantonName, lang, t } from '../lib/i18n.ts';
  import { app } from '../lib/state.svelte.ts';
  import Lines from './Lines.svelte';
  import Save from './Save.svelte';
  import Term from './Term.svelte';
  let { f }: { f: MeasuredFile } = $props();
  void plants.load();
  const ids = $derived(Object.keys(f.groups).filter(g => g.length > 1)), cantons = $derived(ids.flatMap(g => g.split('-')).sort((a, b) => cantonName(a).localeCompare(cantonName(b), lang)));
  const area = $derived(app.canton ? areaOf(f, app.canton) : null), a = $derived(areaData(f, area)), use = $derived(yearSum(f, a.use)), made = $derived(yearSum(f, a.made));
  const by = $derived(app.shade === 'made' ? 'made' : 'use'), ranked = $derived(ids.map(id => ({ id, v: yearSum(f, f.groups[id]![by]) })).sort((x, y) => y.v - x.v));
  const nuclear = $derived((plants.value?.plants ?? []).filter(p => p.k === 'nuclear' && area?.split('-').includes(p.c)).map(p => `${p.n} (${mw(p.mw)})`).join(', '));
  const first = $derived(dayNumber(f.start)), wUse = $derived(weeks(f, a.use)), wMade = $derived(weeks(f, a.made)), weekDay = (k: number) => ofDay(first + wUse.at + 7 * k);
  const weekTicks = $derived(f.months.filter((_, i) => i % 3 === 0).map(m => ({ i: Math.max(0, Math.round((dayNumber(`${m}-01`) - first - wUse.at) / 7)), label: fmtMonth(dateMs(m)) })));
  let month = $state<string | null>(null);
  const m = $derived(month && f.months.includes(month) ? f.months.indexOf(month) : f.months.length - 1);
  const span = $derived(t('k.period', { from: fmtDay(dateMs(`${f.months[0]}-01`)), to: fmtDay(dateMs(f.dataTo)) }));
  const source = $derived(`Swissgrid, EnergieUebersichtCH, ${f.dataTo}`);
  const pair = (u: number[], p: number[]) => [{ label: t('m.consumption'), values: u, color: 'var(--ink)' }, { label: t('m.production'), values: p, color: 'var(--shade)', dash: '6 3' }];
</script>

<label>{t('k.choose')} <select value={app.canton ?? ''} onchange={e => app.showCanton(e.currentTarget.value || null)}><option value="">{t('l.all')}</option>{#each cantons as id (id)}<option value={id}>{cantonName(id)}</option>{/each}</select></label>
<p class="hero">{gwh(use)}</p>
<p class="herolabel">{t('q.use')}</p>
<p class="time">{span}</p>
<div class="gap"><Term label={t('q.what')} help={t('q.method')} /></div>
{#if !area}<p class="time">{t('q.areas')}</p>{:else if area.includes('-')}<p>{t('q.together', { list: areaName(area) })}</p>{/if}
<ul class="rows"><li><span>{t('q.made')}</span><b>{gwh(made)}</b></li><li><span>{t(made >= use ? 'q.over' : 'q.short')}</span><b>{gwh(Math.abs(made - use))}</b></li></ul>
{#if nuclear}<p class="time">{t('q.nuclear', { list: nuclear })}</p>{/if}

<h2>{t('q.year')}</h2>
<Lines label={t('chart.read', { label: t('q.year') })} lines={pair(wUse.v, wMade.v)} when={k => t('k.period', { from: fmtDayShort(weekDay(k)), to: fmtDay(weekDay(k) + 6 * 86400e3) })} ticks={weekTicks} fmt={whole} exact={gwh} save={{ title: `${t('q.year')} ${area ? areaName(area) : t('ch')}`, source, unit: 'GWh', stamp: k => new Date(weekDay(k)).toISOString().slice(0, 10) }} />
<h2>{t('q.day')}</h2>
<label>{t('q.month')} <select value={f.months[m]} onchange={e => (month = e.currentTarget.value)}>{#each f.months as x (x)}<option value={x}>{fmtMonthYear(dateMs(x))}</option>{/each}</select></label>
<Lines label={t('chart.read', { label: t('q.day') })} lines={pair(a.dayUse[m]!, a.dayMade[m]!)} when={h => `${h}:00–${h + 1}:00`} ticks={[0, 6, 12, 18].map(i => ({ i, label: `${i}:00` }))} fmt={whole} exact={mw} save={{ title: `${t('q.day')} ${area ? areaName(area) : t('ch')} ${f.months[m]}`, source, unit: 'MW', stamp: h => `${String(h).padStart(2, '0')}:00` }} />

<h2>{t('k.rank')}</h2>
<label>{t('k.shadeBy')} <select value={by} onchange={e => app.showShade(e.currentTarget.value === 'made' ? 'made' : 'use')}><option value="use">{t('q.use')}</option><option value="made">{t('q.made')}</option></select></label>
<ul class="rank">{#each ranked as r (r.id)}<li><button aria-pressed={area === r.id} onclick={() => app.showCanton(area === r.id ? null : r.id.slice(0, 2))}><span>{areaName(r.id)}</span><b>{gwh(r.v)}</b><i><i style:width={`${(100 * r.v) / ranked[0]!.v}%`}></i></i></button></li>{/each}</ul>
<Save table={() => ({ title: t('tab.cantons'), source, head: [t('k.choose'), `${t('q.use')} (GWh)`, `${t('q.made')} (GWh)`], rows: Object.entries(f.groups).map(([id, x]) => [areaName(id), Math.round(yearSum(f, x.use) * 10) / 10, Math.round(yearSum(f, x.made) * 10) / 10]) })} />
<div class="notes"><p>{t('q.rest', { made: gwh(yearSum(f, f.groups.X!.made)), use: gwh(yearSum(f, f.groups.X!.use)), fm: gwh(yearSum(f, f.groups.A!.made)), fu: gwh(yearSum(f, f.groups.A!.use)) })}</p><p>{t('q.small')}</p><p>{t('src', { s: 'Swissgrid' })} (<a href="https://www.swissgrid.ch/en/home/operation/grid-data/generation.html" rel="noopener">swissgrid.ch</a>)</p></div>

<style>
  label { display: block; margin: 8px 0; } select { font: inherit; color: inherit; background: var(--paper); border: 1px solid var(--ink-3); border-radius: 4px; min-height: 38px; max-width: 100%; padding: 0 8px; margin-left: 6px; }
  .rank { list-style: none; margin: 0 0 10px; padding: 0; } .rank button { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; width: 100%; padding: 5px 4px; border: 0; background: none; text-align: left; } .rank button[aria-pressed='true'] { background: var(--land-on); }
  .rank b { font-weight: 600; white-space: nowrap; } .rank button > i { grid-column: 1 / -1; height: 6px; background: var(--track); } .rank i i { display: block; height: 100%; background: var(--shade); }
</style>
