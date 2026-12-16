// Meta (Facebook) Pixel. Hanya dimuat bila Pixel ID diisi di dashboard
// (Pengaturan > Iklan Meta). Tanpa ID, semua fungsi di sini tidak melakukan apa-apa.

let loadedId = null;

export function initPixel(id) {
  const pid = String(id || "").replace(/\D/g, "");
  if (!pid || typeof window === "undefined") return false;
  if (loadedId === pid) return true;
  /* eslint-disable */
  if (!window.fbq) {
    !(function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = !0;
      n.version = "2.0";
      n.queue = [];
      t = b.createElement(e);
      t.async = !0;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  }
  /* eslint-enable */
  window.fbq("init", pid);
  loadedId = pid;
  return true;
}

export function track(event, params) {
  if (loadedId && window.fbq) window.fbq("track", event, params || {});
}

export function trackCustom(event, params) {
  if (loadedId && window.fbq) window.fbq("trackCustom", event, params || {});
}

/* ---------------- Google Ads (konversi) ----------------
   Diisi di dashboard: Pengaturan > Iklan Google.
   gads_id contoh "AW-123456789", gads_label contoh "AbCdEfGhIjK". */
let gadsId = null;

export function initGoogleAds(id) {
  const gid = String(id || "").trim().toUpperCase();
  if (!/^AW-\d{6,}$/.test(gid) || typeof window === "undefined") return false;
  if (gadsId === gid) return true;
  if (!window.gtag) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${gid}`;
    document.head.appendChild(s);
    window.gtag("js", new Date());
  }
  window.gtag("config", gid);
  gadsId = gid;
  return true;
}

export function gadsConversion(label) {
  const l = String(label || "").trim();
  if (gadsId && l && window.gtag) window.gtag("event", "conversion", { send_to: `${gadsId}/${l}` });
}