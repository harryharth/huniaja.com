import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {
  LayoutDashboard,
  Home,
  Inbox,
  Newspaper,
  GalleryHorizontalEnd,
  FileText,
  Settings,
  Users,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Plus,
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  UserCheck,
  Building2,
  Tags,
  ArrowLeftRight,
  Wallet,
  Receipt,
  LifeBuoy,
  BarChart3,
  ScrollText,
  HeartPulse,
  MessagesSquare,
  Timer,
  Activity,
  Bell,
  Flag,
  CopyCheck,
  GraduationCap,
  FileSignature,
  CalendarClock,
} from "lucide-react";
import { PartnershipAdmin } from "../../components/market/Partnership";
import { adminApi, getToken, clearToken } from "./adminApi";
import { useAuth } from "../../context/AuthContext";
import AcademyAdmin from "./dashboard/AcademyAdmin";
import { LOGO_BLUE } from "../../mock";
import { ToastProvider, Badge, Button, Loading, PageHeader, Panel } from "./dashboard/ui";
import { ContentEditor, PropertiesCtx } from "./dashboard/ContentEditor";
import { PAGES, SETTINGS, BANNER } from "./dashboard/schema";
import PropertiesSection from "./dashboard/PropertiesSection";
import SubmissionsSection, { STATUS, TYPE_LABEL, fmtDate, nameOf } from "./dashboard/SubmissionsSection";
import ArticlesSection from "./dashboard/ArticlesSection";
import AccountSection from "./dashboard/AccountSection";
import { UsersSection, AnalyticsSection, AuditLogSection } from "./dashboard/MarketAdmin";
import { TransactionHealthSection, AutomationSection, SystemHealthSection, CommunicationsSection, DeliveriesPanel } from "./dashboard/OpsAdmin";
import ProjectManager from "../../components/market/ProjectManager";
import { AdminFlexiPay } from "../../components/market/FlexiPay";
import CategoriesSection from "./dashboard/CategoriesSection";
import { ListingReportsSection, DuplicatesSection } from "./dashboard/ListingReportsSection";
import { FinanceSection } from "../../components/market/Finance";
import { ContractTemplates, RetentionPanel } from "../../components/market/LegalCenter";
import { TransactionsSection, CommissionsSection, ComplaintsSection, NotificationsSection, useUnread, BellButton } from "../../components/market/Sections";

/* Dashboard admin Huniaja. Menu disimpan di alamat (?menu=...) supaya tetap di tempat saat halaman dimuat ulang. */

// Menu items without a group stay on top; grouped items fold into a dropdown per group.
const NAV = [
  { id: "home", label: "Ringkasan", Icon: LayoutDashboard },
  { id: "notifications", label: "Notifikasi", Icon: Bell },
  // Customer Care (Live Desk) punya halaman sendiri di /admin/live-desk
  { id: "livedesk", label: "Customer Care", Icon: MessagesSquare, link: "/admin/live-desk" },
  { id: "users", label: "Pengguna & verifikasi", Icon: UserCheck, group: "marketplace" },
  { id: "projects", label: "Proyek developer", Icon: Building2, group: "marketplace" },
  { id: "partners", label: "PKS developer", Icon: FileSignature, group: "marketplace" },
  { id: "categories", label: "Kategori properti", Icon: Tags, group: "marketplace" },
  { id: "reports", label: "Laporan listing", Icon: Flag, group: "marketplace" },
  { id: "duplicates", label: "Listing ganda", Icon: CopyCheck, group: "marketplace" },
  { id: "transactions", label: "Transaksi", Icon: ArrowLeftRight, group: "marketplace" },
  { id: "finance", label: "Keuangan & Midtrans", Icon: Receipt, group: "marketplace" },
  { id: "flexipay", label: "Cicilan DP (Flexi-Pay)", Icon: CalendarClock, group: "marketplace" },
  { id: "commissions", label: "Komisi", Icon: Wallet, group: "marketplace" },
  { id: "academy", label: "Mitra Academy & Affiliate", Icon: GraduationCap, group: "marketplace" },
  { id: "contracts", label: "Template kontrak", Icon: FileText, group: "marketplace" },
  { id: "complaints", label: "Pengaduan", Icon: LifeBuoy, group: "marketplace" },
  { id: "analytics", label: "Analitik", Icon: BarChart3, group: "marketplace" },
  { id: "health", label: "Kesehatan transaksi", Icon: HeartPulse, group: "marketplace" },
  { id: "communications", label: "Pusat komunikasi", Icon: MessagesSquare, group: "marketplace" },
  { id: "automation", label: "Otomasi pengingat", Icon: Timer, group: "system" },
  { id: "submissions", label: "Pengajuan", Icon: Inbox, group: "website" },
  { id: "properties", label: "Properti", Icon: Home, group: "website" },
  { id: "banner", label: "Banner beranda", Icon: GalleryHorizontalEnd, group: "website" },
  { id: "articles", label: "Artikel", Icon: Newspaper, group: "website" },
  { id: "content", label: "Konten halaman", Icon: FileText, group: "website" },
  { id: "settings", label: "Pengaturan website", Icon: Settings, group: "system" },
  { id: "audit", label: "Log aktivitas", Icon: ScrollText, group: "system", superOnly: true },
  { id: "system", label: "Kesehatan sistem", Icon: Activity, group: "system", superOnly: true },
  { id: "retention", label: "Retensi dokumen", Icon: ScrollText, group: "system", superOnly: true },
  { id: "account", label: "Akun admin", Icon: Users, group: "system" },
];
const NAV_GROUPS = [
  { key: "marketplace", label: "Marketplace", Icon: Building2 },
  { key: "website", label: "Website", Icon: Newspaper },
  { key: "system", label: "Sistem", Icon: Settings },
];

function useList(path) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await adminApi.get(path);
      setItems(Array.isArray(data) ? data : []);
      setError(false);
    } catch (e) {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    load();
  }, [load]);
  return { items, setItems, loading, error, reload: load };
}

function ServerNotice() {
  return (
    <div className="mb-4 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
      <p>
        Server belum diperbarui, jadi bagian ini belum bisa disimpan. Unggah versi server terbaru di Hostinger, lalu muat ulang
        halaman ini.
      </p>
    </div>
  );
}

function Stat({ label, value, note, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5 shadow-[0_8px_24px_-18px_rgba(16,24,40,0.35)] hover:border-[#001DF3] hover:-translate-y-0.5 transition"
    >
      <p className="text-[13px] font-semibold text-slate-500">{label}</p>
      <p className="mt-2 text-[30px] md:text-[34px] leading-none font-extrabold text-[#101828] tracking-[-0.03em] tabular-nums">{value}</p>
      {note && <p className="mt-2 text-[12px] text-slate-500">{note}</p>}
    </button>
  );
}

function Overview({ me, props, subs, arts, go }) {
  const fresh = subs.items.filter((s) => s.status === "new");
  const published = props.items.filter((p) => p.status === "published").length;
  const views = props.items.reduce((n, p) => n + (Number(p.views) || 0), 0);
  const top = [...props.items].sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0)).slice(0, 5);
  const hour = new Date().getHours();
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";

  return (
    <div>
      <PageHeader
        title={`${greet}${me && me.name ? `, ${me.name}` : ""}`}
        desc={fresh.length ? `Ada ${fresh.length} pengajuan baru yang menunggu dibalas.` : "Semua pengajuan sudah ditangani."}
        actions={
          <>
            <Button variant="outline" icon={Plus} onClick={() => go("properties", { new: "1" })}>
              Properti
            </Button>
            <Button variant="outline" icon={Plus} onClick={() => go("articles", { new: "1" })}>
              Artikel
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Pengajuan baru" value={fresh.length} note={`${subs.items.length} total`} onClick={() => go("submissions")} />
        <Stat label="Properti tayang" value={published} note={`${props.items.length} total`} onClick={() => go("properties")} />
        <Stat label="Properti dilihat" value={views.toLocaleString("id-ID")} note="sejak properti ditambahkan" onClick={() => go("properties")} />
        <Stat
          label="Artikel tayang"
          value={arts.items.filter((a) => a.status === "published").length}
          note={`${arts.items.length} total`}
          onClick={() => go("articles")}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-4 items-start">
        <Panel
          title="Pengajuan terbaru"
          actions={
            <button type="button" onClick={() => go("submissions")} className="text-sm font-semibold text-[#001DF3] hover:underline">
              Lihat semua
            </button>
          }
        >
          {subs.loading ? (
            <Loading />
          ) : subs.items.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada pengajuan dari website.</p>
          ) : (
            <ul className="-my-2 divide-y divide-slate-100">
              {subs.items.slice(0, 6).map((s) => {
                const st = STATUS.find((x) => x.value === s.status) || STATUS[0];
                return (
                  <li key={s.id}>
                    <button type="button" onClick={() => go("submissions")} className="w-full py-2.5 flex items-center gap-3 text-left">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{nameOf(s)}</p>
                        <p className="text-[12px] text-slate-500">
                          {TYPE_LABEL[s.type] || s.type}, {fmtDate(s.created_at)}
                        </p>
                      </div>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Properti paling banyak dilihat">
          {props.loading ? (
            <Loading />
          ) : top.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada properti.</p>
          ) : (
            <ol className="-my-2 divide-y divide-slate-100">
              {top.map((p, i) => (
                <li key={p.id} className="py-2.5 flex items-center gap-3">
                  <span className="w-5 text-[13px] font-bold text-slate-400 tabular-nums">{i + 1}</span>
                  <img src={p.image} alt="" className="w-12 h-9 rounded-lg object-cover bg-slate-100" />
                  <p className="flex-1 min-w-0 text-sm font-semibold text-slate-800 truncate">{p.title}</p>
                  <span className="text-[13px] text-slate-500 tabular-nums">{(Number(p.views) || 0).toLocaleString("id-ID")}×</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <Panel title="Ubah isi website" className="mt-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {[
            ["banner", "Banner beranda", "Slide promo di atas beranda"],
            ["settings", "Nomor WhatsApp & kontak", "Dipakai semua tombol WA"],
            ["content", "Teks halaman", "Tentang Kami, FAQ, KPR, dll."],
            ["content", "Lowongan karir", "Buka atau tutup posisi", { page: "careers" }],
          ].map(([id, t, d, extra]) => (
            <button
              key={t}
              type="button"
              onClick={() => go(id, extra)}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3.5 text-left hover:border-[#001DF3] hover:bg-[#001DF3]/[0.03] transition"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900">{t}</p>
                <p className="text-[12px] text-slate-500">{d}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function ContentPages({ store, setStore, page, setPage, onDirtyChange }) {
  const schema = PAGES.find((p) => p.key === page) || PAGES[0];
  return (
    <div>
      <PageHeader title="Konten halaman" desc="Ubah teks dan foto di setiap halaman. Teks yang dikosongkan kembali ke teks bawaan." />
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-4 items-start">
        <nav className="lg:sticky lg:top-4 flex lg:flex-col gap-1 overflow-x-auto pb-1 -mx-4 px-4 lg:mx-0 lg:px-0 [scrollbar-width:none]">
          {PAGES.map((p) => {
            const on = p.key === schema.key;
            const custom = store[p.key] && store[p.key].data && Object.keys(store[p.key].data).length > 0;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setPage(p.key)}
                className={`shrink-0 lg:w-full h-10 px-4 rounded-full text-left text-sm font-semibold flex items-center gap-2 transition ${
                  on ? "bg-[#101828] text-white" : "bg-white lg:bg-transparent border border-slate-200 lg:border-transparent text-slate-700 hover:bg-white"
                }`}
              >
                <span className="flex-1">{p.label}</span>
                {custom && <span className={`w-1.5 h-1.5 rounded-full ${on ? "bg-[#4ADE80]" : "bg-[#00B512]"}`} title="Sudah diubah" />}
              </button>
            );
          })}
        </nav>
        <div className="min-w-0">
          <ContentEditor key={schema.key} schema={schema} store={store} setStore={setStore} path={schema.path} onDirtyChange={onDirtyChange} />
        </div>
      </div>
    </div>
  );
}

function Dashboard() {
  const navigate = useNavigate();
  // Owner yang masuk dari akun Huniaja-nya tetap punya sesi akun (cookie terpisah dari sesi admin), jadi bisa
  // kembali ke dashboard perannya dengan satu klik tanpa login ulang. Petugas tanpa akun Huniaja tidak melihat tombolnya.
  const { user: account } = useAuth();
  const [params, setParams] = useSearchParams();
  const menu = NAV.some((n) => n.id === params.get("menu") && !n.link) ? params.get("menu") : "home";
  const [drawer, setDrawer] = useState(false);
  // One dropdown open at a time, starting with the group of the open menu.
  const [openGroup, setOpenGroup] = useState(() => (NAV.find((n) => n.id === menu) || {}).group || "");
  useEffect(() => {
    const g = (NAV.find((n) => n.id === menu) || {}).group;
    if (g) setOpenGroup(g);
  }, [menu]);
  const [me, setMe] = useState(null);
  const dirty = useRef(false);
  const setDirty = useCallback((d) => {
    dirty.current = d;
  }, []);

  const props = useList("/admin/properties");
  const subs = useList("/admin/submissions");
  const arts = useList("/admin/articles");
  const [store, setStore] = useState({});
  const [contentState, setContentState] = useState("loading"); // loading | ok | old-server
  const [secWarnings, setSecWarnings] = useState([]);

  useEffect(() => {
    adminApi
      .get("/admin/me")
      .then((r) => {
        setMe(r.data);
        // Akun Customer Care (peran cs) hanya boleh membuka Live Desk
        if (r.data && r.data.role === "cs") window.location.replace("/admin/live-desk");
      })
      .catch(() => {});
    // Peringatan keamanan login: email belum aktif atau kode login admin dimatikan (api/authsec.js).
    adminApi
      .get("/admin/login-security")
      .then((r) => setSecWarnings((r.data && r.data.warnings) || []))
      .catch(() => {});
    adminApi
      .get("/admin/content")
      .then((r) => {
        setStore(r.data || {});
        setContentState("ok");
      })
      .catch((e) => setContentState(e.response && e.response.status === 404 ? "old-server" : "ok"));
  }, []);

  // Membuka form baru langsung dari Ringkasan
  const [startNew, setStartNew] = useState("");
  const go = useCallback(
    (id, extra = {}) => {
      if (dirty.current && !window.confirm("Ada perubahan yang belum disimpan. Tinggalkan halaman ini?")) return;
      dirty.current = false;
      const next = { menu: id };
      if (extra.page) next.page = extra.page;
      if (extra.tx) next.tx = extra.tx;
      if (extra.tab) next.tab = extra.tab;
      setStartNew(extra.new ? id : "");
      setParams(next);
      setDrawer(false);
      window.scrollTo(0, 0);
    },
    [setParams]
  );

  const logout = async () => {
    try {
      await adminApi.post("/admin/logout");
    } catch (e) {
      /* tetap keluar */
    }
    clearToken();
    navigate("/admin/login", { replace: true });
  };

  const newSubs = subs.items.filter((s) => s.status === "new").length;
  const unread = useUnread(adminApi);
  const isSuper = !me || me.role === "super_admin";
  const goLink = (link) => {
    if (link.startsWith("/admin/dashboard")) {
      const u = new URL(link, window.location.origin);
      setParams(Object.fromEntries(u.searchParams.entries()));
      window.scrollTo(0, 0);
    } else if (link.startsWith("/dashboard")) {
      // Links written for users point at a transaction; open it here.
      const u = new URL(link, window.location.origin);
      go("transactions", { tx: u.searchParams.get("tx") || "" });
    } else navigate(link);
  };
  const propsForPicker = useMemo(() => props.items, [props.items]);

  let body;
  if (menu === "home") body = <Overview me={me} props={props} subs={subs} arts={arts} go={go} />;
  else if (menu === "submissions") body = <SubmissionsSection items={subs.items} setItems={subs.setItems} reload={subs.reload} loading={subs.loading} />;
  else if (menu === "properties")
    body = props.loading && !props.items.length ? <Loading /> : <PropertiesSectionWithNew start={startNew === "properties"} {...props} />;
  else if (menu === "articles")
    body = arts.loading && !arts.items.length ? <Loading /> : <ArticlesSectionWithNew start={startNew === "articles"} {...arts} />;
  else if (menu === "banner")
    body = (
      <div key="banner">
        <PageHeader title="Banner beranda" desc="Slide promo besar di bagian atas beranda. Pilih properti, lalu tulis judulnya." />
        {contentState === "old-server" && <ServerNotice />}
        <ContentEditor schema={BANNER} store={store} setStore={setStore} path="/" onDirtyChange={setDirty} />
      </div>
    );
  else if (menu === "content")
    body = (
      <>
        {contentState === "old-server" && <ServerNotice />}
        <ContentPages
          store={store}
          setStore={setStore}
          page={params.get("page") || PAGES[0].key}
          setPage={(p) => {
            if (dirty.current && !window.confirm("Ada perubahan yang belum disimpan. Pindah halaman?")) return;
            dirty.current = false;
            setParams({ menu: "content", page: p });
          }}
          onDirtyChange={setDirty}
        />
      </>
    );
  else if (menu === "settings")
    body = (
      <div key="settings">
        <PageHeader title="Pengaturan" desc="Kontak dan media sosial yang tampil di seluruh website." />
        {contentState === "old-server" && <ServerNotice />}
        <ContentEditor schema={SETTINGS} store={store} setStore={setStore} path="/kontak" onDirtyChange={setDirty} />
      </div>
    );
  else if (menu === "users") body = <UsersSection />;
  else if (menu === "projects") body = <ProjectManager api={adminApi} admin canDelete={isSuper} />;
  else if (menu === "partners") body = <PartnershipAdmin api={adminApi} />;
  else if (menu === "categories") body = <CategoriesSection />;
  else if (menu === "reports") body = <ListingReportsSection />;
  else if (menu === "duplicates") body = <DuplicatesSection />;
  else if (menu === "transactions")
    body = <TransactionsSection api={adminApi} txId={params.get("tx") || ""} tab={params.get("tab") || ""} openTx={(id) => go("transactions", { tx: id })} canDelete={isSuper} title="Semua transaksi" desc="Admin bisa melihat semua transaksi, mengoreksi tahap dengan catatan, dan menangani kendala." />;
  else if (menu === "flexipay") body = <AdminFlexiPay api={adminApi} />;
  else if (menu === "commissions") body = <CommissionsSection api={adminApi} role="admin" />;
  else if (menu === "academy") body = <AcademyAdmin key={params.get("tab") || ""} isSuper={isSuper} initialTab={params.get("tab") || ""} />;
  else if (menu === "finance") body = <FinanceSection api={adminApi} role="admin" openTx={(id) => go("transactions", { tx: id, tab: "bayar" })} />;
  else if (menu === "contracts") body = <ContractTemplates api={adminApi} />;
  else if (menu === "retention") body = isSuper ? <RetentionPanel api={adminApi} /> : <Panel><p className="text-sm text-slate-500">Hanya super admin yang bisa membuka retensi dokumen.</p></Panel>;
  else if (menu === "complaints") body = <ComplaintsSection api={adminApi} admin />;
  else if (menu === "analytics") body = <AnalyticsSection />;
    else if (menu === "health") body = <TransactionHealthSection />;
    else if (menu === "communications") body = <CommunicationsSection />;
    else if (menu === "automation") body = <div className="space-y-4"><AutomationSection isSuper={isSuper} /><DeliveriesPanel /></div>;
    else if (menu === "system") body = isSuper ? <SystemHealthSection /> : <Panel><p className="text-sm text-slate-500">Hanya super admin yang bisa membuka kesehatan sistem.</p></Panel>;
  else if (menu === "notifications") body = <NotificationsSection api={adminApi} go={goLink} />;
  else if (menu === "audit") body = isSuper ? <AuditLogSection /> : <Panel><p className="text-sm text-slate-500">Hanya super admin yang bisa membuka log aktivitas.</p></Panel>;
  else body = <AccountSection />;

  const items = NAV.filter((n) => !n.superOnly || isSuper);
  const countOf = (id) => (id === "submissions" ? newSubs : id === "notifications" ? unread : 0);
  const countTone = (id) => (id === "submissions" ? "bg-[#00B512] text-white" : "bg-red-600 text-white");
  const navItem = (item, child) => {
    const { Icon, id, label } = item;
    const on = id === menu;
    const n = countOf(id);
    return (
      <button
        key={id}
        type="button"
        onClick={() => (item.link ? navigate(item.link) : go(id))}
        aria-current={on ? "page" : undefined}
        className={`w-full ${child ? "h-9 pl-10 pr-3 text-[13px]" : "h-10 px-3.5 text-sm"} rounded-full flex items-center gap-3 font-semibold transition ${
          on ? "bg-[#001DF3] text-white shadow-[0_8px_18px_-10px_rgba(0,29,243,0.8)]" : "text-slate-600 hover:bg-[#001DF3]/[0.06] hover:text-[#101828]"
        }`}
      >
        {!child && <Icon className="w-[18px] h-[18px]" />}
        <span className="flex-1 text-left truncate">{label}</span>
        {n > 0 && (
          <span className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[12px] font-bold flex items-center justify-center ${on ? "bg-white text-[#001DF3]" : countTone(id)}`}>{n}</span>
        )}
      </button>
    );
  };
  const navList = (
    <nav className="space-y-0.5">
      {items.filter((n) => !n.group).map((n) => navItem(n, false))}
      <div className="pt-2 space-y-0.5">
        {NAV_GROUPS.map((g) => {
          const list = items.filter((n) => n.group === g.key);
          const open = openGroup === g.key;
          const hasActive = list.some((n) => n.id === menu);
          const total = list.reduce((s, n) => s + countOf(n.id), 0);
          const GroupIcon = g.Icon;
          return (
            <div key={g.key}>
              <button
                type="button"
                onClick={() => setOpenGroup(open ? "" : g.key)}
                aria-expanded={open}
                className={`w-full h-10 px-3.5 rounded-full flex items-center gap-3 text-sm font-semibold transition hover:bg-slate-100 ${hasActive && !open ? "text-[#001DF3]" : "text-[#101828]"}`}
              >
                <GroupIcon className="w-[18px] h-[18px]" />
                <span className="flex-1 text-left">{g.label}</span>
                {!open && total > 0 && <span className="w-2 h-2 rounded-full bg-red-600" aria-label={`${total} baru`} />}
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
              </button>
              {open && <div className="mt-0.5 mb-1 space-y-0.5">{list.map((n) => navItem(n, true))}</div>}
            </div>
          );
        })}
      </div>
    </nav>
  );

  const footer = (
    <div className="space-y-1 pt-3 border-t border-slate-200">
      {account && (
        <Link to="/dashboard" data-testid="admin-back-dashboard" className="h-10 px-3.5 rounded-full flex items-center gap-3 text-sm font-semibold text-[#001DF3] hover:bg-[#001DF3]/[0.06]">
          <ArrowLeftRight className="w-[18px] h-[18px]" /> Dashboard {account.role === "agent" ? "Mitra" : account.role === "developer" ? "Developer" : "Pembeli"}
        </Link>
      )}
      <a href="/" target="_blank" rel="noopener noreferrer" className="h-10 px-3.5 rounded-full flex items-center gap-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">
        <ExternalLink className="w-[18px] h-[18px]" /> Lihat website
      </a>
      <button type="button" onClick={logout} className="w-full h-10 px-3.5 rounded-full flex items-center gap-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">
        <LogOut className="w-[18px] h-[18px]" /> Keluar
      </button>
      {me && me.email && <p className="px-3 pt-2 text-[12px] text-slate-400 truncate">{me.email}</p>}
    </div>
  );

  return (
    <PropertiesCtx.Provider value={propsForPicker}>
      <div className="min-h-screen bg-[#F5F6FA] text-slate-900">
        {/* Desktop: menu samping */}
        <aside className="hidden lg:flex fixed inset-y-3 left-3 w-60 bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_30px_-20px_rgba(16,24,40,0.4)] flex-col px-3 py-5">
          <Link to="/" className="px-3 mb-6 flex items-center gap-2">
            <img src={LOGO_BLUE} alt="Huniaja" className="h-7 w-auto" />
            <span className="ml-1 mt-0.5 rounded-full bg-[#001DF3]/[0.08] px-2 py-0.5 text-[11px] font-bold text-[#001DF3]">Admin</span>
          </Link>
          <div className="flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{navList}</div>
          {footer}
        </aside>

        {/* Ponsel: bilah atas + laci menu */}
        <header className="lg:hidden sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/70 flex items-center gap-3 px-4 md:px-8">
          <button type="button" onClick={() => setDrawer(true)} aria-label="Buka menu" className="w-10 h-10 rounded-full border border-slate-300 bg-white flex items-center justify-center text-[#101828] hover:border-[#001DF3]">
            <Menu className="w-5 h-5" />
          </button>
          <img src={LOGO_BLUE} alt="Huniaja" className="h-6 w-auto" />
          <span className="ml-auto" />
          <BellButton count={unread} onClick={() => go("notifications")} />
        </header>
        {drawer && (
          <div className="lg:hidden fixed inset-0 z-40">
            <button type="button" aria-label="Tutup menu" className="absolute inset-0 bg-[#0A1033]/45 backdrop-blur-[2px]" onClick={() => setDrawer(false)} />
            <div className="absolute inset-y-2 left-2 w-72 max-w-[85%] bg-white rounded-[24px] shadow-2xl flex flex-col px-3 py-4">
              <div className="flex items-center justify-between px-3 mb-5">
                <img src={LOGO_BLUE} alt="Huniaja" className="h-6 w-auto" />
                <button type="button" onClick={() => setDrawer(false)} aria-label="Tutup menu" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-slate-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{navList}</div>
              {footer}
            </div>
          </div>
        )}

        <main className="lg:pl-[264px]">
          <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-8">
            {secWarnings.length > 0 && (
              <div role="alert" data-testid="admin-security-warning" className="mb-5 rounded-[20px] border border-[#001DF3]/25 border-l-4 border-l-[#001DF3] bg-[#F2F4F7] px-4 py-3 text-[13.5px] text-[#101828] leading-relaxed">
                <p className="font-bold">Keamanan login belum penuh</p>
                {secWarnings.map((w) => <p key={w} className="mt-1">{w}</p>)}
                {isSuper && (
                  <button type="button" onClick={() => go("system")} className="mt-2 min-h-[44px] font-semibold text-[#001DF3] hover:underline">
                    Buka Kesehatan sistem
                  </button>
                )}
              </div>
            )}
            {body}
          </div>
        </main>
      </div>
    </PropertiesCtx.Provider>
  );
}

// Membuka form "tambah" otomatis bila datang dari tombol di Ringkasan
function PropertiesSectionWithNew({ start, ...rest }) {
  return <PropertiesSection key={start ? "new" : "list"} startNew={start} {...rest} />;
}
function ArticlesSectionWithNew({ start, ...rest }) {
  return <ArticlesSection key={start ? "new" : "list"} startNew={start} {...rest} />;
}

export default function AdminDashboardPage() {
  if (!getToken()) return <Navigate to="/admin/login" replace />;
  return (
    <ToastProvider>
      <Dashboard />
    </ToastProvider>
  );
}
