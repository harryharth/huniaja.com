import React, { useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { adminApi } from "../adminApi";
import { Badge, Button, Empty, Loading, PageHeader, Panel, TextArea, useNotify } from "./ui";
import { useFetch } from "../../../components/market/Sections";
import { errText, fmtDateTime } from "../../../lib/market";
import HjSelect from "../../../components/HjSelect";

/* Laporan listing dari pengunjung/pembeli dan pemeriksaan listing ganda.
   Laporan: Baru → Diperiksa → Ditindaklanjuti / Ditolak (tindak lanjut wajib diisi saat menutup).
   Pelapor yang punya akun mendapat notifikasi hasilnya. */

const TONE = { open: "red", reviewing: "amber", resolved: "green", dismissed: "slate" };
const LABEL = { open: "Baru", reviewing: "Diperiksa", resolved: "Ditindaklanjuti", dismissed: "Ditolak" };

function ReportRow({ r, reload }) {
  const notify = useNotify();
  const [closing, setClosing] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const act = async (status, resolution = "") => {
    setBusy(true);
    try {
      await adminApi.patch(`/admin/listing-reports/${r.id}`, { status, resolution });
      notify(status === "reviewing" ? "Laporan ditandai sedang diperiksa." : "Laporan ditutup.");
      setClosing("");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const open = r.status === "open" || r.status === "reviewing";
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-[220px]">
          <p className="font-bold text-[#101828]">
            <a href={r.item_url} target="_blank" rel="noopener noreferrer" className="hover:text-[#001DF3] inline-flex items-center gap-1">
              {r.item_title} <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </p>
          <p className="text-[13px] text-slate-700 mt-0.5"><b>{r.reason_label}</b>{r.note ? `: ${r.note}` : ""}</p>
          <p className="text-[12px] text-slate-500 mt-1">
            {r.reporter_name || r.reporter_email || "Pengunjung tanpa akun"} · {fmtDateTime(r.created_at)}
            {r.item_kind === "project" ? " · proyek developer" : " · listing Huniaja"}
          </p>
          {r.resolution && <p className="text-[12.5px] text-slate-600 mt-1">Tindak lanjut: {r.resolution}{r.handled_by ? ` (${r.handled_by})` : ""}</p>}
        </div>
        <Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge>
        {open && !closing && (
          <div className="flex flex-wrap gap-2">
            {r.status === "open" && <Button size="sm" variant="outline" loading={busy} onClick={() => act("reviewing")}>Periksa</Button>}
            <Button size="sm" onClick={() => setClosing("resolved")}>Tindaklanjuti</Button>
            <Button size="sm" variant="ghost" onClick={() => setClosing("dismissed")}>Tolak</Button>
          </div>
        )}
      </div>
      {closing && (
        <div className="mt-3 rounded-2xl bg-slate-50 p-3 space-y-2">
          <TextArea rows={2} value={note} onChange={setNote} placeholder={closing === "resolved" ? "Apa yang sudah dilakukan? Contoh: harga dikoreksi developer, listing ditangguhkan." : "Alasan laporan ditolak"} />
          <div className="flex gap-2">
            <Button size="sm" loading={busy} disabled={note.trim().length < 5} onClick={() => act(closing, note.trim())}>
              {closing === "resolved" ? "Simpan tindak lanjut" : "Tolak laporan"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setClosing("")}>Batal</Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function ListingReportsSection() {
  const [status, setStatus] = useState("open");
  const { data, reload } = useFetch(adminApi, `/admin/listing-reports${status ? `?status=${status}` : ""}`);
  const counts = (data && data.counts) || {};
  return (
    <div>
      <PageHeader
        title="Laporan listing"
        desc="Laporan dari pengunjung tentang listing yang terjual, harganya salah, atau mencurigakan. Untuk menangguhkan proyek, buka menu Proyek developer."
        actions={
          <HjSelect icon="filter_list" aria-label="Status laporan" value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 rounded-full border border-slate-300 bg-white px-3 text-[14px] font-semibold">
            <option value="open">Baru ({counts.open || 0})</option>
            <option value="reviewing">Diperiksa ({counts.reviewing || 0})</option>
            <option value="resolved">Ditindaklanjuti ({counts.resolved || 0})</option>
            <option value="dismissed">Ditolak ({counts.dismissed || 0})</option>
            <option value="">Semua</option>
          </HjSelect>
        }
      />
      <Panel>
        {data === null ? <Loading /> : data.items.length === 0 ? (
          <Empty title="Tidak ada laporan" desc={status === "open" ? "Belum ada laporan baru dari pengunjung." : "Tidak ada laporan dengan status ini."} />
        ) : (
          <ul className="-my-2 divide-y divide-slate-100">
            {data.items.map((r) => <ReportRow key={r.id} r={r} reload={reload} />)}
          </ul>
        )}
      </Panel>
    </div>
  );
}

const VERIFY = { verified: ["Tayang", "green"], pending: ["Menunggu", "amber"], rejected: ["Ditolak", "red"], suspended: ["Ditangguhkan", "red"] };

export function DuplicatesSection() {
  const { data, reload } = useFetch(adminApi, "/admin/duplicates");
  return (
    <div>
      <PageHeader
        title="Listing ganda"
        desc="Proyek dan listing dengan nama dan kota yang sama, atau titik peta dan kategori yang sama. Periksa lalu tolak atau gabungkan yang ganda di menu Proyek developer atau Properti."
        actions={<Button size="sm" variant="outline" icon={RefreshCw} onClick={reload}>Periksa ulang</Button>}
      />
      {data === null ? <Loading /> : data.length === 0 ? (
        <Panel><Empty title="Tidak ada listing ganda" desc="Semua proyek dan listing punya nama dan lokasi yang berbeda." /></Panel>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600"><b className="text-[#101828]">{data.length}</b> kelompok kemungkinan listing ganda.</p>
          {data.map((g) => (
            <Panel key={g.key} title={g.items[0].reasons.join(", ")}>
              <ul className="-my-2 divide-y divide-slate-100">
                {g.items.map((i) => {
                  const v = VERIFY[i.verification];
                  return (
                    <li key={i.id} className="py-3 flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[200px]">
                        <a href={i.url} target="_blank" rel="noopener noreferrer" className="font-bold text-[#101828] hover:text-[#001DF3]">{i.name}</a>
                        <p className="text-[12px] text-slate-500">
                          {i.kind === "project" ? "Proyek developer" : "Listing Huniaja"} · {i.by || "-"} · {i.city || "kota belum diisi"} · dibuat {fmtDateTime(i.created_at)}
                        </p>
                      </div>
                      {v ? <Badge tone={v[1]}>{v[0]}</Badge> : <Badge tone={i.status === "published" ? "green" : "slate"}>{i.status === "published" ? "Tayang" : i.status || "-"}</Badge>}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
