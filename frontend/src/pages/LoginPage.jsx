import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, Mail, Lock, Eye, EyeOff, User, Phone, Building2, Home, BadgeCheck } from "lucide-react";
import { LOGO_BLUE } from "../mock";
import { useAuth } from "../context/AuthContext";
import GoogleSignIn, { googleLogin, googleErrorText } from "../components/GoogleSignIn";
import { safeNext } from "../lib/loginPrompt";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const ROLES = [
  { value: "buyer", label: "Pembeli", desc: "Cari, booking, dan pantau proses rumah", Icon: Home },
  { value: "agent", label: "Mitra", desc: "Bagikan listing dan dapatkan komisi referral", Icon: BadgeCheck },
  { value: "developer", label: "Developer", desc: "Kelola proyek, unit, dan transaksi", Icon: Building2 },
];

const inputCls =
  "w-full h-12 pl-11 pr-4 rounded-full bg-white border border-slate-200 focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15 outline-none text-sm text-slate-900 placeholder:text-slate-400 transition";

function IconInput({ Icon, ...rest }) {
  return (
    <div className="relative">
      <Icon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
      <input {...rest} className={inputCls} />
    </div>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, loading, refresh } = useAuth();
  const [mode, setMode] = useState(params.get("daftar") !== null ? "register" : "login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [login, setLogin] = useState({ email: "", password: "" });
  const [reg, setReg] = useState({
    role: ["buyer", "agent", "developer"].includes(params.get("daftar")) ? params.get("daftar") : "buyer",
    name: "", email: "", phone: "", password: "", company_name: "", agency: "", consent: false,
  });
  // Hanya alamat di situs ini: "//situs-lain.com" tidak diterima (mencegah pengalihan ke situs luar).
  const next = safeNext(params.get("next"));

  useEffect(() => {
    if (!loading && user) navigate(next, { replace: true });
  }, [loading, user, navigate, next]);

  const submitLogin = async (e) => {
    e.preventDefault();
    if (!login.email.trim() || !login.password) return setError("Email dan password wajib diisi.");
    setBusy(true);
    setError("");
    const email = login.email.trim().toLowerCase();
    try {
      await axios.post(`${API}/auth/login`, { email, password: login.password }, { withCredentials: true });
      await refresh();
      navigate(next, { replace: true });
    } catch (err) {
      if (err.response && err.response.status === 429) {
        setError(err.response.data.detail);
      } else {
        // Same form also signs admins in and sends them to their dashboard.
        try {
          const { data } = await axios.post(`${API}/admin/login`, { email, password: login.password, device_token: localStorage.getItem("huniaja_admin_device") || "" });
          // Perangkat baru: kode 6 digit dikirim ke email admin; langkah itu ada di /admin/login.
          if (data && data.code_required) {
            sessionStorage.setItem("huniaja_admin_challenge", JSON.stringify({ challenge_id: data.challenge_id, email_hint: data.email_hint }));
            navigate("/admin/login", { replace: true });
            return;
          }
          if (data && data.token) {
            localStorage.setItem("huniaja_admin_token", data.token);
            navigate("/admin/dashboard", { replace: true });
            return;
          }
        } catch (_) {
          /* fall through */
        }
        const d = err.response && err.response.data && err.response.data.detail;
        setError(typeof d === "string" ? d : "Email atau password salah.");
      }
    } finally {
      setBusy(false);
    }
  };

  const submitRegister = async (e) => {
    e.preventDefault();
    if (reg.password.length < 8) return setError("Password minimal 8 karakter.");
    if (!reg.consent) return setError("Centang persetujuan Kebijakan Privasi dan Syarat & Ketentuan.");
    setBusy(true);
    setError("");
    try {
      await axios.post(`${API}/auth/register`, { ...reg, email: reg.email.trim().toLowerCase() }, { withCredentials: true });
      await refresh();
      navigate(next, { replace: true });
    } catch (err) {
      const d = err.response && err.response.data && err.response.data.detail;
      setError(typeof d === "string" ? d : "Pendaftaran gagal. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setReg({ ...reg, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  // Masuk/daftar dengan Google. Email baru perlu persetujuan + peran dulu (API membalas consent_required),
  // lalu credential yang sama dikirim ulang (berlaku 1 jam).
  const [google, setGoogle] = useState(null); // { credential, role, phone, company_name, consent }
  const finishGoogle = async (credential, extra) => {
    setBusy(true);
    setError("");
    try {
      await googleLogin(credential, extra);
      setGoogle(null);
      await refresh();
      navigate(next, { replace: true });
    } catch (err) {
      const data = (err.response && err.response.data) || {};
      const code = data.code || (data.detail && data.detail.code);
      if (err.response && err.response.status === 400 && code === "consent_required") {
        setGoogle({ credential, role: reg.role, phone: reg.phone, company_name: reg.company_name, consent: false });
      } else {
        setError(googleErrorText(err));
      }
    } finally {
      setBusy(false);
    }
  };
  const submitGoogleConsent = (e) => {
    e.preventDefault();
    const g = google;
    if (g.role !== "buyer" && g.phone.replace(/\D/g, "").length < 9) return setError("Isi nomor HP / WhatsApp yang aktif.");
    if (g.role === "developer" && !g.company_name.trim()) return setError("Isi nama perusahaan.");
    if (!g.consent) return setError("Centang persetujuan Kebijakan Privasi dan Syarat & Ketentuan.");
    const extra = { consent: true, role: g.role };
    if (g.role !== "buyer") extra.phone = g.phone.trim();
    if (g.role === "developer") extra.company_name = g.company_name.trim();
    finishGoogle(g.credential, extra);
  };
  const setG = (k) => (e) => setGoogle({ ...google, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  return (
    <div className="min-h-screen relative flex flex-col overflow-hidden hj-dots">
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between px-4 md:px-6 py-5">
        <Link to="/" className="flex items-center gap-2">
          <img src={LOGO_BLUE} alt="Huniaja" className="h-8 md:h-9" />
        </Link>
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-[#001DF3] font-semibold transition">
          <ArrowLeft className="w-4 h-4" /> Kembali ke Beranda
        </Link>
      </header>

      <main className="relative z-10 flex-1 flex items-start md:items-center justify-center">
        <div className="w-full mx-auto px-4 md:px-6 py-6 md:py-12 flex justify-center">
          <div className="w-full max-w-md">
            <div className="bg-white rounded-[32px] shadow-[0_30px_60px_-30px_rgba(16,24,40,0.45)] border border-slate-100 p-6 sm:p-8 md:p-10">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-slate-100" role="tablist">
                {[
                  ["login", "Masuk"],
                  ["register", "Daftar"],
                ].map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={mode === k}
                    onClick={() => {
                      setMode(k);
                      setError("");
                    }}
                    className={`h-10 rounded-full text-sm font-bold transition ${mode === k ? "bg-white text-[#101828] shadow" : "text-slate-500 hover:text-slate-800"}`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              {google ? (
                <form onSubmit={submitGoogleConsent} className="mt-7 space-y-3" data-testid="google-consent">
                  <h1 className="text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">Satu langkah lagi</h1>
                  <p className="text-sm text-slate-500">Akun Google Anda belum terdaftar di Huniaja. Pilih peran Anda:</p>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup">
                    {ROLES.map(({ value, label, Icon }) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={google.role === value}
                        onClick={() => setGoogle({ ...google, role: value })}
                        className={`rounded-2xl border p-3 text-center transition ${google.role === value ? "border-[#001DF3] bg-[#001DF3]/[0.06] text-[#101828]" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}
                      >
                        <Icon className={`w-5 h-5 mx-auto ${google.role === value ? "text-[#001DF3]" : "text-slate-400"}`} />
                        <span className="block mt-1 text-[13px] font-bold">{label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="text-[12px] text-slate-500 pb-1">{ROLES.find((r) => r.value === google.role).desc}.{google.role !== "buyer" && " Akun diverifikasi tim Huniaja sebelum bisa bertransaksi."}</p>
                  {google.role === "developer" && <IconInput Icon={Building2} placeholder="Nama perusahaan (PT/CV)" value={google.company_name} onChange={setG("company_name")} autoComplete="organization" />}
                  {google.role !== "buyer" && <IconInput Icon={Phone} type="tel" inputMode="tel" placeholder="Nomor HP / WhatsApp" value={google.phone} onChange={setG("phone")} autoComplete="tel" />}
                  <label className="flex items-start gap-2.5 pt-1 text-[12px] text-slate-600 leading-relaxed cursor-pointer">
                    <input type="checkbox" checked={google.consent} onChange={setG("consent")} className="mt-0.5 w-4 h-4 accent-[#001DF3]" />
                    <span>
                      Saya menyetujui <Link to="/syarat-ketentuan" target="_blank" className="text-[#001DF3] font-semibold hover:underline">Syarat &amp; Ketentuan</Link> dan{" "}
                      <Link to="/kebijakan-privasi" target="_blank" className="text-[#001DF3] font-semibold hover:underline">Kebijakan Privasi</Link>, termasuk penggunaan data saya untuk proses transaksi properti.
                    </span>
                  </label>
                  {error && <p className="text-[13px] text-red-600 font-semibold text-center" role="alert">{error}</p>}
                  <button type="submit" disabled={busy} className="w-full h-12 rounded-full bg-[#001DF3] hover:bg-[#0017C4] text-white font-bold text-sm shadow-sm disabled:opacity-60 transition">
                    {busy ? "Memproses..." : "Buat akun dan masuk"}
                  </button>
                  <button type="button" onClick={() => { setGoogle(null); setError(""); }} className="w-full text-[13px] font-semibold text-slate-500 hover:text-slate-800">
                    Batal
                  </button>
                </form>
              ) : mode === "login" ? (
                <form onSubmit={submitLogin} className="mt-7 space-y-3">
                  <h1 className="text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">Masuk ke Huniaja</h1>
                  <p className="text-sm text-slate-500 pb-2">Untuk pembeli, mitra, developer, dan admin.</p>
                  <IconInput Icon={Mail} type="email" autoComplete="email" placeholder="Email" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} data-testid="pw-login-email" />
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type={showPw ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Password"
                      value={login.password}
                      onChange={(e) => setLogin({ ...login, password: e.target.value })}
                      data-testid="pw-login-password"
                      className={`${inputCls} pr-11`}
                    />
                    <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Sembunyikan password" : "Tampilkan password"} className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 flex items-center justify-center">
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="flex justify-end -mt-1">
                    <Link to="/lupa-password" data-testid="login-forgot-password-link" className="text-[13px] font-semibold text-[#001DF3] hover:underline">
                      Lupa password?
                    </Link>
                  </div>
                  {error && <p className="text-[13px] text-red-600 font-semibold text-center" role="alert">{error}</p>}
                  <button type="submit" disabled={busy} data-testid="pw-login-submit" className="w-full h-12 rounded-full bg-[#001DF3] hover:bg-[#0017C4] text-white font-bold text-sm shadow-sm disabled:opacity-60 transition">
                    {busy ? "Masuk..." : "Masuk"}
                  </button>
                  <GoogleSignIn text="signin_with" onCredential={(c) => finishGoogle(c)} />
                  <p className="text-[13px] text-slate-500 text-center pt-2">
                    Belum punya akun?{" "}
                    <button type="button" onClick={() => setMode("register")} className="font-bold text-[#001DF3] hover:underline">
                      Daftar gratis
                    </button>
                  </p>
                </form>
              ) : (
                <form onSubmit={submitRegister} className="mt-7 space-y-3">
                  <h1 className="text-2xl font-extrabold text-[#101828] tracking-[-0.02em]">Buat akun</h1>
                  <p className="text-sm text-slate-500">Saya mendaftar sebagai:</p>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup">
                    {ROLES.map(({ value, label, Icon }) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={reg.role === value}
                        onClick={() => setReg({ ...reg, role: value })}
                        className={`rounded-2xl border p-3 text-center transition ${reg.role === value ? "border-[#001DF3] bg-[#001DF3]/[0.06] text-[#101828]" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}
                      >
                        <Icon className={`w-5 h-5 mx-auto ${reg.role === value ? "text-[#001DF3]" : "text-slate-400"}`} />
                        <span className="block mt-1 text-[13px] font-bold">{label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="text-[12px] text-slate-500 pb-1">{ROLES.find((r) => r.value === reg.role).desc}.{reg.role !== "buyer" && " Akun diverifikasi tim Huniaja sebelum bisa bertransaksi."}</p>
                  {reg.role === "developer" && <IconInput Icon={Building2} placeholder="Nama perusahaan (PT/CV)" value={reg.company_name} onChange={set("company_name")} autoComplete="organization" />}
                  <IconInput Icon={User} placeholder={reg.role === "developer" ? "Nama penanggung jawab" : "Nama lengkap"} value={reg.name} onChange={set("name")} autoComplete="name" />
                  {reg.role === "agent" && <IconInput Icon={Building2} placeholder="Kantor atau komunitas (opsional)" value={reg.agency} onChange={set("agency")} />}
                  <IconInput Icon={Mail} type="email" placeholder="Email" value={reg.email} onChange={set("email")} autoComplete="email" />
                  <IconInput Icon={Phone} type="tel" inputMode="tel" placeholder="Nomor HP / WhatsApp" value={reg.phone} onChange={set("phone")} autoComplete="tel" />
                  <IconInput Icon={Lock} type="password" placeholder="Password (minimal 8 karakter)" value={reg.password} onChange={set("password")} autoComplete="new-password" />
                  <label className="flex items-start gap-2.5 pt-1 text-[12px] text-slate-600 leading-relaxed cursor-pointer">
                    <input type="checkbox" checked={reg.consent} onChange={set("consent")} className="mt-0.5 w-4 h-4 accent-[#001DF3]" />
                    <span>
                      Saya menyetujui <Link to="/syarat-ketentuan" target="_blank" className="text-[#001DF3] font-semibold hover:underline">Syarat &amp; Ketentuan</Link> dan{" "}
                      <Link to="/kebijakan-privasi" target="_blank" className="text-[#001DF3] font-semibold hover:underline">Kebijakan Privasi</Link>, termasuk penggunaan data saya untuk proses transaksi properti.
                    </span>
                  </label>
                  {error && <p className="text-[13px] text-red-600 font-semibold text-center" role="alert">{error}</p>}
                  <button type="submit" disabled={busy} className="w-full h-12 rounded-full bg-[#001DF3] hover:bg-[#0017C4] text-white font-bold text-sm shadow-sm disabled:opacity-60 transition">
                    {busy ? "Mendaftar..." : "Daftar"}
                  </button>
                  <GoogleSignIn text="signup_with" onCredential={(c) => finishGoogle(c)} />
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
