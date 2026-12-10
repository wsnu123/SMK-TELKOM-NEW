import { useEffect } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { AcademicProgram } from '../seeds/schoolData';
import { ResilientImage } from './ResilientImage';
import { FiberOpticDiagram } from './FiberOpticDiagram';

interface ProgramDetailModalProps {
  program: AcademicProgram | null;
  onClose: () => void;
  onSelectForAdmission: (programName: string) => void;
}

export function ProgramDetailModal({
  program,
  onClose,
  onSelectForAdmission,
}: ProgramDetailModalProps) {
  useEffect(() => {
    if (!program) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [program, onClose]);

  if (!program) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="program-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white text-[#111113] rounded-xl border border-black/10 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky modal header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-white/95 backdrop-blur-sm px-6 sm:px-8 py-5 border-b border-black/10">
          <div className="min-w-0">
            <p className="text-xs font-mono text-[#52525B] truncate">
              {program.number}. {program.track} · {program.trackLabel}
            </p>
            <h3
              id="program-modal-title"
              className="text-xl sm:text-2xl font-bold tracking-tight text-[#111113] mt-0.5"
            >
              {program.name} ({program.code})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-black/10 text-[#111113] hover:bg-[#F7F7F6] transition-colors shrink-0"
            aria-label="Tutup detail jurusan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visual lead */}
        <div className="aspect-[16/8] w-full overflow-hidden bg-[#111113] border-b border-black/10">
          {program.image ? (
            <ResilientImage
              src={program.image}
              alt={program.imageAlt || program.name}
              fallbackTitle={program.name}
              fallbackSubtitle={program.trackLabel}
              className="w-full h-full object-cover"
            />
          ) : (
            <FiberOpticDiagram />
          )}
        </div>

        {/* Content body */}
        <div className="p-6 sm:p-8 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-mono text-[#C8102E]">{program.labRatio}</p>
              <p className="text-base leading-relaxed text-[#3F3F46]">{program.overview}</p>
            </div>
            <div className="lg:col-span-4 space-y-4 lg:border-l lg:border-black/10 lg:pl-6">
              <div>
                <h4 className="text-sm font-semibold text-[#111113]">Sertifikasi Industri</h4>
                <ul className="mt-2 space-y-1.5 text-sm text-[#52525B]">
                  {program.certifications.map((cert) => (
                    <li key={cert}>{cert}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* 3-year curriculum roadmap */}
          <div className="pt-8 border-t border-black/10">
            <h4 className="text-lg font-bold tracking-tight text-[#111113] mb-6">
              Peta Kurikulum 3 Tahun
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {program.curriculum.map((stage, idx) => (
                <div
                  key={stage.grade}
                  className="p-5 rounded-lg bg-[#F7F7F6] border border-black/[0.06] space-y-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-xs text-[#C8102E] tabular-nums">
                      0{idx + 1} · {stage.grade}
                    </span>
                  </div>
                  <p className="font-display text-sm font-semibold text-[#111113]">
                    {stage.focus}
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#52525B] pt-2 border-t border-black/[0.06]">
                    {stage.modules.map((mod) => (
                      <li key={mod} className="leading-snug">
                        {mod}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Careers & Partners */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-8 border-t border-black/10">
            <div>
              <h4 className="text-sm font-semibold text-[#111113]">Prospek Karier Lulusan</h4>
              <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                {program.careers.join(' · ')}
              </p>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[#111113]">Mitra Industri & Kurikulum</h4>
              <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                {program.partners.join(' · ')}
              </p>
            </div>
          </div>

          {/* Modal footer action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-black/10">
            <p className="text-sm text-[#52525B]">
              Tertarik mendalami {program.name} pada tahun ajaran 2026/2027?
            </p>
            <button
              type="button"
              onClick={() => onSelectForAdmission(`${program.name} (${program.code})`)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#C8102E] hover:bg-[#A00C24] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Daftar Jurusan {program.code}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
