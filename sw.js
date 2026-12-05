// Service worker Catatan Keuangan.
// Aplikasi (shell) dibuka dari cache lebih dulu, lalu diperbarui diam-diam di belakang.
// Permintaan ke Google Apps Script TIDAK pernah di-cache (data selalu dari server).
// Naikkan VERSION jika Anda mengubah sw.js atau daftar SHELL.
const VERSION = 'ck-v1';
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;                      // POST ke API tidak disentuh
  const u = new URL(r.url);
  if (u.hostname === 'script.google.com' || u.hostname.endsWith('googleusercontent.com')) return;
  const asalSama = u.origin === self.location.origin;
  const chartJs = u.hostname === 'cdn.jsdelivr.net';
  if (!asalSama && !chartJs) return;

  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const hit = (await c.match(r, { ignoreSearch: true })) ||
                (r.mode === 'navigate' ? await c.match('./') : undefined);
    const net = fetch(r).then(async res => {
      if (res && (res.ok || res.type === 'opaque')) {
        if (hit && r.mode === 'navigate' && res.ok) {
          try {
            const [a, b] = await Promise.all([hit.clone().text(), res.clone().text()]);
            if (a !== b) (await self.clients.matchAll()).forEach(x => x.postMessage({ type: 'update' }));
          } catch (_) {}
        }
        c.put(r, res.clone());
      }
      return res;
    }).catch(() => hit);
    if (hit) { e.waitUntil(net); return hit; }
    return net;
  })());
});
