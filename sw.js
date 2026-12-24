// Keeps a copy of VMC on the phone so it opens without internet.
// Fonts come from the saved copy. Everything else asks the internet first, so updates
// still arrive, and falls back to the saved copy if there is no answer within 2.5 seconds.
const CACHE = 'vmc-2';
const FONTS = ['fonts/share-tech-mono.woff2', 'fonts/fraunces.woff2', 'fonts/inter.woff2'];
const FILES = ['./', 'manifest.webmanifest', 'vmc-icon-180.png', 'vmc-icon-512.png', ...FONTS];
const full = f => new URL(f, self.registration.scope).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map(f => new Request(full(f), {cache: 'reload'})));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('vmc-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  url.search = ''; url.hash = '';
  const key = url.href === full('index.html') ? full('./') : url.href;
  if (!FILES.some(f => full(f) === key)) return;
  e.respondWith(FONTS.some(f => full(f) === key) ? savedFirst(key) : internetFirst(e, key));
});

async function savedFirst(key) {
  return (await caches.match(key)) || fetch(key);
}

async function internetFirst(e, key) {
  const cache = await caches.open(CACHE);
  const net = fetch(key, {cache: 'no-cache'}).then(async r => {
    if (r.ok) await cache.put(key, r.clone());
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  const saved = await cache.match(key);
  if (!saved) return net;
  const r = await Promise.race([net.catch(() => null), new Promise(done => setTimeout(done, 2500))]);
  return r && r.ok ? r : saved;
}
