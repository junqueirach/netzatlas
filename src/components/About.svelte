<script lang="ts">
  import { dateMs, fmtDay, fmtMonthYear } from '../lib/format.ts';
  import { t } from '../lib/i18n.ts';
  import { files } from '../lib/remote.svelte.ts';
  import { site } from '../site.config.ts';
  let { onclose }: { onclose: () => void } = $props();
  let box = $state<HTMLDialogElement>();
  $effect(() => { box?.showModal(); void files.status.load(); });
  const SETS = (['days', 'lakes', 'months', 'cantons', 'measured'] as const).filter(k => k !== 'measured' || __METERED__);
</script>

<dialog bind:this={box} {onclose} aria-labelledby="about-title" onclick={e => { if (e.target === box) box.close(); }}>
  <div>
    <header><h1 id="about-title">{t('nav.about')}</h1><button onclick={() => box?.close()}>{t('nav.close')}</button></header>
    <p>{site.name}. {t('about.intro')} <strong>{t('site.independent')}</strong></p>
    <dl class="card"><dt>{t('about.version')}</dt><dd>{__VERSION__}</dd><dt>{t('about.author')}</dt><dd>{site.author.name}, <a href={site.author.linkedin} rel="noopener">LinkedIn</a></dd><dt>{t('about.email')}</dt><dd><a href={`mailto:${site.author.email}`}>{site.author.email}</a></dd></dl>
    <h2>{t('about.sources')}</h2>
    <ul><li><a href="https://opendata.swiss/de/organization/bundesamt-fur-energie-bfe" rel="noopener">opendata.swiss</a>: {t('about.sfoe')}</li><li>{t('about.geo')}</li><li><a href="https://www.energiereporter.ch" rel="noopener">Energie Reporter</a>: {t('about.reporter')}</li>{#if __METERED__}<li><a href="https://www.swissgrid.ch" rel="noopener">Swissgrid</a>: {t('about.swissgrid')} {t('about.meteredTerms')}</li>{/if}<li>{t('about.licence')}</li></ul>
    <h2>{t('about.updates')}</h2>
    <table><tbody>{#each SETS as k (k)}{const s = $derived(files.status.value?.[k])}<tr><th scope="row">{t(`d.${k}`)}</th><td>{s?.dataTo ? (s.dataTo.length === 7 ? fmtMonthYear(dateMs(s.dataTo)) : fmtDay(dateMs(s.dataTo))) : t('status.noData')}{#if s && !s.ok}{' '}({t('about.failed')}){/if}</td></tr>{/each}</tbody></table>
    <h2>{t('about.limits')}</h2>
    <ul><li>{t('status.estimatedHelp')}</li><li>{t('m.consumptionHelp')}</li><li>{t('t.transit')}</li><li>{t('p.help')}</li>{#if __METERED__}<li>{t('q.method')}</li>{/if}<li>{t('k.method')}</li></ul>
  </div>
</dialog>
<style>
  dialog { width: min(720px, calc(100vw - 24px)); max-height: calc(100dvh - 40px); padding: 0; border: 1px solid var(--ink-3); border-radius: 6px; background: var(--paper); color: var(--ink); }
  dialog::backdrop { background: rgb(20 30 38 / 0.5); }
  dialog > div { padding: 20px 24px 28px; }
  header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  header button { border: 1px solid var(--ink-3); background: none; border-radius: 4px; padding: 0 14px; min-height: 40px; }
  h1 { font-size: 24px; margin: 0; }
  h2 { font-size: 17px; margin: 22px 0 6px; }
  ul { margin: 0; padding-left: 20px; }
  li { margin-bottom: 5px; }
  dt { font-weight: 600; } dd { margin: 0 0 8px; }
  .card { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; margin: 14px 0 0; } .card dd { margin: 0; overflow-wrap: anywhere; }
  th { text-align: left; font-weight: 500; padding: 4px 16px 4px 0; vertical-align: top; } td { padding: 4px 0; }
</style>
