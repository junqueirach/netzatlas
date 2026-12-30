<script lang="ts">
  // A technical term with its full name, explained on tap or by keyboard.
  let { label, help }: { label: string; help: string } = $props();
  let open = $state(false);
  const id = $props.id();
</script>

<button class="term" aria-expanded={open} aria-controls={id} onclick={() => (open = !open)}>{label}<i aria-hidden="true">?</i></button>
<span {id} class="help" hidden={!open}>{help}</span>

<style>
  .term { border: 0; background: none; padding: 0; font: inherit; text-align: left; }
  i { display: inline-grid; place-items: center; width: 18px; height: 18px; margin-left: 6px; border: 1px solid var(--ink-3); border-radius: 50%; font-size: 12px; font-style: normal; font-weight: 600; color: var(--ink-2); vertical-align: 1px; }
  .help { display: block; font-size: 14px; font-weight: 400; color: var(--ink-2); margin: 4px 0 2px; }
  .help[hidden] { display: none; }
</style>
