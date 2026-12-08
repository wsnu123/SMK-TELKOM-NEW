import { useEffect, useRef } from 'react';
import { Printer, X } from 'lucide-react';
import { printHtmlViaIframe } from '../utils/exportAndPrint';

export default function PrintPreviewModal({
  open,
  title = 'Pratinjau Dokumen Siap Cetak',
  subtitle = 'Dilengkapi Kop Sekolah, Nomor Otomatis, TTD & QR Verifikasi',
  html = '',
  onClose,
}) {
  const iframeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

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
    printHtmlViaIframe(html);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/70 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-4 bg-white">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-zinc-950 truncate">{title}</h2>
            <p className="text-xs text-zinc-500 mt-0.5 truncate">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors whitespace-nowrap"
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

        {/* Live Document Preview */}
        <div className="flex-1 bg-zinc-100 p-3 sm:p-5 overflow-hidden">
          <iframe
            ref={iframeRef}
            title={title}
            srcDoc={html}
            className="w-full h-full bg-white rounded-xl border border-zinc-200 shadow-sm"
          />
        </div>
      </div>
    </div>
  );
}
