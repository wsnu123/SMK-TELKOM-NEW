import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, RotateCcw, Send, X } from 'lucide-react';

const INITIAL_MESSAGE = {
  id: 'welcome',
  role: 'model',
  text: 'Halo! Saya Asisten AI SMK Telkom Purwokerto. Saya bisa membantu menyusun draf perihal/isi surat dinas, menjelaskan format penomoran 7 unit, atau menjawab info sekolah.',
};

const QUICK_PROMPTS = [
  'Buatkan contoh perihal surat dispensasi lomba LKS',
  'Jelaskan format nomor surat untuk 7 unit pengirim',
  'Info alamat, akreditasi & kontak SMK Telkom Purwokerto',
];

export default function AiAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const listEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, messages, isLoading]);

  const sendMessage = async (textToSend) => {
    const trimmed = String(textToSend || '').trim();
    if (!trimmed || isLoading) return;

    const userMsg = { id: `user-${Date.now()}`, role: 'user', text: trimmed };
    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setErrorText('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setErrorText(
          data.error || 'Terjadi kendala saat menghubungi Asisten AI. Silakan coba lagi.'
        );
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `model-${Date.now()}`,
          role: 'model',
          text: data.reply || 'Maaf, saya belum dapat memproses jawaban saat ini.',
        },
      ]);
    } catch {
      setErrorText('Koneksi ke server Asisten AI terputus. Periksa jaringan lalu coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  const handleReset = () => {
    if (isLoading) return;
    setMessages([INITIAL_MESSAGE]);
    setErrorText('');
    setInput('');
  };

  const handleCopy = async (msg) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(msg.text);
      }
      setCopiedId(msg.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === msg.id ? null : prev));
      }, 1500);
    } catch {
      // Abaikan bila clipboard tidak tersedia
    }
  };

  return (
    <div className="fixed bottom-3.5 right-3.5 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2.5 sm:gap-3">
      {/* Panel Chat AI */}
      {isOpen && (
        <section
          aria-label="Asisten AI SMK Telkom Purwokerto"
          className="w-[calc(100vw-1.75rem)] sm:w-[360px] h-[72vh] sm:h-[520px] max-h-[76vh] bg-white rounded-2xl border border-zinc-200 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.28)] overflow-hidden flex flex-col"
        >
          {/* Header Obsidian + Garis Merah */}
          <div className="relative bg-[#131417] text-white px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-[#CD0B20]" aria-hidden="true" />
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#CD0B20] text-white flex items-center justify-center font-display text-xs font-bold shrink-0">
                AI
              </div>
              <div className="min-w-0 leading-tight">
                <h2 className="font-display text-sm font-bold text-white truncate">
                  Asisten AI Stematel
                </h2>
                <p className="text-[11px] text-zinc-400 truncate">
                  Persuratan &amp; Info SMK Telkom Purwokerto
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                disabled={isLoading}
                title="Mulai percakapan baru"
                aria-label="Mulai percakapan baru"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Tutup Asisten AI"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Daftar Pesan */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#FAFAFB]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-[#CD0B20] text-white rounded-br-md'
                        : 'bg-white text-zinc-800 border border-zinc-200/80 rounded-bl-md shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {!isUser && msg.id !== 'welcome' && (
                    <button
                      type="button"
                      onClick={() => handleCopy(msg)}
                      className="mt-1 ml-1 inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-700 transition-colors"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-600">Disalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}

            {/* Pilihan Cepat Awal */}
            {messages.length === 1 && !isLoading && (
              <div className="pt-1 space-y-1.5">
                <p className="text-[11px] font-medium text-zinc-400 px-1">
                  Pertanyaan cepat:
                </p>
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="w-full text-left px-3 py-2 rounded-xl bg-white hover:bg-red-50/70 border border-zinc-200 hover:border-red-200 text-xs text-zinc-700 hover:text-[#CD0B20] transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {isLoading && (
              <div className="flex items-start">
                <div className="bg-white border border-zinc-200/80 rounded-2xl rounded-bl-md px-3.5 py-2.5 inline-flex items-center gap-2 text-xs text-zinc-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#CD0B20]" />
                  <span>Menyiapkan jawaban...</span>
                </div>
              </div>
            )}

            {errorText && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-[#CD0B20]"
              >
                {errorText}
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-zinc-200 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
              placeholder="Tulis pertanyaan atau draf surat..."
              aria-label="Tulis pesan untuk Asisten AI"
              className="flex-1 px-3.5 py-2 text-sm bg-[#F4F4F6] border border-transparent rounded-xl focus:bg-white focus:border-zinc-900 outline-none transition-all disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Kirim pesan"
              className="w-9 h-9 rounded-xl bg-[#CD0B20] hover:bg-[#A8091A] text-white flex items-center justify-center transition-colors disabled:opacity-45 shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}

      {/* Tombol Bulat Mengambang Kanan Bawah (Gaya Maskot Merah SMK Telkom Purwokerto) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Tutup Asisten AI' : 'Buka Asisten AI SMK Telkom Purwokerto'}
        aria-expanded={isOpen}
        className="group relative w-14 h-14 rounded-full bg-[#CD0B20] hover:bg-[#A8091A] text-white shadow-[0_12px_30px_-6px_rgba(205,11,32,0.55)] flex items-center justify-center transition-all hover:scale-105 active:scale-95"
      >
        {isOpen ? (
          <X className="w-5 h-5" />
        ) : (
          <svg
            viewBox="0 0 28 28"
            fill="none"
            className="w-7 h-7"
            aria-hidden="true"
          >
            <circle cx="14" cy="14" r="10.5" fill="white" />
            <path
              d="M7.5 11.2C8.4 7.6 11.1 5.8 14.3 5.8C17.8 5.8 20.5 8 20.9 11.7C19.3 10.6 17.4 10.1 14.8 10.1C11.9 10.1 9.5 10.7 7.5 11.2Z"
              fill="#CD0B20"
            />
            <circle cx="11.2" cy="14.2" r="1.2" fill="#18181B" />
            <circle cx="16.8" cy="14.2" r="1.2" fill="#18181B" />
            <path
              d="M11.6 17.5C12.4 18.4 15.6 18.4 16.4 17.5"
              stroke="#CD0B20"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        )}
      </button>
    </div>
  );
}
