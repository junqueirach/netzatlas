<script lang="ts">
  import { t } from '../lib/i18n.ts';
  let { file }: { file: { state: string } } = $props();
</script>

{#if file.state === 'failed'}<p class="gap"><strong>{t('status.noData')}.</strong> {t('status.missingFile')}</p>{:else if file.state === 'ok'}<p class="gap"><strong>{t('status.noData')}.</strong> {t('status.gap')}</p>{:else}<p class="time">{t('status.loading')}</p>{/if}
