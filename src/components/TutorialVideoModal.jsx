import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileCheck2,
  GraduationCap,
  Inbox,
  KeyRound,
  Pause,
  Play,
  Printer,
  QrCode,
  RotateCcw,
  ScrollText,
  Search,
  Send,
  ShieldCheck,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { KOP_SEKOLAH, escapeHtml, printHtmlViaIframe } from '../utils/exportAndPrint';

const VIDEO_SCENES = [
  {
    id: 'scene-1-portal',
    step: '01',
    shortLabel: 'Jalur Masuk',
    topicTag: 'Halaman Utama Portal',
    title: 'Pilih Jalur: Layanan Tamu atau Login NIP',
    duration: 26.6,
    audioUrl: '/audio/panduan/panduan-01.mp3',
    subtitle:
      'Selamat datang di Portal Administrasi Persuratan SMK Telkom Purwokerto. Siswa, alumni, mahasiswa, atau tamu cukup klik Layanan Tamu tanpa akun. Guru, Waka, Kepala Sekolah, dan Petugas Administrasi masuk memakai NIP resmi.',
    who: 'Tamu / Siswa / Alumni / Mahasiswa (tanpa login) · Pegawai Sekolah (login NIP).',
    how: 'Klik "Layanan Tamu / Umum" untuk publik, atau "Login Internal NIP" untuk pegawai SMK Telkom Purwokerto.',
    result: 'Setiap pengguna langsung masuk ke ruang kerja yang sesuai tanpa halaman yang rumit.',
  },
  {
    id: 'scene-2-ajukan',
    step: '02',
    shortLabel: 'Ajukan Surat',
    topicTag: 'Surat Publik & Pengajuan Guru',
    title: 'Ajukan Surat Lebih Praktis dari Portal atau Dashboard',
    duration: 22.8,
    audioUrl: '/audio/panduan/panduan-02.mp3',
    subtitle:
      'Mengajukan surat kini jauh lebih praktis. Pilih jenis layanan yang dibutuhkan, lengkapi formulir dan lampiran jika ada, lalu kirim. Guru dan karyawan juga bisa mengajukan Surat Tugas, Pengantar Lomba, maupun Dispen Siswa langsung di dashboard.',
    who: 'Tamu eksternal, siswa/alumni, mahasiswa, serta Bapak/Ibu Guru dan karyawan.',
    how: 'Pilih jenis layanan, isi tanggal & keperluan, unggah lampiran jika ada, lalu klik Kirim.',
    result: 'Pengajuan langsung masuk real-time ke sistem dan kode resi otomatis langsung terbit.',
  },
  {
    id: 'scene-3-resi',
    step: '03',
    shortLabel: 'Lacak Resi',
    topicTag: 'Pantau Progres Real-Time',
    title: 'Lacak Kode Resi & Cetak Bukti Ber-QR',
    duration: 19.3,
    audioUrl: '/audio/panduan/panduan-03.mp3',
    subtitle:
      'Setelah permohonan terkirim, sistem langsung menerbitkan kode resi otomatis. Anda bisa memantau statusnya kapan saja secara langsung, mulai dari diajukan, diproses tata usaha, hingga disetujui dan siap diambil atau dicetak.',
    who: 'Semua pemohon surat (tamu, siswa, mahasiswa, maupun guru) dari perangkat mana saja.',
    how: 'Ketik kode resi di kolom Lacak Resi lalu tekan Cek Status.',
    result: 'Status terbaru dan nomor surat resmi tampil transparan lengkap dengan tombol Cetak Bukti QR.',
  },
  {
    id: 'scene-4-superadmin',
    step: '04',
    shortLabel: 'Petugas Admin',
    topicTag: 'Pusat Kendali Tata Usaha',
    title: 'Semua Kiriman Terkumpul Rapi di Petugas Administrasi',
    duration: 22.8,
    audioUrl: '/audio/panduan/panduan-04.mp3',
    subtitle:
      'Seluruh pengajuan dari tamu, siswa, mahasiswa, maupun guru otomatis terkumpul rapi di dashboard Petugas Administrasi. Petugas dapat memeriksa, mengedit jika perlu, menerbitkan nomor surat resmi otomatis, serta mencetak dokumen PDF maupun Word.',
    who: 'Petugas Administrasi (staf Tata Usaha pemegang kendali penuh sistem).',
    how: 'Verifikasi berkas masuk, koreksi isian jika perlu, terbitkan nomor surat otomatis, lalu cetak PDF atau unduh Word.',
    result: 'Tidak ada permohonan yang terlewat karena semua saluran terkumpul rapi dalam satu dashboard real-time.',
  },
  {
    id: 'scene-5-kepsek-siswa',
    step: '05',
    shortLabel: 'Disposisi & Siswa',
    topicTag: 'Disposisi, Rekap & Data Siswa',
    title: 'Disposisi Cepat, Rekap Permanen & 1.003 Data Siswa',
    duration: 18.5,
    audioUrl: '/audio/panduan/panduan-05.mp3',
    subtitle:
      'Kepala Sekolah dapat memberikan disposisi cepat langsung dari meja pimpinan. Seluruh arsip tersimpan permanen di menu Rekapitulasi, dan data lebih dari seribu peserta didik tersinkron otomatis untuk seluruh guru dan petugas administrasi.',
    who: 'Kepala Sekolah (Meja Disposisi), seluruh Guru/Waka, serta Petugas Administrasi.',
    how: 'Kepala Sekolah ACC disposisi 1 klik. Semua arsip terekam permanen di Rekapitulasi, dan direktori siswa bisa dicari atau diperbarui via Upload CSV.',
    result: 'Disposisi berjalan cepat, arsip aman di cloud permanen, dan data siswa selalu siap pakai.',
  },
];

const DEFAULT_TOTAL_VIDEO_SECONDS = VIDEO_SCENES.reduce((sum, s) => sum + s.duration, 0);
const PLAYBACK_SPEEDS = [0.75, 1, 1.25];

function formatClock(sec) {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildFullGuidePlainText() {
  const header = [
    'PANDUAN VIDEO PENGGUNAAN SISTEM ADMINISTRASI PERSURATAN',
    'SMK TELKOM PURWOKERTO',
    `Total Durasi Video: ${formatClock(DEFAULT_TOTAL_VIDEO_SECONDS)} (5 Tahap Utama + Dubbing Suara)`,
    '====================================================================',
    '',
  ].join('\n');

  const body = VIDEO_SCENES.map(
    (s) =>
      `TAHAP ${s.step} — ${s.title}\n` +
      `• Ringkas : ${s.subtitle}\n` +
      `• Siapa   : ${s.who}\n` +
      `• Caranya : ${s.how}\n` +
      `• Hasil   : ${s.result}\n`
  ).join('\n--------------------------------------------------------------------\n\n');

  return `${header}${body}`;
}

function buildFullGuidePrintHtml() {
  const rows = VIDEO_SCENES.map(
    (s) => `
      <tr>
        <td style="width:9%;text-align:center;font-weight:700;color:#CD0B20;">${escapeHtml(s.step)}</td>
        <td style="width:27%;"><strong>${escapeHtml(s.title)}</strong><br/><span style="font-size:8.5pt;color:#52525b;">${escapeHtml(s.topicTag)}</span></td>
        <td style="width:22%;">${escapeHtml(s.who)}</td>
        <td style="width:22%;">${escapeHtml(s.how)}</td>
        <td style="width:20%;">${escapeHtml(s.result)}</td>
      </tr>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Panduan Sistem Persuratan — SMK Telkom Purwokerto</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #18181b; font-size: 9.5pt; margin: 0; }
    h1 { font-size: 14pt; margin: 0; color: #CD0B20; }
    .sub { font-size: 9pt; color: #52525b; margin: 4px 0 14px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #d4d4d8; padding: 9px 10px; vertical-align: top; text-align: left; line-height: 1.5; }
    th { background: #f4f4f5; font-size: 8.5pt; text-transform: uppercase; letter-spacing: 0.04em; }
  </style>
</head>
<body>
  <h1>PANDUAN SINGKAT PENGGUNAAN — ${escapeHtml(KOP_SEKOLAH.namaSekolah)}</h1>
  <p class="sub">Alur Lengkap Layanan Tamu, Pengajuan Guru, Pusat Kendali Petugas Administrasi, Disposisi Kepala Sekolah &amp; Data Siswa</p>
  <table>
    <thead>
      <tr>
        <th>Tahap</th>
        <th>Topik</th>
        <th>Siapa</th>
        <th>Caranya</th>
        <th>Hasilnya</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
}

/**
 * Animasi panggung video berbasis GPU CSS murni (100% mulus 60-120fps, tanpa jitter React).
 * Saat video dijeda, animationPlayState otomatis ikut berhenti di posisi terakhir.
 */
function AnimatedVideoStage({ sceneIndex, isPlaying }) {
  const playState = isPlaying ? 'running' : 'paused';
  const pop = (delayMs) => ({
    animation: `videoCardPop 480ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms both`,
    animationPlayState: playState,
  });

  return (
    <div
      key={sceneIndex}
      className="w-full max-w-2xl mx-auto"
      style={{
        animation: 'videoSceneIn 420ms cubic-bezier(0.22, 1, 0.36, 1) both',
        animationPlayState: playState,
      }}
    >
      {/* SCENE 01: DUA JALUR MASUK */}
      {sceneIndex === 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            style={pop(120)}
            className="rounded-xl border-2 border-[#CD0B20]/35 bg-white p-5 shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#CD0B20]">
                Jalur Publik · Tanpa Login
              </span>
              <Send className="w-4 h-4 text-[#CD0B20]" />
            </div>
            <p className="font-display text-lg font-bold text-zinc-950 mt-2.5">
              Layanan Tamu / Umum
            </p>
            <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">
              Untuk siswa, alumni, orang tua, dan instansi luar yang ingin mengirim surat atau booking fasilitas.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#CD0B20] text-white text-xs font-semibold">
              <span>Buka Layanan Tamu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>

          <div
            style={pop(320)}
            className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                Jalur Internal · NIP Resmi
              </span>
              <KeyRound className="w-4 h-4 text-zinc-600" />
            </div>
            <p className="font-display text-lg font-bold text-zinc-950 mt-2.5">
              Dashboard Pegawai &amp; Guru
            </p>
            <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">
              Petugas Administrasi TU, Kepala Sekolah, Waka, dan seluruh Guru masuk sesuai hak akses masing-masing.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 bg-zinc-50 text-zinc-800 text-xs font-semibold">
              <span>Masuk dengan NIP</span>
              <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
            </div>
          </div>
        </div>
      )}

      {/* SCENE 02: FORMULIR SURAT & BOOKING RUANG */}
      {sceneIndex === 1 && (
        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div style={pop(100)} className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/90 space-y-1">
              <span className="font-mono text-[11px] font-bold text-zinc-400">LANGKAH 1</span>
              <p className="font-bold text-zinc-900">Pilih Jenis Layanan</p>
              <p className="text-zinc-500 leading-relaxed">Surat Tugas, Keterangan Aktif, atau Peminjaman Ruang.</p>
            </div>

            <div style={pop(360)} className="p-3.5 rounded-xl bg-emerald-50/75 border border-emerald-200 space-y-1">
              <span className="font-mono text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                <CalendarDays className="w-3.5 h-3.5" /> CEK OTOMATIS
              </span>
              <p className="font-bold text-emerald-950">Jadwal Ruang Tersedia</p>
              <p className="text-emerald-800/80 leading-relaxed">Aula · 09:00–11:00 bebas bentrok jadwal.</p>
            </div>

            <div style={pop(640)} className="p-3.5 rounded-xl bg-red-50/60 border border-red-200 space-y-1">
              <span className="font-mono text-[11px] font-bold text-[#CD0B20]">RESI TERBIT</span>
              <p className="font-mono font-bold text-zinc-950">TAMU-20261208-A4K</p>
              <p className="text-zinc-600 leading-relaxed">Lampiran hingga 10 MB langsung terkirim ke TU.</p>
            </div>
          </div>

          <div
            style={pop(860)}
            className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-100 text-xs"
          >
            <span className="text-zinc-500">Mendukung format PDF, Word (.docx), dan gambar</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              <span>Tercatat Real-Time di Petugas Administrasi</span>
            </span>
          </div>
        </div>
      )}

      {/* SCENE 03: LACAK KODE RESI & QR */}
      {sceneIndex === 2 && (
        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm space-y-4">
          <div style={pop(100)} className="flex flex-wrap items-center gap-2.5">
            <div className="flex-1 min-w-[200px] h-10 px-3.5 rounded-xl border border-zinc-300 bg-zinc-50 flex items-center gap-2 font-mono text-xs sm:text-sm font-bold text-zinc-900">
              <Search className="w-4 h-4 text-[#CD0B20] shrink-0" />
              <span>GURU-20261208-K4M9</span>
            </div>
            <span className="h-10 px-4 rounded-xl bg-[#CD0B20] text-white text-xs font-semibold inline-flex items-center">
              Status Ditemukan
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
            {[
              { label: '1. Diajukan', delay: 280 },
              { label: '2. Diproses TU', delay: 480 },
              { label: '3. Nomor Terbit', delay: 680 },
              { label: '4. Selesai', delay: 880 },
            ].map((stage) => (
              <div
                key={stage.label}
                style={pop(stage.delay)}
                className="py-2.5 px-2 rounded-xl border border-emerald-200 bg-emerald-50/75 text-emerald-800 font-semibold flex items-center justify-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{stage.label}</span>
              </div>
            ))}
          </div>

          <div
            style={pop(1060)}
            className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-100 text-xs"
          >
            <span className="font-mono font-semibold text-zinc-800">
              No: SMKTEL.018/KUR/DOY/KR.00/12/2026
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#CD0B20] font-semibold">
              <QrCode className="w-4 h-4" />
              <span>Cetak Bukti Resi Ber-QR</span>
            </span>
          </div>
        </div>
      )}

      {/* SCENE 04: SEMUA DATA MASUK KE PETUGAS ADMINISTRASI */}
      {sceneIndex === 3 && (
        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-4 space-y-2 text-xs">
              {[
                { label: 'Layanan Tamu & Booking', delay: 120 },
                { label: 'Pengajuan Surat Guru', delay: 280 },
                { label: 'Surat Masuk, Keluar & Sertifikat', delay: 440 },
              ].map((src) => (
                <div
                  key={src.label}
                  style={pop(src.delay)}
                  className="px-3 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 font-semibold text-zinc-800 flex items-center justify-between gap-2"
                >
                  <span className="truncate">{src.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#CD0B20] shrink-0 hidden sm:block" />
                </div>
              ))}
            </div>

            {/* Animated Flow Connector */}
            <div className="sm:col-span-1 flex items-center justify-center">
              <div className="w-full h-1.5 rounded-full bg-red-100 overflow-hidden relative hidden sm:block">
                <div
                  className="absolute inset-y-0 w-1/2 rounded-full bg-[#CD0B20]"
                  style={{
                    animation: 'videoFlowBeam 1.6s linear infinite',
                    animationPlayState: playState,
                  }}
                />
              </div>
              <ArrowRight className="w-5 h-5 text-[#CD0B20] rotate-90 sm:hidden" />
            </div>

            <div
              style={pop(620)}
              className="sm:col-span-7 p-4 rounded-xl border-2 border-[#CD0B20]/35 bg-red-50/40 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-[#CD0B20]">
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span className="font-display font-bold text-base text-zinc-950">
                  Petugas Administrasi (Staf Administrasi TU)
                </span>
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Pemegang kendali penuh web: menerima semua pengajuan secara real-time, menerbitkan nomor surat, mengelola 1.003 data siswa &amp; guru, serta meneruskan surat ke Kepala Sekolah.
              </p>
              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-zinc-700">
                <span className="px-2 py-0.5 rounded-md bg-white border border-zinc-200 inline-flex items-center gap-1">
                  <Inbox className="w-3 h-3 text-[#CD0B20]" /> Agenda Surat
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white border border-zinc-200 inline-flex items-center gap-1">
                  <CalendarDays className="w-3 h-3 text-[#CD0B20]" /> Booking
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white border border-zinc-200 inline-flex items-center gap-1">
                  <GraduationCap className="w-3 h-3 text-[#CD0B20]" /> Kelola Data Siswa
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SCENE 05: KEPALA SEKOLAH DISPOSISI + DATA SISWA 1.003 */}
      {sceneIndex === 4 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div style={pop(140)} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 text-[#CD0B20] flex items-center justify-center shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-zinc-950">Kepala Sekolah</p>
                <p className="text-[11px] text-zinc-500">Khusus Disposisi &amp; Data Siswa</p>
              </div>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Fokus pada <strong>Meja Disposisi</strong> &amp; <strong>Pantau Disposisi</strong> untuk memberi ACC dan meneruskan instruksi ke Waka/Kepala TU dengan 1 klik.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <FileCheck2 className="w-4 h-4" />
              <span>ACC Disposisi + Cetak Lembar QR</span>
            </div>
          </div>

          <div style={pop(420)} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-800 flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-zinc-950">1.003 Data Siswa Resmi</p>
                <p className="text-[11px] text-zinc-500">Semua Guru · Kepala Sekolah · Petugas Administrasi</p>
              </div>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Seluruh Guru, Waka, Kepala Sekolah, dan Petugas Administrasi dapat mencari NIS 9 digit, nama lengkap, dan kelas pada 35 rombel Kelas X, XI, dan XII.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
              <CheckCircle2 className="w-4 h-4 text-[#CD0B20]" />
              <span>NIS &amp; Nama Asli TP 2026/2027</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TutorialVideoModal({ open, isOpen, onClose, onStartNow }) {
  const visible = Boolean(open ?? isOpen);

  const [activeMode, setActiveMode] = useState('video'); // 'video' | 'script'
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [voiceOn, setVoiceOn] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [totalDurationSec, setTotalDurationSec] = useState(DEFAULT_TOTAL_VIDEO_SECONDS);
  const [copiedScript, setCopiedScript] = useState(false);

  // Refs untuk update timeline 60fps & pemutar dubbing MP3 preloaded (anti putus-putus!)
  const progressFillRef = useRef(null);
  const clockRef = useRef(null);
  const sceneElapsedRef = useRef(0);
  const sceneIndexRef = useRef(0);
  const playbackRateRef = useRef(1);
  const sceneDurationsRef = useRef(VIDEO_SCENES.map((s) => s.duration));
  const audioPoolRef = useRef([]);
  const advanceTimeoutRef = useRef(null);

  useEffect(() => {
    sceneIndexRef.current = sceneIndex;
  }, [sceneIndex]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
    const currentAudio = audioPoolRef.current[sceneIndexRef.current];
    if (currentAudio) {
      currentAudio.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const stopAllDubbing = useCallback((resetTime = false) => {
    if (advanceTimeoutRef.current) {
      window.clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }
    audioPoolRef.current.forEach((audio) => {
      if (!audio) return;
      try {
        audio.pause();
        if (resetTime) audio.currentTime = 0;
      } catch {
        // ignore
      }
    });
  }, []);

  const getTotalSeconds = useCallback(
    () => sceneDurationsRef.current.reduce((sum, d) => sum + d, 0),
    []
  );

  const updateDomTimeline = useCallback(
    (idx, localElapsed) => {
      const durations = sceneDurationsRef.current;
      const totalAll = Math.max(1, durations.reduce((sum, d) => sum + d, 0));
      const completedBefore = durations.slice(0, idx).reduce((sum, d) => sum + d, 0);
      const totalNow = Math.min(totalAll, completedBefore + localElapsed);
      const ratio = Math.min(1, Math.max(0, totalNow / totalAll));
      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${ratio})`;
      }
      if (clockRef.current) {
        clockRef.current.textContent = formatClock(totalNow);
      }
    },
    []
  );

  // Preload ke-5 file audio MP3 sekaligus saat modal dibuka agar perpindahan bab mulus tanpa jeda
  useEffect(() => {
    if (!visible) {
      stopAllDubbing(true);
      setAutoplayBlocked(false);
      return undefined;
    }

    if (audioPoolRef.current.length === 0 && typeof Audio !== 'undefined') {
      audioPoolRef.current = VIDEO_SCENES.map((scene, idx) => {
        const audio = new Audio(scene.audioUrl);
        audio.preload = 'auto';
        audio.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(audio.duration) && audio.duration > 1) {
            sceneDurationsRef.current[idx] = audio.duration;
            setTotalDurationSec(
              sceneDurationsRef.current.reduce((sum, d) => sum + d, 0)
            );
          }
        });
        return audio;
      });
    }

    setActiveMode('video');
    setSceneIndex(0);
    sceneIndexRef.current = 0;
    sceneElapsedRef.current = 0;
    setAutoplayBlocked(false);
    setIsPlaying(true);

    return () => {
      stopAllDubbing(false);
    };
  }, [visible, stopAllDubbing]);

  // Bersihkan seluruh pool audio saat komponen unmount
  useEffect(() => {
    return () => {
      stopAllDubbing(true);
      audioPoolRef.current = [];
    };
  }, [stopAllDubbing]);

  // Sinkronisasi pemutaran dubbing suara MP3 dengan bab aktif (master clock anti-kepotong!)
  useEffect(() => {
    if (!visible || activeMode !== 'video') {
      stopAllDubbing(false);
      return undefined;
    }

    const activeAudio = audioPoolRef.current[sceneIndex];
    // Hentikan audio bab lain terlebih dahulu
    audioPoolRef.current.forEach((audio, idx) => {
      if (!audio || idx === sceneIndex) return;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // ignore
      }
    });

    if (advanceTimeoutRef.current) {
      window.clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }

    if (!activeAudio || !voiceOn) {
      if (activeAudio) {
        try {
          activeAudio.pause();
        } catch {
          // ignore
        }
      }
      setAutoplayBlocked(false);
      return undefined;
    }

    activeAudio.playbackRate = playbackRateRef.current;

    const handleEnded = () => {
      const idx = sceneIndexRef.current;
      const dur = Number.isFinite(activeAudio.duration)
        ? activeAudio.duration
        : sceneDurationsRef.current[idx];
      sceneElapsedRef.current = dur;
      updateDomTimeline(idx, dur);

      if (idx < VIDEO_SCENES.length - 1) {
        // Jeda napas halus 450ms antar bab agar narasi terdengar sangat natural
        advanceTimeoutRef.current = window.setTimeout(() => {
          sceneElapsedRef.current = 0;
          sceneIndexRef.current = idx + 1;
          updateDomTimeline(idx + 1, 0);
          setSceneIndex(idx + 1);
        }, 450);
      } else {
        setIsPlaying(false);
      }
    };

    activeAudio.addEventListener('ended', handleEnded);

    if (isPlaying) {
      const targetStart = Math.max(
        0,
        Math.min(
          sceneElapsedRef.current,
          Number.isFinite(activeAudio.duration) ? Math.max(0, activeAudio.duration - 0.1) : sceneElapsedRef.current
        )
      );
      if (Math.abs((activeAudio.currentTime || 0) - targetStart) > 0.35) {
        try {
          activeAudio.currentTime = targetStart;
        } catch {
          // ignore if metadata not yet loaded
        }
      }
      const playPromise = activeAudio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setAutoplayBlocked(false);
          })
          .catch(() => {
            setAutoplayBlocked(true);
          });
      }
    } else {
      try {
        activeAudio.pause();
      } catch {
        // ignore
      }
    }

    return () => {
      activeAudio.removeEventListener('ended', handleEnded);
      if (advanceTimeoutRef.current) {
        window.clearTimeout(advanceTimeoutRef.current);
        advanceTimeoutRef.current = null;
      }
    };
  }, [visible, activeMode, sceneIndex, isPlaying, voiceOn, stopAllDubbing, updateDomTimeline]);

  // Loop 60fps mulus langsung ke DOM ref (sinkron dengan waktu audio asli saat dubbing aktif)
  useEffect(() => {
    if (!visible || activeMode !== 'video') return undefined;
    updateDomTimeline(sceneIndexRef.current, sceneElapsedRef.current);
    if (!isPlaying) return undefined;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const idx = sceneIndexRef.current;
      const activeAudio = audioPoolRef.current[idx];
      const audioPlaying =
        voiceOn &&
        activeAudio &&
        !activeAudio.paused &&
        !activeAudio.ended &&
        Number.isFinite(activeAudio.currentTime);

      if (audioPlaying) {
        sceneElapsedRef.current = activeAudio.currentTime;
        updateDomTimeline(idx, activeAudio.currentTime);
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      // Fallback timer halus saat mode Bisu (tanpa suara) atau saat audio belum dimulai
      const sceneDur = sceneDurationsRef.current[idx] || VIDEO_SCENES[idx]?.duration || 10;
      const nextElapsed = sceneElapsedRef.current + dt * playbackRateRef.current;
      if (nextElapsed >= sceneDur) {
        if (idx < VIDEO_SCENES.length - 1) {
          sceneElapsedRef.current = 0;
          sceneIndexRef.current = idx + 1;
          updateDomTimeline(idx + 1, 0);
          setSceneIndex(idx + 1);
          return;
        }
        sceneElapsedRef.current = sceneDur;
        updateDomTimeline(idx, sceneDur);
        setIsPlaying(false);
        return;
      }

      sceneElapsedRef.current = nextElapsed;
      updateDomTimeline(idx, nextElapsed);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [visible, activeMode, isPlaying, sceneIndex, voiceOn, updateDomTimeline]);

  const handleJumpScene = useCallback(
    (targetIdx) => {
      const safeIdx = Math.max(0, Math.min(VIDEO_SCENES.length - 1, targetIdx));
      if (advanceTimeoutRef.current) {
        window.clearTimeout(advanceTimeoutRef.current);
        advanceTimeoutRef.current = null;
      }
      const nextAudio = audioPoolRef.current[safeIdx];
      if (nextAudio) {
        try {
          nextAudio.currentTime = 0;
        } catch {
          // ignore
        }
      }
      sceneElapsedRef.current = 0;
      sceneIndexRef.current = safeIdx;
      updateDomTimeline(safeIdx, 0);
      setSceneIndex(safeIdx);
      setIsPlaying(true);
    },
    [updateDomTimeline]
  );

  // Pintasan keyboard (Esc, Space, Panah Kiri/Kanan)
  useEffect(() => {
    if (!visible) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        stopAllDubbing(true);
        onClose?.();
      } else if (e.key === ' ' && activeMode === 'video') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowRight' && activeMode === 'video') {
        e.preventDefault();
        handleJumpScene(sceneIndexRef.current + 1);
      } else if (e.key === 'ArrowLeft' && activeMode === 'video') {
        e.preventDefault();
        handleJumpScene(sceneIndexRef.current - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, activeMode, handleJumpScene, stopAllDubbing, onClose]);

  if (!visible) return null;

  const currentScene = VIDEO_SCENES[sceneIndex] || VIDEO_SCENES[0];
  const currentSceneDuration = sceneDurationsRef.current[sceneIndex] || currentScene.duration;

  const handleTogglePlay = () => {
    if (
      sceneIndex === VIDEO_SCENES.length - 1 &&
      sceneElapsedRef.current >= currentSceneDuration - 0.1 &&
      !isPlaying
    ) {
      handleJumpScene(0);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleEnableAutoplayVoice = () => {
    const activeAudio = audioPoolRef.current[sceneIndexRef.current];
    setVoiceOn(true);
    setAutoplayBlocked(false);
    setIsPlaying(true);
    if (activeAudio) {
      activeAudio.playbackRate = playbackRateRef.current;
      activeAudio.play().catch(() => {});
    }
  };

  const handleScrub = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const durations = sceneDurationsRef.current;
    const targetSec = ratio * getTotalSeconds();

    let acc = 0;
    for (let i = 0; i < VIDEO_SCENES.length; i += 1) {
      const dur = durations[i] || VIDEO_SCENES[i].duration;
      if (targetSec <= acc + dur || i === VIDEO_SCENES.length - 1) {
        const local = Math.max(0, Math.min(dur, targetSec - acc));
        sceneElapsedRef.current = local;
        sceneIndexRef.current = i;
        const targetAudio = audioPoolRef.current[i];
        if (targetAudio) {
          try {
            targetAudio.currentTime = local;
          } catch {
            // ignore
          }
        }
        updateDomTimeline(i, local);
        setSceneIndex(i);
        return;
      }
      acc += dur;
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard?.writeText(buildFullGuidePlainText());
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleCloseModal = () => {
    stopAllDubbing(true);
    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 backdrop-blur-[2px] p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Video Panduan Portal Persuratan SMK Telkom Purwokerto"
      onClick={handleCloseModal}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-white text-zinc-900 rounded-2xl border border-zinc-200 overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar Bersih — Tombol Silang (X) Selalu di Pojok Kanan Atas */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-3 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-red-50 border border-red-200 text-[#CD0B20] flex items-center justify-center shrink-0">
              <Video className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-zinc-950 truncate">
                Video Panduan Portal Persuratan
              </h2>
              <p className="text-[11px] text-zinc-500 hidden sm:block">
                5 Tahap Singkat · Animasi Mulus + Dubbing Suara Bahasa Indonesia
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-100 border border-zinc-200">
              <button
                type="button"
                onClick={() => setActiveMode('video')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeMode === 'video'
                    ? 'bg-white text-zinc-950 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>Video Panduan</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveMode('script');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeMode === 'script'
                    ? 'bg-white text-zinc-950 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span>Ringkasan Teks</span>
              </button>
            </div>

            {activeMode === 'video' && (
              <button
                type="button"
                onClick={() => {
                  setAutoplayBlocked(false);
                  setVoiceOn((v) => !v);
                }}
                title={voiceOn ? 'Matikan suara dubbing' : 'Nyalakan suara dubbing Bahasa Indonesia'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  voiceOn
                    ? 'bg-red-50 text-[#CD0B20] border-red-200'
                    : 'bg-white text-zinc-500 border-zinc-200 hover:text-zinc-900'
                }`}
              >
                {voiceOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{voiceOn ? 'Dubbing Aktif' : 'Suara Mati'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="Tutup panduan"
              className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ============================================================
            MODE 1: PEMUTAR VIDEO ANIMASI 60FPS MULUS
           ============================================================ */}
        {activeMode === 'video' ? (
          <div className="flex-1 overflow-y-auto flex flex-col">
            {/* Panggung Video Utama */}
            <div className="relative bg-[#F6F7F9] border-b border-zinc-200 px-5 sm:px-8 py-6 min-h-[360px] flex flex-col justify-between gap-5">
              {/* Judul Bab Video */}
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-500">
                    <span className="font-mono font-bold text-[#CD0B20]">
                      Bagian {currentScene.step} / 05
                    </span>
                    <span className="mx-2 text-zinc-300">·</span>
                    <span>{currentScene.topicTag}</span>
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-zinc-950 mt-0.5 leading-snug">
                    {currentScene.title}
                  </h3>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                    isPlaying
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isPlaying ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'
                    }`}
                  />
                  <span>{isPlaying ? 'Memutar' : 'Dijeda'}</span>
                </span>
              </div>

              {/* Kanvas Animasi GPU */}
              <div className="flex-1 flex items-center justify-center py-1">
                <AnimatedVideoStage sceneIndex={sceneIndex} isPlaying={isPlaying} />
              </div>

              {/* Strip Subtitle Jelas & Mudah Dibaca */}
              <div className="rounded-xl bg-white border border-zinc-200/90 px-4 py-3 text-center shadow-2xs space-y-2">
                {autoplayBlocked && voiceOn && (
                  <button
                    type="button"
                    onClick={handleEnableAutoplayVoice}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#CD0B20] hover:bg-[#A8091A] text-white text-xs font-semibold transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Klik di sini untuk menyalakan suara dubbing</span>
                  </button>
                )}
                <p className="text-xs sm:text-sm text-zinc-800 font-medium leading-relaxed">
                  {currentScene.subtitle}
                </p>
              </div>
            </div>

            {/* Kontrol Pemutar Video + Timeline Scrubber */}
            <div className="p-4 sm:px-6 bg-white space-y-3.5 shrink-0">
              {/* Scrubber Bar GPU scaleX */}
              <div className="flex items-center gap-3">
                <span
                  ref={clockRef}
                  className="font-mono text-xs font-medium text-zinc-600 tabular-nums w-10 shrink-0"
                >
                  00:00
                </span>
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Posisi pemutaran video"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(totalDurationSec)}
                  onClick={handleScrub}
                  className="flex-1 h-2 bg-zinc-200 rounded-full overflow-hidden cursor-pointer group relative"
                >
                  <div
                    ref={progressFillRef}
                    className="h-full w-full bg-[#CD0B20] origin-left will-change-transform rounded-full"
                    style={{ transform: 'scaleX(0)' }}
                  />
                </div>
                <span className="font-mono text-xs font-medium text-zinc-400 tabular-nums w-10 text-right shrink-0">
                  {formatClock(totalDurationSec)}
                </span>
              </div>

              {/* 5 Bab Klik Cepat */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {VIDEO_SCENES.map((s, idx) => {
                  const isActive = idx === sceneIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleJumpScene(idx)}
                      className={`px-3 py-2 rounded-xl border text-left transition-all ${
                        isActive
                          ? 'bg-red-50/70 border-[#CD0B20]/45 text-zinc-950'
                          : 'bg-zinc-50/60 border-zinc-200 text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-950'
                      }`}
                    >
                      <span
                        className={`block font-mono text-[11px] font-bold ${
                          isActive ? 'text-[#CD0B20]' : 'text-zinc-400'
                        }`}
                      >
                        {s.step}
                      </span>
                      <span className="block text-xs font-semibold truncate mt-0.5">
                        {s.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Tombol Kontrol Pemutaran */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="h-9 px-4 rounded-xl bg-[#CD0B20] hover:bg-[#A8091A] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Jeda</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Putar</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={sceneIndex === 0}
                    onClick={() => handleJumpScene(sceneIndex - 1)}
                    aria-label="Bagian sebelumnya"
                    className="w-9 h-9 rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 inline-flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={sceneIndex === VIDEO_SCENES.length - 1}
                    onClick={() => handleJumpScene(sceneIndex + 1)}
                    aria-label="Bagian berikutnya"
                    className="w-9 h-9 rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 inline-flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJumpScene(0)}
                    aria-label="Ulangi dari awal"
                    className="w-9 h-9 rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50 inline-flex items-center justify-center"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  <div className="hidden sm:inline-flex items-center p-0.5 rounded-xl bg-zinc-100 border border-zinc-200 ml-1">
                    {PLAYBACK_SPEEDS.map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setPlaybackRate(spd)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-mono font-semibold transition-colors ${
                          playbackRate === spd
                            ? 'bg-white text-zinc-950 shadow-2xs'
                            : 'text-zinc-500 hover:text-zinc-900'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    handleCloseModal();
                    onStartNow?.();
                  }}
                  className="h-9 px-4 rounded-xl border border-zinc-200 hover:border-zinc-300 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Langsung Mulai</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#CD0B20]" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ============================================================
             MODE 2: RINGKASAN TEKS + SALIN & CETAK
            ============================================================ */
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-[#FAFAFA]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-zinc-950">
                  Ringkasan Alur Sistem Persuratan
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Dapat disalin atau dicetak sebagai panduan singkat loket TU &amp; guru.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="h-9 px-3 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1.5"
                >
                  {copiedScript ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedScript ? 'Tersalin' : 'Salin Teks'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => printHtmlViaIframe(buildFullGuidePrintHtml())}
                  className="h-9 px-3 rounded-lg bg-[#CD0B20] hover:bg-[#A8091A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Panduan</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {VIDEO_SCENES.map((s) => (
                <div
                  key={s.id}
                  className="bg-white rounded-xl border border-zinc-200 p-4 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-red-50 text-[#CD0B20] border border-red-200">
                      {s.step}
                    </span>
                    <h4 className="font-display text-sm font-bold text-zinc-950">{s.title}</h4>
                  </div>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    <strong className="text-zinc-900">Siapa:</strong> {s.who}
                  </p>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    <strong className="text-zinc-900">Caranya:</strong> {s.how}
                  </p>
                  <p className="text-xs text-zinc-800 leading-relaxed">
                    <strong className="text-[#CD0B20]">Hasilnya:</strong> {s.result}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
