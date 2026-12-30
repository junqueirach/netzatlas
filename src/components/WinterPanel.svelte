<script lang="ts">
  import { monthProfile, winterBorders, winters } from '../data/season.ts';
  import { BORDERS } from '../data/types.ts';
  import { dateMs, fmtDay, fmtMonth, twh } from '../lib/format.ts';
  import { t } from '../lib/i18n.ts';
  import { files } from '../lib/remote.svelte.ts';
  import { app } from '../lib/state.svelte.ts';
  import Bars from './Bars.svelte';
  import NoFile from './NoFile.svelte';
  const m = $derived(files.months.value), all = $derived(m ? winters(m) : []), profile = $derived(m && monthProfile(m, 10));
  const name = (y: number) => `${y}/${String((y + 1) % 100).padStart(2, '0')}`;
  const now = $derived(app.lastWinter), year = $derived(app.winterShown), w = $derived(app.days && winterBorders(app.days, year)), sum = $derived(w ? BORDERS.reduce((s, b) => s + w.by[b], 0) : null);
  const choices = $derived(app.days ? Array.from({ length: now - 2016 }, (_, k) => now - k) : []);
  const signed = (v: number) => `${twh(Math.abs(v))} ${t(v < 0 ? 'f.export' : 'f.import')}`;
  const reach = $derived(w ? Math.max(1, ...BORDERS.map(b => Math.abs(w.by[b]))) : 1);
</script>

<p>{t('w.lead')}</p>
<label class="pick">{t('w.choose')} <select value={year} onchange={e => app.showWinter(Number(e.currentTarget.value))}>{#each choices as y (y)}<option value={y}>{name(y)}</option>{/each}</select></label>
{#if w && sum !== null}
  <p class="hero">{twh(Math.abs(sum))}</p><p class="herolabel">{t(sum < 0 ? 'm.netOut' : 'm.net')}</p>
  <p class="time">{w.whole ? t('w.half', { w: name(year) }) : t('w.running', { date: fmtDay(dateMs(w.to)) })}</p>
  <ul class="bars">{#each BORDERS as b (b)}<li><span>{t(`b.${b}`)} <em>{t(w.by[b] < 0 ? 'f.export' : 'f.import')}</em></span><span class="mw">{twh(Math.abs(w.by[b]))}</span><span class="track"><span class="bar" style:width={`${(100 * Math.abs(w.by[b])) / reach}%`} style:background={w.by[b] >= 0 ? 'var(--import)' : 'var(--export)'}></span></span></li>{/each}</ul>
{:else}<NoFile file={files.days} />{/if}
{#if m}
  <h2>{t('w.all')}</h2>
  <Bars label={t('m.net')} rows={all.map(x => ({ key: String(x.year), name: name(x.year), v: x.net }))} fmt={signed} on={String(year)} choose={k => { if (Number(k) >= 2017) app.showWinter(Number(k)); }} soft={all.findLast(x => !x.final) ? String(all.findLast(x => !x.final)!.year) : undefined} save={{ title: t('w.all'), source: `${t('org')}, ${m.dataTo}`, unit: 'GWh' }} />
  <p class="under">{t('w.signs')} {#if all.at(-1) && !all.at(-1)!.final}{t('w.provisional')}{/if}</p>
  {#if profile}<h2>{t('w.months', { from: String(profile.from), to: String(profile.to) })}</h2>
    <Bars label={t('m.net')} rows={profile.net.map((v, k) => ({ key: String(k + 1), name: fmtMonth(Date.UTC(2025, k, 10)), v }))} fmt={signed} save={{ title: t('w.months', { from: String(profile.from), to: String(profile.to) }), source: `${t('org')}, ${m.dataTo}`, unit: 'GWh' }} />{/if}
  <div class="notes"><p>{t('t.transit')}</p><p>{t('src', { s: `${t('org')}, ENTSO-E` })}</p></div>
{:else}<NoFile file={files.months} />{/if}

<style>.pick { display: block; margin: 12px 0; } select { font: inherit; color: inherit; background: var(--paper); border: 1px solid var(--ink-3); border-radius: 4px; min-height: 38px; padding: 0 8px; margin-left: 6px; }</style>
