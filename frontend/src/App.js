import React from "react";
import "./App.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";

import { FloatingWhatsApp } from "./components/AgentHome";
import { Toaster } from "./components/ui/toaster";
import ScrollToTop from "./components/ScrollToTop";
import RouteSeo from "./lib/routeSeo";
import MobileTabBar from "./components/MobileTabBar";
import AppOnboarding from "./components/AppOnboarding";
import LeadBot from "./components/LeadBot";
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
import EcosystemPage from "./pages/ecosystem/EcosystemPage";
import PillarPage from "./pages/ecosystem/PillarPage";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <SiteContentProvider>
          <LangProvider>
            <AuthProvider>
              <ScrollToTop />
              <RouteSeo />
              <AppRoutes />
              <ConditionalWhatsApp />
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

/* Pengalihan dari alamat lama: membawa ?query dan #bagian, supaya tautan lama (mis. /akademi-agen#daftar)
   tetap membuka bagian yang sama. Server (public/.htaccess) juga mengirim 301 untuk alamat yang sama. */
function KeepRedirect({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}

function ArticleRedirect() {
  const { slug } = useParams();
  const { search, hash } = useLocation();
  return <Navigate to={`/insight/${encodeURIComponent(slug || "")}${search}${hash}`} replace />;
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
              <Route path="/mitra" element={<AgentCareerPage />} />
              <Route path="/mitra-academy" element={<AkademiAgenPage />} />
              {/* Alamat lama (P1-5, keputusan K2): tetap bekerja dan mengarah ke alamat baru, ?.. dan #.. ikut terbawa. */}
              <Route path="/untuk-agen" element={<KeepRedirect to="/mitra" />} />
              <Route path="/agen" element={<KeepRedirect to="/mitra" />} />
              <Route path="/akademi-agen" element={<KeepRedirect to="/mitra-academy" />} />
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
      <Route path="/ekosistem" element={<EcosystemPage />} />
      <Route path="/ekosistem/:pilar" element={<PillarPage />} />
      <Route path="/konsultasi" element={<Navigate to="/kontak" replace />} />
      <Route path="/insight" element={<BeritaPage />} />
      <Route path="/insight/:slug" element={<BeritaDetailPage />} />
      {/* Alamat lama (P1-5, keputusan K1) */}
      <Route path="/berita" element={<KeepRedirect to="/insight" />} />
      <Route path="/berita/:slug" element={<ArticleRedirect />} />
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
      {!app && <FloatingWhatsApp />}
      <MobileTabBar />
      {!app && <AppOnboarding />}
      {!app && <LeadBot />}
    </>
  );
}

export default App;
