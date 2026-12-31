import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { ArrowLeft, Bell, Check, ChevronDown, Inbox, LayoutDashboard, LogOut, MessagesSquare, Users, X } from "lucide-react";
import { adminApi, getToken, clearToken } from "./adminApi";
import "./livedesk.css";

/* Huniaja Customer Care: inbox chat website (port dari inbox Live Desk Patnerku, pages/LiveDesk.tsx).
   Server: api/livedesk.js. Dibalas manusia (petugas CS / owner), tanpa AI.
   Peran: super_admin (owner) dan admin melihat semuanya; akun "cs" hanya halaman ini.
   Status ESCALATED tampil sebagai "Menunggu Owner": hanya owner yang bisa memindahkannya keluar. */

export const LD_STATUSES = ["NEW", "OPEN", "WAITING_CUSTOMER", "WAITING_TEAM", "ESCALATED", "RESOLVED", "CLOSED"];
export const STATUS_LABEL = {
  NEW: "Baru", OPEN: "Dibuka", WAITING_CUSTOMER: "Menunggu pelanggan", WAITING_TEAM: "Menunggu tim", ESCALATED: "Menunggu Owner", RESOLVED: "Selesai", CLOSED: "Ditutup",
};
const ACTIVE = "NEW,OPEN,WAITING_CUSTOMER,WAITING_TEAM,ESCALATED";
const WAITING = "NEW,WAITING_TEAM,ESCALATED";
const STATUS_COLOR = {
  NEW: "#E11D48", OPEN: "#001DF3", WAITING_CUSTOMER: "#0284C7", WAITING_TEAM: "#F59E0B", ESCALATED: "#C026D3", RESOLVED: "#00B512", CLOSED: "#98A2B3",
};
const STATUS_OPTS = LD_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s], color: STATUS_COLOR[s] }));

const errMsg = (e, fallback) => (e && e.response && e.response.data && typeof e.response.data.detail === "string" ? e.response.data.detail : fallback);
const newCid = () => "a" + Array.from(window.crypto.getRandomValues(new Uint8Array(12)), (b) => ("0" + b.toString(16)).slice(-2)).join("");
const fmtTime = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const t = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === now.toDateString() ? t : `${d.toLocaleDateString("id-ID", { day: "numeric", month: "short" })} ${t}`;
};
const senderLabel = (m) => (m.sender === "customer" ? "Pelanggan" : m.sender === "owner" ? `Owner${m.author_name ? " · " + m.author_name : ""}` : `CS${m.author_name ? " · " + m.author_name : ""}`);
const fmtMinutes = (m) => (m === null || m === undefined ? "-" : m < 60 ? `${Math.round(m)} mnt` : m < 1440 ? `${(m / 60).toFixed(1).replace(".", ",")} jam` : `${(m / 1440).toFixed(1).replace(".", ",")} hari`);
const dayLabel = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.value = 0.06;
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.18);
  } catch (e) {
    /* suara opsional */
  }
}

// Ambil data berkala (pengganti react-query di Patnerku).
function usePoll(path, ms, enabled = true) {
  const [data, setData] = useState(undefined);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!path) return;
    try {
      const { data: d } = await adminApi.get(path);
      setData(d);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    if (!enabled) return undefined;
    setLoading(true);
    load();
    const t = setInterval(load, ms);
    return () => clearInterval(t);
  }, [load, ms, enabled]);
  return { data, error, loading, reload: load };
}

function useToast() {
  const [t, setT] = useState(null);
  const show = useCallback((text, tone = "ok") => {
    setT({ text, tone, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!t) return undefined;
    const x = setTimeout(() => setT(null), 3500);
    return () => clearTimeout(x);
  }, [t]);
  const node = t ? (
    <div className={`ld-toast ${t.tone}`} role="status">
      {t.text}
    </div>
  ) : null;
  return [show, node];
}

export default function LiveDeskPage() {
  const [me, setMe] = useState(null);
  const [fail, setFail] = useState("");
  useEffect(() => {
    if (!getToken()) return;
    adminApi
      .get("/admin/me")
      .then((r) => setMe(r.data))
      .catch((e) => setFail(errMsg(e, "Gagal memuat akun")));
  }, []);
  if (!getToken()) return <Navigate to="/admin/login" replace />;
  if (fail) return <div className="ld-deny"><h1>Customer Care</h1><p>{fail}</p><a href="/admin/login">Masuk lagi</a></div>;
  if (!me) return <div className="ld-deny"><p>Memuat...</p></div>;
  return <LiveDesk me={me} />;
}

/* Dropdown bertema (pengganti <select> native). Desktop: menu melayang. HP: lembar dari bawah. */
function LdSelect({ value, options, onChange, label, testid, compact = false, disabled = false }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const btn = useRef(null);
  const cur = options.find((o) => o.value === value) || options[0];
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrap.current && !wrap.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        if (btn.current) btn.current.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    const on = wrap.current && wrap.current.querySelector(".ld-sel-opt.on");
    if (on) on.focus();
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const pick = (v) => {
    setOpen(false);
    if (btn.current) btn.current.focus();
    if (v !== value) onChange(v);
  };
  return (
    <div ref={wrap} className={`ld-sel ${open ? "open" : ""} ${compact ? "compact" : ""}`}>
      <button ref={btn} type="button" className="ld-sel-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={label} disabled={disabled} onClick={() => setOpen((v) => !v)} data-testid={testid}>
        {cur && cur.color && <i className="ld-sel-dot" style={{ background: cur.color }} aria-hidden="true" />}
        <span>{cur && cur.label}</span>
        <ChevronDown size={15} className="ld-sel-chev" aria-hidden="true" />
      </button>
      {open && (
        <>
          <div className="ld-sel-back" aria-hidden="true" onClick={() => setOpen(false)} />
          <div className="ld-sel-menu" role="listbox" aria-label={label}>
            <div className="ld-sel-head">
              <b>{label}</b>
              <button type="button" onClick={() => setOpen(false)} aria-label="Tutup">
                <X size={16} />
              </button>
            </div>
            <div className="ld-sel-list">
              {options.map((o) => {
                const on = o.value === value;
                return (
                  <button key={o.value || "_all"} type="button" role="option" aria-selected={on} className={`ld-sel-opt ${on ? "on" : ""}`} onClick={() => pick(o.value)}>
                    <i className="ld-sel-dot" style={{ background: o.color || "#98A2B3" }} aria-hidden="true" />
                    <span>{o.label}</span>
                    {on && <Check size={16} className="ld-sel-check" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Spark({ data }) {
  if (!data.length) return null;
  const max = Math.max(1, ...data);
  const w = 96;
  const h = 28;
  const pts = data.map((v, i) => `${(i / Math.max(1, data.length - 1)) * w},${h - (v / max) * (h - 4) - 2}`).join(" ");
  return (
    <svg className="ld-spark" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StatCards({ s, onPick }) {
  const days = (s && s.per_day) || [];
  const week = days.slice(-7).map((d) => d.count);
  const cards = [
    { key: "today", tone: "rose", label: "Chat hari ini", value: String((s && s.today) || 0), note: `${days.slice(-7).reduce((a, d) => a + d.count, 0)} dalam 7 hari`, spark: week },
    { key: "unread", tone: "blue", label: "Belum dibaca", value: String((s && s.unread) || 0), note: "percakapan", pick: "unread" },
    { key: "waiting", tone: "amber", label: "Perlu dibalas", value: String((s && s.waiting_team) || 0), note: "baru, menunggu tim, Menunggu Owner", pick: "waiting" },
    { key: "done", tone: "green", label: "Selesai 7 hari", value: String((s && s.resolved_7d) || 0), note: `${(s && s.active) || 0} masih aktif`, pick: "done" },
    { key: "reply", tone: "ink", label: "Balasan pertama", value: fmtMinutes(s ? s.avg_first_reply_min : null), note: s && s.replied_count ? `rata-rata ${s.replied_count} chat, 30 hari` : "belum ada balasan" },
  ];
  return (
    <div className="ld-stats" data-testid="ld-stats">
      {cards.map((c) => {
        const body = (
          <>
            <span className="ld-sl">{c.label}</span>
            <b className="ld-sv">{c.value}</b>
            <span className="ld-sn">{c.note}</span>
            {c.spark && <Spark data={c.spark} />}
          </>
        );
        return c.pick ? (
          <button type="button" key={c.key} className={`ld-stat t-${c.tone}`} onClick={() => onPick(c.pick)} title="Tampilkan di inbox">
            {body}
          </button>
        ) : (
          <div key={c.key} className={`ld-stat t-${c.tone}`}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

function Donut({ s }) {
  const rows = LD_STATUSES.map((k) => ({ k, n: (s && s.by_status && s.by_status[k]) || 0 }));
  const total = rows.reduce((a, r) => a + r.n, 0);
  const R = 52;
  const C = 2 * Math.PI * R;
  let off = 0;
  const done = ((s && s.by_status && s.by_status.RESOLVED) || 0) + ((s && s.by_status && s.by_status.CLOSED) || 0);
  return (
    <section className="ld-card">
      <h3>Status percakapan</h3>
      <div className="ld-donut">
        <svg viewBox="0 0 140 140" role="img" aria-label={`${total} percakapan menurut status`}>
          <circle cx="70" cy="70" r={R} fill="none" stroke="var(--ld-track)" strokeWidth="16" />
          {total > 0 &&
            rows.filter((r) => r.n).map((r) => {
              const len = (r.n / total) * C;
              const el = <circle key={r.k} cx="70" cy="70" r={R} fill="none" stroke={STATUS_COLOR[r.k]} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />;
              off += len;
              return el;
            })}
          <text x="70" y="66" textAnchor="middle" className="ld-dbig">{total ? `${Math.round((done / total) * 100)}%` : "0"}</text>
          <text x="70" y="86" textAnchor="middle" className="ld-dsm">{total ? "selesai" : "belum ada chat"}</text>
        </svg>
        <ul className="ld-legend">
          {rows.map((r) => (
            <li key={r.k}>
              <i style={{ background: STATUS_COLOR[r.k] }} />
              {STATUS_LABEL[r.k]}
              <b>{r.n}</b>
            </li>
          ))}
        </ul>
      </div>
      <div className="ld-trio">
        <span><b>{(s && s.active) || 0}</b>aktif</span>
        <span><b>{(s && s.waiting_team) || 0}</b>perlu dibalas</span>
        <span><b>{done}</b>selesai</span>
      </div>
    </section>
  );
}

function DailyChart({ s }) {
  const d = (s && s.per_day) || [];
  const max = Math.max(1, ...d.map((x) => x.count));
  const W = 560;
  const H = 180;
  const pad = 24;
  const bw = d.length ? (W - pad * 2) / d.length : 0;
  return (
    <section className="ld-card ld-chartcard">
      <h3>Chat masuk per hari <small>{d.length} hari terakhir</small></h3>
      {!d.some((x) => x.count) ? <p className="ld-hint">Belum ada chat dalam {d.length || 14} hari terakhir.</p> : null}
      <div className="ld-chartwrap">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik chat masuk per hari">
          <defs>
            <linearGradient id="ldbar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#001DF3" />
              <stop offset="1" stopColor="#5B7CFF" />
            </linearGradient>
          </defs>
          <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="var(--ld-line)" />
          {d.map((x, i) => {
            const h = (x.count / max) * (H - pad * 2 - 10);
            return (
              <g key={x.date}>
                <rect x={pad + i * bw + bw * 0.18} y={H - pad - h} width={bw * 0.64} height={Math.max(h, x.count ? 2 : 0)} rx="4" fill="url(#ldbar)">
                  <title>{`${dayLabel(x.date)}: ${x.count} chat`}</title>
                </rect>
                {x.count > 0 && <text x={pad + i * bw + bw / 2} y={H - pad - h - 4} textAnchor="middle" className="ld-bv">{x.count}</text>}
                {(i % 2 === d.length % 2 || i === d.length - 1) && <text x={pad + i * bw + bw / 2} y={H - 6} textAnchor="middle" className="ld-bx">{dayLabel(x.date)}</text>}
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

function Overview({ s, threads, onOpen }) {
  return (
    <div className="ld-over">
      <div className="ld-orow">
        <DailyChart s={s} />
        <Donut s={s} />
      </div>
      <section className="ld-card">
        <h3>Percakapan terbaru</h3>
        {!threads.length ? (
          <p className="ld-hint">Belum ada chat.</p>
        ) : (
          <div className="ld-tablewrap">
            <table className="ld-table">
              <thead>
                <tr><th>Pelanggan</th><th>Pesan terakhir</th><th>Halaman</th><th>Status</th><th>Waktu</th></tr>
              </thead>
              <tbody>
                {threads.slice(0, 8).map((t) => (
                  <tr key={t.id} onClick={() => onOpen(t.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") onOpen(t.id); }}>
                    <td>
                      <span className="ld-av" aria-hidden="true">{t.name.slice(0, 1).toUpperCase()}</span>
                      {t.name}
                      {t.unread_admin > 0 && <span className="ld-badge">{t.unread_admin}</span>}
                    </td>
                    <td className="ld-tprev">{t.last_preview || "(belum ada pesan)"}</td>
                    <td>{t.source_id}</td>
                    <td><span className={`ld-st st-${t.status}`}>{STATUS_LABEL[t.status]}</span></td>
                    <td>{fmtTime(t.last_message_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function LiveDesk({ me }) {
  const isOwner = me.role === "super_admin";
  const isCs = me.role === "cs";
  const [toast, toastNode] = useToast();
  const [tab, setTab] = useState("inbox");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(ACTIVE);
  const [source, setSource] = useState("");
  const [unread, setUnread] = useState(false);
  const [sel, setSel] = useState(null);
  const [stage, setStage] = useState("list"); // navigasi bertahap di HP
  const params = new URLSearchParams({ q, status, source, unread: unread ? "true" : "false" }).toString();
  const list = usePoll(`/livedesk/admin/threads?${params}`, 8000);
  const summary = usePoll("/livedesk/admin/summary", 15000);
  const stats = usePoll("/livedesk/admin/stats", 30000);
  const recent = usePoll("/livedesk/admin/threads?status=", 15000, tab === "overview");

  // Notifikasi chat baru: judul tab, bunyi singkat, notifikasi browser (bila diizinkan).
  const prevUnread = useRef(null);
  const unreadN = (summary.data && summary.data.unread_threads) || 0;
  useEffect(() => {
    document.title = unreadN ? `(${unreadN}) Customer Care · Huniaja` : "Customer Care · Huniaja";
    if (prevUnread.current !== null && unreadN > prevUnread.current) {
      beep();
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          new Notification("Chat baru di Customer Care", { body: `${unreadN} percakapan belum dibaca` }); // eslint-disable-line no-new
        } catch (e) {
          /* abaikan */
        }
      }
      list.reload();
      stats.reload();
    }
    prevUnread.current = unreadN;
  }, [unreadN]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { document.title = "Huniaja"; }, []);

  const refreshAll = () => {
    list.reload();
    summary.reload();
    stats.reload();
  };
  const logout = async () => {
    try {
      await adminApi.post("/admin/logout");
    } catch (e) {
      /* tetap keluar */
    }
    clearToken();
    window.location.href = "/admin/login";
  };
  const threads = (list.data && list.data.threads) || [];
  const open = (id) => {
    setTab("inbox");
    setSel(id);
    setStage("chat");
  };
  const pick = (k) => {
    setTab("inbox");
    setStage("list");
    setQ("");
    if (k === "unread") {
      setUnread(true);
      setStatus("");
    } else {
      setUnread(false);
      setStatus(k === "waiting" ? WAITING : k === "done" ? "RESOLVED" : ACTIVE);
    }
  };
  const escalated = (summary.data && summary.data.escalated_threads) || 0;
  const nav = [
    { key: "overview", label: "Ringkasan", Icon: LayoutDashboard, show: true },
    { key: "inbox", label: "Inbox", Icon: Inbox, show: true },
    { key: "agents", label: "Petugas CS", Icon: Users, show: isOwner },
  ];

  return (
    <div className={`ld-app stage-${stage} tab-${tab}`} data-testid="livedesk-inbox">
      <aside className="ld-side" aria-label="Menu Customer Care">
        <div className="ld-brand">
          <span className="ld-logo" aria-hidden="true"><MessagesSquare size={18} /></span>
          <span><b>Customer Care</b><small>Huniaja Live Desk</small></span>
        </div>
        <nav className="ld-nav">
          {nav.filter((n) => n.show).map((n) => (
            <button key={n.key} type="button" className={tab === n.key ? "on" : ""} onClick={() => setTab(n.key)} aria-current={tab === n.key ? "page" : undefined} data-testid={`ld-tab-${n.key}`}>
              <n.Icon size={18} />
              <span>{n.label}</span>
              {n.key === "inbox" && unreadN > 0 && <em className="ld-navbadge">{unreadN}</em>}
            </button>
          ))}
        </nav>
        <div className="ld-sidefoot">
          {"Notification" in window && Notification.permission === "default" && (
            <button type="button" onClick={() => Notification.requestPermission()}>
              <Bell size={16} />
              <span>Aktifkan notifikasi</span>
            </button>
          )}
          {!isCs && (
            <a href="/admin/dashboard">
              <ArrowLeft size={16} />
              <span>Kembali ke dashboard</span>
            </a>
          )}
          <button type="button" onClick={logout}>
            <LogOut size={16} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>
      <main className="ld-main">
        <header className="ld-top">
          <div>
            <h1>{tab === "overview" ? "Ringkasan" : tab === "agents" ? "Petugas CS" : "Inbox"}</h1>
            <span className="ld-sub">Huniaja Customer Care{escalated > 0 ? ` · ${escalated} Menunggu Owner` : ""}</span>
          </div>
          <span className="ld-me">
            <span className="ld-av" aria-hidden="true">{(me.name || me.email || "?").slice(0, 1).toUpperCase()}</span>
            {me.name || me.email}
            <small className="ld-role">{isOwner ? "Owner" : isCs ? "Petugas CS" : "Admin"}</small>
          </span>
        </header>
        {tab === "agents" && isOwner ? (
          <Agents toast={toast} />
        ) : (
          <>
            <StatCards s={stats.data} onPick={pick} />
            {tab === "overview" ? (
              <Overview s={stats.data} threads={(recent.data && recent.data.threads) || []} onOpen={open} />
            ) : (
              <div className={`ld-grid stage-${stage}`}>
                <aside className="ld-col ld-list" aria-label="Daftar chat">
                  <div className="ld-filters">
                    <input type="search" placeholder={list.data && list.data.can_see_phone ? "Cari nama, HP, atau isi pesan" : "Cari nama atau isi pesan"} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari" data-testid="ld-search" />
                    <div className="ld-frow">
                      <LdSelect
                        value={status}
                        onChange={setStatus}
                        label="Filter status"
                        testid="ld-filter-status"
                        options={[
                          { value: ACTIVE, label: "Semua yang aktif", color: "#001DF3" },
                          { value: WAITING, label: "Perlu dibalas tim", color: "#F59E0B" },
                          { value: "", label: "Semua status", color: "#98A2B3" },
                          ...STATUS_OPTS,
                        ]}
                      />
                      <LdSelect
                        value={source}
                        onChange={setSource}
                        label="Filter halaman"
                        testid="ld-filter-source"
                        options={[{ value: "", label: "Semua halaman", color: "#001DF3" }, ...((list.data && list.data.sources) || []).map((s) => ({ value: s, label: s, color: "#5B7CFF" }))]}
                      />
                    </div>
                    <label className="ld-check">
                      <input type="checkbox" checked={unread} onChange={(e) => setUnread(e.target.checked)} /> Belum dibaca saja
                    </label>
                  </div>
                  <ul className="ld-items">
                    {list.loading && !list.data && <li className="ld-empty">Memuat...</li>}
                    {list.error && <li className="ld-empty">{errMsg(list.error, "Gagal memuat daftar chat")}</li>}
                    {list.data && !threads.length && (
                      <li className="ld-empty">
                        <MessagesSquare size={28} />
                        <br />
                        Belum ada chat di filter ini.
                      </li>
                    )}
                    {threads.map((t) => (
                      <li key={t.id}>
                        <button type="button" className={`ld-item ${sel === t.id ? "on" : ""} ${t.unread_admin > 0 ? "unread" : ""}`} style={{ "--ld-sc": STATUS_COLOR[t.status] }} onClick={() => open(t.id)} data-testid={`ld-thread-${t.id}`}>
                          <span className="ld-av" aria-hidden="true">{t.name.slice(0, 1).toUpperCase()}</span>
                          <span className="ld-ibody">
                            <span className="ld-irow"><b>{t.name}</b><time>{fmtTime(t.last_message_at)}</time></span>
                            <span className="ld-irow">
                              <span className="ld-prev">{t.last_sender && t.last_sender !== "customer" ? "Tim: " : ""}{t.last_preview || "(belum ada pesan)"}</span>
                              {t.unread_admin > 0 && <span className="ld-badge">{t.unread_admin}</span>}
                            </span>
                            <span className="ld-irow">
                              <span className={`ld-st st-${t.status}`}>{STATUS_LABEL[t.status]}</span>
                              <span className="ld-src">{t.product || t.source_id}</span>
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </aside>
                {sel ? (
                  <Conversation key={sel} id={sel} me={me} toast={toast} onChanged={refreshAll} onBack={() => setStage("list")} onInfo={() => setStage("info")} onInfoBack={() => setStage("chat")} />
                ) : (
                  <section className="ld-col ld-chat ld-blank">
                    <MessagesSquare size={36} />
                    <p>Pilih percakapan di sebelah kiri.</p>
                  </section>
                )}
              </div>
            )}
          </>
        )}
      </main>
      {toastNode}
    </div>
  );
}

export function Conversation({ id, me, toast, onChanged, onBack, onInfo, onInfoBack, initial = null }) {
  const isOwner = me.role === "super_admin";
  const detail = usePoll(initial ? "" : `/livedesk/admin/threads/${id}`, 5000);
  const data = initial || detail.data;
  const [text, setText] = useState("");
  const [internal, setInternal] = useState(false);
  const [cid, setCid] = useState(newCid);
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  const msgs = (data && data.messages) || [];
  const t = data && data.thread;
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [msgs.length, id]);

  const refresh = () => {
    detail.reload();
    onChanged();
  };
  const submit = async (e) => {
    e.preventDefault();
    const v = text.trim();
    if (!v || sending) return;
    setSending(true);
    try {
      await adminApi.post(`/livedesk/admin/threads/${id}/messages`, { text: v, client_msg_id: cid, internal });
      setText("");
      setCid(newCid());
      refresh();
    } catch (err) {
      toast(errMsg(err, "Pesan gagal terkirim. Coba kirim lagi."), "err");
    } finally {
      setSending(false);
    }
  };
  const setStatus = async (s) => {
    try {
      await adminApi.post(`/livedesk/admin/threads/${id}/status`, { status: s });
      if (s === "ESCALATED") toast("Chat dipindah ke Menunggu Owner");
      refresh();
    } catch (err) {
      toast(errMsg(err, "Gagal mengubah status"), "err");
    }
  };
  const assign = async () => {
    try {
      await adminApi.post(`/livedesk/admin/threads/${id}/assign`);
      toast("Percakapan Anda ambil alih");
      refresh();
    } catch (err) {
      toast(errMsg(err, "Gagal mengambil alih"), "err");
    }
  };
  const copyPhone = useMemo(
    () => () => {
      if (t && !t.phone_masked && navigator.clipboard) navigator.clipboard.writeText(t.phone).then(() => toast("Nomor disalin"), () => undefined);
    },
    [t, toast]
  );

  if (!t) return <section className="ld-col ld-chat ld-blank"><p>{detail.error ? errMsg(detail.error, "Gagal memuat percakapan") : "Memuat..."}</p></section>;
  const done = t.status === "RESOLVED" || t.status === "CLOSED";
  const locked = t.status === "ESCALATED" && !isOwner; // Menunggu Owner: hanya owner yang bisa mengubah
  return (
    <>
      <section className="ld-col ld-chat" aria-label={`Percakapan dengan ${t.name}`} data-testid="ld-conversation">
        <div className="ld-chead">
          <button type="button" className="ld-back" onClick={onBack} aria-label="Kembali ke daftar">←</button>
          <div className="ld-ctitle"><b>{t.name}</b><span className={`ld-st st-${t.status}`}>{STATUS_LABEL[t.status]}</span></div>
          <button type="button" className="ld-infobtn" onClick={onInfo}>Info</button>
          <LdSelect value={t.status} onChange={setStatus} label="Ubah status" testid="ld-status-select" options={STATUS_OPTS} compact disabled={locked} />
          <button type="button" className="ld-btn ghost" onClick={assign} data-testid="ld-assign">Ambil alih</button>
          {t.status !== "ESCALATED" && !done && (
            <button type="button" className="ld-btn warn" onClick={() => setStatus("ESCALATED")} data-testid="ld-escalate">Menunggu Owner</button>
          )}
          {done ? (
            <button type="button" className="ld-btn ghost" onClick={() => setStatus("OPEN")}>Buka kembali</button>
          ) : (
            <button type="button" className="ld-btn" onClick={() => setStatus("RESOLVED")} disabled={locked} data-testid="ld-resolve">Tandai selesai</button>
          )}
        </div>
        {locked && <p className="ld-lock">Chat ini Menunggu Owner. Anda tetap bisa membalas, tetapi hanya owner yang bisa mengubah statusnya.</p>}
        <div className="ld-msgs" ref={listRef} data-testid="ld-messages">
          {msgs.map((m) =>
            m.kind === "system" ? (
              <p key={m.id} className="ld-sys">{m.text.replace(/\b(NEW|OPEN|WAITING_CUSTOMER|WAITING_TEAM|ESCALATED|RESOLVED|CLOSED)\b/g, (k) => STATUS_LABEL[k])} · {fmtTime(m.created_at)}</p>
            ) : (
              <div key={m.id} className={`ld-m ${m.sender === "customer" ? "in" : "out"} ${m.kind === "note" ? "note" : ""}`} data-testid={`ld-msg-${m.kind}`}>
                <span className="ld-mby">{m.kind === "note" ? "Catatan internal · " : ""}{senderLabel(m)} · {fmtTime(m.created_at)}</span>
                {m.text}
              </div>
            )
          )}
        </div>
        <form className={`ld-compose ${internal ? "note" : ""}`} onSubmit={submit}>
          <p className="ld-rules">
            Pelanggan melihat pengirim <b>Huniaja Customer Care</b>. Pembayaran, dugaan penipuan, atau sengketa: pindahkan ke <b>Menunggu Owner</b>. Pertanyaan komisi atau layanan keuangan: sebutkan bahwa layanan itu <b>butuh izin/mitra berizin</b>.
          </p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={internal ? "Catatan internal (tidak terlihat pelanggan)" : "Tulis balasan untuk pelanggan"}
            rows={3}
            maxLength={2000}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit(e); }}
            aria-label="Tulis balasan"
            data-testid="ld-reply-input"
          />
          <div className="ld-crow">
            <label className="ld-check"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Catatan internal</label>
            <span className="ld-hint">Ctrl+Enter untuk kirim</span>
            <button type="submit" className="ld-btn" disabled={!text.trim() || sending} data-testid="ld-send">{sending ? "Mengirim..." : internal ? "Simpan catatan" : "Kirim"}</button>
          </div>
        </form>
      </section>
      <aside className="ld-col ld-info" aria-label="Info pelanggan" data-testid="ld-info">
        <div className="ld-chead"><button type="button" className="ld-back" onClick={onInfoBack} aria-label="Kembali ke percakapan">←</button><b>Info pelanggan</b></div>
        <dl>
          <dt>Nama</dt><dd>{t.name}</dd>
          <dt>Nomor HP (WhatsApp)</dt>
          <dd>
            {t.phone} {!t.phone_masked && <button type="button" className="ld-link" onClick={copyPhone}>Salin</button>}
            <br /><span className="ld-unv">Belum Diverifikasi</span>
            {t.phone_masked && <><br /><small>Nomor disamarkan untuk peran Anda.</small></>}
          </dd>
          <dt>Email</dt><dd>{t.email || "-"}</dd>
          <dt>Perusahaan / developer</dt><dd>{t.institution || "-"}</dd>
          <dt>Topik</dt><dd>{t.product || "-"}</dd>
          <dt>Halaman</dt><dd>{t.source_id}{t.page ? <><br /><small>{t.page}</small></> : null}</dd>
          <dt>Akun Huniaja</dt><dd>{t.user_id ? "Pengguna terdaftar (sedang login)" : "Pengunjung"}</dd>
          <dt>Ditangani</dt><dd>{(t.assigned_to && t.assigned_to.name) || "Belum ada"}</dd>
          <dt>Persetujuan privasi</dt><dd>{t.consent && t.consent.accepted ? `Disetujui ${new Date(t.consent.at).toLocaleString("id-ID")}` : "-"}</dd>
          <dt>Mulai chat</dt><dd>{new Date(t.created_at).toLocaleString("id-ID")}</dd>
        </dl>
      </aside>
    </>
  );
}

export function Agents({ toast, initial = null }) {
  const agents = usePoll(initial ? "" : "/livedesk/admin/agents", 60000);
  const list = initial || agents.data || [];
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminApi.post("/livedesk/admin/agents", { name: name.trim(), email: email.trim(), password });
      setName("");
      setEmail("");
      setPassword("");
      toast("Akun petugas CS dibuat");
      agents.reload();
    } catch (err) {
      toast(errMsg(err, "Gagal membuat akun petugas"), "err");
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (a, field) => {
    try {
      if (field === "active") await adminApi.post(`/livedesk/admin/agents/${encodeURIComponent(a.id)}/active`, { active: !a.active });
      else await adminApi.post(`/livedesk/admin/agents/${encodeURIComponent(a.id)}/phone`, { can_see_phone: !a.can_see_phone });
      agents.reload();
    } catch (err) {
      toast(errMsg(err, "Gagal mengubah petugas"), "err");
    }
  };
  return (
    <div className="ld-agents" data-testid="ld-agents">
      <section>
        <h2>Tambah petugas CS</h2>
        <p className="ld-hint">
          Akun petugas hanya bisa membuka Customer Care. Tidak bisa melihat keuangan, transaksi, data pengguna lain, atau pengaturan. Masuk lewat halaman login admin dengan email dan kata sandi ini, lalu kode 6 digit yang dikirim ke email petugas. Ketik kata sandinya sendiri dan simpan di tempat aman.
        </p>
        <form onSubmit={create}>
          <label>Nama petugas<input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} placeholder="Contoh: Huniaja CS" /></label>
          <label>Email petugas<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" /></label>
          <label>Kata sandi (minimal 10 karakter)<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" minLength={10} /></label>
          <button type="submit" className="ld-btn" disabled={busy}>{busy ? "Membuat..." : "Buat akun petugas"}</button>
        </form>
      </section>
      <section>
        <h2>Petugas</h2>
        {!initial && agents.loading && !agents.data ? (
          <p>Memuat...</p>
        ) : !list.length ? (
          <p className="ld-hint">Belum ada petugas CS.</p>
        ) : (
          <ul className="ld-alist">
            {list.map((a) => (
              <li key={a.id}>
                <b>{a.name}</b>
                <span>{a.email}</span>
                <span className={a.active ? "ok" : "off"}>{a.active ? "Aktif" : "Nonaktif"}</span>
                <label className="ld-check"><input type="checkbox" checked={a.can_see_phone} onChange={() => toggle(a, "phone")} /> Boleh lihat nomor HP utuh</label>
                <button type="button" className="ld-btn ghost" onClick={() => toggle(a, "active")}>{a.active ? "Nonaktifkan" : "Aktifkan"}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
