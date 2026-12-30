<script lang="ts">
  import { saveCsv, savePng, type Table } from '../lib/save.ts';
  import { t } from '../lib/i18n.ts';

  let { svg, table, legend = [] }: { /** Left out where there is no chart: then only the table is offered. */ svg?: SVGSVGElement; table: () => Table; legend?: { label: string; color: string }[] } = $props();
  let box = $state<HTMLDetailsElement>();
  const close = () => { if (box) box.open = false; };
  const shown = () => legend.map(l => ({ ...l, color: l.color.startsWith('var(') ? getComputedStyle(document.documentElement).getPropertyValue(l.color.slice(4, -1)) : l.color }));
</script>

<!-- Not by loss of focus: Safari gives a clicked button none, and would close the menu before the click counts. -->
<svelte:window onpointerdown={e => { if (box?.open && !box.contains(e.target as Node)) close(); }} onkeydown={e => { if (e.key === 'Escape') close(); }}
  onkeyup={e => { if (e.key === 'Tab' && box?.open && !box.contains(document.activeElement)) close(); }} />
<details bind:this={box}>
  <summary aria-label={t('save.label', { title: table().title })}>{t('save.open')}</summary>
  <div>
    <button onclick={() => { saveCsv(table()); close(); }}>{t('save.csv')}</button>
    {#if svg}<button onclick={() => { if (svg) void savePng(svg, shown(), table()); close(); }}>{t('save.png')}</button>{/if}
  </div>
</details>

<style>
  details { position: relative; margin-left: auto; font-size: 13px; }
  summary { list-style: none; cursor: pointer; color: var(--ink-2); text-decoration: underline; text-underline-offset: 3px; padding: 6px 0 6px 10px; margin: -6px 0; }
  summary::-webkit-details-marker { display: none; }
  div { position: absolute; right: 0; top: 24px; z-index: 5; display: grid; background: var(--paper); border: 1px solid var(--ink-3); border-radius: 4px; }
  button { border: 0; background: none; text-align: left; padding: 0 14px; min-height: 40px; white-space: nowrap; }
  button:hover { background: var(--track); }
</style>
