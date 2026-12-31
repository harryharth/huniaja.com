import { useEffect, useState } from "react";
import axios from "axios";

/* Huniaja Customer Care (Live Desk): bantu widget chat website (components/LiveDeskWidget.jsx).
   Server: api/livedesk.js. Tombol yang diberi atribut data-livedesk membuka widget bila server chat aktif;
   bila belum aktif (server lama), tombol itu tetap berjalan seperti biasa (tautan WhatsApp). */

export const LD_API = `${process.env.REACT_APP_BACKEND_URL}/api/public/livedesk`;
const READY_KEY = "hj-livedesk-ready";
let readyPromise = null;

// Sekali per sesi browser: server punya Live Desk? Hasil disimpan di sessionStorage.
export function liveDeskReady() {
  if (readyPromise) return readyPromise;
  let cached = null;
  try {
    cached = sessionStorage.getItem(READY_KEY);
  } catch (e) {
    /* mode privat */
  }
  if (cached === "1" || cached === "0") {
    readyPromise = Promise.resolve(cached === "1");
    return readyPromise;
  }
  readyPromise = axios
    .get(`${LD_API}/status`, { timeout: 8000 })
    .then(({ data }) => !!(data && data.enabled))
    .catch(() => false)
    .then((ok) => {
      try {
        sessionStorage.setItem(READY_KEY, ok ? "1" : "0");
      } catch (e) {
        /* abaikan */
      }
      return ok;
    });
  return readyPromise;
}

export function useLiveDeskReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    liveDeskReady().then((ok) => live && setReady(ok));
    return () => {
      live = false;
    };
  }, []);
  return ready;
}

// Buka widget dari mana saja: openLiveDesk({ product: "KPR" }).
export function openLiveDesk(detail = {}) {
  window.dispatchEvent(new CustomEvent("huniaja:livedesk", { detail }));
}
