/* Daftar isian yang bisa diedit di menu "Konten halaman", "Banner beranda" dan "Pengaturan".
   Kunci (k) sama dengan isi bawaan di src/content/defaults.js.
   Jenis isian: text, textarea, image, lines (daftar teks), list (daftar kartu), group (judul bagian). */

const qa = { type: "list", itemLabel: "Pertanyaan", titleKey: "q", fields: [
  { k: "q", label: "Pertanyaan" },
  { k: "a", label: "Jawaban", type: "textarea" },
] };

export const SETTINGS = {
  key: "settings",
  label: "Pengaturan",
  fields: [
    { type: "group", label: "WhatsApp", desc: "Semua tombol WhatsApp di website memakai nomor ini." },
    { k: "wa_number", label: "Nomor WhatsApp", hint: "Contoh: 6285119833362 atau 085119833362. Tanpa spasi." },
    { k: "wa_display", label: "Nomor yang ditampilkan", hint: "Saat ini tidak ditampilkan di website: pengunjung lewat Asisten Huniaja dulu, hanya yang HOT disambungkan ke WhatsApp." },
    { type: "group", label: "Kontak" },
    { k: "email", label: "Email" },
    { k: "hours", label: "Jam layanan" },
    { type: "group", label: "Media sosial", desc: "Kosongkan yang tidak dipakai, link-nya tidak akan tampil." },
    { k: "instagram", label: "Instagram" },
    { k: "youtube", label: "YouTube" },
    { k: "tiktok", label: "TikTok" },
    { k: "facebook", label: "Facebook" },
    { type: "group", label: "Iklan Meta (Facebook/Instagram)", desc: "Dipakai di halaman promo /promo/... untuk mengukur iklan. Kosongkan bila belum beriklan." },
    { k: "meta_pixel_id", label: "Meta Pixel ID", hint: "Angka 15-16 digit dari Meta Events Manager. Contoh: 123456789012345" },
    { type: "group", label: "Iklan Google", desc: "Dari Google Ads > Sasaran > Konversi > tag Google. Konversi hanya dihitung untuk calon pembeli HOT di halaman promo." },
    { k: "gads_id", label: "ID konversi (AW-...)", hint: "Contoh: AW-123456789" },
    { k: "gads_label", label: "Label konversi", hint: "Contoh: AbCdEfGhIjKlMn" },
    { type: "group", label: "Footer (bagian bawah website)" },
    { k: "footer_about", label: "Kalimat tentang Huniaja", type: "textarea" },
    { k: "footer_note", label: "Catatan kecil di paling bawah" },
  ],
};

export const BANNER = {
  key: "home",
  label: "Banner beranda",
  fields: [
    {
      k: "slides",
      label: "Slide banner",
      hint: "Slide berganti otomatis tiap 6 detik. Klik slide membuka halaman properti yang dipilih.",
      type: "list",
      itemLabel: "Slide",
      titleKey: "title",
      fields: [
        { k: "property_id", label: "Properti", type: "property" },
        { k: "title", label: "Judul besar", hint: "Singkat dan jelas, mis. DP cuma Rp5 juta" },
        { k: "sub", label: "Keterangan kecil", hint: "Biasanya nama perumahan dan lokasi" },
        { k: "image", label: "Foto banner (opsional)", type: "image", hint: "Kosongkan untuk memakai foto utama properti" },
      ],
    },
    { k: "slide_button", label: "Tulisan tombol di banner" },
  ],
};

export const PAGES = [
  {
    key: "home",
    label: "Beranda",
    path: "/",
    fields: [
      { type: "group", label: "Alur pembelian", desc: "Bagian “Dari chat pertama sampai terima kunci”." },
      { k: "journey_title", label: "Judul" },
      { k: "steps", label: "Langkah", type: "list", itemLabel: "Langkah", titleKey: "title", fields: [
        { k: "title", label: "Judul langkah" },
        { k: "text", label: "Penjelasan", type: "textarea" },
      ] },
      { type: "group", label: "Penutup", desc: "Bagian biru tua di bawah beranda." },
      { k: "closing_title", label: "Judul" },
      { k: "closing_text", label: "Kalimat", type: "textarea" },
      { k: "closing_button", label: "Tulisan tombol WhatsApp" },
    ],
  },
  {
    key: "about",
    label: "Tentang Kami",
    path: "/tentang-kami",
    fields: [
      { type: "group", label: "Bagian atas" },
      { k: "hero_eyebrow", label: "Label kecil" },
      { k: "hero_title", label: "Judul", type: "textarea" },
      { k: "hero_desc", label: "Kalimat pembuka", type: "textarea" },
      { k: "hero_image", label: "Foto latar", type: "image" },
      { type: "group", label: "Pendiri & cerita" },
      { k: "founder_photo", label: "Foto pendiri", type: "image", aspect: "aspect-[4/5]" },
      { k: "founder_name", label: "Nama" },
      { k: "founder_role", label: "Jabatan" },
      { k: "founder_quote", label: "Kutipan", type: "textarea" },
      { k: "story_eyebrow", label: "Label kecil cerita" },
      { k: "story_title", label: "Judul cerita", type: "textarea" },
      { k: "story_paragraphs", label: "Paragraf cerita", type: "lines", multiline: true, addLabel: "Tambah paragraf" },
      { type: "group", label: "Perjalanan" },
      { k: "timeline_title", label: "Judul" },
      { k: "timeline", label: "Tahapan", type: "list", itemLabel: "Tahap", titleKey: "year", fields: [
        { k: "year", label: "Tahun / tanggal" },
        { k: "title", label: "Judul" },
        { k: "desc", label: "Cerita", type: "textarea" },
      ] },
      { type: "group", label: "Prinsip" },
      { k: "values_title", label: "Judul" },
      { k: "values", label: "Prinsip", type: "list", itemLabel: "Prinsip", titleKey: "title", fields: [
        { k: "title", label: "Judul" },
        { k: "desc", label: "Penjelasan", type: "textarea" },
      ] },
      { type: "group", label: "Ajakan di bawah" },
      { k: "cta_title", label: "Judul ajakan" },
    ],
  },
  {
    key: "careers",
    label: "Karir",
    path: "/karir",
    fields: [
      { type: "group", label: "Bagian atas" },
      { k: "hero_title", label: "Judul", type: "textarea" },
      { k: "hero_desc", label: "Kalimat pembuka", type: "textarea", hint: "Sebutkan posisi yang sedang dicari." },
      { type: "group", label: "Lowongan dibuka", desc: "Posisi yang sedang menerima lamaran. Hapus kartu untuk menutup lowongan." },
      { k: "open", label: "", type: "list", itemLabel: "Lowongan", titleKey: "position", fields: [
        { k: "position", label: "Nama posisi" },
        { k: "location", label: "Lokasi" },
        { k: "type", label: "Jenis kerja", hint: "Full-time, Part-time, Freelance, Magang" },
        { k: "desc", label: "Ringkasan pekerjaan", type: "textarea" },
        { k: "tasks", label: "Yang dikerjakan", type: "lines" },
        { k: "needs", label: "Yang kami cari", type: "lines" },
      ] },
      { type: "group", label: "Segera dibuka", desc: "Posisi yang belum dibuka. Pelamar bisa minta dikabari." },
      { k: "later", label: "", type: "list", itemLabel: "Posisi", titleKey: "position", fields: [{ k: "position", label: "Nama posisi" }] },
    ],
  },
  {
    key: "faq",
    label: "FAQ",
    path: "/faq",
    fields: [
      { k: "hero_title", label: "Judul", type: "textarea" },
      { k: "hero_desc", label: "Kalimat pembuka", type: "textarea" },
      { k: "groups", label: "Topik", type: "list", itemLabel: "Topik", titleKey: "label", fields: [
        { k: "label", label: "Nama topik" },
        { k: "items", label: "Pertanyaan", ...qa },
      ] },
    ],
  },
  {
    key: "kpr",
    label: "Simulasi KPR",
    path: "/kpr",
    fields: [
      { type: "group", label: "Bagian atas" },
      { k: "hero_title", label: "Judul", type: "textarea" },
      { k: "hero_desc", label: "Kalimat pembuka", type: "textarea" },
      { k: "hero_image", label: "Foto latar", type: "image" },
      { type: "group", label: "Kalkulator" },
      { k: "calc_title", label: "Judul" },
      { k: "calc_desc", label: "Penjelasan", type: "textarea" },
      { k: "calc_points", label: "Poin layanan", type: "lines" },
      { k: "default_rate", label: "Bunga awal di kalkulator (%)", hint: "Angka antara 3 dan 13, mis. 7.5" },
      { type: "group", label: "Langkah KPR" },
      { k: "journey_title", label: "Judul" },
      { k: "journey_desc", label: "Penjelasan", type: "textarea" },
      { k: "journey", label: "Langkah", type: "list", itemLabel: "Langkah", titleKey: "title", fields: [
        { k: "title", label: "Judul" },
        { k: "desc", label: "Penjelasan", type: "textarea" },
      ] },
      { type: "group", label: "Dokumen & tips" },
      { k: "docs", label: "Checklist dokumen", type: "list", itemLabel: "Kelompok", titleKey: "title", fields: [
        { k: "title", label: "Untuk siapa", hint: "mis. Karyawan" },
        { k: "items", label: "Dokumen", type: "lines" },
      ] },
      { k: "tips", label: "Tips dari agen", type: "lines", multiline: true },
      { k: "faqs", label: "Tanya jawab KPR", ...qa },
      { type: "group", label: "Ajakan di bawah" },
      { k: "cta_title", label: "Judul" },
      { k: "cta_desc", label: "Kalimat", type: "textarea" },
    ],
  },
  {
    key: "titip",
    label: "Titip Jual",
    path: "/titip-jual",
    fields: [
      { type: "group", label: "Bagian atas" },
      { k: "hero_title", label: "Judul", type: "textarea" },
      { k: "hero_desc", label: "Kalimat pembuka", type: "textarea" },
      { k: "hero_image", label: "Foto latar", type: "image" },
      { type: "group", label: "Masalah penjual" },
      { k: "pains_title", label: "Judul", type: "textarea" },
      { k: "pains", label: "Masalah", type: "list", itemLabel: "Masalah", titleKey: "title", fields: [
        { k: "title", label: "Judul" },
        { k: "desc", label: "Penjelasan", type: "textarea" },
      ] },
      { type: "group", label: "Layanan kami" },
      { k: "offers_title", label: "Judul", type: "textarea" },
      { k: "offers", label: "Layanan", type: "list", itemLabel: "Layanan", titleKey: "title", fields: [
        { k: "title", label: "Judul" },
        { k: "desc", label: "Penjelasan", type: "textarea" },
      ] },
      { type: "group", label: "Alur" },
      { k: "steps_title", label: "Judul" },
      { k: "steps", label: "Langkah", type: "list", itemLabel: "Langkah", titleKey: "title", fields: [
        { k: "title", label: "Judul" },
        { k: "desc", label: "Penjelasan", type: "textarea" },
      ] },
      { type: "group", label: "Form" },
      { k: "form_title", label: "Judul", type: "textarea" },
      { k: "form_desc", label: "Penjelasan", type: "textarea" },
      { k: "form_points", label: "Poin keunggulan", type: "lines" },
      { k: "faqs", label: "Tanya jawab", ...qa },
      { type: "group", label: "Ajakan di bawah" },
      { k: "cta_title", label: "Judul" },
      { k: "cta_desc", label: "Kalimat", type: "textarea" },
    ],
  },
  {
    key: "contact",
    label: "Kontak",
    path: "/kontak",
    fields: [
      { k: "hero_title", label: "Judul", type: "textarea" },
      { k: "hero_desc", label: "Kalimat pembuka", type: "textarea" },
      { k: "form_title", label: "Judul form" },
      { type: "group", label: "Nomor WhatsApp, email dan jam layanan", desc: "Diatur di menu Pengaturan." },
    ],
  },
  {
    key: "terms",
    label: "Syarat & Ketentuan",
    path: "/syarat-ketentuan",
    fields: [
      { k: "title", label: "Judul" },
      { k: "desc", label: "Kalimat pembuka", type: "textarea" },
      { k: "sections", label: "Bagian", type: "list", itemLabel: "Bagian", titleKey: "title", fields: [
        { k: "title", label: "Judul bagian" },
        { k: "body", label: "Isi (satu poin per kotak)", type: "lines", multiline: true, addLabel: "Tambah poin" },
      ] },
    ],
  },
  {
    key: "privacy",
    label: "Kebijakan Privasi",
    path: "/kebijakan-privasi",
    fields: [
      { k: "title", label: "Judul" },
      { k: "desc", label: "Kalimat pembuka", type: "textarea" },
      { k: "sections", label: "Bagian", type: "list", itemLabel: "Bagian", titleKey: "title", fields: [
        { k: "title", label: "Judul bagian" },
        { k: "body", label: "Isi (satu poin per kotak)", type: "lines", multiline: true, addLabel: "Tambah poin" },
      ] },
    ],
  },
];

// Butir kosong baru untuk sebuah daftar kartu
export function emptyItem(fields) {
  const o = {};
  fields.forEach((f) => {
    if (!f.k) return;
    o[f.k] = f.type === "lines" || f.type === "list" ? [] : "";
  });
  return o;
}
