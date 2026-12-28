// Opens the app without a connection. Money data from /api is never stored here.
const CACHE = 'app-v1';
// Text that another app shared waits here until the page takes it. See src/lib/shared.ts.
const SHARED = 'shared';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add('/')).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE && name !== SHARED).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

async function page(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put('/', response.clone());
    return response;
  } catch {
    return (await cache.match('/')) ?? Response.error();
  }
}

// Built files have a hash in their name, so a stored copy is always the right one.
async function asset(request) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(request);
  if (stored) return stored;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

// A shared message comes as a form. It never goes to the server or into an address.
async function shared(request) {
  const form = await request.formData();
  const text = ['title', 'text'].map((name) => form.get(name)).filter((value) => typeof value === 'string' && value).join('\n');
  const cache = await caches.open(SHARED);
  await cache.put('/shared-text', new Response(text));
  return Response.redirect('/capture', 303);
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.origin === location.origin && url.pathname === '/capture') {
    event.respondWith(shared(event.request));
    return;
  }
  if (event.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (event.request.mode === 'navigate') event.respondWith(page(event.request));
  else if (url.pathname.startsWith('/assets/') || /\.(svg|png)$/.test(url.pathname)) event.respondWith(asset(event.request));
});
