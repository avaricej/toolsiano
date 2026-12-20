// Only application resources listed by the build are stored here, never user files.
// RELEASE and ASSETS are prepended by scripts/finalize.mjs.
const PREFIX = 'toolsiano-';
const MARKER = '/__toolsiano_offline__';
// The unprefixed pages redirect online. Save each actual page only once: a cached
// response that followed a redirect cannot be used for a manual-redirect navigation.
const resources = ASSETS.filter((path) => !path.endsWith('/') || /^\/(ru|en)\//.test(path));
const paths = new Set(resources);
let saving;
self.addEventListener('install', (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function readyCache() {
  for (const name of (await caches.keys()).reverse()) {
    if (!name.startsWith(PREFIX)) continue;
    const cache = await caches.open(name);
    if (await cache.match(MARKER)) return cache;
    // Migrate existing copies created before the completion marker was introduced.
    if (
      !name.includes('-pending-') &&
      (await cache.match('/build-info.json')) &&
      (await cache.match('/en/')) &&
      (await cache.match('/ru/'))
    )
      return cache;
  }
}
async function saveCopy(port, reportProgress) {
  const name = `${PREFIX}${RELEASE}-pending-${Date.now()}`;
  const cache = await caches.open(name);
  try {
    let done = 0;
    for (let i = 0; i < resources.length; i += 4) {
      const batch = await Promise.allSettled(
        resources.slice(i, i + 4).map(async (path) => {
          const response = await fetch(path, { cache: 'reload', redirect: 'error' });
          if (response.status !== 200 || response.type === 'opaque')
            throw new Error('OFFLINE_RESOURCE_FAILED');
          await cache.put(path, response);
          done++;
          if (reportProgress) port?.postMessage({ progress: done, total: resources.length });
        }),
      );
      if (batch.some((result) => result.status === 'rejected'))
        throw new Error('OFFLINE_RESOURCE_FAILED');
    }
    await cache.put(
      MARKER,
      new Response(
        JSON.stringify({ release: RELEASE, savedAt: Date.now(), count: resources.length }),
        {
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );
    // Keep the previous working copy until every resource of the new one is saved.
    for (const key of await caches.keys())
      if (key.startsWith(PREFIX) && key !== name) await caches.delete(key);
    port?.postMessage({ ok: true });
  } catch {
    await caches.delete(name);
    port?.postMessage({ ok: false });
  }
}
self.addEventListener('message', (e) => {
  if (e.data?.type !== 'CACHE_APP') return;
  if (saving) {
    e.ports[0]?.postMessage({ ok: false });
    return;
  }
  saving = saveCopy(e.ports[0], e.data.progress === true).finally(() => {
    saving = undefined;
  });
  e.waitUntil(saving);
});
function pagePath(path) {
  // Match the website's redirects only for pages present in this build. Query
  // strings stay on the original network request and never become cache keys.
  path = path.replace(/\/index\.html$/, '/');
  if (!path.endsWith('/')) path += '/';
  if (!/^\/(ru|en)\//.test(path)) {
    path = path.replace(/^\/tools\//, '/');
    if (path === '/compressor/') path = '/file-compressor/';
    path = '/ru' + path;
  }
  return paths.has(path) ? path : undefined;
}
async function savedResponse(path) {
  try {
    const cache = await readyCache();
    return await cache?.match(path);
  } catch {
    // Storage access can be revoked while the worker still controls an online tab.
    return undefined;
  }
}
async function networkFirst(request, path) {
  let response;
  try {
    response = await fetch(request);
    if (response.status < 500) return response;
  } catch {
    // No network. Try the last complete copy.
  }
  return (await savedResponse(path)) || response || Response.error();
}
self.addEventListener('fetch', (e) => {
  const request = e.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname;
  if (request.mode === 'navigate') {
    const page = pagePath(path);
    if (page) {
      e.respondWith(networkFirst(request, page));
      return;
    }
  }
  if (url.search) return;
  if (path.startsWith('/_astro/')) {
    // Hashed bundles from an earlier saved release can still be needed offline.
    e.respondWith(savedResponse(path).then((copy) => copy || fetch(request)));
  } else if (paths.has(path) && !path.endsWith('/')) {
    // Scripts and other assets with stable URLs must reflect the live release.
    e.respondWith(networkFirst(request, path));
  }
});
