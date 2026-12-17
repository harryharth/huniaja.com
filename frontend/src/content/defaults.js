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
      "Agen properti yang membantu Anda membeli dan menjual rumah dengan aman: listing terverifikasi, pengecekan legalitas, dan pendampingan KPR sampai akad.",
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
    hero_badge: "Agen properti di Jabodetabek",
    hero_title: "Cari rumah lebih tenang,",
    hero_title_accent: "didampingi agen sampai akad.",
    hero_desc: "Pilih rumah dari listing yang sudah dicek agen, hitung cicilan KPR-nya, lalu kami temani dari survei sampai serah terima kunci.",
    hero_points: ["Konsultasi gratis", "Dibantu proses KPR", "Survei bareng agen"],
    slides: [
      { property_id: "gp-z-hauz-limo-3", title: "DP cuma Rp5 juta, bebas semua biaya", sub: "Z Hauz Limo 3, Limo Depok" },
      { property_id: "gp-vertihauz-sawangan", title: "DP 0%, Rp5 juta langsung akad", sub: "Vertihauz Sawangan, Bojongsari Depok" },
      { property_id: "gp-z-hauz-limo-2", title: "Diskon cicilan sampai Rp5 juta/bln", sub: "Z Hauz Limo 2, Limo Depok" },
      { property_id: "gp-the-hauz-premiere", title: "Cluster 23 unit di Jakarta Selatan", sub: "The Hauz Premiere, Jagakarsa" },
    ],
    slide_button: "Lihat rumahnya",
    journey_title: "Dari chat pertama sampai terima kunci",
    steps: [
      { title: "Ceritakan kebutuhan", text: "Chat agen lewat WhatsApp: lokasi, budget, dan jumlah kamar yang Anda cari." },
      { title: "Survei bareng agen", text: "Kami atur jadwal dan menemani Anda melihat rumahnya langsung." },
      { title: "Urus KPR & dokumen", text: "Kami bandingkan program bank dan cek legalitas rumah sebelum Anda membayar." },
      { title: "Akad & terima kunci", text: "Kami dampingi sampai tanda tangan akad dan serah terima kunci." },
    ],
    closing_title: "Belum ketemu yang pas?",
    closing_text:
      "Ceritakan rumah yang Anda cari. Agen kami carikan dari jaringan developer dan pemilik, konsultasinya gratis.",
    closing_button: "Chat agen di WhatsApp",
  },

  about: {
    hero_eyebrow: "Tentang Huniaja",
    hero_title: "Kami ada supaya membeli dan menjual rumah tidak lagi menakutkan.",
    hero_desc:
      "Huniaja adalah agen properti yang mendampingi pembeli dan penjual dengan satu prinsip sederhana: transparan di setiap langkah.",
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
        title: "Membangun cara kerja agen yang baru",
        desc: "Verifikasi listing, pemeriksaan legalitas, dan pendampingan KPR kami jadikan standar, bukan layanan tambahan.",
      },
      {
        year: "9 Sep 2026",
        title: "Huniaja resmi melayani",
        desc: "Huniaja.com resmi online. Satu janji berubah menjadi layanan yang bisa dirasakan keluarga Indonesia.",
      },
    ],
    values_title: "Empat prinsip yang menjadi kompas kerja agen kami",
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
    hero_desc: "Pilih topik di bawah. Kalau jawabannya belum ada, agen kami siap membantu lewat WhatsApp.",
    groups: [
      {
        label: "Membeli",
        items: [
          { q: "Apakah konsultasi dengan agen Huniaja berbayar?", a: "Konsultasi awal gratis. Kami membantu memahami kebutuhan, budget, dan area yang cocok sebelum Anda memutuskan survei." },
          { q: "Bagaimana cara menjadwalkan survei properti?", a: "Tekan tombol “Jadwalkan survei” di halaman properti atau hubungi kami via WhatsApp. Agen akan mengatur waktu yang sesuai dengan Anda dan pemilik." },
          { q: "Apa arti label “Terverifikasi”?", a: "Properti tersebut sudah ditinjau agen kami, baik kondisi fisiknya maupun kelengkapan dokumen dasarnya." },
          { q: "Bisakah saya minta dicarikan properti yang belum ada di website?", a: "Bisa. Ceritakan kriteria Anda dan kami bantu carikan dari jaringan pemilik dan developer kami." },
        ],
      },
      {
        label: "Menjual",
        items: [
          { q: "Bagaimana cara menitipkan properti untuk dijual?", a: "Isi form di halaman Titip Jual atau hubungi kami via WhatsApp. Agen akan menjadwalkan survei dan memberi penilaian harga." },
          { q: "Bagaimana harga jual ditentukan?", a: "Kami membandingkan listing dan transaksi di sekitar properti Anda, mempertimbangkan kondisi dan legalitas, lalu menyepakati harga bersama Anda." },
          { q: "Kapan komisi agen dibayarkan?", a: "Besaran dan waktu pembayaran komisi disepakati secara tertulis di perjanjian titip jual sebelum pemasaran dimulai." },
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
          { q: "Siapa yang mengurus AJB dan balik nama?", a: "AJB dibuat di hadapan notaris/PPAT. Agen kami membantu koordinasi jadwal dan kelengkapan dokumen sampai proses balik nama." },
        ],
      },
    ],
  },

  kpr: {
    hero_title: "Rumah impian dimulai dari cicilan yang nyaman.",
    hero_desc:
      "Hitung perkiraan cicilan, ketahui dokumen yang perlu disiapkan, lalu biarkan agen kami membantu mencari program KPR yang paling sesuai untuk Anda.",
    hero_image: "https://images.unsplash.com/photo-1560520653-9e0e4c89eb11?w=1600&q=80",
    calc_title: "Hitung perkiraan cicilan sebelum survei",
    calc_desc:
      "Gunakan simulasi ini untuk menentukan budget yang nyaman. Agen kami akan membantu membandingkan program KPR dari beberapa bank sesuai profil Anda.",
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
    cta_title: "Bingung pilih bank? Biar agen kami yang bandingkan.",
    cta_desc: "Ceritakan penghasilan dan rumah incaran Anda, kami bantu cari program KPR yang paling masuk akal.",
  },

  titip: {
    hero_title: "Jual properti Anda di harga yang tepat, tanpa repot mengurus semuanya sendiri.",
    hero_desc:
      "Dari penilaian harga sampai tanda tangan di notaris, agen Huniaja mengurus prosesnya. Anda cukup memantau perkembangannya.",
    hero_image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1600&q=80",
    pains_title: "Menjual properti sendiri sering lebih melelahkan dari yang dibayangkan.",
    pains: [
      { title: "Iklan berbulan-bulan tanpa hasil", desc: "Harga yang tidak sesuai pasar membuat properti dilewati calon pembeli." },
      { title: "Waktu habis melayani yang tidak serius", desc: "Telepon dan survei dari orang yang sekadar melihat-lihat." },
      { title: "Ditawar jauh di bawah nilai", desc: "Tanpa data pembanding, posisi tawar penjual jadi lemah." },
    ],
    offers_title: "Satu agen, satu tanggung jawab: properti Anda terjual dengan aman.",
    offers: [
      { title: "Penilaian harga berbasis data", desc: "Kami bandingkan dengan listing dan transaksi di sekitar properti Anda, lalu sepakati harga yang realistis." },
      { title: "Foto & deskripsi profesional", desc: "Properti ditampilkan dengan foto yang rapi dan informasi lengkap supaya pembeli langsung paham nilainya." },
      { title: "Calon pembeli yang terseleksi", desc: "Kami saring kemampuan dan keseriusan pembeli sebelum menjadwalkan survei ke properti Anda." },
      { title: "Transaksi aman di notaris/PPAT", desc: "Kami dampingi negosiasi, PPJB/AJB, hingga balik nama, dan memberi kabar perkembangan secara berkala." },
    ],
    steps_title: "Empat langkah, dari konsultasi sampai dana diterima",
    steps: [
      { title: "Konsultasi", desc: "Ceritakan properti dan target Anda. Kami jelaskan proses dan biaya secara terbuka." },
      { title: "Survei & penilaian", desc: "Agen datang, memeriksa kondisi dan dokumen, lalu memberi rekomendasi harga." },
      { title: "Pemasaran", desc: "Listing tayang di Huniaja dan jaringan pembeli kami, lengkap dengan foto profesional." },
      { title: "Negosiasi & closing", desc: "Kami negosiasikan penawaran terbaik dan urus transaksi sampai dana diterima." },
    ],
    form_title: "Ceritakan properti Anda, kami beri penilaian harga gratis.",
    form_desc: "Agen kami akan menghubungi Anda untuk menjadwalkan survei dan menjelaskan langkah selanjutnya.",
    form_points: [
      "Konsultasi dan penilaian harga tanpa biaya",
      "Komisi dibayar hanya jika properti terjual",
      "Perjanjian tertulis yang jelas sejak awal",
    ],
    faqs: [
      { q: "Apakah ada biaya di awal?", a: "Tidak ada biaya untuk konsultasi dan penilaian harga. Komisi agen hanya dibayarkan setelah properti berhasil terjual, dengan besaran yang disepakati tertulis di awal." },
      { q: "Dokumen apa yang perlu disiapkan?", a: "Sertifikat (SHM/HGB), PBG atau IMB, bukti PBB terakhir, KTP dan KK pemilik. Jika ada dokumen yang belum lengkap, kami bantu arahkan cara melengkapinya." },
      { q: "Berapa lama properti biasanya terjual?", a: "Tergantung lokasi, kondisi, dan harga. Properti dengan harga sesuai pasar umumnya lebih cepat mendapat penawaran serius. Kami memberi laporan perkembangan secara berkala." },
      { q: "Apakah saya tetap bisa menjual sendiri?", a: "Ketentuannya dibahas dan disepakati bersama di perjanjian titip jual, sehingga kedua pihak sama-sama jelas sejak awal." },
    ],
    cta_title: "Masih ragu? Ngobrol dulu saja.",
    cta_desc: "Tanyakan apa pun soal menjual properti. Tanpa kewajiban apa pun.",
  },

  contact: {
    hero_title: "Ceritakan kebutuhan Anda. Agen kami yang akan mengurus sisanya.",
    hero_desc: "Tidak ada pertanyaan yang terlalu kecil. Konsultasi awal dengan agen Huniaja selalu gratis.",
    form_title: "Apa yang bisa kami bantu?",
  },

  terms: {
    title: "Syarat & Ketentuan",
    desc: "Ketentuan ini menjelaskan layanan yang kami berikan, hak dan kewajiban Anda sebagai pengguna, serta batas tanggung jawab Huniaja. Mohon dibaca dengan saksama sebelum menggunakan layanan kami.",
    sections: [
      {
        title: "Ketentuan Umum",
        body: [
          'Huniaja.com ("Huniaja" atau "kami") dikelola oleh PT Harry Harth Corporation. Syarat & Ketentuan ini berlaku bagi setiap orang yang mengakses situs, menggunakan asisten chat, mengisi formulir, atau menggunakan layanan agen Huniaja ("Anda").',
          "Dengan menggunakan layanan kami, Anda menyatakan telah membaca, memahami, dan menyetujui Syarat & Ketentuan ini beserta Kebijakan Privasi Huniaja. Apabila Anda tidak setuju, mohon untuk tidak menggunakan layanan kami.",
          "Layanan ditujukan bagi pengguna yang berusia minimal 18 tahun atau telah cakap hukum menurut peraturan perundang-undangan di Indonesia.",
        ],
      },
      {
        title: "Layanan Huniaja",
        body: [
          "Huniaja adalah layanan agen properti yang mendampingi pembelian dan penjualan rumah, mulai dari pencarian properti, penjadwalan survei, negosiasi harga, pendampingan pengajuan KPR, hingga penandatanganan akad.",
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
        title: "Titip Jual Properti",
        body: [
          "Pemilik yang menitipkan properti menjamin bahwa dirinya adalah pemilik sah atau pihak yang berwenang, dan bahwa seluruh informasi serta dokumen yang diberikan adalah benar.",
          "Huniaja berhak menolak atau menurunkan listing yang informasinya tidak dapat diverifikasi, bermasalah secara hukum, atau tidak sesuai standar kami.",
          "Ketentuan kerja sama, termasuk biaya jasa dan masa pemasaran, dituangkan dalam perjanjian tertulis tersendiri.",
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
          "Huniaja bertindak sebagai perantara dan pendamping. Perjanjian jual beli terjadi antara pembeli dan penjual atau developer, yang masing-masing bertanggung jawab atas kewajibannya.",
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
          "Kebijakan Privasi ini berlaku untuk seluruh layanan Huniaja.com yang dikelola oleh PT Harry Harth Corporation, termasuk situs, asisten chat, formulir, serta komunikasi melalui WhatsApp dan email.",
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
