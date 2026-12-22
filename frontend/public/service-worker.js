/* eslint-disable no-restricted-globals */
const CACHE_NAME = 'elitez-shell-v1';
const SHARE_DB_NAME = 'elitez-share-queue';
const SHARE_STORE_NAME = 'items';

const SHELL_ASSETS = [
  '/',
  '/offline.html',
  '/manifest.json',
  '/icons/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

function openShareDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SHARE_STORE_NAME)) {
        db.createObjectStore(SHARE_STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveSharedPayload(formData) {
  const files = formData.getAll('files').filter((item) => item && typeof item === 'object' && 'size' in item);
  const title = String(formData.get('title') || '').trim();
  const text = String(formData.get('text') || '').trim();
  const url = String(formData.get('url') || '').trim();

  const db = await openShareDb();
  const batchId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  await new Promise((resolve, reject) => {
    const tx = db.transaction(SHARE_STORE_NAME, 'readwrite');
    const store = tx.objectStore(SHARE_STORE_NAME);

    if (files.length > 0) {
      files.forEach((file, index) => {
        store.put({
          id: `${batchId}-${index}`,
          batchId,
          createdAt: Date.now(),
          name: file.name || `shared-file-${index + 1}`,
          type: file.type || 'application/octet-stream',
          size: file.size,
          file,
          meta: { title, text, url },
        });
      });
    } else if (title || text || url) {
      store.put({
        id: `${batchId}-meta`,
        batchId,
        createdAt: Date.now(),
        name: title || 'shared-note.txt',
        type: 'text/plain',
        size: 0,
        file: null,
        meta: { title, text, url },
      });
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  db.close();
  return files.length;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS).catch(() => undefined))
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
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Intercept Android Web Share Target POST right in the Service Worker
  //    so large WhatsApp videos/files bypass serverless body limits and survive login redirects.
  if (request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(
      (async () => {
        try {
          const formData = await request.formData();
          await saveSharedPayload(formData);
          return Response.redirect('/share?source=pwa', 303);
        } catch (err) {
          console.error('[eliteZ SW] Share target error:', err);
          return Response.redirect('/share?error=share_read_failed', 303);
        }
      })()
    );
    return;
  }

  // Never cache non-GET requests or private API endpoints
  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // 2. Navigation requests: network-first with SPA shell / offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match('/');
        return cached || (await caches.match('/offline.html'));
      })
    );
    return;
  }

  // 3. Static assets: stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
