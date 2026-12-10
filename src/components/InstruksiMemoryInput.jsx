import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Clock, Sparkles, X } from 'lucide-react';

const HISTORY_STORAGE_KEY = 'smktelkom_kepsek_instruksi_history_v1';
const MAX_HISTORY_ITEMS = 30;

const DEFAULT_PRESETS = [
  'Tindak lanjuti segera sesuai ketentuan',
  'Koordinasikan dengan unit terkait & laporkan hasilnya',
  'Hadiri / wakili Kepala Sekolah pada kegiatan tersebut',
  'Siapkan surat balasan resmi untuk ditandatangani',
  'Telaah terlebih dahulu dan jadwalkan rapat koordinasi',
];

export function loadInstruksiHistory() {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => String(item || '').trim())
      .filter((item) => item.length >= 3);
  } catch {
    return [];
  }
}

export function saveInstruksiToHistory(text) {
  const clean = String(text || '').trim();
  if (clean.length < 3) return loadInstruksiHistory();
  const existing = loadInstruksiHistory();
  const deduped = [
    clean,
    ...existing.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(deduped));
  } catch {
    // Abaikan jika storage penuh
  }
  return deduped;
}

export function removeInstruksiFromHistory(text) {
  const target = String(text || '').trim().toLowerCase();
  const next = loadInstruksiHistory().filter((item) => item.toLowerCase() !== target);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Abaikan
  }
  return next;
}

export default function InstruksiMemoryInput({
  id = 'kepsek-instruksi',
  label = 'Isi Arahan / Instruksi Pimpinan',
  required = true,
  value = '',
  onChange,
  disposisiList = [],
  placeholder = 'Ketik arahan pimpinan atau pilih dari riwayat sebelumnya...',
  rows = 3,
}) {
  const containerRef = useRef(null);
  const [storedHistory, setStoredHistory] = useState(() => loadInstruksiHistory());
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  // Sinkronkan jika tab/modal baru dibuka setelah instruksi baru disimpan
  useEffect(() => {
    setStoredHistory(loadInstruksiHistory());
  }, [disposisiList.length]);

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    if (!dropdownOpen) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setDropdownOpen(false);
        setHighlightedIdx(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [dropdownOpen]);

  // Gabungkan: (1) Riwayat lokal terbaru -> (2) Instruksi historis dari daftar disposisi server -> (3) Saran standar
  const allSuggestions = useMemo(() => {
    const seen = new Set();
    const list = [];

    const pushUnique = (text, source) => {
      const clean = String(text || '').trim();
      if (clean.length < 3) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ text: clean, source });
    };

    storedHistory.forEach((t) => pushUnique(t, 'local'));
    disposisiList.forEach((d) => pushUnique(d?.instruksi, 'server'));
    DEFAULT_PRESETS.forEach((t) => pushUnique(t, 'preset'));

    return list;
  }, [storedHistory, disposisiList]);

  const filteredSuggestions = useMemo(() => {
    const q = String(value || '').trim().toLowerCase();
    if (!q) return allSuggestions;
    return allSuggestions.filter((item) => item.text.toLowerCase().includes(q));
  }, [allSuggestions, value]);

  const historyCount = useMemo(
    () => allSuggestions.filter((s) => s.source === 'local' || s.source === 'server').length,
    [allSuggestions]
  );

  const handleSelect = (text) => {
    onChange(text);
    setDropdownOpen(false);
    setHighlightedIdx(-1);
  };

  const handleDeleteLocal = (e, text) => {
    e.preventDefault();
    e.stopPropagation();
    const next = removeInstruksiFromHistory(text);
    setStoredHistory(next);
  };

  const handleKeyDown = (e) => {
    if (!dropdownOpen && e.key === 'ArrowDown' && filteredSuggestions.length > 0) {
      e.preventDefault();
      setDropdownOpen(true);
      setHighlightedIdx(0);
      return;
    }

    if (!dropdownOpen || filteredSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % filteredSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        prev <= 0 ? filteredSuggestions.length - 1 : prev - 1
      );
    } else if (e.key === 'Enter' && highlightedIdx >= 0 && !e.shiftKey) {
      e.preventDefault();
      const chosen = filteredSuggestions[highlightedIdx];
      if (chosen) handleSelect(chosen.text);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setDropdownOpen(false);
      setHighlightedIdx(-1);
    }
  };

  return (
    <div ref={containerRef} className="space-y-1.5 relative">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-bold text-zinc-900">
          {label} {required && <span className="text-[#CD0B20]">*</span>}
        </label>

        <button
          type="button"
          onClick={() => {
            setStoredHistory(loadInstruksiHistory());
            setDropdownOpen((prev) => !prev);
            setHighlightedIdx(-1);
          }}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
            dropdownOpen
              ? 'bg-red-50 border-red-200 text-[#CD0B20]'
              : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100'
          }`}
        >
          <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>
            Riwayat &amp; Saran ({historyCount > 0 ? historyCount : allSuggestions.length})
          </span>
          <ChevronDown
            className={`w-3 h-3 shrink-0 transition-transform ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="relative">
        <textarea
          id={id}
          rows={rows}
          value={value}
          onFocus={() => {
            setStoredHistory(loadInstruksiHistory());
            setDropdownOpen(true);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setDropdownOpen(true);
            setHighlightedIdx(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full p-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none resize-y"
        />

        {dropdownOpen && filteredSuggestions.length > 0 && (
          <div
            role="listbox"
            aria-label="Saran dan riwayat instruksi pimpinan"
            className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-zinc-200 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-3 py-2 bg-zinc-50 border-b border-zinc-100 flex items-center justify-between gap-2 text-[11px] text-zinc-500">
              <span className="font-medium">
                Pilih dari riwayat arahan sebelumnya (atau lanjut mengetik)
              </span>
              <button
                type="button"
                onClick={() => setDropdownOpen(false)}
                className="text-zinc-400 hover:text-zinc-700"
                aria-label="Tutup daftar saran"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="max-h-52 overflow-y-auto divide-y divide-zinc-100">
              {filteredSuggestions.map((item, idx) => {
                const isHighlighted = idx === highlightedIdx;
                const isHistory = item.source === 'local' || item.source === 'server';
                return (
                  <div
                    key={`${item.source}-${item.text}`}
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(item.text);
                    }}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    className={`px-3 py-2.5 flex items-start justify-between gap-2.5 cursor-pointer transition-colors ${
                      isHighlighted ? 'bg-red-50/75 text-zinc-950' : 'hover:bg-zinc-50 text-zinc-800'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      {isHistory ? (
                        <Clock
                          className="w-3.5 h-3.5 text-[#CD0B20] mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Sparkles
                          className="w-3.5 h-3.5 text-zinc-400 mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="text-xs leading-snug break-words">{item.text}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                          isHistory
                            ? 'bg-red-50 text-[#CD0B20]'
                            : 'bg-zinc-100 text-zinc-500'
                        }`}
                      >
                        {isHistory ? 'Riwayat' : 'Saran'}
                      </span>
                      {item.source === 'local' && (
                        <button
                          type="button"
                          onMouseDown={(e) => handleDeleteLocal(e, item.text)}
                          title="Hapus dari riwayat tersimpan"
                          aria-label={`Hapus riwayat "${item.text}"`}
                          className="w-5 h-5 rounded text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] text-zinc-400">
        Setiap arahan yang Anda kirim otomatis tersimpan ke riwayat agar bisa langsung dipilih kembali.
      </p>
    </div>
  );
}
