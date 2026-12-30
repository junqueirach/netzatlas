// Sample data must never reach a production build.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const marks = ['development fixture', 'tests/support'];
const files = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : [p]; });
const all = files(decodeURIComponent(dist));
const bad = all.filter(f => /\.(js|json|html|css)$/.test(f) && marks.some(m => readFileSync(f, 'utf8').includes(m)));
if (bad.length) { console.error('sample data in build:', bad.join(', ')); process.exit(1); }
const has = f => all.some(p => p.replaceAll('\\', '/').endsWith(`/data/${f}.json`));
const { metered } = await import('./lib/metered.ts');
if (!metered && has('measured')) { console.error('Swissgrid figures in the build without consent: see CLAUDE.md'); process.exit(1); }
const missing = ['days', 'lakes', 'months', 'cantons', 'status'].filter(f => !has(f));
if (missing.length) { console.error(`data missing in the build: ${missing.join(', ')}`); if (process.env.CI) process.exit(1); } // on one's own computer the site may start without
console.log(`dist ok: no sample data in ${all.length} files`);
