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
  AlertTriangle,
} from "lucide-react";
import { adminApi, getToken, clearToken } from "./adminApi";
import { LOGO_BLUE } from "../../mock";
import { ToastProvider, Badge, Button, Loading, PageHeader, Panel } from "./dashboard/ui";
import { ContentEditor, PropertiesCtx } from "./dashboard/ContentEditor";
import { PAGES, SETTINGS, BANNER } from "./dashboard/schema";
import PropertiesSection from "./dashboard/PropertiesSection";
import SubmissionsSection, { STATUS, TYPE_LABEL, fmtDate, nameOf } from "./dashboard/SubmissionsSection";
import ArticlesSection from "./dashboard/ArticlesSection";
import AccountSection from "./dashboard/AccountSection";

/* Dashboard admin Huniaja. Menu disimpan di alamat (?menu=...) supaya tetap di tempat saat halaman dimuat ulang. */

const NAV = [
  { id: "home", label: "Ringkasan", Icon: LayoutDashboard },
  { id: "submissions", label: "Pengajuan", Icon: Inbox },
  { id: "properties", label: "Properti", Icon: Home },
  { id: "banner", label: "Banner beranda", Icon: GalleryHorizontalEnd },
  { id: "articles", label: "Artikel", Icon: Newspaper },
  { id: "content", label: "Konten halaman", Icon: FileText },
  { id: "settings", label: "Pengaturan", Icon: Settings },
  { id: "account", label: "Akun admin", Icon: Users },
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
    <div className="mb-4 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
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
      className="text-left bg-white rounded-xl border border-slate-200 p-4 md:p-5 hover:border-[#1C3AC6] transition"
    >
      <p className="text-[13px] font-semibold text-slate-500">{label}</p>
      <p className="mt-1 text-[28px] leading-none font-extrabold text-[#0D1650] tabular-nums">{value}</p>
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
            <button type="button" onClick={() => go("submissions")} className="text-sm font-semibold text-[#1C3AC6] hover:underline">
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
                  <img src={p.image} alt="" className="w-12 h-9 rounded object-cover bg-slate-100" />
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
              className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 text-left hover:border-[#1C3AC6] transition"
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
                className={`shrink-0 lg:w-full h-10 px-3 rounded-lg text-left text-sm font-semibold flex items-center gap-2 transition ${
                  on ? "bg-[#0D1650] text-white" : "text-slate-700 hover:bg-white"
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
  const [params, setParams] = useSearchParams();
  const menu = NAV.some((n) => n.id === params.get("menu")) ? params.get("menu") : "home";
  const [drawer, setDrawer] = useState(false);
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

  useEffect(() => {
    adminApi
      .get("/admin/me")
      .then((r) => setMe(r.data))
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
  else body = <AccountSection />;

  const navList = (
    <nav className="space-y-0.5">
      {NAV.map(({ id, label, Icon }) => {
        const on = id === menu;
        return (
          <button
            key={id}
            type="button"
            onClick={() => go(id)}
            aria-current={on ? "page" : undefined}
            className={`w-full h-10 px-3 rounded-lg flex items-center gap-3 text-sm font-semibold transition ${
              on ? "bg-[#1C3AC6] text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon className="w-[18px] h-[18px]" />
            <span className="flex-1 text-left">{label}</span>
            {id === "submissions" && newSubs > 0 && (
              <span className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[12px] font-bold flex items-center justify-center ${on ? "bg-white text-[#1C3AC6]" : "bg-[#00B512] text-white"}`}>
                {newSubs}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="space-y-1 pt-3 border-t border-slate-200">
      <a href="/" target="_blank" rel="noopener noreferrer" className="h-10 px-3 rounded-lg flex items-center gap-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">
        <ExternalLink className="w-[18px] h-[18px]" /> Lihat website
      </a>
      <button type="button" onClick={logout} className="w-full h-10 px-3 rounded-lg flex items-center gap-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">
        <LogOut className="w-[18px] h-[18px]" /> Keluar
      </button>
      {me && me.email && <p className="px-3 pt-2 text-[12px] text-slate-400 truncate">{me.email}</p>}
    </div>
  );

  return (
    <PropertiesCtx.Provider value={propsForPicker}>
      <div className="min-h-screen bg-[#F4F6FB] text-slate-900">
        {/* Desktop: menu samping */}
        <aside className="hidden lg:flex fixed inset-y-0 left-0 w-60 bg-white border-r border-slate-200 flex-col px-3 py-5">
          <Link to="/" className="px-3 mb-6 flex items-center gap-2">
            <img src={LOGO_BLUE} alt="Huniaja" className="h-7 w-auto" />
            <span className="text-[11px] font-bold text-slate-400 mt-1">Admin</span>
          </Link>
          <div className="flex-1 overflow-y-auto">{navList}</div>
          {footer}
        </aside>

        {/* Ponsel: bilah atas + laci menu */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-slate-200 flex items-center gap-3 px-4">
          <button type="button" onClick={() => setDrawer(true)} aria-label="Buka menu" className="w-9 h-9 -ml-1 rounded-lg flex items-center justify-center hover:bg-slate-100">
            <Menu className="w-5 h-5" />
          </button>
          <img src={LOGO_BLUE} alt="Huniaja" className="h-6 w-auto" />
          <span className="ml-auto text-sm font-semibold text-slate-600">{(NAV.find((n) => n.id === menu) || NAV[0]).label}</span>
        </header>
        {drawer && (
          <div className="lg:hidden fixed inset-0 z-40">
            <button type="button" aria-label="Tutup menu" className="absolute inset-0 bg-slate-900/40" onClick={() => setDrawer(false)} />
            <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-white flex flex-col px-3 py-4">
              <div className="flex items-center justify-between px-3 mb-5">
                <img src={LOGO_BLUE} alt="Huniaja" className="h-6 w-auto" />
                <button type="button" onClick={() => setDrawer(false)} aria-label="Tutup menu" className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-slate-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{navList}</div>
              {footer}
            </div>
          </div>
        )}

        <main className="lg:pl-60">
          <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-8">{body}</div>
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
