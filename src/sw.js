/* Offline-laag. build.py vult de versie in, dus elke nieuwe bouw krijgt een eigen cache. */
const EIGEN = 'schakelschema-', CACHE = EIGEN + '%%VERSIE%%', PAGINA = new URL('index.html', self.registration.scope).href, BASIS = self.registration.scope;
const REST = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'icon-180.png'].map(p => new URL(p, BASIS).href);

/* Enkel een echte html-pagina bewaren: geen foutpagina en geen aanmeldpagina van een wifinetwerk */
const bruikbaar = r => r.ok && new URL(r.url).origin === location.origin && (r.headers.get('content-type') || '').includes('text/html');
/* Een doorverwezen antwoord mag niet op een navigatie: maak er een gewoon antwoord van */
const schoon = async r => r.redirected ? new Response(await r.blob(), { status: r.status, headers: r.headers }) : r;
async function haalPagina() {
  const r = await fetch(PAGINA, { cache: 'no-cache' }); if (!bruikbaar(r)) throw Error('geen geldige pagina');
  const s = await schoon(r), c = await caches.open(CACHE), k = s.clone(); await Promise.all([c.put(PAGINA, k), c.put(BASIS, s.clone())]).catch(() => { }); return s;
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await haalPagina(); if (!await c.match(PAGINA)) throw Error('pagina niet bewaard');
  /* een ontbrekend icoon mag de offline werking niet tegenhouden */
  await Promise.all(REST.map(u => c.add(new Request(u, { cache: 'no-cache' })).catch(() => { })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(EIGEN) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), kaal = u.origin + u.pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (kaal === PAGINA || kaal === BASIS) {
    /* netwerk eerst; na 3 s of bij een fout de bewaarde pagina. Een traag antwoord ververst de cache nog wel. */
    const net = haalPagina(), bewaard = async () => (await caches.open(CACHE)).match(PAGINA);
    e.waitUntil(net.catch(() => { }));
    e.respondWith((async () => {
      let wacht; const laat = new Promise(r => wacht = setTimeout(r, 3000));
      const r = await Promise.race([net.catch(() => null), laat]); clearTimeout(wacht);
      return r || await bewaard() || net;
    })());
  } else if (REST.includes(kaal)) {
    e.respondWith(caches.open(CACHE).then(async c => await c.match(kaal) || fetch(e.request)));
  }
});
