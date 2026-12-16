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
