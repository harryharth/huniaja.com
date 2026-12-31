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
   - Tidak ada tautan WhatsApp di dalam widget (permintaan owner).
   - Di HP (< 768px) widget tampil sebagai bottom sheet ~70% tinggi layar dengan lapisan gelap di belakangnya.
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

// Jam layanan yang sudah dipakai di situs (chat WhatsApp Huniaja: 08.00-21.00 WIB setiap hari).
const AVATAR = "/icon-192.png";
const wibHour = () => (new Date().getUTCHours() + 7) % 24;
const inHours = () => {
  const h = wibHour();
  return h >= 8 && h < 21;
};

// Kartu topik: ikon garis (gaya ikon situs), judul, dan subjudul singkat. Warna dari TOPICS.
const tIcon = (d) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);
const TOPIC_INFO = {
  "Cari rumah": { sub: "Rekomendasi sesuai budget", icon: tIcon(<path d="M3.5 10.5 12 3.5l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5A1.5 1.5 0 0 1 3.5 19z" />) },
  "KPR & Cicilan DP": {
    sub: "Simulasi & syarat",
    icon: tIcon(
      <>
        <rect x="5" y="2.5" width="14" height="19" rx="2.5" />
        <path d="M8.5 6.5h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5" />
      </>,
    ),
  },
  "Jadi Mitra": {
    sub: "Gabung program Mitra",
    icon: tIcon(
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.2 14.2A6.5 6.5 0 0 1 21.5 20" />
      </>,
    ),
  },
  "Untuk Developer": { sub: "Tayangkan proyek", icon: tIcon(<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2.5 21h19M8 7.5h4M8 11.5h4M8 15.5h4" />) },
  Lainnya: {
    sub: "Pertanyaan umum",
    icon: tIcon(
      <>
        <path d="M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 21l1.4-4.6A8.5 8.5 0 1 1 20.5 12z" />
        <path d="M9.7 9.6a2.4 2.4 0 0 1 4.6.9c0 1.6-2.3 1.9-2.3 3.3M12 16.6h.01" />
      </>,
    ),
  },
};

function TeamRow({ children, last = true }) {
  return (
    <div className={`tr${last ? "" : " stack"}`}>
      {last ? <img className="mini" src={AVATAR} alt="" aria-hidden="true" /> : <span className="mini" aria-hidden="true" />}
      <div className="col">{children}</div>
    </div>
  );
}

/* ---------------------------- tampilan ---------------------------- */
// Dipisah dari logika supaya pratinjau bisa menampilkan setiap keadaan tanpa server.
export function LiveDeskView({ open, setOpen, sess, msgs, status, unread, mobileFab, form, onStart, onSend, onRetry, onReset, waHref, busyStart, errStart }) {
  const bodyRef = useRef(null);
  const nameRef = useRef(null);
  const [draft, setDraft] = useState("");
  const [ask, setAsk] = useState(false);
  const [extra, setExtra] = useState(false);
  const open8 = inHours();
  const showId = !!(form.product || ask || form.name || form.message);
  useEffect(() => {
    if (open && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [open, msgs.length, sess, form.product, showId, errStart]);
  // Bottom sheet HP: ikuti area layar yang terlihat saat keyboard muncul (iPhone tidak mengecilkan layar sendiri),
  // supaya kolom ketik dan persetujuan tetap di atas keyboard.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!open || !vv) return undefined;
    const root = document.documentElement;
    let tallest = vv.height;
    const fit = () => {
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      tallest = Math.max(tallest, vv.height);
      root.style.setProperty("--hjld-kb", `${Math.round(kb)}px`);
      root.style.setProperty("--hjld-vvh", `${Math.round(vv.height)}px`);
      // Keyboard terbuka (area terlihat jauh lebih pendek): sheet mengisi area di atas keyboard.
      if (vv.height < tallest * 0.8) root.setAttribute("data-hjld-kb", "");
      else root.removeAttribute("data-hjld-kb");
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      root.style.removeProperty("--hjld-kb");
      root.style.removeProperty("--hjld-vvh");
      root.removeAttribute("data-hjld-kb");
    };
  }, [open]);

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
  const start = () => {
    setAsk(true);
    if (form.name.trim().length < 2 && nameRef.current) setTimeout(() => nameRef.current && nameRef.current.focus(), 0);
    onStart();
  };
  const done = status === "RESOLVED" || status === "CLOSED";
  const first = (form.name || "").trim().split(/\s+/)[0];

  const scrim = <div className="hjld-scrim" aria-hidden="true" onClick={() => setOpen(false)} data-testid="livedesk-scrim" />;
  const header = (
    <div className="hd">
      <span className="avw">
        <img className="av" src={AVATAR} alt="" aria-hidden="true" />
        {open8 && <i className="dot" aria-hidden="true" />}
      </span>
      <div className="who">
        <b>Huniaja Customer Care</b>
        <small>
          <i className={open8 ? "on" : ""} aria-hidden="true" />
          {open8 ? "Biasanya membalas dalam beberapa menit" : "Di luar jam layanan. Dibalas mulai 08.00 WIB"}
        </small>
      </div>
      <button type="button" className="x" aria-label="Tutup chat" onClick={() => setOpen(false)} data-testid="livedesk-close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );

  if (!sess) {
    return (
      <>
      {scrim}
      <section className="hjld-panel" role="dialog" aria-label="Huniaja Customer Care" data-testid="livedesk-panel">
        <span className="grab" aria-hidden="true" />
        {header}
        <form
          className="frm"
          noValidate
          data-testid="livedesk-form"
          onSubmit={(e) => {
            e.preventDefault();
            start();
          }}
        >
          <div className="bd chat" ref={bodyRef}>
            <p className="day">Layanan 08.00–21.00 WIB setiap hari</p>
            <TeamRow>
              <div className="m t hi">
                <b>Halo{first ? `, ${first}` : ""}!</b> Ada yang bisa kami bantu? Pilih topik di bawah, atau langsung tulis pertanyaan Anda di kolom chat.
              </div>
            </TeamRow>

            {!form.product ? (
              <div className="tp" role="group" aria-label="Pilih topik">
                {TOPICS.map(([t, c]) => {
                  const info = TOPIC_INFO[t] || {};
                  return (
                    <button key={t} type="button" className={`card${t === "Lainnya" ? " wide" : ""}`} style={{ "--c": c }} onClick={() => form.set({ product: t })}>
                      <span className="ic">{info.icon}</span>
                      <span className="tx">
                        <b>{t}</b>
                        {info.sub && <small>{info.sub}</small>}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="me">
                <div className="m c pick">
                  {TOPIC_INFO[form.product] && <span className="ic">{TOPIC_INFO[form.product].icon}</span>}
                  {form.product}
                </div>
                <button type="button" className="chg" onClick={() => form.set({ product: "" })}>
                  Ganti topik
                </button>
              </div>
            )}

            {showId && (
              <TeamRow>
                <div className="m t">{form.product ? `Baik, untuk topik ${form.product}. ` : ""}Boleh kenalan dulu? Isi nama dan nomor WhatsApp supaya tim kami bisa membalas.</div>
                <div className="idc">
                  <label className="f">
                    <span className="sr">Nama</span>
                    {Ic.user}
                    <input ref={nameRef} id="ld-name" autoComplete="name" maxLength={80} placeholder="Nama Anda" value={form.name} onChange={(e) => form.set({ name: e.target.value })} />
                  </label>
                  <label className="f">
                    <span className="sr">Nomor HP (WhatsApp)</span>
                    {Ic.phone}
                    <input id="ld-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={24} placeholder="Nomor WhatsApp" value={form.phone} onChange={(e) => form.set({ phone: e.target.value })} />
                  </label>
                  {extra ? (
                    <>
                      <label className="f">
                        <span className="sr">Email (opsional)</span>
                        {Ic.mail}
                        <input id="ld-email" type="email" autoComplete="email" maxLength={120} placeholder="Email (opsional)" value={form.email} onChange={(e) => form.set({ email: e.target.value })} />
                      </label>
                      <label className="f">
                        <span className="sr">Perusahaan atau developer (opsional)</span>
                        {Ic.org}
                        <input id="ld-inst" autoComplete="organization" maxLength={120} placeholder="Perusahaan / developer (opsional)" value={form.institution} onChange={(e) => form.set({ institution: e.target.value })} />
                      </label>
                    </>
                  ) : (
                    <button type="button" className="more" onClick={() => setExtra(true)}>
                      + Email atau nama perusahaan (opsional)
                    </button>
                  )}
                  <p className="hint">Contoh 0812xxxxxxxx. Kami tidak mengirim kode OTP, jadi pastikan nomornya benar.</p>
                </div>
              </TeamRow>
            )}

          </div>

          <div className="ft">
            <div className="hp" aria-hidden="true">
              <input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => form.set({ website: e.target.value })} />
            </div>
            {errStart && (
              <p className="err" role="alert">
                {errStart}
              </p>
            )}
            <label className="ck" htmlFor="ld-consent">
              <input id="ld-consent" type="checkbox" checked={form.consent} onChange={(e) => form.set({ consent: e.target.checked })} data-testid="livedesk-consent" />
              <span>
                Saya setuju data saya diproses sesuai{" "}
                <a href="/kebijakan-privasi" target="_blank" rel="noopener noreferrer">
                  Kebijakan Privasi
                </a>
              </span>
            </label>
            <div className="row">
              <textarea
                id="ld-msg"
                rows={1}
                maxLength={2000}
                placeholder="Tulis pertanyaan Anda..."
                aria-label="Pertanyaan Anda"
                value={form.message}
                onChange={(e) => {
                  form.set({ message: e.target.value });
                  if (!ask && e.target.value.trim()) setAsk(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    start();
                  }
                }}
              />
              <button className="send" type="submit" disabled={busyStart} aria-label={busyStart ? "Mengirim" : "Mulai chat"} data-testid="livedesk-start">
                {busyStart ? <span className="spin" aria-hidden="true" /> : Ic.send}
              </button>
            </div>
          </div>
        </form>
      </section>
      </>
    );
  }

  return (
    <>
    {scrim}
    <section className="hjld-panel" role="dialog" aria-label="Huniaja Customer Care" data-testid="livedesk-panel">
      <span className="grab" aria-hidden="true" />
      {header}
      <div className="bd chat" ref={bodyRef} aria-live="polite" data-testid="livedesk-messages">
        <p className="day">Balasan tim muncul di sini. Jendela ini boleh ditutup, percakapan tersimpan di perangkat ini.</p>
        {!msgs.length && <p className="st">Tulis pertanyaan Anda, tim kami akan membalas di sini.</p>}
        {msgs.map((m, i) => {
          const mine = m.from === "customer";
          const next = msgs[i + 1];
          const lastOfRun = !next || (next.from === "customer") !== mine;
          const bubble = (
            <div className={`m ${mine ? "c" : "t"}${m.pending ? " pend" : ""}${m.failed ? " fail" : ""}`} data-testid={`livedesk-msg-${mine ? "customer" : "team"}`}>
              {m.text}
              <small>{m.failed ? "Gagal terkirim, ketuk kirim lagi" : m.pending ? "Mengirim..." : `${mine ? "" : "Huniaja Customer Care · "}${hhmm(m.created_at)}`}</small>
            </div>
          );
          return mine ? (
            <div key={m.client_msg_id || m.id || i} className="me">
              {bubble}
            </div>
          ) : (
            <TeamRow key={m.client_msg_id || m.id || i} last={lastOfRun}>
              {bubble}
            </TeamRow>
          );
        })}
        {done && <p className="st">Percakapan ditandai selesai. Kirim pesan bila masih ada pertanyaan.</p>}
      </div>
      <div className="ft">
        <div className="row">
          <textarea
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
          <button type="button" className="new" onClick={onReset}>
            Mulai percakapan baru
          </button>
        </div>
      </div>
    </section>
    </>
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
