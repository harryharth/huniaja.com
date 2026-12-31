import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { WA_URL } from "./ChatWidget";
import { LD_API, useLiveDeskReady } from "../lib/liveDesk";
import "./livedesk-widget.css";

/* Huniaja Customer Care: widget chat website (port React dari widget Live Desk Patnerku).
   - Balasan diketik manusia (petugas CS / owner) dari inbox /admin/live-desk. Tanpa AI, tanpa indikator
     mengetik palsu, tanpa status "online" palsu, tanpa nama petugas palsu: pengirim selalu "Huniaja Customer Care".
   - Token percakapan disimpan di perangkat ini (localStorage); server hanya menyimpan hash-nya.
   - Tombol "Lanjut via WhatsApp" hanya membuka WhatsApp bila pengunjung sendiri menekannya.
   - Bila server chat belum aktif, `fallback` (tombol WhatsApp lama) yang tampil. */

const KEY = "hj-livedesk-v1";
const TOPICS = [
  ["Cari rumah", "#001DF3"],
  ["KPR & Cicilan DP", "#0E9F6E"],
  ["Jadi Mitra", "#00B512"],
  ["Untuk Developer", "#7C3AED"],
  ["Lainnya", "#64748B"],
];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch (e) {
    return null;
  }
};
const save = (v) => {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v));
    else localStorage.removeItem(KEY);
  } catch (e) {
    /* mode privat: tetap jalan tanpa simpan */
  }
};
const cid = () => {
  const a = new Uint8Array(12);
  (window.crypto || window.msCrypto).getRandomValues(a);
  return "c" + Array.from(a, (b) => ("0" + b.toString(16)).slice(-2)).join("");
};
export function normPhone(raw) {
  let s = String(raw || "").replace(/[\s.\-()]/g, "");
  if (s.charAt(0) === "+") s = s.slice(1);
  if (!/^\d+$/.test(s)) return null;
  if (s.indexOf("62") === 0) s = s.slice(2);
  else if (s.charAt(0) === "0") s = s.slice(1);
  return s.charAt(0) === "8" && s.length >= 9 && s.length <= 12 ? "+62" + s : null;
}
export function sourceFromPath(p) {
  const m = /^\/([a-z0-9-]+)/.exec(p || "/");
  return m ? "web:" + m[1].slice(0, 30) : "web:beranda";
}
const hhmm = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${("0" + d.getHours()).slice(-2)}.${("0" + d.getMinutes()).slice(-2)}`;
};
const toLocalPhone = (p) => {
  const n = normPhone(p);
  return n ? "0" + n.slice(3) : "";
};
async function post(path, body) {
  try {
    const { data } = await axios.post(LD_API + path, body, { withCredentials: true, timeout: 15000 });
    return data;
  } catch (e) {
    const r = e.response;
    const err = new Error(r && r.data && typeof r.data.detail === "string" ? r.data.detail : "Gagal terhubung. Periksa internet lalu coba lagi.");
    err.status = r ? r.status : 0;
    throw err;
  }
}

const Ic = {
  chat: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.5-5.2A8.5 8.5 0 1 1 21 12z" />
      <path d="M8.5 11h7M8.5 14.5h4.5" />
    </svg>
  ),
  user: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  ),
  phone: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="2" width="12" height="20" rx="3" />
      <path d="M11 18h2" />
    </svg>
  ),
  mail: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  ),
  org: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
      <path d="M16 9h2a2 2 0 0 1 2 2v10M3 21h18M8 7h4M8 11h4M8 15h4" />
    </svg>
  ),
  msg: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5h16v11H9l-5 4z" />
    </svg>
  ),
  send: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h13M13 6l6 6-6 6" />
    </svg>
  ),
  wa: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
    </svg>
  ),
};

function Field({ id, label, req, icon, children }) {
  return (
    <>
      <label htmlFor={id}>
        {label}
        {req && <span className="req"> *</span>}
      </label>
      <div className={`fi${icon === "msg" ? " ta" : ""}`}>
        {Ic[icon]}
        {children}
      </div>
    </>
  );
}

/* ---------------------------- tampilan ---------------------------- */
// Dipisah dari logika supaya pratinjau bisa menampilkan setiap keadaan tanpa server.
export function LiveDeskView({ open, setOpen, sess, msgs, status, unread, mobileFab, form, onStart, onSend, onRetry, onReset, waHref, busyStart, errStart }) {
  const bodyRef = useRef(null);
  const taRef = useRef(null);
  const [draft, setDraft] = useState("");
  useEffect(() => {
    if (open && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [open, msgs.length, sess]);

  if (!open) {
    return (
      <button type="button" className={`hjld-fab${mobileFab ? " has-mobile" : ""}`} onClick={() => setOpen(true)} aria-label="Chat Tim Huniaja" data-testid="livedesk-fab">
        {Ic.chat}
        <span className="lbl">Chat Tim Huniaja</span>
        {unread > 0 && (
          <span className="badge" aria-label={`${unread} pesan baru`}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    );
  }

  const go = () => {
    const failed = msgs.find((m) => m.failed);
    const text = draft.trim();
    if (!text && failed) return onRetry(failed);
    if (!text) return undefined;
    setDraft("");
    onSend(text);
    return undefined;
  };
  const done = status === "RESOLVED" || status === "CLOSED";

  return (
    <section className="hjld-panel" role="dialog" aria-label="Huniaja Customer Care" data-testid="livedesk-panel">
      <div className="hd">
        <span className="av">{Ic.chat}</span>
        <div>
          <b>Huniaja Customer Care</b>
          <small>Kami balas secepatnya di jam kerja</small>
        </div>
        <button type="button" className="x" aria-label="Tutup chat" onClick={() => setOpen(false)} data-testid="livedesk-close">
          ×
        </button>
      </div>

      {!sess ? (
        <div className="bd">
          <div className="card hi">
            <span className="em" aria-hidden="true">
              Hi
            </span>
            <div>
              <b>Halo, ada yang bisa kami bantu?</b>
              <p>Pilih topik, isi data singkat, lalu tulis pertanyaan Anda. Balasan tim Huniaja muncul di chat ini.</p>
            </div>
          </div>
          <div className="card">
            <span className="sec">Topik</span>
            <div className="chips" role="group" aria-label="Topik pertanyaan">
              {TOPICS.map(([t, c]) => (
                <button key={t} type="button" className="chip" style={{ "--c": c }} aria-pressed={form.product === t} onClick={() => form.set({ product: form.product === t ? "" : t })}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="card">
            <form
              noValidate
              data-testid="livedesk-form"
              onSubmit={(e) => {
                e.preventDefault();
                onStart();
              }}
            >
              <span className="sec">Data Anda</span>
              <Field id="ld-name" label="Nama" req icon="user">
                <input id="ld-name" autoComplete="name" maxLength={80} placeholder="Nama Anda" value={form.name} onChange={(e) => form.set({ name: e.target.value })} />
              </Field>
              <Field id="ld-phone" label="Nomor HP (WhatsApp)" req icon="phone">
                <input id="ld-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={24} placeholder="0812xxxxxxxx" value={form.phone} onChange={(e) => form.set({ phone: e.target.value })} />
              </Field>
              <details>
                <summary>Tambah email atau nama perusahaan (opsional)</summary>
                <Field id="ld-email" label="Email" icon="mail">
                  <input id="ld-email" type="email" autoComplete="email" maxLength={120} placeholder="nama@email.com" value={form.email} onChange={(e) => form.set({ email: e.target.value })} />
                </Field>
                <Field id="ld-inst" label="Perusahaan / developer" icon="org">
                  <input id="ld-inst" autoComplete="organization" maxLength={120} placeholder="Nama perusahaan (bila ada)" value={form.institution} onChange={(e) => form.set({ institution: e.target.value })} />
                </Field>
              </details>
              <Field id="ld-msg" label="Pertanyaan Anda" req icon="msg">
                <textarea id="ld-msg" rows={3} maxLength={2000} placeholder="Contoh: saya cari rumah di Bekasi, budget 600 juta. Bisa KPR?" value={form.message} onChange={(e) => form.set({ message: e.target.value })} />
              </Field>
              <div className="hp" aria-hidden="true">
                <input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => form.set({ website: e.target.value })} />
              </div>
              <label className="ck" htmlFor="ld-consent">
                <input id="ld-consent" type="checkbox" checked={form.consent} onChange={(e) => form.set({ consent: e.target.checked })} data-testid="livedesk-consent" />
                <span>
                  Saya setuju data saya (nama, nomor HP, dan isi chat) diproses untuk membalas pertanyaan saya sesuai{" "}
                  <a href="/kebijakan-privasi" target="_blank" rel="noopener noreferrer">
                    Kebijakan Privasi
                  </a>{" "}
                  Huniaja.
                </span>
              </label>
              {errStart && (
                <p className="err" role="alert">
                  {errStart}
                </p>
              )}
              <button className="btn" type="submit" disabled={busyStart} data-testid="livedesk-start">
                {busyStart ? "Mengirim..." : "Mulai chat"}
                <span aria-hidden="true">›</span>
              </button>
              <p className="note">Nomor HP tidak diverifikasi dengan kode OTP. Pastikan nomornya benar.</p>
            </form>
          </div>
          <a className="wa-alt" href={waHref} target="_blank" rel="noopener noreferrer" data-wa-direct="">
            {Ic.wa}
            Lebih suka WhatsApp? Chat via WhatsApp
          </a>
        </div>
      ) : (
        <>
          <div className="bd chat" ref={bodyRef} aria-live="polite" data-testid="livedesk-messages">
            <p className="info">Balasan tim Huniaja Customer Care muncul di sini. Jendela ini boleh ditutup; percakapan tersimpan di perangkat ini.</p>
            {!msgs.length && <p className="st">Tulis pertanyaan Anda, tim kami akan membalas di sini.</p>}
            {msgs.map((m, i) => (
              <div key={m.client_msg_id || m.id || i} className={`m ${m.from === "customer" ? "c" : "t"}${m.pending ? " pend" : ""}${m.failed ? " fail" : ""}`} data-testid={`livedesk-msg-${m.from === "customer" ? "customer" : "team"}`}>
                {m.text}
                <small>
                  {m.from === "customer" ? "Anda" : "Huniaja Customer Care"} · {m.failed ? "gagal terkirim, ketuk kirim lagi" : m.pending ? "mengirim..." : hhmm(m.created_at)}
                </small>
              </div>
            ))}
            {done && <p className="st">Percakapan ditandai selesai. Kirim pesan bila masih ada pertanyaan.</p>}
          </div>
          <div className="ft">
            <div className="row">
              <textarea
                ref={taRef}
                rows={1}
                maxLength={2000}
                placeholder="Tulis pesan..."
                aria-label="Tulis pesan"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    go();
                  }
                }}
                data-testid="livedesk-input"
              />
              <button type="button" className="send" aria-label="Kirim pesan" onClick={go} data-testid="livedesk-send">
                {Ic.send}
              </button>
            </div>
            <div className="links">
              <a className="wa" href={waHref} target="_blank" rel="noopener noreferrer" data-wa-direct="" data-testid="livedesk-wa">
                {Ic.wa}
                Lanjut via WhatsApp
              </a>
              <button type="button" className="new" onClick={onReset}>
                Mulai percakapan baru
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

/* ---------------------------- logika ---------------------------- */
export default function LiveDeskWidget({ fallback = null }) {
  const ready = useLiveDeskReady();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const [open, setOpenState] = useState(false);
  const [sess, setSess] = useState(() => load());
  const [msgs, setMsgs] = useState([]);
  const [status, setStatus] = useState("");
  const [unread, setUnread] = useState(0);
  const [busyStart, setBusyStart] = useState(false);
  const [errStart, setErrStart] = useState("");
  const [form, setForm] = useState({ product: "", name: "", phone: "", email: "", institution: "", message: "", website: "", consent: false });
  const S = useRef({ open: false, last: "", busy: false, timer: null, msgs: [], sess: null });
  S.current.open = open;
  S.current.sess = sess;
  S.current.msgs = msgs;

  // Pengguna yang login: isi otomatis dari profil (tetap bisa diubah).
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({ ...f, name: f.name || user.name || "", phone: f.phone || toLocalPhone(user.phone), email: f.email || user.email || "" }));
  }, [user]);

  const stop = () => {
    if (S.current.timer) clearTimeout(S.current.timer);
    S.current.timer = null;
  };
  const reset = useCallback(() => {
    save(null);
    stop();
    S.current.last = "";
    setSess(null);
    setMsgs([]);
    setStatus("");
  }, []);

  const pollOnce = useCallback(async () => {
    const s = S.current;
    if (!s.sess || s.busy) return;
    s.busy = true;
    try {
      const r = await post("/poll", { token: s.sess.token, after: s.last });
      setStatus(r.status);
      const list = r.messages || [];
      if (list.length) s.last = list[list.length - 1].created_at;
      const fresh = list.filter((m) => !s.msgs.some((x) => (x.id && x.id === m.id) || (m.client_msg_id && x.client_msg_id === m.client_msg_id)));
      if (fresh.length) {
        setMsgs((l) => [...l, ...fresh.filter((m) => !l.some((x) => (x.id && x.id === m.id) || (m.client_msg_id && x.client_msg_id === m.client_msg_id)))]);
        if (!s.open) setUnread((n) => n + fresh.filter((m) => m.from !== "customer").length);
      }
    } catch (e) {
      if (e.status === 404) reset();
    } finally {
      s.busy = false;
      schedule(); // eslint-disable-line no-use-before-define
    }
  }, [reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const schedule = useCallback(() => {
    stop();
    if (!S.current.sess) return;
    S.current.timer = setTimeout(pollOnce, document.hidden ? 60000 : S.current.open ? 5000 : 30000);
  }, [pollOnce]);

  // Percakapan lama di perangkat ini: ambil pesannya sekali saat dimuat.
  useEffect(() => {
    if (!ready || !sess) return undefined;
    S.current.timer = setTimeout(pollOnce, 1500);
    return stop;
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const setOpen = useCallback(
    (v) => {
      setOpenState(v);
      S.current.open = v;
      if (v) setUnread(0);
      if (v && S.current.sess) {
        stop();
        pollOnce();
      }
    },
    [pollOnce]
  );

  // Tombol bertanda data-livedesk (tombol hijau "Chat Tim Huniaja" di menu) membuka widget.
  // Didengar di window fase capture: jalan sebelum pembelok WhatsApp milik Asisten (LeadBot).
  useEffect(() => {
    if (!ready) return undefined;
    const onClick = (e) => {
      const a = e.target && e.target.closest && e.target.closest("[data-livedesk]");
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      const product = a.getAttribute("data-livedesk") || "";
      if (product) setForm((f) => ({ ...f, product: f.product || product }));
      setOpen(true);
    };
    const onOpen = (e) => {
      const product = (e.detail && e.detail.product) || "";
      if (product) setForm((f) => ({ ...f, product: f.product || product }));
      setOpen(true);
    };
    const onKey = (e) => {
      if (e.key === "Escape" && S.current.open) setOpen(false);
    };
    window.addEventListener("click", onClick, true);
    window.addEventListener("huniaja:livedesk", onOpen);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("huniaja:livedesk", onOpen);
      document.removeEventListener("keydown", onKey);
    };
  }, [ready, setOpen]);

  useEffect(() => stop, []);

  // Jumlah balasan belum dibaca untuk tab "Chat" di menu bawah HP (MobileTabBar).
  useEffect(() => {
    window.__hjLdUnread = unread;
    window.dispatchEvent(new CustomEvent("huniaja:livedesk-unread", { detail: { count: unread } }));
  }, [unread]);

  const onStart = async () => {
    setErrStart("");
    const phone = normPhone(form.phone);
    const text = form.message.trim();
    if (form.name.trim().length < 2) return setErrStart("Nama wajib diisi.");
    if (!phone) return setErrStart("Nomor HP tidak valid. Gunakan nomor Indonesia, mis. 0812xxxxxxxx.");
    if (!text) return setErrStart("Tulis pertanyaan Anda dulu.");
    if (!form.consent) return setErrStart("Mohon setujui Kebijakan Privasi untuk memulai chat.");
    setBusyStart(true);
    try {
      const r = await post("/start", {
        name: form.name.trim(), phone, email: form.email.trim(), institution: form.institution.trim(), product: form.product, consent: true,
        source_id: sourceFromPath(pathname), page: pathname.slice(0, 200), message: text, client_msg_id: cid(), website: form.website,
      });
      const s = { token: r.token, thread_id: r.thread_id, name: r.name };
      save(s);
      setSess(s);
      S.current.sess = s;
      const list = r.messages || [];
      setMsgs(list);
      S.current.msgs = list;
      S.current.last = list.length ? list[list.length - 1].created_at : "";
      setStatus(r.status);
      setForm((f) => ({ ...f, message: "" }));
      schedule();
    } catch (e) {
      setErrStart(e.message);
    } finally {
      setBusyStart(false);
    }
    return undefined;
  };

  const deliver = async (m) => {
    try {
      const r = await post("/messages", { token: S.current.sess.token, text: m.text, client_msg_id: m.client_msg_id });
      setMsgs((l) => l.map((x) => (x.client_msg_id === m.client_msg_id ? { ...x, id: r.id, created_at: r.created_at, pending: false, failed: false } : x)));
    } catch (e) {
      if (e.status === 404) return reset();
      setMsgs((l) => l.map((x) => (x.client_msg_id === m.client_msg_id ? { ...x, pending: false, failed: true } : x)));
    }
    return undefined;
  };
  const onSend = (text) => {
    const m = { id: "", from: "customer", text, created_at: new Date().toISOString(), client_msg_id: cid(), pending: true };
    setMsgs((l) => [...l, m]);
    deliver(m);
  };
  const onRetry = (m) => {
    setMsgs((l) => l.map((x) => (x.client_msg_id === m.client_msg_id ? { ...x, failed: false, pending: true } : x)));
    deliver(m);
  };

  if (!ready) return fallback;
  if (pathname.startsWith("/admin")) return null;

  const code = sess && sess.thread_id ? sess.thread_id.slice(-6).toUpperCase() : "";
  const waHref = WA_URL(code ? `Halo Huniaja, saya lanjut dari chat website (kode ${code}).` : "Halo Huniaja, saya ingin bertanya tentang properti.");
  return (
    <div className="hjld" data-testid="livedesk-root">
      <LiveDeskView
        open={open}
        setOpen={setOpen}
        sess={sess}
        msgs={msgs}
        status={status}
        unread={unread}
        mobileFab={!!sess}
        form={{ ...form, set: (p) => setForm((f) => ({ ...f, ...p })) }}
        onStart={onStart}
        onSend={onSend}
        onRetry={onRetry}
        onReset={reset}
        waHref={waHref}
        busyStart={busyStart}
        errStart={errStart}
      />
    </div>
  );
}
