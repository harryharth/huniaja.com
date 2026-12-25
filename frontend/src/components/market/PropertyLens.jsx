import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, ImagePlus, Eye, Sparkles, Database, HelpCircle, ExternalLink, MessageSquare, Bookmark, Trash2, RotateCcw, ShieldCheck, AlertTriangle } from "lucide-react";
import { userApi, errText, fileUrl, fmtDateTime, fmtDate } from "../../lib/market";
import { Badge, Button, Empty, Loading, PageHeader, Panel, Field, TextInput, TextArea, Select, Toggle, useNotify } from "../../pages/admin/dashboard/ui";

/* Huniaja Property Lens, tahap 1. Hanya di dashboard (wajib login), tidak ada menu publik.
   Pengguna: unggah atau potret bangunan -> laporan A (analisis foto) dan B (listing Huniaja yang mirip).
   Admin: Property Lens Monitoring (status fitur, sakelar AI, batas, daftar permintaan). */

const ROLE_DESC = {
  buyer: "Unggah atau potret rumah, lalu lihat listing Huniaja dengan desain yang mirip.",
  agent: "Kenali karakter bangunan dari foto dan temukan listing Huniaja yang mirip untuk calon pembeli Anda.",
  developer: "Bandingkan desain bangunan dari foto dengan proyek dan listing lain yang tayang di Huniaja.",
};
const TIPS = [
  "Foto tampak depan bangunan secara utuh, dari seberang jalan bila bisa.",
  "Ambil di siang hari, jangan buram dan jangan terlalu dekat.",
  "Satu bangunan per foto.",
  "Hindari orang dan plat nomor kendaraan di dalam foto.",
];
const TONE = {
  seen: "border-[#001DF3]/20 bg-[#001DF3]/[0.04]",
  ai: "border-amber-200 bg-amber-50/60",
  db: "border-[#00B512]/25 bg-[#00B512]/[0.04]",
  unknown: "border-slate-200 bg-slate-50",
};
const catLabel = (s) => String(s || "").replace(/[-_]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());

// Re-encode the photo in the browser: max 1600 px, JPEG. This also removes EXIF data such as GPS location.
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error("decode"));
      i.src = url;
    });
    const max = 1600;
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
    if (!blob) throw new Error("encode");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Block({ tone, icon: Icon, title, note, children }) {
  return (
    <div className={`rounded-[18px] border p-4 md:p-5 ${TONE[tone]}`}>
      <div className="flex items-center gap-2">
        <Icon className="w-[18px] h-[18px] text-slate-700" />
        <h3 className="font-extrabold text-[15px] text-[#101828]">{title}</h3>
      </div>
      {note && <p className="mt-1 text-[12.5px] text-slate-500">{note}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

function Pairs({ items }) {
  if (!items || !items.length) return <p className="text-sm text-slate-500">-</p>;
  return (
    <dl className="grid sm:grid-cols-2 gap-x-5 gap-y-2">
      {items.map((x, i) => (
        <div key={i} className="text-sm">
          <dt className="text-[12px] font-semibold text-slate-500">{x.label}</dt>
          <dd className="text-[#101828]">{x.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function MatchCard({ m }) {
  return (
    <div className="bg-white rounded-[16px] border border-slate-200 overflow-hidden flex flex-col sm:flex-row">
      <div className="sm:w-48 shrink-0 bg-slate-100 aspect-[16/10] sm:aspect-auto">
        {m.image && <img src={fileUrl(m.image)} alt={m.title} className="w-full h-full object-cover" loading="lazy" />}
      </div>
      <div className="p-4 flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={m.similarity >= 75 ? "green" : m.similarity >= 55 ? "blue" : "slate"}>{m.similarity_label} ({m.similarity}%)</Badge>
          <Badge>{m.source_label}</Badge>
        </div>
        <p className="mt-2 font-bold text-[#101828] truncate">{m.title}</p>
        <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
          <div className="h-full bg-[#00B512]" style={{ width: `${m.similarity}%` }} />
        </div>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
          <div><dt className="text-slate-500">Lokasi</dt><dd className="text-slate-800">{m.location || "-"}</dd></div>
          <div><dt className="text-slate-500">Harga listing</dt><dd className="text-slate-800">{m.price_label || "Belum dicantumkan"}</dd></div>
          <div><dt className="text-slate-500">Status</dt><dd className="text-slate-800">{m.status_label}</dd></div>
          <div><dt className="text-slate-500">Diperbarui</dt><dd className="text-slate-800">{m.updated_at ? fmtDate(m.updated_at) : "-"}</dd></div>
        </dl>
        {m.reason && <p className="mt-2 text-[12.5px] text-slate-500">Alasan kemiripan: {m.reason}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to={m.url} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#001DF3] text-white text-[13px] font-bold">
            <ExternalLink className="w-4 h-4" /> Buka listing
          </Link>
          <Link to={`${m.url}#minta-info`} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-slate-300 text-slate-700 text-[13px] font-bold bg-white">
            <MessageSquare className="w-4 h-4" /> Minta informasi
          </Link>
        </div>
      </div>
    </div>
  );
}

function Report({ row, onSave, onDelete, onNew, busy }) {
  const r = row.report;
  if (!r) return <Panel><p className="text-sm text-slate-500">{row.error || "Hasil belum tersedia."}</p></Panel>;
  return (
    <div className="space-y-4">
      <Panel
        title="Laporan Property Lens"
        desc={`${fmtDateTime(row.created_at)}${row.kawasan ? ` · Kawasan: ${row.kawasan}` : ""}`}
      >
        {!r.photo_ok && (
          <div className="mb-4 rounded-[14px] bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900 flex gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {r.photo_issue || "Foto kurang jelas untuk dianalisis."} Coba foto lain dengan petunjuk di atas.
          </div>
        )}
        {r.summary && <p className="text-[15px] text-slate-700">{r.summary}</p>}
        {r.people_or_plates && <p className="mt-2 text-[12.5px] text-slate-500">Foto memperlihatkan orang atau plat nomor, jadi foto langsung dihapus setelah dianalisis.</p>}
        <div className="mt-4 flex flex-wrap gap-2 text-[12px] font-semibold">
          <span className="px-2.5 py-1 rounded-full bg-[#001DF3]/10 text-[#001DF3]">Terlihat di foto</span>
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">Perkiraan AI</span>
          <span className="px-2.5 py-1 rounded-full bg-[#00B512]/10 text-[#007A0C]">Dari database Huniaja</span>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">Belum diketahui</span>
        </div>
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
          {!row.saved && <Button size="sm" variant="outline" icon={Bookmark} loading={busy === "save"} onClick={onSave}>Simpan hasil</Button>}
          {row.saved && <Badge tone="green">Tersimpan</Badge>}
          <Button size="sm" variant="danger" icon={Trash2} loading={busy === "del"} onClick={onDelete}>Hapus</Button>
          <Button size="sm" variant="ghost" icon={RotateCcw} onClick={onNew}>Foto lain</Button>
        </div>
      </Panel>

      <h2 className="text-[17px] font-extrabold text-[#101828] pt-1">A. Analisis foto</h2>
      <div className="grid lg:grid-cols-2 gap-4">
        <Block tone="seen" icon={Eye} title="Terlihat di foto" note="Hanya hal yang tampak langsung di foto.">
          <Pairs items={r.seen} />
        </Block>
        <Block tone="ai" icon={Sparkles} title="Perkiraan AI" note={r.estimates_note}>
          {r.estimates.length ? (
            <ul className="space-y-2">
              {r.estimates.map((x, i) => (
                <li key={i} className="text-sm flex items-start justify-between gap-3">
                  <span><span className="text-slate-500">{x.label}: </span>{x.value}</span>
                  <Badge tone="amber">Keyakinan {x.confidence}</Badge>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-600">{r.estimates_note}</p>}
        </Block>
      </div>
      <Block tone="unknown" icon={HelpCircle} title="Belum diketahui" note="Tidak bisa dipastikan dari foto. Cek langsung ke developer atau pemilik, dan dokumen resminya.">
        <ul className="grid sm:grid-cols-2 gap-x-5 gap-y-1 text-sm text-slate-700 list-disc pl-5">
          {r.unknown.map((x) => <li key={x}>{x}</li>)}
        </ul>
      </Block>

      <h2 className="text-[17px] font-extrabold text-[#101828] pt-1">B. Listing Huniaja yang mirip</h2>
      <Block tone="db" icon={Database} title="Dari database Huniaja" note={r.database_note}>
        {r.database.length ? <div className="space-y-3">{r.database.map((m) => <MatchCard key={m.id} m={m} />)}</div> : <p className="text-sm text-slate-600">{r.database_note}</p>}
      </Block>
      <p className="text-[12px] text-slate-500">
        Property Lens adalah alat bantu visual, bukan penilaian (appraisal), dan bukan bukti kepemilikan atau legalitas. Desain yang mirip tidak berarti rumah yang sama. Harga yang tampil adalah harga listing, bukan harga transaksi.
      </p>
    </div>
  );
}

export function PropertyLens() {
  const notify = useNotify();
  const [st, setSt] = useState(null);
  const [history, setHistory] = useState([]);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [kawasan, setKawasan] = useState("");
  const [kategori, setKategori] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [row, setRow] = useState(null);
  const pick = useRef(null);
  const cam = useRef(null);

  const load = useCallback(async () => {
    try {
      const { data } = await userApi.get("/lens/status");
      setSt(data);
      if (data && data.visible) setHistory((await userApi.get("/lens/requests")).data || []);
    } catch (e) {
      setSt({ visible: false, error: errText(e) });
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const choose = (f) => {
    setErr("");
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setErr("Gunakan foto JPG, JPEG, PNG, atau WEBP.");
    if (f.size > 20 * 1024 * 1024) return setErr("Foto terlalu besar (maksimal 20 MB sebelum diperkecil).");
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setRow(null);
  };

  const run = async () => {
    setErr("");
    setBusy("run");
    try {
      let blob;
      try {
        blob = await shrink(file);
      } catch (_) {
        throw new Error("Foto tidak bisa dibaca. Gunakan JPG, PNG, atau WEBP.");
      }
      const fd = new FormData();
      fd.append("file", blob, "foto.jpg");
      const q = new URLSearchParams({ consent: "1", kawasan: kawasan.trim(), kategori });
      const { data } = await userApi.post(`/lens/analyze?${q.toString()}`, fd);
      setRow(data);
      window.scrollTo(0, 0);
      load();
    } catch (e) {
      setErr(e.response ? errText(e, "Analisis gagal. Coba lagi.") : e.message);
      load();
    } finally {
      setBusy("");
    }
  };

  const save = async () => {
    setBusy("save");
    try {
      await userApi.post(`/lens/requests/${row.id}/save`);
      setRow({ ...row, saved: true });
      notify("Hasil disimpan");
      load();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const remove = async () => {
    if (!window.confirm("Hapus hasil ini beserta fotonya?")) return;
    setBusy("del");
    try {
      await userApi.delete(`/lens/requests/${row.id}`);
      setRow(null);
      notify("Hasil dihapus");
      load();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const reset = () => {
    setRow(null);
    setFile(null);
    setPreview("");
    setErr("");
  };

  if (!st) return <Loading />;
  if (!st.visible) {
    return <Panel><Empty title="Fitur belum tersedia" desc="Property Lens masih dalam pengujian internal dan belum dibuka untuk akun Anda." /></Panel>;
  }
  const left = st.limit ? st.limit.left : 0;
  const can = file && consent && st.ai_ready && !st.paused && left > 0 && !busy;

  return (
    <div className="space-y-5">
      <PageHeader title={st.menu_label} desc={ROLE_DESC[st.role]} actions={<Badge tone="amber">{st.status_label}</Badge>} />

      {st.paused && <Panel><p className="text-sm text-amber-800">Property Lens sedang dihentikan sementara oleh admin. Hasil lama tetap bisa dibuka.</p></Panel>}
      {!st.paused && !st.ai_ready && (
        <Panel><p className="text-sm text-amber-800">Analisis AI belum diaktifkan admin. Fitur masih dalam pengujian internal, jadi foto belum bisa dianalisis.</p></Panel>
      )}

      {row ? (
        <Report row={row} busy={busy} onSave={save} onDelete={remove} onNew={reset} />
      ) : (
        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-5">
          <Panel title="Foto bangunan" desc="JPG, JPEG, PNG, atau WEBP. Foto diperkecil dan data lokasi (GPS) di dalam file dihapus sebelum dikirim.">
            <div className="rounded-[18px] border-2 border-dashed border-slate-300 bg-slate-50 aspect-[4/3] flex items-center justify-center overflow-hidden">
              {preview ? <img src={preview} alt="Foto yang dipilih" className="w-full h-full object-contain" /> : (
                <div className="text-center px-6">
                  <Camera className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="mt-2 text-sm text-slate-500">Belum ada foto</p>
                </div>
              )}
            </div>
            <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => choose(e.target.files[0])} />
            <input ref={cam} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={(e) => choose(e.target.files[0])} />
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" icon={ImagePlus} onClick={() => pick.current && pick.current.click()}>Pilih foto</Button>
              <Button variant="outline" icon={Camera} onClick={() => cam.current && cam.current.click()}>Ambil dari kamera</Button>
            </div>
            <div className="mt-5">
              <p className="text-[13px] font-semibold text-slate-700">Petunjuk foto</p>
              <ul className="mt-1.5 space-y-1 text-[13px] text-slate-600 list-disc pl-5">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          </Panel>

          <div className="space-y-5">
            <Panel title="Pencarian">
              <div className="space-y-4">
                <Field label="Kawasan (opsional)" hint="Listing di kawasan ini dibandingkan lebih dulu. Contoh: Tambun, Bekasi.">
                  <TextInput value={kawasan} onChange={setKawasan} maxLength={120} placeholder="Kecamatan atau kota" />
                </Field>
                <Field label="Jenis properti (opsional)">
                  <Select value={kategori} onChange={setKategori} options={[{ value: "", label: "Semua jenis" }, ...(st.categories || []).map((c) => ({ value: c.slug, label: catLabel(c.slug) }))]} />
                </Field>
                <label className="flex gap-3 items-start text-[13px] text-slate-700 cursor-pointer">
                  <input type="checkbox" className="mt-0.5 w-4 h-4 accent-[#001DF3]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                  <span>
                    Saya setuju foto ini diproses oleh AI (Claude dari Anthropic) untuk analisis visual. Foto disimpan terenkripsi paling lama {st.retention_days} hari lalu dihapus otomatis, dan langsung dihapus bila memperlihatkan wajah atau plat nomor. Saya hanya mengunggah foto yang saya ambil sendiri atau boleh saya gunakan.
                  </span>
                </label>
                {err && <p className="text-sm text-red-600">{err}</p>}
                <Button className="w-full" icon={ShieldCheck} disabled={!can} loading={busy === "run"} onClick={run}>
                  {busy === "run" ? "Menganalisis foto..." : "Analisis foto"}
                </Button>
                <p className="text-[12px] text-slate-500 text-center">Sisa kuota hari ini: {left} dari {st.limit ? st.limit.per_day : 0} analisis</p>
              </div>
            </Panel>

            <Panel title="Hasil sebelumnya">
              {history.length ? (
                <ul className="divide-y divide-slate-100">
                  {history.map((h) => (
                    <li key={h.id}>
                      <button type="button" disabled={!h.report} onClick={() => setRow(h)} className="w-full py-2.5 flex items-center justify-between gap-3 text-left disabled:opacity-60">
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-slate-800 truncate">{h.kawasan || "Tanpa kawasan"}</span>
                          <span className="block text-[12px] text-slate-500">{fmtDateTime(h.created_at)}</span>
                        </span>
                        {h.saved ? <Badge tone="green">Tersimpan</Badge> : h.status === "done" ? <Badge tone="blue">Selesai</Badge> : <Badge tone="red">Gagal</Badge>}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-500">Belum ada analisis.</p>}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------- admin
const STATUS_TONE = { development: "slate", internal_testing: "amber", beta: "blue", active: "green", paused: "red" };
const usd = (n) => "US$ " + (Number(n) || 0).toFixed(4);

export function PropertyLensAdmin({ api, isSuper }) {
  const notify = useNotify();
  const [d, setD] = useState(null);
  const [form, setForm] = useState(null);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/lens");
      setD(data);
      setForm({ ...data.settings, testers: (data.settings.testers || []).join("\n") });
      setErr("");
    } catch (e) {
      setErr(e.response && e.response.status === 404 ? "Server belum memuat modul Property Lens. Paket API api-lens1 belum diunggah." : errText(e));
    }
  }, [api]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const keys = ["status", "ai_enabled", "model", "testers", "daily_limit_user", "daily_limit_total", "monthly_budget_usd", "retention_days", "result_days", "max_candidates"];
      const body = Object.fromEntries(keys.map((k) => [k, form[k]]));
      for (const k of ["daily_limit_user", "daily_limit_total", "monthly_budget_usd", "retention_days", "result_days", "max_candidates"]) body[k] = Number(body[k]);
      await api.put("/admin/lens/settings", body);
      notify("Pengaturan Property Lens disimpan");
      load();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setSaving(false);
    }
  };

  if (err) return <div><PageHeader title="Property Lens Monitoring" /><Panel><p className="text-sm text-amber-800">{err}</p></Panel></div>;
  if (!d || !form) return <Loading />;
  const s = d.settings;
  const set = (k) => (v) => setForm({ ...form, [k]: v });
  const num = (k, label, hint) => (
    <Field label={label} hint={hint}><TextInput type="number" value={form[k]} onChange={set(k)} disabled={!isSuper} /></Field>
  );
  const statusLabel = (k) => (d.statuses.find((x) => x.key === k) || {}).label || k;

  return (
    <div className="space-y-5">
      <PageHeader title="Property Lens Monitoring" desc="Analisis foto properti untuk pembeli, mitra, dan developer yang sudah login. Tidak ada menu publik." actions={<Badge tone={STATUS_TONE[s.status]}>{statusLabel(s.status)}</Badge>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ["Analisis AI", d.ai_ready ? "Aktif" : "Mati", s.ai_enabled && !d.configured.anthropic_api_key ? "Kunci API belum ada di server" : s.ai_enabled ? "" : "Menunggu persetujuan biaya owner"],
          ["Permintaan hari ini", `${d.today.requests} / ${d.today.limit}`, "Batas total per hari"],
          ["Biaya bulan ini", usd(d.month.cost_usd), `Anggaran ${usd(d.month.budget_usd)}`],
          ["Selesai / gagal", `${d.counts.done} / ${d.counts.failed}`, "Dari 200 permintaan terakhir"],
        ].map(([label, value, note]) => (
          <div key={label} className="bg-white rounded-[20px] border border-slate-200/80 p-4">
            <p className="text-[13px] font-semibold text-slate-500">{label}</p>
            <p className="mt-1 text-[22px] font-extrabold text-[#101828]">{value}</p>
            {note && <p className="text-[12px] text-slate-500">{note}</p>}
          </div>
        ))}
      </div>

      {!d.configured.encryption && <Panel><p className="text-sm text-amber-800">DOC_ENCRYPTION_KEY belum diisi di server, jadi foto disimpan tanpa enkripsi. Isi kunci itu di Hostinger sebelum fitur dibuka untuk pengguna.</p></Panel>}

      <Panel title="Pengaturan" desc={isSuper ? `Terakhir diubah ${s.updated_at ? fmtDateTime(s.updated_at) : "-"}${s.updated_by ? " oleh " + s.updated_by : ""}` : "Hanya super admin yang bisa mengubah pengaturan."}>
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Status fitur" hint="Development: tersembunyi. Internal Testing dan Paused: hanya penguji. Beta dan Active: semua pembeli, mitra, dan developer yang login.">
            <Select value={form.status} onChange={set("status")} options={d.statuses.map((x) => ({ value: x.key, label: x.label }))} />
          </Field>
          <Field label="Model AI" hint={d.models.map((m) => `${m.label}: US$${m.input_usd_per_mtok}/US$${m.output_usd_per_mtok} per 1 juta token masuk/keluar`).join(". ")}>
            <Select value={form.model} onChange={set("model")} options={d.models.map((m) => ({ value: m.key, label: m.label }))} />
          </Field>
          <div className="md:col-span-2">
            <Toggle checked={form.ai_enabled} onChange={isSuper ? set("ai_enabled") : () => {}} label="Analisis AI menyala" />
            <p className="mt-1 text-[12px] text-amber-700">Nyalakan hanya setelah owner menyetujui perkiraan biaya. Tanpa ANTHROPIC_API_KEY di server, AI tetap mati.</p>
          </div>
          <Field label="Penguji (Internal Testing)" hint="Satu email atau ID pengguna per baris." className="md:col-span-2">
            <TextArea value={form.testers} onChange={set("testers")} rows={3} disabled={!isSuper} />
          </Field>
          {num("daily_limit_user", "Batas per pengguna per hari")}
          {num("daily_limit_total", "Batas total per hari")}
          {num("monthly_budget_usd", "Anggaran bulanan (US$)", "Analisis berhenti bila perkiraan biaya bulan ini mencapai angka ini. 0 = tanpa batas.")}
          {num("max_candidates", "Listing pembanding per foto", "0 sampai 8. Makin banyak, makin mahal.")}
          {num("retention_days", "Simpan foto (hari)", "0 = foto tidak disimpan sama sekali.")}
          {num("result_days", "Simpan hasil yang tidak disimpan pengguna (hari)")}
        </div>
        {isSuper && <div className="mt-5"><Button loading={saving} onClick={save}>Simpan pengaturan</Button></div>}
      </Panel>

      <Panel title="Daftar permintaan" desc="Tanpa foto dan tanpa isi laporan, supaya privasi pengguna terjaga.">
        {d.requests.length ? (
          <div className="overflow-x-auto -mx-5 md:-mx-6">
            <table className="w-full text-[13px] min-w-[860px]">
              <thead className="text-left text-slate-500">
                <tr>{["Waktu", "Pengguna", "Status", "Kawasan", "Pembanding", "Mirip", "Biaya", "Foto"].map((h) => <th key={h} className="px-5 py-2 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.requests.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-2 whitespace-nowrap">{fmtDateTime(r.created_at)}</td>
                    <td className="px-5 py-2">{r.user_name} <span className="text-slate-400">({r.role})</span></td>
                    <td className="px-5 py-2">
                      <Badge tone={r.status === "done" ? "green" : r.status === "failed" ? "red" : "amber"}>{r.status === "done" ? "Selesai" : r.status === "failed" ? "Gagal" : "Diproses"}</Badge>
                      {r.error && <span className="block text-[12px] text-slate-500 mt-0.5">{r.error}</span>}
                    </td>
                    <td className="px-5 py-2">{r.kawasan || "-"}</td>
                    <td className="px-5 py-2">{r.candidates}</td>
                    <td className="px-5 py-2">{r.matches ? `${r.matches} (maks ${r.top_similarity}%)` : "0"}</td>
                    <td className="px-5 py-2 whitespace-nowrap">{usd(r.cost_usd)}</td>
                    <td className="px-5 py-2 text-slate-500">{r.photo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="Belum ada permintaan" desc="Permintaan analisis dari pengguna akan tampil di sini." />}
      </Panel>
    </div>
  );
}

export default PropertyLens;
