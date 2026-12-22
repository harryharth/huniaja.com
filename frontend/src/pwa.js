/* PWA Huniaja: daftar service worker, tombol install, dan pemberitahuan versi baru.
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

/* "prompt" = dialog install bawaan browser (Chrome/Edge Android & desktop),
   "ios" = tampilkan petunjuk Bagikan -> Tambah ke Layar Utama, null = sembunyikan tombol. */
export function useInstall() {
  const s = useSyncExternalStore(subscribe, snapshot, snapshot);
  let mode = null;
  if (!s.installed) {
    if (s.canPrompt) mode = "prompt";
    else if (isIOS()) mode = "ios";
  }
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
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") reg.update().catch(() => {});
  });
}

export function registerServiceWorker() {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // Kunjungan pertama juga memicu controllerchange (clients.claim); itu tidak perlu dimuat ulang.
    if (reloading || !userAskedUpdate) return;
    reloading = true;
    window.location.reload();
  });
  // Versi build ikut di alamat, jadi setiap deploy baru memicu pemeriksaan versi.
  const v = process.env.REACT_APP_VERCEL_GIT_COMMIT_SHA || process.env.REACT_APP_BUILD_ID || "1";
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`/sw.js?v=${encodeURIComponent(String(v).slice(0, 12))}`, { scope: "/" })
      .then(watch)
      .catch(() => {});
  });
}
