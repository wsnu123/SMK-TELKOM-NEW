import { useEffect } from 'react';
import { Download, FileText, Image as ImageIcon, X } from 'lucide-react';

export default function AttachmentPreviewModal({ attachment, onClose }) {
  useEffect(() => {
    if (!attachment) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [attachment, onClose]);

  const resolvedUrl = attachment?.url || attachment?.dataUrl || attachment?.berkas_url || '';
  if (!attachment || !resolvedUrl) return null;

  const resolvedName = attachment.name || attachment.berkas_nama || 'Lampiran Berkas';
  const resolvedType = String(attachment.type || attachment.berkas_tipe || '').toLowerCase();
  const resolvedSubtitle = attachment.nomorSurat || attachment.subtitle || '';
  const lowerName = String(resolvedName).toLowerCase();
  const lowerUrl = String(resolvedUrl).toLowerCase();

  const isPdf =
    resolvedType.includes('pdf') ||
    lowerName.endsWith('.pdf') ||
    lowerUrl.endsWith('.pdf') ||
    lowerUrl.startsWith('data:application/pdf');

  const isImage =
    resolvedType.startsWith('image/') ||
    lowerUrl.startsWith('data:image/') ||
    /\.(png|jpe?g|webp|svg)$/i.test(lowerName) ||
    /\.(png|jpe?g|webp|svg)$/i.test(lowerUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau berkas ${resolvedName}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-zinc-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-4 bg-[#FAFAFB]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
              {isImage ? (
                <ImageIcon className="w-4 h-4" aria-hidden="true" />
              ) : (
                <FileText className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-zinc-900 truncate">{resolvedName}</p>
              {resolvedSubtitle && (
                <p className="font-mono text-[11px] text-zinc-500 truncate">{resolvedSubtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={resolvedUrl}
              download={resolvedName}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#CD0B20] hover:bg-[#A8091A] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unduh Berkas</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau berkas"
              className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-zinc-900/95 overflow-auto p-4 flex items-center justify-center min-h-[360px]">
          {isPdf ? (
            <iframe
              src={resolvedUrl}
              title={resolvedName}
              className="w-full h-[70vh] rounded-lg bg-white border border-zinc-700"
            />
          ) : isImage ? (
            <img
              src={resolvedUrl}
              alt={resolvedName}
              className="max-w-full max-h-[72vh] object-contain rounded-lg shadow-lg bg-white"
            />
          ) : (
            <div className="bg-white rounded-xl p-8 max-w-md text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-zinc-100 text-[#CD0B20] flex items-center justify-center mx-auto">
                <FileText className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-zinc-900 break-words">{resolvedName}</p>
                <p className="text-xs text-zinc-500">
                  Dokumen ini tersimpan di penyimpanan server. Unduh berkas untuk membukanya secara penuh.
                </p>
              </div>
              <a
                href={resolvedUrl}
                download={resolvedName}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#CD0B20] hover:bg-[#A8091A] text-white text-xs font-semibold transition-colors"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Unduh Dokumen</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
