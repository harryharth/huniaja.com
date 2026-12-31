import { useEffect, useState } from "react";
import axios from "axios";

/* Huniaja Customer Care (Live Desk): bantu widget chat website (components/LiveDeskWidget.jsx).
   Server: api/livedesk.js. Tombol yang diberi atribut data-livedesk membuka widget bila server chat aktif;
   bila belum aktif (server lama), tombol itu tetap berjalan seperti biasa (tautan WhatsApp). */

export const LD_API = `${process.env.REACT_APP_BACKEND_URL}/api/public/livedesk`;
const READY_KEY = "hj-livedesk-ready";
let readyPromise = null;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Server API kadang membalas 503 saat baru bangun. Coba sampai 3 kali; "" = tidak terjawab (jangan disimpan).
async function checkStatus() {
  for (let i = 0; i < 3; i += 1) {
    try {
      const { data } = await axios.get(`${LD_API}/status`, { timeout: 8000 });
      return data && data.enabled ? "1" : "0";
    } catch (e) {
      if (i < 2) await wait(2500 * (i + 1));
    }
  }
  return "";
}

// Sekali per sesi browser: server punya Live Desk? Jawaban server disimpan di sessionStorage;
// kegagalan jaringan tidak disimpan, supaya kunjungan berikutnya mencoba lagi.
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
  readyPromise = checkStatus().then((v) => {
    if (v) {
      try {
        sessionStorage.setItem(READY_KEY, v);
      } catch (e) {
        /* abaikan */
      }
    } else {
      readyPromise = null; // gagal terhubung: halaman berikutnya mencoba lagi
    }
    return v === "1";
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
