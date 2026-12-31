import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  FileCheck2,
  Globe,
  GraduationCap,
  Home,
  LayoutGrid,
  LogIn,
  Mail,
  MapPin,
  Paperclip,
  Phone,
  Play,
  Search,
  UserCheck,
} from 'lucide-react';
import { ResilientImage } from './ResilientImage';

function SocialGlyph({ type, className = 'w-4 h-4' }) {
  if (type === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (type === 'youtube') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
      </svg>
    );
  }
  if (type === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V22h3.3Z" />
      </svg>
    );
  }
  if (type === 'tiktok') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M19.3 6.7a4.8 4.8 0 0 1-3.1-4.3h-3.1v13a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V8.9a7.8 7.8 0 0 0 4.5 1.4V7.2c-.5 0-1-.2-1.4-.5Z" />
      </svg>
    );
  }
  if (type === 'mail') {
    return <Mail className={className} aria-hidden="true" />;
  }
  return <Globe className={className} aria-hidden="true" />;
}

export default function MobileLobbyApp({
  user,
  isScrolled,
  heroBgImg,
  heroGateImg,
  modelStematelImg,
  heroBarData = [],
  posters = [],
  facilities = [],
  channels = [],
  footerSocials = [],
  onPrimaryAccess,
  onGoToPublic,
  onOpenVideo,
  onPreviewPoster,
}) {
  const [activePoster, setActivePoster] = useState(Math.min(2, Math.max(0, posters.length - 1)));
  const posterTouchStartX = useRef(null);

  const handlePrevPoster = () => {
    if (posters.length === 0) return;
    setActivePoster((prev) => (prev - 1 + posters.length) % posters.length);
  };

  const handleNextPoster = () => {
    if (posters.length === 0) return;
    setActivePoster((prev) => (prev + 1) % posters.length);
  };

  const getPosterOffset = (index) => {
    const len = posters.length;
    if (!len) return 0;
    let diff = index - activePoster;
    const half = Math.floor(len / 2);
    if (diff > half) diff -= len;
    if (diff < -half) diff += len;
    return diff;
  };

  const currentPoster = posters[activePoster] || null;

  return (
    <div className="md:hidden min-h-screen bg-white text-zinc-900 flex flex-col overflow-x-clip">
      {/* 1. HEADER MOBILE BERSIH — IDENTIK DENGAN DESKTOP (LOGO + PILL AKSI + NEXTGEN) */}
      <header
        className={`fixed top-0 inset-x-0 z-40 h-14 px-4 flex items-center justify-between gap-2 transition-all duration-200 ${
          isScrolled
            ? 'bg-white/95 backdrop-blur-md border-b border-zinc-200/90 shadow-xs'
            : 'bg-gradient-to-b from-[#CD0B20]/75 via-[#CD0B20]/30 to-transparent'
        }`}
      >
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Beranda SMK Telkom Purwokerto"
          className="flex items-center shrink-0 cursor-pointer"
        >
          <img
            src="/logo-smk-telkom.png"
            alt="Logo SMK Telkom Purwokerto"
            className={`h-7 w-auto object-contain transition-all duration-200 ${
              isScrolled ? '' : 'brightness-0 invert'
            }`}
          />
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrimaryAccess}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-[11px] font-bold uppercase tracking-[0.04em] active:scale-95 transition-all cursor-pointer ${
              isScrolled
                ? 'bg-[#CD0B20] text-white shadow-xs'
                : 'bg-white text-[#CD0B20] shadow-md shadow-black/15'
            }`}
          >
            <span>{user ? 'Dashboard' : 'Login'}</span>
          </button>

          <div
            className={`hidden min-[360px]:block h-4 w-px shrink-0 transition-colors ${
              isScrolled ? 'bg-zinc-200' : 'bg-white/35'
            }`}
            aria-hidden="true"
          />

          <img
            src="/logo-nextgen-telkom.png"
            alt="Logo NextGen Telkom"
            className={`hidden min-[360px]:block h-4.5 w-auto object-contain shrink-0 transition-all duration-200 ${
              isScrolled ? '' : 'brightness-0 invert'
            }`}
          />
        </div>
      </header>

      {/* 2. HERO MERAH ARSITEKTUR KACA TELKOM — VISUAL IDENTIK DENGAN DESKTOP, RINGAN TANPA LAG */}
      <section
        aria-label="Beranda Utama Mobile"
        className="relative overflow-hidden bg-[#CD0B20] pt-[68px] pb-5"
      >
        {/* Latar Arsitektur Kaca Modern Merah Telkom (#CD0B20) Jelas & Cerah Sama Persis Desktop */}
        <div className="absolute inset-0 bg-[#CD0B20]" aria-hidden="true" />
        <div
          className="absolute inset-0 pointer-events-none select-none overflow-hidden"
          aria-hidden="true"
        >
          <ResilientImage
            src={heroBgImg}
            alt=""
            eager
            className="w-full h-full object-cover object-[60%_48%]"
          />
          {/* Veil lembut bagian atas agar logo & judul putih tetap kontras tajam tanpa menggelapkan kaca merah */}
          <div className="absolute inset-x-0 top-0 h-52 bg-gradient-to-b from-[#CD0B20]/75 via-[#CD0B20]/25 to-transparent" />
          <div className="absolute inset-0 bg-[#CD0B20]/8" />
        </div>

        {/* Transisi Putih Bersih Halus di Dasar agar Menyatu Mulus ke Section Berikutnya seperti Desktop */}
        <div
          className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-white via-white/85 to-transparent pointer-events-none z-10"
          aria-hidden="true"
        />

        {/* Headline & 3-Pill CTA — Mengikuti Hirarki & Warna Desktop */}
        <div className="relative z-20 max-w-md mx-auto px-4 text-center space-y-2.5 pt-1">
          <h1 className="font-display text-[30px] min-[390px]:text-[33px] font-extrabold tracking-[-0.03em] leading-[1.08] drop-shadow-[0_6px_22px_rgba(105,0,14,0.34)]">
            <span className="text-white block">Kelola Persuratan</span>
            <span className="block mt-0.5">
              <span className="bg-gradient-to-r from-[#FFF3C4] via-[#FFE082] to-[#FFD25A] bg-clip-text text-transparent">
                Tertib &amp; Terintegrasi
              </span>
              <span className="text-white">.</span>
            </span>
          </h1>
          <p className="text-[12.5px] leading-[1.52] text-white/95 max-w-[325px] mx-auto drop-shadow-[0_2px_10px_rgba(95,0,12,0.3)]">
            Portal Administrasi Tata Usaha SMK Telkom Purwokerto untuk Agenda Masuk, Agenda Keluar, Disposisi Pimpinan, dan Layanan Surat Sekolah.
          </p>

          <div className="pt-1.5 flex flex-col items-center gap-2 max-w-[330px] mx-auto">
            <button
              type="button"
              onClick={onPrimaryAccess}
              className="w-full inline-flex items-center justify-between gap-2.5 h-10.5 pl-5 pr-1.5 rounded-full bg-white text-[#CD0B20] text-xs font-extrabold tracking-[0.02em] shadow-[0_12px_28px_-8px_rgba(90,0,10,0.45)] active:scale-[0.98] transition-transform cursor-pointer"
            >
              <span className="mx-auto pl-4">
                {user ? 'Buka Dashboard Saya' : 'Masuk Guru & Staf (NIP)'}
              </span>
              <span className="w-7.5 h-7.5 rounded-full bg-[#CD0B20] text-white flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </button>

            <div className="w-full grid grid-cols-12 gap-2">
              <button
                type="button"
                onClick={onGoToPublic || onPrimaryAccess}
                className="col-span-7 inline-flex items-center justify-center gap-1.5 h-9.5 px-3 rounded-full bg-[#18181B]/90 border border-white/25 text-white text-[11.5px] font-bold shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)] active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
              >
                <span>Layanan Siswa &amp; Tamu</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenVideo}
                className="col-span-5 inline-flex items-center justify-center gap-1.5 h-9.5 px-3 rounded-full bg-white/15 backdrop-blur-xs border border-white/50 text-white text-[11.5px] font-semibold active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                <span>Panduan</span>
              </button>
            </div>
          </div>
        </div>

        {/* Strip Kartu Showcase Ikonik (Desain & Detail Sama Persis 7 Kartu Web Desktop, Pure CSS Swipe 0 Lag) */}
        <div
          aria-label="Sorotan Fitur Utama"
          className="relative z-20 mt-6 flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar px-4 pt-1 pb-3"
        >
          {/* Card 1: Ketertiban di Setiap Nomor Surat (Kartu Fokus Tengah Desktop) */}
          <button
            type="button"
            onClick={onPrimaryAccess}
            className="snap-center shrink-0 w-[174px] h-[202px] rounded-2xl bg-white border border-white shadow-[0_18px_38px_-14px_rgba(90,0,10,0.34)] p-3.5 flex flex-col justify-between text-left text-zinc-900 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <div>
              <p className="font-display text-[12.5px] font-bold leading-snug text-zinc-900">
                Ketertiban di Setiap Nomor Surat
              </p>
              <p className="font-mono text-[9.5px] font-semibold text-[#CD0B20] mt-1 truncate">
                SMKTEL.001/SIS/DOY
              </p>
            </div>
            <div className="relative h-16 w-full">
              <svg viewBox="0 0 180 80" className="w-full h-full overflow-visible" aria-hidden="true">
                <defs>
                  <linearGradient id="mobTrendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#CD0B20" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#CD0B20" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0 68 C 28 62, 46 44, 72 48 C 98 52, 118 22, 146 26 C 160 28, 170 14, 180 8 L 180 80 L 0 80 Z"
                  fill="url(#mobTrendGrad)"
                />
                <path
                  d="M 0 68 C 28 62, 46 44, 72 48 C 98 52, 118 22, 146 26 C 160 28, 170 14, 180 8"
                  fill="none"
                  stroke="#CD0B20"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="180" cy="8" r="3.5" fill="#CD0B20" />
              </svg>
            </div>
            <div className="flex items-center justify-between text-[9.5px] text-zinc-400 font-mono">
              <span>Anti Ganda</span>
              <span className="text-zinc-700 font-semibold">Otomatis</span>
            </div>
          </button>

          {/* Card 2: Obsidian TS Card (Identik Desktop) */}
          <button
            type="button"
            onClick={onPrimaryAccess}
            className="snap-center shrink-0 w-[174px] h-[202px] rounded-2xl bg-[#111113] border border-white/20 shadow-[0_18px_38px_-14px_rgba(0,0,0,0.5)] p-4 flex flex-col justify-between text-left text-white active:scale-[0.98] transition-transform cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-[#CD0B20] text-white font-display font-extrabold text-xs flex items-center justify-center shadow-sm">
              TS
            </span>
            <p className="font-display text-[12px] leading-[1.4] font-medium text-zinc-400">
              <strong className="text-white font-bold">Sistem</strong> yang memadukan{' '}
              <strong className="text-white font-semibold">Agenda Masuk</strong>,{' '}
              <strong className="text-white font-semibold">Disposisi</strong>, dan{' '}
              <span className="text-red-400 font-semibold">Arsip Cloud</span> sekolah.
            </p>
            <span className="font-mono text-[9.5px] text-zinc-500">
              Tata Usaha · Purwokerto
            </span>
          </button>

          {/* Card 3: Disposisi & Scan (Kaca Transparan Merah Signature Desktop) */}
          <button
            type="button"
            onClick={onPrimaryAccess}
            className="snap-center shrink-0 w-[174px] h-[202px] rounded-2xl bg-[#CD0B20]/80 backdrop-blur-md border border-white/45 shadow-[0_18px_38px_-14px_rgba(90,0,10,0.4)] p-4 flex flex-col items-center justify-center text-center gap-2.5 text-white active:scale-[0.98] transition-transform cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-white text-[#CD0B20] flex items-center justify-center shadow-md">
              <FileCheck2 className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-display text-[13.5px] font-bold leading-tight">
                Disposisi &amp; Scan
              </p>
              <p className="text-[10.5px] text-white/90 leading-snug">
                Instruksi pimpinan &amp; pratinjau PDF
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-white/95">
              <Paperclip className="w-3 h-3" aria-hidden="true" />
              PDF / Foto
            </span>
          </button>

          {/* Card 4: Foto Gerbang SMK Telkom (Dengan Pill Putih Mengambang Sama Persis Desktop) */}
          {heroGateImg && (
            <button
              type="button"
              onClick={onPrimaryAccess}
              className="snap-center shrink-0 w-[174px] h-[202px] rounded-2xl bg-zinc-900 border-2 border-white/85 shadow-[0_18px_38px_-14px_rgba(70,0,10,0.38)] overflow-hidden relative text-left active:scale-[0.98] transition-transform cursor-pointer"
            >
              <ResilientImage
                src={heroGateImg}
                alt="Gerbang SMK Telkom Purwokerto"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <div className="absolute inset-x-2 bottom-2 bg-white/95 backdrop-blur-xs rounded-xl p-2 shadow-sm grid grid-cols-2 divide-x divide-zinc-200">
                <div className="pr-1.5">
                  <p className="text-[8.5px] font-medium text-zinc-500">Agenda Masuk</p>
                  <p className="font-mono text-[10.5px] font-bold text-zinc-950 mt-0.5">Terarsip</p>
                </div>
                <div className="pl-1.5">
                  <p className="text-[8.5px] font-medium text-zinc-500">Format Baku</p>
                  <p className="font-mono text-[10.5px] font-bold text-[#CD0B20] mt-0.5">SMKTEL</p>
                </div>
              </div>
            </button>
          )}

          {/* Card 5: Booking Jadwal (Identik Desktop dengan Anti Bentrok) */}
          <button
            type="button"
            onClick={onPrimaryAccess}
            className="snap-center shrink-0 w-[174px] h-[202px] rounded-2xl bg-white/95 border border-white shadow-[0_18px_38px_-14px_rgba(90,0,10,0.34)] p-3.5 flex flex-col justify-between text-left text-zinc-900 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold text-[#CD0B20]">Booking Jadwal</span>
              <CalendarDays className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <div className="p-2 rounded-lg bg-zinc-50 border border-zinc-200/80">
                <p className="text-[10px] font-bold text-zinc-900 truncate">Lapangan Utama</p>
                <p className="font-mono text-[8.5px] text-zinc-500 mt-0.5">08 Jan · Disetujui</p>
              </div>
              <div className="p-2 rounded-lg bg-amber-50/75 border border-amber-200/70">
                <p className="text-[10px] font-semibold text-amber-900 truncate">Antrian #1</p>
                <p className="font-mono text-[8.5px] text-amber-700 mt-0.5">Naik Otomatis</p>
              </div>
            </div>
            <p className="font-display text-[15px] font-extrabold text-zinc-950 leading-none">
              Anti Bentrok
            </p>
          </button>

          {/* Card 6: Standar Penomoran 7 Unit Resmi (3 Bar Identik Desktop) */}
          <button
            type="button"
            onClick={onPrimaryAccess}
            className="snap-center shrink-0 w-[174px] h-[202px] rounded-2xl bg-white border border-white shadow-[0_18px_38px_-14px_rgba(90,0,10,0.34)] p-3.5 flex flex-col justify-between text-left text-zinc-900 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <div>
              <p className="text-[9.5px] font-medium text-zinc-400">Standar Penomoran</p>
              <p className="font-display text-base font-extrabold text-zinc-950 mt-0.5">
                7 Unit <span className="text-xs font-semibold text-[#CD0B20]">Resmi</span>
              </p>
            </div>
            <div className="space-y-2 text-[10px]">
              {[
                { name: 'Kesiswaan', code: 'SIS', pct: '82%' },
                { name: 'Kurikulum', code: 'KUR', pct: '68%' },
                { name: 'Sarpras', code: 'SAR', pct: '56%' },
              ].map((u) => (
                <div key={u.code} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-semibold text-zinc-700">{u.name}</span>
                    <span className="font-mono text-zinc-400">{u.code}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                    <div className="h-full rounded-full bg-[#CD0B20]" style={{ width: u.pct }} />
                  </div>
                </div>
              ))}
            </div>
          </button>

          {/* Card 7: Statistik 7 Unit Sekolah */}
          <button
            type="button"
            onClick={onPrimaryAccess}
            className="snap-center shrink-0 w-[174px] h-[202px] rounded-2xl bg-white/95 border border-white shadow-[0_18px_38px_-14px_rgba(90,0,10,0.34)] p-3.5 flex flex-col justify-between text-left text-zinc-900 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <div>
              <p className="text-[9.5px] font-semibold text-[#CD0B20]">Agenda Keluar</p>
              <p className="font-display text-xs font-bold text-zinc-900 leading-snug mt-0.5">
                Statistik 7 Unit Sekolah
              </p>
            </div>
            <div className="flex items-end justify-between gap-1 h-24 pt-2">
              {(heroBarData.length > 0
                ? heroBarData
                : [
                    { code: 'SIS', height: 78 },
                    { code: 'KUR', height: 64 },
                    { code: 'HUM', height: 86 },
                    { code: 'SAR', height: 52 },
                    { code: 'LOG', height: 44 },
                    { code: 'UM', height: 92 },
                    { code: 'SDM', height: 58 },
                  ]
              ).map((bar) => (
                <div key={bar.code} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <div
                    className="w-full rounded-t-sm bg-gradient-to-t from-[#CD0B20] to-red-400/85"
                    style={{ height: `${Math.max(24, Math.min(100, bar.height))}%` }}
                  />
                  <span className="text-[7px] font-mono text-zinc-400">{bar.code}</span>
                </div>
              ))}
            </div>
          </button>
        </div>

        {/* Baris Penegasan Institusional Bersih di Dasar Transisi Putih — Identik Desktop */}
        <div className="relative z-20 mt-1 px-4 text-center space-y-0.5">
          <p className="text-[11.5px] font-semibold text-[#CD0B20] tracking-tight">
            Sistem Administrasi Persuratan Resmi · SMK Telkom Purwokerto
          </p>
          <p className="text-[10.5px] text-zinc-600 leading-snug">
            Agenda Masuk &amp; Keluar · Disposisi Pimpinan · Booking Fasilitas · Sinkron Cloud Real-Time
          </p>
        </div>
      </section>

      {/* 3. KONTEN UTAMA — MENYATU HALUS DARI TRANSISI PUTIH HERO */}
      <main className="flex-1 relative z-20 px-4 pt-4 pb-24 max-w-md w-full mx-auto space-y-5 bg-white">
        {/* A. DUA KARTU PERAN UTAMA (SANGAT JELAS UNTUK GURU & SISWA) */}
        <section aria-label="Pilih Peran Layanan" className="space-y-3">
          {/* Kartu 1: Guru, Staf & Pimpinan */}
          <button
            type="button"
            onClick={onPrimaryAccess}
            className="w-full rounded-2xl bg-white border-2 border-[#CD0B20]/20 p-4 text-left shadow-[0_10px_26px_-14px_rgba(15,23,42,0.18)] active:scale-[0.985] transition-transform cursor-pointer space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 rounded-2xl bg-[#CD0B20] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <UserCheck className="w-5.5 h-5.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider text-[#CD0B20]">
                    Untuk Guru, Staf &amp; Pimpinan
                  </span>
                  <h2 className="font-display text-[17px] font-extrabold text-zinc-950 leading-tight mt-0.5">
                    {user ? `Buka Dashboard (${user.nama?.split(' ')[0]})` : 'Masuk Guru & Staf (NIP)'}
                  </h2>
                </div>
              </div>
              <span className="w-8 h-8 rounded-full bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0 mt-1">
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>

            <p className="text-[12.5px] text-zinc-600 leading-relaxed">
              Ajukan <strong>Surat Tugas</strong>, <strong>Pengantar Lomba</strong>,{' '}
              <strong>Dispen Siswa</strong>, unggah <strong>Sertifikat</strong>, cek{' '}
              <strong>Disposisi</strong> &amp; <strong>Tagihan Perpus</strong>.
            </p>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-xs font-bold text-[#CD0B20]">
              <span>{user ? 'Lanjut ke Panel Kerja Anda' : 'Login pakai NIP & Password'}</span>
              <span>Masuk →</span>
            </div>
          </button>

          {/* Kartu 2: Siswa, Alumni & Tamu */}
          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="w-full rounded-2xl bg-white border border-zinc-200/95 p-4 text-left shadow-[0_8px_20px_-14px_rgba(15,23,42,0.14)] active:scale-[0.985] transition-transform cursor-pointer space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 rounded-2xl bg-zinc-900 text-[#FFE082] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5.5 h-5.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                    Tanpa Login · Akses Cepat
                  </span>
                  <h2 className="font-display text-[17px] font-extrabold text-zinc-950 leading-tight mt-0.5">
                    Layanan Siswa, Alumni &amp; Tamu
                  </h2>
                </div>
              </div>
              <span className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0 mt-1">
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>

            <p className="text-[12.5px] text-zinc-600 leading-relaxed">
              Ajukan <strong>SKKB</strong>, <strong>Siswa Aktif</strong>,{' '}
              <strong>Kartu Syarat Ijazah</strong>, <strong>Observasi / Riset</strong>, dan{' '}
              <strong>Lacak Status Resi</strong>.
            </p>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-xs font-bold text-zinc-800">
              <span>Langsung isi formulir tanpa akun</span>
              <span>Buka →</span>
            </div>
          </button>
        </section>

        {/* B. PINTASAN CEPAT 4 TOMBOL */}
        <section aria-label="Pintasan Cepat" className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-zinc-200/90 text-left active:scale-[0.98] transition-transform cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
              <Search className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-900 truncate">Lacak Resi</p>
              <p className="text-[10.5px] text-zinc-500 truncate">Cek progres surat</p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenVideo}
            className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-zinc-200/90 text-left active:scale-[0.98] transition-transform cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-900 truncate">Panduan</p>
              <p className="text-[10.5px] text-zinc-500 truncate">Cara pakai singkat</p>
            </div>
          </button>

          <a
            href="tel:+62281632138"
            className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-zinc-200/90 text-left active:scale-[0.98] transition-transform"
          >
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-900 truncate">Telepon TU</p>
              <p className="text-[10.5px] text-zinc-500 font-mono truncate">(0281) 632138</p>
            </div>
          </a>

          <a
            href="mailto:office@smktelkom-pwt.sch.id"
            className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-zinc-200/90 text-left active:scale-[0.98] transition-transform"
          >
            <span className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-900 truncate">Email TU</p>
              <p className="text-[10.5px] text-zinc-500 truncate">office@smktelkom...</p>
            </div>
          </a>
        </section>

        {/* C. GALERI POSTER STEMATEL — GAYA KIPAS SAMA PERSIS DESKTOP (TOUCH SWIPE + LAZY LOAD) */}
        {posters.length > 0 && (
          <section
            aria-label="Galeri Poster Stematel"
            className="rounded-2xl bg-white border border-zinc-200/90 p-4 space-y-3 overflow-hidden"
          >
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#CD0B20]">
                  Galeri Stematel
                </p>
                <h2 className="font-display text-[17px] font-extrabold text-zinc-950 leading-tight mt-0.5">
                  Info &amp; Poster Sekolah
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevPoster}
                  aria-label="Poster sebelumnya"
                  className="w-8 h-8 rounded-full border border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-[#CD0B20] hover:text-[#CD0B20] flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextPoster}
                  aria-label="Poster berikutnya"
                  className="w-8 h-8 rounded-full border border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-[#CD0B20] hover:text-[#CD0B20] flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Fanned Poster Stage */}
            <div
              onTouchStart={(e) => {
                posterTouchStartX.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                if (posterTouchStartX.current === null) return;
                const endX = e.changedTouches[0]?.clientX ?? posterTouchStartX.current;
                const delta = endX - posterTouchStartX.current;
                posterTouchStartX.current = null;
                if (delta > 36) handlePrevPoster();
                else if (delta < -36) handleNextPoster();
              }}
              className="relative h-[245px] flex items-center justify-center select-none touch-pan-y"
            >
              {posters.map((poster, idx) => {
                const offset = getPosterOffset(idx);
                if (Math.abs(offset) > 1) return null;
                const isCenter = offset === 0;
                const transform = isCenter
                  ? 'translateX(0) scale(1) rotate(0deg)'
                  : offset < 0
                  ? 'translateX(-86px) scale(0.84) rotate(-6deg)'
                  : 'translateX(86px) scale(0.84) rotate(6deg)';

                return (
                  <button
                    key={poster.id}
                    type="button"
                    onClick={() => {
                      if (isCenter) {
                        onPreviewPoster?.(poster);
                      } else {
                        setActivePoster(idx);
                      }
                    }}
                    style={{
                      transform,
                      zIndex: isCenter ? 20 : 10,
                      opacity: isCenter ? 1 : 0.72,
                    }}
                    className="absolute w-[178px] h-[228px] rounded-[20px] overflow-hidden bg-zinc-100 border-2 border-white shadow-[0_14px_30px_-14px_rgba(15,23,42,0.35)] transition-all duration-300 cursor-pointer"
                  >
                    <ResilientImage
                      src={poster.image}
                      alt={poster.title}
                      className="w-full h-full object-cover object-center"
                    />
                    {isCenter && (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[9.5px] font-bold tracking-wide">
                        {poster.label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {currentPoster && (
              <div className="text-center space-y-1 pt-0.5">
                <p className="font-display text-sm font-bold text-zinc-950">
                  {currentPoster.title}
                </p>
                <p className="text-[11.5px] text-zinc-500 leading-snug line-clamp-2">
                  {currentPoster.caption}
                </p>
                <div className="flex items-center justify-center gap-1.5 pt-1.5">
                  {posters.map((p, idx) => (
                    <button
                      key={`dot-${p.id}`}
                      type="button"
                      onClick={() => setActivePoster(idx)}
                      aria-label={`Lihat poster ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === activePoster ? 'w-5 bg-[#CD0B20]' : 'w-1.5 bg-zinc-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* D. FASILITAS SEKOLAH — HORIZONTAL SNAP SWIPE (LAZY-LOADED) */}
        {facilities.length > 0 && (
          <section aria-label="Fasilitas SMK Telkom Purwokerto" className="space-y-2.5">
            <div className="flex items-end justify-between px-0.5">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#CD0B20]">
                  Lingkungan Kampus
                </p>
                <h2 className="font-display text-[17px] font-extrabold text-zinc-950 leading-tight mt-0.5">
                  Fasilitas SMK Telkom
                </h2>
              </div>
              <span className="text-[11px] font-medium text-zinc-400">Geser →</span>
            </div>

            <div className="-mx-4 px-4 flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1">
              {facilities.map((item) => (
                <article
                  key={item.id}
                  className="snap-center shrink-0 w-[248px] rounded-2xl bg-white border border-zinc-200/90 overflow-hidden shadow-[0_6px_18px_-12px_rgba(15,23,42,0.16)]"
                >
                  <div className="relative h-32 bg-zinc-900">
                    <ResilientImage
                      src={item.image}
                      alt={item.title}
                      className={`w-full h-full object-cover ${item.imagePos || 'object-center'}`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-white/90 text-zinc-900 font-mono text-[10px] font-bold">
                      {item.step}
                    </span>
                    <h3 className="absolute inset-x-3 bottom-2.5 font-display text-sm font-extrabold text-white leading-tight">
                      {item.title}
                    </h3>
                  </div>
                  <p className="p-3 text-[11.5px] text-zinc-600 leading-relaxed line-clamp-2">
                    {item.description}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* E. 3 LANGKAH MUDAH */}
        <section
          aria-label="Cara Penggunaan Singkat"
          className="rounded-2xl bg-white border border-zinc-200/90 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[15px] font-extrabold text-zinc-950">
              Cara Pakai dalam 3 Langkah
            </h2>
            <span className="text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
              Simpel
            </span>
          </div>

          <ol className="space-y-2.5 text-xs text-zinc-600">
            <li className="flex items-start gap-2.5">
              <span className="w-5.5 h-5.5 rounded-full bg-[#CD0B20] text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div>
                <p className="font-bold text-zinc-900">Pilih Menu Sesuai Peran</p>
                <p className="text-[11.5px] leading-snug mt-0.5">
                  Guru/Staf klik <strong>Masuk Guru &amp; Staf (NIP)</strong>; Siswa/Tamu klik{' '}
                  <strong>Layanan Siswa &amp; Tamu</strong>.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5.5 h-5.5 rounded-full bg-[#CD0B20] text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                <p className="font-bold text-zinc-900">Isi Formulir Singkat</p>
                <p className="text-[11.5px] leading-snug mt-0.5">
                  Nama guru &amp; siswa tinggal pilih dari daftar, format surat dirapikan otomatis.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5.5 h-5.5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-bold text-zinc-900">Pantau &amp; Cetak Kapan Saja</p>
                <p className="text-[11.5px] leading-snug mt-0.5">
                  Data langsung masuk ke Tata Usaha dan siap dicetak dengan Kop Fisik maupun Kop Digital.
                </p>
              </div>
            </li>
          </ol>
        </section>

        {/* F. SISWI STEMATEL & KANAL RESMI SEKOLAH (LATAR ARSITEKTUR KACA MERAH SAMA DENGAN DESKTOP) */}
        <section
          aria-label="Kanal Resmi SMK Telkom Purwokerto"
          className="rounded-2xl bg-white border border-zinc-200/90 overflow-hidden shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)]"
        >
          <div className="relative bg-[#CD0B20] px-4 pt-4 pb-0 text-white flex items-end justify-between gap-2 overflow-hidden">
            <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
              <ResilientImage
                src={heroBgImg}
                alt=""
                className="w-full h-full object-cover object-center opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#A8091A]/85 via-[#CD0B20]/45 to-[#CD0B20]/15" />
            </div>
            <div className="relative z-10 pb-4 space-y-1 max-w-[60%]">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FFE082]">
                Kanal Resmi
              </p>
              <h2 className="font-display text-[17px] font-extrabold leading-tight drop-shadow-[0_2px_10px_rgba(90,0,12,0.3)]">
                Terhubung dengan Stematel
              </h2>
              <p className="text-[11px] text-white/90 leading-snug">
                Ikuti informasi resmi sekolah &amp; layanan Tata Usaha Purwokerto.
              </p>
            </div>
            {modelStematelImg && (
              <ResilientImage
                src={modelStematelImg}
                alt="Siswi SMK Telkom Purwokerto"
                className="relative z-10 w-28 h-32 object-contain object-bottom shrink-0 select-none pointer-events-none drop-shadow-[0_8px_16px_rgba(60,0,10,0.35)]"
              />
            )}
          </div>

          {channels.length > 0 && (
            <div className="p-3 grid grid-cols-2 gap-2">
              {channels.map((ch) => (
                <a
                  key={ch.id}
                  href={ch.href}
                  target={ch.href?.startsWith('mailto:') ? undefined : '_blank'}
                  rel={ch.href?.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-zinc-50/90 hover:bg-red-50/50 border border-zinc-200/80 active:scale-[0.98] transition-all"
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${ch.iconBg || 'bg-[#CD0B20] text-white'}`}
                  >
                    <SocialGlyph type={ch.glyph} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11.5px] font-bold text-zinc-900 truncate leading-tight">
                      {ch.name}
                    </p>
                    <p className="text-[10px] text-zinc-500 truncate mt-0.5">{ch.handle}</p>
                  </div>
                </a>
              ))}
            </div>
          )}

          {/* Footer Alamat & Sosmed */}
          <div className="px-4 py-3.5 bg-zinc-50 border-t border-zinc-200/80 space-y-2.5 text-xs text-zinc-600">
            <p className="flex items-start gap-2 leading-relaxed">
              <MapPin className="w-3.5 h-3.5 text-[#CD0B20] shrink-0 mt-0.5" aria-hidden="true" />
              <span>Jl. D.I. Panjaitan No. 128, Purwokerto Selatan, Kab. Banyumas 53147</span>
            </p>
            {footerSocials.length > 0 && (
              <div className="flex items-center gap-2 pt-0.5">
                {footerSocials.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={item.label}
                    className="w-8 h-8 rounded-full bg-white border border-zinc-200 text-zinc-600 hover:text-[#CD0B20] hover:border-[#CD0B20] flex items-center justify-center transition-colors"
                  >
                    <SocialGlyph type={item.glyph} className="w-3.5 h-3.5" />
                  </a>
                ))}
              </div>
            )}
            <p className="text-[11px] text-zinc-400 pt-1.5 border-t border-zinc-200/70">
              © 2026 Tata Usaha SMK Telkom Purwokerto · office@smktelkom-pwt.sch.id
            </p>
          </div>
        </section>
      </main>

      {/* 4. BOTTOM NAV BAR PERMANEN & RINGAN (SELALU ADA DI MOBILE) */}
      <nav
        aria-label="Navigasi Utama Aplikasi Mobile"
        className="fixed inset-x-0 bottom-0 z-50 bg-white border-t border-zinc-200 shadow-[0_-4px_18px_-8px_rgba(15,23,42,0.14)] pb-safe overflow-visible"
      >
        <div className="grid grid-cols-5 h-[62px] max-w-md mx-auto px-1.5 items-end overflow-visible">
          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-600 hover:text-zinc-950 active:scale-95 transition-transform cursor-pointer"
          >
            <FileCheck2 className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">Layanan</span>
          </button>

          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-600 hover:text-zinc-950 active:scale-95 transition-transform cursor-pointer"
          >
            <Search className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">Cek Resi</span>
          </button>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-current="page"
            aria-label="Beranda"
            className="relative h-full flex flex-col items-center justify-end pb-2 active:scale-95 transition-transform cursor-pointer select-none"
          >
            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-[52px] h-[52px] rounded-[17px] bg-[#CD0B20] border-[3.5px] border-white shadow-[0_6px_16px_-4px_rgba(205,11,32,0.45)] flex items-center justify-center">
              <Home className="w-5 h-5 text-white stroke-[2.2]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-bold text-[#CD0B20] leading-none">
              Beranda
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenVideo}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-600 hover:text-zinc-950 active:scale-95 transition-transform cursor-pointer"
          >
            <Play className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">Panduan</span>
          </button>

          <button
            type="button"
            onClick={onPrimaryAccess}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-600 hover:text-[#CD0B20] active:scale-95 transition-transform cursor-pointer"
          >
            {user ? (
              <LayoutGrid className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            ) : (
              <LogIn className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            )}
            <span className="text-[10.5px] font-medium leading-none">
              {user ? 'Panel' : 'Masuk'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
