import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/* Posisi gulir:
   - pindah ke halaman lain (klik tautan): mulai dari atas;
   - tombol kembali/maju: kembali ke posisi gulir terakhir di halaman itu (mis. hasil pencarian
     setelah membuka detail properti). Isi halaman sering dimuat belakangan, jadi posisi dicoba
     ulang sampai halaman cukup panjang, dan berhenti begitu pengguna menggulir sendiri.
   Posisi disimpan per entri riwayat di sessionStorage. Filter pencarian ada di alamat (URL). */

const KEY = "hj-scroll";
const read = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || {};
  } catch (e) {
    return {};
  }
};
const write = (k, y) => {
  try {
    const m = read();
    delete m[k];
    m[k] = Math.round(y);
    const keys = Object.keys(m);
    if (keys.length > 60) delete m[keys[0]];
    sessionStorage.setItem(KEY, JSON.stringify(m));
  } catch (e) {
    /* penyimpanan penuh atau diblokir */
  }
};

export default function ScrollToTop() {
  const { pathname, key } = useLocation();
  const navType = useNavigationType();
  const prevPath = useRef(null);

  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  }, []);

  // catat posisi gulir untuk entri riwayat ini (layout effect: disimpan sebelum halaman baru menggeser gulir)
  useLayoutEffect(() => {
    let last = window.scrollY;
    let t = 0;
    const onScroll = () => {
      last = window.scrollY;
      clearTimeout(t);
      t = setTimeout(() => write(key, last), 120);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
      write(key, last);
    };
  }, [key]);

  useEffect(() => {
    const samePage = prevPath.current === pathname;
    const first = prevPath.current === null;
    prevPath.current = pathname;

    if (navType !== "POP") {
      // hanya filter/kueri yang berubah di halaman yang sama: biarkan halaman mengatur gulirnya
      if (!samePage) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      return undefined;
    }
    if (first) return undefined;

    const y = read()[key] || 0;
    if (!y) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      return undefined;
    }
    let raf = 0;
    let stopped = false;
    const t0 = performance.now();
    const stop = () => {
      stopped = true;
    };
    const tryScroll = () => {
      if (stopped) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: Math.min(y, Math.max(0, max)), left: 0, behavior: "instant" });
      if (max >= y || performance.now() - t0 > 2500) return;
      raf = requestAnimationFrame(tryScroll);
    };
    window.addEventListener("wheel", stop, { passive: true, once: true });
    window.addEventListener("touchstart", stop, { passive: true, once: true });
    window.addEventListener("keydown", stop, { once: true });
    tryScroll();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [pathname, key, navType]);

  return null;
}
