import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  ACHIEVEMENTS,
  ALUMNI_STORIES,
  AchievementLevel,
  PARTNER_NAMES,
} from '../seeds/schoolData';

const LEVELS: AchievementLevel[] = ['Semua', 'Internasional', 'Nasional', 'Provinsi'];

export function AchievementsAndAlumni() {
  const [selectedLevel, setSelectedLevel] = useState<AchievementLevel>('Semua');
  const [expandedId, setExpandedId] = useState<string | null>(ACHIEVEMENTS[0].id);

  const filteredAchievements =
    selectedLevel === 'Semua'
      ? ACHIEVEMENTS
      : ACHIEVEMENTS.filter((item) => item.level === selectedLevel);

  return (
    <section
      id="prestasi"
      aria-labelledby="prestasi-heading"
      className="bg-white py-24 lg:py-32 border-t border-black/[0.08]"
    >
      <div className="max-w-[1360px] mx-auto px-6 lg:px-10 space-y-24">
        {/* Part 1: Rekam Jejak Prestasi */}
        <div>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-black/10">
            <div className="max-w-2xl">
              <p className="text-xs font-mono text-[#C8102E] mb-3">
                Rekam Jejak & Pengakuan Mutu
              </p>
              <h2
                id="prestasi-heading"
                className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.14] text-[#111113]"
              >
                Pembuktian kompetensi siswa di panggung nasional dan regional.
              </h2>
            </div>

            {/* Functional segmented filter */}
            <div
              className="inline-flex items-center gap-1 p-1 bg-[#F4F4F5] rounded-lg self-start lg:self-auto"
              role="group"
              aria-label="Filter tingkat prestasi"
            >
              {LEVELS.map((level) => {
                const active = selectedLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => {
                      setSelectedLevel(level);
                      const nextList =
                        level === 'Semua'
                          ? ACHIEVEMENTS
                          : ACHIEVEMENTS.filter((item) => item.level === level);
                      setExpandedId(nextList[0]?.id ?? null);
                    }}
                    className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-[#111113] shadow-xs'
                        : 'text-[#52525B] hover:text-[#111113]'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hairline editorial ledger */}
          <div className="divide-y divide-black/10 border-b border-black/10">
            {filteredAchievements.map((record) => {
              const isOpen = expandedId === record.id;
              return (
                <div key={record.id} className="transition-colors">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : record.id)}
                    aria-expanded={isOpen}
                    className="w-full py-6 text-left grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-baseline hover:bg-[#F7F7F6]/80 px-2 -mx-2 rounded-lg transition-colors duration-150"
                  >
                    <span className="md:col-span-1 font-mono text-sm text-[#52525B] tabular-nums">
                      {record.year}
                    </span>

                    <div className="md:col-span-7 space-y-1">
                      <h3 className="font-display text-base sm:text-lg font-semibold text-[#111113] tracking-tight">
                        {record.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#52525B]">
                        {record.event} · {record.category}
                      </p>
                    </div>

                    <div className="md:col-span-3 flex items-center md:justify-end gap-2 text-xs font-mono">
                      <span
                        className={
                          record.level === 'Internasional'
                            ? 'text-[#C8102E] font-medium'
                            : 'text-[#52525B]'
                        }
                      >
                        Tingkat {record.level}
                      </span>
                    </div>

                    <div className="hidden md:flex md:col-span-1 justify-end">
                      <ChevronDown
                        className={`w-4 h-4 text-[#52525B] transition-transform duration-150 ${
                          isOpen ? 'rotate-180 text-[#C8102E]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="pb-6 md:grid md:grid-cols-12 md:gap-6 px-2 -mx-2">
                      <div className="md:col-start-2 md:col-span-9 pt-1 space-y-2">
                        <p className="text-sm leading-relaxed text-[#3F3F46] max-w-3xl">
                          {record.impact}
                        </p>
                        <p className="text-xs text-[#71717A]">
                          Penerima: {record.recipient}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Part 2: Jejak Alumni */}
        <div className="space-y-12">
          <div className="max-w-2xl">
            <p className="text-xs font-mono text-[#C8102E] mb-3">
              Jejak Lulusan Telkom Schools
            </p>
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111113]">
              Dari ruang praktik Purwokerto menuju perusahaan teknologi dan perguruan tinggi unggulan.
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-black/10 border-t border-b border-black/10">
            {ALUMNI_STORIES.map((story) => (
              <article
                key={story.id}
                className="py-8 lg:py-10 lg:px-8 first:lg:pl-0 last:lg:pr-0 flex flex-col justify-between gap-8"
              >
                <div className="space-y-4">
                  <p className="text-xs font-mono text-[#52525B]">
                    {story.graduation}
                  </p>
                  <blockquote className="text-[15px] leading-relaxed text-[#27272A]">
                    “{story.quote}”
                  </blockquote>
                </div>

                <div className="space-y-3 pt-4 border-t border-black/[0.06]">
                  <p className="text-xs font-medium text-[#C8102E]">
                    Hasil: {story.outcome}
                  </p>
                  <div>
                    <p className="font-display text-sm font-semibold text-[#111113]">
                      {story.name}
                    </p>
                    <p className="text-xs text-[#52525B] mt-0.5">
                      {story.role} · {story.organization}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Part 3: Mitra Industri & Ekosistem */}
        <div className="pt-4">
          <p className="text-xs font-mono text-[#71717A] mb-6">
            Sinergi Kurikulum, Sertifikasi, dan Penyerapan Lulusan
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-8 gap-y-5">
            {PARTNER_NAMES.map((partner) => (
              <div
                key={partner}
                className="py-3 border-b border-black/[0.08] font-display text-sm sm:text-base font-semibold tracking-tight text-[#27272A]"
              >
                {partner}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
