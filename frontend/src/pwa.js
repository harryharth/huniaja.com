/* PWA Huniaja: daftar service worker, tombol install, pembaruan versi diam-diam, dan jalur darurat.
 * Huniaja adalah aplikasi web (PWA) yang dipasang dari browser, bukan aplikasi Play Store / App Store.
 */
import { useSyncExternalStore } from "react";

const listeners = new Set();
let state = { canPrompt: false, installed: false };
let deferredPrompt = null;

function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
function subscribe(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}
const snapshot = () => state;

export const isStandalone = () =>
  typeof window !== "undefined" &&
  ((window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true);

export const isIOS = () => {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
};

if (typeof window !== "undefined") {
  state.installed = isStandalone();
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    set({ canPrompt: true });
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    set({ canPrompt: false, installed: true });
  });
  if (window.matchMedia) {
    const mq = window.matchMedia("(display-mode: standalone)");
    const onChange = () => set({ installed: isStandalone() });
    if (mq.addEventListener) mq.addEventListener("change", onChange);
  }
}

/* mode: "prompt" = dialog install bawaan browser (Chrome/Edge), "ios" = petunjuk Bagikan -> Tambah ke
   Layar Utama, "manual" = petunjuk lewat menu browser / browser lain, null = sudah terpasang. */
export function useInstall() {
  const s = useSyncExternalStore(subscribe, snapshot, snapshot);
  let mode = null;
  if (!s.installed) mode = s.canPrompt ? "prompt" : isIOS() ? "ios" : "manual";
  return { mode };
}

export async function promptInstall() {
  if (!deferredPrompt) return false;
  const e = deferredPrompt;
  deferredPrompt = null;
  set({ canPrompt: false });
  e.prompt();
  const choice = await e.userChoice.catch(() => null);
  return !!choice && choice.outcome === "accepted";
}

/* Pembaruan diam-diam (tanpa toast "Versi baru tersedia").
   - Setiap deploy membuat main.<hash>.js baru. Tab yang terbuka membandingkan skrip yang sedang jalan dengan
     /asset-manifest.json terbaru (dibatasi paling sering sekali per menit).
   - Kalau ada build baru, halaman TIDAK dimuat ulang paksa. Muat ulang hanya saat aman: setelah pindah rute
     (navigasi SPA), atau saat tab kembali aktif, dan hanya kalau tidak ada isian yang sedang diketik.
   - Tiap build baru hanya memicu satu kali muat ulang (anti-loop), dan hanya bila manifest benar-benar beda.
   - Chunk lama gagal dimuat (404 setelah deploy): muat ulang sekali (dijaga per 30 detik).
   - Hanya di build produksi; build dev (localhost) tidak memeriksa versi. */
let newBuild = false;
let latestMain = null;
let lastCheck = 0;

const currentMain = () => {
  const s = document.querySelector('script[src*="/static/js/main."]');
  return s ? new URL(s.src, window.location.href).pathname : null;
};

async function checkBuild(minGap = 60 * 1000) {
  if (newBuild || Date.now() - lastCheck < minGap) return newBuild;
  lastCheck = Date.now();
  const mine = currentMain();
  if (!mine) return false;
  try {
    const res = await fetch(`/asset-manifest.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return false;
    const data = await res.json();
    const main = data && data.files && data.files["main.js"];
    if (main && main.startsWith("/static/js/main.") && main !== mine) {
      latestMain = main;
      newBuild = true;
    }
  } catch (e) {}
  return newBuild;
}

// Ada isian yang sedang diketik atau sudah terisi: jangan muat ulang.
function busyTyping() {
  const a = document.activeElement;
  if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return true;
  const TEXT = ["text", "search", "email", "tel", "number", "password", "url", "date", "datetime-local", "month", "time"];
  return Array.from(document.querySelectorAll("input, textarea")).some((el) => {
    if (el.disabled || el.readOnly) return false;
    if (el.tagName === "INPUT" && !TEXT.includes((el.type || "text").toLowerCase())) return false;
    return String(el.value || "").trim() !== "";
  });
}

function guardedReload(key, gap) {
  try {
    const last = Number(window.sessionStorage.getItem(key) || 0);
    if (Date.now() - last < gap) return;
    window.sessionStorage.setItem(key, String(Date.now()));
  } catch (e) {
    return;
  }
  window.location.reload();
}

function reloadIfSafe() {
  if (!newBuild || document.visibilityState !== "visible" || busyTyping()) return;
  // Anti-loop: tiap build baru hanya dicoba sekali. Kalau setelah muat ulang server masih memberi versi lama
  // (cache), tidak dicoba lagi sampai build berikutnya.
  try {
    if (window.sessionStorage.getItem("hj-update-target") === latestMain) return;
    window.sessionStorage.setItem("hj-update-target", latestMain);
  } catch (e) {
    return;
  }
  window.location.reload();
}

function watchBuild() {
  // Pindah rute (React Router memakai history.pushState; tombol kembali memicu popstate).
  let lastPath = window.location.pathname;
  const onRoute = () => {
    if (window.location.pathname === lastPath) return;
    lastPath = window.location.pathname;
    checkBuild().then(() => setTimeout(reloadIfSafe, 80));
  };
  const push = window.history.pushState;
  window.history.pushState = function pushState(...args) {
    const r = push.apply(this, args);
    onRoute();
    return r;
  };
  window.addEventListener("popstate", onRoute);
  // Tab kembali aktif setelah tersembunyi.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkBuild().then(reloadIfSafe);
  });
  setInterval(() => checkBuild(), 30 * 60 * 1000);

  // Chunk build lama tidak ada lagi di server: muat ulang sekali.
  const chunkFailed = () => guardedReload("hj-chunk-reload", 30 * 1000);
  window.addEventListener(
    "error",
    (e) => {
      const t = e.target;
      if (!t || !t.tagName) return;
      if ((t.tagName === "SCRIPT" && /\/static\/js\//.test(t.src || "")) || (t.tagName === "LINK" && /\/static\/css\//.test(t.href || ""))) chunkFailed();
    },
    true
  );
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason;
    const msg = String((r && (r.message || r)) || "");
    if ((r && r.name === "ChunkLoadError") || /Loading (CSS )?chunk [\w-]+ failed/i.test(msg)) chunkFailed();
  });
}

/* Dipanggil saat logout: hapus cache halaman di SW dan data obrolan milik pengguna.
   Preferensi bahasa dan kode referral mitra (huniaja_ref) sengaja dibiarkan. */
const USER_KEYS = ["huniaja_chat_session"];
export function clearUserData() {
  try {
    USER_KEYS.forEach((k) => window.localStorage.removeItem(k));
  } catch (e) {}
  if (typeof navigator !== "undefined" && navigator.serviceWorker && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: "CLEAR_USER_CACHE" });
  }
}

/* Jalur darurat: lepas semua service worker dan hapus semua cache Huniaja. */
async function resetServiceWorker() {
  if (!("serviceWorker" in navigator)) return false;
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.map((r) => r.unregister()));
  if (window.caches) {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => /^(huniaja-|hj-)/.test(k)).map((k) => caches.delete(k)));
  }
  return regs.length > 0;
}

function watch(reg) {
  // SW versi lama yang masih menunggu (dari aturan lama "tunggu tombol Muat ulang"): aktifkan sekarang.
  if (reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
  const check = () => reg.update().catch(() => {});
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check();
  });
  setInterval(check, 60 * 60 * 1000);
}

/* SW aktif di www.huniaja.com / huniaja.com. Di Vercel Preview hanya kalau sengaja dinyalakan dengan
   membuka ?pwa=1 (dimatikan lagi dengan ?pwa=0). Di localhost tidak pernah (build dev).
   Darurat: ?sw-reset=1 di alamat mana pun, atau REACT_APP_DISABLE_SW=1 saat build. */
const PREVIEW_FLAG = "huniaja_pwa_preview";
function swAllowed() {
  const host = window.location.hostname;
  if (host === "www.huniaja.com" || host === "huniaja.com") return true;
  try {
    const q = new URLSearchParams(window.location.search).get("pwa");
    if (q === "1") window.localStorage.setItem(PREVIEW_FLAG, "1");
    if (q === "0") window.localStorage.removeItem(PREVIEW_FLAG);
    return window.localStorage.getItem(PREVIEW_FLAG) === "1";
  } catch (e) {
    return false;
  }
}

export function registerServiceWorker() {
  if (process.env.NODE_ENV !== "production") return;
  watchBuild();
  if (!("serviceWorker" in navigator)) return;

  const params = new URLSearchParams(window.location.search);
  if (params.has("sw-reset") || process.env.REACT_APP_DISABLE_SW === "1" || !swAllowed()) {
    const wasActive = !!navigator.serviceWorker.controller;
    resetServiceWorker().then(() => {
      if (params.has("sw-reset")) {
        params.delete("sw-reset");
        const qs = params.toString();
        window.location.replace(window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash);
      } else if (wasActive) window.location.reload();
    });
    return;
  }

  // Tidak ada muat ulang di controllerchange: SW baru mengambil alih diam-diam, halaman memakai versinya
  // saat refresh atau saat aman (lihat watchBuild).
  // Versi build ikut di alamat, jadi setiap deploy baru memicu SW baru (dengan cache bernama versi itu).
  const v = process.env.REACT_APP_VERCEL_GIT_COMMIT_SHA || process.env.REACT_APP_BUILD_ID || "1";
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`/sw.js?v=${encodeURIComponent(String(v).slice(0, 12))}`, { scope: "/", updateViaCache: "none" })
      .then(watch)
      .catch(() => {});
  });
}
