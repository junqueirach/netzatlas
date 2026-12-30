<script lang="ts">
  import { dayNumber, totalOf } from '../data/parse.ts';
  import { SOURCES } from '../data/types.ts';
  import { fmtDayLong, fmtMonth, gwh, ofDay } from '../lib/format.ts';
  import { t } from '../lib/i18n.ts';
  import { app, SPAN } from '../lib/state.svelte.ts';
  const H = 64;
  let width = $state(0);
  const n = $derived(app.end - app.start + 1), w = $derived(width / Math.max(1, n));
  const peak = $derived.by(() => { let m = 1; if (app.days) for (let d = app.start; d <= app.end; d++) { let s = 0; for (const k of SOURCES) s += Math.max(0, app.days.production[k][d - app.first] ?? 0); m = Math.max(m, s, app.days.consumption[d - app.first] ?? 0); } return m; });
  /** One column per day. A day without data leaves a hole. Negative storage is not drawn; the panel shows it. */
  const areas = $derived.by(() => {
    if (!app.days || !width) return [];
    const f = app.days, floor = new Float64Array(n);
    return SOURCES.map(source => { let d = ''; for (let i = 0; i < n; i++) { const h = (Math.max(0, f.production[source][app.start + i - app.first] ?? 0) / peak) * (H - 2); if (h > 0) d += `M${(i * w).toFixed(2)} ${(H - floor[i]! - h).toFixed(1)}h${(w + 0.2).toFixed(2)}v${h.toFixed(1)}h-${(w + 0.2).toFixed(2)}z`; floor[i]! += h; } return { source, d }; });
  });
  const use = $derived.by(() => { if (!app.days || !width) return ''; let d = '', pen = false; for (let i = 0; i < n; i++) { const v = app.days.consumption[app.start + i - app.first]; if (v == null) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${((i + 0.5) * w).toFixed(1)} ${(H - (v / peak) * (H - 2)).toFixed(1)}`; pen = true; } return d; });
  const months = $derived(Array.from({ length: n }, (_, i) => i).filter(i => new Date(ofDay(app.start + i)).getUTCDate() === 1));
  const guess = $derived(app.days ? Math.max(0, dayNumber(app.days.measuredTo) + 1 - app.start) : n);
  const spoken = $derived.by(() => { const v = app.days && totalOf(app.days, app.index); return `${fmtDayLong(ofDay(app.shown))}. ${v == null ? t('status.noData') : `${t('m.production')} ${gwh(v)}`}`; });
</script>

<section class="timeline" aria-label={t('a11y.timeline')}>
  <div class="buttons">
    <button class="icon step" onclick={() => app.step(-1)} aria-label={t('time.back')} title={t('time.back')}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 4 6.500 10 13 16z" /></svg></button>
    <button class="icon play" onclick={() => (app.playing ? app.pause() : app.play())} aria-label={t(app.playing ? 'time.pause' : 'time.play')} title={t(app.playing ? 'time.pause' : 'time.play')}><svg viewBox="0 0 20 20" aria-hidden="true">{#if app.playing}<path d="M5 4h3.500v12H5zM11.500 4H15v12h-3.500z" />{:else}<path d="M6 3.500 16 10 6 16.500z" />{/if}</svg></button>
    <button class="icon step" onclick={() => app.step(1)} aria-label={t('time.forward')} title={t('time.forward')}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l6.500 6L7 16z" /></svg></button>
  </div>
  <div class="when"><strong>{app.days ? fmtDayLong(ofDay(app.shown)) : '–'}</strong><span>{t('time.whole')}</span></div>
  <div class="track" bind:clientWidth={width}>
    <svg {width} height={H} aria-hidden="true">
      <defs><pattern id="guess" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="6" fill="var(--paper)" opacity="0.6" /></pattern></defs>
      {#each areas as a (a.source)}<path d={a.d} fill={`var(--${a.source})`} />{/each}
      {#if guess < n}<rect x={guess * w} width={(n - guess) * w} height={H} fill="url(#guess)"><title>{t('status.estimated')}</title></rect>{/if}
      <path class="use" d={use} />
      {#each months as i (i)}<line x1={i * w} x2={i * w} y1="0" y2={H} />{/each}
    </svg>
    <i class="head" style:left={`${((app.shown - app.start + 0.5) / Math.max(1, n)) * 100}%`} aria-hidden="true"></i>
    <input type="range" min="0" max={SPAN - 1} step="1" value={app.shown - app.start} aria-label={t('time.year')} aria-valuetext={spoken} oninput={e => { app.pause(); app.goTo(app.start + Number(e.currentTarget.value)); }} onchange={() => app.writeUrl()} />
    <div class="marks" aria-hidden="true">{#each months as i (i)}{#if i < n - 14}<span style:left={`${(i / n) * 100}%`}>{fmtMonth(ofDay(app.start + i))}</span>{/if}{/each}</div>
  </div>
  <button class={['now', app.cursor === null && 'on']} aria-pressed={app.cursor === null} onclick={() => app.latest()}>{t('time.latest')}</button>
</section>
<style>
  .timeline { display: flex; align-items: center; gap: 16px; padding: 10px 20px 8px; background: var(--paper); border-top: 1px solid var(--line); }
  .buttons { display: flex; gap: 4px; }
  .icon { width: 40px; height: 40px; padding: 0; border: 1px solid var(--line); border-radius: 50%; background: none; display: grid; place-items: center; }
  .icon svg { width: 18px; height: 18px; fill: var(--ink); }
  .play { background: var(--ink); border-color: var(--ink); }
  .play svg { fill: var(--paper); }
  .when { width: 158px; line-height: 1.25; }
  .when strong { display: block; font-weight: 650; }
  .when span { font-size: 13px; color: var(--ink-2); }
  .track { position: relative; flex: 1; min-width: 0; height: 84px; }
  .track svg { position: absolute; top: 0; left: 0; width: 100%; background: var(--track); }
  line { stroke: var(--paper); stroke-width: 1; }
  .use { fill: none; stroke: var(--ink); stroke-width: 1.4; }
  .head { position: absolute; top: -4px; width: 2px; height: 72px; margin-left: -1px; background: var(--ink); box-shadow: 0 0 0 1.500px var(--paper); pointer-events: none; }
  .head::after { content: ''; position: absolute; top: -3px; left: -5px; width: 12px; height: 12px; border-radius: 50%; background: var(--ink); border: 2px solid var(--paper); box-sizing: border-box; }
  input { position: absolute; inset: -4px 0 auto; width: 100%; height: 72px; margin: 0; opacity: 0; cursor: ew-resize; }
  .track:has(input:focus-visible) svg { outline: 3px solid var(--focus); outline-offset: 2px; }
  .marks { position: absolute; top: 66px; left: 0; right: 0; font-size: 12px; color: var(--ink-2); }
  .marks span { position: absolute; padding-left: 3px; white-space: nowrap; }
  .now { min-height: 40px; padding: 0 16px; border: 1px solid var(--ink-3); border-radius: 20px; background: none; white-space: nowrap; }
  .now.on { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  @media (max-width: 760px) {
    .timeline { display: grid; grid-template-columns: auto 1fr auto; gap: 6px 12px; padding: 8px 14px 6px; }
    .step, .marks { display: none; }
    .when { width: auto; }
    .track { grid-column: 1 / -1; grid-row: 2; height: 66px; }
  }
</style>
