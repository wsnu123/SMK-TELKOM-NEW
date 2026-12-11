import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, FileDown, Minus, Plus, Printer, RotateCcw, Type, UserCheck, X } from 'lucide-react';
import {
  buildSuratResmiPrintHtml,
  DEFAULT_KOP_SURAT_TOP_CM,
  downloadHtmlAsWordDoc,
  printHtmlViaIframe,
  resolveJudulSurat,
} from '../utils/exportAndPrint';
import PenandatanganFieldset, {
  createDefaultPenandatangan,
} from './PenandatanganFieldset';

const KOP_TOP_STORAGE_KEY = 'smktel_kop_surat_top_cm';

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

  const updateKopTopCm = (nextVal) => {
    const clamped = Math.min(8.0, Math.max(1.0, Math.round(Number(nextVal) * 10) / 10));
    setKopTopCm(clamped);
    try {
      window.localStorage.setItem(KOP_TOP_STORAGE_KEY, clamped.toFixed(1));
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!open) return;
    if (suratContext?.surat) {
      setSignatory(createDefaultPenandatangan(suratContext.surat));
      setJudulSurat(resolveJudulSurat(suratContext.surat));
      const isDesktop = typeof window !== 'undefined' ? window.innerWidth >= 768 : true; setShowSignatoryEditor(isDesktop && suratContext?.mode !== 'masuk');
    } else {
      setSignatory(createDefaultPenandatangan());
      setJudulSurat('SURAT TUGAS');
      setShowSignatoryEditor(false);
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
  }, [suratContext, signatory, judulSurat]);

  const effectiveHtml = useMemo(() => {
    if (!effectiveSuratPayload) return html;
    return buildSuratResmiPrintHtml({
      surat: effectiveSuratPayload,
      mode: suratContext.mode || 'keluar',
      qrSvg: suratContext.qrSvg || '',
      kopTopCm,
      showKopGuide: true,
    });
  }, [html, effectiveSuratPayload, suratContext, kopTopCm]);

  if (!open) return null;

  const canEditSignatory = Boolean(suratContext?.surat && suratContext?.mode !== 'masuk');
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
      suratContext?.surat?.jenis_template === 'pengganti_kartu_pelajar'
  );

  const handlePrint = () => {
    try {
      const win = iframeRef.current?.contentWindow;
      if (win) {
        win.focus();
        win.print();
        return;
      }
    } catch {
      // Fallback below
    }
    printHtmlViaIframe(effectiveHtml);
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

    const wordHtml = payloadForWord
      ? buildSuratResmiPrintHtml({
          surat: payloadForWord,
          mode: suratContext.mode || 'keluar',
          qrSvg: suratContext.qrSvg || '',
          kopTopCm,
          showKopGuide: false,
          forWord: true,
        })
      : effectiveHtml;
    downloadHtmlAsWordDoc(wordHtml, `${safeName}.doc`);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/70 flex items-center justify-center p-1.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-2xl w-full max-w-5xl h-[94vh] sm:h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3 bg-white">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-zinc-950 truncate">{title}</h2>
            <p className="text-xs text-zinc-500 mt-0.5 truncate">{subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canEditSignatory && (
              <button
                type="button"
                onClick={() => setShowSignatoryEditor((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 h-10 px-3.5 text-xs sm:text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                  showSignatoryEditor
                    ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                    : 'bg-white border-zinc-200 text-zinc-800 hover:bg-zinc-50'
                }`}
              >
                <UserCheck className="w-4 h-4" aria-hidden="true" />
                <span>{isPengantarLombaTemplate ? 'Kop & Penandatangan' : 'Judul & Penandatangan'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadWord}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs sm:text-sm font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" aria-hidden="true" />
              <span>Unduh Word (.doc)</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 h-10 px-4 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau cetak"
              className="w-10 h-10 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 inline-flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Judul Surat, Jarak Kop Surat & Signatory Switcher Toolbar (KS / Waka / POH KS) */}
        {canEditSignatory && showSignatoryEditor && (
          <div className="px-5 sm:px-6 py-3 border-b border-zinc-200 bg-zinc-50 space-y-2.5 max-h-[38vh] overflow-y-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
              {/* Pengubah Judul Surat Live */}
              {!isPengantarLombaTemplate && (
                <div className="lg:col-span-8 rounded-xl border border-zinc-200 bg-white p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="preview-judul-surat"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800"
                    >
                      <Type className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                      <span>Judul Surat (Bisa Diganti Langsung)</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-1">
                      {JUDUL_SURAT_PRESETS.slice(0, 4).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setJudulSurat(preset)}
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded border transition-colors ${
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
                  <input
                    id="preview-judul-surat"
                    type="text"
                    maxLength={120}
                    value={judulSurat}
                    onChange={(e) => setJudulSurat(e.target.value)}
                    placeholder="Ketik judul surat, mis. SURAT TUGAS / SURAT REKOMENDASI / SURAT PENGANTAR"
                    className="w-full h-9 px-3 text-xs font-semibold uppercase tracking-wide bg-zinc-50/70 focus:bg-white border border-zinc-200 focus:border-[#CD0B20] rounded-lg text-zinc-900 outline-none"
                  />
                </div>
              )}

              {/* Pengatur Jarak Atas untuk Kertas Kop Surat Fisik */}
              <div
                className={`${
                  isPengantarLombaTemplate ? 'lg:col-span-12' : 'lg:col-span-4'
                } rounded-xl border border-zinc-200 bg-white p-3 flex flex-col justify-between gap-2`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                    <ArrowDownToLine className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                    <span>Jarak Atas Kop Surat</span>
                  </span>
                  {kopTopCm !== DEFAULT_KOP_SURAT_TOP_CM && (
                    <button
                      type="button"
                      onClick={() => updateKopTopCm(DEFAULT_KOP_SURAT_TOP_CM)}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-500 hover:text-[#CD0B20]"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>5,0 cm</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateKopTopCm(kopTopCm - 0.2)}
                    aria-label="Kurangi jarak atas kop surat"
                    className="h-9 w-9 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 inline-flex items-center justify-center shrink-0"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex-1 h-9 px-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70 flex items-center justify-center text-xs font-bold text-zinc-900 tabular-nums">
                    {kopTopCm.toFixed(1).replace('.', ',')} cm
                  </div>
                  <button
                    type="button"
                    onClick={() => updateKopTopCm(kopTopCm + 0.2)}
                    aria-label="Tambah jarak atas kop surat"
                    className="h-9 w-9 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 inline-flex items-center justify-center shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <PenandatanganFieldset
              value={signatory}
              onChange={setSignatory}
              pegawaiList={pegawaiList}
              compact
            />
          </div>
        )}

        {/* Live Document Preview */}
        <div className="flex-1 bg-zinc-100 p-1.5 sm:p-5 overflow-hidden">
          <iframe
            ref={iframeRef}
            title={title}
            srcDoc={effectiveHtml}
            className="w-full h-full bg-white rounded-xl border border-zinc-200 shadow-sm"
          />
        </div>
      </div>
    </div>
  );
}
