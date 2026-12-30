<script lang="ts">
  import { extremes, standing, weekly, yearView } from '../data/lakes.ts';
  import { dayNumber, fill } from '../data/parse.ts';
  import { LAKES, regionOf, type Lake } from '../data/types.ts';
  import { cubic, dateMs, fmtDay, fmtDayShort, fmtMonth, gwh, one, percent, whole } from '../lib/format.ts';
  import { dams } from '../lib/geo.svelte.ts';
  import { t } from '../lib/i18n.ts';
  import { files } from '../lib/remote.svelte.ts';
  import { app } from '../lib/state.svelte.ts';
  import Bars from './Bars.svelte';
  import Lines from './Lines.svelte';
  import NoFile from './NoFile.svelte';
  void dams.load();
  const f = $derived(files.lakes.value), last = $derived((f?.days.length ?? 1) - 1), set = $derived<readonly Lake[]>(app.lake ? [app.lake] : LAKES);
  const place = $derived(t(app.lake ? `l.${app.lake}` : 'l.all'));
  const sum = (k: 'stored' | 'max') => set.reduce((s, l) => s + (f![k][l][last] ?? NaN), 0);
  const now = $derived(f ? fill(f, last, set) : null), rank = $derived(f && standing(f, set)), ends = $derived(f && extremes(f, set)), weeks = $derived(f ? weekly(f, 52, set) : []);
  const year = $derived(Number(f?.dataTo.slice(0, 4))), first = $derived(Number(f?.days[0]?.slice(0, 4)));
  let choice = $state<number | null>(null);
  const other = $derived(choice ?? year - 1), view = $derived(f && yearView(f, other, set));
  /** Compared with reported consumption only: estimated days run higher. */
  const days = $derived.by(() => { const d = files.days.value; if (!d || app.lake) return null; const end = dayNumber(d.measuredTo) - dayNumber(d.start) + 1, v = d.consumption.slice(end - 28, end); return v.length === 28 && v.every(x => x !== null) ? sum('stored') / (v.reduce((s: number, x) => s + x!, 0) / 28) : null; });
  const sign = (v: number, fmt: (v: number) => string) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v))}`, change = (v: number) => sign(v, gwh);
  const firsts = (list: string[]) => list.map((d, i) => (i > 0 && d.slice(5, 7) !== list[i - 1]!.slice(5, 7) ? i : -1)).filter(i => i > 0);
  const ticks = $derived(view ? [{ i: 0, label: fmtMonth(dateMs(view.days[0]!)) }, ...firsts(view.days).map(i => ({ i, label: fmtMonth(dateMs(view.days[i]!)) }))].filter((_, k) => k % 2 === 0) : []);
  const turns = $derived(new Set(firsts(weeks.map(w => w.day)).filter((_, k) => k % 2 === 0)));
  const list = $derived((dams.value?.dams ?? []).map((d, i) => ({ d, i })).filter(e => !app.lake || regionOf(e.d.c) === app.lake));
  let all = $state(false);
</script>

{#if f && now !== null}
  <div class="set" role="group" aria-label={t('l.region')}>
    {#each [null, ...LAKES] as l (l)}<button aria-pressed={app.lake === l} onclick={() => app.showLake(l)}>{t(l ? `l.${l}` : 'l.all')}</button>{/each}
  </div>
  <p class="hero">{percent(now)}</p>
  <p class="herolabel">{t('l.stored')}: {t('l.energy', { v: gwh(sum('stored')), max: gwh(sum('max')) })}</p>
  <p class="time">{t('l.asOf', { date: fmtDay(dateMs(f.dataTo)) })}</p>
  {#if rank}{const d = $derived(now - rank.median)}<div class="gap"><strong>{rank.lower === 0 ? t('l.lowest', { y: String(rank.from) }) : rank.lower === rank.n ? t('l.highest', { y: String(rank.from) }) : t('l.rank', { k: String(rank.lower), n: String(rank.n) })}</strong> {t('l.median', { from: String(rank.from), to: String(rank.to), m: percent(rank.median), d: sign(d, one), g: change((d / 100) * sum('max')) })}</div>{/if}
  <ul class="rows facts">
    {#if weeks.at(-1)?.day === f.dataTo}<li><span>{t('l.week')}</span><b>{change(weeks.at(-1)!.v)}</b></li>{/if}
    {#if ends}<li><span>{t('l.high')} <em>{fmtDay(dateMs(ends.high.day))}</em></span><b>{percent(ends.high.v)}</b></li><li><span>{t('l.since')}</span><b>{change(ends.high.since)}</b></li><li><span>{t('l.low')} <em>{fmtDay(dateMs(ends.low.day))}</em></span><b>{percent(ends.low.v)}</b></li>{/if}
  </ul>
  {#if days}<p>{t('l.days', { n: whole(days), date: fmtDay(dateMs(files.days.value!.measuredTo)) })}</p>{/if}

  <h2>{t('l.year')}: {place}</h2>
  <label>{t('l.with')} <select value={other} onchange={e => (choice = Number(e.currentTarget.value))}>{#each Array.from({ length: year - first }, (_, k) => year - 1 - k) as y (y)}<option value={y}>{y}</option>{/each}</select></label>
  {#if view}<Lines label={t('chart.read', { label: `${t('l.stored')}, ${place}` })} height={190} domain={[0, 100]} {ticks} when={i => fmtDayShort(dateMs(view.days[i]!))} fmt={v => percent(v, 0)} resting={Math.max(0, view.now.findLastIndex(v => v !== null))}
    band={{ label: t('l.range', { from: String(first), to: String(year - 1) }), lo: view.lo, hi: view.hi }}
    lines={[{ label: t('l.mid'), values: view.median, color: 'var(--ink-2)', width: 1.4, dash: '2 3' }, { label: String(other), values: view.other, color: 'var(--ink)', width: 1.5 }, { label: String(year), values: view.now, color: 'var(--storage)', width: 3 }]}
    save={{ title: `${t('l.stored')}, ${place}`, source: `${t('org')}, ${f.dataTo}`, unit: '%', stamp: i => view.days[i]! }} />{/if}

  <h2>{t('l.weeks')}: {place}</h2>
  <Bars label={`${t('l.change')}, ${place}`} fmt={change} up="var(--storage)" down="var(--import)" rows={weeks.map((w, i) => ({ key: w.day, name: fmtDayShort(dateMs(w.day)), v: w.v, tick: turns.has(i) ? fmtMonth(dateMs(w.day)) : '' }))} save={{ title: `${t('l.weeks')}, ${place}`, source: `${t('org')}, ${f.dataTo}`, unit: 'GWh' }} />
  <p class="under">{t('l.weeksNote')}</p>

  <h2>{t('l.byRegion')}</h2>
  <ul class="meters">{#each LAKES as l (l)}{const p = $derived(fill(f, last, [l]))}<li><span>{t(`l.${l}`)} <em>{f.stored[l][last] == null || f.max[l][last] == null ? '' : t('l.energy', { v: gwh(f.stored[l][last]!), max: gwh(f.max[l][last]!) })}</em></span><span class="mw">{p === null ? t('status.noData') : percent(p)}</span><span class="track"><span class="bar" style:width={`${p ?? 0}%`} style:background="var(--storage)"></span></span></li>{/each}</ul>
  <p class="time">{t('l.single')}</p>

  <h2>{t('l.damList')}: {place}</h2>
  <div class="set" role="group" aria-label={t('l.show')}><span>{t('l.show')}</span><button aria-pressed={!app.dams} onclick={() => app.showDams(false)}>{t('l.levels')}</button><button aria-pressed={app.dams} onclick={() => app.showDams(true)}>{t('l.dams')}</button></div>
  <ul class="dams">{#each all ? list : list.slice(0, 10) as { d, i } (i)}<li><button aria-pressed={app.dams && app.pick === i} onclick={() => { if (!app.dams) app.showDams(true); app.choose(i); }}><span>{d.n}{'l' in d && d.l ? ` (${d.l})` : ''} <em>{t('l.damLine', { c: d.c, h: whole(d.h), y: String(d.y) })}</em></span><b>{cubic(d.v)}</b></button></li>{/each}</ul>
  {#if !all && list.length > 10}<button class="more" onclick={() => (all = true)}>{t('l.damMore', { n: String(list.length) })}</button>{/if}
  <div class="notes"><p>{t('l.damNote')}</p><p>{t('l.note')}</p><p>{t('l.method')}</p><p>{t('src', { s: t('org') })}</p></div>
{:else}<NoFile file={files.lakes} />{/if}

<style>
  .set { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 10px 0; }
  .set button, .more { min-height: 36px; padding: 0 11px; border: 1px solid var(--ink-3); border-radius: 18px; background: none; font-size: 14px; }
  .set button[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .facts li { display: flex; justify-content: space-between; gap: 10px; } b { font-weight: 600; white-space: nowrap; }
  label { display: block; margin-bottom: 8px; } select { font: inherit; color: inherit; background: var(--paper); border: 1px solid var(--ink-3); border-radius: 4px; min-height: 36px; padding: 0 8px; margin-left: 6px; }
  .dams { list-style: none; margin: 0 0 10px; padding: 0; } .dams button { display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: center; width: 100%; min-height: 38px; border: 0; border-bottom: 1px solid var(--track); background: none; text-align: left; padding: 3px 4px; } .dams button[aria-pressed='true'] { background: var(--land-on); }
</style>
