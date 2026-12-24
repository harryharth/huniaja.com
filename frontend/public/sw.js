/* Service worker Huniaja (PWA). Aturan cache sesuai tinjauan Pilar 6 (pilar6-phase4-pwa-review.md).
 *
 * - Hanya GET ke domain situs ini. api.huniaja.com, Midtrans, Google, WhatsApp, analytics, dan
 *   semua domain lain TIDAK disentuh: tidak dicegat, tidak di-cache (langsung ke jaringan).
 * - /api di domain sendiri juga dilewati.
 * - Halaman (navigasi): network-first. Halaman publik disimpan untuk offline. Halaman pribadi
 *   (/admin, /dashboard, /akun, /login, /auth, /transaksi, /permintaan-booking) tidak pernah
 *   disimpan; saat offline yang tampil offline.html statis.
 * - Aset build bertanda hash (/static/...): cache-first. Gambar di folder public: cache lalu diperbarui.
 * - Nama cache memakai versi build (?v= dari pendaftaran). Cache versi lama dihapus saat activate.
 * - Versi baru langsung aktif (skipWaiting saat install + clients.claim saat activate), tanpa pemberitahuan.
 *   Halaman yang sedang terbuka tidak dimuat ulang paksa; lihat src/pwa.js untuk kapan muat ulang dianggap aman.
 * - CLEAR_USER_CACHE (dikirim saat logout) menghapus cache halaman.
 */
const BUILD = (new URL(self.location.href).searchParams.get("v") || "dev").replace(/[^a-z0-9]/gi, "").slice(0, 12) || "dev";
const PREFIX = "huniaja-";
const SHELL = `${PREFIX}${BUILD}-shell`;
const PAGES = `${PREFIX}${BUILD}-pages`;
const STATIC = `${PREFIX}${BUILD}-static`;
const STATIC_MAX = 80;
const PAGES_MAX = 30;
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icon-192.png", "/manifest.json"];

const PRIVATE = /^\/(api|admin|akun|login|dashboard|auth|transaksi|permintaan-booking)(\/|$)/;
const HASHED = /^\/static\/(js|css|media)\//;
const PUBLIC_FILE = /\.(png|jpe?g|webp|svg|ico|gif)$/i;

self.addEventListener("install", (event) => {
  // Pembaruan diam-diam: versi baru tidak menunggu tombol "Muat ulang".
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = [SHELL, PAGES, STATIC];
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => (k.startsWith(PREFIX) || k.startsWith("hj-")) && !keep.includes(k)).map((k) => caches.delete(k)));
      // Pastikan offline.html dkk. ada (bisa hilang kalau cache dihapus lewat ?sw-reset=1 saat SW ini menunggu).
      const shell = await caches.open(SHELL);
      if (!(await shell.match(OFFLINE_URL))) await shell.addAll(PRECACHE).catch(() => {});
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type === "SKIP_WAITING") self.skipWaiting();
  if (type === "CLEAR_USER_CACHE") event.waitUntil(caches.delete(PAGES));
});

async function trim(cacheName, max) {
  const c = await caches.open(cacheName);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

function put(cacheName, key, res, max) {
  const copy = res.clone();
  return caches.open(cacheName).then((c) => c.put(key, copy)).then(() => trim(cacheName, max)).catch(() => {});
}

// Halaman publik tanpa query (atau hanya ?source=pwa dari ikon aplikasi) boleh disimpan untuk offline.
function pageKey(url) {
  if (PRIVATE.test(url.pathname)) return null;
  if (url.search && url.search !== "?source=pwa") return null;
  return url.pathname;
}

async function page(request, url) {
  const key = pageKey(url);
  try {
    const res = await fetch(request);
    if (key && res.ok && res.type === "basic") put(PAGES, key, res, PAGES_MAX);
    return res;
  } catch (err) {
    if (key) {
      const hit = await caches.match(key, { cacheName: PAGES });
      if (hit) return hit;
    }
    return (await caches.match(OFFLINE_URL, { cacheName: SHELL })) || Response.error();
  }
}

async function cacheFirst(request) {
  const hit = await caches.match(request, { cacheName: STATIC });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") put(STATIC, request, res, STATIC_MAX);
  return res;
}

async function staleWhileRevalidate(request) {
  const hit = await caches.match(request, { cacheName: STATIC });
  const net = fetch(request)
    .then((res) => {
      if (res.ok && res.type === "basic") put(STATIC, request, res, STATIC_MAX);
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
  if (PRIVATE.test(url.pathname) && request.mode !== "navigate") return;
  if (url.pathname === "/sw.js") return;

  if (request.mode === "navigate") {
    event.respondWith(page(request, url));
    return;
  }
  if (HASHED.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (PUBLIC_FILE.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
