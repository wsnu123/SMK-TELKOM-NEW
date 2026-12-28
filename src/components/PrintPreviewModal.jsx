import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, FileDown, FileText, Minus, Plus, Printer, RotateCcw, Type, UserCheck, X } from 'lucide-react';
import {
  applyPrintLayoutEnhancements,
  buildSuratResmiPrintHtml,
  DEFAULT_KOP_SURAT_TOP_CM,
  DEFAULT_PAPER_SIZE,
  DEFAULT_PRINT_FONT_SCALE,
  downloadHtmlAsWordDoc,
  extractKartuSyaratIjazahData,
  PAPER_SIZES,
  printHtmlViaIframe,
  resolveJudulSurat,
} from '../utils/exportAndPrint';
import { buildPerjanjianKerjaPrintHtml } from '../utils/perjanjianKerjaPrint';
import PenandatanganFieldset, {
  createDefaultPenandatangan,
} from './PenandatanganFieldset';

const KOP_TOP_STORAGE_KEY = 'smktel_kop_surat_top_cm';
const KOP_MODE_STORAGE_KEY = 'smktel_kop_surat_mode';
const PRINT_FONT_SCALE_STORAGE_KEY = 'smktel_print_font_scale';
const PRINT_PAPER_SIZE_STORAGE_KEY = 'smktel_print_paper_size';

function readSavedKopMode() {
  try {
    const raw = window.localStorage.getItem(KOP_MODE_STORAGE_KEY);
    if (raw === 'digital' || raw === 'fisik') return raw;
  } catch {
    // ignore storage errors
  }
  return 'fisik';
}

const JUDUL_SURAT_PRESETS = [
  'SURAT TUGAS',
  'SURAT PENGANTAR LOMBA/KEGIATAN SISWA',
  'SURAT KETERANGAN',
  'SURAT PERINTAH',
  'SURAT DISPENSASI',
];

function readSavedKopTopCm() {
  try {
    const raw = window.localStorage.getItem(KOP_TOP_STORAGE_KEY);
    if (!raw) return DEFAULT_KOP_SURAT_TOP_CM;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 1.0 && parsed <= 8.0) {
      return Math.round(parsed * 10) / 10;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_KOP_SURAT_TOP_CM;
}

function readSavedPrintFontScale() {
  try {
    const raw = window.localStorage.getItem(PRINT_FONT_SCALE_STORAGE_KEY);
    if (!raw) return DEFAULT_PRINT_FONT_SCALE;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 85 && parsed <= 135) {
      return Math.round(parsed);
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PRINT_FONT_SCALE;
}

function readSavedPaperSize() {
  try {
    const raw = window.localStorage.getItem(PRINT_PAPER_SIZE_STORAGE_KEY);
    if (raw === 'a4' || raw === 'f4') return raw;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PAPER_SIZE;
}

export default function PrintPreviewModal({
  open,
  title = 'Pratinjau Dokumen Siap Cetak',
  subtitle = 'Format Resmi SMK Telkom Purwokerto · Judul & Penandatangan Dinamis',
  html = '',
  suratContext = null, // optional: { surat, mode, qrSvg } for live title & signatory switching
  pegawaiList = [],
  onClose,
}) {
  const iframeRef = useRef(null);
  const [showSignatoryEditor, setShowSignatoryEditor] = useState(false);
  const [signatory, setSignatory] = useState(() => createDefaultPenandatangan());
  const [judulSurat, setJudulSurat] = useState('SURAT TUGAS');
  const [kopTopCm, setKopTopCm] = useState(() => readSavedKopTopCm());
  const [fontScale, setFontScale] = useState(() => readSavedPrintFontScale());
  const [paperSize, setPaperSize] = useState(() => readSavedPaperSize());
  const [kartuBlankoMode, setKartuBlankoMode] = useState(false);
  const [kartuCopies, setKartuCopies] = useState(1);
  const [kartuVerif, setKartuVerif] = useState(null);
  const [kopMode, setKopMode] = useState(() => readSavedKopMode()); // 'fisik' | 'digital'
  const [pkKopTopCm, setPkKopTopCm] = useState(4.2);

  const updateKopMode = (nextMode) => {
    const valid = nextMode === 'digital' ? 'digital' : 'fisik';
    setKopMode(valid);
    try {
      window.localStorage.setItem(KOP_MODE_STORAGE_KEY, valid);
    } catch {
      // ignore storage errors
    }
  };

  const updateKopTopCm = (nextVal) => {
    const clamped = Math.min(8.0, Math.max(1.0, Math.round(Number(nextVal) * 10) / 10));
    setKopTopCm(clamped);
    try {
      window.localStorage.setItem(KOP_TOP_STORAGE_KEY, clamped.toFixed(1));
    } catch {
      // ignore storage errors
    }
  };

  const updateFontScale = (nextVal) => {
    const clamped = Math.min(135, Math.max(85, Math.round(Number(nextVal))));
    setFontScale(clamped);
    try {
      window.localStorage.setItem(PRINT_FONT_SCALE_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  const updatePaperSize = (nextSize) => {
    const valid = nextSize === 'f4' ? 'f4' : 'a4';
    setPaperSize(valid);
    try {
      window.localStorage.setItem(PRINT_PAPER_SIZE_STORAGE_KEY, valid);
    } catch {
      // ignore storage errors
    }
  };

  const isKartuSyaratIjazah = Boolean(
    suratContext?.mode === 'kartu_syarat_ijazah' ||
      suratContext?.surat?.jenis_template === 'kartu_syarat_ijazah'
  );
  const isPerjanjianKerja = suratContext?.mode === 'perjanjian_kerja';
  const isSuratMasuk = suratContext?.mode === 'masuk';

  useEffect(() => {
    if (!open) return;
    if (suratContext?.surat) {
      setSignatory(createDefaultPenandatangan(suratContext.surat));
      setJudulSurat(resolveJudulSurat(suratContext.surat));
      const isWideDesktop = typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
      setShowSignatoryEditor(isWideDesktop && suratContext?.mode !== 'masuk');
      if (
        suratContext?.mode === 'kartu_syarat_ijazah' ||
        suratContext?.surat?.jenis_template === 'kartu_syarat_ijazah'
      ) {
        const parsed = extractKartuSyaratIjazahData(suratContext.surat);
        setKartuBlankoMode(Boolean(suratContext.surat.kartu_blanko_mode));
        setKartuCopies(Number(suratContext.surat.kartu_copies) === 2 ? 2 : 1);
        setKartuVerif({
          administrasi: {
            done: parsed.administrasi.done,
            tanggal: parsed.administrasi.tanggalIso || parsed.administrasi.tanggal || '',
            petugas: parsed.administrasi.petugas || '',
          },
          perpustakaan: {
            done: parsed.perpustakaan.done,
            tanggal: parsed.perpustakaan.tanggalIso || parsed.perpustakaan.tanggal || '',
            petugas: parsed.perpustakaan.petugas || '',
          },
          tracer_study: {
            done: parsed.tracer_study.done,
            tanggal: parsed.tracer_study.tanggalIso || parsed.tracer_study.tanggal || '',
            petugas: parsed.tracer_study.petugas || '',
            link: parsed.tracer_study.link || '',
          },
        });
      } else {
        setKartuVerif(null);
      }
    } else {
      setSignatory(createDefaultPenandatangan());
      setJudulSurat('SURAT TUGAS');
      setShowSignatoryEditor(false);
      setKartuVerif(null);
    }
  }, [open, suratContext]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const effectiveSuratPayload = useMemo(() => {
    if (!suratContext?.surat) return null;
    if (isKartuSyaratIjazah) {
      return {
        ...suratContext.surat,
        kartu_blanko_mode: kartuBlankoMode,
        kartu_copies: kartuCopies,
        ...(kartuVerif ? { verifikasi_kelulusan: kartuVerif } : {}),
      };
    }
    return {
      ...suratContext.surat,
      judul_surat: judulSurat.trim() || 'SURAT TUGAS',
      tgl_penandatanganan:
        signatory.tanggal_surat ||
        suratContext.surat.tgl_penandatanganan ||
        suratContext.surat.tgl_surat,
      penandatangan_tipe: signatory.penandatangan_tipe,
      jabatan_penandatangan: signatory.jabatan_penandatangan,
      nama_penandatangan: signatory.nama_penandatangan,
      nip_penandatangan: signatory.nip_penandatangan,
    };
  }, [suratContext, signatory, judulSurat, isKartuSyaratIjazah, kartuBlankoMode, kartuCopies, kartuVerif]);

  const canEditSignatory = Boolean(suratContext?.surat && suratContext?.mode !== 'masuk');
  const effectivePaperSize = isKartuSyaratIjazah || !canEditSignatory ? DEFAULT_PAPER_SIZE : paperSize;
  const effectiveFontScale = isKartuSyaratIjazah || !canEditSignatory ? DEFAULT_PRINT_FONT_SCALE : fontScale;

  const effectiveHtml = useMemo(() => {
    if (isPerjanjianKerja && suratContext?.surat) {
      const pkHtml = buildPerjanjianKerjaPrintHtml(suratContext.surat, {
        kopTopCm: pkKopTopCm,
        showKopGuide: true,
        kopMode,
      });
      return applyPrintLayoutEnhancements(pkHtml, {
        paperSize: effectivePaperSize,
        fontScale: effectiveFontScale,
        forWord: false,
      });
    }
    if (!effectiveSuratPayload) {
      return applyPrintLayoutEnhancements(html, {
        paperSize: effectivePaperSize,
        fontScale: effectiveFontScale,
        forWord: false,
      });
    }
    return buildSuratResmiPrintHtml({
      surat: effectiveSuratPayload,
      mode: suratContext.mode || 'keluar',
      qrSvg: suratContext.qrSvg || '',
      kopTopCm,
      showKopGuide: true,
      fontScale: effectiveFontScale,
      paperSize: effectivePaperSize,
      kopMode,
    });
  }, [
    html,
    effectiveSuratPayload,
    suratContext,
    kopTopCm,
    pkKopTopCm,
    effectiveFontScale,
    effectivePaperSize,
    isPerjanjianKerja,
    kopMode,
  ]);

  const printReadyHtml = useMemo(() => {
    if (isPerjanjianKerja && suratContext?.surat) {
      const pkHtml = buildPerjanjianKerjaPrintHtml(suratContext.surat, {
        kopTopCm: pkKopTopCm,
        showKopGuide: false,
        kopMode,
      });
      return applyPrintLayoutEnhancements(pkHtml, {
        paperSize: effectivePaperSize,
        fontScale: effectiveFontScale,
        forWord: false,
      });
    }
    if (!effectiveSuratPayload) {
      return applyPrintLayoutEnhancements(html, {
        paperSize: effectivePaperSize,
        fontScale: effectiveFontScale,
        forWord: false,
      });
    }
    return buildSuratResmiPrintHtml({
      surat: effectiveSuratPayload,
      mode: suratContext.mode || 'keluar',
      qrSvg: suratContext.qrSvg || '',
      kopTopCm,
      showKopGuide: false,
      fontScale: effectiveFontScale,
      paperSize: effectivePaperSize,
      kopMode,
    });
  }, [
    html,
    effectiveSuratPayload,
    suratContext,
    kopTopCm,
    pkKopTopCm,
    effectiveFontScale,
    effectivePaperSize,
    isPerjanjianKerja,
    kopMode,
  ]);

  if (!open) return null;
  const isPengantarLombaTemplate = Boolean(
    suratContext?.mode === 'pengantar_lomba' ||
      suratContext?.surat?.jenis_template === 'pengantar_lomba' ||
      suratContext?.mode === 'dispen_siswa' ||
      suratContext?.surat?.jenis_template === 'dispen_siswa' ||
      suratContext?.mode === 'tidak_ada_un' ||
      suratContext?.surat?.jenis_template === 'tidak_ada_un' ||
      suratContext?.mode === 'mahasiswa_observasi' ||
      suratContext?.surat?.jenis_template === 'mahasiswa_observasi' ||
      suratContext?.mode === 'mahasiswa_penelitian' ||
      suratContext?.surat?.jenis_template === 'mahasiswa_penelitian' ||
      suratContext?.mode === 'skkb_alumni' ||
      suratContext?.surat?.jenis_template === 'skkb_alumni' ||
      suratContext?.mode === 'skkb_telu' ||
      suratContext?.surat?.jenis_template === 'skkb_telu' ||
      suratContext?.mode === 'skkb_utbk' ||
      suratContext?.surat?.jenis_template === 'skkb_utbk' ||
      suratContext?.mode === 'siswa_aktif' ||
      suratContext?.surat?.jenis_template === 'siswa_aktif' ||
      suratContext?.mode === 'pengganti_kartu_pelajar' ||
      suratContext?.surat?.jenis_template === 'pengganti_kartu_pelajar' ||
      isKartuSyaratIjazah ||
      isPerjanjianKerja
  );

  const handlePrint = () => {
    printHtmlViaIframe(printReadyHtml, { paperSize: effectivePaperSize });
  };

  const handleDownloadWord = async () => {
    const safeName = String(
      suratContext?.surat?.nomor_surat || title || 'Surat-Resmi-SMK-Telkom'
    )
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 80);

    let payloadForWord = effectiveSuratPayload;
    if (
      payloadForWord?.berkas_url &&
      !payloadForWord.foto_data_url &&
      (suratContext?.mode === 'skkb_utbk' || payloadForWord?.jenis_template === 'skkb_utbk')
    ) {
      try {
        const res = await fetch(payloadForWord.berkas_url, { credentials: 'include' });
        if (res.ok) {
          const blob = await res.blob();
          if (blob.type.startsWith('image/')) {
            const dataUrl = await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
              reader.onerror = () => resolve('');
              reader.readAsDataURL(blob);
            });
            if (dataUrl) {
              payloadForWord = { ...payloadForWord, foto_data_url: dataUrl };
            }
          }
        }
      } catch {
        // fallback to existing URL
      }
    }

    if (isKartuSyaratIjazah && payloadForWord && !payloadForWord.logo_data_url) {
      try {
        const res = await fetch('/logo-smk-telkom.png');
        if (res.ok) {
          const blob = await res.blob();
          const dataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(blob);
          });
          if (dataUrl) {
            payloadForWord = { ...payloadForWord, logo_data_url: dataUrl };
          }
        }
      } catch {
        // fallback to relative URL
      }
    }

    let kopDataUrl = '';
    if (kopMode === 'digital' && !isKartuSyaratIjazah) {
      try {
        const res = await fetch('/kop-surat-smktelkom.png');
        if (res.ok) {
          const blob = await res.blob();
          kopDataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(blob);
          });
        }
      } catch {
        // fallback to relative URL
      }
    }

    if (isPerjanjianKerja && suratContext?.surat) {
      const pkWordHtml = applyPrintLayoutEnhancements(
        buildPerjanjianKerjaPrintHtml(suratContext.surat, {
          kopTopCm: pkKopTopCm,
          showKopGuide: false,
          kopMode,
          kopDataUrl,
        }),
        {
          paperSize: effectivePaperSize,
          fontScale: effectiveFontScale,
          forWord: true,
        }
      );
      downloadHtmlAsWordDoc(pkWordHtml, `${safeName}.doc`);
      return;
    }

    const wordHtml = payloadForWord
      ? buildSuratResmiPrintHtml({
          surat: payloadForWord,
          mode: suratContext.mode || 'keluar',
          qrSvg: suratContext.qrSvg || '',
          kopTopCm,
          showKopGuide: false,
          forWord: true,
          fontScale: effectiveFontScale,
          paperSize: effectivePaperSize,
          kopMode,
          kopDataUrl,
        })
      : applyPrintLayoutEnhancements(html, {
          paperSize: effectivePaperSize,
          fontScale: effectiveFontScale,
          forWord: true,
        });
    downloadHtmlAsWordDoc(wordHtml, `${safeName}.doc`);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/70 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 lg:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="animate-card-reveal bg-white rounded-2xl border border-zinc-200/90 shadow-2xl w-full max-w-[1280px] h-[94vh] sm:h-[92vh] flex flex-col overflow-hidden">
        {/* Header Studio — 1 Baris Rapi, Tombol Silang (X) Selalu di Pojok Kanan Atas */}
        <div className="px-4 sm:px-5 py-3 border-b border-zinc-200/90 bg-white shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-100 text-[#CD0B20] flex items-center justify-center shrink-0">
                <Printer className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-sm sm:text-base font-bold text-zinc-950 truncate">
                  {title}
                </h2>
                <p className="text-[11px] sm:text-xs text-zinc-500 truncate mt-0.5">{subtitle}</p>
              </div>
            </div>

            {/* Aksi Desktop Sejajar + Tombol Silang (X) di Paling Kanan Atas */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden md:flex items-center gap-2">
                {canEditSignatory && (
                  <button
                    type="button"
                    onClick={() => setShowSignatoryEditor((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                      showSignatoryEditor
                        ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                        : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isKartuSyaratIjazah
                        ? 'Atur Kartu'
                        : isPengantarLombaTemplate
                        ? 'Kop & TTD'
                        : 'Judul & TTD'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadWord}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unduh Word (.doc)</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="telkom-sheen inline-flex items-center gap-1.5 h-9 px-4 text-xs font-bold text-white bg-gradient-to-r from-[#CD0B20] to-[#B5081B] hover:from-[#B5081B] hover:to-[#980616] rounded-xl shadow-[0_8px_18px_-6px_rgba(205,11,32,0.5)] transition-all whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cetak / Simpan PDF</span>
                </button>
                <div className="h-5 w-px bg-zinc-200 mx-0.5" aria-hidden="true" />
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pratinjau cetak"
                title="Tutup (Esc)"
                className="w-9 h-9 rounded-xl border border-zinc-200/90 text-zinc-500 hover:bg-red-50 hover:border-red-200 hover:text-[#CD0B20] inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Baris Aksi Khusus Mobile/Tablet (< md) — Tombol X tetap terkunci di pojok kanan atas */}
          <div className="md:hidden mt-2.5 pt-2.5 border-t border-zinc-100 flex flex-wrap items-center gap-2">
            {canEditSignatory && (
              <button
                type="button"
                onClick={() => setShowSignatoryEditor((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  showSignatoryEditor
                    ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                    : 'bg-white border-zinc-200 text-zinc-700'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isKartuSyaratIjazah
                    ? 'Atur Kartu'
                    : isPengantarLombaTemplate
                    ? 'Kop & TTD'
                    : 'Judul & TTD'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadWord}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Word (.doc)</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        {/* Body Studio 2-Kolom (Panel Pengaturan di Kiri, Pratinjau A4 Penuh di Kanan) */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {canEditSignatory && showSignatoryEditor && (
            <aside className="w-full lg:w-[348px] xl:w-[376px] shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-200/90 bg-[#F9FAFB] overflow-y-auto max-h-[38vh] lg:max-h-none p-4 space-y-3.5">
              {isKartuSyaratIjazah ? (
                <>
                  {/* Mode Layout Kartu Kelulusan */}
                  <div className="rounded-xl border border-zinc-200/90 bg-white p-3.5 space-y-3 shadow-2xs">
                    <p className="text-xs font-bold text-zinc-900">
                      Pengaturan Cetak Kartu Kelulusan
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setKartuCopies(1)}
                        className={`h-9 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          kartuCopies === 1
                            ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        1 Kartu / A4
                      </button>
                      <button
                        type="button"
                        onClick={() => setKartuCopies(2)}
                        className={`h-9 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          kartuCopies === 2
                            ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        2 Kartu / A4
                      </button>
                    </div>

                    <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={kartuBlankoMode}
                        onChange={(e) => setKartuBlankoMode(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#CD0B20] rounded cursor-pointer"
                      />
                      <span className="text-[11.5px] text-zinc-700 leading-snug">
                        <strong className="text-zinc-900 block">Mode Blanko TTD Basah</strong>
                        Kosongkan Tanggal, Petugas, &amp; centang agar diisi manual dengan stempel fisik.
                      </span>
                    </label>
                  </div>

                  {/* Pratinjau & Ubah Cepat 3 Syarat (Administrasi, Perpustakaan, Tracer Study) */}
                  {kartuVerif && !kartuBlankoMode && (
                    <div className="rounded-xl border border-zinc-200/90 bg-white p-3.5 space-y-3 shadow-2xs">
                      <p className="text-xs font-bold text-zinc-900">
                        Isi 3 Kolom Syarat (Live)
                      </p>
                      {[
                        { key: 'administrasi', title: '1. Administrasi' },
                        { key: 'perpustakaan', title: '2. Perpustakaan (Bebas Perpustakaan)' },
                        { key: 'tracer_study', title: '3. Tracer Study (Mengisi Link)' },
                      ].map((sec) => {
                        const cur = kartuVerif[sec.key] || {
                          done: false,
                          tanggal: '',
                          petugas: '',
                          link: '',
                        };
                        const patchSec = (patch) =>
                          setKartuVerif((prev) => ({
                            ...prev,
                            [sec.key]: { ...(prev?.[sec.key] || {}), ...patch },
                          }));
                        return (
                          <div
                            key={`pv-k-${sec.key}`}
                            className="p-2.5 rounded-lg border border-zinc-200 bg-zinc-50/60 space-y-2"
                          >
                            <label className="flex items-center gap-2 text-xs font-bold text-zinc-900 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(cur.done)}
                                onChange={(e) =>
                                  patchSec({
                                    done: e.target.checked,
                                    tanggal:
                                      e.target.checked && !cur.tanggal
                                        ? new Date().toISOString().slice(0, 10)
                                        : cur.tanggal,
                                  })
                                }
                                className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                              />
                              <span>{sec.title}</span>
                            </label>
                            <input
                              type="date"
                              value={/^\d{4}-\d{2}-\d{2}$/.test(cur.tanggal || '') ? cur.tanggal : ''}
                              onChange={(e) => patchSec({ tanggal: e.target.value })}
                              aria-label={`Tanggal ${sec.title}`}
                              className="w-full h-8 px-2 text-xs bg-white border border-zinc-200 rounded-md focus:border-[#CD0B20] outline-none"
                            />
                            <input
                              type="text"
                              value={cur.petugas || ''}
                              onChange={(e) => patchSec({ petugas: e.target.value })}
                              placeholder="Nama petugas..."
                              className="w-full h-8 px-2 text-xs bg-white border border-zinc-200 rounded-md focus:border-[#CD0B20] outline-none"
                            />
                            {sec.key === 'tracer_study' && (
                              <input
                                type="text"
                                value={cur.link || ''}
                                onChange={(e) => patchSec({ link: e.target.value })}
                                placeholder="Link / bukti Tracer Study..."
                                className="w-full h-8 px-2 text-xs bg-white border border-zinc-200 rounded-md focus:border-[#CD0B20] outline-none"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* Pengubah Judul Surat Live */}
                  {!isPengantarLombaTemplate && (
                    <div className="rounded-xl border border-zinc-200/90 bg-white p-3.5 space-y-2.5 shadow-2xs">
                      <label
                        htmlFor="preview-judul-surat"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800"
                      >
                        <Type className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                        <span>Judul Surat</span>
                      </label>
                      <input
                        id="preview-judul-surat"
                        type="text"
                        maxLength={120}
                        value={judulSurat}
                        onChange={(e) => setJudulSurat(e.target.value)}
                        placeholder="SURAT TUGAS / SURAT REKOMENDASI"
                        className="w-full h-9 px-3 text-xs font-semibold uppercase tracking-wide bg-zinc-50/70 focus:bg-white border border-zinc-200 focus:border-[#CD0B20] rounded-lg text-zinc-900 outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-1.5">
                        {JUDUL_SURAT_PRESETS.slice(0, 4).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setJudulSurat(preset)}
                            className={`px-2 py-1 text-[10px] font-semibold rounded-md border transition-colors cursor-pointer ${
                              judulSurat.toUpperCase() === preset
                                ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                                : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Pengatur Ukuran Kertas Cetak (A4 / F4 Folio) + Auto-Rapi */}
                  <div className="rounded-xl border border-zinc-200/90 bg-white p-3.5 space-y-2.5 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                        <FileText className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                        <span>Ukuran Kertas (Auto-Rapi)</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.values(PAPER_SIZES).map((paper) => (
                        <button
                          key={paper.id}
                          type="button"
                          onClick={() => updatePaperSize(paper.id)}
                          className={`h-9 px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            paperSize === paper.id
                              ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                          }`}
                        >
                          {paper.shortLabel}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10.5px] text-zinc-500 leading-snug">
                      Tata letak otomatis menyesuaikan tinggi kertas {PAPER_SIZES[paperSize]?.label} agar pas &amp; rapi.
                    </p>
                  </div>

                  {/* Mode Kop Surat untuk SEMUA surat yang memakai kop (Kertas Kop Fisik vs Kop Digital resmi) */}
                  {!isSuratMasuk && (
                    <div className="rounded-xl border border-zinc-200/90 bg-white p-3.5 space-y-2.5 shadow-2xs">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                        <FileText className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                        <span>Mode Kop Surat Halaman 1</span>
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => updateKopMode('fisik')}
                          className={`h-9 px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            kopMode === 'fisik'
                              ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                          }`}
                        >
                          Kertas Kop Fisik
                        </button>
                        <button
                          type="button"
                          onClick={() => updateKopMode('digital')}
                          className={`h-9 px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            kopMode === 'digital'
                              ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                          }`}
                        >
                          Kop Digital (HVS)
                        </button>
                      </div>
                      <p className="text-[10.5px] text-zinc-500 leading-snug">
                        {kopMode === 'fisik'
                          ? 'Menyediakan ruang kosong di atas Halaman 1 agar pas dicetak di kertas kop surat SMK Telkom.'
                          : 'Menampilkan kop surat resmi SMK Telkom Purwokerto secara digital di Halaman 1 untuk cetak di HVS polos / PDF / Word.'}
                      </p>
                    </div>
                  )}

                  {/* Pengatur Jarak Atas untuk Kertas Kop Surat Fisik */}
                  {!isSuratMasuk && kopMode === 'fisik' && (
                    <div className="rounded-xl border border-zinc-200/90 bg-white p-3.5 space-y-2.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                          <ArrowDownToLine className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                          <span>Jarak Atas Kop Surat</span>
                        </span>
                        {(isPerjanjianKerja ? pkKopTopCm !== 4.2 : kopTopCm !== DEFAULT_KOP_SURAT_TOP_CM) && (
                          <button
                            type="button"
                            onClick={() =>
                              isPerjanjianKerja
                                ? setPkKopTopCm(4.2)
                                : updateKopTopCm(DEFAULT_KOP_SURAT_TOP_CM)
                            }
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-500 hover:text-[#CD0B20] cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>Reset {isPerjanjianKerja ? '4,2' : '5,0'} cm</span>
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            isPerjanjianKerja
                              ? setPkKopTopCm((v) => Math.max(1.5, Math.round((v - 0.2) * 10) / 10))
                              : updateKopTopCm(kopTopCm - 0.2)
                          }
                          aria-label="Kurangi jarak atas kop surat"
                          className="h-9 w-9 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 inline-flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <div className="flex-1 h-9 px-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70 flex items-center justify-center text-xs font-bold text-zinc-900 tabular-nums">
                          {(isPerjanjianKerja ? pkKopTopCm : kopTopCm).toFixed(1).replace('.', ',')} cm
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            isPerjanjianKerja
                              ? setPkKopTopCm((v) => Math.min(8.0, Math.round((v + 0.2) * 10) / 10))
                              : updateKopTopCm(kopTopCm + 0.2)
                          }
                          aria-label="Tambah jarak atas kop surat"
                          className="h-9 w-9 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 inline-flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Pengatur Ukuran Huruf Cetak (A4 / F4 Folio) */}
                  <div className="rounded-xl border border-zinc-200/90 bg-white p-3.5 space-y-2.5 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                        <Type className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                        <span>Ukuran Huruf Cetak</span>
                      </span>
                      {fontScale !== DEFAULT_PRINT_FONT_SCALE && (
                        <button
                          type="button"
                          onClick={() => updateFontScale(DEFAULT_PRINT_FONT_SCALE)}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-500 hover:text-[#CD0B20] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>Reset 100%</span>
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateFontScale(fontScale - 5)}
                        aria-label="Perkecil ukuran huruf cetak"
                        className="h-9 w-9 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <div className="flex-1 h-9 px-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70 flex items-center justify-center text-xs font-bold text-zinc-900 tabular-nums">
                        {fontScale}%
                      </div>
                      <button
                        type="button"
                        onClick={() => updateFontScale(fontScale + 5)}
                        aria-label="Perbesar ukuran huruf cetak"
                        className="h-9 w-9 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[100, 110, 115, 120].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => updateFontScale(preset)}
                          className={`flex-1 py-1 text-[10px] font-semibold rounded-md border transition-colors cursor-pointer ${
                            fontScale === preset
                              ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                          }`}
                        >
                          {preset}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Penandatangan Surat (TTD) */}
                  {!isPerjanjianKerja && (
                    <PenandatanganFieldset
                      value={signatory}
                      onChange={setSignatory}
                      pegawaiList={pegawaiList}
                      compact
                      stacked
                    />
                  )}
                </>
              )}
            </aside>
          )}

          {/* Live Document Preview — Penuh & Lega */}
          <div className="flex-1 min-w-0 min-h-0 bg-zinc-200/75 p-2 sm:p-4 overflow-hidden">
            <iframe
              ref={iframeRef}
              title={title}
              srcDoc={effectiveHtml}
              className="w-full h-full bg-white rounded-xl border border-zinc-300/70 shadow-sm"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
