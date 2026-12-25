import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { X, Send, RotateCcw, MessageCircle, ArrowUpRight } from "lucide-react";
import { WA_NUMBER, WA_URL } from "./ChatWidget";
import { fetchProperties, submitLead } from "../lib/publicApi";
import { articles as ARTICLES } from "../data/articles";
import { useSettings } from "../content/SiteContent";
import { formatRupiahShort, monthlyInstallment, formatRupiah, priceValueOf } from "../lib/format";

/*
  Asisten Huniaja: menyaring calon pembeli/penjual sebelum ke WhatsApp.
  - Semua tombol WhatsApp agen di website dibelokkan ke sini (lihat useWaIntercept).
  - HOT  -> isi nama & nomor -> tersimpan di dashboard (Pengajuan) -> tombol WhatsApp.
  - WARM/COOL -> tetap dibantu di sini (FAQ, rekomendasi rumah, artikel), tanpa WhatsApp.
*/

const STORE = "huniaja_asisten_v1";
const HOT_DAYS = 30;

export function openLeadBot(ctx = {}) {
  window.dispatchEvent(new CustomEvent("huniaja:asisten", { detail: ctx }));
}

const readStore = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE) || "{}") || {};
  } catch (e) {
    return {};
  }
};
const writeStore = (v) => {
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...readStore(), ...v }));
  } catch (e) {
    /* abaikan */
  }
};
const isHot = () => {
  const s = readStore();
  return s.suhu === "HOT" && s.hotAt && Date.now() - s.hotAt < HOT_DAYS * 864e5;
};

/* ------------------------------ pemahaman teks ------------------------------ */
const CITIES = [
  ["Jakarta Selatan", ["jakarta selatan", "jaksel", "jagakarsa", "lenteng"]],
  ["Jakarta Timur", ["jakarta timur", "jaktim", "cibubur jakarta"]],
  ["Jakarta", ["jakarta"]],
  ["Depok", ["depok", "limo", "sawangan", "cinere", "cilodong", "cimanggis", "serua"]],
  ["Bogor", ["bogor", "cibinong", "cileungsi", "cirimekar"]],
  ["Tangerang Selatan", ["tangerang selatan", "tangsel", "serpong", "bsd", "pamulang", "bintaro"]],
  ["Tangerang", ["tangerang"]],
  ["Bekasi", ["bekasi"]],
  ["Cibubur", ["cibubur"]],
];
const findCity = (lo) => {
  for (const [name, keys] of CITIES) if (keys.some((k) => lo.includes(k))) return name;
  return "";
};

// "800 juta", "1,2 M", "800jt", "Rp 750.000.000" -> nilai dalam juta
function parseMoney(text, bareGuess = false) {
  const lo = String(text).toLowerCase().replace(/rp\.?/g, "");
  const full = lo.match(/\d{1,3}(?:\.\d{3}){2,}/);
  if (full) return Math.round(Number(full[0].replace(/\./g, "")) / 1e6);
  const m = lo.match(/(\d+(?:[.,]\d+)?)\s*(miliar|milyar|m\b|jt|juta|rb|ribu)?/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  if (!n) return null;
  const unit = m[2] || "";
  if (/^(miliar|milyar|m)/.test(unit)) return Math.round(n * 1000);
  if (/^(jt|juta)/.test(unit)) return Math.round(n);
  if (/^(rb|ribu)/.test(unit)) return null;
  if (!bareGuess) return null;
  return n <= 20 ? Math.round(n * 1000) : Math.round(n);
}
const budgetLabel = (j) => (j ? formatRupiahShort(j * 1e6) : "Belum tahu");

function parseWaktu(lo) {
  if (/(lihat|belum (tahu|pasti|ada rencana)|santai|iseng|tahun depan|tahun lagi|nanti saja)/.test(lo)) return 12;
  if (/(secepat|segera|bulan ini|minggu ini|sekarang|asap|cepat)/.test(lo)) return 1;
  const m = lo.match(/(\d+)\s*(bulan|bln)/);
  if (m) {
    const n = Number(m[1]);
    return n <= 1 ? 1 : n <= 3 ? 3 : n <= 6 ? 6 : 12;
  }
  if (/(\d+)\s*(tahun|thn)/.test(lo)) return 12;
  if (/bulan depan/.test(lo)) return 3;
  return null;
}
const WAKTU_LABEL = { 1: "Secepatnya (bulan ini)", 3: "1–3 bulan lagi", 6: "3–6 bulan lagi", 12: "Masih lihat-lihat" };

function parseBayar(lo) {
  if (/(cash|tunai|cash keras|lunas)/.test(lo)) return "cash";
  if (/kpr|cicil|kredit/.test(lo)) {
    if (/(belum|nabung|kurang|tidak ada|gak ada|ga ada)/.test(lo)) return "kpr_belum";
    if (/(siap|sudah|ada|aman|cukup)/.test(lo)) return "kpr_siap";
    return "kpr";
  }
  if (/(belum tahu|bingung|terserah)/.test(lo)) return "belum";
  return null;
}
const BAYAR_LABEL = { cash: "Cash / tunai", kpr_siap: "KPR, DP sudah siap", kpr_belum: "KPR, DP belum siap", belum: "Belum tahu" };

const isQuestion = (lo) =>
  /\?$/.test(lo.trim()) || /^(apa|apakah|bagaimana|gimana|berapa|kapan|dimana|di mana|kenapa|mengapa|bisa|boleh|ada)\b/.test(lo.trim());

/* ------------------------------- pengetahuan ------------------------------- */
const KB = [
  {
    k: ["jenis kpr", "kpr syariah", "syariah", "konvensional", "flpp", "subsidi"],
    a: "Ada tiga jalur KPR yang umum: KPR konvensional (bunga bank, biasanya fixed beberapa tahun lalu floating), KPR syariah (cicilan tetap dengan akad jual beli), dan KPR subsidi FLPP untuk penghasilan tertentu dengan DP mulai 1%.",
    t: ["KPR", "Syariah", "Subsidi"],
  },
  {
    k: ["dp", "uang muka", "down payment"],
    a: "Untuk KPR bank umumnya DP 10–20% dari harga rumah. Rumah subsidi bisa mulai 1%. Selain DP, siapkan juga biaya transaksi sekitar 5–8% dari harga (pajak, notaris, provisi).",
    t: ["DP"],
  },
  {
    k: ["dokumen", "syarat kpr", "berkas", "persyaratan"],
    a: "Dokumen KPR yang biasa diminta bank: KTP, KK, NPWP, slip gaji 3 bulan terakhir, rekening koran 3 bulan, dan surat keterangan kerja. Wirausaha diganti dengan izin usaha dan laporan keuangan.",
    t: ["KPR"],
  },
  {
    k: ["pajak", "bphtb", "biaya", "notaris", "ppat", "pph"],
    a: "Biaya yang biasanya ditanggung pembeli: BPHTB 5% × (NJOP − NJOPTKP), biaya akta & balik nama di notaris/PPAT, serta biaya KPR (provisi, appraisal, asuransi). Penjual menanggung PPh final 2,5%. Totalnya kira-kira 5–8% dari harga rumah.",
    t: ["Pajak", "Biaya"],
  },
  {
    k: ["shm", "shgb", "hgb", "sertifikat", "legal", "pbg", "imb", "ajb", "girik"],
    a: "SHM adalah hak milik paling kuat. SHGB berlaku 30 tahun dan bisa diperpanjang atau ditingkatkan ke SHM. Pastikan juga ada PBG (pengganti IMB), dan transaksi dibuat lewat AJB di depan PPAT.",
    t: ["Legal", "Sertifikat", "SHM"],
  },
  {
    k: ["proses", "langkah", "tahapan", "cara beli", "alur"],
    a: "Alur singkatnya: tentukan budget → pilih lokasi & unit → survei → booking → ajukan KPR (atau bayar tunai) → akad/AJB → serah terima kunci. Tim Huniaja mendampingi dari survei sampai serah terima.",
    t: ["Pemula", "Rumah Pertama"],
  },
  {
    k: ["survei", "survey", "lihat langsung", "kunjungan", "lihat lokasi"],
    a: "Survei lokasi gratis dan dijadwalkan oleh tim Huniaja.",
    flow: "beli",
  },
  {
    k: ["titip jual", "jual rumah", "menjual", "titip", "listing rumah saya"],
    a: "Pemilik bisa memasang iklan propertinya sendiri di Huniaja. Huniaja hanya tempat iklan, bukan perantara: tanpa komisi penjualan, dan calon pembeli menghubungi Anda langsung.",
    flow: "jual",
  },
  {
    k: ["jam", "buka", "operasional", "libur"],
    a: "",
    hours: true,
  },
  {
    k: ["nego", "diskon", "promo", "harga bisa kurang"],
    a: "Ruang negosiasi dan promo berbeda tiap unit dan developer. Tim Huniaja bisa mengecek langsung untuk unit yang Anda incar.",
    flow: "beli",
  },
];

function relatedArticles(text, tags = [], n = 2) {
  const lo = text.toLowerCase();
  const words = lo.split(/[^a-z0-9]+/).filter((w) => w.length > 3);
  return ARTICLES.map((a) => {
    const hay = `${a.title} ${(a.tags || []).join(" ")} ${a.category}`.toLowerCase();
    let s = words.reduce((acc, w) => acc + (hay.includes(w) ? 1 : 0), 0);
    s += (a.tags || []).filter((t) => tags.includes(t)).length * 2;
    return { a, s };
  })
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s)
    .slice(0, n)
    .map(({ a }) => ({ label: a.title, to: `/insight/${a.slug}` }));
}

/* ------------------------------ penilaian suhu ------------------------------ */
function scoreBuyer(p) {
  const danaSiap = p.bayar === "cash" || p.bayar === "kpr_siap";
  if (p.waktu <= 3 && p.budget && danaSiap) return "HOT";
  if (p.properti && p.survei && p.waktu <= 6) return "HOT";
  if (p.waktu <= 6) return "WARM";
  return "COOL";
}
function scoreSeller(p) {
  if (p.waktu <= 3 && p.dok === "ya") return "HOT";
  if (p.waktu <= 6) return "WARM";
  return "COOL";
}

/* -------------------------------- pertanyaan -------------------------------- */
const Q = {
  intent: {
    text: "Ada yang bisa saya bantu hari ini?",
    chips: [
      ["Cari rumah untuk dibeli", "beli"],
      ["Jual / pasang iklan properti", "jual"],
      ["Tanya-tanya dulu", "tanya"],
    ],
  },
  b_lokasi: {
    text: "Area mana yang sedang Anda incar?",
    chips: [["Depok"], ["Jakarta Selatan"], ["Bogor"], ["Tangerang Selatan"], ["Belum tahu"]],
  },
  b_budget: {
    text: "Kisaran budget-nya berapa?",
    chips: [["Di bawah 500 Jt", 450], ["500–750 Jt", 750], ["750 Jt – 1 M", 1000], ["Di atas 1 M", 1500], ["Belum tahu", 0]],
  },
  b_waktu: {
    text: "Kapan rencananya ingin membeli?",
    chips: [["Secepatnya (bulan ini)", 1], ["1–3 bulan lagi", 3], ["3–6 bulan lagi", 6], ["Masih lihat-lihat", 12]],
  },
  b_bayar: {
    text: "Rencana pembayarannya bagaimana?",
    chips: [["KPR, DP sudah siap", "kpr_siap"], ["KPR, DP belum siap", "kpr_belum"], ["Cash / tunai", "cash"], ["Belum tahu", "belum"]],
  },
  b_survei: {
    text: "Mau dijadwalkan survei ke lokasi?",
    chips: [["Ya, mau survei", true], ["Nanti dulu", false]],
  },
  j_lokasi: {
    text: "Properti Anda ada di daerah mana?",
    chips: [["Depok"], ["Jakarta"], ["Bogor"], ["Tangerang Selatan"], ["Bekasi"]],
  },
  j_harga: {
    text: "Kira-kira harga yang Anda harapkan?",
    chips: [["Di bawah 500 Jt", 450], ["500 Jt – 1 M", 1000], ["1–2 M", 2000], ["Di atas 2 M", 2500], ["Belum tahu", 0]],
  },
  j_waktu: {
    text: "Kapan Anda ingin properti ini terjual?",
    chips: [["Secepatnya", 1], ["1–3 bulan", 3], ["3–6 bulan", 6], ["Belum pasti", 12]],
  },
  j_dok: {
    text: "Sertifikat (SHM/SHGB) sudah atas nama Anda dan siap ditunjukkan?",
    chips: [["Ya, siap", "ya"], ["Masih proses", "proses"], ["Belum tahu", "belum"]],
  },
  nama: { text: "Boleh saya tahu nama Anda?" },
  hp: { text: "Nomor WhatsApp yang bisa dihubungi tim Huniaja?" },
};

const normPhone = (s) => {
  let d = String(s).replace(/\D/g, "");
  if (d.startsWith("62")) d = "0" + d.slice(2);
  if (d.startsWith("8")) d = "0" + d;
  return /^08\d{8,12}$/.test(d) ? d : "";
};

/* ------------------------------ belokkan tombol WA ------------------------------ */
function parseWaHref(href) {
  try {
    const u = new URL(href, window.location.href);
    let num = "";
    if (/(^|\.)wa\.me$/.test(u.hostname)) num = u.pathname.replace(/\D/g, "");
    else if (/whatsapp\.com$/.test(u.hostname)) num = (u.searchParams.get("phone") || "").replace(/\D/g, "");
    if (!num) return null;
    return { num, text: u.searchParams.get("text") || "" };
  } catch (e) {
    return null;
  }
}
function contextFromWaText(text) {
  const t = String(text || "");
  const m =
    t.match(/tertarik dengan (.+?) \(/i) ||
    t.match(/bertanya tentang (.+?) di /i) ||
    t.match(/brosur (.+?)\./i) ||
    t.match(/tertarik dengan (.+?)[.,]/i);
  return { properti: m ? m[1].trim() : "", text: t };
}

/* ================================== komponen ================================== */
export default function LeadBot() {
  const { pathname } = useLocation();
  const settings = useSettings() || {};
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState("");
  const [, force] = useState(0);
  const S = useRef({ step: null, p: {}, started: false, freeCount: 0, log: [] });
  const props = useRef([]);
  const scroller = useRef(null);
  const inputRef = useRef(null);
  const queue = useRef(Promise.resolve());

  // Tombol WhatsApp agen mana pun di website -> buka asisten (kecuali yang sudah HOT)
  useEffect(() => {
    const onClick = (e) => {
      const a = e.target && e.target.closest && e.target.closest("a[href]");
      if (!a || a.hasAttribute("data-wa-direct")) return;
      const wa = parseWaHref(a.getAttribute("href"));
      if (!wa || wa.num !== WA_NUMBER) return;
      if (isHot()) return;
      e.preventDefault();
      e.stopPropagation();
      openLeadBot({ ...contextFromWaText(wa.text), source: window.location.pathname });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [msgs, typing, open]);

  const push = useCallback((m) => setMsgs((l) => [...l, { id: Math.random().toString(36).slice(2), ...m }]), []);

  // Bot "mengetik" sebentar sebelum tiap balasan, berurutan
  const say = useCallback(
    (text, extra = {}) => {
      queue.current = queue.current.then(
        () =>
          new Promise((res) => {
            setTyping(true);
            const delay = Math.min(900, 300 + String(text || "").length * 6);
            setTimeout(() => {
              setTyping(false);
              push({ from: "bot", text, ...extra });
              res();
            }, delay);
          })
      );
      return queue.current;
    },
    [push]
  );

  const ask = useCallback(
    (step, prefix) => {
      S.current.step = step;
      force((n) => n + 1);
      const q = Q[step];
      return say(prefix ? `${prefix}\n\n${q.text}` : q.text, { chips: q.chips, step });
    },
    [say]
  );

  /* ---------- urutan pertanyaan ---------- */
  const nextBuyer = useCallback(() => {
    const p = S.current.p;
    if (!p.lokasi) return ask("b_lokasi");
    if (p.budget === undefined) return ask("b_budget");
    if (!p.waktu) return ask("b_waktu");
    if (!p.bayar || p.bayar === "kpr") return ask("b_bayar");
    if (p.survei === undefined && p.waktu <= 6) return ask("b_survei");
    return finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);

  const nextSeller = useCallback(() => {
    const p = S.current.p;
    if (!p.lokasi) return ask("j_lokasi");
    if (p.harga === undefined) return ask("j_harga");
    if (!p.waktu) return ask("j_waktu");
    if (!p.dok) return ask("j_dok");
    return finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);

  const next = () => (S.current.p.intent === "jual" ? nextSeller() : nextBuyer());

  const matches = () => {
    const p = S.current.p;
    let list = props.current.filter((x) => !x.status || x.status === "published");
    if (p.lokasi && p.lokasi !== "Belum tahu") {
      const lo = p.lokasi.toLowerCase();
      const f = list.filter((x) => `${x.city} ${x.location}`.toLowerCase().includes(lo));
      if (f.length) list = f;
    }
    if (p.budget) {
      const f = list.filter((x) => priceValueOf(x) <= p.budget * 1e6 * 1.1);
      list = f.length ? f : list;
      list = [...list].sort((a, b) => Math.abs(priceValueOf(a) - p.budget * 1e6) - Math.abs(priceValueOf(b) - p.budget * 1e6));
    }
    return list.slice(0, 3);
  };

  const summary = () => {
    const p = S.current.p;
    const rows =
      p.intent === "jual"
        ? [
            ["Rencana", "Jual / pasang iklan properti"],
            ["Lokasi", p.lokasi],
            ["Harga harapan", budgetLabel(p.harga)],
            ["Target terjual", WAKTU_LABEL[p.waktu]],
            ["Sertifikat", { ya: "Siap", proses: "Masih proses", belum: "Belum tahu" }[p.dok]],
          ]
        : [
            ["Rencana", "Beli rumah"],
            ["Properti", p.properti],
            ["Lokasi", p.lokasi],
            ["Budget", budgetLabel(p.budget)],
            ["Waktu", WAKTU_LABEL[p.waktu]],
            ["Pembayaran", BAYAR_LABEL[p.bayar]],
            ["Survei", p.survei === undefined ? "" : p.survei ? "Mau survei" : "Nanti dulu"],
          ];
    return rows.filter(([, v]) => v);
  };

  const saveLead = async () => {
    const p = S.current.p;
    const rows = summary();
    const get = (k) => (rows.find((r) => r[0] === k) || [])[1] || "";
    try {
      await submitLead("konsultasi", {
        name: p.nama,
        phone: p.hp,
        suhu: p.suhu,
        subject: "Asisten website",
        rencana: get("Rencana"),
        property: p.properti || "",
        location: p.lokasi || "",
        budget: p.intent === "jual" ? "" : get("Budget"),
        price: p.intent === "jual" ? get("Harga harapan") : "",
        waktu: get("Waktu") || get("Target terjual"),
        pembayaran: get("Pembayaran"),
        survei: get("Survei"),
        dokumen: get("Sertifikat"),
        pertanyaan: S.current.log.slice(-6).join("\n"),
        page: p.source || "",
      });
    } catch (e) {
      /* tetap lanjut walau gagal tersimpan */
    }
  };

  function finish() {
    const p = S.current.p;
    p.suhu = p.intent === "jual" ? scoreSeller(p) : scoreBuyer(p);
    writeStore({ suhu: p.suhu, profile: { ...p, nama: undefined, hp: undefined } });
    if (p.suhu === "HOT") {
      return ask(
        "nama",
        p.intent === "jual"
          ? "Rencana Anda sudah jelas. Tim Huniaja siap bantu memasang iklan properti Anda."
          : "Rencana Anda sudah jelas. Tim Huniaja siap bantu langsung: cek unit, jadwal survei, sampai pengajuan KPR."
      );
    }
    S.current.step = "free";
    force((n) => n + 1);
    if (p.intent === "jual") {
      say(
        p.suhu === "WARM"
          ? "Terima kasih. Karena rencananya masih beberapa bulan lagi, saya bantu persiapannya dulu di sini. Begitu waktunya sudah dekat dan sertifikat siap, iklan Anda bisa langsung dipasang."
          : "Terima kasih. Rencananya masih belum pasti, jadi saya bantu informasi dulu di sini. Kapan pun siap, Anda bisa memasang iklan di Huniaja.",
        {
          links: [
            { label: "Cara pasang iklan di Huniaja", to: "/pasang-iklan" },
            ...relatedArticles("jual rumah harga pajak", ["Pajak", "Legal"]),
          ],
        }
      );
    } else {
      const m = matches();
      say(
        p.suhu === "WARM"
          ? "Terima kasih, sudah tercatat. Rencana Anda masih perlu sedikit persiapan, jadi saya bantu di sini dulu. Ini beberapa rumah yang mendekati kriteria Anda:"
          : "Terima kasih. Karena masih lihat-lihat, silakan jelajahi dulu dengan santai. Ini beberapa rumah yang mendekati kriteria Anda:",
        { cards: m }
      );
      say(
        p.bayar === "kpr_belum" || p.bayar === "belum"
          ? "Supaya rencananya lebih matang, coba hitung cicilan dan DP-nya dulu:"
          : "Bacaan yang mungkin membantu:",
        {
          links: [
            { label: "Simulasi KPR & cicilan", to: "/kpr" },
            ...relatedArticles("dp kpr rumah pertama", ["DP", "KPR", "Pemula"]),
          ],
        }
      );
    }
    return say("Ada lagi yang ingin ditanyakan? Ketik saja pertanyaannya.", {
      chips: [
        ["Rencana saya berubah", "__ulang"],
        ["Hitung cicilan", "__cicilan"],
        ["Tinggalkan nomor untuk info", "__nomor"],
      ],
    });
  }

  const hotDone = async () => {
    const p = S.current.p;
    await saveLead();
    writeStore({ suhu: "HOT", hotAt: Date.now() });
    const rows = summary();
    const text =
      `Halo Huniaja, saya ${p.nama}.\n` + rows.map(([k, v]) => `${k}: ${v}`).join("\n") + "\n\n(Dari asisten website)";
    S.current.step = "done";
    force((n) => n + 1);
    say(`Terima kasih, ${p.nama}. Data Anda sudah kami terima. Lanjutkan ke WhatsApp agar tim Huniaja bisa langsung membalas:`, {
      summary: rows,
      wa: WA_URL(text),
    });
  };

  /* ---------- mulai ---------- */
  const start = useCallback(
    (ctx = {}) => {
      S.current = { step: null, p: { source: ctx.source || pathname }, started: true, freeCount: 0, log: [] };
      setMsgs([]);
      const p = S.current.p;
      const prev = readStore();
      if (ctx.properti) {
        p.intent = "beli";
        p.properti = ctx.properti;
        const found = props.current.find((x) => x.title === ctx.properti);
        if (found) {
          p.lokasi = found.city || found.location;
          p.budget = Math.round(priceValueOf(found) / 1e6) || undefined;
        }
        say(`Halo! Saya asisten Huniaja. Anda tertarik dengan ${ctx.properti}. Sebelum saya sambungkan ke tim Huniaja, ada beberapa pertanyaan singkat supaya tim kami bisa menyiapkan info yang pas.`);
        return nextBuyer();
      }
      if (prev.suhu && prev.suhu !== "HOT" && prev.profile && prev.profile.intent) {
        say("Halo lagi! Sebelumnya Anda bercerita soal rencana " + (prev.profile.intent === "jual" ? "menjual properti" : "membeli rumah") + ". Ada perubahan rencana?", {
          chips: [
            ["Ya, ada perubahan", "__ulang"],
            ["Tanya-tanya saja", "tanya"],
          ],
        });
        S.current.step = "intent";
        return undefined;
      }
      say("Halo! Saya asisten Huniaja. Saya bisa menjawab pertanyaan seputar beli/jual rumah dan KPR, lalu menyambungkan Anda ke tim Huniaja saat rencananya sudah siap.");
      return ask("intent");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pathname, say, ask]
  );

  useEffect(() => {
    const onOpen = async (e) => {
      setOpen(true);
      if (!props.current.length) {
        const l = await fetchProperties();
        props.current = Array.isArray(l) ? l : [];
      }
      let ctx = (e && e.detail) || {};
      // Cocokkan teks tombol dengan nama listing yang ada (nama terpanjang menang)
      if (ctx.text) {
        const hit = props.current
          .filter((x) => x.title && ctx.text.includes(x.title))
          .sort((a, b) => b.title.length - a.title.length)[0];
        if (hit) ctx = { ...ctx, properti: hit.title };
      }
      const fresh = !S.current.started || ctx.properti || S.current.step === "done";
      if (fresh) start(ctx);
      setTimeout(() => inputRef.current && inputRef.current.focus(), 150);
    };
    window.addEventListener("huniaja:asisten", onOpen);
    return () => window.removeEventListener("huniaja:asisten", onOpen);
  }, [start]);

  /* ---------- jawaban pengguna ---------- */
  const answerFaq = (text) => {
    const lo = text.toLowerCase();
    // hitung cicilan bila ada angka
    if (/(cicil|angsur)/.test(lo)) {
      const v = parseMoney(text, true);
      if (v) {
        const m = monthlyInstallment(v * 1e6, { dpPercent: 20, years: 15, rate: 7.5 });
        say(
          `Perkiraan untuk rumah ${formatRupiahShort(v * 1e6)}: DP 20% (${formatRupiahShort(v * 2e5)}), tenor 15 tahun, bunga 7,5% → cicilan sekitar ${formatRupiah(m)} per bulan. Angka pasti tergantung bank dan promo yang berlaku.`,
          { links: [{ label: "Coba simulasi lengkap", to: "/kpr" }] }
        );
        return true;
      }
      say("Sebutkan harga rumahnya, misalnya \"cicilan rumah 600 juta\", nanti saya hitungkan perkiraannya.");
      return true;
    }
    const hit = KB.find((x) => x.k.some((k) => lo.includes(k)));
    if (hit) {
      const answer = hit.hours
        ? `Jam layanan tim Huniaja: ${settings.hours || "lihat halaman Kontak"}. Asisten ini bisa dipakai kapan saja.`
        : hit.a;
      say(answer, { links: hit.t ? relatedArticles(text, hit.t) : undefined });
      return hit.flow || true;
    }
    if (/(rumah apa|listing|daftar rumah|ada rumah|rekomendasi|pilihan rumah)/.test(lo) || (findCity(lo) && /rumah|hunian/.test(lo))) {
      const city = findCity(lo);
      const budget = parseMoney(text);
      const saved = { ...S.current.p };
      if (city) S.current.p.lokasi = city;
      if (budget) S.current.p.budget = budget;
      const m = matches();
      S.current.p = saved;
      say(m.length ? "Ini beberapa pilihan yang tersedia:" : "Belum ada listing yang pas dengan kriteria itu.", {
        cards: m,
        links: [{ label: "Lihat semua properti", to: "/cari-properti" }],
      });
      return true;
    }
    if (/^(halo|hai|hi|pagi|siang|sore|malam|assalam)/.test(lo)) {
      say("Halo! Silakan tanya apa saja seputar beli/jual rumah atau KPR.");
      return true;
    }
    if (/(terima kasih|makasih|thanks|thx)/.test(lo)) {
      say("Sama-sama! Kalau ada yang ingin ditanyakan lagi, ketik saja.");
      return true;
    }
    return false;
  };

  const wantsAgent = (lo) => /(whatsapp|\bwa\b|agen|nomor|telepon|telpon|hubungi|admin|cs\b|orang)/.test(lo);

  // Ambil semua info yang bisa dibaca dari kalimat bebas
  const absorb = (text) => {
    const lo = text.toLowerCase();
    const p = S.current.p;
    if (!p.intent) {
      if (/(jual|titip|menjual)/.test(lo)) p.intent = "jual";
      else if (/(beli|cari|mencari|butuh rumah|incar|ingin rumah|mau rumah)/.test(lo)) p.intent = "beli";
    }
    const city = findCity(lo);
    if (city && !p.lokasi) p.lokasi = city;
    const money = parseMoney(text);
    if (money) {
      if (p.intent === "jual" && p.harga === undefined) p.harga = money;
      else if (p.budget === undefined) p.budget = money;
    }
    const w = parseWaktu(lo);
    if (w && !p.waktu) p.waktu = w;
    const b = parseBayar(lo);
    if (b && (!p.bayar || p.bayar === "kpr")) p.bayar = b;
    if (/survei|survey/.test(lo) && /(mau|ingin|bisa|jadwal)/.test(lo)) p.survei = true;
  };

  const handle = async (raw, chipValue) => {
    const text = String(raw || "").trim();
    if (!text) return;
    push({ from: "user", text });
    S.current.log.push(text);
    const st = S.current;
    const p = st.p;
    const lo = text.toLowerCase();
    const has = chipValue !== undefined;

    // tombol khusus
    if (chipValue === "__ulang") {
      st.p = { source: p.source };
      say("Baik, kita mulai lagi ya.");
      return ask("intent");
    }
    if (chipValue === "__cicilan") {
      st.step = "free";
      return say("Sebutkan harga rumahnya, misalnya \"cicilan rumah 600 juta\".");
    }
    if (chipValue === "__nomor") {
      st.p.leaveOnly = true;
      return ask("nama", "Boleh, kami simpan kontak Anda supaya tim Huniaja bisa mengabari bila ada info yang cocok.");
    }

    switch (st.step) {
      case "intent": {
        const v = has ? chipValue : /(jual|titip)/.test(lo) ? "jual" : /(beli|cari|rumah)/.test(lo) ? "beli" : null;
        if (v === "beli" || v === "jual") {
          p.intent = v;
          if (!has) {
            absorb(text);
            const got = [
              p.lokasi,
              p.budget ? budgetLabel(p.budget) : p.harga ? budgetLabel(p.harga) : "",
              p.waktu ? WAKTU_LABEL[p.waktu].toLowerCase() : "",
              p.bayar && p.bayar !== "kpr" ? BAYAR_LABEL[p.bayar].toLowerCase() : "",
            ].filter(Boolean);
            if (got.length >= 2) say(`Siap, saya catat: ${got.join(", ")}.`);
          }
          return next();
        }
        if (v === "tanya") {
          st.step = "free";
          force((n) => n + 1);
          return say("Silakan, tanya apa saja seputar KPR, DP, biaya, legalitas, atau proses beli rumah.", {
            chips: [["Berapa DP yang ideal?"], ["Biaya apa saja saat beli rumah?"], ["Bedanya SHM dan SHGB?"], ["Hitung cicilan", "__cicilan"]],
          });
        }
        break;
      }
      case "b_lokasi":
      case "j_lokasi":
        if (has || (!isQuestion(lo) && text.length >= 3)) {
          p.lokasi = has ? text : findCity(lo) || text.slice(0, 60);
          if (!has) absorb(text);
          return next();
        }
        break;
      case "b_budget":
      case "j_harga": {
        const v = has ? chipValue : /belum|tidak tahu|gak tahu|ga tau/.test(lo) ? 0 : parseMoney(text, true);
        if (v !== null && v !== undefined) {
          if (st.step === "j_harga") p.harga = v;
          else p.budget = v;
          if (!has) absorb(text);
          return next();
        }
        break;
      }
      case "b_waktu":
      case "j_waktu": {
        const v = has ? chipValue : parseWaktu(lo);
        if (v) {
          p.waktu = v;
          if (!has) absorb(text);
          return next();
        }
        break;
      }
      case "b_bayar": {
        const v = has ? chipValue : parseBayar(lo);
        if (v === "kpr") {
          p.bayar = "kpr";
          st.step = "b_bayar";
          return say("Untuk DP-nya sudah siap?", {
            chips: [["KPR, DP sudah siap", "kpr_siap"], ["KPR, DP belum siap", "kpr_belum"]],
            step: "b_bayar",
          });
        }
        if (v) {
          p.bayar = v;
          return next();
        }
        break;
      }
      case "b_survei": {
        const v = has ? chipValue : /(ya|mau|boleh|bisa|oke|ok)/.test(lo) ? true : /(nanti|tidak|belum|gak|ga)/.test(lo) ? false : null;
        if (v !== null) {
          p.survei = v;
          return next();
        }
        break;
      }
      case "j_dok": {
        const v = has ? chipValue : /(ya|sudah|siap|ada)/.test(lo) ? "ya" : /proses|urus/.test(lo) ? "proses" : /(belum|tidak)/.test(lo) ? "belum" : null;
        if (v) {
          p.dok = v;
          return next();
        }
        break;
      }
      case "nama":
        if (text.length >= 2 && !isQuestion(lo)) {
          p.nama = text.replace(/^(nama saya|saya)\s+/i, "").slice(0, 60);
          return ask("hp");
        }
        break;
      case "hp": {
        const n = normPhone(text);
        if (n) {
          p.hp = n;
          if (p.leaveOnly) {
            p.leaveOnly = false;
            await saveLead();
            st.step = "free";
            force((x) => x + 1);
            return say(`Tersimpan, terima kasih ${p.nama}. Sambil menunggu, silakan tanya apa saja di sini.`);
          }
          return hotDone();
        }
        return say("Nomornya sepertinya belum lengkap. Tulis seperti 0812xxxxxxxx ya.");
      }
      default:
        break;
    }

    // Tidak menjawab pertanyaan yang sedang ditanyakan -> coba pahami sebagai pertanyaan bebas
    const inFlow = st.step && st.step !== "free" && st.step !== "done";
    if (!inFlow && (st.step === "free" || st.step === null) && !p.suhu) {
      const before = JSON.stringify(p);
      absorb(text);
      if (p.intent && JSON.stringify(p) !== before && (p.lokasi || p.budget || p.waktu)) return next();
    }
    const faq = answerFaq(text);
    if (wantsAgent(lo) && !faq) {
      if (p.suhu && p.suhu !== "HOT") {
        say("Tim Huniaja melayani lewat WhatsApp untuk yang sudah siap survei atau bertransaksi dalam waktu dekat. Kalau rencana Anda sudah berubah, beri tahu saya ya.", {
          chips: [["Rencana saya berubah", "__ulang"]],
        });
        return undefined;
      }
      say("Tentu, saya sambungkan ke tim Huniaja. Supaya tim kami bisa langsung membantu, saya perlu tahu sedikit dulu.");
      if (!p.intent) return ask("intent");
      return next();
    }
    if (faq === "beli" || faq === "jual") {
      if (!p.suhu && !inFlow) {
        p.intent = p.intent || faq;
        return next();
      }
    }
    if (!faq) {
      say("Maaf, untuk pertanyaan itu saya belum bisa menjawab dengan pasti. Tim Huniaja bisa menjelaskan detailnya begitu rencana Anda siap.", {
        links: relatedArticles(text),
      });
    }
    if (inFlow) {
      const q = Q[st.step];
      return say(q.text, { chips: q.chips, step: st.step });
    }
    return undefined;
  };

  const submit = (e) => {
    e && e.preventDefault();
    const t = input;
    setInput("");
    handle(t);
  };

  if (pathname.startsWith("/admin")) return null;

  const last = msgs[msgs.length - 1];
  const step = S.current.step;
  const placeholder =
    step === "hp" ? "08xx xxxx xxxx" : step === "nama" ? "Nama Anda" : step === "done" ? "Tulis pertanyaan lain…" : "Ketik pesan…";

  return (
    open && (
      <div
        role="dialog"
        aria-label="Asisten Huniaja"
        className="fixed z-[70] inset-x-0 bottom-0 h-[88vh] sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[620px] sm:max-h-[calc(100vh-40px)] sm:w-[390px] bg-white sm:rounded-2xl rounded-t-2xl shadow-[0_24px_60px_-20px_rgba(16,24,40,0.45)] border border-slate-200 flex flex-col overflow-hidden"
      >
        <header className="bg-[#001DF3] text-white px-4 py-3.5 flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-[15px] leading-tight">Asisten Huniaja</p>
            <p className="text-xs text-white/65 leading-tight mt-0.5">Dijawab otomatis, tim Huniaja menyambung saat Anda siap</p>
          </div>
          <button
            type="button"
            onClick={() => start({ source: pathname })}
            className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center"
            aria-label="Mulai ulang percakapan"
            title="Mulai ulang"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center"
            aria-label="Tutup asisten"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div ref={scroller} className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#F6F7FB]" aria-live="polite">
          {msgs.map((m) => (
            <div key={m.id} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}>
              <div className={m.from === "user" ? "max-w-[82%]" : "max-w-[92%] w-full"}>
                {m.text && (
                  <div
                    className={`inline-block px-3.5 py-2.5 rounded-2xl text-[14px] leading-relaxed whitespace-pre-line ${
                      m.from === "user"
                        ? "bg-[#001DF3] text-white rounded-br-md"
                        : "bg-white text-slate-800 border border-slate-200 rounded-bl-md"
                    }`}
                  >
                    {m.text}
                  </div>
                )}

                {m.cards && m.cards.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {m.cards.map((c) => (
                      <Link
                        key={c.id}
                        to={`/properti/${c.id}`}
                        onClick={() => window.innerWidth < 640 && setOpen(false)}
                        className="flex gap-3 bg-white border border-slate-200 rounded-xl p-2 hover:border-[#001DF3] transition"
                      >
                        <img src={c.image} alt="" className="w-16 h-16 rounded-lg object-cover bg-slate-100 shrink-0" />
                        <span className="min-w-0 py-0.5">
                          <span className="block text-[14px] font-bold text-[#101828] truncate">{c.title}</span>
                          <span className="block text-xs text-slate-500 truncate">{c.city || c.location}</span>
                          <span className="block text-[13px] font-semibold text-slate-800 mt-1">
                            {formatRupiahShort(priceValueOf(c))}
                          </span>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}

                {m.links && m.links.length > 0 && (
                  <div className="mt-2 flex flex-col gap-1.5">
                    {m.links.map((l) => (
                      <Link
                        key={l.to}
                        to={l.to}
                        onClick={() => window.innerWidth < 640 && setOpen(false)}
                        className="inline-flex items-start gap-1.5 text-[13px] font-semibold text-[#001DF3] hover:underline"
                      >
                        <ArrowUpRight className="w-4 h-4 shrink-0 mt-px" /> {l.label}
                      </Link>
                    ))}
                  </div>
                )}

                {m.summary && (
                  <dl className="mt-2 bg-white border border-slate-200 rounded-xl px-3.5 py-3 grid grid-cols-[110px_1fr] gap-x-3 gap-y-1 text-[13px]">
                    {m.summary.map(([k, v]) => (
                      <React.Fragment key={k}>
                        <dt className="text-slate-500">{k}</dt>
                        <dd className="text-slate-800 font-medium">{v}</dd>
                      </React.Fragment>
                    ))}
                  </dl>
                )}

                {m.wa && (
                  <a
                    href={m.wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-wa-direct
                    className="mt-3 w-full h-12 rounded-full bg-[#00B512] hover:bg-[#009E0F] text-white font-semibold inline-flex items-center justify-center gap-2 transition"
                  >
                    <MessageCircle className="w-5 h-5" /> Lanjut chat tim Huniaja di WhatsApp
                  </a>
                )}

                {m.chips && m === last && !typing && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {m.chips.map(([label, value]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => handle(label, value === undefined ? label : value)}
                        className="text-[13px] font-semibold bg-white border border-[#001DF3]/30 text-[#001DF3] hover:bg-[#001DF3] hover:text-white rounded-full px-3.5 py-1.5 transition"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {typing && (
            <div className="flex">
              <span className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-3 inline-flex gap-1" aria-label="Asisten sedang mengetik">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce"
                    style={{ animationDelay: `${i * 120}ms` }}
                  />
                ))}
              </span>
            </div>
          )}
        </div>

        <form onSubmit={submit} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 pb-[max(12px,env(safe-area-inset-bottom))]">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={placeholder}
            inputMode={step === "hp" ? "tel" : "text"}
            autoComplete={step === "hp" ? "tel" : step === "nama" ? "name" : "off"}
            className="flex-1 min-w-0 h-11 rounded-xl border border-slate-200 focus:border-[#001DF3] px-3.5 text-[15px] text-slate-800 placeholder:text-slate-400"
            aria-label="Pesan untuk asisten"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="w-11 h-11 rounded-xl bg-[#001DF3] hover:bg-[#0017C4] disabled:opacity-40 text-white flex items-center justify-center transition"
            aria-label="Kirim"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    )
  );
}
