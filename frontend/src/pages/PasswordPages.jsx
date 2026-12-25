import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, Mail, Lock, Eye, EyeOff, MailCheck, ShieldCheck } from "lucide-react";
import { LOGO_BLUE } from "../mock";

/* Lupa password (/lupa-password), atur ulang password (/reset-password?token=...), dan
   verifikasi email (/verifikasi-email?token=...). API: forgot/reset dari paket keamanan1 (produksi), verify dari authsec:
   - POST /api/auth/password/forgot {email}: selalu 200 dengan pesan yang sama; pesan ditampilkan apa adanya.
   - POST /api/auth/password/reset {token, password}: 200 lalu ke halaman masuk; 400 {detail}.
   - POST /api/auth/email/verify {token}: 200 {email}; 400 {detail} bila tautan kedaluwarsa/terpakai.
   Token dihapus dari alamat begitu halaman dibuka, supaya tidak ikut ke riwayat, analytics, atau referrer. */

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const inputCls =
  "w-full h-12 pl-11 pr-11 rounded-full bg-white border border-slate-200 focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15 outline-none text-sm text-slate-900 placeholder:text-slate-400 transition";

const detailOf = (err, fallback) => {
  const r = err && err.response;
  if (!r) return "Tidak dapat terhubung. Periksa koneksi Anda lalu coba lagi.";
  if (r.status === 429) return (r.data && typeof r.data.detail === "string" && r.data.detail) || "Terlalu banyak percobaan. Coba lagi nanti.";
  const d = r.data && r.data.detail;
  return typeof d === "string" && d ? d : fallback;
};

function Shell({ children }) {
  return (
    <div className="min-h-screen relative flex flex-col overflow-hidden hj-dots">
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between px-4 md:px-6 py-5">
        <Link to="/" className="flex items-center gap-2">
          <img src={LOGO_BLUE} alt="Huniaja" className="h-8 md:h-9" />
        </Link>
        <Link to="/login" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-[#001DF3] font-semibold transition">
          <ArrowLeft className="w-4 h-4" /> Kembali ke Masuk
        </Link>
      </header>
      <main className="relative z-10 flex-1 flex items-start md:items-center justify-center">
        <div className="w-full mx-auto px-4 md:px-6 py-6 md:py-12 flex justify-center">
          <div className="w-full max-w-md bg-white rounded-[32px] shadow-[0_30px_60px_-30px_rgba(16,24,40,0.45)] border border-slate-100 p-6 sm:p-8 md:p-10">{children}</div>
        </div>
      </main>
    </div>
  );
}

const primaryBtn = "w-full h-12 rounded-full bg-[#001DF3] hover:bg-[#0017C4] text-white font-bold text-sm shadow-sm disabled:opacity-60 transition";

export function LupaPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");

  useEffect(() => {
    document.title = "Lupa password | Huniaja";
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const v = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setError("Masukkan alamat email yang valid.");
    setBusy(true);
    setError("");
    try {
      const { data } = await axios.post(`${API}/auth/password/forgot`, { email: v });
      setSent((data && data.message) || "Jika email terdaftar, tautan untuk mengatur ulang password sudah kami kirim.");
    } catch (err) {
      setError(detailOf(err, "Permintaan gagal. Coba lagi."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      {sent ? (
        <div className="text-center" data-testid="forgot-sent">
          <span className="mx-auto w-14 h-14 rounded-2xl bg-[#00B512]/10 text-[#00B512] flex items-center justify-center">
            <MailCheck className="w-7 h-7" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">Periksa email Anda</h1>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">{sent}</p>
          <p className="mt-3 text-[13px] text-slate-500 leading-relaxed">Tautan berlaku 30 menit dan hanya bisa dipakai sekali. Tidak ada email? Periksa folder spam, atau coba lagi beberapa menit kemudian.</p>
          <Link to="/login" className={`${primaryBtn} mt-6 inline-flex items-center justify-center`}>Kembali ke Masuk</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3" noValidate>
          <h1 className="text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">Lupa password?</h1>
          <p className="text-sm text-slate-500 pb-2 leading-relaxed">Masukkan email akun Huniaja Anda. Kami kirim tautan untuk membuat password baru.</p>
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} data-testid="forgot-email" />
          </div>
          {error && <p className="text-[13px] text-red-600 font-semibold text-center" role="alert">{error}</p>}
          <button type="submit" disabled={busy} className={primaryBtn} data-testid="forgot-submit">
            {busy ? "Mengirim..." : "Kirim tautan"}
          </button>
          <p className="text-[12px] text-slate-500 text-center leading-relaxed pt-2">
            Kalau Anda mendaftar dengan Google, masuk lewat tombol <b className="text-slate-700">Masuk dengan Google</b> di halaman Masuk.
          </p>
        </form>
      )}
    </Shell>
  );
}

// Verifikasi email: dikirim sekali saja walau komponen dirender dua kali (StrictMode).
let verifyToken = "";
let verifyCall = null;

export function VerifikasiEmailPage() {
  const [token] = useState(() => {
    const t = new URLSearchParams(window.location.search).get("token");
    if (t) {
      verifyToken = t;
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    return t || verifyToken;
  });
  const [state, setState] = useState(token ? { status: "busy" } : { status: "missing" });

  useEffect(() => {
    document.title = "Verifikasi email | Huniaja";
    if (!token) return undefined;
    let live = true;
    if (!verifyCall) verifyCall = axios.post(`${API}/auth/email/verify`, { token }, { withCredentials: true });
    verifyCall
      .then(({ data }) => live && setState({ status: "done", email: (data && data.email) || "" }))
      .catch((err) => live && setState({ status: "error", error: detailOf(err, "Tautan tidak berlaku. Minta tautan baru dari Profil.") }));
    return () => {
      live = false;
    };
  }, [token]);

  if (state.status === "busy") {
    return (
      <Shell>
        <div className="text-center py-6" role="status" data-testid="verify-busy">
          <span className="mx-auto w-14 h-14 rounded-2xl bg-[#001DF3]/10 text-[#001DF3] flex items-center justify-center">
            <MailCheck className="w-7 h-7" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">Memverifikasi email...</h1>
        </div>
      </Shell>
    );
  }
  if (state.status === "done") {
    return (
      <Shell>
        <div className="text-center" data-testid="verify-done">
          <span className="mx-auto w-14 h-14 rounded-2xl bg-[#00B512]/10 text-[#00B512] flex items-center justify-center">
            <ShieldCheck className="w-7 h-7" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">Email terverifikasi</h1>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            {state.email ? <><span className="font-semibold text-[#101828] break-words">{state.email}</span> sudah terverifikasi.</> : "Email Anda sudah terverifikasi."} Sekarang Anda bisa membooking unit dari akun ini.
          </p>
          <Link to="/akun" className={`${primaryBtn} mt-6 inline-flex items-center justify-center`}>Buka Profil</Link>
        </div>
      </Shell>
    );
  }
  return (
    <Shell>
      <div data-testid="verify-error">
        <h1 className="text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">{state.status === "missing" ? "Tautan tidak lengkap" : "Tautan tidak berlaku"}</h1>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed" role={state.status === "error" ? "alert" : undefined}>
          {state.status === "missing" ? "Buka tautan dari email kami secara utuh." : state.error}
        </p>
        <p className="mt-2 text-[13px] text-slate-500 leading-relaxed">Tautan berlaku 24 jam dan hanya bisa dipakai sekali. Minta tautan baru lewat Profil, tombol Kirim link verifikasi.</p>
        <Link to="/akun" className={`${primaryBtn} mt-6 inline-flex items-center justify-center`}>Buka Profil</Link>
      </div>
    </Shell>
  );
}

let resetToken = "";

export function ResetPasswordPage() {
  const navigate = useNavigate();
  // Baca token sekali, lalu hapus dari alamat.
  // Dibaca saat render pertama (sebelum Pixel/Google Ads sempat mengirim alamat halaman).
  const [token] = useState(() => {
    const t = new URLSearchParams(window.location.search).get("token");
    if (t) {
      resetToken = t; // disimpan di modul agar render ganda (StrictMode) tetap mendapat token
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    return t || resetToken;
  });
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    document.title = "Atur ulang password | Huniaja";
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 8) return setError("Password minimal 8 karakter.");
    if (pw !== pw2) return setError("Kedua password belum sama.");
    setBusy(true);
    setError("");
    try {
      const { data } = await axios.post(`${API}/auth/password/reset`, { token, password: pw });
      setDone((data && data.message) || "Password berhasil diganti. Silakan masuk dengan password baru.");
    } catch (err) {
      setError(detailOf(err, "Tautan tidak berlaku. Minta tautan baru."));
    } finally {
      setBusy(false);
    }
  };

  if (!token && !done) {
    return (
      <Shell>
        <h1 className="text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">Tautan tidak lengkap</h1>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">Buka tautan dari email kami secara utuh, atau minta tautan baru.</p>
        <Link to="/lupa-password" className={`${primaryBtn} mt-6 inline-flex items-center justify-center`}>Minta tautan baru</Link>
      </Shell>
    );
  }

  return (
    <Shell>
      {done ? (
        <div className="text-center" data-testid="reset-done">
          <span className="mx-auto w-14 h-14 rounded-2xl bg-[#00B512]/10 text-[#00B512] flex items-center justify-center">
            <ShieldCheck className="w-7 h-7" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">Password diganti</h1>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">{done}</p>
          <p className="mt-2 text-[13px] text-slate-500">Demi keamanan, Anda sudah dikeluarkan dari semua perangkat.</p>
          <button type="button" onClick={() => navigate("/login", { replace: true })} className={`${primaryBtn} mt-6`}>Masuk sekarang</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3" noValidate>
          <h1 className="text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">Buat password baru</h1>
          <p className="text-sm text-slate-500 pb-2">Minimal 8 karakter. Gunakan password yang belum pernah Anda pakai di sini.</p>
          {[
            [pw, setPw, "Password baru", "reset-password"],
            [pw2, setPw2, "Ulangi password baru", "reset-password2"],
          ].map(([v, setV, ph, tid]) => (
            <div className="relative" key={tid}>
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type={show ? "text" : "password"} autoComplete="new-password" placeholder={ph} value={v} onChange={(e) => setV(e.target.value)} className={inputCls} data-testid={tid} />
              {tid === "reset-password" && (
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Sembunyikan password" : "Tampilkan password"} className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 flex items-center justify-center">
                  {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              )}
            </div>
          ))}
          {error && (
            <p className="text-[13px] text-red-600 font-semibold text-center" role="alert">
              {error}{" "}
              <Link to="/lupa-password" className="underline">Minta tautan baru</Link>
            </p>
          )}
          <button type="submit" disabled={busy} className={primaryBtn} data-testid="reset-submit">
            {busy ? "Menyimpan..." : "Simpan password baru"}
          </button>
        </form>
      )}
    </Shell>
  );
}
