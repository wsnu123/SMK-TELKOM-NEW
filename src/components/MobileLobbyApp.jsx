import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  FileCheck2,
  Globe,
  Home,
  LayoutGrid,
  LogIn,
  Mail,
  MapPin,
  Paperclip,
  Play,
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
  const posterTouchStartXRef = useRef(null);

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
    <div className="md:hidden min-h-screen bg-white text-zinc-900 flex flex-col overflow-x-clip">
      {/* 1. HEADER MOBILE BERSIH — LOGO KIRI, 1 TOMBOL TEGAS KANAN */}
      <header
        className={`fixed top-0 inset-x-0 z-50 h-14 px-4 flex items-center justify-between transition-all duration-200 ${
          isScrolled
            ? 'bg-white/96 backdrop-blur-md border-b border-zinc-200/90'
            : 'bg-gradient-to-b from-[#B8091C]/75 to-transparent'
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

        <button
          type="button"
          onClick={onPrimaryAccess}
          className={`inline-flex items-center justify-center h-8 px-3.5 rounded-full text-[11px] font-bold tracking-[0.04em] uppercase transition-all active:scale-95 cursor-pointer ${
            isScrolled
              ? 'bg-[#CD0B20] text-white'
              : 'bg-white text-[#CD0B20] shadow-sm'
          }`}
        >
          {user ? 'Dashboard' : 'Login'}
        </button>
      </header>

      {/* 2. HERO MERAH TELKOM BERSIH & RINGKAS (RINGAN, TANPA ANIMASI 3D BERAT) */}
      <section
        aria-label="Beranda Utama Mobile"
        className="relative overflow-hidden bg-gradient-to-br from-[#B8091C] via-[#CD0B20] to-[#980716] pt-[74px] pb-12"
      >
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
          <ResilientImage
            src={heroBgImg}
            alt=""
            className="w-full h-full object-cover object-center opacity-25"
          />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/20 to-transparent" />
        </div>

        {/* Judul & Penjelasan Ringkas Simetris + 1 Tombol Utama */}
        <div className="relative z-10 max-w-[360px] mx-auto px-5 text-center">
          <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[10.5px] font-bold tracking-[0.12em] uppercase text-[#FFE082] mb-3">
            SMK Telkom Purwokerto
          </p>
          <h1 className="font-display text-[28px] min-[390px]:text-[30px] font-extrabold tracking-[-0.025em] leading-[1.12] text-white">
            Layanan Persuratan
            <span className="block text-[#FFE082]">Cepat &amp; Terintegrasi</span>
          </h1>

          <p className="mt-2.5 text-[13px] leading-[1.5] text-white/90 max-w-[295px] mx-auto text-balance">
            Ajukan surat resmi, lacak resi, cek syarat ijazah, dan kelola disposisi dari satu pintu.
          </p>

          <div className="mt-5 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onGoToPublic || onPrimaryAccess}
              className="inline-flex items-center gap-2 h-11 pl-5 pr-2 rounded-full bg-white text-[#CD0B20] text-[12.5px] font-bold tracking-[0.02em] whitespace-nowrap shadow-[0_10px_24px_-6px_rgba(70,0,10,0.42)] active:scale-95 transition-transform cursor-pointer"
            >
              <span>Mulai Layanan</span>
              <span className="w-7 h-7 rounded-full bg-[#18181B] text-white flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. KONTEN BERANDA GAYA APLIKASI MOBILE — BERSIH, SIMPLE, LANGSUNG KE INTI */}
      <main className="flex-1 bg-white -mt-5 relative z-20 rounded-t-[24px] shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)]">
        {/* A. AKSES LAYANAN UTAMA */}
        <section aria-label="Akses Layanan Utama" className="px-4 pt-5 pb-8 space-y-3.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="font-display text-[15px] font-bold text-zinc-950 tracking-tight">
              Akses Layanan
            </h2>
            <span className="text-[11px] font-medium text-zinc-400">Tata Usaha Digital</span>
          </div>

          {/* 2 Kartu Aksi Utama Berdampingan — Khas Aplikasi Mobile */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onGoToPublic || onPrimaryAccess}
              className="group rounded-2xl bg-white border border-zinc-200/95 p-3.5 text-left shadow-[0_6px_18px_-12px_rgba(15,23,42,0.16)] active:scale-[0.98] transition-all flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-4.5 h-4.5" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="w-4 h-4 text-zinc-400 group-hover:text-[#CD0B20] transition-colors shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="font-display text-[14.5px] font-bold text-zinc-950 leading-tight">
                  Portal Tamu
                </p>
                <p className="text-[11.5px] text-zinc-500 mt-0.5 leading-snug">
                  Surat &amp; lacak resi
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onPrimaryAccess}
              className="group rounded-2xl bg-[#14161B] border border-zinc-900 p-3.5 text-left shadow-[0_10px_22px_-12px_rgba(15,23,42,0.4)] active:scale-[0.98] transition-all flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-xl bg-[#CD0B20] text-white flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-4.5 h-4.5" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="w-4 h-4 text-zinc-500 group-hover:text-[#FFE082] transition-colors shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="font-display text-[14.5px] font-bold text-white leading-tight">
                  {user ? 'Panel Pegawai' : 'Login Pegawai'}
                </p>
                <p className="text-[11.5px] text-zinc-400 mt-0.5 leading-snug">
                  Agenda &amp; disposisi
                </p>
              </div>
            </button>
          </div>

          {/* Kartu Panduan Video Horizontal Ringkas (Tidak Memenuhi 1 Layar) */}
          <button
            type="button"
            onClick={onOpenVideo}
            aria-label="Putar panduan video cara kerja sistem persuratan"
            className="w-full rounded-2xl bg-[#FAFAFB] border border-zinc-200/90 p-2.5 flex items-center gap-3 text-left active:scale-[0.99] transition-transform cursor-pointer"
          >
            <div className="relative w-[96px] h-[62px] rounded-xl overflow-hidden bg-zinc-900 shrink-0">
              <ResilientImage
                src={heroGateImg}
                alt="Gerbang SMK Telkom Purwokerto"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                <span className="w-8 h-8 rounded-full bg-white text-[#CD0B20] shadow-sm flex items-center justify-center">
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
                </span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[13.5px] font-bold text-zinc-950 leading-snug">
                Panduan Penggunaan
              </p>
              <p className="text-[11.5px] text-zinc-500 mt-0.5 truncate">
                6 langkah singkat · Video interaktif
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0 mr-1" aria-hidden="true" />
          </button>

          {/* Strip 4 Keunggulan Geser Horizontal Ringkas */}
          {aboutHighlights.length > 0 && (
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-4 px-4 pt-1">
              {aboutHighlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="shrink-0 w-[156px] rounded-xl border border-zinc-200/90 bg-white px-3 py-2.5 flex items-center gap-2.5"
                  >
                    <span className="w-7 h-7 rounded-lg bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-[11.5px] font-bold text-zinc-950 truncate leading-tight">
                        {item.title}
                      </p>
                      <p className="text-[10px] text-zinc-500 truncate mt-0.5">{item.subtitle}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* B. GALERI POSTER — 5-CARD FANNED 3D POSTER DECK TERBUKA BERSIH */}
        {posters.length > 0 && (
          <section
            id="mobile-poster"
            aria-label="Galeri Poster Sekolah"
            className="px-4 py-9 border-t border-zinc-100 bg-[#FAFAFB] scroll-mt-14 overflow-hidden"
          >
            <div className="px-1 mb-4 flex items-center justify-between gap-2">
              <h2 className="font-display text-[17px] font-bold tracking-tight text-zinc-950">
                Galeri <span className="text-[#CD0B20]">Stematel</span>
              </h2>
              <span className="font-mono text-[11px] font-semibold text-zinc-500 tabular-nums">
                {posters[posterIndex]?.index} / 0{posters.length}
              </span>
            </div>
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
              className="relative h-[300px] flex items-center justify-center overflow-x-clip overflow-y-visible"
            >
              {posters.map((poster, idx) => {
                const offset = getPosterRelativeOffset(idx);
                const absOffset = Math.abs(offset);
                const isCenter = offset === 0;

                const translateX =
                  offset === 0
                    ? '0%'
                    : offset === -1
                    ? '-52%'
                    : offset === 1
                    ? '52%'
                    : offset === -2
                    ? '-92%'
                    : '92%';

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
                    className={`absolute w-[204px] h-[266px] rounded-2xl overflow-hidden bg-zinc-900 border-2 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer select-none ${
                      isCenter
                        ? 'border-[#CD0B20] shadow-[0_18px_36px_-14px_rgba(15,23,42,0.35)]'
                        : 'border-white shadow-md'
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

            <div className="mt-5 flex items-center justify-center gap-5">
              <button
                type="button"
                onClick={handlePrevPoster}
                aria-label="Poster sebelumnya"
                className="w-10 h-10 rounded-full border border-zinc-300 bg-white text-zinc-700 hover:border-[#CD0B20] hover:text-[#CD0B20] active:scale-95 flex items-center justify-center transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <span className="font-mono text-xs text-zinc-500 tabular-nums min-w-[64px] text-center">
                {posters[posterIndex]?.index} / 0{posters.length}
              </span>

              <button
                type="button"
                onClick={handleNextPoster}
                aria-label="Poster berikutnya"
                className="w-10 h-10 rounded-full border border-zinc-300 bg-white text-zinc-700 hover:border-[#CD0B20] hover:text-[#CD0B20] active:scale-95 flex items-center justify-center transition-all cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* C. FASILITAS SEKOLAH — SWIPE HORIZONTAL BERSIH */}
        {facilities.length > 0 && (
          <section aria-label="Fasilitas Sekolah" className="py-9 border-t border-zinc-100 bg-white space-y-4">
            <div className="px-5 flex items-center justify-between gap-3">
              <h2 className="font-display text-[17px] font-bold tracking-tight text-zinc-950">
                Fasilitas <span className="text-[#CD0B20]">Sekolah</span>
              </h2>
              <span className="text-[11px] font-medium text-zinc-400">Geser →</span>
            </div>

            <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory no-scrollbar px-5 pb-1">
              {facilities.map((facility) => (
                <article
                  key={facility.id}
                  className="snap-center shrink-0 w-[82vw] max-w-[308px] rounded-2xl overflow-hidden border border-zinc-200 bg-white"
                >
                  <div className="relative aspect-[16/10] bg-zinc-100">
                    <ResilientImage
                      src={facility.image}
                      alt={`Fasilitas ${facility.title}`}
                      className={`w-full h-full object-cover ${facility.imagePos || 'object-center'}`}
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-zinc-950">
                        {facility.title}
                      </h3>
                      <span className="font-mono text-[11px] font-semibold text-[#CD0B20]">
                        {facility.step}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-600 line-clamp-2">
                      {facility.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* D. STANDAR PENOMORAN & 7 UNIT KERJA */}
        <section aria-label="Standar Penomoran" className="px-5 py-9 border-t border-zinc-100 bg-[#FAFAFB] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[17px] font-bold tracking-tight text-zinc-950">
              Format Nomor &amp; <span className="text-[#CD0B20]">7 Unit</span>
            </h2>
            <span className="text-[11px] font-medium text-zinc-400">Otomatis</span>
          </div>

          <div className="rounded-2xl bg-[#18181B] text-white p-4 space-y-3">
            <div>
              <p className="text-[11px] text-zinc-400">Agenda Keluar</p>
              <p className="font-mono text-xs font-semibold text-white mt-0.5 break-all">
                SMKTEL.<span className="text-red-400">001</span>/
                <span className="text-red-400">SIS</span>/DOY/KS.00/01/2026
              </p>
            </div>
            <div className="pt-2.5 border-t border-white/10">
              <p className="text-[11px] text-zinc-400">Agenda Masuk</p>
              <p className="font-mono text-xs font-semibold text-white mt-0.5 break-all">
                AM.<span className="text-red-400">001</span>/
                <span className="text-red-400">SIS</span>/SMKTEL/01/2026
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {unitOptions.map((unit) => {
              const [name, code] = String(unit).split('/');
              return (
                <span
                  key={unit}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs"
                >
                  <span className="font-semibold text-zinc-800">{name}</span>
                  <span className="font-mono text-[10.5px] font-bold text-[#CD0B20]">{code}</span>
                </span>
              );
            })}
          </div>
        </section>

        {/* E. ALUR PENGGUNAAN (4 LANGKAH BERSIH) */}
        {workflowSteps.length > 0 && (
          <section aria-label="Alur Penggunaan" className="px-5 py-9 border-t border-zinc-100 bg-white space-y-3.5">
            <h2 className="font-display text-[17px] font-bold tracking-tight text-zinc-950">
              Alur Penggunaan
            </h2>

            <div className="divide-y divide-zinc-100 border-y border-zinc-100">
              {workflowSteps.map((step) => {
                const isOpen = openStepId === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setOpenStepId(step.id)}
                    aria-expanded={isOpen}
                    className="w-full py-3.5 text-left flex items-start gap-3 cursor-pointer"
                  >
                    <span
                      className={`font-mono text-xs font-bold pt-0.5 shrink-0 ${
                        isOpen ? 'text-[#CD0B20]' : 'text-zinc-400'
                      }`}
                    >
                      {step.number}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold text-zinc-900 leading-snug">
                        {step.title}
                      </p>
                      {isOpen && (
                        <p className="text-xs leading-relaxed text-zinc-600 mt-1.5">
                          {step.description}
                        </p>
                      )}
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-400 shrink-0 mt-0.5 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#CD0B20]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* F. PORTAL TATA USAHA + SISWI STEMATEL + 6 KANAL RESMI (BERSIH TERBUKA) */}
        <section
          aria-label="Portal Tata Usaha dan Kanal Resmi Sekolah"
          className="relative px-5 pt-12 pb-10 border-t border-zinc-100 bg-white text-center overflow-hidden"
        >
          <div className="relative z-10 space-y-3 max-w-xs mx-auto">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#CD0B20]">
              Portal Tata Usaha
            </p>
            <h2 className="font-display text-[23px] font-extrabold tracking-tight leading-[1.16] text-zinc-950">
              Siap Kelola Persuratan{' '}
              <span className="text-[#CD0B20]">Lebih Tertib</span> di SMK Telkom Purwokerto?
            </h2>
            <p className="text-xs leading-relaxed text-zinc-500">
              Akses portal administrasi resmi Tata Usaha serta kanal informasi resmi sekolah.
            </p>

            <div className="pt-2 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onPrimaryAccess}
                className="inline-flex items-center gap-2 h-10 pl-4 pr-1.5 rounded-full bg-[#CD0B20] text-white text-xs font-bold active:scale-95 transition-transform cursor-pointer"
              >
                <span>{user ? 'Buka Dashboard' : 'Masuk Portal'}</span>
                <span className="w-7 h-7 rounded-full bg-white text-[#CD0B20] flex items-center justify-center">
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>

              <a
                href="mailto:office@smktelkom-pwt.sch.id"
                className="inline-flex items-center justify-center h-10 px-4 rounded-full bg-white border border-zinc-300 text-xs font-semibold text-zinc-700 active:scale-95 transition-transform"
              >
                Hubungi TU
              </a>
            </div>
          </div>

          {modelStematelImg && (
            <div className="relative mt-6 flex flex-col items-center justify-end overflow-hidden pt-2">
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-x-0 top-6 text-center font-display text-[36px] font-black tracking-tight leading-[0.95] text-zinc-100 uppercase"
              >
                SMK TELKOM
                <br />
                PURWOKERTO
              </div>
              <ResilientImage
                src={modelStematelImg}
                alt="Siswi SMK Telkom Purwokerto"
                className="relative z-10 w-[210px] h-auto object-contain"
              />
            </div>
          )}

          {channels.length > 0 && (
            <div className="relative z-10 pt-4 border-t border-zinc-100 grid grid-cols-2 gap-2 text-left">
              {channels.map((ch) => (
                <a
                  key={ch.id}
                  href={ch.href}
                  target={ch.href.startsWith('http') ? '_blank' : undefined}
                  rel={ch.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAFAFB] border border-zinc-200/80 active:scale-[0.98] transition-transform"
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${ch.iconBg}`}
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

        {/* G. FOOTER RINGKAS */}
        <footer className="px-5 pt-8 pb-24 border-t border-zinc-200 bg-[#FAFAFB] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <img
              src="/logo-smk-telkom.png"
              alt="Logo SMK Telkom Purwokerto"
              className="h-7 w-auto object-contain"
            />
            <img
              src="/logo-nextgen-telkom.png"
              alt="Telkom Schools NextGen"
              className="h-5 w-auto object-contain"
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
                className="w-8.5 h-8.5 rounded-full bg-white border border-zinc-200 text-zinc-600 flex items-center justify-center"
              >
                <MobileSocialGlyph type={soc.glyph} className="w-4 h-4" />
              </a>
            ))}
          </div>

          <p className="text-[11px] text-zinc-400">
            © 2026 SMK Telkom Purwokerto · Yayasan Pendidikan Telkom
          </p>
        </footer>
      </main>

      {/* 4. BOTTOM NAV BAR KACA TAJAM & SELALU TERSEDIA */}
      <nav
        aria-label="Navigasi Utama Aplikasi Mobile"
        className="fixed inset-x-0 bottom-0 z-50 bg-white/95 backdrop-blur-md border-t border-zinc-200/90 shadow-[0_-6px_24px_-10px_rgba(15,23,42,0.14)] pb-safe overflow-visible"
      >
        <div className="grid grid-cols-5 h-[62px] max-w-md mx-auto px-1.5 items-end overflow-visible">
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('mobile-poster');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-500 hover:text-zinc-900 active:scale-95 transition-transform cursor-pointer"
          >
            <Globe className="w-[19px] h-[19px] stroke-[1.8]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">Galeri</span>
          </button>

          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-500 hover:text-zinc-900 active:scale-95 transition-transform cursor-pointer"
          >
            <FileCheck2 className="w-[19px] h-[19px] stroke-[1.8]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">Layanan</span>
          </button>

          {/* Tombol Tengah Menonjol — Bersih, Presisi, Sejajar Baseline */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-current="page"
            aria-label="Beranda"
            className="relative h-full flex flex-col items-center justify-end pb-2 active:scale-95 transition-transform cursor-pointer select-none"
          >
            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-[50px] h-[50px] rounded-[16px] bg-[#CD0B20] border-[3.5px] border-white shadow-[0_4px_12px_-2px_rgba(15,23,42,0.22)] flex items-center justify-center">
              <Home className="w-5 h-5 text-white stroke-[2.2]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-bold text-[#CD0B20] leading-none">
              Beranda
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenVideo}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-500 hover:text-zinc-900 active:scale-95 transition-transform cursor-pointer"
          >
            <Play className="w-[19px] h-[19px] stroke-[1.8]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">Panduan</span>
          </button>

          <button
            type="button"
            onClick={onPrimaryAccess}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-500 hover:text-[#CD0B20] active:scale-95 transition-transform cursor-pointer"
          >
            <LogIn className="w-[19px] h-[19px] stroke-[1.8]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">
              {user ? 'Panel' : 'Masuk'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
