import React from "react";
import "./App.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";

import { FloatingWhatsApp } from "./components/AgentHome";
import { Toaster } from "./components/ui/toaster";
import ScrollToTop from "./components/ScrollToTop";
import MobileTabBar from "./components/MobileTabBar";
import AppOnboarding from "./components/AppOnboarding";
import LeadBot from "./components/LeadBot";
import LiveDeskWidget from "./components/LiveDeskWidget";
import LoginPrompt from "./components/LoginPrompt";
import { AuthProvider } from "./context/AuthContext";
import { LangProvider } from "./lib/i18n";
import { SiteContentProvider } from "./content/SiteContent";

import KprPage from "./pages/KprPage";
import TitipJualPage from "./pages/TitipJualPage";
import TentangKamiPage from "./pages/TentangKamiPage";
import KontakPage from "./pages/KontakPage";
import NotFoundPage from "./pages/NotFoundPage";
import SKPage from "./pages/SKPage";
import KebijakanPrivasiPage from "./pages/KebijakanPrivasiPage";
import FAQPage from "./pages/FAQPage";
import KarirPage from "./pages/KarirPage";
import BeritaPage from "./pages/BeritaPage";
import BeritaDetailPage from "./pages/BeritaDetailPage";
import SearchPage from "./pages/market/SearchPage";
import MarketHome from "./pages/market/MarketHome";
import DeveloperPartnershipPage from "./pages/market/DeveloperPartnershipPage";
import InvestorPartnershipPage from "./pages/InvestorPartnershipPage";
import AgentCareerPage from "./pages/market/AgentCareerPage";
import PropertyDetailPage from "./pages/PropertyDetailPage";
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import LiveDeskPage from "./pages/admin/LiveDeskPage";
import LoginPage from "./pages/LoginPage";
import { LupaPasswordPage, ResetPasswordPage, VerifikasiEmailPage } from "./pages/PasswordPages";
import AuthCallback from "./pages/AuthCallback";
import PromoPage from "./pages/PromoPage";
import MitraProfilePage from "./pages/market/MitraProfilePage";
import ProjectsPage, { ComparePage } from "./pages/market/ProjectsPage";
import ProjectDetailPage from "./pages/market/ProjectDetailPage";
import DashboardPage from "./pages/market/DashboardPage";
import WishlistPage from "./pages/WishlistPage";
import AkademiAgenPage from "./pages/market/AkademiAgenPage";
import SertifikatPage from "./pages/market/SertifikatPage";
import BookingRequestPage from "./pages/market/BookingRequestPage";
import DeveloperDirectoryPage from "./pages/market/DeveloperDirectoryPage";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <SiteContentProvider>
          <LangProvider>
            <AuthProvider>
              <ScrollToTop />
              <AppRoutes />
              <ConditionalWhatsApp />
              {/* Jendela "Masuk dulu" untuk tombol Favorit/Booking pengunjung + lanjutan favorit setelah masuk */}
              <LoginPrompt />
            </AuthProvider>
          </LangProvider>
        </SiteContentProvider>
      </BrowserRouter>
      <Toaster />
    </div>
  );
}

// Halaman layanan lain (home service, digital marketing, investasi, AI, CSR,
// kerjasama) sementara ditutup: website fokus sebagai agen penjualan properti.
const RETIRED = [
  "/kerjasama",
  "/csr",
  "/ai-assistant",
  "/layanan/*",
];

/* Alamat yang sempat tayang saat uji Property Ecosystem (24-25 Des) dikembalikan ke alamat lama,
   supaya tautan yang sudah tersebar tidak 404. ?query dan #bagian ikut terbawa. Server (.htaccess) juga 301. */
function KeepRedirect({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}

function ArticleRedirect() {
  const { slug } = useParams();
  const { search, hash } = useLocation();
  return <Navigate to={`/berita/${encodeURIComponent(slug || "")}${search}${hash}`} replace />;
}

function AppRoutes() {
  const location = useLocation();
  // Emergent auth callback fragment
  if (location.hash?.includes("session_id=")) {
    return <AuthCallback />;
  }
  return (
    <Routes>
      <Route path="/" element={<MarketHome />} />
              <Route path="/jasa-agen" element={<Navigate to="/" replace />} />
              <Route path="/developer-partnership" element={<DeveloperPartnershipPage />} />
              <Route path="/investor-partnership" element={<InvestorPartnershipPage />} />
              <Route path="/untuk-developer" element={<Navigate to="/developer-partnership" replace />} />
              <Route path="/untuk-agen" element={<AgentCareerPage />} />
              <Route path="/agen" element={<Navigate to="/untuk-agen" replace />} />
              <Route path="/akademi-agen" element={<AkademiAgenPage />} />
              <Route path="/mitra" element={<KeepRedirect to="/untuk-agen" />} />
              <Route path="/mitra-academy" element={<KeepRedirect to="/akademi-agen" />} />
              <Route path="/sertifikat" element={<SertifikatPage />} />
              <Route path="/sertifikat/:code" element={<SertifikatPage />} />
      <Route path="/cari-properti" element={<SearchPage />} />
              <Route path="/cari-properti/lokasi/:city" element={<SearchPage />} />
              <Route path="/cari-properti/kategori/:category" element={<SearchPage />} />
      <Route path="/beli" element={<SearchPage />} />
      <Route path="/properti/:id" element={<PropertyDetailPage />} />
      <Route path="/pasang-iklan" element={<TitipJualPage />} />
      <Route path="/titip-jual" element={<TitipJualPage />} />
      <Route path="/kpr" element={<KprPage />} />
      <Route path="/konsultasi" element={<Navigate to="/kontak" replace />} />
      <Route path="/berita" element={<BeritaPage />} />
      <Route path="/berita/:slug" element={<BeritaDetailPage />} />
      <Route path="/insight" element={<KeepRedirect to="/berita" />} />
      <Route path="/insight/:slug" element={<ArticleRedirect />} />
      <Route path="/ekosistem" element={<Navigate to="/" replace />} />
      <Route path="/ekosistem/*" element={<Navigate to="/" replace />} />
      <Route path="/tentang-kami" element={<TentangKamiPage />} />
      <Route path="/kontak" element={<KontakPage />} />
      <Route path="/karir" element={<KarirPage />} />
      <Route path="/faq" element={<FAQPage />} />
      <Route path="/pusat-bantuan" element={<Navigate to="/faq" replace />} />
      <Route path="/syarat-ketentuan" element={<SKPage />} />
      <Route path="/kebijakan-privasi" element={<KebijakanPrivasiPage />} />
      <Route path="/promo/:slug" element={<PromoPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/live-desk" element={<LiveDeskPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/lupa-password" element={<LupaPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verifikasi-email" element={<VerifikasiEmailPage />} />
      <Route path="/akun" element={<DashboardPage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/developer" element={<DeveloperDirectoryPage />} />
      <Route path="/developer/:slug" element={<DeveloperDirectoryPage />} />
      <Route path="/proyek" element={<ProjectsPage />} />
      <Route path="/proyek/:id" element={<ProjectDetailPage />} />
      <Route path="/permintaan-booking" element={<BookingRequestPage />} />
      <Route path="/permintaan-booking/:id" element={<BookingRequestPage />} />
      <Route path="/bandingkan" element={<ComparePage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
      <Route path="/mitra/:code" element={<MitraProfilePage />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      {RETIRED.map((p) => (
        <Route key={p} path={p} element={<Navigate to="/" replace />} />
      ))}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

/* Bagian kerangka global yang mengambang: menu bawah HP tampil di semua halaman, termasuk Profil
   (/akun) dan Dashboard. Pengecualian hanya halaman fokus yang punya tombol kembali sendiri:
   masuk/daftar, callback login, admin (punya kerangka sendiri), dan landing page iklan. */
function ConditionalWhatsApp() {
  const { pathname } = useLocation();
  if (pathname.startsWith("/admin")) return null;
  if (pathname === "/login" || pathname.startsWith("/auth/")) return null;
  // Landing page iklan: tanpa tombol WA mengambang/asisten, supaya hanya yang lolos kuis yang masuk WA
  if (pathname.startsWith("/promo/")) return null;
  // Profil dan Dashboard: menu bawah tetap ada; tombol WA, asisten, dan sambutan aplikasi tidak
  const app = pathname === "/dashboard" || pathname === "/akun";
  return (
    <>
      {/* Chat website Huniaja Customer Care; selama API Live Desk belum aktif tetap tombol WhatsApp lama */}
      {!app && <LiveDeskWidget fallback={<FloatingWhatsApp />} />}
      <MobileTabBar />
      {!app && <AppOnboarding />}
      {!app && <LeadBot />}
    </>
  );
}

export default App;
