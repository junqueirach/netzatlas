<script lang="ts">
  // Overview, exchange and price: everything that belongs to the day in the timeline.
  import { dayName, qualityOf, totalOf, unsettled } from '../data/parse.ts';
  import { sameSeason, smooth } from '../data/season.ts';
  import { BORDERS, SOURCES, type DaysFile, type Series } from '../data/types.ts';
  import { euro, fmtDay, fmtDayLong, fmtDayShort, fmtMonth, gwh, ofDay, percent, whole } from '../lib/format.ts';
  import { t } from '../lib/i18n.ts';
  import { app } from '../lib/state.svelte.ts';
  import Lines from './Lines.svelte';
  import Term from './Term.svelte';
  let { f }: { f: DaysFile } = $props();

  const i = $derived(app.index), total = $derived(totalOf(f, i)), net = $derived(f.net[i] ?? null), use = $derived(f.consumption[i] ?? null), price = $derived(f.price[i] ?? null);
  const estimated = $derived(qualityOf(f, app.date) === 'estimated');
  const totals = $derived(f.net.map((_, k) => totalOf(f, k)));
  const range = (s: Series) => sameSeason(s, f.start, i);
  const top = $derived(Math.max(1, ...SOURCES.map(s => f.production[s][i] ?? 0)));
  const reach = $derived(Math.max(1, ...BORDERS.map(b => Math.abs(f.flows[b][i] ?? 0))));
  const from = $derived(app.start - app.first);
  const year = (s: Series) => s.slice(from);
  const ticks = $derived(Array.from({ length: app.end - app.start + 1 }, (_, k) => k).filter(k => { const d = new Date(ofDay(app.start + k)); return d.getUTCDate() === 1 && d.getUTCMonth() % 2 === 0; }).map(k => ({ i: k, label: fmtMonth(ofDay(app.start + k)) })));
  const years = $derived.by(() => { const m = new Map<string, [number, number]>(); f.price.forEach((v, k) => { if (v === null) return; const y = dayName(app.first + k).slice(0, 4), e = m.get(y) ?? [0, 0]; m.set(y, [e[0] + v, e[1] + 1]); }); return [...m].map(([y, [s, n]]) => ({ y, v: s / n })).reverse(); });
  const most = $derived(Math.max(1, ...years.map(y => y.v)));
  const source = $derived(`${t('org')} / ${app.tab === 'overview' ? 'Swissgrid' : 'ENTSO-E'}`);
  /** The period goes with a saved chart, since its axis names months only. */
  const saved = $derived(`${source}, ${dayName(app.start)} – ${dayName(app.end)}`);
</script>

{#snippet usual(s: Series, fmt: (v: number) => string)}{const r = $derived(range(s))}{#if r}<p class="time" title={t('m.usualHelp', { n: String(r.years) })}>{t('m.usual', { lo: fmt(r.lo), hi: fmt(r.hi) })}</p>{/if}{/snippet}

{#snippet key()}<div class="key"><p class="time">{t('time.key')}</p><ul>{#each SOURCES as s (s)}<li><i style:background={`var(--${s})`}></i>{t(`s.${s}`)}</li>{/each}</ul></div>{/snippet}

<p class="time">{fmtDayLong(ofDay(app.shown))}{#if app.tab === 'overview'}{' · '}{t(estimated ? 'status.estimated' : 'status.measured')}{/if}</p>

{#if app.tab === 'overview'}
  <dl class="figures">
    <div><dt>{t('m.production')}</dt><dd>{total === null ? t('status.noData') : gwh(total)}</dd></div>
    <div><dt>{t('m.consumption')}</dt><dd>{use === null ? t('status.noData') : gwh(use)}</dd></div>
    <div><dt>{t(net !== null && net < 0 ? 'm.netOut' : 'm.net')}</dt><dd>{net === null ? t('status.noData') : gwh(Math.abs(net))}</dd></div>
  </dl>
  {#if estimated}<div class="gap"><Term label={t('status.estimated')} help={t('status.estimatedHelp')} /></div>{/if}
  <h2>{t('m.bySource')}</h2>
  <ul class="bars">{#each SOURCES as s (s)}{const v = $derived(f.production[s][i] ?? null)}
    <li><span>{t(`s.${s}`)}{#if v !== null && total}{' '}<em>{v < 0 ? '' : percent((100 * v) / total, 0)}</em>{/if}</span><span class="mw">{v === null ? t('status.noData') : gwh(v)}</span><span class="track"><span class="bar" style:width={`${(100 * Math.max(0, v ?? 0)) / top}%`} style:background={`var(--${s})`}></span></span></li>{/each}</ul>
  <h2><Term label={t('m.consumption')} help={t('m.consumptionHelp')} /></h2>{#if estimated}<p class="time">{t('m.noUsual')}</p>{:else}{@render usual(f.consumption, gwh)}
  <h2>{t('m.production')}</h2>{@render usual(totals, gwh)}{/if}
  <div class="notes"><p>{t('m.gap')}{#if __METERED__}{' '}{t('m.gapMetered')}{/if}</p>{#if unsettled(f, i)}<p>{t('status.unsettled')}</p>{/if}<p>{t('src', { s: source })}</p></div>
{:else if app.tab === 'trade'}
  <p class="hero">{net === null ? t('status.noData') : gwh(Math.abs(net))}</p><p class="herolabel">{t(net !== null && net < 0 ? 'm.netOut' : 'm.net')}</p>{@render usual(f.net, gwh)}
  {#if unsettled(f, i)}<p class="gap">{t('status.unsettled')}</p>{/if}
  <h2>{t('t.byBorder')}</h2>
  <ul class="bars">{#each BORDERS as b (b)}{const v = $derived(f.flows[b][i] ?? null)}
    <li><span>{t(`b.${b}`)} {#if v !== null}<em>{t(v >= 0 ? 'f.import' : 'f.export')}</em>{/if}</span><span class="mw">{v === null ? t('status.noData') : gwh(Math.abs(v))}</span><span class="track"><span class="bar" style:width={`${(100 * Math.abs(v ?? 0)) / reach}%`} style:background={(v ?? 0) >= 0 ? 'var(--import)' : 'var(--export)'}></span></span></li>{/each}</ul>
  <h2>{t('t.chart')}</h2>
  <Lines label={t('chart.read', { label: t('t.chart') })} lines={[{ label: `${t('m.net')}, ${t('t.mean')}`, values: year(smooth(f.net, 7)) }]} when={k => fmtDayShort(ofDay(app.start + k))} {ticks} fmt={whole} exact={gwh} resting={app.shown - app.start} save={{ title: `${t('t.chart')}, ${t('t.mean')}`, source: saved, unit: 'GWh', stamp: k => dayName(app.start + k) }} />
  <p class="under">{t('t.smooth')}</p>
  {#each BORDERS as b (b)}<h3>{t(`b.${b}`)}</h3><Lines label={t('chart.read', { label: t(`b.${b}`) })} height={70} lines={[{ label: `${t(`b.${b}`)}, ${t('t.mean')}`, values: year(smooth(f.flows[b], 7)) }]} when={k => fmtDayShort(ofDay(app.start + k))} {ticks} fmt={whole} exact={gwh} resting={app.shown - app.start} domain={[-90, 90]} save={{ title: `${t('t.chart')}: ${t(`b.${b}`)}, ${t('t.mean')}`, source: saved, unit: 'GWh', stamp: k => dayName(app.start + k) }} />{/each}
  {@render key()}<div class="notes"><p>{t('t.transit')}</p><p>{t('src', { s: source })}</p></div>
{:else}
  <p class="hero">{price === null ? t('status.noData') : euro(price)}</p><p class="herolabel"><Term label={t('p.base')} help={t('p.help')} /></p>{@render usual(f.price, euro)}
  <h2>{t('p.chart')}</h2>
  <Lines label={t('chart.read', { label: t('p.chart') })} height={150} lines={[{ label: t('p.base'), values: year(f.price), width: 1.4 }]} when={k => fmtDayShort(ofDay(app.start + k))} {ticks} fmt={whole} exact={euro} resting={app.shown - app.start} save={{ title: t('p.chart'), source: saved, unit: 'EUR/MWh', stamp: k => dayName(app.start + k) }} />
  <h2>{t('p.years')}</h2>
  <ul class="bars">{#each years as y (y.y)}<li><span>{y.y === f.dataTo.slice(0, 4) ? t('p.so', { y: y.y, date: fmtDay(ofDay(app.end)) }) : y.y}</span><span class="mw">{euro(y.v)}</span><span class="track"><span class="bar" style:width={`${(100 * y.v) / most}%`} style:background="var(--ink-3)"></span></span></li>{/each}</ul>
  {@render key()}<div class="notes"><p>{t('src', { s: source })}</p></div>
{/if}

<style>
  .key { margin-top: 18px; } .key ul { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 6px 0 0; padding: 0; list-style: none; font-size: 13px; }
  .key i { display: inline-block; width: 11px; height: 11px; margin-right: 5px; }
</style>
