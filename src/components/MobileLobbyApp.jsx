import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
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

const MOBILE_STATS = [
  { value: '2 Buku', label: 'Agenda Masuk & Keluar' },
  { value: '7 Unit', label: 'Unit Pengirim Resmi' },
  { value: 'Otomatis', label: 'No. Urut & Nomor Surat' },
  { value: 'Real-Time', label: 'Pencarian & Arsip Cloud' },
];

export default function MobileLobbyApp({
  user,
  isScrolled,
  heroBgImg,
  heroGateImg,
  modelStematelImg,
  heroBarData = [],
  aboutHighlights = [],
  posters = [],
  facilities = [],
  unitOptions = [],
  workflowSteps = [],
  channels = [],
  footerSocials = [],
  onPrimaryAccess,
  onGoToPublic,
  onOpenVideo,
  onPreviewPoster,
}) {
  const [activePoster, setActivePoster] = useState(Math.min(2, Math.max(0, posters.length - 1)));
  const [activeFacility, setActiveFacility] = useState(0);
  const [activeStep, setActiveStep] = useState(workflowSteps[0]?.id || 'step-1');

  // Refs untuk 3D Curved Orbital Carousel Hero (otomatis bergerak 60fps tanpa re-render + bisa digeser jari)
  const orbitStageRef = useRef(null);
  const orbitCardRefs = useRef([]);
  const orbitPhaseRef = useRef(0);
  const orbitPausedRef = useRef(false);
  const orbitInViewRef = useRef(true);
  const orbitResumeTimerRef = useRef(null);
  const orbitTouchRef = useRef({ active: false, lastX: 0, startX: 0, startY: 0, dragged: false });

  // Refs untuk auto-slide & touch swipe Poster & Fasilitas
  const posterTouchStartX = useRef(null);
  const posterPausedRef = useRef(false);
  const facilityTouchStartX = useRef(null);
  const facilityPausedRef = useRef(false);

  // 1. 7-Card 3D Curved Orbital Auto-Motion (Identik Web Desktop, GPU-only & Hemat Baterai)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const total = 7;
    let lastTime = performance.now();
    let rafId = 0;

    const layoutCards = () => {
      const stageWidth = orbitStageRef.current?.clientWidth || 390;
      const cardW = stageWidth < 390 ? 152 : 162;
      const spacing = cardW + 14;
      const phase = orbitPhaseRef.current;

      for (let i = 0; i < total; i += 1) {
        const el = orbitCardRefs.current[i];
        if (!el) continue;

        let d = (i - 3 - phase) % total;
        if (d > total / 2) d -= total;
        if (d < -total / 2) d += total;

        const absD = Math.abs(d);
        const tx = d * spacing;
        const rotY = -d * 10;
        const tz = -absD * absD * 14;
        const ty = absD * absD * 3;
        const scale = Math.max(0.86, 1.02 - absD * 0.06);
        const opacity = absD > 2.2 ? Math.max(0, 1 - (absD - 2.2) / 0.6) : 1;
        const zIndex = Math.round(50 - absD * 10);

        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(
          1
        )}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
        el.style.pointerEvents = opacity < 0.25 ? 'none' : 'auto';
      }
    };

    const isMobileViewport = () => typeof window !== 'undefined' && window.innerWidth < 768;
    layoutCards();

    let observer;
    if (typeof IntersectionObserver !== 'undefined' && orbitStageRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          orbitInViewRef.current = entries[0]?.isIntersecting ?? true;
        },
        { threshold: 0.05 }
      );
      observer.observe(orbitStageRef.current);
    }

    if (prefersReduced) {
      window.addEventListener('resize', layoutCards, { passive: true });
      return () => {
        observer?.disconnect();
        window.removeEventListener('resize', layoutCards);
      };
    }

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isMobileViewport() && !document.hidden && orbitInViewRef.current) {
        if (!orbitPausedRef.current && !orbitTouchRef.current.active) {
          orbitPhaseRef.current = (orbitPhaseRef.current + dt * 0.22) % total;
        }
        layoutCards();
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', layoutCards, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', layoutCards);
      observer?.disconnect();
      if (orbitResumeTimerRef.current) window.clearTimeout(orbitResumeTimerRef.current);
    };
  }, []);

  // 2. Auto-Slide Halus untuk Galeri Poster Sekolah
  useEffect(() => {
    if (posters.length <= 1) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const timer = window.setInterval(() => {
      if (!posterPausedRef.current && !document.hidden && window.innerWidth < 768) {
        setActivePoster((prev) => (prev + 1) % posters.length);
      }
    }, 4500);

    return () => window.clearInterval(timer);
  }, [posters.length]);

  // 3. Auto-Slide Halus untuk Fasilitas Sekolah (sama seperti Desktop)
  useEffect(() => {
    if (facilities.length <= 1) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const timer = window.setInterval(() => {
      if (!facilityPausedRef.current && !document.hidden && window.innerWidth < 768) {
        setActiveFacility((prev) => (prev + 1) % facilities.length);
      }
    }, 5200);

    return () => window.clearInterval(timer);
  }, [facilities.length]);

  const handleOrbitTouchStart = (e) => {
    const touch = e.touches[0];
    if (!touch) return;
    if (orbitResumeTimerRef.current) window.clearTimeout(orbitResumeTimerRef.current);
    orbitPausedRef.current = true;
    orbitTouchRef.current = {
      active: true,
      lastX: touch.clientX,
      startX: touch.clientX,
      startY: touch.clientY,
      dragged: false,
    };
  };

  const handleOrbitTouchMove = (e) => {
    const touch = e.touches[0];
    if (!touch || !orbitTouchRef.current.active) return;
    const dxTotal = Math.abs(touch.clientX - orbitTouchRef.current.startX);
    const dyTotal = Math.abs(touch.clientY - orbitTouchRef.current.startY);
    if (dxTotal > 6 && dxTotal > dyTotal) {
      const stageWidth = orbitStageRef.current?.clientWidth || 390;
      const spacing = (stageWidth < 390 ? 152 : 162) + 14;
      const deltaX = touch.clientX - orbitTouchRef.current.lastX;
      orbitPhaseRef.current = (((orbitPhaseRef.current - deltaX / spacing) % 7) + 7) % 7;
      orbitTouchRef.current.dragged = true;
    }
    orbitTouchRef.current.lastX = touch.clientX;
  };

  const handleOrbitTouchEnd = () => {
    orbitTouchRef.current.active = false;
    if (orbitResumeTimerRef.current) window.clearTimeout(orbitResumeTimerRef.current);
    orbitResumeTimerRef.current = window.setTimeout(() => {
      orbitPausedRef.current = false;
    }, 1500);
  };

  const handleOrbitCardClick = (action) => {
    if (orbitTouchRef.current.dragged) {
      orbitTouchRef.current.dragged = false;
      return;
    }
    action?.();
  };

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

  const handlePrevFacility = () => {
    if (facilities.length === 0) return;
    setActiveFacility((prev) => (prev - 1 + facilities.length) % facilities.length);
  };

  const handleNextFacility = () => {
    if (facilities.length === 0) return;
    setActiveFacility((prev) => (prev + 1) % facilities.length);
  };

  const getFacilityOffset = (index) => {
    const len = facilities.length;
    if (!len) return 0;
    let diff = index - activeFacility;
    if (diff > len / 2) diff -= len;
    if (diff < -len / 2) diff += len;
    return diff;
  };

  const currentPoster = posters[activePoster] || null;
  const currentFacility = facilities[activeFacility] || null;
  const barSeries =
    heroBarData.length > 0
      ? heroBarData
      : [
          { code: 'SIS', height: 78 },
          { code: 'KUR', height: 64 },
          { code: 'HUM', height: 86 },
          { code: 'SAR', height: 52 },
          { code: 'LOG', height: 44 },
          { code: 'UM', height: 92 },
          { code: 'SDM', height: 58 },
        ];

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

      {/* 2. HERO MERAH ARSITEKTUR KACA TELKOM — PROPORSIONAL RAPAT TANPA RUANG KOSONG + 7-CARD 3D ORBIT OTOMATIS */}
      <section
        aria-label="Beranda Utama Mobile"
        className="relative flex flex-col overflow-hidden bg-[#CD0B20] pt-[68px] pb-5"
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
            className="w-full h-full object-cover object-[60%_50%]"
          />
          {/* Veil lembut bagian atas agar logo & judul putih tetap kontras tajam tanpa menggelapkan kaca merah */}
          <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-[#CD0B20]/75 via-[#CD0B20]/25 to-transparent" />
          <div className="absolute inset-0 bg-[#CD0B20]/8" />
        </div>

        {/* Transisi Putih Bersih Halus di Dasar agar Menyatu Mulus ke Section Berikutnya seperti Desktop */}
        <div
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-white via-white/85 to-transparent pointer-events-none z-10"
          aria-hidden="true"
        />

        {/* Bagian Atas Hero: Headline Dua Warna + Deskripsi + 3-Pill CTA (Sama Persis Web Desktop) */}
        <div className="relative z-20 max-w-md mx-auto px-4 text-center space-y-2.5 pt-2">
          <h1 className="font-display text-[30px] min-[390px]:text-[33px] font-extrabold tracking-[-0.03em] leading-[1.07] drop-shadow-[0_6px_24px_rgba(105,0,14,0.34)]">
            <span className="text-white block">Kelola Persuratan</span>
            <span className="block mt-0.5">
              <span className="bg-gradient-to-r from-[#FFF3C4] via-[#FFE082] to-[#FFD25A] bg-clip-text text-transparent">
                Tertib &amp; Terintegrasi
              </span>
              <span className="text-white">.</span>
            </span>
          </h1>

          <p className="text-[12.5px] leading-[1.5] text-white/95 max-w-[330px] mx-auto drop-shadow-[0_2px_10px_rgba(95,0,12,0.3)]">
            Portal Administrasi Tata Usaha SMK Telkom Purwokerto untuk Agenda Masuk, Agenda Keluar, Disposisi Pimpinan, dan Layanan Surat Sekolah.
          </p>

          <div className="pt-1.5 flex flex-col items-center gap-2 max-w-[334px] mx-auto">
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

        {/* Bagian Tengah-Bawah Hero: 7-Card 3D Curved Orbital Carousel Otomatis Bergerak (Rapi Tanpa Tumpuk Teks!) */}
        <div className="relative z-20 w-full mt-6 pb-1">
          <div
            ref={orbitStageRef}
            onTouchStart={handleOrbitTouchStart}
            onTouchMove={handleOrbitTouchMove}
            onTouchEnd={handleOrbitTouchEnd}
            onTouchCancel={handleOrbitTouchEnd}
            aria-label="Sorotan 7 Fitur Utama Persuratan"
            className="relative h-[206px] min-[390px]:h-[218px] w-full flex items-center justify-center overflow-x-clip overflow-y-visible touch-pan-y select-none"
            style={{ perspective: '1100px', transformStyle: 'preserve-3d' }}
          >
            {/* Kartu 1: Grafik Batang Agenda Keluar */}
            <button
              ref={(el) => {
                orbitCardRefs.current[0] = el;
              }}
              type="button"
              onClick={() => handleOrbitCardClick(onPrimaryAccess)}
              aria-label="Buka Agenda Keluar SMK Telkom Purwokerto"
              className="absolute w-[152px] min-[390px]:w-[162px] h-[182px] min-[390px]:h-[194px] rounded-2xl bg-white/95 border border-white shadow-[0_20px_42px_-14px_rgba(90,0,10,0.36)] p-3.5 flex flex-col justify-between text-left will-change-transform cursor-pointer"
            >
              <div>
                <p className="text-[9.5px] font-semibold text-[#CD0B20]">Agenda Keluar</p>
                <p className="font-display text-[11.5px] font-bold text-zinc-900 leading-snug mt-0.5">
                  Statistik 7 Unit Sekolah
                </p>
              </div>
              <div className="flex items-end justify-between gap-1 h-20 pt-2">
                {barSeries.map((bar) => (
                  <div key={bar.code} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                    <div
                      className="w-full rounded-t-sm bg-gradient-to-t from-[#CD0B20] to-red-400/85"
                      style={{ height: `${Math.max(24, Math.min(100, bar.height))}%` }}
                    />
                    <span className="font-mono text-[6.5px] text-zinc-400">{bar.code}</span>
                  </div>
                ))}
              </div>
            </button>

            {/* Kartu 2: Standar Penomoran 7 Unit Resmi */}
            <button
              ref={(el) => {
                orbitCardRefs.current[1] = el;
              }}
              type="button"
              onClick={() => handleOrbitCardClick(onPrimaryAccess)}
              aria-label="Standar Penomoran 7 Unit Resmi"
              className="absolute w-[152px] min-[390px]:w-[162px] h-[182px] min-[390px]:h-[194px] rounded-2xl bg-white border border-white shadow-[0_20px_42px_-14px_rgba(90,0,10,0.36)] p-3.5 flex flex-col justify-between text-left will-change-transform cursor-pointer"
            >
              <div>
                <p className="text-[9.5px] font-medium text-zinc-400">Standar Penomoran</p>
                <p className="font-display text-base font-extrabold text-zinc-950 tabular-nums mt-0.5">
                  7 Unit <span className="text-[11px] font-semibold text-[#CD0B20]">Resmi</span>
                </p>
              </div>
              <div className="space-y-1.5">
                {[
                  { name: 'Kesiswaan', code: 'SIS', pct: '82%' },
                  { name: 'Kurikulum', code: 'KUR', pct: '68%' },
                  { name: 'Sarpras', code: 'SAR', pct: '56%' },
                ].map((u) => (
                  <div key={u.code} className="space-y-1">
                    <div className="flex items-center justify-between text-[9.5px]">
                      <span className="font-semibold text-zinc-700">{u.name}</span>
                      <span className="font-mono text-zinc-400">{u.code}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                      <div className="h-full rounded-full bg-[#CD0B20]" style={{ width: u.pct }} />
                    </div>
                  </div>
                ))}
              </div>
            </button>

            {/* Kartu 3: Foto Asli Gerbang SMK Telkom Purwokerto */}
            <button
              ref={(el) => {
                orbitCardRefs.current[2] = el;
              }}
              type="button"
              onClick={() => handleOrbitCardClick(onPrimaryAccess)}
              aria-label="Gerbang Kawasan Pendidikan Telkom Terpadu"
              className="absolute w-[152px] min-[390px]:w-[162px] h-[182px] min-[390px]:h-[194px] rounded-2xl overflow-hidden bg-zinc-900 border-2 border-white/85 shadow-[0_22px_48px_-14px_rgba(70,0,10,0.4)] text-left will-change-transform cursor-pointer"
            >
              {heroGateImg && (
                <ResilientImage
                  src={heroGateImg}
                  alt="Gerbang SMK Telkom Purwokerto"
                  className="w-full h-full object-cover object-center"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <div className="absolute inset-x-2 bottom-2 bg-white/95 backdrop-blur-xs rounded-xl p-2 shadow-sm grid grid-cols-2 divide-x divide-zinc-200">
                <div className="pr-1.5">
                  <p className="text-[8px] font-medium text-zinc-500">Agenda Masuk</p>
                  <p className="font-mono text-[10px] font-bold text-zinc-950 mt-0.5">Terarsip</p>
                </div>
                <div className="pl-1.5">
                  <p className="text-[8px] font-medium text-zinc-500">Format Baku</p>
                  <p className="font-mono text-[10px] font-bold text-[#CD0B20] mt-0.5">SMKTEL</p>
                </div>
              </div>
            </button>

            {/* Kartu 4 (Fokus Tengah Awal): Ketertiban di Setiap Nomor Surat */}
            <button
              ref={(el) => {
                orbitCardRefs.current[3] = el;
              }}
              type="button"
              onClick={() => handleOrbitCardClick(onPrimaryAccess)}
              aria-label="Penomoran otomatis dan arsip real-time"
              className="absolute w-[152px] min-[390px]:w-[162px] h-[182px] min-[390px]:h-[194px] rounded-2xl bg-white border border-white shadow-[0_24px_52px_-12px_rgba(70,0,10,0.42)] p-3.5 flex flex-col justify-between text-left will-change-transform cursor-pointer"
            >
              <div>
                <p className="font-display text-[12px] font-bold text-zinc-900 leading-snug">
                  Ketertiban di Setiap Nomor Surat
                </p>
                <p className="font-mono text-[9px] text-[#CD0B20] font-semibold mt-1 truncate">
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
              <div className="flex items-center justify-between text-[9px] text-zinc-400 font-mono">
                <span>Anti Ganda</span>
                <span className="text-zinc-700 font-semibold">Otomatis</span>
              </div>
            </button>

            {/* Kartu 5: Kartu Obsidian Hitam TS */}
            <button
              ref={(el) => {
                orbitCardRefs.current[4] = el;
              }}
              type="button"
              onClick={() => handleOrbitCardClick(onPrimaryAccess)}
              aria-label="Sistem persuratan terpadu SMK Telkom Purwokerto"
              className="absolute w-[152px] min-[390px]:w-[162px] h-[182px] min-[390px]:h-[194px] rounded-2xl bg-[#111113] border border-white/15 shadow-[0_22px_48px_-14px_rgba(0,0,0,0.52)] p-3.5 flex flex-col justify-between text-left will-change-transform cursor-pointer"
            >
              <div className="w-6.5 h-6.5 rounded-lg bg-[#CD0B20] text-white flex items-center justify-center font-display text-[11px] font-extrabold">
                TS
              </div>
              <p className="font-display text-[11.5px] leading-[1.38] font-medium text-zinc-400">
                <span className="text-white font-bold">Sistem</span> yang memadukan{' '}
                <span className="text-white font-semibold">Agenda Masuk</span>,{' '}
                <span className="text-white font-semibold">Disposisi</span>, dan{' '}
                <span className="text-red-400 font-semibold">Arsip Cloud</span> sekolah.
              </p>
              <span className="font-mono text-[9px] text-zinc-500">
                Tata Usaha · Purwokerto
              </span>
            </button>

            {/* Kartu 6: Kartu Kaca Transparan Merah (Disposisi & Scan PDF) */}
            <button
              ref={(el) => {
                orbitCardRefs.current[5] = el;
              }}
              type="button"
              onClick={() => handleOrbitCardClick(onPrimaryAccess)}
              aria-label="Fitur Disposisi dan Lampiran Scan Surat"
              className="absolute w-[152px] min-[390px]:w-[162px] h-[182px] min-[390px]:h-[194px] rounded-2xl bg-[#CD0B20]/75 backdrop-blur-md border border-white/45 shadow-[0_20px_42px_-14px_rgba(90,0,10,0.4)] p-3.5 flex flex-col items-center justify-center text-center gap-2.5 will-change-transform cursor-pointer"
            >
              <div className="w-10 h-10 rounded-full bg-white text-[#CD0B20] shadow-md flex items-center justify-center">
                <FileCheck2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-[13px] font-bold text-white leading-tight">
                  Disposisi &amp; Scan
                </p>
                <p className="text-[10px] text-white/90 leading-snug">
                  Instruksi pimpinan &amp; pratinjau PDF
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[9.5px] font-mono text-white/95">
                <Paperclip className="w-3 h-3" aria-hidden="true" />
                <span>PDF / Foto</span>
              </span>
            </button>

            {/* Kartu 7: Booking Jadwal Anti Bentrok */}
            <button
              ref={(el) => {
                orbitCardRefs.current[6] = el;
              }}
              type="button"
              onClick={() => handleOrbitCardClick(onPrimaryAccess)}
              aria-label="Fitur Booking Fasilitas dan Antrian Jadwal"
              className="absolute w-[152px] min-[390px]:w-[162px] h-[182px] min-[390px]:h-[194px] rounded-2xl bg-white/95 border border-white shadow-[0_20px_42px_-14px_rgba(90,0,10,0.36)] p-3.5 flex flex-col justify-between text-left will-change-transform cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] font-semibold text-[#CD0B20]">Booking Jadwal</span>
                <CalendarDays className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <div className="p-1.5 rounded-lg bg-zinc-50 border border-zinc-200/80">
                  <p className="text-[9.5px] font-bold text-zinc-900 truncate">Lapangan Utama</p>
                  <p className="font-mono text-[8px] text-zinc-500 mt-0.5">08 Jan · Disetujui</p>
                </div>
                <div className="p-1.5 rounded-lg bg-amber-50/75 border border-amber-200/70">
                  <p className="text-[9.5px] font-semibold text-amber-900 truncate">Antrian #1</p>
                  <p className="font-mono text-[8px] text-amber-700 mt-0.5">Naik Otomatis</p>
                </div>
              </div>
              <p className="font-display text-[15px] font-extrabold text-zinc-950 leading-none">
                Anti Bentrok
              </p>
            </button>
          </div>

          {/* Baris Penegasan Institusional Bersih di Dasar Transisi Putih — Identik Desktop */}
          <div className="mt-2 px-4 text-center space-y-0.5">
            <p className="text-[11.5px] font-semibold text-[#CD0B20] tracking-tight">
              Sistem Administrasi Persuratan Resmi · SMK Telkom Purwokerto
            </p>
            <p className="text-[10.5px] text-zinc-600 leading-snug">
              Agenda Masuk &amp; Keluar · Disposisi Pimpinan · Booking Fasilitas · Sinkron Cloud Real-Time
            </p>
          </div>
        </div>
      </section>

      {/* 3. KONTEN UTAMA — URUTAN & TATA LETAK MENYATU DENGAN WEB DESKTOP */}
      <main className="flex-1 relative z-20 pb-28 bg-white">
        {/* A. AKSES CEPAT PERAN & PINTASAN (GURU/STAF vs SISWA/TAMU) */}
        <section
          aria-label="Pilih Peran Layanan"
          className="max-w-md mx-auto px-4 pt-5 pb-7 space-y-3"
        >
          <button
            type="button"
            onClick={onPrimaryAccess}
            className="w-full rounded-2xl bg-white border-2 border-[#CD0B20]/20 p-4 text-left shadow-[0_10px_26px_-14px_rgba(15,23,42,0.16)] active:scale-[0.985] transition-transform cursor-pointer space-y-2.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 rounded-2xl bg-[#CD0B20] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <UserCheck className="w-5.5 h-5.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#CD0B20]">
                    Untuk Guru, Staf &amp; Pimpinan
                  </span>
                  <h2 className="font-display text-[16.5px] font-extrabold text-zinc-950 leading-tight mt-0.5">
                    {user ? `Buka Dashboard (${user.nama?.split(' ')[0]})` : 'Masuk Guru & Staf (NIP)'}
                  </h2>
                </div>
              </div>
              <span className="w-8 h-8 rounded-full bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0 mt-0.5">
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-[12px] text-zinc-600 leading-relaxed">
              Ajukan <strong>Surat Tugas</strong>, <strong>Pengantar Lomba</strong>,{' '}
              <strong>Dispen Siswa</strong>, unggah <strong>Sertifikat</strong>, cek{' '}
              <strong>Disposisi</strong> &amp; <strong>Tagihan Perpus</strong>.
            </p>
          </button>

          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="w-full rounded-2xl bg-white border border-zinc-200/95 p-4 text-left shadow-[0_8px_20px_-14px_rgba(15,23,42,0.12)] active:scale-[0.985] transition-transform cursor-pointer space-y-2.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 rounded-2xl bg-zinc-900 text-[#FFE082] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5.5 h-5.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    Tanpa Login · Akses Cepat
                  </span>
                  <h2 className="font-display text-[16.5px] font-extrabold text-zinc-950 leading-tight mt-0.5">
                    Layanan Siswa, Alumni &amp; Tamu
                  </h2>
                </div>
              </div>
              <span className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0 mt-0.5">
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-[12px] text-zinc-600 leading-relaxed">
              Ajukan <strong>SKKB</strong>, <strong>Siswa Aktif</strong>,{' '}
              <strong>Kartu Syarat Ijazah</strong>, <strong>Observasi / Riset</strong>, dan{' '}
              <strong>Lacak Status Resi</strong>.
            </p>
          </button>

          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={() => (onGoToPublic ? onGoToPublic('lacak-tiket') : onPrimaryAccess?.())}
              className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-50/90 border border-zinc-200/80 text-left active:scale-[0.98] transition-transform cursor-pointer"
            >
              <span className="w-8.5 h-8.5 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                <Search className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-900 truncate">Lacak Resi</p>
                <p className="text-[10px] text-zinc-500 truncate">Cek progres surat</p>
              </div>
            </button>

            <a
              href="tel:+62281632138"
              className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-50/90 border border-zinc-200/80 text-left active:scale-[0.98] transition-transform"
            >
              <span className="w-8.5 h-8.5 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-900 truncate">Telepon TU</p>
                <p className="text-[10px] text-zinc-500 font-mono truncate">(0281) 632138</p>
              </div>
            </a>
          </div>
        </section>

        {/* B. PORTAL ADMINISTRASI PERSURATAN + 4 KARTU KEUNGGULAN + 4 STATISTIK (SAMA DENGAN SECTION 2 DESKTOP) */}
        <section
          aria-label="Tentang Portal Administrasi Persuratan"
          className="border-t border-zinc-100 bg-white py-8 px-4"
        >
          <div className="max-w-md mx-auto space-y-5">
            <div className="space-y-2">
              <h2 className="font-display text-[22px] font-extrabold tracking-tight leading-[1.15] text-zinc-950">
                Portal <span className="text-[#CD0B20]">Administrasi Persuratan</span>
              </h2>
              <p className="text-xs leading-relaxed text-zinc-600">
                Sistem internal resmi Tata Usaha SMK Telkom Purwokerto untuk mengelola pencatatan
                Agenda Masuk, Agenda Keluar, penomoran surat otomatis antar unit, serta arsip surat
                dinas secara tertib dan cepat.
              </p>
            </div>

            {aboutHighlights.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5">
                {aboutHighlights.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="bg-white rounded-xl border border-[#CD0B20]/35 px-3 py-3 flex items-center gap-2.5 shadow-[0_2px_10px_-4px_rgba(205,11,32,0.08)]"
                    >
                      <div className="w-8.5 h-8.5 rounded-lg bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                        {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
                      </div>
                      <div className="min-w-0 leading-tight">
                        <p className="font-display text-[11.5px] font-bold text-[#CD0B20] truncate">
                          {item.title}
                        </p>
                        <p className="text-[10px] font-medium text-zinc-600 mt-0.5 truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 4 Kartu Statistik dengan Aksen Pita Merah Desktop */}
            <div className="relative pt-1">
              <div
                className="absolute inset-x-2 top-1/2 -translate-y-1/2 h-10 bg-[#CD0B20] rounded-full opacity-90"
                aria-hidden="true"
              />
              <div className="relative z-10 grid grid-cols-2 gap-3 px-1">
                {MOBILE_STATS.map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white rounded-2xl border border-[#CD0B20]/40 px-3.5 py-3.5 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.14)] space-y-0.5"
                  >
                    <p className="font-display text-xl font-extrabold tracking-tight text-[#CD0B20] tabular-nums">
                      {stat.value}
                    </p>
                    <p className="text-[11px] font-semibold text-zinc-700 leading-snug">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* C. 5-CARD FANNED CAROUSEL — GALERI POSTER STEMATEL (AUTO-SLIDE + SWIPE, IDENTIK SECTION 3 DESKTOP) */}
        {posters.length > 0 && (
          <section
            aria-label="Galeri Poster Stematel"
            className="border-t border-zinc-100 bg-white py-8 px-4 overflow-hidden"
          >
            <div className="max-w-md mx-auto space-y-4">
              {/* 5-Card Staggered Fanned Deck */}
              <div
                onTouchStart={(e) => {
                  posterPausedRef.current = true;
                  posterTouchStartX.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  if (posterTouchStartX.current !== null) {
                    const endX = e.changedTouches[0]?.clientX ?? posterTouchStartX.current;
                    const delta = endX - posterTouchStartX.current;
                    posterTouchStartX.current = null;
                    if (delta > 36) handlePrevPoster();
                    else if (delta < -36) handleNextPoster();
                  }
                  window.setTimeout(() => {
                    posterPausedRef.current = false;
                  }, 2000);
                }}
                className="relative h-[265px] flex items-center justify-center select-none touch-pan-y"
              >
                {posters.map((poster, idx) => {
                  const offset = getPosterOffset(idx);
                  const absOffset = Math.abs(offset);
                  const isCenter = offset === 0;
                  const translateX =
                    offset === 0
                      ? '0%'
                      : offset === -1
                      ? '-54%'
                      : offset === 1
                      ? '54%'
                      : offset === -2
                      ? '-94%'
                      : '94%';
                  const scale = isCenter ? 1 : absOffset === 1 ? 0.85 : 0.72;
                  const zIndex = 30 - absOffset * 10;
                  const opacity = isCenter ? 1 : absOffset === 1 ? 0.9 : 0.5;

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
                        transform: `translateX(${translateX}) scale(${scale})`,
                        zIndex,
                        opacity,
                      }}
                      className={`absolute w-[186px] h-[244px] rounded-2xl overflow-hidden bg-zinc-900 border-2 transition-all duration-500 ease-out cursor-pointer ${
                        isCenter
                          ? 'border-[#CD0B20] shadow-xl shadow-black/25'
                          : 'border-white/80 shadow-md'
                      }`}
                    >
                      <ResilientImage
                        src={poster.image}
                        alt={poster.title}
                        className="w-full h-full object-cover object-center"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Navigasi Poster + Chip Pilihan (Sama Persis Desktop) */}
              <div className="flex flex-col items-center gap-3">
                <div className="flex items-center justify-center gap-5">
                  <button
                    type="button"
                    onClick={handlePrevPoster}
                    aria-label="Poster sebelumnya"
                    className="w-9 h-9 rounded-full border border-zinc-300 text-zinc-800 hover:border-[#CD0B20] hover:text-[#CD0B20] flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="text-xs font-mono text-zinc-500 tabular-nums min-w-[70px] text-center">
                    {currentPoster?.index || '01'} / 0{posters.length}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextPoster}
                    aria-label="Poster berikutnya"
                    className="w-9 h-9 rounded-full border border-zinc-300 text-zinc-800 hover:border-[#CD0B20] hover:text-[#CD0B20] flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {posters.map((poster, idx) => {
                    const isSelected = idx === activePoster;
                    return (
                      <button
                        key={poster.id}
                        type="button"
                        onClick={() => setActivePoster(idx)}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-[#CD0B20] text-white shadow-xs'
                            : 'bg-zinc-100 text-zinc-700'
                        }`}
                      >
                        {poster.index}. {poster.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* D. SARANA BELAJAR — FASILITAS SEKOLAH (PERSPEKTIF MIRING AUTO-SLIDE + SWIPE, IDENTIK SECTION 3B DESKTOP) */}
        {facilities.length > 0 && (
          <section
            aria-label="Fasilitas SMK Telkom Purwokerto"
            className="border-t border-zinc-200/80 bg-[#FAFAFB] py-8 px-4 overflow-hidden"
          >
            <div className="max-w-md mx-auto space-y-5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2.5 text-xs font-medium text-zinc-600">
                  <span>Sarana Belajar</span>
                  <span className="w-5 h-px bg-zinc-400" aria-hidden="true" />
                </div>
                <h2 className="font-display text-[22px] font-extrabold tracking-tight leading-tight text-zinc-950">
                  Fasilitas <span className="text-[#CD0B20]">Sekolah</span>
                </h2>
                <p className="text-xs leading-relaxed text-zinc-600">
                  Jelajahi ruang kelas, lapangan, dan fasilitas pendukung yang digunakan warga SMK
                  Telkom Purwokerto untuk kegiatan belajar.
                </p>
              </div>

              {/* 3-Card Animated Tilted Perspective Stage */}
              <div
                onTouchStart={(e) => {
                  facilityPausedRef.current = true;
                  facilityTouchStartX.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  if (facilityTouchStartX.current !== null) {
                    const endX = e.changedTouches[0]?.clientX ?? facilityTouchStartX.current;
                    const delta = endX - facilityTouchStartX.current;
                    facilityTouchStartX.current = null;
                    if (delta > 36) handlePrevFacility();
                    else if (delta < -36) handleNextFacility();
                  }
                  window.setTimeout(() => {
                    facilityPausedRef.current = false;
                  }, 2500);
                }}
                className="relative h-[220px] flex items-center justify-center select-none touch-pan-y"
              >
                {facilities.map((item, idx) => {
                  const offset = getFacilityOffset(idx);
                  const absOffset = Math.abs(offset);
                  if (absOffset > 1) return null;
                  const isCenter = offset === 0;
                  const transform = isCenter
                    ? 'translateX(0) scale(1) rotate(0deg)'
                    : offset < 0
                    ? 'translateX(-115px) scale(0.84) rotate(-5deg)'
                    : 'translateX(115px) scale(0.84) rotate(5deg)';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveFacility(idx)}
                      style={{
                        transform,
                        zIndex: isCenter ? 20 : 10,
                        opacity: isCenter ? 1 : 0.65,
                      }}
                      className={`absolute w-[258px] h-[200px] rounded-2xl overflow-hidden bg-zinc-900 border-2 text-left transition-all duration-500 ease-out cursor-pointer ${
                        isCenter
                          ? 'border-white shadow-[0_18px_36px_-14px_rgba(15,23,42,0.38)]'
                          : 'border-white/70 shadow-md'
                      }`}
                    >
                      <ResilientImage
                        src={item.image}
                        alt={item.title}
                        className={`w-full h-full object-cover ${item.imagePos || 'object-center'}`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/95 text-zinc-900 font-mono text-[10px] font-bold">
                        {item.step}
                      </span>
                      <div className="absolute inset-x-3.5 bottom-3 text-white">
                        <h3 className="font-display text-sm font-extrabold leading-tight">
                          {item.title}
                        </h3>
                        <p className="text-[10.5px] text-white/85 leading-snug line-clamp-2 mt-0.5">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Kontrol Fasilitas */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-1.5">
                  {facilities.map((f, idx) => (
                    <button
                      key={`fac-dot-${f.id}`}
                      type="button"
                      onClick={() => setActiveFacility(idx)}
                      aria-label={`Lihat fasilitas ${f.title}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === activeFacility ? 'w-6 bg-[#CD0B20]' : 'w-1.5 bg-zinc-300'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-zinc-500">
                    {currentFacility?.step || '01'} / 0{facilities.length}
                  </span>
                  <button
                    type="button"
                    onClick={handlePrevFacility}
                    aria-label="Fasilitas sebelumnya"
                    className="w-8 h-8 rounded-full border border-zinc-300 bg-white text-zinc-700 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextFacility}
                    aria-label="Fasilitas berikutnya"
                    className="w-8 h-8 rounded-full border border-zinc-300 bg-white text-zinc-700 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* E. STANDAR PENOMORAN SURAT & 7 UNIT PENGIRIM (BENTO IDENTIK SECTION 4 DESKTOP) */}
        <section
          aria-label="Standar Penomoran Surat dan 7 Unit Pengirim"
          className="border-t border-zinc-200 bg-[#F3F4F6] py-8 px-4"
        >
          <div className="max-w-md mx-auto space-y-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[#CD0B20] tracking-wide">
                Layanan Persuratan &amp; Standar Tata Naskah Dinas
              </p>
              <h2 className="font-display text-[21px] font-bold tracking-tight leading-snug text-zinc-900">
                Layanan persuratan dan unit pengirim yang seragam.
              </h2>
            </div>

            {/* Kartu Gelap Format Nomor Surat Otomatis */}
            <div className="bg-[#1F2937] text-white rounded-2xl p-5 space-y-3.5">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-red-400">
                  Konvensi Nomor Surat Otomatis
                </p>
                <h3 className="font-display text-base font-bold leading-snug">
                  Agenda Masuk &amp; Keluar terstruktur otomatis.
                </h3>
              </div>

              <div className="p-3 rounded-xl bg-black/35 border border-white/10 space-y-2">
                <div>
                  <p className="text-[10px] font-medium text-zinc-400">Agenda Keluar</p>
                  <p className="font-mono text-[11.5px] font-medium text-white break-all">
                    SMKTEL.<span className="text-red-400">001</span>/
                    <span className="text-red-400">SIS</span>/DOY/KS.00/01/2026
                  </p>
                </div>
                <div className="pt-2 border-t border-white/10">
                  <p className="text-[10px] font-medium text-zinc-400">Agenda Masuk</p>
                  <p className="font-mono text-[11.5px] font-medium text-white break-all">
                    AM.<span className="text-red-400">001</span>/
                    <span className="text-red-400">SIS</span>/SMKTEL/01/2026
                  </p>
                </div>
              </div>
            </div>

            {/* Kartu Putih Daftar 7 Unit Pengirim */}
            {unitOptions.length > 0 && (
              <div className="bg-white rounded-2xl p-5 border border-zinc-200 space-y-3">
                <div>
                  <p className="text-[11px] font-medium text-zinc-500">Daftar Unit Terdaftar</p>
                  <p className="font-display text-2xl font-bold tracking-tight text-zinc-900">
                    7 <span className="text-[#CD0B20]">Unit Pengirim</span>
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100">
                  {unitOptions.map((unit) => {
                    const [name, code] = unit.split('/');
                    return (
                      <div
                        key={unit}
                        className="px-2.5 py-2 rounded-lg bg-[#F3F4F6] border border-zinc-200/80 flex items-center justify-between gap-1.5 text-[11px]"
                      >
                        <span className="font-medium text-zinc-800 truncate">{name}</span>
                        <span className="font-mono text-[10px] font-semibold text-[#CD0B20] shrink-0">
                          {code}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* F. 4 LANGKAH ALUR KERJA INTERAKTIF (IDENTIK SECTION 5 DESKTOP) */}
        {workflowSteps.length > 0 && (
          <section
            aria-label="Alur Kerja Persuratan"
            className="border-t border-zinc-200 bg-white py-8 px-4"
          >
            <div className="max-w-md mx-auto space-y-4">
              <div className="text-center space-y-1.5">
                <p className="text-[11px] font-semibold text-[#CD0B20]">
                  Alur Penggunaan Sistem
                </p>
                <h2 className="font-display text-[21px] font-bold tracking-tight leading-snug text-zinc-900">
                  Empat langkah sederhana pencatatan surat.
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {workflowSteps.map((step) => {
                  const isActive = activeStep === step.id;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setActiveStep(step.id)}
                      aria-pressed={isActive}
                      className={`text-left rounded-2xl p-3.5 border transition-all duration-200 flex flex-col justify-between gap-3 cursor-pointer ${
                        isActive
                          ? 'bg-[#CD0B20] text-white border-[#CD0B20] shadow-lg shadow-[#CD0B20]/20'
                          : 'bg-[#F3F4F6]/85 text-zinc-900 border-zinc-200'
                      }`}
                    >
                      <div className="flex items-baseline justify-between w-full">
                        <span
                          className={`font-display text-xl font-extrabold tabular-nums ${
                            isActive ? 'text-white' : 'text-zinc-900'
                          }`}
                        >
                          {step.number}
                        </span>
                        <span
                          className={`text-[10px] font-medium ${
                            isActive ? 'text-white/80' : 'text-zinc-500'
                          }`}
                        >
                          Langkah {step.number}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <h3
                          className={`font-display text-xs font-bold leading-snug ${
                            isActive ? 'text-white' : 'text-zinc-900'
                          }`}
                        >
                          {step.title}
                        </h3>
                        <p
                          className={`text-[10.5px] leading-relaxed ${
                            isActive ? 'text-white/90' : 'text-zinc-600'
                          }`}
                        >
                          {step.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* G. SHOWCASE KONSENTRIS SISWI STEMATEL & 6 KANAL RESMI (IDENTIK SECTION 6 DESKTOP) */}
        <section
          aria-label="Kanal Resmi SMK Telkom Purwokerto"
          className="relative border-t border-zinc-100 bg-white pt-8 pb-6 px-4 overflow-hidden"
        >
          {/* Lingkaran Konsentris Halus di Latar (Sama Persis Desktop) */}
          <div
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
            aria-hidden="true"
          >
            <div className="w-[380px] h-[380px] rounded-full border border-dashed border-zinc-200/90 absolute top-1/2 -translate-y-[44%]" />
            <div className="w-[270px] h-[270px] rounded-full border border-[#CD0B20]/20 absolute top-1/2 -translate-y-[42%]" />
            <div className="w-[180px] h-[180px] rounded-full border border-dashed border-zinc-200 absolute top-1/2 -translate-y-[32%]" />
          </div>

          <div className="relative z-10 max-w-md mx-auto space-y-5">
            <div className="text-center space-y-2">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#CD0B20]">
                Portal Tata Usaha
              </p>
              <h2 className="font-display text-[22px] font-extrabold tracking-tight leading-snug text-zinc-950">
                Siap Kelola Persuratan <span className="text-[#CD0B20]">Lebih Tertib</span> di SMK
                Telkom Purwokerto?
              </h2>
              <div className="w-8 h-[2px] bg-[#CD0B20] mx-auto" aria-hidden="true" />
            </div>

            {/* Model Siswi Transparan + Watermark SMK TELKOM PURWOKERTO */}
            {modelStematelImg && (
              <div className="relative flex justify-center items-end pt-2">
                <div
                  className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex flex-col items-center justify-center text-center leading-[0.92] z-0"
                  aria-hidden="true"
                >
                  <span className="font-display font-extrabold tracking-tight text-[2.4rem] text-zinc-900/[0.045] whitespace-nowrap">
                    SMK TELKOM
                  </span>
                  <span className="font-display font-extrabold tracking-tight text-[2rem] text-[#CD0B20]/[0.055] whitespace-nowrap">
                    PURWOKERTO
                  </span>
                </div>
                <ResilientImage
                  src={modelStematelImg}
                  alt="Duta siswi SMK Telkom Purwokerto"
                  className="relative z-10 w-52 h-auto object-contain select-none"
                />
              </div>
            )}

            {/* 6 Kartu Kanal Resmi */}
            {channels.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5">
                {channels.map((ch) => (
                  <a
                    key={ch.id}
                    href={ch.href}
                    target={ch.href?.startsWith('mailto:') ? undefined : '_blank'}
                    rel={ch.href?.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-zinc-200/85 shadow-[0_8px_22px_-12px_rgba(0,0,0,0.12)] active:scale-[0.98] transition-all"
                  >
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${ch.iconBg || 'bg-[#CD0B20] text-white'}`}
                    >
                      <SocialGlyph type={ch.glyph} className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-zinc-900 truncate leading-tight">
                        {ch.name}
                      </p>
                      <p className="text-[9.5px] text-zinc-500 truncate mt-0.5">{ch.handle}</p>
                    </div>
                  </a>
                ))}
              </div>
            )}

            {/* Footer Alamat & Sosmed */}
            <div className="pt-4 border-t border-zinc-200/80 space-y-2.5 text-xs text-zinc-600">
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
          </div>
        </section>
      </main>

      {/* 4. BOTTOM NAV BAR PERMANEN & RINGAN (SELALU ADA DI MOBILE) */}
      <nav
        aria-label="Navigasi Utama Aplikasi Mobile"
        className="fixed inset-x-0 bottom-0 z-40 bg-white/98 border-t border-zinc-200 shadow-[0_-4px_18px_-8px_rgba(15,23,42,0.14)] pb-safe overflow-visible"
      >
        <div className="grid grid-cols-5 h-[62px] max-w-md mx-auto px-1.5 items-end overflow-visible">
          <button
            type="button"
            onClick={() => (onGoToPublic ? onGoToPublic('siswa-alumni') : onPrimaryAccess?.())}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-600 hover:text-zinc-950 active:scale-95 transition-transform cursor-pointer"
          >
            <FileCheck2 className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">Layanan</span>
          </button>

          <button
            type="button"
            onClick={() => (onGoToPublic ? onGoToPublic('lacak-tiket') : onPrimaryAccess?.())}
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
