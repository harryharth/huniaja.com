/* Service worker Huniaja (PWA).
 *
 * Aturan cache (ditinjau Pilar 6):
 * - Hanya permintaan GET dari domain situs ini. api.huniaja.com, font Google, gambar listing, dan
 *   semua domain lain tidak pernah disentuh (langsung ke jaringan seperti biasa).
 * - Jalur /api tidak pernah di-cache.
 * - Halaman (HTML): selalu coba jaringan dulu. Halaman publik disimpan sebagai cadangan offline.
 *   Halaman akun, login, dashboard, admin, booking, dan auth tidak pernah disimpan.
 * - Aset build bernama hash (/static/js, /static/css, /static/media): cache dulu, karena isinya
 *   tidak pernah berubah untuk nama yang sama. Dibatasi jumlahnya supaya tidak menumpuk.
 * - Gambar/ikon di folder public: pakai cache sambil memperbarui di belakang.
 * - Versi baru tidak langsung mengambil alih: halaman menampilkan "Muat ulang", lalu mengirim
 *   SKIP_WAITING. Jadi pengguna tidak tertahan di bundle lama dan tidak terganggu di tengah isi formulir.
 */
const VERSION = "hj-v1";
const SHELL = `${VERSION}-shell`;
const PAGES = `${VERSION}-pages`;
const STATIC = "hj-static";
const STATIC_MAX = 80;
const PAGES_MAX = 30;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icon-192.png", "/manifest.json"];

const PRIVATE = /^\/(api|admin|akun|login|dashboard|auth|permintaan-booking)(\/|$)/;
const HASHED = /^\/static\/(js|css|media)\//;
const PUBLIC_FILE = /\.(png|jpe?g|webp|svg|ico|gif)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = [SHELL, PAGES, STATIC];
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !keep.includes(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

async function trim(cacheName, max) {
  const c = await caches.open(cacheName);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

async function pageNetworkFirst(request, url) {
  const cacheable = !PRIVATE.test(url.pathname) && !url.search;
  try {
    const res = await fetch(request);
    if (cacheable && res.ok && res.type === "basic") {
      const copy = res.clone();
      caches.open(PAGES).then((c) => c.put(url.pathname, copy)).then(() => trim(PAGES, PAGES_MAX));
    }
    return res;
  } catch (err) {
    if (cacheable) {
      const hit = await caches.match(url.pathname, { cacheName: PAGES });
      if (hit) return hit;
    }
    return (await caches.match(OFFLINE_URL, { cacheName: SHELL })) || Response.error();
  }
}

async function cacheFirst(request) {
  const hit = await caches.match(request, { cacheName: STATIC });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") {
    const copy = res.clone();
    caches.open(STATIC).then((c) => c.put(request, copy)).then(() => trim(STATIC, STATIC_MAX));
  }
  return res;
}

async function staleWhileRevalidate(request) {
  const hit = await caches.match(request, { cacheName: STATIC });
  const net = fetch(request)
    .then((res) => {
      if (res.ok && res.type === "basic") {
        const copy = res.clone();
        caches.open(STATIC).then((c) => c.put(request, copy)).then(() => trim(STATIC, STATIC_MAX));
      }
      return res;
    })
    .catch(() => hit || Response.error());
  return hit || net;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api")) return;
  if (url.pathname === "/sw.js") return;

  if (request.mode === "navigate") {
    event.respondWith(pageNetworkFirst(request, url));
    return;
  }
  if (HASHED.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (PUBLIC_FILE.test(url.pathname) && !PRIVATE.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
