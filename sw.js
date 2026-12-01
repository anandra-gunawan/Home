/* =========================================================
   ⭐ Naikkan angka VERSION setiap kali rilis versi baru.
   ========================================================= */
const VERSION       = '1.0.3';
const CACHE         = 'portal-' + VERSION;
const CACHE_PREFIX  = 'portal-';          // hanya cache milik app ini yang dibersihkan
const ASSETS        = ['./', './index.html'];

/* Install: simpan cache versi baru (TIDAK skipWaiting —
   biarkan menunggu sampai pengguna klik "Perbarui").
   Catatan: kalau server me-redirect './' → './index.html',
   cache.addAll bisa reject; log akan muncul di console. */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .catch(err => console.warn('[SW] precache gagal:', err))
  );
});

/* Activate: hapus HANYA cache 'portal-*' versi lama.
   Sengaja TIDAK memanggil clients.claim() → tab lama tetap
   memakai SW versi lamanya sampai halaman reload setelah
   SKIP_WAITING, sehingga tidak ada version-skew. */
self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE)
          .map(k => caches.delete(k))
      );
    })()
  );
});

/* Terima perintah SKIP_WAITING dari halaman */
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') {
    event.waitUntil(self.skipWaiting());
  }
});

/* Fetch: network-first untuk navigasi, cache-first untuk aset */
self.addEventListener('fetch', event => {
  const req = event.request;

  /* Cache API hanya untuk GET. Untuk method lain, biarkan
     browser yang handle langsung (tidak event.respondWith). */
  if (req.method !== 'GET') return;

  /* ---------- Navigasi: network-first ---------- */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          /* Simpan hanya respons sukses & tidak redirect.
             event.waitUntil menjaga penulisan cache tetap
             hidup walau handler sudah return. */
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            event.waitUntil(
              caches.open(CACHE)
                .then(c => c.put(req, copy))
                .catch(() => {})
            );
          }
          return res;
        })
        .catch(() =>
          caches.match(req)
            .then(r => r || caches.match('./index.html'))
        )
    );
    return;
  }

  /* ---------- Aset lain: cache-first ---------- */
  event.respondWith(
    caches.match(req).then(r => r || fetch(req))
  );
});
