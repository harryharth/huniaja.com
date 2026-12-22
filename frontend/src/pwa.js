/* PWA Huniaja: daftar service worker, tombol install, pemberitahuan versi baru, dan jalur darurat.
 * Huniaja adalah aplikasi web (PWA) yang dipasang dari browser, bukan aplikasi Play Store / App Store.
 */
import { useSyncExternalStore } from "react";

const listeners = new Set();
let state = { canPrompt: false, installed: false, updateReady: false };
let deferredPrompt = null;
let waitingWorker = null;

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
  return { mode, updateReady: s.updateReady };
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

let userAskedUpdate = false;
export function applyUpdate() {
  userAskedUpdate = true;
  if (waitingWorker) {
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    // Cadangan kalau controllerchange tidak datang.
    setTimeout(() => window.location.reload(), 3000);
  } else window.location.reload();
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
  const markReady = (w) => {
    waitingWorker = w;
    set({ updateReady: true });
  };
  if (reg.waiting && navigator.serviceWorker.controller) markReady(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const w = reg.installing;
    if (!w) return;
    w.addEventListener("statechange", () => {
      // Hanya tampilkan "Muat ulang" kalau sudah ada versi lama yang aktif (bukan kunjungan pertama).
      if (w.state === "installed" && navigator.serviceWorker.controller) markReady(w);
    });
  });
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
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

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

  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // Kunjungan pertama juga memicu controllerchange (clients.claim); itu tidak perlu dimuat ulang.
    if (reloading || !userAskedUpdate) return;
    reloading = true;
    window.location.reload();
  });
  // Versi build ikut di alamat, jadi setiap deploy baru memicu SW baru (dengan cache bernama versi itu).
  const v = process.env.REACT_APP_VERCEL_GIT_COMMIT_SHA || process.env.REACT_APP_BUILD_ID || "1";
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`/sw.js?v=${encodeURIComponent(String(v).slice(0, 12))}`, { scope: "/", updateViaCache: "none" })
      .then(watch)
      .catch(() => {});
  });
}
