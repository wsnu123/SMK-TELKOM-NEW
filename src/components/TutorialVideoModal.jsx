import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Inbox,
  MousePointer2,
  Pause,
  Play,
  Printer,
  QrCode,
  RotateCcw,
  ScrollText,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { KOP_SEKOLAH, escapeHtml, printHtmlViaIframe } from '../utils/exportAndPrint';

const TUTORIAL_SCENES = [
  {
    id: 'beranda-portal',
    step: '01',
    shortLabel: 'Beranda',
    audience: 'Masyarakat Umum & Tamu',
    title: 'Membuka Portal Layanan Tanpa Perlu Login',
    duration: 10,
    cursorStart: { x: 26, y: 66 },
    cursorTarget: { x: 55, y: 55 },
    callout: 'Klik tombol "MULAI SEKARANG" berwarna putih',
    visualDirection:
      'Tampilkan halaman utama SMK Telkom Purwokerto. Kursor bergerak perlahan dari kiri bawah menuju tombol putih "MULAI SEKARANG", berhenti dengan cincin sorot kuning hangat, lalu mengklik sekali hingga muncul konfirmasi masuk Portal Publik.',
    caption:
      'Klik tombol "Mulai Sekarang" di halaman utama untuk langsung masuk ke Portal Layanan Publik tanpa harus membuat akun.',
    narration:
      'Halo, selamat datang di Portal Administrasi Persuratan SMK Telkom Purwokerto. Jangan khawatir jika Anda baru pertama kali menggunakannya. Untuk tamu, siswa, alumni, atau orang tua, cukup arahkan kursor lalu klik tombol Mulai Sekarang di tengah layar. Anda langsung bisa memakai semua layanan tanpa perlu login.',
  },
  {
    id: 'pengajuan-online',
    step: '02',
    shortLabel: 'Ajukan Surat',
    audience: 'Tamu, Siswa & Mahasiswa',
    title: 'Mengisi Formulir Permohonan & Jenis Layanan',
    duration: 11,
    cursorStart: { x: 30, y: 46 },
    cursorTarget: { x: 76, y: 76 },
    callout: 'Ketik keperluan Anda, lalu klik "Kirim Permohonan"',
    visualDirection:
      'Sorot kolom "Jenis Layanan" saat teks diketik otomatis, pindahkan kursor ke kolom kontak WhatsApp yang bertanda gembok privasi, lalu arahkan kursor dengan sorotan tegas ke tombol merah "Kirim Permohonan" di kanan bawah formulir.',
    caption:
      'Ketik sendiri jenis layanan yang dibutuhkan, lengkapi asal instansi dan kontak WhatsApp privat, lalu klik "Kirim Permohonan".',
    narration:
      'Di halaman formulir, silakan pilih kategori Anda lalu ketik sendiri keperluan surat pada kolom Jenis Layanan. Isi nama lengkap, asal instansi, serta nomor WhatsApp aktif yang dijaga kerahasiaannya oleh Tata Usaha. Setelah selesai, klik tombol merah Kirim Permohonan di sudut kanan bawah.',
  },
  {
    id: 'lacak-resi',
    step: '03',
    shortLabel: 'Lacak Resi',
    audience: 'Guru & Tamu Publik',
    title: 'Melacak Status Surat dengan Kode Resi & Cetak QR',
    duration: 11.5,
    cursorStart: { x: 38, y: 28 },
    cursorTarget: { x: 79, y: 28 },
    callout: 'Masukkan kode TAMU-... / GURU-... lalu klik "Cek Status"',
    visualDirection:
      'Kursor mengetik kode resi (TAMU-... atau GURU-...) pada kotak pencarian, bergeser ke tombol "Cek Status" dan mengklik. Tampilkan 4 tahap progres menyala berurutan dari Diajukan, Diproses TU, Nomor Terbit, hingga Disetujui, lalu sorot tombol "Cetak Bukti Resi (QR)".',
    caption:
      'Masukkan kode resi TAMU-... atau GURU-... di tab Lacak Resi, pantau 4 tahap progres real-time, lalu cetak Bukti Resi ber-QR Code.',
    narration:
      'Baik tamu maupun bapak dan ibu guru kini dapat memantau perjalanan surat secara terbuka di tab Lacak Resi. Cukup ketik kode resi berawalan TAMU atau GURU pada kotak pencarian, lalu klik Cek Status. Empat tahap perkembangan surat beserta nomor resminya langsung tampil, dan Anda juga bisa mencetak Bukti Resi ber-QR Code.',
  },
  {
    id: 'booking-fasilitas',
    step: '04',
    shortLabel: 'Booking Ruang',
    audience: 'Tamu & Unit Sekolah',
    title: 'Mengecek Jadwal & Booking Fasilitas Anti-Bentrok',
    duration: 10.5,
    cursorStart: { x: 28, y: 52 },
    cursorTarget: { x: 70, y: 66 },
    callout: 'Pastikan badge hijau "Slot Tersedia" muncul sebelum mengajukan',
    visualDirection:
      'Tampilkan panel kiri berisi jadwal ruang terisi dan panel kanan formulir booking. Kursor menunjuk peringatan bentrok kuning, lalu menggeser tanggal ke slot kosong hingga indikator berubah hijau "Slot Tersedia".',
    caption:
      'Periksa jadwal fasilitas yang sudah terpakai di sisi kiri. Sistem otomatis mendeteksi jadwal bentrok sebelum pengajuan dikirim.',
    narration:
      'Bila Anda ingin meminjam aula, ruang rapat, atau laboratorium, buka menu Jadwal dan Booking Fasilitas. Lihat daftar jadwal terisi di sebelah kiri agar tidak berbenturan. Begitu tanggal dan jam yang dipilih aman, indikator hijau Slot Tersedia akan menyala sebagai tanda jadwal siap diajukan.',
  },
  {
    id: 'login-notif-sidebar',
    step: '05',
    shortLabel: 'Login & Notif',
    audience: 'KS, Waka, Kepala TU & Staf',
    title: 'Masuk Firebase Cloud & Pantau Badge Notifikasi Real-Time',
    duration: 11.5,
    cursorStart: { x: 26, y: 52 },
    cursorTarget: { x: 64, y: 40 },
    callout: 'Badge angka merah menampilkan tugas yang belum ditindaklanjuti',
    visualDirection:
      'Sisi kiri menyorot tombol "Masuk dengan Akun Google (Firebase Cloud)" agar data tersinkron lintas perangkat. Sisi kanan menyorot sidebar Dashboard dengan angka merah real-time pada Meja Kepsek, Disposisi, dan Layanan Tamu.',
    caption:
      'Masuk dengan akun Google terdaftar (Firebase Cloud) agar data tersinkron real-time lintas perangkat, lengkap dengan badge angka merah di sidebar.',
    narration:
      'Bagi Kepala Sekolah, Wakil Kepala, Kepala Tata Usaha, dan staf, silakan masuk menggunakan akun Google resmi agar seluruh data tersinkron otomatis di semua perangkat. Di menu samping, perhatikan angka merah menyala yang langsung memberi tahu jumlah surat atau disposisi yang menunggu tindak lanjut Anda.',
  },
  {
    id: 'alur-disposisi',
    step: '06',
    shortLabel: 'Disposisi',
    audience: 'Pimpinan & Pelaksana Unit',
    title: 'ACC Kepala Sekolah & Penugasan Disposisi ke Staf',
    duration: 11,
    cursorStart: { x: 34, y: 58 },
    cursorTarget: { x: 76, y: 60 },
    callout: 'Klik "ACC & Teruskan" lalu pilih pelaksana di unit kerja',
    visualDirection:
      'Tampilkan kartu surat masuk di Meja Kepsek. Kursor menyorot dan mengklik tombol "ACC & Beri Disposisi", lalu panah alur berpindah ke Waka/Kepala TU yang menunjuk guru atau karyawan pelaksana hingga status berubah Diproses.',
    caption:
      'Kepala Sekolah memberi ACC & instruksi disposisi, Waka/Kepala TU menunjuk staf pelaksana, dan progres terlapor real-time.',
    narration:
      'Proses disposisi surat kini berjalan rapi tanpa perlu berkas kertas berpindah ruangan. Kepala Sekolah cukup mengklik tombol ACC dan menuliskan instruksi singkat. Selanjutnya, Waka atau Kepala TU menugaskan guru atau staf yang sesuai, dan progres penyelesaiannya langsung terlihat oleh semua pihak terkait.',
  },
  {
    id: 'export-laporan',
    step: '07',
    shortLabel: 'Export PDF/CSV',
    audience: 'Admin TU & Pimpinan',
    title: 'Export Laporan PDF & Excel (CSV) per Bulan dan Unit',
    duration: 10.5,
    cursorStart: { x: 32, y: 38 },
    cursorTarget: { x: 78, y: 38 },
    callout: 'Pilih Bulan & Unit Kerja, lalu klik "Excel (CSV)" atau "Export PDF"',
    visualDirection:
      'Sorot bilah Export Laporan pada Agenda Masuk, Keluar, dan Disposisi. Kursor memilih dropdown Bulan (contoh: Desember 2026) dan Unit Kerja (Humas/HUM), lalu mengklik tombol hijau "Excel (CSV)" dan tombol merah "Export PDF".',
    caption:
      'Filter laporan Agenda Masuk, Agenda Keluar, atau Disposisi berdasarkan Bulan dan Unit Kerja, lalu unduh Excel (CSV) atau PDF siap cetak.',
    narration:
      'Saat menyusun laporan bulanan, Anda tidak perlu merekap ulang secara manual. Di bagian atas halaman Agenda Masuk, Agenda Keluar, maupun Disposisi, cukup pilih bulan dan unit kerja yang diinginkan. Setelah itu, klik tombol Excel CSV untuk olah data, atau klik Export PDF untuk laporan resmi lengkap dengan kop sekolah.',
  },
  {
    id: 'cetak-kop-qr',
    step: '08',
    shortLabel: 'Cetak Kop & QR',
    audience: 'Seluruh Pengguna Internal',
    title: 'Cetak Surat Resmi & Lembar Disposisi Kop Sekolah + QR',
    duration: 11,
    cursorStart: { x: 25, y: 42 },
    cursorTarget: { x: 72, y: 74 },
    callout: 'Dokumen siap print lengkap dengan Kop Sekolah, TTD & QR Verifikasi',
    visualDirection:
      'Kursor mengklik ikon printer "Cetak" pada baris surat/disposisi. Pratinjau dokumen muncul dengan sorotan khusus pada Kop SMK Telkom Purwokerto, Nomor Otomatis, stempel tanda tangan Kepala Sekolah, dan QR Code verifikasi di pojok bawah.',
    caption:
      'Klik ikon Cetak pada surat atau disposisi untuk membuka pratinjau siap print lengkap dengan Kop Sekolah, Nomor Otomatis, TTD, dan QR Verifikasi.',
    narration:
      'Terakhir, untuk kebutuhan arsip fisik, cukup klik tombol Cetak pada surat atau lembar disposisi mana pun. Layar pratinjau langsung menyiapkan dokumen rapi lengkap dengan kop resmi SMK Telkom Purwokerto, nomor surat otomatis, tanda tangan Kepala Sekolah, serta kode QR verifikasi keaslian. Terima kasih, dan selamat menggunakan aplikasi!',
  },
];

const TOTAL_SECONDS = TUTORIAL_SCENES.reduce((acc, s) => acc + s.duration, 0);

function formatClock(sec) {
  const s = Math.max(0, Math.min(Math.ceil(TOTAL_SECONDS), Math.floor(sec)));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getSceneIndexForTime(sec) {
  let acc = 0;
  for (let i = 0; i < TUTORIAL_SCENES.length; i += 1) {
    acc += TUTORIAL_SCENES[i].duration;
    if (sec < acc || i === TUTORIAL_SCENES.length - 1) {
      return i;
    }
  }
  return TUTORIAL_SCENES.length - 1;
}

function getSceneStartTime(index) {
  return TUTORIAL_SCENES.slice(0, index).reduce((sum, s) => sum + s.duration, 0);
}

function pickIndonesianVoice(voices) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  return (
    voices.find(
      (v) =>
        v.lang.toLowerCase().startsWith('id') &&
        (v.name.toLowerCase().includes('google') ||
          v.name.toLowerCase().includes('natural') ||
          v.name.toLowerCase().includes('gadis') ||
          v.name.toLowerCase().includes('damayanti'))
    ) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('id')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ms')) ||
    null
  );
}

function AnimatedGuideCursor({ start, target, progress, label }) {
  // Smooth ease-in-out glide from start -> target during first 42% of scene, then pulse click
  const t = Math.min(1, Math.max(0, (progress - 0.08) / 0.38));
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const curX = start.x + (target.x - start.x) * eased;
  const curY = start.y + (target.y - start.y) * eased;
  const isClicking = progress >= 0.46 && progress <= 0.62;
  const arrived = progress >= 0.44;
  const alignLeft = curX > 56;
  const placeAbove = curY > 52;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
      aria-hidden="true"
    >
      {/* Target Spotlight Ring */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300"
        style={{
          left: `${target.x}%`,
          top: `${target.y}%`,
          opacity: arrived ? 1 : 0.45,
        }}
      >
        <span
          className={`block rounded-full border-2 border-[#FFE082] bg-[#FFE082]/15 transition-all duration-300 ${
            isClicking ? 'w-14 h-14 scale-110' : 'w-11 h-11 animate-pulse'
          }`}
        />
        {isClicking && (
          <span className="absolute inset-0 rounded-full border-2 border-[#FF5A6B] animate-ping" />
        )}
      </div>

      {/* Gliding Mouse Pointer + Specific Callout Tooltip */}
      <div
        className="absolute transition-transform duration-75"
        style={{
          left: `${curX}%`,
          top: `${curY}%`,
          transform: isClicking ? 'scale(0.88)' : 'scale(1)',
        }}
      >
        <div className="relative">
          <div className="w-8 h-8 rounded-full bg-[#CD0B20] text-white shadow-xl border-2 border-white flex items-center justify-center -translate-x-1 -translate-y-1">
            <MousePointer2 className="w-4 h-4 fill-white" />
          </div>

          <div
            className={`absolute ${placeAbove ? 'bottom-10' : 'top-9'} ${
              alignLeft ? 'right-0' : 'left-2'
            } w-max max-w-[260px] px-3 py-1.5 rounded-xl bg-zinc-950/95 border border-[#FFE082]/80 shadow-2xl text-[11px] font-semibold text-[#FFE082] leading-snug whitespace-normal`}
          >
            {label}
          </div>
        </div>
      </div>
    </div>
  );
}

function buildFullScriptPlainText() {
  const header = [
    'NASKAH VIDEO PANDUAN PENGGUNAAN APLIKASI',
    'SISTEM ADMINISTRASI PERSURATAN — SMK TELKOM PURWOKERTO',
    'Gaya Narasi: Lembut, Ramah, Hangat, Pelan, dan Mudah Dipahami Masyarakat Umum',
    `Total Durasi Estimasi: ${formatClock(TOTAL_SECONDS)} (${TUTORIAL_SCENES.length} Babak)`,
    '========================================================================',
    '',
  ].join('\n');

  const body = TUTORIAL_SCENES.map(
    (s) =>
      `BABAK ${s.step} — ${s.title.toUpperCase()} (${s.duration} detik | Sasaran: ${s.audience})\n` +
      `[Sorotan Kursor]: ${s.callout}\n` +
      `[Arahan Visual]: ${s.visualDirection}\n` +
      `[Narasi Suara]: "${s.narration}"\n`
  ).join('\n------------------------------------------------------------------------\n\n');

  return `${header}${body}`;
}

function buildFullScriptPrintHtml() {
  const rows = TUTORIAL_SCENES.map(
    (s) => `
      <tr>
        <td style="width:9%;text-align:center;font-weight:700;">${escapeHtml(s.step)}<br/><span style="font-size:8pt;color:#52525b;font-weight:400;">${s.duration} dtk</span></td>
        <td style="width:20%;"><strong>${escapeHtml(s.title)}</strong><br/><span style="font-size:8.5pt;color:#CD0B20;">${escapeHtml(s.audience)}</span></td>
        <td style="width:31%;">
          <div style="font-weight:700;color:#18181b;margin-bottom:4px;">Sorotan: ${escapeHtml(s.callout)}</div>
          <div>${escapeHtml(s.visualDirection)}</div>
        </td>
        <td style="width:40%;font-style:italic;line-height:1.55;">"${escapeHtml(s.narration)}"</td>
      </tr>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Naskah Video Panduan — SMK Telkom Purwokerto</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #18181b; font-size: 9.5pt; margin: 0; }
    h1 { font-size: 14pt; margin: 0; color: #CD0B20; }
    .sub { font-size: 9pt; color: #52525b; margin: 4px 0 14px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #d4d4d8; padding: 8px 10px; vertical-align: top; text-align: left; }
    th { background: #f4f4f5; font-size: 8.5pt; text-transform: uppercase; letter-spacing: 0.04em; }
  </style>
</head>
<body>
  <h1>NASKAH VIDEO PANDUAN PENGGUNA — ${escapeHtml(KOP_SEKOLAH.namaSekolah)}</h1>
  <p class="sub">Gaya Suara: Lembut, Ramah, Hangat, dan Jelas untuk Masyarakat Umum · Total ${TUTORIAL_SCENES.length} Langkah (${formatClock(TOTAL_SECONDS)})</p>
  <table>
    <thead>
      <tr>
        <th>Step</th>
        <th>Judul &amp; Sasaran</th>
        <th>Arahan Visual &amp; Penunjuk Kursor Spesifik</th>
        <th>Teks Narasi Suara (Voice-Over)</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
}

export default function TutorialVideoModal({ open, isOpen, onClose, onStartNow }) {
  const visible = Boolean(open ?? isOpen);

  const [activeMode, setActiveMode] = useState('video'); // 'video' | 'script'
  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [isVoiceOn, setIsVoiceOn] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceModeLabel, setVoiceModeLabel] = useState('Suara Lembut ID');
  const [copiedScript, setCopiedScript] = useState(false);

  const voicesRef = useRef([]);
  const lastSpokenSceneRef = useRef(-1);
  const speechActiveRef = useRef(false);
  const holdCounterRef = useRef(0);
  const activeAudioRef = useRef(null);
  const ttsAbortRef = useRef(null);
  const ttsCacheRef = useRef(new Map());
  const ttsUnavailableRef = useRef(false);

  const stopSpeech = useCallback(() => {
    speechActiveRef.current = false;
    setIsSpeaking(false);

    if (ttsAbortRef.current) {
      try {
        ttsAbortRef.current.abort();
      } catch {
        // ignore
      }
      ttsAbortRef.current = null;
    }

    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      activeAudioRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, []);

  const speakWithBrowserFallback = useCallback((text) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      speechActiveRef.current = false;
      setIsSpeaking(false);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID';
      // Kecepatan sedikit pelan & nada lembut ramah untuk pengguna awam
      utterance.rate = 0.94;
      utterance.pitch = 1.03;
      utterance.volume = 1.0;

      const currentVoices = window.speechSynthesis.getVoices();
      if (currentVoices.length > 0) {
        voicesRef.current = currentVoices;
      }
      const idVoice = pickIndonesianVoice(voicesRef.current);
      if (idVoice) {
        utterance.voice = idVoice;
      }

      utterance.onstart = () => {
        speechActiveRef.current = true;
        setIsSpeaking(true);
        setVoiceModeLabel('Suara Lembut ID');
      };
      utterance.onend = () => {
        speechActiveRef.current = false;
        setIsSpeaking(false);
      };
      utterance.onerror = () => {
        speechActiveRef.current = false;
        setIsSpeaking(false);
      };

      speechActiveRef.current = true;
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      speechActiveRef.current = false;
      setIsSpeaking(false);
    }
  }, []);

  const speakScene = useCallback(
    async (index) => {
      const scene = TUTORIAL_SCENES[index];
      if (!scene) return;

      stopSpeech();
      speechActiveRef.current = true;
      setIsSpeaking(true);

      const playAudioDataUrl = (dataUrl) =>
        new Promise((resolve, reject) => {
          const audio = new Audio(dataUrl);
          activeAudioRef.current = audio;
          audio.onended = () => {
            if (activeAudioRef.current === audio) {
              activeAudioRef.current = null;
              speechActiveRef.current = false;
              setIsSpeaking(false);
            }
            resolve();
          };
          audio.onerror = () => {
            if (activeAudioRef.current === audio) {
              activeAudioRef.current = null;
            }
            reject(new Error('Audio playback error'));
          };
          audio.play().catch(reject);
        });

      const cached = ttsCacheRef.current.get(scene.id);
      if (cached) {
        try {
          setVoiceModeLabel('Suara AI Lembut');
          await playAudioDataUrl(cached);
          return;
        } catch {
          // Fall back to browser speech synthesis
        }
      }

      if (ttsUnavailableRef.current) {
        speakWithBrowserFallback(scene.narration);
        return;
      }

      const controller = new AbortController();
      ttsAbortRef.current = controller;

      try {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: scene.narration }),
          signal: controller.signal,
        });

        if (res.ok) {
          const data = await res.json();
          if (data?.available !== false && data?.audioBase64 && !controller.signal.aborted) {
            const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
            ttsCacheRef.current.set(scene.id, dataUrl);
            setVoiceModeLabel('Suara AI Lembut');
            await playAudioDataUrl(dataUrl);
            return;
          }
          ttsUnavailableRef.current = true;
        } else {
          ttsUnavailableRef.current = true;
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        ttsUnavailableRef.current = true;
      }

      if (!controller.signal.aborted) {
        speakWithBrowserFallback(scene.narration);
      }
    },
    [speakWithBrowserFallback, stopSpeech]
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return undefined;
    }
    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices() || [];
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      stopSpeech();
      lastSpokenSceneRef.current = -1;
      return;
    }
    setActiveMode('video');
    setElapsed(0);
    setIsPlaying(true);
    lastSpokenSceneRef.current = -1;
    holdCounterRef.current = 0;
  }, [visible, stopSpeech]);

  useEffect(() => () => stopSpeech(), [stopSpeech]);

  const sceneIndex = getSceneIndexForTime(elapsed);

  useEffect(() => {
    if (!visible || activeMode !== 'video') {
      stopSpeech();
      return;
    }
    if (!isPlaying || !isVoiceOn) {
      stopSpeech();
      return;
    }
    if (lastSpokenSceneRef.current !== sceneIndex) {
      lastSpokenSceneRef.current = sceneIndex;
      holdCounterRef.current = 0;
      speakScene(sceneIndex);
    }
  }, [visible, activeMode, isPlaying, isVoiceOn, sceneIndex, speakScene, stopSpeech]);

  useEffect(() => {
    if (!visible || activeMode !== 'video' || !isPlaying) return undefined;
    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        const curIdx = getSceneIndexForTime(prev);
        const curSceneEnd = getSceneStartTime(curIdx) + TUTORIAL_SCENES[curIdx].duration;
        const nextVal = +(prev + 0.2).toFixed(1);

        if (
          isVoiceOn &&
          speechActiveRef.current &&
          nextVal >= curSceneEnd - 0.22 &&
          holdCounterRef.current < 25
        ) {
          holdCounterRef.current += 1;
          return prev;
        }

        if (nextVal >= TOTAL_SECONDS) {
          setIsPlaying(false);
          return TOTAL_SECONDS;
        }
        return nextVal;
      });
    }, 200);
    return () => window.clearInterval(timer);
  }, [visible, activeMode, isPlaying, isVoiceOn]);

  useEffect(() => {
    if (!visible) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        stopSpeech();
        onClose?.();
      } else if (e.key === ' ' && activeMode === 'video') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.key.toLowerCase() === 'm' && activeMode === 'video') {
        setIsVoiceOn((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [visible, activeMode, onClose, stopSpeech]);

  if (!visible) return null;

  const sceneStart = getSceneStartTime(sceneIndex);
  const currentScene = TUTORIAL_SCENES[sceneIndex];
  const sceneProgress = Math.min(1, Math.max(0, (elapsed - sceneStart) / currentScene.duration));
  const progressPct = (elapsed / TOTAL_SECONDS) * 100;

  const handleTogglePlay = () => {
    if (elapsed >= TOTAL_SECONDS) {
      lastSpokenSceneRef.current = -1;
      setElapsed(0);
      setIsPlaying(true);
    } else if (isPlaying) {
      stopSpeech();
      setIsPlaying(false);
    } else {
      lastSpokenSceneRef.current = -1;
      setIsPlaying(true);
    }
  };

  const handleRestart = () => {
    stopSpeech();
    lastSpokenSceneRef.current = -1;
    holdCounterRef.current = 0;
    setElapsed(0);
    setIsPlaying(true);
  };

  const handleJumpScene = (index) => {
    const safeIdx = Math.max(0, Math.min(TUTORIAL_SCENES.length - 1, index));
    stopSpeech();
    lastSpokenSceneRef.current = -1;
    holdCounterRef.current = 0;
    setElapsed(getSceneStartTime(safeIdx));
    setIsPlaying(true);
  };

  const handleScrub = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const nextSec = +(ratio * TOTAL_SECONDS).toFixed(1);
    stopSpeech();
    lastSpokenSceneRef.current = -1;
    holdCounterRef.current = 0;
    setElapsed(nextSec);
  };

  const handleToggleVoice = () => {
    setIsVoiceOn((prev) => {
      const next = !prev;
      if (!next) {
        stopSpeech();
      } else {
        lastSpokenSceneRef.current = -1;
      }
      return next;
    });
  };

  const handleCopyFullScript = async () => {
    try {
      await navigator.clipboard?.writeText(buildFullScriptPlainText());
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2200);
    } catch {
      // ignore
    }
  };

  const handlePrintScript = () => {
    printHtmlViaIframe(buildFullScriptPrintHtml());
  };

  const handleCloseModal = () => {
    stopSpeech();
    onClose?.();
  };

  // Animasi ketikan teks halus
  const typedJenis = 'Permohonan Kunjungan Industri'.slice(
    0,
    Math.min(29, Math.ceil(sceneProgress * 46))
  );
  const typedInstansi = 'PT Telkom Akses Purwokerto'.slice(
    0,
    Math.min(26, Math.max(0, Math.ceil((sceneProgress - 0.2) * 44)))
  );
  const typedResi = 'GURU-20261208-K4M9'.slice(0, Math.min(18, Math.ceil(sceneProgress * 44)));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Interaktif & Naskah Video SMK Telkom Purwokerto"
      onClick={handleCloseModal}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] bg-[#111215] text-white rounded-2xl border border-white/10 overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar Modal */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#16181D] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#CD0B20] shrink-0" aria-hidden="true" />
            <p className="font-display text-xs sm:text-sm font-bold text-white truncate">
              Panduan Pengguna &amp; Skrip Video — SMK Telkom Purwokerto
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Switcher Tur Video Interaktif vs Naskah Skrip Lengkap */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-white/10 border border-white/10">
              <button
                type="button"
                onClick={() => setActiveMode('video')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  activeMode === 'video'
                    ? 'bg-[#CD0B20] text-white shadow-xs'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Video className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tur Video (8 Langkah)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setActiveMode('script');
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  activeMode === 'script'
                    ? 'bg-white text-zinc-950 shadow-xs'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <ScrollText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Naskah Skrip Video</span>
              </button>
            </div>

            {activeMode === 'video' && (
              <button
                type="button"
                onClick={handleToggleVoice}
                aria-label={isVoiceOn ? 'Matikan narasi suara' : 'Aktifkan narasi suara'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                  isVoiceOn
                    ? 'bg-[#CD0B20]/20 text-red-100 border-[#CD0B20]/50 hover:bg-[#CD0B20]/30'
                    : 'bg-white/5 text-zinc-400 border-white/10 hover:text-white'
                }`}
              >
                {isVoiceOn ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#FF5A6B] shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">{voiceModeLabel}</span>
                    {isSpeaking && isPlaying && (
                      <span className="inline-flex items-end gap-[2px] h-2.5 ml-0.5" aria-hidden="true">
                        <span className="w-[2px] h-2 bg-[#FF5A6B] rounded-full animate-pulse" />
                        <span className="w-[2px] h-2.5 bg-white rounded-full animate-bounce" />
                        <span className="w-[2px] h-1.5 bg-[#FF5A6B] rounded-full animate-pulse" />
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">Suara Mati</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="Tutup panduan pengguna"
              className="w-8 h-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ============================================================
            MODE 1: TUR VIDEO INTERAKTIF DENGAN KURSOR & SOROTAN VISUAL
           ============================================================ */}
        {activeMode === 'video' ? (
          <>
            <div className="relative aspect-[16/9] max-h-[64vh] bg-gradient-to-br from-[#16171C] via-[#101115] to-[#1D0D10] overflow-hidden flex flex-col justify-between p-4 sm:p-6">
              {/* Grid halus latar */}
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.06]"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
                  backgroundSize: '36px 36px',
                }}
                aria-hidden="true"
              />

              {/* Animated Visual Cursor & Spotlight Ring */}
              <AnimatedGuideCursor
                start={currentScene.cursorStart}
                target={currentScene.cursorTarget}
                progress={sceneProgress}
                label={currentScene.callout}
              />

              {/* Header Scene */}
              <div className="relative z-20 flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/10 text-[11px] font-semibold text-white min-w-0">
                  <span className="text-[#FFE082] font-mono shrink-0">
                    LANGKAH {currentScene.step} / 08
                  </span>
                  <span className="text-white/35 shrink-0">•</span>
                  <span className="truncate">{currentScene.title}</span>
                </div>

                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 border bg-emerald-500/15 text-emerald-200 border-emerald-400/30">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  {currentScene.audience}
                </span>
              </div>

              {/* Stage Mockup 8 Babak */}
              <div className="relative z-10 flex-1 flex items-center justify-center my-2 sm:my-3">
                {/* STEP 01: BERANDA & PORTAL PUBLIK */}
                {sceneIndex === 0 && (
                  <div className="w-full max-w-2xl rounded-xl overflow-hidden border border-white/15 shadow-2xl bg-gradient-to-br from-[#CD0B20] via-[#B4091B] to-[#7D0613] p-5 sm:p-6 text-center space-y-4">
                    <div className="flex items-center justify-between text-[10px] text-white/80 border-b border-white/15 pb-2">
                      <span className="font-bold tracking-wide">SMK TELKOM PURWOKERTO</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white font-semibold">
                        Portal Layanan Terpadu
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">
                        Kelola Persuratan <span className="text-[#FFE082]">Tertib &amp; Transparan</span>
                      </p>
                      <p className="text-[11px] sm:text-xs text-red-100/90 max-w-md mx-auto">
                        Masyarakat umum, siswa, alumni, dan tamu instansi dapat langsung mengajukan &amp; melacak surat tanpa akun.
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-3 pt-1">
                      <span className="px-4 py-2 rounded-full bg-white/15 border border-white/35 text-[11px] font-semibold text-white/90">
                        Lihat Panduan
                      </span>
                      <span
                        className={`inline-flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full bg-white text-[#CD0B20] text-xs font-bold shadow-xl transition-all duration-300 ${
                          sceneProgress > 0.45 ? 'scale-105 ring-4 ring-[#FFE082]' : ''
                        }`}
                      >
                        <span>MULAI SEKARANG</span>
                        <span className="w-6 h-6 rounded-full bg-[#CD0B20] text-white flex items-center justify-center">
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </span>
                    </div>
                  </div>
                )}

                {/* STEP 02: PENGAJUAN SURAT ONLINE */}
                {sceneIndex === 1 && (
                  <div className="w-full max-w-xl bg-white text-zinc-900 rounded-xl shadow-2xl border border-zinc-200 overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#FAFAFB] border-b border-zinc-200 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900">
                        <FileText className="w-3.5 h-3.5 text-[#CD0B20]" />
                        Formulir Pengajuan Surat Online
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        Tanpa Login
                      </span>
                    </div>
                    <div className="p-4 space-y-2.5 text-xs">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <p className="text-[10px] font-semibold text-zinc-500 mb-1">Jenis Layanan *</p>
                          <div className="px-2.5 py-1.5 rounded-lg border-2 border-[#CD0B20] bg-red-50/30 font-medium min-h-[30px] truncate">
                            {typedJenis || 'Ketik keperluan...'}
                          </div>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold text-zinc-500 mb-1">Unit Tujuan *</p>
                          <div className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 font-medium">
                            Humas / HUM
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <p className="text-[10px] font-semibold text-zinc-500 mb-1">Asal Instansi *</p>
                          <div className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 min-h-[30px] truncate">
                            {typedInstansi || 'Nama instansi...'}
                          </div>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold text-zinc-500 mb-1">Kontak WA (Privat) *</p>
                          <div className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/40 font-mono text-[11px]">
                            0812-2701-XXXX
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] text-emerald-700 font-medium inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Data pribadi aman &amp; privat
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                            sceneProgress > 0.55
                              ? 'bg-emerald-600 text-white ring-4 ring-emerald-200'
                              : 'bg-[#CD0B20] text-white'
                          }`}
                        >
                          <Send className="w-3 h-3" />
                          <span>{sceneProgress > 0.55 ? 'Terkirim & Resi Terbit ✓' : 'Kirim Permohonan'}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 03: LACAK RESI GURU & TAMU + BUKTI RESI QR */}
                {sceneIndex === 2 && (
                  <div className="w-full max-w-xl bg-white text-zinc-900 rounded-xl shadow-2xl border border-zinc-200 p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 px-3 py-1.5 rounded-lg border-2 border-[#CD0B20] bg-zinc-50 flex items-center gap-2 font-mono text-xs font-bold">
                        <Search className="w-3.5 h-3.5 text-[#CD0B20] shrink-0" />
                        <span>{typedResi || 'TAMU-... / GURU-...'}</span>
                      </div>
                      <span
                        className={`px-3 py-1.5 rounded-lg bg-[#CD0B20] text-white text-xs font-semibold shrink-0 ${
                          sceneProgress > 0.45 ? 'ring-4 ring-amber-300' : ''
                        }`}
                      >
                        Cek Status
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      {[
                        { label: '1. Diajukan', at: 0.25 },
                        { label: '2. Diproses TU', at: 0.45 },
                        { label: '3. Nomor Terbit', at: 0.62 },
                        { label: '4. Disetujui ✓', at: 0.76 },
                      ].map((st) => {
                        const reached = sceneProgress >= st.at;
                        return (
                          <div
                            key={st.label}
                            className={`py-2 px-1.5 rounded-lg border text-[10px] font-bold transition-all ${
                              reached
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : 'bg-zinc-50 border-zinc-200 text-zinc-400'
                            }`}
                          >
                            {st.label}
                          </div>
                        );
                      })}
                    </div>

                    <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 text-white text-[10px] font-semibold shrink-0">
                          <UserCheck className="w-3 h-3" /> Guru &amp; Tamu
                        </span>
                        <span className="font-mono font-bold text-emerald-700 truncate">
                          SMKTEL.018/KUR/DOY/KR.00/12/2026
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 border border-red-200 text-[#CD0B20] font-semibold text-[10px] shrink-0">
                        <Printer className="w-3 h-3" /> Bukti Resi QR
                      </span>
                    </div>
                  </div>
                )}

                {/* STEP 04: BOOKING FASILITAS ANTI-BENTROK */}
                {sceneIndex === 3 && (
                  <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                    <div className="sm:col-span-5 bg-white text-zinc-900 rounded-xl border border-zinc-200 p-3.5 space-y-2 shadow-xl">
                      <p className="text-[11px] font-bold flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-[#CD0B20]" />
                        Jadwal Ruang Terisi
                      </p>
                      <div className="p-2 rounded-lg bg-zinc-50 border border-zinc-200 text-[10px] space-y-0.5">
                        <div className="flex justify-between font-bold">
                          <span>Aula Serbaguna</span>
                          <span className="text-emerald-700">Disetujui</span>
                        </div>
                        <p className="font-mono text-zinc-500">12 Des · 13:00–16:00</p>
                      </div>
                      <div className="p-2 rounded-lg bg-zinc-50 border border-zinc-200 text-[10px] space-y-0.5">
                        <div className="flex justify-between font-bold">
                          <span>Lab Komputer 1</span>
                          <span className="text-emerald-700">Disetujui</span>
                        </div>
                        <p className="font-mono text-zinc-500">13 Des · 08:00–11:00</p>
                      </div>
                    </div>
                    <div className="sm:col-span-7 bg-white text-zinc-900 rounded-xl border border-zinc-200 p-3.5 space-y-2.5 shadow-xl">
                      <p className="text-[11px] font-bold">Cek Ketersediaan Otomatis</p>
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="p-2 rounded-lg bg-zinc-50 border border-zinc-200">
                          <p className="text-[9px] text-zinc-400">Fasilitas</p>
                          <p className="font-semibold">Aula Serbaguna</p>
                        </div>
                        <div className="p-2 rounded-lg bg-zinc-50 border border-zinc-200">
                          <p className="text-[9px] text-zinc-400">Tanggal Dipilih</p>
                          <p className="font-mono font-semibold">
                            {sceneProgress < 0.45 ? '12 Des · 14:00' : '15 Des · 09:00'}
                          </p>
                        </div>
                      </div>
                      <div
                        className={`p-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-2 transition-all ${
                          sceneProgress < 0.45
                            ? 'bg-amber-50 border-amber-300 text-amber-900'
                            : 'bg-emerald-50 border-emerald-300 text-emerald-800 ring-2 ring-emerald-200'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {sceneProgress < 0.45
                            ? 'Jadwal bentrok! Silakan geser tanggal/jam.'
                            : 'Slot 15 Des 09:00–12:00 TERSEDIA & Aman Diajukan ✓'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 05: FIREBASE CLOUD LOGIN & REAL-TIME SIDEBAR BADGES */}
                {sceneIndex === 4 && (
                  <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                    <div className="sm:col-span-5 bg-white text-zinc-900 rounded-xl border border-zinc-200 p-3.5 flex flex-col justify-between shadow-xl">
                      <div className="space-y-2">
                        <p className="text-xs font-bold">Login Akun Firebase Cloud</p>
                        <div className="p-2.5 rounded-lg border-2 border-[#CD0B20] bg-red-50/40 text-center text-[11px] font-bold text-zinc-900">
                          Masuk dengan Akun Google
                        </div>
                        <p className="text-[10px] text-zinc-500">
                          Tersinkron real-time di HP, tablet, &amp; komputer kantor.
                        </p>
                      </div>
                      <div className="pt-2 text-[10px] font-semibold text-emerald-700 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" /> Security Rules Aktif
                      </div>
                    </div>
                    <div className="sm:col-span-7 bg-white text-zinc-900 rounded-xl border border-zinc-200 p-3.5 space-y-2 shadow-xl">
                      <p className="text-xs font-bold flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-[#CD0B20]" />
                        Notifikasi Sidebar Real-Time
                      </p>
                      {[
                        { label: 'Meja Kepala Sekolah', count: 2, highlight: true },
                        { label: 'Disposisi Pimpinan', count: 4, highlight: true },
                        { label: 'Layanan Tamu & Guru', count: 3, highlight: false },
                        { label: 'Sertifikat Guru & TPA', count: 1, highlight: false },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className={`px-3 py-1.5 rounded-lg border flex items-center justify-between text-[11px] ${
                            item.highlight && sceneProgress > 0.45
                              ? 'bg-red-50 border-red-200 font-bold text-[#CD0B20]'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                          }`}
                        >
                          <span>{item.label}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#CD0B20] text-white font-mono text-[10px] font-bold">
                            {item.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 06: ALUR DISPOSISI PIMPINAN */}
                {sceneIndex === 5 && (
                  <div className="w-full max-w-2xl bg-white text-zinc-900 rounded-xl border border-zinc-200 p-4 space-y-3 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <FileCheck2 className="w-4 h-4 text-[#CD0B20]" />
                        Alur Disposisi Digital Terpadu
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">AM.004/HUM/SMKTEL/12/2026</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 text-[11px]">
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                        <p className="text-[10px] font-bold text-emerald-800 uppercase">1. Kepala Sekolah</p>
                        <p className="font-semibold text-zinc-900">ACC &amp; Instruksi</p>
                        <p className="text-[10px] text-zinc-600">“Segera jadwalkan tim Humas.”</p>
                      </div>
                      <div
                        className={`p-2.5 rounded-xl border space-y-1 transition-all ${
                          sceneProgress > 0.45
                            ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-200'
                            : 'bg-zinc-50 border-zinc-200'
                        }`}
                      >
                        <p className="text-[10px] font-bold text-amber-800 uppercase">2. Waka / Ka. TU</p>
                        <p className="font-semibold text-zinc-900">Tunjuk Pelaksana</p>
                        <p className="text-[10px] text-zinc-600">Menugaskan 2 guru/staf unit</p>
                      </div>
                      <div
                        className={`p-2.5 rounded-xl border space-y-1 transition-all ${
                          sceneProgress > 0.72
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-400'
                        }`}
                      >
                        <p className="text-[10px] font-bold uppercase">3. Staf Pelaksana</p>
                        <p className="font-semibold">Tindak Lanjut Selesai</p>
                        <p className="text-[10px]">Status &amp; laporan terupdate</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 07: EXPORT LAPORAN PDF & EXCEL CSV */}
                {sceneIndex === 6 && (
                  <div className="w-full max-w-2xl bg-white text-zinc-900 rounded-xl border border-zinc-200 p-4 space-y-3 shadow-2xl">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-100">
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="px-2.5 py-1.5 rounded-lg bg-zinc-50 border border-zinc-300 font-semibold">
                          Bulan: Desember 2026
                        </span>
                        <span className="px-2.5 py-1.5 rounded-lg bg-zinc-50 border border-zinc-300 font-semibold">
                          Unit: Semua Unit
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-bold">
                          <FileSpreadsheet className="w-3.5 h-3.5" /> Excel (CSV)
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#CD0B20] text-white text-[11px] font-bold transition-all ${
                            sceneProgress > 0.5 ? 'ring-4 ring-amber-300' : ''
                          }`}
                        >
                          <Printer className="w-3.5 h-3.5" /> Export PDF
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                      {['Agenda Surat Masuk', 'Agenda Surat Keluar', 'Rekap Lembar Disposisi'].map((mod) => (
                        <div key={mod} className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200">
                          <Inbox className="w-3.5 h-3.5 text-[#CD0B20] mb-1" />
                          <p className="font-bold text-zinc-900">{mod}</p>
                          <p className="text-[10px] text-zinc-500">Filter bulan &amp; unit siap unduh</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 08: CETAK KOP SEKOLAH + NOMOR OTOMATIS + TTD & QR */}
                {sceneIndex === 7 && (
                  <div className="w-full max-w-lg bg-white text-zinc-900 rounded-xl border border-zinc-200 p-4 shadow-2xl space-y-2.5">
                    <div className="border-b-2 border-zinc-900 pb-2 text-center">
                      <p className="text-[9px] font-bold tracking-widest text-zinc-500">
                        YAYASAN PENDIDIKAN TELKOM
                      </p>
                      <p className="font-display text-sm font-extrabold text-[#CD0B20]">
                        SMK TELKOM PURWOKERTO
                      </p>
                      <p className="text-[9px] text-zinc-500">
                        Jl. D.I. Panjaitan No. 128, Purwokerto · Akreditasi A
                      </p>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono bg-zinc-50 p-2 rounded-lg border border-zinc-200">
                      <span>Nomor: <strong>SMKTEL.021/HUM/DOY/HM.00/12/2026</strong></span>
                      <span className="text-emerald-700 font-bold">SIAP PRINT</span>
                    </div>
                    <div className="flex items-end justify-between pt-2">
                      <div className="flex items-center gap-2 p-2 rounded-lg border border-zinc-200 bg-zinc-50">
                        <QrCode className="w-10 h-10 text-zinc-900" />
                        <div className="text-[9px] leading-tight text-zinc-600">
                          <p className="font-bold text-zinc-900">QR Verifikasi</p>
                          <p>Keaslian dokumen</p>
                          <p>tercatat resmi</p>
                        </div>
                      </div>
                      <div className="text-right text-[10px]">
                        <p className="text-zinc-500">Kepala SMK Telkom Purwokerto</p>
                        <p className="inline-block my-1 px-2 py-0.5 rounded border border-dashed border-[#CD0B20] text-[#CD0B20] text-[9px] font-bold">
                          E-SIGN TERVERIFIKASI
                        </p>
                        <p className="font-bold underline">{KOP_SEKOLAH.kepalaSekolah}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Subtitle Bawah Ramah */}
              <div className="relative z-20 text-center max-w-2xl mx-auto">
                <p className="px-3.5 py-2 rounded-xl bg-black/75 border border-white/10 text-[11px] sm:text-[13px] text-zinc-100 leading-relaxed">
                  {currentScene.caption}
                </p>
              </div>
            </div>

            {/* Kontrol Pemutar Video */}
            <div className="px-4 sm:px-5 py-3.5 bg-[#16181D] border-t border-white/10 space-y-3 shrink-0">
              <div
                role="slider"
                tabIndex={0}
                aria-label="Progress panduan video"
                aria-valuemin={0}
                aria-valuemax={Math.round(TOTAL_SECONDS)}
                aria-valuenow={Math.round(elapsed)}
                onClick={handleScrub}
                className="w-full h-2 rounded-full bg-white/15 cursor-pointer overflow-hidden"
              >
                <div
                  className="h-full bg-[#CD0B20] transition-all duration-100"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleJumpScene(sceneIndex - 1)}
                    disabled={sceneIndex === 0}
                    aria-label="Langkah sebelumnya"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 disabled:opacity-35 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#CD0B20] hover:bg-[#A8091A] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Jeda</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{elapsed >= TOTAL_SECONDS ? 'Putar Ulang' : 'Putar'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleJumpScene(sceneIndex + 1)}
                    disabled={sceneIndex === TUTORIAL_SCENES.length - 1}
                    aria-label="Langkah berikutnya"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 disabled:opacity-35 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleRestart}
                    aria-label="Ulangi dari awal"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  <span className="ml-1 font-mono text-[11px] text-zinc-400 tabular-nums">
                    {formatClock(elapsed)} / {formatClock(TOTAL_SECONDS)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {TUTORIAL_SCENES.map((scene, idx) => (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => handleJumpScene(idx)}
                      title={`${scene.step}. ${scene.title}`}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                        idx === sceneIndex
                          ? 'bg-white text-zinc-950 font-bold'
                          : 'bg-white/10 text-zinc-300 hover:bg-white/20'
                      }`}
                    >
                      {scene.step}
                    </button>
                  ))}

                  {onStartNow && (
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeech();
                        onClose?.();
                        onStartNow();
                      }}
                      className="ml-1 px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                    >
                      Mulai Sekarang →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          /* ============================================================
             MODE 2: NASKAH SKRIP VIDEO LENGKAP (SIAP REKAM / CETAK PDF)
             ============================================================ */
          <div className="flex-1 overflow-y-auto bg-[#F5F6F8] text-zinc-900 p-4 sm:p-6 space-y-5">
            <div className="bg-white rounded-2xl border border-zinc-200/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-zinc-950">
                  Naskah Video Panduan Lengkap (8 Langkah · {formatClock(TOTAL_SECONDS)})
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  Disusun dengan gaya narasi suara lembut, ramah, dan jelas beserta arahan gerakan kursor &amp; sorotan visual spesifik untuk masyarakat umum.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyFullScript}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-800 transition-colors"
                >
                  {copiedScript ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Naskah Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Seluruh Skrip</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handlePrintScript}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#CD0B20] hover:bg-[#A8091A] text-xs font-semibold text-white transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak / PDF Skrip</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {TUTORIAL_SCENES.map((scene, idx) => (
                <article
                  key={scene.id}
                  className="bg-white rounded-2xl border border-zinc-200/90 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-red-50 text-[#CD0B20] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                        {scene.step}
                      </span>
                      <div>
                        <h4 className="font-display text-sm font-bold text-zinc-950">
                          {scene.title}
                        </h4>
                        <p className="text-[11px] text-zinc-500">
                          Sasaran: <strong>{scene.audience}</strong> · Durasi {scene.duration} detik
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveMode('video');
                        handleJumpScene(idx);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-red-50 text-zinc-700 hover:text-[#CD0B20] text-xs font-semibold transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Putar Langkah Ini</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/70 space-y-1">
                      <p className="font-bold text-amber-950 flex items-center gap-1.5">
                        <MousePointer2 className="w-3.5 h-3.5 text-[#CD0B20]" />
                        Arahan Kursor &amp; Sorotan Visual
                      </p>
                      <p className="font-semibold text-zinc-900">Callout: “{scene.callout}”</p>
                      <p className="text-zinc-700 leading-relaxed">{scene.visualDirection}</p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1">
                      <p className="font-bold text-zinc-900 flex items-center gap-1.5">
                        <Volume2 className="w-3.5 h-3.5 text-[#CD0B20]" />
                        Narasi Suara (Lembut &amp; Ramah)
                      </p>
                      <p className="text-zinc-700 italic leading-relaxed">“{scene.narration}”</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
