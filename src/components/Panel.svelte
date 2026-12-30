<script lang="ts">
  import { areaOf } from '../data/measured.ts';
  import { areaName, cantonName, t } from '../lib/i18n.ts';
  import { files } from '../lib/remote.svelte.ts';
  import { app } from '../lib/state.svelte.ts';
  import CantonsPanel from './CantonsPanel.svelte';
  import DayPanel from './DayPanel.svelte';
  import GridPanel from './GridPanel.svelte';
  import LakesPanel from './LakesPanel.svelte';
  import NoFile from './NoFile.svelte';
  import WinterPanel from './WinterPanel.svelte';
  const place = $derived(!app.canton ? '' : !app.model && files.measured.value ? areaName(areaOf(files.measured.value, app.canton)!) : cantonName(app.canton));
</script>

<section class="panel" id="panel" tabindex="-1" aria-labelledby="panel-title">
  <header><p class="question">{t(`title.${app.tab}`)}</p><h1 id="panel-title">{app.tab === 'cantons' && app.canton ? place : app.tab === 'lakes' && app.lake ? t(`l.${app.lake}`) : t('ch')}</h1></header>
  {#if app.tab === 'cantons'}<CantonsPanel />
  {:else if app.tab === 'lakes'}<LakesPanel />
  {:else if app.tab === 'winter'}<WinterPanel />
  {:else if app.tab === 'grid'}<GridPanel />
  {:else if app.days}<DayPanel f={app.days} />
  {:else}<NoFile file={files.days} />{/if}
</section>
