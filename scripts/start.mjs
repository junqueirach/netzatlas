// Starts the site for someone who only wants to use it: npm start, or the start-site files.
// Installs what is missing, offers to download the data, builds, serves and opens the browser.
// Plain JavaScript without packages, so that it can run before anything is installed and explain itself on an old Node.js.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
// Not 5173: that is Atlas SIN's, and both may run at the same time.
const PORT = 5174, ADDRESS = `http://localhost:${PORT}/`;
const STALE_HOURS = 20;

const stop = text => { console.error(`\n${text}`); process.exit(1); };
const node = (...args) => spawnSync(process.execPath, args, { stdio: 'inherit' }).status === 0;
/** Enter means yes. No keyboard (input closed) means no. */
const ask = text => new Promise(done => {
  const line = createInterface({ input: process.stdin, output: process.stdout });
  let answer = 'n';
  line.on('close', () => done(!/^n/i.test(answer.trim())));
  line.question(`${text} [Y/n] `, a => { answer = a; line.close(); });
});

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 18)) stop(`This needs Node.js 22.18 or newer; you have ${process.versions.node}. Get it from https://nodejs.org`);

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const { site } = await import('../src/site.config.ts');
console.log(`${site.name} ${version}\n`);

const running = await fetch(ADDRESS, { signal: AbortSignal.timeout(3000) }).then(r => r.text(), e => (e.cause?.code === 'ECONNREFUSED' ? null : ''));
if (running !== null) {
  if (running.includes(site.name)) { console.log(`Already running in another window: ${ADDRESS}`); process.exit(0); }
  stop(`Another program is using port ${PORT}. Close it and try again.`);
}

if (!existsSync('node_modules/vite/bin/vite.js')) {
  console.log('First run: installing packages. This needs internet.');
  if (spawnSync('npm ci --no-fund --no-audit', { stdio: 'inherit', shell: true }).status !== 0) stop('The installation failed. The reason is shown above.');
}

const { metered } = await import('./lib/metered.ts');
const FILES = ['days', 'lakes', 'months', 'cantons', ...(metered ? ['measured'] : [])];
const missing = FILES.filter(f => !existsSync(`public/data/${f}.json`));
let status = {};
try { status = JSON.parse(readFileSync('public/data/status.json', 'utf8')); } catch { /* no data yet */ }
const age = (Date.now() - Date.parse(status.days?.tried ?? 0)) / 3600e3;
let update = false;
if (missing.includes('days')) {
  console.log('The daily data are not on this computer yet.');
  update = await ask('Download now?');
} else if (missing.length) {
  console.log(`Some data files are missing: ${missing.join(', ')}. Only what changed or is missing is downloaded.`);
  update = await ask('Download now?');
} else if (status.days?.ok === false) {
  console.log('The last update of the daily data failed.');
  update = await ask('Try again now?');
} else if (age > STALE_HOURS) {
  console.log(`The daily data were last updated ${age < 48 ? `${Math.round(age)} hours` : `${Math.round(age / 24)} days`} ago. Only files that changed are downloaded.`);
  update = await ask('Update now?');
}
if (update) {
  for (const job of ['scripts/update.ts']) if (!node(job)) console.error(`\n${job} stopped early. The site starts with the data there is.`);
}

console.log('\nPreparing the site...');
for (const step of [['scripts/check_i18n.mjs'], ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'warn'], ['scripts/check_dist.mjs']]) {
  if (!node(...step)) stop('The site could not be prepared. The reason is shown above.');
}
console.log(`\nOpening ${ADDRESS}\nKeep this window open. Close it to stop the site.\n`);
node('node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--open');
