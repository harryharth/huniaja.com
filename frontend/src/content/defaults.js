/* Isi bawaan setiap halaman. Dashboard admin bisa menimpa isi ini (disimpan di backend,
   koleksi site_content). Bila sebuah isian di dashboard dikosongkan, halaman memakai
   teks bawaan di file ini, jadi website tidak pernah tampil kosong. */

export const DEFAULTS = {
  settings: {
    wa_number: "6285119833362",
    wa_display: "+62 851-1983-3362",
    email: "halo@huniaja.com",
    hours: "Senin – Jumat, 09.00 – 18.00",
    footer_about:
      "Marketplace properti dengan listing terverifikasi dari developer, plus panduan KPR dan pengecekan dokumen.",
    footer_note: "Harga dan ketersediaan properti dapat berubah sewaktu-waktu.",
    instagram: "https://www.instagram.com/huniajadotcom/",
    youtube: "https://www.youtube.com/@Huniaja",
    tiktok: "https://www.tiktok.com/@huniajacom",
    facebook: "",
    meta_pixel_id: "",
    gads_id: "AW-11123666030",
    gads_label: "pzc2COSJ680dEO7Ylrgp",
  },

  home: {
    hero_badge: "Marketplace properti di Jabodetabek",
    hero_title: "Cari rumah lebih tenang,",
    hero_title_accent: "didampingi tim Huniaja sampai akad.",
    hero_desc: "Pilih rumah dari listing yang sudah dicek tim Huniaja, hitung cicilan KPR-nya, lalu kami temani dari survei sampai serah terima kunci.",
    hero_points: ["Konsultasi gratis", "Dibantu proses KPR", "Survei bareng tim Huniaja"],
    // Slide promo di hero beranda (HeroPromo). Kosong bawaannya: diisi super admin lewat "Banner beranda".
    promo_slides: [],
    slides: [
      { property_id: "gp-z-hauz-limo-3", title: "DP cuma Rp5 juta, bebas semua biaya", sub: "Z Hauz Limo 3, Limo Depok" },
      { property_id: "gp-vertihauz-sawangan", title: "DP 0%, Rp5 juta langsung akad", sub: "Vertihauz Sawangan, Bojongsari Depok" },
      { property_id: "gp-z-hauz-limo-2", title: "Diskon cicilan sampai Rp5 juta/bln", sub: "Z Hauz Limo 2, Limo Depok" },
      { property_id: "gp-the-hauz-premiere", title: "Cluster 23 unit di Jakarta Selatan", sub: "The Hauz Premiere, Jagakarsa" },
    ],
    slide_button: "Lihat rumahnya",
    journey_title: "Dari chat pertama sampai terima kunci",
    steps: [
      { title: "Ceritakan kebutuhan", text: "Chat tim Huniaja lewat WhatsApp: lokasi, budget, dan jumlah kamar yang Anda cari." },
      { title: "Survei bareng tim Huniaja", text: "Kami atur jadwal dan menemani Anda melihat rumahnya langsung." },
      { title: "Urus KPR & dokumen", text: "Kami bandingkan program bank dan cek legalitas rumah sebelum Anda membayar." },
      { title: "Akad & terima kunci", text: "Kami dampingi sampai tanda tangan akad dan serah terima kunci." },
    ],
    closing_title: "Belum ketemu yang pas?",
    closing_text:
      "Ceritakan rumah yang Anda cari. Tim Huniaja carikan dari jaringan developer dan pemilik, konsultasinya gratis.",
    closing_button: "Chat tim Huniaja di WhatsApp",
  },

  about: {
    hero_eyebrow: "Tentang Huniaja",
    hero_title: "Kami ada supaya membeli dan menjual rumah tidak lagi menakutkan.",
    hero_desc:
      "Huniaja adalah platform marketplace dan referral properti yang mempertemukan pembeli dengan developer dan pemilik, dengan satu prinsip sederhana: transparan di setiap langkah.",
    hero_image: "https://images.unsplash.com/photo-1449034446853-66c86144b0ad?w=1600&q=85",
    founder_name: "Harry Harth",
    founder_role: "Pendiri Huniaja",
    founder_photo:
      "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/u7wrh4m8_image.png",
    founder_quote: "Setiap keluarga berhak membeli rumah tanpa rasa was-was.",
    story_eyebrow: "Cerita kami",
    story_title: "Semua berawal dari satu kejadian yang seharusnya tidak terjadi.",
    story_paragraphs: [
      "Seorang kerabat kami kehilangan uang muka karena membeli rumah dari agen yang tidak jujur. Dokumennya bermasalah, dan agennya menghilang.",
      "Dari situ kami sadar: masalah terbesar dalam jual beli rumah bukan kurangnya pilihan, tetapi kurangnya pendamping yang bisa dipercaya. Maka kami membangun Huniaja dengan standar yang kami sendiri ingin dapatkan sebagai pembeli.",
    ],
    timeline_title: "Dari sebuah janji menjadi layanan",
    timeline: [
      {
        year: "2024",
        title: "Berawal dari sebuah janji",
        desc: "Harry Harth melihat kerabatnya gagal membeli rumah karena tertipu oknum agen. Dari situ ia berjanji: siapa pun berhak membeli rumah dengan aman.",
      },
      {
        year: "2025",
        title: "Turun ke lapangan",
        desc: "Kami mendengar langsung keluhan pembeli dan penjual, lalu berdiskusi dengan developer dan bank. Masalahnya selalu sama: transparansi hilang di setiap tahap transaksi.",
      },
      {
        year: "2026",
        title: "Membangun cara baru membeli rumah",
        desc: "Verifikasi listing, pemeriksaan legalitas, dan pendampingan KPR kami jadikan standar, bukan layanan tambahan.",
      },
      {
        year: "9 Sep 2026",
        title: "Huniaja resmi melayani",
        desc: "Huniaja.com resmi online. Satu janji berubah menjadi layanan yang bisa dirasakan keluarga Indonesia.",
      },
    ],
    values_title: "Empat prinsip yang menjadi kompas kerja tim Huniaja",
    values: [
      { title: "Jujur soal harga dan legalitas", desc: "Kami sampaikan kondisi properti apa adanya, termasuk kekurangannya." },
      { title: "Berpihak pada keluarga", desc: "Rumah adalah tempat anak-anak tumbuh. Keputusan ini kami perlakukan dengan serius." },
      { title: "Adil untuk pembeli dan penjual", desc: "Negosiasi terbuka dengan data, supaya kedua pihak sama-sama merasa dihargai." },
      { title: "Mendampingi sampai tuntas", desc: "Kami tidak menghilang setelah tanda jadi, kami ada sampai kunci diserahkan." },
    ],
    cta_title: "Mari mulai cerita rumah Anda bersama kami.",
  },

  careers: {
    hero_title: "Bantu lebih banyak keluarga menemukan rumahnya.",
    hero_desc: "Huniaja sedang mencari Videographer dan Sales Properti. Posisi lain akan kami buka bertahap.",
    open: [
      {
        position: "Videographer",
        location: "Bogor - Jawa Barat",
        type: "Full-time",
        desc: "Merekam dan mengedit video tur rumah, profil perumahan, dan konten pendek untuk Instagram, TikTok, dan YouTube.",
        tasks: [
          "Syuting tur unit dan lingkungan perumahan bersama tim sales",
          "Mengedit video listing dan konten Reels/TikTok",
          "Mengatur jadwal syuting dan arsip file video",
        ],
        needs: [
          "Punya portofolio video (link Instagram, YouTube, atau Drive)",
          "Terbiasa dengan kamera/HP, gimbal, dan aplikasi edit video",
          "Punya kendaraan dan siap ke lokasi di area Jabodetabek",
        ],
      },
      {
        position: "Sales Properti",
        location: "Jabodetabek",
        type: "Full-time",
        desc: "Mendampingi calon pembeli dari pertanyaan pertama sampai akad: survei lokasi, simulasi KPR, dan urusan berkas.",
        tasks: [
          "Menindaklanjuti calon pembeli dari WhatsApp dan website",
          "Mengantar survei ke perumahan dan menjelaskan unit",
          "Membantu pengajuan KPR dan kelengkapan dokumen",
        ],
        needs: [
          "Komunikatif dan senang bertemu orang",
          "Pengalaman jualan properti diutamakan, lulusan baru boleh melamar",
          "Punya kendaraan dan SIM",
        ],
      },
    ],
    later: [
      { position: "Graphic Designer" },
      { position: "Digital Marketing" },
      { position: "Customer Support" },
      { position: "Web Developer" },
    ],
  },

  faq: {
    hero_title: "Jawaban jujur untuk pertanyaan yang paling sering kami terima.",
    hero_desc: "Pilih topik di bawah. Kalau jawabannya belum ada, tim Huniaja siap membantu lewat WhatsApp.",
    groups: [
      {
        label: "Membeli",
        items: [
          { q: "Apakah konsultasi dengan tim Huniaja berbayar?", a: "Konsultasi awal gratis. Kami membantu memahami kebutuhan, budget, dan area yang cocok sebelum Anda memutuskan survei." },
          { q: "Bagaimana cara menjadwalkan survei properti?", a: "Tekan tombol “Jadwalkan survei” di halaman properti atau hubungi kami via WhatsApp. Tim Huniaja akan mengatur waktu yang sesuai dengan Anda dan pemilik." },
          { q: "Apa arti label “Terverifikasi”?", a: "Properti tersebut sudah ditinjau tim Huniaja, baik kondisi fisiknya maupun kelengkapan dokumen dasarnya." },
          { q: "Bisakah saya minta dicarikan properti yang belum ada di website?", a: "Bisa. Ceritakan kriteria Anda dan kami bantu carikan dari jaringan pemilik dan developer kami." },
        ],
      },
      {
        label: "Menjual",
        items: [
          { q: "Bagaimana cara memasang iklan properti saya?", a: "Isi form di halaman Pasang Iklan atau hubungi kami via WhatsApp. Tim kami memeriksa kelengkapan data sebelum iklan tayang." },
          { q: "Siapa yang menentukan harga jual?", a: "Anda sebagai pemilik. Huniaja hanya menampilkan iklan dan tidak ikut menentukan harga atau bernegosiasi." },
          { q: "Apakah Huniaja memungut komisi penjualan?", a: "Tidak. Huniaja adalah tempat iklan, bukan perantara jual beli, sehingga tidak memungut komisi dari penjualan properti Anda." },
        ],
      },
      {
        label: "KPR",
        items: [
          { q: "Apakah Huniaja membantu pengajuan KPR?", a: "Ya. Kami bantu simulasi, cek kelengkapan dokumen, membandingkan program dari beberapa bank, sampai akad kredit." },
          { q: "Berapa lama proses KPR?", a: "Umumnya 2–4 minggu sejak dokumen lengkap, tergantung bank dan hasil appraisal." },
          { q: "Apakah simulasi cicilan di website sudah pasti?", a: "Belum. Simulasi adalah perkiraan. Angka akhir mengikuti penawaran bank, termasuk bunga setelah masa fix dan biaya lainnya." },
        ],
      },
      {
        label: "Legalitas",
        items: [
          { q: "Dokumen apa yang perlu dicek sebelum membeli?", a: "Sertifikat (SHM/HGB) yang datanya sesuai di BPN, PBG/IMB, bukti lunas PBB, serta identitas pemilik. Kami bantu memeriksanya sebelum Anda membayar tanda jadi." },
          { q: "Apa beda SHM dan HGB?", a: "SHM adalah hak milik penuh tanpa batas waktu. HGB adalah hak membangun di atas tanah untuk jangka waktu tertentu dan dapat diperpanjang atau ditingkatkan menjadi SHM sesuai ketentuan." },
          { q: "Siapa yang mengurus AJB dan balik nama?", a: "AJB dibuat di hadapan notaris/PPAT. Tim Huniaja membantu koordinasi jadwal dan kelengkapan dokumen sampai proses balik nama." },
        ],
      },
    ],
  },

  kpr: {
    hero_title: "Rumah impian dimulai dari cicilan yang nyaman.",
    hero_desc:
      "Hitung perkiraan cicilan, ketahui dokumen yang perlu disiapkan, lalu tim Huniaja membantu mencari program KPR yang paling sesuai untuk Anda.",
    hero_image: "https://images.unsplash.com/photo-1560520653-9e0e4c89eb11?w=1600&q=80",
    calc_title: "Hitung perkiraan cicilan sebelum survei",
    calc_desc:
      "Gunakan simulasi ini untuk menentukan budget yang nyaman. Tim Huniaja membantu membandingkan program KPR dari beberapa bank sesuai profil Anda.",
    calc_points: [
      "Bantu cek kelayakan dan kelengkapan dokumen KPR",
      "Bandingkan suku bunga dan program dari beberapa bank",
      "Dampingi sampai akad kredit dan serah terima",
    ],
    default_rate: "7.5",
    journey_title: "Lima langkah dari simulasi sampai kunci di tangan",
    journey_desc:
      "Kami mendampingi setiap tahap, jadi Anda tidak perlu menebak-nebak apa yang harus dilakukan berikutnya.",
    journey: [
      { title: "Hitung kemampuan", desc: "Idealnya cicilan tidak lebih dari sekitar 30–35% penghasilan bulanan. Mulai dari simulasi di atas." },
      { title: "Siapkan dokumen", desc: "Kami bantu cek kelengkapan berkas sesuai status pekerjaan Anda sebelum diajukan." },
      { title: "Pilih bank & program", desc: "Bandingkan bunga, masa fix, biaya provisi, dan penalti pelunasan dari beberapa bank." },
      { title: "Appraisal & persetujuan", desc: "Bank menilai properti dan profil Anda, lalu menerbitkan surat persetujuan kredit." },
      { title: "Akad & serah terima", desc: "Tanda tangan akad kredit dan AJB di notaris, lalu kunci rumah berpindah tangan." },
    ],
    docs: [
      { title: "Karyawan", items: ["KTP, KK, NPWP", "Surat nikah (jika sudah menikah)", "Slip gaji 3 bulan terakhir", "Surat keterangan kerja", "Rekening koran 3–6 bulan"] },
      { title: "Wiraswasta / Profesional", items: ["KTP, KK, NPWP", "Surat nikah (jika sudah menikah)", "Izin usaha (NIB/SIUP)", "Laporan keuangan usaha", "Rekening koran 6–12 bulan"] },
    ],
    tips: [
      "Cek riwayat kredit (SLIK OJK) lebih dulu dan lunasi tunggakan kecil.",
      "Siapkan dana di luar DP untuk biaya notaris, provisi, asuransi, dan pajak (BPHTB).",
      "Perhatikan bunga setelah masa fix berakhir, bukan hanya bunga promo.",
      "Hindari mengambil pinjaman baru selama proses pengajuan KPR.",
    ],
    faqs: [
      { q: "Berapa DP minimal untuk KPR?", a: "Tergantung bank dan program. Ada program dengan DP rendah, tetapi DP yang lebih besar membuat cicilan lebih ringan dan peluang persetujuan lebih baik." },
      { q: "Apakah angka simulasi sudah pasti?", a: "Belum. Simulasi memakai bunga tetap sebagai perkiraan. Angka akhir mengikuti penawaran bank, termasuk masa bunga fix, bunga floating, dan biaya-biaya." },
      { q: "Berapa lama proses KPR?", a: "Umumnya 2–4 minggu sejak dokumen lengkap, tergantung bank dan hasil appraisal." },
      { q: "Apakah Huniaja membantu KPR syariah?", a: "Ya. Kami bisa membantu membandingkan program pembiayaan syariah dari bank yang tersedia sesuai kebutuhan Anda." },
    ],
    cta_title: "Bingung pilih bank? Biar tim Huniaja yang bandingkan.",
    cta_desc: "Ceritakan penghasilan dan rumah incaran Anda, kami bantu cari program KPR yang paling masuk akal.",
  },

  titip: {
    hero_title: "Pasang iklan properti Anda sendiri, langsung dilihat calon pembeli.",
    hero_desc:
      "Untuk pemilik yang ingin menjual atau menyewakan propertinya sendiri. Huniaja menyediakan tempat iklan; calon pembeli menghubungi Anda langsung, dan transaksi tetap di tangan Anda.",
    hero_image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1600&q=80",
    pains_title: "Satu tempat untuk menampilkan properti Anda dengan rapi.",
    pains: [
      { title: "Tampil di depan pencari rumah", desc: "Iklan Anda muncul di halaman pencarian Huniaja bersama listing lain, lengkap dengan filter harga dan lokasi." },
      { title: "Data diperiksa sebelum tayang", desc: "Tim kami memeriksa kelengkapan data dan foto supaya iklan jelas dan tidak menyesatkan pembeli." },
      { title: "Pembeli menghubungi Anda langsung", desc: "Anda sendiri yang bicara dengan calon pembeli, menentukan harga, dan memutuskan transaksi." },
    ],
    offers_title: "Huniaja adalah tempat iklan, bukan perantara jual beli.",
    offers: [
      { title: "Anda tetap penjualnya", desc: "Harga, negosiasi, dan keputusan menjual sepenuhnya di tangan Anda sebagai pemilik." },
      { title: "Tanpa komisi penjualan", desc: "Huniaja tidak memungut komisi dari penjualan properti Anda dan tidak ikut dalam transaksi." },
      { title: "Tanpa janji terjual", desc: "Kami menampilkan iklan Anda, tetapi tidak menjanjikan properti terjual atau harga tertentu." },
      { title: "Transaksi langsung di notaris/PPAT", desc: "Pembayaran dan akta jual beli dilakukan langsung antara Anda dan pembeli di hadapan notaris/PPAT pilihan kalian." },
    ],
    steps_title: "Tiga langkah sampai iklan Anda tayang",
    steps: [
      { title: "Kirim data properti", desc: "Isi form singkat atau kirim lewat WhatsApp: lokasi, harga, luas, dan foto." },
      { title: "Pemeriksaan data", desc: "Tim kami memeriksa kelengkapan data dan bukti kepemilikan sebelum iklan ditayangkan." },
      { title: "Iklan tayang", desc: "Iklan muncul di Huniaja. Calon pembeli menghubungi Anda langsung." },
    ],
    form_title: "Kirim data properti Anda untuk dipasang di Huniaja.",
    form_desc: "Tim kami akan menghubungi Anda lewat WhatsApp untuk melengkapi data dan foto sebelum iklan tayang.",
    form_points: [
      "Anda yang menentukan harga dan memutuskan transaksi",
      "Huniaja tidak memungut komisi penjualan",
      "Iklan bisa diubah atau diturunkan kapan saja atas permintaan Anda",
    ],
    faqs: [
      { q: "Apakah Huniaja ikut menjualkan properti saya?", a: "Tidak. Huniaja hanya menyediakan tempat iklan. Calon pembeli menghubungi Anda langsung, dan seluruh negosiasi serta transaksi dilakukan oleh Anda sebagai pemilik." },
      { q: "Apakah ada komisi jika properti terjual?", a: "Tidak ada. Huniaja tidak memungut komisi penjualan dan tidak ikut dalam transaksi jual beli." },
      { q: "Dokumen apa yang perlu disiapkan?", a: "Bukti kepemilikan (SHM/HGB), PBB terakhir, dan KTP pemilik untuk pemeriksaan sebelum iklan tayang. Dokumen tidak ditampilkan di iklan." },
      { q: "Bagaimana cara mengubah atau menurunkan iklan?", a: "Hubungi kami lewat WhatsApp kapan saja. Iklan akan kami ubah atau turunkan sesuai permintaan Anda." },
    ],
    cta_title: "Ada pertanyaan soal pasang iklan?",
    cta_desc: "Tanyakan lewat WhatsApp. Tanpa kewajiban apa pun.",
  },

  contact: {
    hero_title: "Ceritakan kebutuhan Anda. Tim Huniaja yang akan membantu sisanya.",
    hero_desc: "Tidak ada pertanyaan yang terlalu kecil. Konsultasi awal dengan tim Huniaja selalu gratis.",
    form_title: "Apa yang bisa kami bantu?",
  },

  terms: {
    title: "Syarat & Ketentuan",
    desc: "Ketentuan ini menjelaskan layanan yang kami berikan, hak dan kewajiban Anda sebagai pengguna, serta batas tanggung jawab Huniaja. Mohon dibaca dengan saksama sebelum menggunakan layanan kami.",
    sections: [
      {
        title: "Ketentuan Umum",
        body: [
          'Huniaja.com ("Huniaja" atau "kami") dikelola oleh Haotian Group (haotian.co.id). Syarat & Ketentuan ini berlaku bagi setiap orang yang mengakses situs, menggunakan asisten chat, mengisi formulir, atau menggunakan layanan platform Huniaja ("Anda").',
          "Dengan menggunakan layanan kami, Anda menyatakan telah membaca, memahami, dan menyetujui Syarat & Ketentuan ini beserta Kebijakan Privasi Huniaja. Apabila Anda tidak setuju, mohon untuk tidak menggunakan layanan kami.",
          "Layanan ditujukan bagi pengguna yang berusia minimal 18 tahun atau telah cakap hukum menurut peraturan perundang-undangan di Indonesia.",
        ],
      },
      {
        title: "Layanan Huniaja",
        body: [
          "Huniaja adalah platform marketplace informasi dan referral properti. Kami menampilkan informasi properti dari developer dan pemilik, mempertemukan calon pembeli dengan developer, serta membantu penjadwalan survei dan kelengkapan dokumen pengajuan KPR.",
          "Huniaja bukan perantara perdagangan properti (broker) dan tidak bertindak atas nama pembeli maupun penjual. Kesepakatan harga, perjanjian jual beli, dan pembayaran terjadi langsung antara pembeli dan developer atau pemilik. Tim Huniaja membantu kelancaran prosesnya.",
          "Huniaja dapat menerima imbalan referral dari developer berdasarkan perjanjian kerja sama.",
          "Mitra Referral Huniaja adalah mitra yang membagikan informasi listing dan meneruskan calon pembeli kepada tim Huniaja. Mitra bukan broker atau agen properti berlisensi, serta tidak berwenang menegosiasikan harga, menerima pembayaran, atau membuat janji atas nama Huniaja maupun developer.",
          "Konsultasi awal tidak dipungut biaya. Biaya jasa untuk penjualan atau layanan tertentu akan disampaikan dan disepakati secara tertulis sebelum layanan dimulai.",
          "Simulasi KPR, perkiraan cicilan, dan jawaban asisten chat bersifat informasi awal, bukan penawaran resmi. Keputusan pemberian kredit sepenuhnya berada pada bank atau lembaga pembiayaan.",
        ],
      },
      {
        title: "Informasi Properti",
        body: [
          "Kami berupaya menyajikan informasi properti yang akurat berdasarkan data dari pemilik dan developer, serta memeriksa kelengkapan dokumen sebelum listing ditayangkan.",
          "Harga, promo, ketersediaan unit, dan spesifikasi dapat berubah sewaktu-waktu tanpa pemberitahuan terlebih dahulu. Foto dan gambar dapat berupa ilustrasi.",
          "Kami menyarankan Anda melakukan survei langsung dan memeriksa dokumen asli sebelum melakukan pembayaran apa pun.",
        ],
      },
      {
        title: "Iklan oleh Pemilik Properti",
        body: [
          "Pemilik yang memasang iklan menjamin bahwa dirinya adalah pemilik sah atau pihak yang berwenang, dan bahwa seluruh informasi serta dokumen yang diberikan adalah benar.",
          "Huniaja hanya menyediakan tempat iklan dan bukan perantara jual beli. Huniaja tidak ikut bernegosiasi, tidak menjanjikan properti terjual, dan tidak memungut komisi penjualan.",
          "Huniaja berhak menolak atau menurunkan iklan yang informasinya tidak dapat diverifikasi, bermasalah secara hukum, atau tidak sesuai standar kami.",
        ],
      },
      {
        title: "Kewajiban Pengguna",
        body: [
          "Memberikan data yang benar, lengkap, dan terkini saat mengisi formulir, menggunakan asisten chat, atau membuat akun.",
          "Menjaga kerahasiaan akses akun Anda dan segera memberi tahu kami apabila terjadi penggunaan tanpa izin.",
          "Tidak menggunakan layanan kami untuk penipuan, penyalahgunaan data orang lain, pengiriman pesan massal, atau kegiatan lain yang melanggar hukum.",
        ],
      },
      {
        title: "Pembayaran dan Transaksi",
        body: [
          "Pembayaran tanda jadi, uang muka, dan pelunasan dilakukan langsung kepada developer, pemilik, atau bank sesuai perjanjian jual beli, kecuali disepakati lain secara tertulis.",
          "Huniaja tidak pernah meminta pembayaran ke rekening pribadi staf. Pastikan setiap instruksi pembayaran telah dikonfirmasi melalui kanal resmi Huniaja.",
          "Setiap transaksi wajib mengikuti ketentuan hukum yang berlaku, termasuk penandatanganan di hadapan Notaris/PPAT apabila diperlukan.",
        ],
      },
      {
        title: "Hak Kekayaan Intelektual",
        body: [
          "Seluruh konten di situs ini, termasuk logo, desain, teks, artikel, dan foto milik Huniaja, dilindungi oleh hukum. Penggunaan ulang untuk kepentingan komersial memerlukan izin tertulis dari kami.",
        ],
      },
      {
        title: "Batasan Tanggung Jawab",
        body: [
          "Huniaja menyediakan platform informasi dan referral serta membantu kelancaran proses. Perjanjian jual beli terjadi antara pembeli dan penjual atau developer, yang masing-masing bertanggung jawab atas kewajibannya.",
          "Huniaja tidak bertanggung jawab atas kerugian yang timbul dari transaksi di luar pendampingan kami, keterlambatan pihak ketiga (bank, developer, atau instansi terkait), maupun gangguan teknis di luar kendali kami.",
          "Tanggung jawab kami terbatas pada layanan yang kami berikan sesuai perjanjian yang berlaku.",
        ],
      },
      {
        title: "Hukum yang Berlaku",
        body: [
          "Syarat & Ketentuan ini tunduk pada dan ditafsirkan berdasarkan hukum Republik Indonesia.",
          "Setiap perselisihan akan diselesaikan terlebih dahulu secara musyawarah untuk mufakat. Apabila tidak tercapai kesepakatan, para pihak dapat menempuh penyelesaian melalui pengadilan negeri yang berwenang.",
        ],
      },
      {
        title: "Perubahan Ketentuan",
        body: [
          "Kami dapat memperbarui Syarat & Ketentuan ini dari waktu ke waktu. Versi terbaru selalu tersedia di halaman ini.",
          "Dengan tetap menggunakan layanan setelah perubahan berlaku, Anda dianggap menyetujui versi terbaru.",
        ],
      },
    ],
  },

  privacy: {
    title: "Kebijakan Privasi",
    desc: "Kebijakan ini menjelaskan data pribadi yang kami kumpulkan, cara kami menggunakannya, dan hak Anda atas data tersebut, sejalan dengan Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi.",
    sections: [
      {
        title: "Ruang Lingkup",
        body: [
          "Kebijakan Privasi ini berlaku untuk seluruh layanan Huniaja.com yang dikelola oleh Haotian Group (haotian.co.id), termasuk situs, asisten chat, formulir, serta komunikasi melalui WhatsApp dan email.",
          "Dengan menggunakan layanan kami, Anda menyetujui pemrosesan data pribadi sebagaimana dijelaskan dalam kebijakan ini.",
        ],
      },
      {
        title: "Data yang Kami Kumpulkan",
        body: [
          "Data yang Anda berikan secara langsung: nama, nomor WhatsApp, email, dan isi pesan saat mengisi formulir Kontak, Titip Jual, Karir, permintaan brosur, atau saat berbincang dengan asisten chat.",
          "Informasi kebutuhan properti: lokasi yang diminati, kisaran anggaran, rencana waktu pembelian, cara pembayaran, serta data properti yang Anda titipkan.",
          "Data akun: apabila Anda masuk menggunakan akun Google, kami menerima nama, alamat email, dan foto profil dari Google.",
          "Data teknis: informasi perangkat dan browser yang diperlukan agar situs dapat berfungsi dengan baik.",
        ],
      },
      {
        title: "Tujuan Penggunaan Data",
        body: [
          "Menghubungi Anda dan memberikan rekomendasi properti yang sesuai dengan kebutuhan.",
          "Menjadwalkan survei, memproses titip jual, mendampingi pengajuan KPR, dan menindaklanjuti lamaran kerja.",
          "Meningkatkan kualitas layanan dan keamanan situs, serta memenuhi kewajiban hukum yang berlaku.",
          "Kami tidak menjual, menyewakan, atau memperdagangkan data pribadi Anda kepada pihak mana pun.",
        ],
      },
      {
        title: "Pembagian Data kepada Pihak Ketiga",
        body: [
          "Kami hanya membagikan data yang diperlukan, kepada pihak yang relevan, dan atas persetujuan Anda, yaitu developer atau pemilik properti yang Anda minati, bank atau lembaga pembiayaan saat Anda mengajukan KPR, serta Notaris/PPAT dalam proses transaksi.",
          "Kami menggunakan penyedia layanan teknologi (hosting, basis data, dan layanan komunikasi) yang memproses data atas nama kami dengan standar keamanan yang memadai.",
          "Data dapat diungkapkan kepada instansi yang berwenang apabila diwajibkan oleh hukum.",
        ],
      },
      {
        title: "Cookie dan Penyimpanan di Perangkat",
        body: [
          "Situs kami menyimpan sebagian kecil data di browser Anda, seperti pilihan bahasa, properti favorit, dan riwayat percakapan dengan asisten chat, agar Anda tidak perlu mengulang dari awal.",
          "Fitur pilihan bahasa menggunakan layanan Google Translate, yang memproses teks halaman sesuai kebijakan privasi Google.",
          "Halaman promo yang kami iklankan dapat menggunakan Meta Pixel dan tag Google Ads untuk mengukur efektivitas iklan di Facebook, Instagram, dan Google. Pixel mencatat kunjungan dan langkah yang Anda selesaikan di halaman tersebut, tanpa mengirimkan nama atau nomor WhatsApp Anda.",
          "Anda dapat menghapus data tersebut kapan saja melalui pengaturan browser.",
        ],
      },
      {
        title: "Penyimpanan dan Keamanan Data",
        body: [
          "Data disimpan di server penyedia infrastruktur tepercaya dan dikirim melalui koneksi terenkripsi (HTTPS).",
          "Akses terhadap data dibatasi hanya untuk tim yang memerlukannya dalam menjalankan layanan.",
          "Data disimpan selama diperlukan untuk tujuan yang dijelaskan di atas atau selama diwajibkan oleh hukum, kemudian dihapus atau dianonimkan.",
        ],
      },
      {
        title: "Hak Anda",
        body: [
          "Sesuai Undang-Undang Pelindungan Data Pribadi, Anda berhak meminta akses, salinan, perbaikan, atau penghapusan data pribadi Anda, serta menarik kembali persetujuan yang telah diberikan.",
          "Anda juga dapat meminta kami berhenti mengirimkan informasi atau penawaran kapan saja.",
          "Permintaan dapat diajukan melalui halaman Kontak. Kami akan memverifikasi identitas Anda dan menindaklanjuti permintaan dalam jangka waktu sesuai ketentuan peraturan perundang-undangan.",
        ],
      },
      {
        title: "Perubahan Kebijakan",
        body: [
          "Kebijakan Privasi ini dapat kami perbarui dari waktu ke waktu. Perubahan penting akan diumumkan di halaman ini, dan versi terbaru berlaku sejak ditayangkan.",
        ],
      },
    ],
  },
};
