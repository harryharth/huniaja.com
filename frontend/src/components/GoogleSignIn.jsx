import React, { useEffect, useRef, useState } from "react";
import axios from "axios";

/* Tombol resmi "Masuk dengan Google" (Google Identity Services).
   - client_id diambil dari GET /api/auth/google/config; REACT_APP_GOOGLE_CLIENT_ID hanya cadangan.
   - Tombol tidak tampil bila login Google belum diaktifkan (enabled false / 503) atau skrip Google gagal dimuat.
   - Jangan dipakai di login admin.
   - Kredensial (ID token) hanya dikirim ke API Huniaja, tidak pernah ke analytics atau log. */

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const GSI_SRC = "https://accounts.google.com/gsi/client";

let configPromise = null;
function loadConfig() {
  if (!configPromise) {
    configPromise = axios
      .get(`${API}/auth/google/config`)
      .then(({ data }) => (data && data.enabled && data.client_id ? data.client_id : null))
      .catch(() => process.env.REACT_APP_GOOGLE_CLIENT_ID || null);
  }
  return configPromise;
}

let scriptPromise = null;
function loadScript() {
  if (window.google && window.google.accounts && window.google.accounts.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = GSI_SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error("gsi"));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

/* Kirim credential ke API. extra = {consent, role, phone, company_name} untuk email baru. */
export async function googleLogin(credential, extra = {}) {
  return axios.post(`${API}/auth/google`, { credential, ...extra }, { withCredentials: true });
}

export function googleErrorText(err) {
  const r = err && err.response;
  if (!r) return "Tidak dapat terhubung. Periksa koneksi Anda lalu coba lagi.";
  const d = r.data && r.data.detail;
  if (r.status === 401) return "Sesi Google tidak valid. Silakan coba lagi.";
  if (r.status === 503) return "Masuk dengan Google belum tersedia. Silakan masuk dengan email.";
  if (typeof d === "string" && d) return d;
  if (r.status === 403) return "Akun Google ini tidak dapat dipakai untuk masuk. Hubungi tim Huniaja bila perlu bantuan.";
  if (r.status === 409) return "Email ini sudah tertaut ke akun Google lain.";
  return "Masuk dengan Google gagal. Coba lagi.";
}

/**
 * onCredential(credential) dipanggil setelah pengguna memilih akun Google.
 * text: "signin_with" | "signup_with" | "continue_with"
 */
export default function GoogleSignIn({ onCredential, text = "continue_with", onUnavailable }) {
  const box = useRef(null);
  const cb = useRef(onCredential);
  const [state, setState] = useState("loading"); // loading | ready | off
  cb.current = onCredential;

  useEffect(() => {
    let alive = true;
    (async () => {
      const clientId = await loadConfig();
      if (!clientId) {
        if (alive) setState("off");
        if (onUnavailable) onUnavailable();
        return;
      }
      try {
        await loadScript();
      } catch (_) {
        if (alive) setState("off");
        return;
      }
      if (!alive || !box.current) return;
      const g = window.google.accounts.id;
      g.initialize({
        client_id: clientId,
        callback: (res) => res && res.credential && cb.current && cb.current(res.credential),
        ux_mode: "popup",
        auto_select: false,
        cancel_on_tap_outside: true,
        context: text === "signup_with" ? "signup" : "signin",
      });
      const width = Math.min(400, Math.max(200, Math.round(box.current.getBoundingClientRect().width)));
      box.current.innerHTML = "";
      g.renderButton(box.current, { type: "standard", theme: "outline", size: "large", shape: "pill", text, logo_alignment: "left", locale: "id", width });
      setState("ready");
    })();
    return () => {
      alive = false;
    };
  }, [text, onUnavailable]);

  if (state === "off") return null;
  return (
    <div>
      <div className="flex items-center gap-3 my-4" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-[12px] font-semibold text-slate-400">atau</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <div ref={box} className="flex justify-center min-h-[44px]" data-testid="google-signin" />
    </div>
  );
}
