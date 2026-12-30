// Offline copy of the site. Pages and data come from the network first, so nothing old is shown while there is one.
const CACHE = 'site-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
// The page names what it loaded before this worker was in charge. Data are fetched again each time, so that no copy grows old.
self.addEventListener('message', e => e.waitUntil((async () => {
  if (!Array.isArray(e.data)) return;
  const cache = await caches.open(CACHE);
  await Promise.all(e.data.map(async u => { if (u.includes('/data/') || !(await cache.match(u, { ignoreSearch: true }))) await cache.add(u).catch(() => {}); }));
})()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Files under assets/ carry their version in the name.
  e.respondWith(url.pathname.includes('/assets/') ? cacheFirst(e) : networkFirst(e));
});
const keyOf = r => { const u = new URL(r.url); return u.origin + u.pathname; };
const held = async request => (await caches.open(CACHE)).match(keyOf(request));
async function cacheFirst(e) {
  // Storage that fails or takes over a second must not hold up the page.
  const copy = await Promise.race([held(e.request).catch(() => undefined), new Promise(r => setTimeout(r, 1000))]);
  return copy ?? keep(e, await fetch(e.request));
}
async function networkFirst(e) {
  try { return keep(e, await fetch(e.request)); } catch (error) {
    const copy = await held(e.request);
    if (copy) return copy;
    throw error;
  }
}
/** Hands the answer over at once and saves a copy behind it. */
function keep(e, response) {
  if (response.ok && !response.redirected) {
    const copy = response.clone();
    e.waitUntil(caches.open(CACHE).then(c => c.put(keyOf(e.request), copy)).catch(() => {}));
  }
  return response;
}
