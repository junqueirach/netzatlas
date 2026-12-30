// Fails the build when a language lacks a key, has an extra one, is empty, or uses other placeholders than German.
import { readFileSync } from 'node:fs';
const load = l => JSON.parse(readFileSync(new URL(`../src/i18n/${l}.json`, import.meta.url), 'utf8'));
const ref = load('de');
const holes = s => (s.match(/\{\w+\}/g) ?? []).sort().join();
const errors = [];
for (const l of ['de', 'fr', 'it', 'en']) {
  const d = load(l);
  for (const k of Object.keys(ref)) {
    if (!d[k]?.trim()) errors.push(`${l}: missing ${k}`);
    else if (holes(d[k]) !== holes(ref[k])) errors.push(`${l}: placeholders differ in ${k}`);
  }
  for (const k of Object.keys(d)) if (!(k in ref)) errors.push(`${l}: ${k} is not in de`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`i18n ok: ${Object.keys(ref).length} keys in 4 languages`);
