import { useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { ResilientImage } from './ResilientImage';

export interface ShowcaseSlide {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  image: string;
  imagePosition?: string;
}

import labSoftwareImg from '../assets/images/lab_software_rpl_1796614338025.jpg';
import studioGameDevImg from '../assets/images/studio_game_dev_1796614337868.jpg';
import heroTelkomCampusImg from '../assets/images/hero_telkom_campus_1796614336155.jpg';
import labNetworkImg from '../assets/images/lab_network_telecom_1796614338692.jpg';
import hubTechnopreneurImg from '../assets/images/hub_technopreneur_1796614340084.jpg';

const SLIDES: ShowcaseSlide[] = [
  {
    id: 'slide-1',
    index: '01',
    title: 'Sorotan Utama 01',
    subtitle: 'Kategori · Slot Visual Pertama',
    image: labSoftwareImg,
  },
  {
    id: 'slide-2',
    index: '02',
    title: 'Sorotan Utama 02',
    subtitle: 'Kategori · Slot Visual Kedua',
    image: studioGameDevImg,
  },
  {
    id: 'slide-3',
    index: '03',
    title: 'Sorotan Utama 03',
    subtitle: 'Kategori · Slot Visual Tengah',
    image: heroTelkomCampusImg,
    imagePosition: 'object-[84%_50%] scale-110',
  },
  {
    id: 'slide-4',
    index: '04',
    title: 'Sorotan Utama 04',
    subtitle: 'Kategori · Slot Visual Keempat',
    image: labNetworkImg,
  },
  {
    id: 'slide-5',
    index: '05',
    title: 'Sorotan Utama 05',
    subtitle: 'Kategori · Slot Visual Kelima',
    image: hubTechnopreneurImg,
  },
];

export function FannedCarousel() {
  const [activeIndex, setActiveIndex] = useState(2);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % SLIDES.length);
  };

  // Compute circular offset (-2, -1, 0, +1, +2) relative to activeIndex
  const getRelativeOffset = (index: number) => {
    let diff = index - activeIndex;
    const half = Math.floor(SLIDES.length / 2);
    if (diff > half) diff -= SLIDES.length;
    if (diff < -half) diff += SLIDES.length;
    return diff;
  };

  return (
    <section
      id="sorotan"
      aria-labelledby="sorotan-heading"
      className="bg-white py-24 lg:py-28 border-t border-black/[0.08] overflow-hidden"
    >
      <div className="max-w-[1360px] mx-auto px-6 lg:px-10">
        {/* Centered Editorial Heading (inspired by top-right reference) */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <p className="text-xs font-mono text-[#C8102E] tracking-wide">
            02 · Galeri Sorotan Utama
          </p>
          <h2
            id="sorotan-heading"
            className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.12] text-[#0D0D0F]"
          >
            Jelajahi{' '}
            <span className="font-editorial italic font-medium text-[#C8102E]">
              Sorotan Pilihan
            </span>{' '}
            Terbaik
          </h2>
          <p className="text-sm sm:text-base text-[#52525B] max-w-lg mx-auto">
            Area tampilan kartu bertingkat untuk menonjolkan program, karya, atau destinasi
            utama secara interaktif.
          </p>
        </div>

        {/* 5-Card Staggered Fanned Deck */}
        <div className="relative mt-14 h-[380px] sm:h-[430px] flex items-center justify-center">
          {SLIDES.map((slide, idx) => {
            const offset = getRelativeOffset(idx);
            const absOffset = Math.abs(offset);
            const isCenter = offset === 0;

            // Responsive horizontal spread and depth
            const translateX =
              offset === 0
                ? '0%'
                : offset === -1
                ? '-68%'
                : offset === 1
                ? '68%'
                : offset === -2
                ? '-124%'
                : '124%';

            const scale = isCenter ? 1 : absOffset === 1 ? 0.88 : 0.76;
            const zIndex = 30 - absOffset * 10;
            const opacity = isCenter ? 1 : absOffset === 1 ? 0.88 : 0.55;

            return (
              <div
                key={slide.id}
                onClick={() => setActiveIndex(idx)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveIndex(idx);
                  }
                }}
                aria-label={`Pilih ${slide.title}`}
                aria-pressed={isCenter}
                style={{
                  transform: `translateX(${translateX}) scale(${scale})`,
                  zIndex,
                  opacity,
                }}
                className={`absolute w-[240px] sm:w-[290px] lg:w-[320px] h-[340px] sm:h-[395px] rounded-2xl overflow-hidden bg-[#18181B] border transition-all duration-300 ease-out cursor-pointer select-none ${
                  isCenter
                    ? 'border-[#C8102E]/60 shadow-2xl shadow-black/20'
                    : 'border-black/15 hover:opacity-95'
                }`}
              >
                <ResilientImage
                  src={slide.image}
                  alt={slide.title}
                  fallbackTitle={slide.title}
                  fallbackSubtitle={slide.subtitle}
                  className={`w-full h-full object-cover grayscale-[22%] contrast-[1.06] ${
                    slide.imagePosition ?? ''
                  }`}
                />

                {/* Measured Dark Scrim */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0F]/95 via-[#0D0D0F]/35 to-transparent" />

                {/* Top index marker */}
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-xs font-mono text-white/80">
                  <span className="tabular-nums">{slide.index}</span>
                  {isCenter && (
                    <span className="text-[#FF4D6A] font-medium">Aktif</span>
                  )}
                </div>

                {/* Bottom Card Content */}
                <div className="absolute inset-x-0 bottom-0 p-5 space-y-3">
                  <div>
                    <p className="text-xs text-white/70">{slide.subtitle}</p>
                    <h3 className="font-display text-lg font-bold text-white tracking-tight mt-0.5">
                      {slide.title}
                    </h3>
                  </div>

                  <div
                    className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors ${
                      isCenter
                        ? 'bg-white text-[#0D0D0F]'
                        : 'bg-white/15 text-white backdrop-blur-xs'
                    }`}
                  >
                    <span>Lihat Detail</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Navigation Controls beneath deck */}
        <div className="mt-8 flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Sorotan sebelumnya"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-black/15 text-[#0D0D0F] hover:border-[#C8102E] hover:text-[#C8102E] transition-colors duration-150"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="text-xs font-mono text-[#52525B] tabular-nums min-w-[96px] text-center">
            {SLIDES[activeIndex].index} / 0{SLIDES.length}
          </div>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Sorotan berikutnya"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-black/15 text-[#0D0D0F] hover:border-[#C8102E] hover:text-[#C8102E] transition-colors duration-150"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
