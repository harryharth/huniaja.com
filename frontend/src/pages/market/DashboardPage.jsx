import React, { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  LayoutDashboard, FileCheckSoft, Bell, LifeBuoy, UserRound, Heart, ClipboardList, Scale, Building2, Users, Wallet, BarChart3,
  Contact, Store, Megaphone, Receipt, LogOut, X, ExternalLink, Copy, AlertTriangle, Upload, FileText, Loader2, ShieldCheck,
  History, Search, Trash2, GraduationCap, FileSignature, Briefcase, KeyRound, CalendarClock, ChevronRight, ChevronDown, Pencil, Mail, Phone, CheckCircle2, Boxes,
  Map as MapIcon, HardHat, Truck, FolderArchive, KeySquare, IdCard,
} from "lucide-react";
import { DeveloperPartnership } from "../../components/market/Partnership";
import { AcademySection } from "../../components/market/Academy";
import { MitraToolsSection } from "../../components/market/MitraTools";
import { LOGO_BLUE } from "../../mock";
import { useAuth } from "../../context/AuthContext";
import { ToastProvider, Badge, Button, Empty, Field, Loading, PageHeader, Panel, TextArea, TextInput, useNotify } from "../admin/dashboard/ui";
import {
  TransactionsSection, LeadsSection, CommissionsSection, NotificationsSection, ComplaintsSection, Stat, useFetch, useUnread,
} from "../../components/market/Sections";
import ProjectManager from "../../components/market/ProjectManager";
import { devcoNav, can as devCan, InvitationBanner, CompanyDashboard, CompanyProfile, TeamRoles, Inventory, ProjectsReadOnly, PartnerManagement, CompanyBooks } from "../../components/developer/DevCompany";
import { LandLegal, Construction, Procurement, DocArchive, Handover, HumanResources } from "../../components/developer/DevOperations";
import { DevAccess } from "../../components/developer/devAccess";
import { MyPurchases, DevFlexiPay } from "../../components/market/FlexiPay";
import { FinanceSection } from "../../components/market/Finance";
import { ContractTemplates } from "../../components/market/LegalCenter";
import { RiwayatTab } from "../AkunPage";
import { userApi, rupiah, fmtDateTime, errText, uploadTo, openProtected, fileUrl, USER_STATUS, TX_STATUS, PROJECT_VERIFY } from "../../lib/market";
import { projectPath } from "../../lib/seo";
import HjSelect from "../../components/HjSelect";
import Header from "../../components/Header";
import RoleSwitchBadge from "../../components/RoleSwitchBadge";
import DashboardSwitcher, { RoleSegment, ownerRoles } from "../../components/DashboardSwitcher";

/* Dashboard pembeli, mitra, dan developer. Menu mengikuti peran akun; menu tersimpan di alamat (?menu=...).
   Berada di dalam kerangka global: header situs di atas, menu dashboard sebagai sidebar (desktop) atau
   bar menu di bawah header (HP), dan menu bawah situs tetap tampil. */

const COMMON_TOP = [
  { id: "akun", label: "Profil saya", Icon: UserRound },
  { id: "home", label: "Ringkasan", Icon: LayoutDashboard },
  { id: "transaksi", label: "Transaksi", Icon: FileCheckSoft },
  { id: "keuangan", label: "Keuangan", Icon: Receipt },
];
const COMMON_BOTTOM = [
  { id: "notifikasi", label: "Notifikasi", Icon: Bell },
  { id: "bantuan", label: "Pengaduan", Icon: LifeBuoy },
  { id: "profil", label: "Profil & verifikasi", Icon: UserRound },
];
const ROLE_NAV = {
  buyer: [
    { id: "pembelian", label: "Pembelian Saya", Icon: KeyRound },
    { id: "favorit", label: "Favorit", Icon: Heart },
    { id: "bandingkan", label: "Bandingkan", Icon: Scale },
    { id: "jejak", label: "Properti yang dilihat", Icon: History },
    { id: "riwayat", label: "Riwayat pengajuan", Icon: ClipboardList },
  ],
  agent: [
    { id: "akademi", label: "Mitra Academy", Icon: GraduationCap },
    { id: "katalog", label: "Katalog proyek", Icon: Store },
    { id: "pemasaran", label: "Daftar pemasaran", Icon: Megaphone },
    { id: "prospek", label: "Prospek", Icon: Contact },
    { id: "alat", label: "Alat kerja", Icon: Briefcase },
    { id: "pembeli", label: "Pembeli", Icon: Users },
    { id: "komisi", label: "Komisi", Icon: Wallet },
  ],
  developer: [
    { id: "proyek", label: "Proyek & unit", Icon: Building2 },
    { id: "cicilan", label: "Cicilan DP", Icon: CalendarClock },
    { id: "pks", label: "Perjanjian kerja sama", Icon: FileSignature },
    { id: "prospek", label: "Prospek", Icon: Contact },
    { id: "agen", label: "Manajemen Mitra", Icon: Users },
    { id: "pembeli", label: "Pembeli", Icon: UserRound },
    { id: "komisi", label: "Komisi mitra", Icon: Wallet },
    { id: "kontrak", label: "Template kontrak", Icon: FileText },
    { id: "pembukuan", label: "Buku keuangan", Icon: Wallet },
    { id: "laporan", label: "Laporan", Icon: BarChart3 },
    { id: "lahan", label: "Lahan & legal", Icon: MapIcon },
    { id: "konstruksi", label: "Konstruksi", Icon: HardHat },
    { id: "pengadaan", label: "Pengadaan", Icon: Truck },
    { id: "serah-terima", label: "Serah terima & keluhan", Icon: KeySquare },
    { id: "arsip", label: "Arsip dokumen", Icon: FolderArchive },
    { id: "sdm", label: "SDM", Icon: IdCard },
  ],
};

/* Menu samping dikelompokkan: Profil dan Ringkasan di atas, sisanya dalam grup buka-tutup.
   Grup yang berisi halaman aktif terbuka otomatis; hanya satu grup terbuka sekaligus.
   Menu yang belum masuk grup mana pun tetap tampil di atas, jadi tidak ada menu yang hilang. */
const NAV_TOP = ["akun", "home"];
const ACCOUNT_GROUP = { id: "g-akun", label: "Akun & bantuan", Icon: LifeBuoy, items: ["notifikasi", "bantuan", "profil"] };
const NAV_GROUPS = {
  buyer: [
    { id: "g-beli", label: "Pembelian", Icon: KeyRound, items: ["transaksi", "pembelian", "keuangan"] },
    { id: "g-simpan", label: "Tersimpan", Icon: Heart, items: ["favorit", "bandingkan", "jejak", "riwayat"] },
    ACCOUNT_GROUP,
  ],
  agent: [
    { id: "g-belajar", label: "Belajar & alat", Icon: GraduationCap, items: ["akademi", "alat"] },
    { id: "g-pasar", label: "Pemasaran", Icon: Megaphone, items: ["katalog", "pemasaran"] },
    { id: "g-jual", label: "Penjualan", Icon: Contact, items: ["prospek", "pembeli", "transaksi"] },
    { id: "g-uang", label: "Keuangan", Icon: Wallet, items: ["komisi", "keuangan"] },
    ACCOUNT_GROUP,
  ],
  developer: [
    { id: "g-jual", label: "Penjualan", Icon: FileCheckSoft, items: ["transaksi", "prospek", "pembeli", "cicilan"] },
    { id: "g-proyek", label: "Proyek", Icon: Building2, items: ["proyek", "kontrak", "pks"] },
    { id: "g-operasi", label: "Operasional proyek", Icon: HardHat, items: ["lahan", "konstruksi", "pengadaan", "serah-terima"] },
    { id: "g-dokumen", label: "Dokumen & SDM", Icon: FolderArchive, items: ["arsip", "sdm"] },
    { id: "g-mitra", label: "Mitra", Icon: Users, items: ["agen", "komisi"] },
    { id: "g-uang", label: "Keuangan", Icon: Receipt, items: ["keuangan", "pembukuan", "laporan"] },
    ACCOUNT_GROUP,
  ],
};

// Pilar 3 · Developer Management Ecosystem fase 1: ruang kerja perusahaan (Company Owner + anggota tim).
// Anggota tim memakai akun biasa; menunya muncul sesuai izin peran (diperiksa juga di server).
const DEVCO_GROUP = { id: "g-perusahaan", label: "Perusahaan", Icon: Building2, items: ["perusahaan", "profil-perusahaan", "tim", "inventori"] };
// Fase 2: menu developer yang dibuka untuk anggota tim, dengan izin peran yang dibutuhkan (server memeriksa hal yang sama).
// Menu tanpa izin di sini (Template kontrak, Laporan) tetap khusus Company Owner.
const MEMBER_MENU_PERM = {
  transaksi: "transactions.view", keuangan: "finance.view", prospek: "leads.view", pembeli: "leads.view", cicilan: "flexipay.manage",
  pks: "pks.view", agen: "partners.view", komisi: "commissions.view", pembukuan: "ledger.view",
  // Fase 3: operasional proyek.
  lahan: "land.view", konstruksi: "construction.view", pengadaan: "procurement.view", arsip: "archive.view", "serah-terima": "handover.view", sdm: "hr.view",
};
// Fase 3: halaman operasional proyek (butuh ruang kerja perusahaan; Company Owner selalu punya).
const OPS_PAGES = { lahan: LandLegal, konstruksi: Construction, pengadaan: Procurement, arsip: DocArchive, "serah-terima": Handover, sdm: HumanResources };

function PendingBanner({ user, go }) {
  if (user.role === "buyer" || user.status === "active") return null;
  const st = USER_STATUS[user.status] || USER_STATUS.pending;
  return (
    <div className={`mb-5 flex gap-3 rounded-2xl border p-4 text-sm ${user.status === "pending" ? "border-amber-300 bg-amber-50 text-amber-900" : "border-red-200 bg-red-50 text-red-800"}`}>
      <AlertTriangle className="w-5 h-5 shrink-0" />
      <div>
        <p className="font-bold">Status akun: {st.label}</p>
        <p className="mt-0.5">
          {user.status === "pending"
            ? "Lengkapi profil dan unggah dokumen verifikasi. Setelah tim Huniaja memverifikasi, Anda bisa membuat proyek, booking, dan transaksi."
            : user.status_reason || "Hubungi tim Huniaja untuk informasi lebih lanjut."}
        </p>
        {user.status === "pending" && (
          <button type="button" onClick={() => go("profil")} className="mt-2 font-bold underline">Lengkapi profil</button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ Ringkasan ------------------------------ */
function Overview({ user, go }) {
  const { data: s } = useFetch(userApi, "/me/stats");
  const { data: txs } = useFetch(userApi, "/tx");
  if (!s) return <Loading />;
  if (Array.isArray(s)) return <Panel><Empty title="Ringkasan belum bisa dimuat" desc="Server sedang tidak bisa dihubungi. Muat ulang halaman sebentar lagi." /></Panel>;
  const hour = new Date().getHours();
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";
  const recent = (txs || []).slice(0, 5);
  const role = user.role;
  return (
    <div>
      <PageHeader
        title={`${greet}, ${(user.name || "").split(" ")[0]}`}
        desc={role === "buyer" ? "Pantau proses pembelian properti Anda di sini." : role === "agent" ? `Kode mitra Anda: ${user.agent_code || "-"}` : user.company_name || "Dashboard developer"}
        actions={role === "buyer" ? <Link to="/proyek" className="h-11 px-5 rounded-full bg-[#001DF3] text-white text-sm font-bold inline-flex items-center">Cari proyek</Link> : null}
      />
      <PendingBanner user={user} go={go} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Transaksi berjalan" value={s.active} note={`${s.total_transactions} total`} onClick={() => go("transaksi")} />
        <Stat label="Selesai" value={s.completed} note={s.avg_days_to_complete ? `rata-rata ${s.avg_days_to_complete} hari` : ""} onClick={() => go("transaksi")} />
        {role === "buyer" ? (
          <>
            <Stat label="Menunggu verifikasi bayar" value={s.pending_payment_verification} onClick={() => go("transaksi")} />
            <Stat label="Notifikasi baru" value={s.unread_notifications} onClick={() => go("notifikasi")} />
          </>
        ) : (
          <>
            <Stat label="Prospek" value={s.leads} note={`konversi ${s.conversion_rate}%`} onClick={() => go("prospek")} />
            <Stat label={role === "agent" ? "Komisi disetujui" : "Komisi harus dibayar"} value={rupiah((s.commission || {}).approved)} note={`potensial ${rupiah((s.commission || {}).potential)}`} onClick={() => go("komisi")} />
          </>
        )}
      </div>
      <div className="mt-4 grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-4 items-start">
        <Panel title="Transaksi terbaru" actions={<button type="button" onClick={() => go("transaksi")} className="text-sm font-semibold text-[#001DF3] hover:underline">Lihat semua</button>}>
          {recent.length === 0 ? (
            <p className="text-sm text-slate-500">{role === "buyer" ? "Belum ada transaksi. Pilih unit di halaman proyek untuk booking." : "Belum ada transaksi."}</p>
          ) : (
            <ul className="-my-2 divide-y divide-slate-100">
              {recent.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => go("transaksi", { tx: t.id })} className="w-full py-2.5 flex items-center gap-3 text-left">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{t.project_name}, unit {t.unit_code}</p>
                      <p className="text-[12px] text-slate-500 truncate">{t.code} · {t.stage_label}</p>
                    </div>
                    <Badge tone={(TX_STATUS[t.status] || {}).tone}>{(TX_STATUS[t.status] || {}).label}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        {s.stuck && s.stuck.length > 0 ? (
          <Panel title="Perlu perhatian" desc="Transaksi tanpa perubahan lebih dari 14 hari.">
            <ul className="-my-2 divide-y divide-slate-100">
              {s.stuck.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => go("transaksi", { tx: t.id })} className="w-full py-2.5 text-left">
                    <p className="text-sm font-semibold text-slate-900">{t.code}, {t.project_name}</p>
                    <p className="text-[12px] text-amber-700">{t.stage}, {t.days} hari</p>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        ) : (
          <Panel title="Tahap transaksi berjalan">
            {s.by_stage.length === 0 ? <p className="text-sm text-slate-500">Tidak ada transaksi berjalan.</p> : (
              <ul className="space-y-2">
                {s.by_stage.map((b) => (
                  <li key={b.key} className="flex justify-between text-sm"><span className="text-slate-600">{b.label}</span><span className="font-bold text-[#101828] tabular-nums">{b.count}</span></li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ Profil ------------------------------ */
const DOC_KINDS = {
  developer: [["nib", "NIB / izin usaha"], ["akta", "Akta perusahaan"], ["npwp", "NPWP perusahaan"], ["ktp_direktur", "KTP direktur"], ["lainnya", "Lainnya"]],
  agent: [["ktp", "KTP"], ["sertifikat", "Sertifikat agen / AREBI"], ["kartu_kantor", "Kartu kantor agensi"], ["lainnya", "Lainnya"]],
};

function Profile({ user, refresh }) {
  const notify = useNotify();
  const { data, reload } = useFetch(userApi, "/me/profile");
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState("");

  useEffect(() => {
    if (data && data.user) setF({ name: data.user.name, phone: data.user.phone, developer: data.developer || {}, agent: data.agent || {} });
  }, [data]);

  if (!f) return <Loading />;
  const role = user.role;
  const prof = role === "developer" ? f.developer : f.agent;
  const setP = (k) => (v) => setF((x) => ({ ...x, [role]: { ...x[role], [k]: v } }));
  const save = async () => {
    setBusy(true);
    try {
      const body = { name: f.name, phone: f.phone };
      if (role === "developer") body.developer = f.developer;
      if (role === "agent") body.agent = f.agent;
      await userApi.put("/me/profile", body);
      notify("Profil disimpan.");
      refresh();
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const upload = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      await uploadTo(userApi, `/me/verification-docs?kind=${encodeURIComponent(kind || DOC_KINDS[role][0][0])}`, file);
      notify("Dokumen terkirim ke tim Huniaja.");
      reload();
    } catch (err) {
      notify(errText(err), "error");
    }
  };
  const logoutAll = async () => {
    await userApi.post("/auth/logout-all").catch(() => {});
    window.location.href = "/login";
  };
  const st = USER_STATUS[user.status] || USER_STATUS.active;
  const docs = (prof && prof.verification_docs) || [];

  return (
    <div className="space-y-4">
      <PageHeader title="Profil & verifikasi" actions={<Badge tone={st.tone}>{st.label}</Badge>} />
      <PendingBanner user={user} go={() => {}} />
      <Panel title="Data akun">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Nama"><TextInput value={f.name} onChange={(v) => setF({ ...f, name: v })} /></Field>
          <Field label="Nomor HP"><TextInput type="tel" value={f.phone} onChange={(v) => setF({ ...f, phone: v })} /></Field>
          <Field label="Email"><TextInput value={user.email} disabled /></Field>
          <Field label="Peran"><TextInput value={user.role_label || role} disabled /></Field>
        </div>
      </Panel>
      {role === "developer" && (
        <Panel title="Data perusahaan" desc="Rekening dipakai pembeli untuk transfer. Huniaja tidak menerima dana.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Nama perusahaan"><TextInput value={prof.company_name || ""} onChange={setP("company_name")} /></Field>
            <Field label="NIB"><TextInput value={prof.nib || ""} onChange={setP("nib")} /></Field>
            <Field label="NPWP perusahaan"><TextInput value={prof.npwp || ""} onChange={setP("npwp")} /></Field>
            <Field label="Telepon kantor"><TextInput value={prof.phone || ""} onChange={setP("phone")} /></Field>
            <Field label="Alamat kantor" className="md:col-span-2"><TextInput value={prof.address || ""} onChange={setP("address")} /></Field>
            <Field label="Website"><TextInput value={prof.website || ""} onChange={setP("website")} /></Field>
            <div />
            <Field label="Bank"><TextInput value={prof.bank_name || ""} onChange={setP("bank_name")} /></Field>
            <Field label="Nomor rekening"><TextInput value={prof.bank_account || ""} onChange={setP("bank_account")} /></Field>
            <Field label="Atas nama"><TextInput value={prof.bank_holder || ""} onChange={setP("bank_holder")} /></Field>
            <Field label="Tentang perusahaan" className="md:col-span-2"><TextArea value={prof.about || ""} onChange={setP("about")} /></Field>
          </div>
        </Panel>
      )}
      {role === "agent" && (
        <Panel title="Data mitra" desc={`Kode mitra Anda: ${prof.agent_code || "-"}. Rekening dipakai developer untuk membayar komisi.`}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Kantor / agensi"><TextInput value={prof.agency || ""} onChange={setP("agency")} /></Field>
            <Field label="Area kerja"><TextInput value={prof.area || ""} onChange={setP("area")} placeholder="Contoh: Depok, Jakarta Selatan" /></Field>
            <Field label="Bank"><TextInput value={prof.bank_name || ""} onChange={setP("bank_name")} /></Field>
            <Field label="Nomor rekening"><TextInput value={prof.bank_account || ""} onChange={setP("bank_account")} /></Field>
            <Field label="Atas nama"><TextInput value={prof.bank_holder || ""} onChange={setP("bank_holder")} /></Field>
          </div>
        </Panel>
      )}
      <Button onClick={save} loading={busy}>Simpan profil</Button>

      {DOC_KINDS[role] && (
        <Panel title="Dokumen verifikasi" desc="Hanya bisa dilihat Anda dan admin Huniaja.">
          {docs.length > 0 && (
            <ul className="mb-4 space-y-1.5">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center gap-2 text-sm">
                  <FileText className="w-4 h-4 text-[#001DF3]" />
                  <button type="button" className="font-semibold text-[#101828] hover:text-[#001DF3]" onClick={() => openProtected(userApi, `/verification-docs/${user.user_id}/${d.id}`).catch((e) => notify(e.message, "error"))}>
                    {(DOC_KINDS[role].find((k) => k[0] === d.kind) || [0, d.kind])[1]}
                  </button>
                  <span className="text-slate-500 text-[12px]">{d.filename} · {fmtDateTime(d.at)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            <HjSelect icon="description" value={kind} onChange={(e) => setKind(e.target.value)} className="h-11 rounded-xl border border-slate-300 px-3 text-sm" aria-label="Jenis dokumen">
              {DOC_KINDS[role].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </HjSelect>
            <label className="h-11 px-5 rounded-full bg-[#001DF3] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer hover:bg-[#0017C4] w-fit">
              <Upload className="w-4 h-4" /> Unggah dokumen
              <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={upload} />
            </label>
          </div>
        </Panel>
      )}
      <Panel title="Keamanan">
        <p className="text-sm text-slate-600">Keluar dari semua perangkat jika Anda merasa akun dipakai orang lain.</p>
        <Button className="mt-3" variant="outline" icon={LogOut} onClick={logoutAll}>Keluar dari semua perangkat</Button>
      </Panel>
    </div>
  );
}

/* ------------------------------ Agen: katalog ------------------------------ */
const commissionText = (p) => (p.commission_type === "percent" ? `${p.commission_value}%` : rupiah(p.commission_value));
const referralUrl = (p, code) => `${window.location.origin}${projectPath(p)}?ref=${code}`;

function useCopyReferral(user) {
  const notify = useNotify();
  return async (p) => {
    const url = referralUrl(p, user.agent_code);
    try {
      await navigator.clipboard.writeText(url);
      notify("Link referral disalin. Kunjungan dan prospek dari link ini tercatat atas nama Anda.");
    } catch (e) {
      window.prompt("Salin link ini:", url);
    }
  };
}

// Agents see official prices, stock and the commission policy. They cannot change price or unit status.
function Catalog({ user }) {
  const notify = useNotify();
  const { data, reload } = useFetch(userApi, "/agent/catalog");
  const copy = useCopyReferral(user);
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState("");
  const add = async (p) => {
    setBusy(p.id);
    try {
      await userApi.post(`/agent/marketing/${p.id}`);
      notify("Ditambahkan ke daftar pemasaran Anda.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const cities = [...new Set((data || []).map((p) => p.city).filter(Boolean))];
  const shown = (data || []).filter((p) => (!city || p.city === city) && (!q || `${p.name} ${p.location} ${p.developer_name}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <div>
      <PageHeader title="Katalog proyek" desc="Proyek dari developer terverifikasi yang terbuka untuk mitra. Harga dan stok resmi dari developer." />
      <div className="mb-4 flex flex-col sm:flex-row gap-2">
        <TextInput value={q} onChange={setQ} placeholder="Cari nama proyek, lokasi, developer" className="flex-1" />
        <HjSelect icon="location_on" value={city} onChange={(e) => setCity(e.target.value)} aria-label="Filter kota" className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold">
          <option value="">Semua kota</option>
          {cities.map((c) => <option key={c}>{c}</option>)}
        </HjSelect>
      </div>
      {data === null ? <Loading /> : shown.length === 0 ? (
        <Panel><Empty title={data.length ? "Tidak ada yang cocok" : "Belum ada proyek terbuka"} desc={data.length ? "Ubah kata kunci atau kota." : "Proyek baru muncul di sini setelah diverifikasi Huniaja."} /></Panel>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {shown.map((p) => (
            <li key={p.id} className="bg-white rounded-[20px] border border-slate-200/80 p-4 flex gap-3">
              <div className="w-24 h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0">{p.images && p.images[0] && <img src={fileUrl(p.images[0])} alt="" className="w-full h-full object-cover" />}</div>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-[#101828] truncate">{p.name}</p>
                <p className="text-[12px] text-slate-500 truncate">{p.developer_name} · {p.location}</p>
                <p className="text-[12px] text-slate-500">{p.unit_available} dari {p.unit_total} unit tersedia · mulai {p.price_from_label || "-"}</p>
                <p className="text-[12px] font-semibold text-[#007A0C]">Komisi {commissionText(p)}{p.booking_fee ? ` · Booking fee ${rupiah(p.booking_fee)}` : ""}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {p.in_marketing ? (
                    <Badge tone="green">Di daftar pemasaran</Badge>
                  ) : (
                    <Button size="sm" onClick={() => add(p)} loading={busy === p.id} disabled={user.status !== "active"}>Tambah ke daftar pemasaran</Button>
                  )}
                  <Button size="sm" variant="outline" icon={Copy} onClick={() => copy(p)} disabled={!user.agent_code}>Salin link</Button>
                  <a href={projectPath(p)} target="_blank" rel="noopener noreferrer" className="h-9 px-3.5 rounded-full border border-slate-300 text-[13px] font-bold inline-flex items-center gap-1.5"><ExternalLink className="w-4 h-4" /> Buka</a>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MarketingList({ user, go }) {
  const notify = useNotify();
  const { data, reload } = useFetch(userApi, "/agent/marketing");
  const copy = useCopyReferral(user);
  const remove = async (r) => {
    try {
      await userApi.delete(`/agent/marketing/${r.project_id}`);
      notify("Proyek dihapus dari daftar pemasaran.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  return (
    <div>
      <PageHeader title="Daftar pemasaran" desc="Proyek yang Anda pasarkan, lengkap dengan link referral, jumlah klik, prospek, dan materi dari developer." />
      {data === null ? <Loading /> : data.length === 0 ? (
        <Panel>
          <Empty title="Belum ada proyek" desc="Pilih proyek dari katalog lalu tambahkan ke daftar pemasaran." />
          <div className="mt-4 text-center"><Button onClick={() => go("katalog")}>Buka katalog</Button></div>
        </Panel>
      ) : (
        <ul className="space-y-3">
          {data.map((r) => {
            const p = r.project;
            if (!p) return null;
            return (
              <li key={r.project_id} className="bg-white rounded-[20px] border border-slate-200/80 p-4">
                <div className="flex gap-3">
                  <div className="w-24 h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0">{p.images && p.images[0] && <img src={fileUrl(p.images[0])} alt="" className="w-full h-full object-cover" />}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-extrabold text-[#101828]">{p.name}</p>
                      {!r.live && <Badge tone="red">Tidak tayang, berhenti bagikan</Badge>}
                    </div>
                    <p className="text-[12px] text-slate-500">{p.developer_name} · {p.location}</p>
                    <p className="text-[12px] text-slate-500">{p.unit_available} dari {p.unit_total} unit tersedia{p.price_from ? ` · mulai ${rupiah(p.price_from)}` : ""}</p>
                    <p className="text-[12px] font-semibold text-[#007A0C]">Komisi {commissionText(p)}</p>
                  </div>
                  <div className="hidden sm:grid grid-cols-2 gap-2 text-center shrink-0">
                    <div className="rounded-xl bg-slate-50 px-3 py-2"><p className="text-[18px] font-extrabold text-[#101828] tabular-nums">{r.clicks}</p><p className="text-[11px] text-slate-500">klik</p></div>
                    <div className="rounded-xl bg-slate-50 px-3 py-2"><p className="text-[18px] font-extrabold text-[#101828] tabular-nums">{r.leads}</p><p className="text-[11px] text-slate-500">prospek</p></div>
                  </div>
                </div>
                <p className="sm:hidden mt-2 text-[12.5px] text-slate-600">{r.clicks} klik, {r.leads} prospek</p>
                {r.live && (
                  <>
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
                      <code className="flex-1 truncate text-[12px] text-slate-600">{referralUrl(p, user.agent_code)}</code>
                      <Button size="sm" icon={Copy} onClick={() => copy(p)} disabled={!user.agent_code}>Salin</Button>
                    </div>
                    {(p.brochure_url || (p.marketing_materials || []).length > 0) && (
                      <div className="mt-3">
                        <p className="text-[12px] font-bold text-slate-500">Materi pemasaran</p>
                        <ul className="mt-1 flex flex-wrap gap-2">
                          {p.brochure_url && <li><a href={fileUrl(p.brochure_url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-slate-300 text-[12.5px] font-semibold hover:border-[#001DF3]"><FileText className="w-3.5 h-3.5" /> Brosur</a></li>}
                          {(p.marketing_materials || []).map((m) => (
                            <li key={m.url}><a href={m.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-slate-300 text-[12.5px] font-semibold hover:border-[#001DF3]"><FileText className="w-3.5 h-3.5" /> {m.title}</a></li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
                <div className="mt-3 flex justify-end">
                  <Button size="sm" variant="ghost" onClick={() => remove(r)}>Hapus dari daftar</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Buyers({ go }) {
  const { data } = useFetch(userApi, "/dev/buyers");
  return (
    <div>
      <PageHeader title="Pembeli" desc="Pembeli dari transaksi Anda." />
      {data === null ? <Loading /> : data.length === 0 ? <Panel><Empty title="Belum ada pembeli" /></Panel> : (
        <Panel>
          <ul className="-my-2 divide-y divide-slate-100">
            {data.map((b) => (
              <li key={b.transaction_id} className="py-3 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px]">
                  <p className="font-bold text-[#101828]">{b.name}</p>
                  <p className="text-[12px] text-slate-500">{[b.phone, b.email].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="text-[13px] text-slate-600">{b.project_name}, unit {b.unit_code}<span className="block text-[12px] text-slate-500">{b.stage}</span></div>
                <Button size="sm" variant="outline" onClick={() => go("transaksi", { tx: b.transaction_id })}>{b.transaction_code}</Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function Agents() {
  const { data } = useFetch(userApi, "/dev/agents");
  return (
    <div>
      <PageHeader title="Mitra" desc="Mitra yang membawa prospek atau transaksi untuk proyek Anda." />
      {data === null ? <Loading /> : data.length === 0 ? <Panel><Empty title="Belum ada mitra" desc="Aktifkan 'Buka untuk dipasarkan mitra' di proyek supaya tampil di katalog mitra." /></Panel> : (
        <div className="overflow-x-auto bg-white rounded-[20px] border border-slate-200/80">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-left text-[12px] text-slate-500 border-b border-slate-100"><th className="p-3">Mitra</th><th>Prospek</th><th>Transaksi</th><th>Selesai</th><th className="text-right p-3">Nilai</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((a) => (
                <tr key={a.user_id}>
                  <td className="p-3"><p className="font-bold text-[#101828]">{a.name}</p><p className="text-[12px] text-slate-500">{a.agent_code}{a.agency ? ` · ${a.agency}` : ""}{a.phone ? ` · ${a.phone}` : ""}</p></td>
                  <td className="tabular-nums">{a.leads}</td><td className="tabular-nums">{a.transactions}</td><td className="tabular-nums">{a.completed}</td>
                  <td className="p-3 text-right font-bold tabular-nums">{rupiah(a.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Report() {
  const { data: s } = useFetch(userApi, "/me/stats");
  if (!s) return <Loading />;
  if (Array.isArray(s)) return <Panel><Empty title="Laporan belum bisa dimuat" /></Panel>;
  return (
    <div className="space-y-4">
      <PageHeader title="Laporan" desc="Kinerja proyek dan penjualan Anda." />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Nilai transaksi" value={rupiah(s.total_value)} note="tidak termasuk yang batal" />
        <Stat label="Nilai terjual (selesai)" value={rupiah(s.completed_value)} />
        <Stat label="Prospek" value={s.leads} note={`konversi ${s.conversion_rate}%`} />
        <Stat label="Mitra terlibat" value={s.agents || 0} />
      </div>
      <Panel title="Per proyek">
        {!s.projects || s.projects.length === 0 ? <p className="text-sm text-slate-500">Belum ada proyek.</p> : (
          <div className="overflow-x-auto -mx-5 md:-mx-6 px-5 md:px-6">
            <table className="w-full min-w-[600px] text-sm">
              <thead><tr className="text-left text-[12px] text-slate-500"><th className="py-2">Proyek</th><th>Status</th><th>Dilihat</th><th>Prospek</th><th>Unit tersedia</th><th>Terjual</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {s.projects.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 font-bold text-[#101828]">{p.name}</td>
                    <td><Badge tone={(PROJECT_VERIFY[p.verification] || {}).tone}>{(PROJECT_VERIFY[p.verification] || {}).label}</Badge></td>
                    <td className="tabular-nums">{p.views}</td><td className="tabular-nums">{p.leads}</td>
                    <td className="tabular-nums">{p.unit_available}/{p.unit_total}</td><td className="tabular-nums">{p.sold}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel title="Per jenis transaksi">
        {s.by_type.length === 0 ? <p className="text-sm text-slate-500">Belum ada transaksi.</p> : (
          <ul className="space-y-2">{s.by_type.map((t) => <li key={t.key} className="flex justify-between text-sm"><span>{t.label} ({t.count})</span><span className="font-bold tabular-nums">{rupiah(t.value)}</span></li>)}</ul>
        )}
      </Panel>
    </div>
  );
}

function UserHistory() {
  const { data } = useFetch(userApi, "/user/submissions");
  return (
    <div>
      <PageHeader title="Riwayat pengajuan" desc="Konsultasi, pesan, dan formulir yang pernah Anda kirim." />
      <Panel><RiwayatTab loading={data === null} submissions={data || []} /></Panel>
    </div>
  );
}

/* Riwayat pencarian & properti yang terakhir dilihat (tersimpan di akun, bisa dihapus kapan saja). */
function BrowsingHistory() {
  const searches = useFetch(userApi, "/me/search-history");
  const viewed = useFetch(userApi, "/me/viewed");
  const notify = useNotify();
  const clear = async (path, reload, what) => {
    if (!window.confirm(`Hapus semua ${what}? Tindakan ini tidak bisa dibatalkan.`)) return;
    try {
      await userApi.delete(path);
      reload();
      notify(`${what.charAt(0).toUpperCase() + what.slice(1)} dihapus`);
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const removeOne = async (id) => {
    try {
      await userApi.delete(`/me/search-history/${id}`);
      searches.reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Properti yang dilihat" desc="Pencarian dan properti yang Anda buka saat masuk ke akun. Hanya Anda yang bisa melihatnya." />
      <Panel
        title="Pencarian terakhir"
        actions={searches.data && searches.data.length > 0 ? <Button size="sm" variant="ghost" icon={Trash2} onClick={() => clear("/me/search-history", searches.reload, "riwayat pencarian")}>Hapus semua</Button> : null}
      >
        {searches.data === null ? <Loading /> : searches.data.length === 0 ? (
          <Empty title="Belum ada pencarian" desc="Pencarian dengan filter akan muncul di sini supaya bisa Anda ulangi." action={<Link to="/cari-properti" className="text-sm font-semibold text-[#001DF3] hover:underline">Cari properti</Link>} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {searches.data.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-5 py-3">
                <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <Link to={`/cari-properti?${s.params}`} className="flex-1 min-w-0 text-sm font-semibold text-[#101828] hover:text-[#001DF3] truncate">{s.label}</Link>
                <span className="text-[12px] text-slate-500 shrink-0 hidden sm:inline">{fmtDateTime(s.at)}</span>
                <button type="button" onClick={() => removeOne(s.id)} aria-label={`Hapus ${s.label}`} className="w-8 h-8 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"><X className="w-4 h-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel
        title="Terakhir dilihat"
        actions={viewed.data && viewed.data.length > 0 ? <Button size="sm" variant="ghost" icon={Trash2} onClick={() => clear("/me/viewed", viewed.reload, "riwayat dilihat")}>Hapus semua</Button> : null}
      >
        {viewed.data === null ? <Loading /> : viewed.data.length === 0 ? (
          <Empty title="Belum ada properti yang dilihat" desc="Properti yang Anda buka akan muncul di sini." />
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
            {viewed.data.map((v) => (
              <li key={v.id}>
                <Link to={v.url} className="flex gap-3 rounded-2xl border border-slate-200 p-2.5 hover:border-[#001DF3]">
                  <span className="w-20 h-16 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                    {v.image && <img src={fileUrl(v.image)} alt="" className="w-full h-full object-cover" loading="lazy" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-[#101828] truncate">{v.title}</span>
                    <span className="block text-[12px] text-slate-500 truncate">{v.city || v.location}</span>
                    <span className="block text-[13px] font-semibold text-[#001DF3] tabular-nums">
                      {v.price_from ? rupiah(v.price_from) : "Harga hubungi"}{v.offer_type === "rent" ? ` /${v.rent_period === "tahun" ? "tahun" : "bulan"}` : ""}
                    </span>
                    <span className="block text-[11.5px] text-slate-400">Dilihat {fmtDateTime(v.viewed_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------ Profil saya (/akun) ------------------------------ */
// Halaman Profil di dalam kerangka global: identitas, ringkasan akun, aktivitas, pengaturan.
// Semua angka dari API; aktivitas hanya untuk fitur yang memang ada di peran akun.
const ROLE_UI = { buyer: "Pembeli", agent: "Mitra", developer: "Developer", admin: "Admin" };

function ProfileAvatar({ user }) {
  const [broken, setBroken] = useState(false);
  const initials = (user.name || user.email || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join("");
  if (user.picture && !broken)
    return <img src={user.picture} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="w-16 h-16 md:w-20 md:h-20 rounded-full object-cover bg-slate-100 shrink-0" />;
  return <span aria-hidden="true" className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-[#001DF3] text-white text-2xl font-extrabold flex items-center justify-center shrink-0">{initials}</span>;
}

// Jumlah aktivitas; null = sedang dimuat, undefined = gagal dimuat (tidak ditampilkan angkanya)
function useCounts(paths) {
  const key = paths.join("|");
  const [counts, setCounts] = useState({});
  useEffect(() => {
    let alive = true;
    paths.forEach((p) => {
      userApi
        .get(p)
        .then(({ data }) => alive && setCounts((c) => ({ ...c, [p]: Array.isArray(data) ? data.length : undefined })))
        .catch(() => alive && setCounts((c) => ({ ...c, [p]: undefined })));
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (p) => (p in counts ? counts[p] : null);
}

function ProfileRow({ icon: Icon, label, note, onClick, to, danger }) {
  const cls = `w-full min-h-[56px] px-4 md:px-5 py-3 flex items-center gap-3 text-left hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:bg-[#F2F4F7] transition ${danger ? "text-red-600" : "text-[#101828]"}`;
  const inner = (
    <>
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${danger ? "bg-red-50" : "bg-[#001DF3]/[0.08] text-[#001DF3]"}`}>
        <Icon className="w-[18px] h-[18px]" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[14.5px] font-semibold">{label}</span>
        {note && <span className="block text-[12.5px] text-slate-500 truncate">{note}</span>}
      </span>
      {!danger && <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />}
    </>
  );
  return <li>{to ? <Link to={to} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>}</li>;
}

const countNote = (n, unit, empty) => (n === null ? "Memuat..." : n === undefined ? "" : n === 0 ? empty : `${n} ${unit}`);

/* Ajakan verifikasi email (akun baru dan akun lama yang belum terverifikasi).
   POST /api/auth/email/send-verification: tautan 24 jam ke email akun, maks 3 kali per jam. */
function EmailVerifyBanner({ user }) {
  const [state, setState] = useState({ busy: false, msg: "", error: "" });
  if (user.email_verified !== false) return null;
  const send = async () => {
    setState({ busy: true, msg: "", error: "" });
    try {
      const { data } = await userApi.post("/auth/email/send-verification");
      setState({
        busy: false, error: "",
        msg: data && data.already ? "Email Anda sudah terverifikasi. Muat ulang halaman." : `Tautan verifikasi dikirim ke ${user.email}. Berlaku 24 jam. Periksa juga folder spam.`,
      });
    } catch (e) {
      setState({ busy: false, msg: "", error: errText(e) });
    }
  };
  return (
    <section aria-labelledby="verifikasi-email" className="rounded-[24px] border border-[#001DF3]/20 bg-[#001DF3]/[0.04] p-5" data-testid="email-verify-banner">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 shrink-0 rounded-2xl bg-white text-[#001DF3] flex items-center justify-center border border-[#001DF3]/15"><Mail className="w-5 h-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="verifikasi-email" className="text-[15px] font-bold text-[#101828]">Verifikasi email Anda</h2>
          <p className="mt-1 text-[13.5px] text-slate-600 leading-relaxed">
            Pastikan <span className="font-semibold text-[#101828] break-words">{user.email}</span> benar milik Anda.
            {user.role === "buyer" ? " Email terverifikasi dibutuhkan untuk membooking unit." : " Email terverifikasi dibutuhkan sebelum akun disetujui tim Huniaja dan sebelum booking."}
            {" "}Melihat-lihat properti tetap bisa seperti biasa.
          </p>
          {state.msg && (
            <p className="mt-2 flex items-start gap-1.5 text-[13px] font-semibold text-[#101828]" role="status">
              <CheckCircle2 className="w-4 h-4 mt-px shrink-0 text-[#00B512]" aria-hidden="true" />
              <span className="min-w-0 break-words">{state.msg}</span>
            </p>
          )}
          {state.error && <p className="mt-2 text-[13px] font-semibold text-red-600" role="alert">{state.error}</p>}
          <button type="button" onClick={send} disabled={state.busy} className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#001DF3] px-5 text-sm font-bold text-white hover:bg-[#0017C4] disabled:opacity-60 transition">
            {state.busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />} {state.msg ? "Kirim ulang link" : "Kirim link verifikasi"}
          </button>
        </div>
      </div>
    </section>
  );
}

function ProfileHome({ user, go, logout }) {
  const { data: s } = useFetch(userApi, "/me/stats");
  const role = user.role;
  const buyer = role === "buyer";
  const count = useCounts(buyer ? ["/user/favorites", "/me/search-history", "/user/submissions"] : ["/user/favorites"]);
  const st = USER_STATUS[user.status] || USER_STATUS.active;
  const stats = s && !Array.isArray(s) ? s : null;

  const activity = [
    { icon: Heart, label: "Properti favorit", note: countNote(count("/user/favorites"), "tersimpan", "Belum ada yang disimpan"), to: "/wishlist" },
    buyer && { icon: History, label: "Properti yang dilihat", note: countNote(count("/me/search-history"), "pencarian", "Belum ada pencarian"), onClick: () => go("jejak") },
    { icon: FileCheckSoft, label: "Transaksi", note: stats ? (stats.total_transactions ? `${stats.active} berjalan, ${stats.completed} selesai` : "Belum ada transaksi") : "", onClick: () => go("transaksi") },
    buyer && { icon: KeyRound, label: "Pembelian dan booking", note: "Booking unit dan cicilan DP", onClick: () => go("pembelian") },
    buyer && { icon: ClipboardList, label: "Riwayat pengajuan", note: countNote(count("/user/submissions"), "pengajuan", "Belum ada pengajuan"), onClick: () => go("riwayat") },
    role === "agent" && { icon: Contact, label: "Prospek", note: stats ? `${stats.leads} prospek` : "", onClick: () => go("prospek") },
    role === "agent" && { icon: Wallet, label: "Komisi", note: stats && stats.commission ? `disetujui ${rupiah(stats.commission.approved)}` : "", onClick: () => go("komisi") },
    role === "developer" && { icon: Building2, label: "Proyek dan unit", onClick: () => go("proyek") },
    role === "developer" && { icon: Contact, label: "Prospek", note: stats ? `${stats.leads} prospek` : "", onClick: () => go("prospek") },
  ].filter(Boolean);

  return (
    <div className="space-y-5 max-w-3xl">
      <h1 className="sr-only">Profil saya</h1>
      <section aria-label="Identitas akun" className="bg-white rounded-[24px] border border-slate-200/80 p-5 md:p-6 shadow-[0_8px_24px_-18px_rgba(16,24,40,0.35)]">
        <div className="flex items-start gap-4">
          <ProfileAvatar user={user} />
          <div className="min-w-0 flex-1">
            <p className="text-[20px] md:text-[24px] font-extrabold text-[#101828] tracking-[-0.02em] truncate">{user.name || "Pengguna Huniaja"}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[13.5px] text-slate-600 min-w-0"><Mail className="w-4 h-4 shrink-0 text-slate-400" /><span className="truncate">{user.email}</span></p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[13.5px] text-slate-600"><Phone className="w-4 h-4 shrink-0 text-slate-400" />{user.phone || <span className="text-slate-400">Nomor HP belum diisi</span>}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <span className="rounded-full bg-[#001DF3]/[0.08] px-2.5 py-1 text-[12px] font-bold text-[#001DF3]">{ROLE_UI[role] || user.role_label || role}</span>
              <Badge tone={st.tone}>{st.label}</Badge>
              {user.email_verified === false && <span className="rounded-full bg-[#F2F4F7] px-2.5 py-1 text-[12px] font-bold text-[#101828]">Email belum diverifikasi</span>}
            </div>
          </div>
          <Button size="sm" variant="outline" icon={Pencil} onClick={() => go("profil")} className="shrink-0 hidden sm:inline-flex">Edit profil</Button>
        </div>
        <Button size="sm" variant="outline" icon={Pencil} onClick={() => go("profil")} className="mt-4 w-full sm:hidden">Edit profil</Button>
      </section>
      <EmailVerifyBanner user={user} />
      <PendingBanner user={user} go={go} />

      <section aria-labelledby="ringkasan-akun">
        <h2 id="ringkasan-akun" className="mb-2.5 text-[15px] font-bold text-[#101828]">Ringkasan akun</h2>
        {s === null ? <Loading /> : !stats ? (
          <Panel><Empty title="Ringkasan belum bisa dimuat" desc="Muat ulang halaman sebentar lagi." /></Panel>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Stat label="Transaksi berjalan" value={stats.active} onClick={() => go("transaksi")} />
            <Stat label="Transaksi selesai" value={stats.completed} onClick={() => go("transaksi")} />
            {buyer ? <Stat label="Notifikasi baru" value={stats.unread_notifications} onClick={() => go("notifikasi")} /> : <Stat label="Prospek" value={stats.leads} onClick={() => go("prospek")} />}
          </div>
        )}
      </section>

      <section aria-labelledby="aktivitas-saya">
        <h2 id="aktivitas-saya" className="mb-2.5 text-[15px] font-bold text-[#101828]">Aktivitas saya</h2>
        <ul className="bg-white rounded-[24px] border border-slate-200/80 overflow-hidden divide-y divide-slate-100">
          {activity.map((a) => <ProfileRow key={a.label} {...a} />)}
        </ul>
      </section>

      <section aria-labelledby="pengaturan-akun">
        <h2 id="pengaturan-akun" className="mb-2.5 text-[15px] font-bold text-[#101828]">Pengaturan</h2>
        <ul className="bg-white rounded-[24px] border border-slate-200/80 overflow-hidden divide-y divide-slate-100">
          <ProfileRow icon={UserRound} label="Edit profil" note={role === "buyer" ? "Nama dan nomor HP" : "Data akun, perusahaan/mitra, dan dokumen verifikasi"} onClick={() => go("profil")} />
          <ProfileRow icon={ShieldCheck} label="Keamanan" note="Keluar dari semua perangkat" onClick={() => go("profil")} />
          <ProfileRow icon={Bell} label="Notifikasi" note="Pesan dan pengaturan notifikasi" onClick={() => go("notifikasi")} />
          <ProfileRow icon={FileText} label="Privasi" note="Kebijakan privasi Huniaja" to="/kebijakan-privasi" />
          <ProfileRow icon={LogOut} label="Keluar" onClick={logout} danger />
        </ul>
      </section>
    </div>
  );
}

/* ------------------------------ kerangka ------------------------------ */
function Dashboard({ user, refresh, logout }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [openGroup, setOpenGroup] = useState(null); // null = ikuti halaman aktif, "" = semua tertutup
  const unread = useUnread(userApi);
  const devco = useFetch(userApi, "/devco/me");
  const me = devco.data && !Array.isArray(devco.data) ? devco.data : null;
  const isMember = !!(me && me.member && !me.is_owner);
  const devNav = [
    ...devcoNav(me, { LayoutDashboard, Building2, Users, Boxes }),
    ...(isMember && devCan(me, "projects.view") ? [{ id: "proyek", label: "Proyek", Icon: Building2 }] : []),
  ];
  // Anggota tim memakai susunan menu developer, hanya yang diizinkan perannya; menu pribadi akun lain disembunyikan.
  const navRole = isMember ? "developer" : user.role;
  const memberOk = (id) => !MEMBER_MENU_PERM[id] || devCan(me, MEMBER_MENU_PERM[id]);
  const topNav = isMember ? COMMON_TOP.filter((n) => memberOk(n.id)) : COMMON_TOP;
  const roleNav = isMember ? ROLE_NAV.developer.filter((n) => MEMBER_MENU_PERM[n.id] && memberOk(n.id)) : ROLE_NAV[user.role] || [];
  const nav = [...topNav, ...devNav, ...roleNav.filter((n) => !devNav.some((d) => d.id === n.id)), ...COMMON_BOTTOM];
  // /akun = halaman Profil; /dashboard = Ringkasan
  const menu = nav.some((n) => n.id === params.get("menu")) ? params.get("menu") : pathname === "/akun" ? "akun" : "home";
  const txId = params.get("tx") || "";
  const devProjects = useFetch(userApi, navRole === "developer" ? "/dev/projects" : user.role === "agent" ? "/agent/catalog" : "/projects");
  const myTx = useFetch(userApi, "/tx");

  const go = useCallback(
    (id, extra = {}) => {
      if (id === "bandingkan") return navigate("/bandingkan");
      setOpenGroup(null);
      const next = { menu: id };
      if (extra.tx) next.tx = extra.tx;
      if (extra.tab) next.tab = extra.tab;
      setParams(next);
      setDrawer(false);
      window.scrollTo(0, 0);
    },
    [setParams, navigate]
  );
  const goLink = (link) => {
    if (link.startsWith("/dashboard")) {
      const u = new URL(link, window.location.origin);
      setParams(Object.fromEntries(u.searchParams.entries()));
      window.scrollTo(0, 0);
    } else navigate(link);
  };
  const doLogout = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  let body;
  if (menu === "akun") body = <ProfileHome user={user} go={go} logout={doLogout} />;
  else if (menu === "home") body = <Overview user={user} go={go} />;
  else if (menu === "transaksi")
    body = <TransactionsSection api={userApi} txId={txId} tab={params.get("tab") || ""} openTx={(id) => go("transaksi", { tx: id })} />;
  else if (menu === "keuangan") body = <FinanceSection api={userApi} role={navRole} openTx={(id) => go("transaksi", { tx: id, tab: "bayar" })} />;
  else if (menu === "notifikasi") body = <NotificationsSection api={userApi} go={goLink} prefs />;
  else if (menu === "bantuan") body = <ComplaintsSection api={userApi} transactions={myTx.data || []} />;
  else if (menu === "profil") body = <Profile user={user} refresh={refresh} />;
  else if (menu === "favorit") body = <Navigate to="/wishlist" replace />; // Favorit: satu tujuan (/wishlist, data yang sama)
  else if (menu === "riwayat") body = <UserHistory />;
  else if (menu === "jejak") body = <BrowsingHistory />;
  else if (menu === "akademi") body = <AcademySection key={params.get("tab") || ""} initialTab={params.get("tab") || ""} />;
  else if (menu === "alat" && user.role === "agent") body = <MitraToolsSection key={params.get("tab") || ""} user={user} initialTab={params.get("tab") || ""} />;
  else if (menu === "katalog") body = <Catalog user={user} />;
  else if (menu === "pemasaran") body = <MarketingList user={user} go={go} />;
  else if (menu === "prospek") body = <LeadsSection api={userApi} role={navRole} projects={(devProjects.data || []).filter((p) => navRole !== "developer" || p.verification === "verified")} />;
  else if (menu === "pembeli") body = <Buyers go={go} />;
  else if (menu === "komisi") body = <CommissionsSection api={userApi} role={navRole} />;
  else if (menu === "agen" && me && me.member) body = <PartnerManagement api={userApi} me={me} go={go} />;
  else if (menu === "agen") body = <Agents />;
  else if (menu === "pembukuan" && me && me.member) body = <CompanyBooks key={params.get("tab") || ""} api={userApi} me={me} initialTab={params.get("tab") || ""} />;
  else if (menu === "kontrak" && user.role === "developer") body = <ContractTemplates api={userApi} />;
  else if (menu === "pks" && navRole === "developer") body = <DeveloperPartnership api={userApi} user={isMember ? { ...user, status: (me.company || {}).verification } : user} />;
  else if (menu === "laporan") body = <Report />;
  else if (menu === "pembelian") body = <MyPurchases />;
  else if (menu === "cicilan" && navRole === "developer") body = <DevFlexiPay />;
  else if (OPS_PAGES[menu] && me && me.member) {
    const Page = OPS_PAGES[menu];
    body = <Page key={params.get("tab") || ""} api={userApi} me={me} initialTab={params.get("tab") || ""} />;
  } else if (menu === "perusahaan") body = <CompanyDashboard api={userApi} me={me} go={go} />;
  else if (menu === "profil-perusahaan") body = <CompanyProfile api={userApi} me={me} />;
  else if (menu === "tim") body = <TeamRoles api={userApi} me={me} />;
  else if (menu === "inventori") body = <Inventory api={userApi} me={me} go={go} />;
  else if (menu === "proyek" && isMember && !(devCan(me, "projects.edit") && devCan(me, "units.edit"))) body = <ProjectsReadOnly api={userApi} me={me} go={go} />;
  else if (menu === "proyek" && isMember)
    body = <ProjectManager api={userApi} canCreate={devCan(me, "projects.create") && me.company && me.company.verification === "active"} />;
  else if (menu === "proyek")
    body = <ProjectManager api={userApi} canCreate={user.status === "active"} pendingNote={<PendingBanner user={user} go={go} />} />;

  // Susun menu: atas (tanpa grup) lalu grup buka-tutup. Grup berisi satu item ditampilkan sebagai item biasa.
  const byId = Object.fromEntries(nav.map((n) => [n.id, n]));
  const groups = [...(devNav.length ? [{ ...DEVCO_GROUP, items: isMember ? [...DEVCO_GROUP.items, "proyek"] : DEVCO_GROUP.items }] : []), ...(NAV_GROUPS[navRole] || [])]
    .map((g) => ({ ...g, items: g.items.map((id) => byId[id]).filter(Boolean) }))
    .filter((g) => g.items.length > 0);
  const multi = groups.filter((g) => g.items.length > 1);
  const inMulti = new Set(multi.flatMap((g) => g.items.map((n) => n.id)));
  const topItems = [
    ...NAV_TOP.map((id) => byId[id]).filter(Boolean),
    ...nav.filter((n) => !NAV_TOP.includes(n.id) && !inMulti.has(n.id)),
  ];
  const activeGroup = (multi.find((g) => g.items.some((n) => n.id === menu)) || {}).id || "";
  const shownGroup = openGroup === null ? activeGroup : openGroup;

  const navItem = ({ id, label, Icon }, inGroup) => {
    const on = id === menu;
    return (
      <button key={id} type="button" onClick={() => go(id)} aria-current={on ? "page" : undefined}
        className={`w-full ${inGroup ? "h-10 pl-[42px] pr-3 text-[13.5px]" : "h-11 px-3.5 text-sm"} rounded-full flex items-center gap-3 font-semibold transition ${on ? "bg-[#001DF3] text-white shadow-[0_8px_18px_-10px_rgba(0,29,243,0.8)]" : "text-slate-600 hover:bg-[#001DF3]/[0.06] hover:text-[#101828]"}`}>
        {!inGroup && <Icon className="w-[18px] h-[18px] shrink-0" />}
        <span className="flex-1 text-left truncate">{label}</span>
        {id === "notifikasi" && unread > 0 && (
          <span className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[12px] font-bold flex items-center justify-center ${on ? "bg-white text-[#001DF3]" : "bg-red-600 text-white"}`}>{unread}</span>
        )}
      </button>
    );
  };
  const navList = (
    <nav className="space-y-0.5">
      {topItems.map((n) => navItem(n, false))}
      {multi.length > 0 && <div className="!my-2 mx-3 h-px bg-slate-100" aria-hidden="true" />}
      {multi.map((g) => {
        const open = shownGroup === g.id;
        const hasActive = g.id === activeGroup;
        const hasUnread = unread > 0 && g.items.some((n) => n.id === "notifikasi");
        const panelId = `dash-${g.id}`;
        return (
          <div key={g.id}>
            <button type="button" onClick={() => setOpenGroup(open ? "" : g.id)} aria-expanded={open} aria-controls={panelId}
              className={`w-full h-11 px-3.5 rounded-full flex items-center gap-3 text-sm font-semibold transition hover:bg-[#001DF3]/[0.06] ${hasActive ? "text-[#001DF3]" : "text-[#101828]"}`}>
              <g.Icon className={`w-[18px] h-[18px] shrink-0 ${hasActive ? "text-[#001DF3]" : "text-slate-500"}`} />
              <span className="flex-1 text-left truncate">{g.label}</span>
              {!open && hasUnread && <span className="w-2 h-2 rounded-full bg-red-600" aria-label={`${unread} notifikasi baru`} />}
              <ChevronDown className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            <div id={panelId} inert={!open}
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
              <div className="overflow-hidden">
                <div className="space-y-0.5 pt-0.5 pb-1">{g.items.map((n) => navItem(n, true))}</div>
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
  const footer = (
    <div className="space-y-0.5 pt-2 border-t border-slate-200">
      <Link to="/" className="h-10 px-3.5 rounded-full flex items-center gap-3 text-sm font-semibold text-slate-600 hover:bg-slate-100"><ExternalLink className="w-[18px] h-[18px]" /> Ke website</Link>
      <button type="button" onClick={doLogout} className="w-full h-10 px-3.5 rounded-full flex items-center gap-3 text-sm font-semibold text-slate-600 hover:bg-slate-100"><LogOut className="w-[18px] h-[18px]" /> Keluar</button>
      <p className="px-3 pt-1.5 text-[11px] text-slate-400 truncate">{user.email}</p>
    </div>
  );
  // Lencana peran: statis. Owner berganti peran lewat pemilih ringkas di atas sidebar (desktop), di drawer (HP),
  // atau di menu avatar; tidak ada lagi menu melayang yang menimpa sidebar (audit menu 1 Jan 2027).
  // Email owner belum diverifikasi: lencana tetap membuka penjelasan verifikasi (RoleSwitchBadge).
  const roleTag = (align) => <RoleSwitchBadge user={user} align={align} />;
  const isOwner = ownerRoles(user).length > 1;
  // Satu tombol ☰ (di header) membuka drawer ini. Blok "Halaman situs" dihapus atas keputusan owner (1 Jan 2027):
  // halaman publik tetap bisa dibuka lewat "Ke website" di bawah drawer dan menu bawah HP.

  return (
    <div className="min-h-screen bg-[#F5F6FA] text-slate-900">
      <Header onMenu={() => setDrawer(true)} menuOpen={drawer} />
      <aside aria-label="Menu dashboard" className="hidden lg:flex fixed top-[84px] bottom-3 left-3 w-64 bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_30px_-20px_rgba(16,24,40,0.4)] flex-col px-3 py-5 z-20">
        <div className="px-1.5 mb-3">
          <p className="px-1.5 flex items-center gap-2 text-[13px] font-bold text-[#101828]">Dashboard {!isOwner && roleTag("left")}</p>
          {isOwner && <div className="mt-2"><RoleSegment user={user} /></div>}
        </div>
        {/* Scrollbar disembunyikan (permintaan owner, 1 Jan 2027): tetap bisa digeser dengan roda mouse/trackpad.
            Tepi bawah memudar halus dan ada ruang di bawah, jadi item terakhir tidak tampak terpotong garis "Ke website". */}
        <div className={`flex-1 ${NAV_SCROLL}`}>{navList}</div>
        {footer}
      </aside>
      <div className="lg:hidden sticky top-16 md:top-[72px] z-30 h-14 bg-white/90 backdrop-blur-md border-b border-slate-200/70 flex items-center gap-3 px-4 md:px-8">
        <h1 className="min-w-0 truncate text-[16px] font-bold text-[#101828]">{(nav.find((n) => n.id === menu) || nav[0]).label}</h1>
        <span className="ml-auto shrink-0">{roleTag("right")}</span>
      </div>
      {drawer && (
        <div className="lg:hidden fixed inset-0 z-[60]">
          <button type="button" aria-label="Tutup menu" className="absolute inset-0 bg-[#0A1033]/45 backdrop-blur-[2px]" onClick={() => setDrawer(false)} />
          <div role="dialog" aria-modal="true" aria-label="Menu dashboard" className="absolute inset-y-2 left-2 w-72 max-w-[85%] bg-white rounded-[24px] shadow-2xl flex flex-col px-3 py-4">
            <div className="flex items-center justify-between px-3 mb-3">
              <span className="flex items-center gap-2"><img src={LOGO_BLUE} alt="Huniaja" className="h-6 w-auto" />{roleTag("left")}</span>
              <button type="button" onClick={() => setDrawer(false)} aria-label="Tutup menu" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            {/* Scrollbar disembunyikan (permintaan owner): tetap bisa digeser dengan jari, tidak ada teks yang tertutup. */}
            <div className={`flex-1 ${NAV_SCROLL}`}>
              {isOwner && <div className="px-1 -mt-2 mb-1"><DashboardSwitcher user={user} onPick={() => setDrawer(false)} /></div>}
              {navList}
            </div>
            {footer}
          </div>
        </div>
      )}
      {/* Sidebar 256px (audit menu 1 Jan 2027: 240px memotong label seperti "Operasional proyek"). */}
      <main className="lg:pl-[280px]">
        <div className="hidden lg:flex max-w-6xl mx-auto px-8 pt-6 justify-end items-center gap-3">
          {user.status === "active" && user.role !== "buyer" && <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#007A0C]"><ShieldCheck className="w-4 h-4" /> Terverifikasi</span>}
        </div>
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 lg:pt-2 pb-10">
          {me && <InvitationBanner api={userApi} me={me} onDone={() => { devco.reload(); refresh(); }} />}
          {/* Pilar 3 Fase 3: tombol di halaman lama ikut izin peran anggota tim. */}
          <DevAccess.Provider value={isMember ? me.permissions || [] : null}>{body}</DevAccess.Provider>
        </div>
      </main>
    </div>
  );
}

// Daftar menu sidebar (desktop) dan drawer (HP): bisa digeser tanpa scrollbar yang terlihat, tepi bawah memudar.
const NAV_SCROLL =
  "overflow-y-auto overscroll-contain pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_bottom,#000_calc(100%-28px),transparent)]";

export default function DashboardPage() {
  const { user, loading, refresh, logout } = useAuth();
  if (loading)
    return (
      <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center"><Loader2 className="w-8 h-8 text-[#001DF3] animate-spin" /></div>
    );
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`} replace />;
  return (
    <ToastProvider>
      {/* key = peran aktif: saat owner pindah peran di tempat (tanpa muat ulang), dashboard peran baru mulai bersih. */}
      <Dashboard key={user.role} user={user} refresh={refresh} logout={logout} />
    </ToastProvider>
  );
}
