import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { userApi } from "../lib/market";
import Icon from "./Icon";
import { FAVORITES_CHANGED, announceFavorites, cancelPendingFavorite, loginUrl, takePendingFavorite } from "../lib/loginPrompt";

/* Jendela "Masuk dulu" untuk pengunjung (dibuka lewat askLogin di lib/loginPrompt.js), plus kelanjutan
   favorit setelah masuk: properti yang tadi ditekan hatinya disimpan sekali, lalu muncul pesan singkat.
   Dipasang sekali di App.js. role="dialog" membuat menu bawah HP bersembunyi selama jendela terbuka. */

const COPY = {
  favorite: { icon: "favorite", title: "Masuk untuk menyimpan favorit", text: "Setelah masuk, Anda kembali ke halaman ini dan properti ini langsung tersimpan di Favorit." },
  booking: { icon: "calendar_month", title: "Masuk untuk booking unit", text: "Booking memerlukan akun supaya status dan dokumen booking bisa Anda pantau. Setelah masuk, Anda kembali ke halaman ini." },
  default: { icon: "person", title: "Masuk ke akun Huniaja", text: "Fitur ini memerlukan akun. Setelah masuk, Anda kembali ke halaman ini." },
};

export default function LoginPrompt() {
  const { user, loading } = useAuth();
  const [ask, setAsk] = useState(null); // { kind, next }
  const [note, setNote] = useState("");
  const firstRef = useRef(null);

  useEffect(() => {
    const on = (e) => setAsk(e.detail || { kind: "default", next: "/" });
    window.addEventListener("huniaja:login-prompt", on);
    return () => window.removeEventListener("huniaja:login-prompt", on);
  }, []);

  useEffect(() => {
    if (!ask) return undefined;
    const prev = document.activeElement;
    if (firstRef.current) firstRef.current.focus();
    const onKey = (e) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (prev && prev.focus) prev.focus();
    };
  }, [ask]);

  // Setelah masuk: lanjutkan favorit yang tertunda (API favorit membalik status, jadi cek daftar dulu).
  useEffect(() => {
    if (loading || !user) return undefined;
    const id = takePendingFavorite();
    if (!id) return undefined;
    let alive = true;
    (async () => {
      try {
        const { data } = await userApi.get("/user/favorites");
        const has = (data || []).some((x) => String(x.id) === id);
        if (!has) await userApi.post(`/user/favorites/${encodeURIComponent(id)}`);
        if (!alive) return;
        announceFavorites();
        setNote("Disimpan ke Favorit");
      } catch {
        if (alive) setNote("Favorit belum tersimpan. Tekan ikon hati sekali lagi.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [user, loading]);

  useEffect(() => {
    if (!note) return undefined;
    const t = setTimeout(() => setNote(""), 3500);
    return () => clearTimeout(t);
  }, [note]);

  function close() {
    cancelPendingFavorite();
    setAsk(null);
  }

  const c = ask ? COPY[ask.kind] || COPY.default : null;

  return (
    <>
      {ask && (
        <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-3 sm:p-6">
          <div className="absolute inset-0 bg-[#0A1033]/45" aria-hidden="true" onClick={close} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hj-login-prompt-title"
            data-testid="login-prompt"
            className="relative w-full max-w-[400px] rounded-[24px] bg-white p-6 shadow-[0_24px_60px_-20px_rgba(16,24,40,0.45)]"
          >
            <button
              type="button"
              onClick={close}
              aria-label="Tutup"
              className="absolute right-3 top-3 w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40"
            >
              <Icon name="close" size={20} />
            </button>
            <span className="w-12 h-12 rounded-2xl bg-[#E9EDFF] text-[#001DF3] flex items-center justify-center">
              <Icon name={c.icon} size={26} />
            </span>
            <h2 id="hj-login-prompt-title" className="mt-4 pr-8 text-[19px] font-bold leading-snug text-[#101828]">
              {c.title}
            </h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-slate-500">{c.text}</p>
            <div className="mt-6 grid gap-2.5">
              <Link
                ref={firstRef}
                to={loginUrl(ask.next)}
                onClick={() => setAsk(null)}
                className="h-12 rounded-full bg-[#001DF3] text-white text-[15px] font-semibold inline-flex items-center justify-center hover:bg-[#0017C4] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40 focus-visible:ring-offset-2"
              >
                Masuk
              </Link>
              <Link
                to={loginUrl(ask.next, true)}
                onClick={() => setAsk(null)}
                className="h-12 rounded-full border border-slate-300 text-[#101828] text-[15px] font-semibold inline-flex items-center justify-center hover:border-[#001DF3] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40"
              >
                Daftar akun baru
              </Link>
              <button
                type="button"
                onClick={close}
                className="h-11 rounded-full text-[14px] font-semibold text-slate-500 hover:text-[#101828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40"
              >
                Nanti saja
              </button>
            </div>
          </div>
        </div>
      )}
      {note && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-[112px] lg:bottom-8 z-[90] max-w-[calc(100vw-32px)] rounded-full bg-[#101828] px-5 py-3 text-[14px] font-semibold text-white shadow-lg inline-flex items-center gap-2"
        >
          <Icon name="favorite" size={18} className="text-[#FF6B8B]" />
          {note}
        </div>
      )}
    </>
  );
}

// Untuk komponen yang menyimpan status favorit sendiri: muat ulang saat favorit berubah dari luar.
export function useFavoritesChanged(fn) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const on = () => ref.current();
    window.addEventListener(FAVORITES_CHANGED, on);
    return () => window.removeEventListener(FAVORITES_CHANGED, on);
  }, []);
}
