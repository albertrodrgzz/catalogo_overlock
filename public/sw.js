/* eslint-disable no-restricted-globals */
const CACHE_VERSION = '__OVERLOCK_CACHE_VERSION__';
const STATIC_CACHE = `overlock-static-${CACHE_VERSION}`;
const PUBLIC_API_CACHE = `overlock-public-api-${CACHE_VERSION}`;
const PRECACHE_ASSETS = __OVERLOCK_PRECACHE_PLACEHOLDER__;

const PUBLIC_CATALOG_ENDPOINTS = [
  '/rest/v1/products',
  '/rest/v1/collections',
  '/rest/v1/store_config',
];

const PRIVATE_BYPASS_PATHS = [
  '/auth/v1/',
  '/rest/v1/batches',
  '/rest/v1/inventory_units',
  '/rest/v1/customers',
  '/rest/v1/sales',
  '/rest/v1/payments',
  '/rest/v1/v_sales_ledger',
  '/rest/v1/analytics_events',
  '/rest/v1/rpc/',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.all(
          PRECACHE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== PUBLIC_API_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok) {
    cache.put(request, response.clone()).catch(() => undefined);
  }
  return response;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    })
    .catch(() => undefined);

  return cached || (await networkPromise) || Response.error();
}

async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => undefined);
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (fallbackUrl) {
      const staticCache = await caches.open(STATIC_CACHE);
      const shell = await staticCache.match(fallbackUrl);
      if (shell) return shell;
    }
    throw new Error('Offline and no cached fallback available');
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Nunca cachear endpoints privados del ERP o Auth (gestionados por Dexie + Outbox)
  if (PRIVATE_BYPASS_PATHS.some((p) => url.pathname.includes(p))) {
    return;
  }

  // Catálogo público de Supabase: NetworkFirst para mostrar stock siempre actualizado
  if (
    url.hostname.endsWith('supabase.co') &&
    PUBLIC_CATALOG_ENDPOINTS.some((p) => url.pathname.includes(p))
  ) {
    event.respondWith(networkFirst(request, PUBLIC_API_CACHE));
    return;
  }

  // Navegación SPA
  if (request.mode === 'navigate') {
    if (url.pathname.startsWith('/admin')) {
      // Shell de /admin: StaleWhileRevalidate sobre /index.html para abrir al instante en modo avión
      event.respondWith(
        staleWhileRevalidate(new Request('/index.html'), STATIC_CACHE)
      );
      return;
    }

    // Storefront público: NetworkFirst con fallback a app shell cacheado
    event.respondWith(networkFirst(request, STATIC_CACHE, '/index.html'));
    return;
  }

  // Fuentes externas (Google Fonts)
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
    return;
  }

  // Assets estáticos del mismo origen
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/assets/') && /-[a-zA-Z0-9_-]{6,}\./.test(url.pathname)) {
      // Chunks con hash de Vite (incluye admin-finanzas-chunk): CacheFirst
      event.respondWith(cacheFirst(request, STATIC_CACHE));
      return;
    }
    event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
  }
});
