import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { FACILITIES } from '../seeds/schoolData';
import { ResilientImage } from './ResilientImage';

export function FacilitiesShowcase() {
  const [activeId, setActiveId] = useState(FACILITIES[0].id);
  const activeFacility = FACILITIES.find((item) => item.id === activeId) ?? FACILITIES[0];

  return (
    <section
      id="fasilitas"
      aria-labelledby="fasilitas-heading"
      className="bg-[#111113] text-white py-24 lg:py-32 border-t border-white/10"
    >
      <div className="max-w-[1360px] mx-auto px-6 lg:px-10">
        {/* Section heading */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-14 border-b border-white/10">
          <div className="lg:col-span-7">
            <p className="text-xs font-mono text-[#E11D48] tracking-wide mb-3">
              Ekosistem Kampus · Purwokerto
            </p>
            <h2
              id="fasilitas-heading"
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-white max-w-2xl"
            >
              Ruang praktik dirancang menyerupai lingkungan kerja industri teknologi.
            </h2>
          </div>
          <div className="lg:col-span-5 lg:flex lg:items-end">
            <p className="text-sm sm:text-base leading-relaxed text-white/70 tracking-[0.01em] max-w-md">
              Setiap laboratorium dilengkapi perangkat keras standar korporasi, konektivitas
              serat optik berkecepatan tinggi, dan ruang kolaborasi terbuka untuk riset siswa.
            </p>
          </div>
        </div>

        {/* Interactive 2-column showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pt-12 items-stretch">
          {/* Left selector list */}
          <div
            className="lg:col-span-5 flex flex-col divide-y divide-white/10 border-t border-b border-white/10"
            role="tablist"
            aria-label="Pilih fasilitas kampus"
          >
            {FACILITIES.map((facility) => {
              const isSelected = facility.id === activeFacility.id;
              return (
                <button
                  key={facility.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveId(facility.id)}
                  className={`group text-left py-6 px-4 -mx-4 sm:px-5 sm:-mx-5 rounded-lg transition-colors duration-150 ${
                    isSelected ? 'bg-[#1A1A1E]' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <p
                        className={`text-xs font-mono tabular-nums transition-colors ${
                          isSelected ? 'text-[#E11D48]' : 'text-white/45 group-hover:text-white/70'
                        }`}
                      >
                        {facility.number}. {facility.category}
                      </p>
                      <h3
                        className={`text-lg font-semibold tracking-tight transition-colors ${
                          isSelected ? 'text-white' : 'text-white/75 group-hover:text-white'
                        }`}
                      >
                        {facility.name}
                      </h3>
                    </div>
                    <ArrowUpRight
                      className={`w-4 h-4 shrink-0 mt-1 transition-transform duration-150 ${
                        isSelected
                          ? 'text-[#E11D48] translate-x-0.5 -translate-y-0.5'
                          : 'text-white/30 group-hover:text-white/70'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  {isSelected && (
                    <p className="mt-3 text-sm leading-relaxed text-white/70 tracking-[0.01em]">
                      {facility.summary}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right active showcase viewport */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/10 bg-[#1A1A1E]">
              <ResilientImage
                key={activeFacility.id}
                src={activeFacility.image}
                alt={activeFacility.imageAlt}
                fallbackTitle={activeFacility.name}
                fallbackSubtitle={activeFacility.category}
                className="w-full h-full object-cover transition-opacity duration-200"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-6 pt-12 pb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-white/70">
                    Fasilitas {activeFacility.number} · {activeFacility.category}
                  </p>
                  <p className="font-display text-base sm:text-lg font-semibold text-white mt-0.5">
                    {activeFacility.name}
                  </p>
                </div>
              </div>
            </div>

            {/* Technical specs strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-6 border-b border-white/10">
              {activeFacility.specs.map((spec) => (
                <div key={spec.label} className="space-y-1">
                  <p className="text-xs text-white/50">{spec.label}</p>
                  <p className="font-display text-sm sm:text-base font-semibold text-white tabular-nums">
                    {spec.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Operational highlights */}
            <ul className="space-y-2.5 text-sm text-white/75 tracking-[0.01em]">
              {activeFacility.highlights.map((point, index) => (
                <li key={point} className="flex items-baseline gap-3">
                  <span className="font-mono text-xs text-[#E11D48] tabular-nums shrink-0">
                    0{index + 1}
                  </span>
                  <span className="leading-relaxed">{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
