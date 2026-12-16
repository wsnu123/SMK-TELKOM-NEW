import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  FileCheck2,
  Globe,
  Home,
  LogIn,
  Mail,
  MapPin,
  Monitor,
  Paperclip,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { ResilientImage } from './ResilientImage';

function MobileSocialGlyph({ type, className = 'w-4 h-4' }) {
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
  const [posterIndex, setPosterIndex] = useState(Math.min(2, Math.max(0, posters.length - 1)));
  const [openStepId, setOpenStepId] = useState(workflowSteps[0]?.id || 'step-1');

  // Refs untuk animasi 7-Card 3D Curved Orbital Carousel khusus Mobile (60fps, smooth edge fade)
  const orbitStageRef = useRef(null);
  const orbitCardRefs = useRef([]);
  const orbitPausedRef = useRef(false);
  const posterTouchStartXRef = useRef(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const total = 7;
    let phase = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const layoutCards = () => {
      const stageWidth = orbitStageRef.current?.clientWidth || 360;
      const spacing = Math.min(162, Math.max(138, stageWidth * 0.42));

      for (let i = 0; i < total; i += 1) {
        const el = orbitCardRefs.current[i];
        if (!el) continue;

        let d = (i - 3 - phase) % total;
        if (d > total / 2) d -= total;
        if (d < -total / 2) d += total;

        const absD = Math.abs(d);
        const tx = d * spacing;
        const rotY = -d * 14;
        const tz = -absD * absD * 22;
        const ty = absD * absD * 3.5;
        const scale = Math.max(0.76, 1.0 - absD * 0.095);
        const opacity = absD > 2.2 ? Math.max(0, 1 - (absD - 2.2) / 0.65) : 1;
        const zIndex = Math.round(40 - absD * 10);

        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(
          1
        )}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
        el.style.pointerEvents = opacity < 0.3 ? 'none' : 'auto';
      }
    };

    layoutCards();
    if (prefersReduced) {
      window.addEventListener('resize', layoutCards, { passive: true });
      return () => window.removeEventListener('resize', layoutCards);
    }

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (!orbitPausedRef.current) {
        phase = (phase + dt * 0.22) % total;
      }
      layoutCards();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', layoutCards, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', layoutCards);
    };
  }, []);

  const handlePrevPoster = () => {
    setPosterIndex((prev) => (prev - 1 + posters.length) % posters.length);
  };

  const handleNextPoster = () => {
    setPosterIndex((prev) => (prev + 1) % posters.length);
  };

  const getPosterRelativeOffset = (idx) => {
    let diff = idx - posterIndex;
    const half = Math.floor(posters.length / 2);
    if (diff > half) diff -= posters.length;
    if (diff < -half) diff += posters.length;
    return diff;
  };

  return (
    <div className="md:hidden min-h-screen bg-[#F5F6F8] text-[#111217] flex flex-col">
      {/* 1. MINIMAL NATIVE APP HEADER — 1 LOGO KIRI + 1 AKSI KANAN */}
      <header
        className={`fixed top-0 inset-x-0 z-50 h-14 px-5 flex items-center justify-between transition-all duration-300 ${
          isScrolled
            ? 'bg-white/95 backdrop-blur-xl border-b border-zinc-200/80 shadow-[0_4px_20px_-10px_rgba(15,23,42,0.12)]'
            : 'bg-transparent'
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
            className={`h-7 w-auto object-contain transition-all duration-300 ${
              isScrolled ? '' : 'brightness-0 invert'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={onPrimaryAccess}
          className={`inline-flex items-center gap-1.5 h-8.5 px-3.5 rounded-full text-xs font-bold tracking-tight transition-all active:scale-95 cursor-pointer ${
            isScrolled
              ? 'bg-[#CD0B20] text-white shadow-xs'
              : 'bg-white/16 backdrop-blur-md border border-white/30 text-white'
          }`}
        >
          <span>{user ? 'Dashboard' : 'Masuk'}</span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </header>

      {/* 2. SCULPTURAL TELKOM CRIMSON HERO + 7-CARD 3D ORBITAL CAROUSEL (PRO MAX TUNED) */}
      <section
        aria-label="Beranda Utama Mobile"
        className="relative overflow-hidden bg-[#CD0B20] pt-18 pb-12"
      >
        <div className="absolute inset-0 bg-[#CD0B20]" aria-hidden="true" />
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
          <ResilientImage
            src={heroBgImg}
            alt=""
            className="w-full h-full object-cover object-center opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#8A0514]/82 via-[#CD0B20]/66 to-[#990617]/96" />
          <svg
            className="absolute -right-24 -top-20 w-[300px] h-[300px] text-white/12"
            viewBox="0 0 320 320"
            fill="none"
          >
            <circle cx="160" cy="160" r="145" stroke="currentColor" strokeWidth="1" />
            <circle cx="160" cy="160" r="102" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
          </svg>
          <div className="absolute -right-12 top-40 w-48 h-48 rounded-full bg-[#FFD25A]/15 blur-3xl" />
        </div>

        <div className="relative z-10 max-w-md mx-auto px-5">
          <div className="flex items-center gap-2.5 mb-3">
            <span className="w-6 h-[2px] rounded-full bg-[#FFE082]" aria-hidden="true" />
            <span className="text-[10.5px] font-bold tracking-[0.16em] uppercase text-[#FFE082]">
              Tata Usaha Digital
            </span>
          </div>

          <h1 className="font-display text-[31px] font-extrabold tracking-[-0.035em] leading-[1.06] text-white drop-shadow-[0_6px_24px_rgba(70,0,8,0.28)]">
            Kelola Persuratan
            <span className="block mt-1 bg-gradient-to-r from-[#FFF5CC] via-[#FFE082] to-[#FFD25A] bg-clip-text text-transparent">
              Tertib &amp; Terintegrasi<span className="text-white">.</span>
            </span>
          </h1>

          <p className="mt-2.5 text-[13px] leading-[1.58] text-white/86 max-w-[320px]">
            Satu portal resmi SMK Telkom Purwokerto untuk agenda surat, disposisi pimpinan, dan
            layanan publik secara real-time.
          </p>

          <div className="mt-5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onGoToPublic || onPrimaryAccess}
              className="flex-1 inline-flex items-center justify-between h-11.5 pl-5 pr-1.5 rounded-full bg-white text-[#CD0B20] text-[13px] font-extrabold tracking-tight shadow-[0_14px_32px_-10px_rgba(50,0,8,0.5)] active:scale-[0.98] transition-all cursor-pointer"
            >
              <span>Ajukan Layanan</span>
              <span className="w-8.5 h-8.5 rounded-full bg-[#101115] text-white flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenVideo}
              className="inline-flex items-center justify-center gap-1.5 h-11.5 px-4 rounded-full bg-white/14 backdrop-blur-md border border-white/28 text-white text-xs font-bold active:scale-[0.97] transition-all shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Panduan</span>
            </button>
          </div>
        </div>

        {/* SIGNATURE ANIMASI #1: 7-CARD 3D CURVED ORBITAL CAROUSEL KHUSUS MOBILE (SOFT EDGE FADE) */}
        <div className="relative z-10 w-full mt-6">
          {/* Mask gradasi lembut kiri & kanan agar kartu meluncur halus tanpa terpotong tajam */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-10 z-50 bg-gradient-to-r from-[#9E0617]/90 via-[#9E0617]/35 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 z-50 bg-gradient-to-l from-[#9E0617]/90 via-[#9E0617]/35 to-transparent"
          />

          <div
            ref={orbitStageRef}
            onTouchStart={() => {
              orbitPausedRef.current = true;
            }}
            onTouchEnd={() => {
              orbitPausedRef.current = false;
            }}
            className="relative h-[206px] w-full flex items-center justify-center overflow-hidden"
            style={{ perspective: '920px', transformStyle: 'preserve-3d' }}
          >
            {/* Kartu 1: Grafik Batang Agenda Keluar */}
            <button
              ref={(el) => {
                orbitCardRefs.current[0] = el;
              }}
              type="button"
              onClick={onPrimaryAccess}
              aria-label="Statistik 7 Unit Sekolah"
              className="absolute w-[150px] h-[178px] rounded-2xl bg-white/95 border border-white shadow-[0_18px_38px_-14px_rgba(45,0,6,0.45)] p-3.5 flex flex-col justify-between text-left will-change-transform cursor-pointer"
            >
              <div>
                <p className="text-[9.5px] font-semibold text-[#CD0B20]">Agenda Keluar</p>
                <p className="font-display text-[11.5px] font-bold text-zinc-900 leading-snug mt-0.5">
                  Statistik 7 Unit
                </p>
              </div>
              <div className="flex items-end justify-between gap-1 h-20 pt-2">
                {heroBarData.map((bar) => (
                  <div key={bar.code} className="flex-1 flex flex-col items-center gap-0.5 h-full justify-end">
                    <div
                      className="w-full rounded-t-sm bg-gradient-to-t from-[#CD0B20] to-red-400/85"
                      style={{ height: `${bar.height}%` }}
                    />
                    <span className="font-mono text-[6.5px] text-zinc-400">{bar.code}</span>
                  </div>
                ))}
              </div>
            </button>

            {/* Kartu 2: Standar Penomoran 7 Unit */}
            <button
              ref={(el) => {
                orbitCardRefs.current[1] = el;
              }}
              type="button"
              onClick={onPrimaryAccess}
              aria-label="Standar Penomoran 7 Unit Resmi"
              className="absolute w-[150px] h-[178px] rounded-2xl bg-white border border-white shadow-[0_18px_38px_-14px_rgba(45,0,6,0.45)] p-3.5 flex flex-col justify-between text-left will-change-transform cursor-pointer"
            >
              <div>
                <p className="text-[9.5px] font-medium text-zinc-400">Standar Baku</p>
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
                  <div key={u.code} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[9px]">
                      <span className="font-semibold text-zinc-700">{u.name}</span>
                      <span className="font-mono text-zinc-400">{u.code}</span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-zinc-100 overflow-hidden">
                      <div className="h-full rounded-full bg-[#CD0B20]" style={{ width: u.pct }} />
                    </div>
                  </div>
                ))}
              </div>
            </button>

            {/* Kartu 3: Foto Gerbang SMK Telkom */}
            <button
              ref={(el) => {
                orbitCardRefs.current[2] = el;
              }}
              type="button"
              onClick={onPrimaryAccess}
              aria-label="Gerbang SMK Telkom Purwokerto"
              className="absolute w-[150px] h-[178px] rounded-2xl overflow-hidden bg-zinc-900 border-2 border-white/85 shadow-[0_20px_42px_-14px_rgba(45,0,6,0.5)] text-left will-change-transform cursor-pointer"
            >
              <ResilientImage
                src={heroGateImg}
                alt="Gerbang SMK Telkom Purwokerto"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <div className="absolute inset-x-2 bottom-2 bg-white/95 rounded-xl p-2 grid grid-cols-2 divide-x divide-zinc-200">
                <div className="pr-1.5">
                  <p className="text-[8px] text-zinc-500">Agenda</p>
                  <p className="font-mono text-[10px] font-bold text-zinc-950">Terarsip</p>
                </div>
                <div className="pl-1.5">
                  <p className="text-[8px] text-zinc-500">Format</p>
                  <p className="font-mono text-[10px] font-bold text-[#CD0B20]">SMKTEL</p>
                </div>
              </div>
            </button>

            {/* Kartu 4: Kurva Tren Penomoran Otomatis */}
            <button
              ref={(el) => {
                orbitCardRefs.current[3] = el;
              }}
              type="button"
              onClick={onPrimaryAccess}
              aria-label="Ketertiban Nomor Surat Otomatis"
              className="absolute w-[150px] h-[178px] rounded-2xl bg-white border border-white shadow-[0_20px_44px_-12px_rgba(45,0,6,0.48)] p-3.5 flex flex-col justify-between text-left will-change-transform cursor-pointer"
            >
              <div>
                <p className="font-display text-[11.5px] font-bold text-zinc-900 leading-snug">
                  Ketertiban Nomor Surat
                </p>
                <p className="font-mono text-[9px] text-[#CD0B20] font-semibold mt-0.5 truncate">
                  SMKTEL.001/SIS/DOY
                </p>
              </div>
              <div className="relative h-18 w-full">
                <svg viewBox="0 0 180 80" className="w-full h-full overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id="mobileTelkomAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#CD0B20" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#CD0B20" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 0 68 C 28 62, 46 44, 72 48 C 98 52, 118 22, 146 26 C 160 28, 170 14, 180 8 L 180 80 L 0 80 Z"
                    fill="url(#mobileTelkomAreaGrad)"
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

            {/* Kartu 5: Kartu Obsidian Hitam Elegan */}
            <button
              ref={(el) => {
                orbitCardRefs.current[4] = el;
              }}
              type="button"
              onClick={onPrimaryAccess}
              aria-label="Sistem Persuratan Terpadu"
              className="absolute w-[150px] h-[178px] rounded-2xl bg-[#111113] border border-white/15 shadow-[0_20px_42px_-14px_rgba(0,0,0,0.6)] p-3.5 flex flex-col justify-between text-left will-change-transform cursor-pointer"
            >
              <div className="w-6 h-6 rounded-md bg-[#CD0B20] text-white flex items-center justify-center font-display text-[10px] font-extrabold">
                TS
              </div>
              <p className="font-display text-[11.5px] leading-[1.35] font-medium text-zinc-400">
                <span className="text-white font-bold">Sistem</span> memadukan{' '}
                <span className="text-white font-semibold">Agenda</span>,{' '}
                <span className="text-white font-semibold">Disposisi</span> &amp;{' '}
                <span className="text-red-400 font-semibold">Arsip Cloud</span>.
              </p>
              <span className="font-mono text-[9px] text-zinc-500">Tata Usaha · PWT</span>
            </button>

            {/* Kartu 6: Kaca Merah Disposisi & Scan */}
            <button
              ref={(el) => {
                orbitCardRefs.current[5] = el;
              }}
              type="button"
              onClick={onPrimaryAccess}
              aria-label="Disposisi dan Scan PDF"
              className="absolute w-[150px] h-[178px] rounded-2xl bg-[#CD0B20]/82 backdrop-blur-md border border-white/40 shadow-[0_18px_38px_-14px_rgba(45,0,6,0.45)] p-3.5 flex flex-col items-center justify-center text-center gap-2.5 will-change-transform cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full bg-white text-[#CD0B20] shadow-md flex items-center justify-center">
                <FileCheck2 className="w-4.5 h-4.5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="font-display text-xs font-bold text-white leading-tight">
                  Disposisi &amp; Scan
                </p>
                <p className="text-[10px] text-white/90 leading-snug">
                  Instruksi pimpinan &amp; PDF
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[9px] font-mono text-white/95">
                <Paperclip className="w-2.5 h-2.5" aria-hidden="true" />
                <span>PDF / Foto</span>
              </span>
            </button>

            {/* Kartu 7: Booking Jadwal Anti Bentrok */}
            <button
              ref={(el) => {
                orbitCardRefs.current[6] = el;
              }}
              type="button"
              onClick={onGoToPublic || onPrimaryAccess}
              aria-label="Booking Jadwal Anti Bentrok"
              className="absolute w-[150px] h-[178px] rounded-2xl bg-white/95 border border-white shadow-[0_18px_38px_-14px_rgba(45,0,6,0.45)] p-3.5 flex flex-col justify-between text-left will-change-transform cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[9.5px] font-semibold text-[#CD0B20]">Booking Jadwal</span>
                <CalendarDays className="w-3 h-3 text-zinc-400 shrink-0" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div className="p-1.5 rounded-lg bg-zinc-50 border border-zinc-200/80">
                  <p className="text-[9.5px] font-bold text-zinc-900 truncate">Lapangan Utama</p>
                  <p className="font-mono text-[8px] text-zinc-500">08 Jan · Disetujui</p>
                </div>
                <div className="p-1.5 rounded-lg bg-amber-50/70 border border-amber-200/70">
                  <p className="text-[9.5px] font-semibold text-amber-900 truncate">Antrian #1</p>
                  <p className="font-mono text-[8px] text-amber-700">Naik Otomatis</p>
                </div>
              </div>
              <p className="font-display text-sm font-extrabold text-zinc-950 leading-none">
                Anti Bentrok
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* 3. ELEVATED PEARL-WHITE APP SHEET — ARSITEKTUR SUPER-APP FLAGSHIP */}
      <main className="relative z-20 -mt-5 rounded-t-[30px] bg-[#F5F6F8] flex-1 px-5 pt-5 pb-12 space-y-8 shadow-[0_-12px_36px_-18px_rgba(15,23,42,0.22)]">
        {/* A. FLOATING WHITE QUICK-ACTION LAUNCHER (4 SQUIRCLE ICONS) */}
        <section aria-label="Menu Cepat Layanan">
          <div className="bg-white rounded-[24px] p-4 border border-zinc-200/75 shadow-[0_14px_36px_-18px_rgba(15,23,42,0.14)]">
            <div className="grid grid-cols-4 gap-2">
              {[
                {
                  label: 'Layanan',
                  Icon: FileCheck2,
                  boxClass: 'bg-red-50 text-[#CD0B20] border border-red-100/90',
                  onClick: onGoToPublic || onPrimaryAccess,
                },
                {
                  label: 'Booking',
                  Icon: CalendarDays,
                  boxClass: 'bg-amber-50 text-amber-700 border border-amber-100/90',
                  onClick: onGoToPublic || onPrimaryAccess,
                },
                {
                  label: 'Panduan',
                  Icon: Play,
                  boxClass: 'bg-zinc-900 text-white border border-zinc-800',
                  onClick: onOpenVideo,
                },
                {
                  label: user ? 'Dashboard' : 'Login TU',
                  Icon: Monitor,
                  boxClass: 'bg-[#CD0B20] text-white shadow-[0_8px_18px_-6px_rgba(205,11,32,0.55)]',
                  onClick: onPrimaryAccess,
                },
              ].map(({ label, Icon, boxClass, onClick }) => (
                <button
                  key={label}
                  type="button"
                  onClick={onClick}
                  className="flex flex-col items-center gap-2 py-1 rounded-2xl active:scale-95 transition-transform cursor-pointer"
                >
                  <span
                    className={`w-12 h-12 rounded-[16px] flex items-center justify-center ${boxClass}`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-semibold text-zinc-700 leading-none truncate max-w-full">
                    {label}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-3.5 pt-3 border-t border-zinc-100 flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-zinc-600 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>Cloud Real-Time · 7 Unit Resmi</span>
              </span>
              <span className="font-mono font-bold text-[#CD0B20]">SMKTEL</span>
            </div>
          </div>
        </section>

        {/* B. OBSIDIAN EDITORIAL SHOWCASE CARD */}
        <section aria-label="Ringkasan Sistem Persuratan" className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#CD0B20]">
                Ringkasan Portal
              </p>
              <h2 className="font-display text-[21px] font-extrabold tracking-tight text-zinc-950 leading-tight mt-0.5">
                Administrasi Terpadu
              </h2>
            </div>
            <button
              type="button"
              onClick={onPrimaryAccess}
              className="text-xs font-bold text-[#CD0B20] inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
            >
              <span>Buka</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="rounded-[26px] overflow-hidden bg-[#0F1014] text-white shadow-[0_22px_48px_-18px_rgba(15,23,42,0.34)]">
            <div className="relative aspect-[16/9]">
              <ResilientImage
                src={heroGateImg}
                alt="Gerbang Kawasan Pendidikan Telkom Terpadu SMK Telkom Purwokerto"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F1014] via-[#0F1014]/25 to-transparent" />
            </div>

            <div className="px-5 pb-5 -mt-6 relative z-10 space-y-4">
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FFE082]">
                  SMK Telkom Purwokerto
                </p>
                <p className="font-display text-[17px] font-bold leading-snug text-white">
                  Satu ruang kerja untuk agenda surat, disposisi, dan arsip sekolah.
                </p>
              </div>

              <div className="grid grid-cols-3 divide-x divide-white/10 pt-3.5 border-t border-white/10 text-center">
                <div className="pr-2">
                  <p className="font-display text-base font-extrabold text-white tabular-nums">
                    2 Buku
                  </p>
                  <p className="text-[10.5px] text-zinc-400 mt-0.5">Masuk &amp; Keluar</p>
                </div>
                <div className="px-2">
                  <p className="font-display text-base font-extrabold text-[#FFE082] tabular-nums">
                    7 Unit
                  </p>
                  <p className="text-[10.5px] text-zinc-400 mt-0.5">Klasifikasi Resmi</p>
                </div>
                <div className="pl-2">
                  <p className="font-display text-base font-extrabold text-white">Otomatis</p>
                  <p className="text-[10.5px] text-zinc-400 mt-0.5">Format SMKTEL</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-5 px-5 pb-1">
            {aboutHighlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="snap-start shrink-0 w-[210px] bg-white rounded-2xl p-3.5 border border-zinc-200/80 shadow-[0_6px_18px_-12px_rgba(15,23,42,0.12)] flex items-center gap-3"
                >
                  <span className="w-9 h-9 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                    <Icon className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold text-zinc-950 truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate mt-0.5">{item.subtitle}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* C. SIGNATURE ANIMASI #2: 5-CARD FANNED 3D POSTER DECK (TUNED UNTUK LAYAR HP + SWIPE!) */}
        {posters.length > 0 && (
          <section id="mobile-poster" aria-label="Galeri Poster Sekolah" className="space-y-4 scroll-mt-18">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#CD0B20]">
                  Sorotan Stematel
                </p>
                <h2 className="font-display text-[21px] font-extrabold tracking-tight text-zinc-950 leading-tight mt-0.5">
                  Galeri Informasi
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold text-zinc-400 tabular-nums">
                {String(posterIndex + 1).padStart(2, '0')} / {String(posters.length).padStart(2, '0')}
              </span>
            </div>

            <div className="bg-white rounded-[26px] border border-zinc-200/80 shadow-[0_14px_34px_-18px_rgba(15,23,42,0.14)] pt-6 pb-5 px-3 overflow-hidden">
              <div
                onTouchStart={(e) => {
                  posterTouchStartXRef.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  const startX = posterTouchStartXRef.current;
                  const endX = e.changedTouches[0]?.clientX ?? null;
                  posterTouchStartXRef.current = null;
                  if (startX !== null && endX !== null) {
                    const delta = endX - startX;
                    if (delta > 36) handlePrevPoster();
                    else if (delta < -36) handleNextPoster();
                  }
                }}
                className="relative h-[278px] flex items-center justify-center overflow-hidden"
              >
                {posters.map((poster, idx) => {
                  const offset = getPosterRelativeOffset(idx);
                  const absOffset = Math.abs(offset);
                  const isCenter = offset === 0;

                  const translateX =
                    offset === 0
                      ? '0%'
                      : offset === -1
                      ? '-48%'
                      : offset === 1
                      ? '48%'
                      : offset === -2
                      ? '-84%'
                      : '84%';

                  const scale = isCenter ? 1 : absOffset === 1 ? 0.84 : 0.7;
                  const zIndex = 30 - absOffset * 10;
                  const opacity = isCenter ? 1 : absOffset === 1 ? 0.92 : 0.55;

                  return (
                    <button
                      key={poster.id}
                      type="button"
                      onClick={() => {
                        if (isCenter) {
                          onPreviewPoster(poster);
                        } else {
                          setPosterIndex(idx);
                        }
                      }}
                      aria-label={
                        isCenter ? `Perbesar poster ${poster.title}` : `Pilih poster ${poster.title}`
                      }
                      style={{
                        transform: `translate3d(${translateX}, 0, 0) scale(${scale})`,
                        zIndex,
                        opacity,
                      }}
                      className={`absolute w-[198px] h-[258px] rounded-2xl overflow-hidden bg-zinc-900 border-2 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer select-none ${
                        isCenter
                          ? 'border-[#CD0B20] shadow-[0_20px_40px_-14px_rgba(15,23,42,0.45)]'
                          : 'border-white/80 shadow-md'
                      }`}
                    >
                      <ResilientImage
                        src={poster.image}
                        alt={`Poster ${poster.title}`}
                        className="w-full h-full object-cover object-center"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Kontrol ← 03 / 05 → + Dots Minimalis */}
              <div className="mt-4 flex flex-col items-center gap-3">
                <div className="flex items-center justify-center gap-5">
                  <button
                    type="button"
                    onClick={handlePrevPoster}
                    aria-label="Poster sebelumnya"
                    className="w-9 h-9 rounded-full border border-zinc-200 bg-zinc-50 hover:border-[#CD0B20] hover:text-[#CD0B20] active:scale-95 flex items-center justify-center text-zinc-700 transition-all cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div className="text-center min-w-[110px]">
                    <p className="text-xs font-bold text-zinc-900 truncate max-w-[140px]">
                      {posters[posterIndex]?.label}
                    </p>
                    <p className="font-mono text-[10.5px] text-zinc-400 tabular-nums">
                      {posters[posterIndex]?.index} / 0{posters.length}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextPoster}
                    aria-label="Poster berikutnya"
                    className="w-9 h-9 rounded-full border border-zinc-200 bg-zinc-50 hover:border-[#CD0B20] hover:text-[#CD0B20] active:scale-95 flex items-center justify-center text-zinc-700 transition-all cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-center gap-1.5">
                  {posters.map((poster, idx) => (
                    <button
                      key={poster.id}
                      type="button"
                      onClick={() => setPosterIndex(idx)}
                      aria-label={`Poster ${idx + 1}: ${poster.label}`}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        idx === posterIndex ? 'w-6 bg-[#CD0B20]' : 'w-1.5 bg-zinc-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* D. FASILITAS SEKOLAH — EDITORIAL SNAP CARDS */}
        {facilities.length > 0 && (
          <section aria-label="Fasilitas Sekolah" className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#CD0B20]">
                  Sarana Belajar
                </p>
                <h2 className="font-display text-[21px] font-extrabold tracking-tight text-zinc-950 leading-tight mt-0.5">
                  Fasilitas Sekolah
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-zinc-400 inline-flex items-center gap-1">
                <span>Geser</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </span>
            </div>

            <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-5 px-5 pb-2">
              {facilities.map((facility) => (
                <article
                  key={facility.id}
                  className="snap-center shrink-0 w-[82vw] max-w-[310px] bg-white rounded-[24px] overflow-hidden border border-zinc-200/80 shadow-[0_14px_34px_-18px_rgba(15,23,42,0.16)]"
                >
                  <div className="relative aspect-[16/10] bg-zinc-200">
                    <ResilientImage
                      src={facility.image}
                      alt={`Fasilitas ${facility.title}`}
                      className={`w-full h-full object-cover ${facility.imagePos || 'object-center'}`}
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white font-mono text-[10px] font-bold">
                      {facility.step}
                    </span>
                  </div>
                  <div className="p-4 space-y-1.5">
                    <h3 className="font-display text-base font-bold text-zinc-950 leading-snug">
                      {facility.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-zinc-500 line-clamp-2">
                      {facility.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* E. STANDAR PENOMORAN & 7 UNIT KERJA */}
        <section aria-label="Standar Penomoran dan Unit Kerja" className="space-y-4">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#CD0B20]">
              Tata Naskah Dinas
            </p>
            <h2 className="font-display text-[21px] font-extrabold tracking-tight text-zinc-950 leading-tight mt-0.5">
              Standar Penomoran Baku
            </h2>
          </div>

          <div className="rounded-[24px] bg-[#0F1014] text-white p-5 space-y-4 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.35)]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FFE082]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Otomatis &amp; Anti Ganda</span>
              </span>
              <span className="font-mono text-[10px] text-zinc-500">ISO · YPT</span>
            </div>

            <div className="space-y-2.5">
              <div className="rounded-2xl bg-white/[0.06] border border-white/10 px-3.5 py-3">
                <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Agenda Keluar
                </p>
                <p className="font-mono text-xs font-semibold text-white mt-1 break-all">
                  SMKTEL.<span className="text-[#FFE082]">001</span>/
                  <span className="text-rose-400">SIS</span>/DOY/KS.00/01/2026
                </p>
              </div>

              <div className="rounded-2xl bg-white/[0.06] border border-white/10 px-3.5 py-3">
                <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                  Agenda Masuk
                </p>
                <p className="font-mono text-xs font-semibold text-white mt-1 break-all">
                  AM.<span className="text-[#FFE082]">001</span>/
                  <span className="text-rose-400">SIS</span>/SMKTEL/01/2026
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-[24px] p-4 border border-zinc-200/80 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.12)] space-y-3">
            <p className="text-xs font-bold text-zinc-900">7 Unit Pengirim &amp; Penerima Resmi</p>
            <div className="grid grid-cols-2 gap-2">
              {unitOptions.map((unit) => {
                const [name, code] = String(unit).split('/');
                return (
                  <div
                    key={unit}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200/70"
                  >
                    <span className="text-xs font-semibold text-zinc-800 truncate">{name}</span>
                    <span className="font-mono text-[10px] font-bold text-[#CD0B20] bg-red-50 px-1.5 py-0.5 rounded shrink-0">
                      {code}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* F. ALUR PENGGUNAAN — INTERACTIVE VERTICAL STEPPER */}
        {workflowSteps.length > 0 && (
          <section aria-label="Alur Penggunaan Sistem" className="space-y-4">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#CD0B20]">
                Panduan Singkat
              </p>
              <h2 className="font-display text-[21px] font-extrabold tracking-tight text-zinc-950 leading-tight mt-0.5">
                4 Langkah Penggunaan
              </h2>
            </div>

            <div className="bg-white rounded-[24px] p-4 border border-zinc-200/80 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.12)] divide-y divide-zinc-100">
              {workflowSteps.map((step) => {
                const isOpen = openStepId === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setOpenStepId(step.id)}
                    aria-expanded={isOpen}
                    className="w-full py-3 first:pt-1 last:pb-1 text-left flex items-start gap-3.5 cursor-pointer"
                  >
                    <span
                      className={`w-7 h-7 rounded-full font-mono text-[11px] font-bold flex items-center justify-center shrink-0 transition-colors ${
                        isOpen
                          ? 'bg-[#CD0B20] text-white shadow-xs'
                          : 'bg-zinc-100 text-zinc-500'
                      }`}
                    >
                      {step.number}
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p
                        className={`text-sm font-bold leading-snug transition-colors ${
                          isOpen ? 'text-zinc-950' : 'text-zinc-700'
                        }`}
                      >
                        {step.title}
                      </p>
                      {isOpen && (
                        <p className="text-xs leading-relaxed text-zinc-500 mt-1.5">
                          {step.description}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* G. SIGNATURE SECTION #3: PORTAL TATA USAHA + SISWI STEMATEL + 6 KANAL RESMI */}
        <section
          aria-label="Portal Tata Usaha dan Kanal Resmi Sekolah"
          className="relative rounded-[28px] bg-white border border-zinc-200/80 shadow-[0_18px_42px_-20px_rgba(15,23,42,0.16)] overflow-hidden pt-7 pb-5 px-4 text-center"
        >
          {/* Lingkaran Radar Konsentris Halus */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-10 flex justify-center"
          >
            <div className="w-[310px] h-[310px] rounded-full border border-dashed border-red-200/70 flex items-center justify-center">
              <div className="w-[215px] h-[215px] rounded-full border border-red-100/90" />
            </div>
          </div>

          <div className="relative z-10 space-y-2.5 max-w-xs mx-auto">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#CD0B20]">
              Portal Tata Usaha
            </p>
            <h2 className="font-display text-[22px] font-extrabold tracking-tight leading-[1.15] text-zinc-950">
              Siap Kelola Persuratan{' '}
              <span className="text-[#CD0B20]">Lebih Tertib</span> di SMK Telkom Purwokerto?
            </h2>
            <p className="text-xs leading-relaxed text-zinc-500">
              Akses portal administrasi resmi untuk agenda keluar, penomoran otomatis, serta kanal
              informasi sekolah.
            </p>

            <div className="pt-2 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onPrimaryAccess}
                className="inline-flex items-center gap-2 h-10 pl-4 pr-1.5 rounded-full bg-[#CD0B20] hover:bg-[#A8091A] text-white text-xs font-bold shadow-[0_10px_22px_-8px_rgba(205,11,32,0.55)] active:scale-95 transition-all cursor-pointer"
              >
                <span>{user ? 'Buka Dashboard' : 'Masuk Portal'}</span>
                <span className="w-7 h-7 rounded-full bg-white text-[#CD0B20] flex items-center justify-center">
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>

              <a
                href="mailto:info@smktelkom-pwt.sch.id"
                className="inline-flex items-center justify-center h-10 px-4 rounded-full bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:border-red-200 hover:text-[#CD0B20] active:scale-95 transition-all"
              >
                Hubungi TU
              </a>
            </div>
          </div>

          {/* Stage Siswi Stematel Cutout + Watermark SMK TELKOM PURWOKERTO */}
          {modelStematelImg && (
            <div className="relative mt-5 flex flex-col items-center justify-end overflow-hidden pt-2">
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-x-0 top-6 text-center font-display text-[36px] font-black tracking-tight leading-[0.95] text-zinc-100 uppercase"
              >
                SMK TELKOM
                <br />
                PURWOKERTO
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 w-44 h-24 rounded-full bg-[#CD0B20]/14 blur-2xl"
              />
              <ResilientImage
                src={modelStematelImg}
                alt="Siswi SMK Telkom Purwokerto"
                className="relative z-10 w-[215px] h-auto object-contain drop-shadow-[0_16px_26px_rgba(15,23,42,0.16)]"
              />
            </div>
          )}

          {/* 6 Kartu Kanal Resmi Sekolah (Grid 2 Kolom Rapi) */}
          {channels.length > 0 && (
            <div className="relative z-10 -mt-1 pt-4 border-t border-zinc-100 grid grid-cols-2 gap-2 text-left">
              {channels.map((ch) => (
                <a
                  key={ch.id}
                  href={ch.href}
                  target={ch.href.startsWith('http') ? '_blank' : undefined}
                  rel={ch.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="group flex items-center gap-2.5 p-2.5 rounded-2xl bg-zinc-50/90 hover:bg-white border border-zinc-200/80 hover:border-red-200 active:scale-[0.98] transition-all"
                >
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${ch.iconBg}`}
                  >
                    <MobileSocialGlyph type={ch.glyph} className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-bold text-zinc-900 truncate leading-tight">
                      {ch.name}
                    </p>
                    <p className="text-[10px] text-zinc-500 truncate mt-0.5">{ch.handle}</p>
                  </div>
                </a>
              ))}
            </div>
          )}
        </section>

        {/* H. COMPACT EXECUTIVE FOOTER */}
        <footer className="pt-2 pb-16 space-y-5 border-t border-zinc-200/80">
          <div className="flex items-center justify-between gap-3">
            <img
              src="/logo-smk-telkom.png"
              alt="Logo SMK Telkom Purwokerto"
              className="h-7 w-auto object-contain"
            />
            <img
              src="/logo-nextgen-telkom.png"
              alt="Telkom Schools NextGen"
              className="h-5 w-auto object-contain opacity-85"
            />
          </div>

          <p className="text-xs text-zinc-500 leading-relaxed flex items-start gap-2">
            <MapPin className="w-3.5 h-3.5 text-[#CD0B20] shrink-0 mt-0.5" aria-hidden="true" />
            <span>Jl. DI Panjaitan No. 128, Purwokerto Selatan, Banyumas, Jawa Tengah 53147</span>
          </p>

          <div className="flex items-center gap-2">
            {footerSocials.map((soc) => (
              <a
                key={soc.label}
                href={soc.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${soc.label} SMK Telkom Purwokerto`}
                className="w-9 h-9 rounded-full bg-white border border-zinc-200/90 text-zinc-600 hover:text-[#CD0B20] hover:border-red-200 active:scale-95 flex items-center justify-center transition-all"
              >
                <MobileSocialGlyph type={soc.glyph} className="w-4 h-4" />
              </a>
            ))}
          </div>

          <p className="text-[11px] text-zinc-400">
            © {new Date().getFullYear()} Tata Usaha SMK Telkom Purwokerto · Yayasan Pendidikan Telkom
          </p>
        </footer>
      </main>

      {/* 4. NATIVE BOTTOM TAB BAR DENGAN TOMBOL TENGAH BERANDA MENONJOL (KONSISTEN DENGAN DASHBOARD) */}
      <nav
        aria-label="Navigasi Utama Aplikasi Mobile"
        className="fixed inset-x-0 bottom-0 z-40 bg-white/96 backdrop-blur-xl border-t border-zinc-200/90 shadow-[0_-10px_28px_-14px_rgba(15,23,42,0.16)] pb-safe overflow-visible"
      >
        <div className="grid grid-cols-5 h-[64px] max-w-md mx-auto px-1.5 items-end overflow-visible">
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('mobile-poster');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="h-full flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-zinc-900 active:scale-95 transition-transform cursor-pointer"
          >
            <span className="w-10 h-7 rounded-full flex items-center justify-center">
              <Globe className="w-[18px] h-[18px] stroke-[1.9]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-medium leading-none">Galeri</span>
          </button>

          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="h-full flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-zinc-900 active:scale-95 transition-transform cursor-pointer"
          >
            <span className="w-10 h-7 rounded-full flex items-center justify-center">
              <FileCheck2 className="w-[18px] h-[18px] stroke-[1.9]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-medium leading-none">Layanan</span>
          </button>

          {/* Tombol Tengah Menonjol — Beranda Aktif */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-current="page"
            aria-label="Beranda"
            className="relative flex flex-col items-center justify-end pb-1.5 -mt-6 active:scale-95 transition-transform cursor-pointer select-none"
          >
            <span className="w-[54px] h-[54px] rounded-[20px] bg-gradient-to-br from-[#CD0B20] via-[#B8091C] to-[#8F0515] border-[4px] border-white shadow-[0_12px_26px_-6px_rgba(205,11,32,0.52)] flex items-center justify-center">
              <Home className="w-[22px] h-[22px] text-[#FFE082] stroke-[2.3]" aria-hidden="true" />
            </span>
            <span className="mt-0.5 text-[10.5px] font-extrabold text-[#CD0B20] leading-none">
              Beranda
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenVideo}
            className="h-full flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-zinc-900 active:scale-95 transition-transform cursor-pointer"
          >
            <span className="w-10 h-7 rounded-full flex items-center justify-center">
              <Play className="w-[18px] h-[18px] stroke-[1.9]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-medium leading-none">Panduan</span>
          </button>

          <button
            type="button"
            onClick={onPrimaryAccess}
            className="h-full flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-[#CD0B20] active:scale-95 transition-transform cursor-pointer"
          >
            <span className="w-10 h-7 rounded-full flex items-center justify-center">
              <LogIn className="w-[18px] h-[18px] stroke-[1.9]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-medium leading-none">
              {user ? 'Panel' : 'Masuk'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
