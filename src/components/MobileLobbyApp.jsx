import { useEffect, useRef, useState } from 'react';
import {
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
  aboutHighlights = [],
  posters = [],
  facilities = [],
  unitOptions = [],
  workflowSteps = [],
  footerSocials = [],
  onPrimaryAccess,
  onGoToPublic,
  onOpenVideo,
  onPreviewPoster,
}) {
  const [posterIndex, setPosterIndex] = useState(0);
  const [openStepId, setOpenStepId] = useState(workflowSteps[0]?.id || 'step-1');
  const posterRailRef = useRef(null);

  useEffect(() => {
    const rail = posterRailRef.current;
    if (!rail) return undefined;
    const handleScroll = () => {
      const children = rail.children;
      if (!children || children.length === 0) return;
      const railCenter = rail.scrollLeft + rail.clientWidth / 2;
      let closestIdx = 0;
      let minDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < children.length; i += 1) {
        const child = children[i];
        const center = child.offsetLeft + child.offsetWidth / 2;
        const dist = Math.abs(center - railCenter);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = i;
        }
      }
      setPosterIndex(closestIdx);
    };
    rail.addEventListener('scroll', handleScroll, { passive: true });
    return () => rail.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToPoster = (idx) => {
    const rail = posterRailRef.current;
    const target = rail?.children?.[idx];
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    setPosterIndex(idx);
  };

  return (
    <div className="md:hidden min-h-screen bg-[#F5F6F8] text-[#111217] flex flex-col">
      {/* 1. MINIMAL NATIVE APP HEADER — 1 LOGO KIRI + 1 AKSI KANAN (ZERO DUPLIKAT) */}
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

      {/* 2. SCULPTURAL TELKOM CRIMSON HERO STAGE — BERSIH, LEGA, TANPA KOTAK NUMPUK */}
      <section
        aria-label="Beranda Utama Mobile"
        className="relative overflow-hidden bg-[#CD0B20] pt-20 pb-16 px-5"
      >
        <div className="absolute inset-0 bg-[#CD0B20]" aria-hidden="true" />
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
          <ResilientImage
            src={heroBgImg}
            alt=""
            className="w-full h-full object-cover object-center opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#8A0514]/82 via-[#CD0B20]/68 to-[#990617]/95" />
          {/* Ornamen garis arsitektur super halus */}
          <svg
            className="absolute -right-24 -top-20 w-[300px] h-[300px] text-white/12"
            viewBox="0 0 320 320"
            fill="none"
          >
            <circle cx="160" cy="160" r="145" stroke="currentColor" strokeWidth="1" />
            <circle cx="160" cy="160" r="102" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
          </svg>
          <div className="absolute -right-12 bottom-4 w-48 h-48 rounded-full bg-[#FFD25A]/15 blur-3xl" />
        </div>

        <div className="relative z-10 max-w-md mx-auto">
          {/* Eyebrow editorial super bersih */}
          <div className="flex items-center gap-2.5 mb-3.5">
            <span className="w-6 h-[2px] rounded-full bg-[#FFE082]" aria-hidden="true" />
            <span className="text-[10.5px] font-bold tracking-[0.16em] uppercase text-[#FFE082]">
              Tata Usaha Digital
            </span>
          </div>

          <h1 className="font-display text-[32px] font-extrabold tracking-[-0.035em] leading-[1.06] text-white drop-shadow-[0_6px_24px_rgba(70,0,8,0.28)]">
            Kelola Persuratan
            <span className="block mt-1 bg-gradient-to-r from-[#FFF5CC] via-[#FFE082] to-[#FFD25A] bg-clip-text text-transparent">
              Tertib &amp; Terintegrasi<span className="text-white">.</span>
            </span>
          </h1>

          <p className="mt-3 text-[13.5px] leading-[1.6] text-white/86 max-w-[320px]">
            Satu portal resmi SMK Telkom Purwokerto untuk agenda surat, disposisi pimpinan, dan
            layanan publik secara real-time.
          </p>

          {/* 1 CTA Utama + 1 Aksi Sekunder Panduan (Proporsional & Bersih) */}
          <div className="mt-6 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onGoToPublic || onPrimaryAccess}
              className="flex-1 inline-flex items-center justify-between h-12 pl-5 pr-1.5 rounded-full bg-white text-[#CD0B20] text-[13px] font-extrabold tracking-tight shadow-[0_14px_32px_-10px_rgba(50,0,8,0.5)] active:scale-[0.98] transition-all cursor-pointer"
            >
              <span>Ajukan Layanan</span>
              <span className="w-9 h-9 rounded-full bg-[#101115] text-white flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenVideo}
              className="inline-flex items-center justify-center gap-1.5 h-12 px-4 rounded-full bg-white/14 backdrop-blur-md border border-white/28 text-white text-xs font-bold active:scale-[0.97] transition-all shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Panduan</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. ELEVATED PEARL-WHITE APP SHEET — ARSITEKTUR SUPER-APP FLAGSHIP */}
      <main className="relative z-20 -mt-7 rounded-t-[30px] bg-[#F5F6F8] flex-1 px-5 pt-5 pb-12 space-y-8 shadow-[0_-12px_36px_-18px_rgba(15,23,42,0.22)]">
        {/* A. FLOATING WHITE QUICK-ACTION LAUNCHER (4 SQUIRCLE ICONS — ALA LIVIN' / MYTELKOMSEL) */}
        <section aria-label="Menu Cepat Layanan" className="-mt-1">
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

        {/* B. OBSIDIAN EDITORIAL SHOWCASE CARD — KONTRAST MEWAH + ZERO STICKER OVERLOAD */}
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

          {/* 4 Kartu Fitur Geser Halus */}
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

        {/* C. GALERI POSTER — APP STORE "TODAY" NATIVE SNAP CAROUSEL */}
        {posters.length > 0 && (
          <section aria-label="Galeri Poster Sekolah" className="space-y-4">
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

            <div
              ref={posterRailRef}
              className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-5 px-5 pb-2"
            >
              {posters.map((poster) => (
                <button
                  key={poster.id}
                  type="button"
                  onClick={() => onPreviewPoster(poster)}
                  aria-label={`Lihat poster ${poster.title}`}
                  className="snap-center shrink-0 w-[76vw] max-w-[288px] relative rounded-[24px] overflow-hidden bg-zinc-900 aspect-[3/4] shadow-[0_18px_38px_-14px_rgba(15,23,42,0.28)] active:scale-[0.985] transition-transform text-left cursor-pointer"
                >
                  <ResilientImage
                    src={poster.image}
                    alt={`Poster ${poster.title}`}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                  <div className="absolute inset-x-4 bottom-4 text-white">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#CD0B20] text-[10px] font-bold tracking-wide">
                      {poster.label}
                    </span>
                    <p className="font-display text-sm font-bold leading-snug mt-1.5 line-clamp-2">
                      {poster.title}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {/* Indikator Titik Minimalis */}
            <div className="flex items-center justify-center gap-1.5">
              {posters.map((poster, idx) => (
                <button
                  key={poster.id}
                  type="button"
                  onClick={() => scrollToPoster(idx)}
                  aria-label={`Poster ${idx + 1}: ${poster.label}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    idx === posterIndex ? 'w-6 bg-[#CD0B20]' : 'w-1.5 bg-zinc-300'
                  }`}
                />
              ))}
            </div>
          </section>
        )}

        {/* D. FASILITAS SEKOLAH — EDITORIAL SNAP CARDS (TANPA PANAH NABRAK FOTO) */}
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

        {/* E. STANDAR PENOMORAN & 7 UNIT KERJA — OBSIDIAN CODE CARD + COMPACT DIRECTORY */}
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

          {/* 7 Unit Kerja — Grid Ringkas Bersih */}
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

        {/* G. COMPACT EXECUTIVE FOOTER */}
        <footer className="pt-4 pb-16 space-y-5 border-t border-zinc-200/80">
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

      {/* 4. NATIVE iOS-STYLE FROSTED-WHITE BOTTOM TAB BAR (SENADA DENGAN DASHBOARD) */}
      <nav
        aria-label="Navigasi Utama Aplikasi Mobile"
        className="fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-xl border-t border-zinc-200/85 shadow-[0_-8px_24px_-14px_rgba(15,23,42,0.14)] pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px] max-w-md mx-auto px-2">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-current="page"
            className="relative flex flex-col items-center justify-center gap-0.5 text-[#CD0B20] active:scale-95 transition-transform cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="absolute top-0.5 w-6 h-[3px] rounded-full bg-[#CD0B20]"
            />
            <span className="w-10 h-7 rounded-full bg-red-50 flex items-center justify-center">
              <Home className="w-[18px] h-[18px] stroke-[2.3]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-bold leading-none">Beranda</span>
          </button>

          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-zinc-900 active:scale-95 transition-transform cursor-pointer"
          >
            <span className="w-10 h-7 rounded-full flex items-center justify-center">
              <FileCheck2 className="w-[18px] h-[18px] stroke-[1.9]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-medium leading-none">Layanan</span>
          </button>

          <button
            type="button"
            onClick={onOpenVideo}
            className="flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-zinc-900 active:scale-95 transition-transform cursor-pointer"
          >
            <span className="w-10 h-7 rounded-full flex items-center justify-center">
              <Play className="w-[18px] h-[18px] stroke-[1.9]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-medium leading-none">Panduan</span>
          </button>

          <button
            type="button"
            onClick={onPrimaryAccess}
            className="flex flex-col items-center justify-center gap-0.5 text-zinc-500 hover:text-[#CD0B20] active:scale-95 transition-transform cursor-pointer"
          >
            <span className="w-10 h-7 rounded-full flex items-center justify-center">
              <LogIn className="w-[18px] h-[18px] stroke-[1.9]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-medium leading-none">
              {user ? 'Dashboard' : 'Masuk'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
