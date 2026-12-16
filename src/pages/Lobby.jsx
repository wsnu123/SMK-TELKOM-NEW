import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  CalendarDays,
  FileCheck2,
  Globe,
  Laptop,
  Mail,
  MapPin,
  Monitor,
  Network,
  Paperclip,
  Phone,
  Play,
  School,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UNIT_OPTIONS } from '../firebase';
import { ResilientImage } from '../components/ResilientImage';
import TutorialVideoModal from '../components/TutorialVideoModal';

// Latar arsitektur kaca profesional merah Telkom (#CD0B20) dengan gelombang cahaya halus untuk Hero Home
const HERO_EXECUTIVE_BG_IMG = '/src/assets/images/telkom_hero_executive_red_1796653532446.jpg';
// Foto asli gerbang Kawasan Pendidikan Telkom Terpadu — SMK Telkom Purwokerto
const HERO_GATE_IMG = '/assets/aistudio/image_0f326952.png';
// Model transparan siswi SMK Telkom Purwokerto (cutout bersih tanpa checkerboard)
const MODEL_STEMATEL_IMG = '/model-stematel.png';

// Foto-foto asli (original) gedung, lapangan, dan kawasan SMK Telkom Purwokerto
const ORI_GEDUNG_NEXTGEN_IMG = '/assets/aistudio/image_578f64b0.png';
const ORI_LAPANGAN_UPACARA_IMG = '/assets/aistudio/image_808c1c49.png';
const ORI_SORE_KAMPUS_IMG = '/assets/aistudio/image_d1ddfd72.png';
const ORI_GEDUNG_UTAMA_IMG = '/assets/aistudio/image_0626e82d.png';
const ORI_HALAMAN_TU_IMG = '/assets/aistudio/image_dd4c8622.png';
const GEDUNG_IMG = ORI_LAPANGAN_UPACARA_IMG;

const HERO_BAR_DATA = [
  { code: 'SIS', height: 78 },
  { code: 'KUR', height: 64 },
  { code: 'HUM', height: 86 },
  { code: 'SAR', height: 52 },
  { code: 'LOG', height: 44 },
  { code: 'UM', height: 92 },
  { code: 'SDM', height: 58 },
];

const ABOUT_HIGHLIGHTS = [
  {
    title: 'Agenda Masuk & Keluar',
    subtitle: 'Pencatatan Terpadu',
    icon: Award,
  },
  {
    title: 'Nomor Surat Otomatis',
    subtitle: 'Format Baku SMKTEL',
    icon: Monitor,
  },
  {
    title: '7 Unit Terklasifikasi',
    subtitle: 'Filter Cepat Per Unit',
    icon: UserCheck,
  },
  {
    title: 'Arsip Cloud Aman',
    subtitle: 'Sinkronisasi Real-Time',
    icon: Briefcase,
  },
];

const SCHOOL_STATS = [
  { value: '2 Buku', label: 'Agenda Masuk & Keluar' },
  { value: '7 Unit', label: 'Unit Pengirim & Penerima' },
  { value: 'Otomatis', label: 'No. Urut & Nomor Surat' },
  { value: 'Real-Time', label: 'Pencarian & Arsip Cloud' },
];

const STEMATEL_POSTERS = [
  {
    id: 'poster-stematel-life',
    index: '01',
    label: 'Stematel Life',
    title: 'Minggu Ini, Mau Bisa Apa?',
    caption: 'Awali pekan dengan semangat berkarya dan inovasi robotika di SMK Telkom Purwokerto.',
    image: '/assets/aistudio/image_367ab3a6.png',
  },
  {
    id: 'poster-tka-an',
    index: '02',
    label: 'Agenda TKA-AN',
    title: 'Seporsi Mie Ayam Sebelum TKA-AN',
    caption: 'Semangat persiapan asesmen TKA-AN SMK Telkom Purwokerto pada 26–27 Oktober 2026.',
    image: '/assets/aistudio/image_eff00d9c.png',
  },
  {
    id: 'poster-stematel-reader',
    index: '03',
    label: 'Stematel Reader',
    title: 'Buku Filsafat Dunia Sophie',
    caption: 'Rekomendasi buku literasi pilihan Stematel Reader untuk mengasah daya pikir kritis siswa.',
    image: '/assets/aistudio/image_a39f924c.png',
  },
  {
    id: 'poster-wifi-privasi',
    index: '04',
    label: 'Keamanan Digital',
    title: 'WiFi Gratis, Tetap Jaga Privasi',
    caption: 'Tips keamanan data dan kewaspadaan digital saat terhubung ke jaringan WiFi publik.',
    image: '/assets/aistudio/image_a72f79fc.png',
  },
  {
    id: 'poster-chat-guru',
    index: '05',
    label: 'Etika Siswa',
    title: 'Sebelum Chat Guru, Cek Dulu!!',
    caption: 'Panduan etika berkomunikasi yang sopan dan jelas bagi siswa SMK Telkom Purwokerto.',
    image: '/assets/aistudio/image_ce3c9798.png',
  },
];

const SCHOOL_FACILITIES = [
  {
    id: 'gedung-pembelajaran',
    step: '01',
    title: 'Gedung Kelas',
    description:
      'Gedung pembelajaran tiga lantai SMK Telkom Purwokerto dengan ruang kelas modern dan suasana belajar yang kondusif.',
    image: ORI_GEDUNG_NEXTGEN_IMG,
    imagePos: 'object-center',
    icon: School,
  },
  {
    id: 'gedung-utama',
    step: '02',
    title: 'Gedung Utama',
    description:
      'Gedung utama SMK Telkom Purwokerto di Gedung A sampai D tempat siswa dan guru melaksanakan kegiatan belajar sehari-hari.',
    image: ORI_GEDUNG_UTAMA_IMG,
    imagePos: 'object-bottom',
    icon: Building2,
  },
  {
    id: 'lapangan-utama',
    step: '03',
    title: 'Lapangan Utama',
    description:
      'Lapangan upacara dan kegiatan siswa SMK Telkom Purwokerto yang juga dapat dipinjam secara tertib melalui fitur Booking Fasilitas.',
    image: ORI_LAPANGAN_UPACARA_IMG,
    imagePos: 'object-center',
    icon: Award,
  },
  {
    id: 'gerbang-kawasan',
    step: '04',
    title: 'Kawasan Telkom',
    description:
      'Gerbang Kawasan Pendidikan Telkom Terpadu Purwokerto sebagai akses utama warga sekolah dan tamu kedinasan.',
    image: HERO_GATE_IMG,
    imagePos: 'object-center',
    icon: Network,
  },
  {
    id: 'koridor-kampus',
    step: '05',
    title: 'Area Belajar',
    description:
      'Lingkungan koridor dan halaman belajar SMK Telkom Purwokerto yang rapi, asri, dan nyaman untuk diskusi serta kolaborasi siswa.',
    image: ORI_SORE_KAMPUS_IMG,
    imagePos: 'object-center',
    icon: BookOpen,
  },
  {
    id: 'halaman-tata-usaha',
    step: '06',
    title: 'Halaman & TU',
    description:
      'Halaman tengah dan pusat layanan Tata Usaha SMK Telkom Purwokerto untuk pengurusan surat masuk, keluar, serta disposisi.',
    image: ORI_HALAMAN_TU_IMG,
    imagePos: 'object-[50%_38%]',
    icon: Laptop,
  },
];

const WORKFLOW_STEPS = [
  {
    id: 'step-1',
    number: '01',
    title: 'Masuk dengan NIP & Password',
    description:
      'Admin dan staf tata usaha masuk memakai NIP serta password resmi yang terdaftar pada menu Kelola Admin.',
  },
  {
    id: 'step-2',
    number: '02',
    title: 'Pilih Layanan Surat',
    description:
      'Buka beranda administrasi dan pilih layanan Agenda Keluar untuk melihat rekap surat serta daftar agenda terbaru.',
  },
  {
    id: 'step-3',
    number: '03',
    title: 'Catat & Validasi Surat',
    description:
      'Pilih unit pengirim dan tanggal—No. Urut dan Nomor Surat resmi langsung terbentuk otomatis tanpa input berulang.',
  },
  {
    id: 'step-4',
    number: '04',
    title: 'Cari, Filter & Arsipkan',
    description:
      'Saring daftar surat per unit pengirim, salin nomor surat sekali klik, dan kelola arsip dengan aman.',
  },
];

const SYSTEM_METRICS = [
  { value: '7 Unit', label: 'Unit Pengirim Resmi' },
  { value: '5 Layanan', label: 'Ekosistem Persuratan' },
  { value: 'Otomatis', label: 'No. Urut & Nomor Surat' },
  { value: 'Cloud', label: 'Firestore & Mode Demo' },
];

function SocialGlyph({ type, className = 'w-4 h-4' }) {
  if (type === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (type === 'youtube') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
      </svg>
    );
  }
  if (type === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V22h3.3Z" />
      </svg>
    );
  }
  if (type === 'tiktok') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M19.3 6.7a4.8 4.8 0 0 1-3.1-4.3h-3.1v13a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V8.9a7.8 7.8 0 0 0 4.5 1.4V7.2c-.5 0-1-.2-1.4-.5Z" />
      </svg>
    );
  }
  if (type === 'mail') {
    return <Mail className={className} aria-hidden="true" />;
  }
  return <Globe className={className} aria-hidden="true" />;
}

const LEFT_CHANNELS = [
  {
    id: 'ig',
    name: 'Instagram',
    handle: '@stematelpwt',
    href: 'https://www.instagram.com/stematelpwt/',
    iconBg: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white',
    glyph: 'instagram',
    offsetClass: 'lg:-translate-x-4',
  },
  {
    id: 'fb',
    name: 'Facebook',
    handle: 'SMK Telkom Purwokerto',
    href: 'https://www.facebook.com/stematelpwt/',
    iconBg: 'bg-[#1877F2] text-white',
    glyph: 'facebook',
    offsetClass: 'lg:-translate-x-10',
  },
  {
    id: 'tt',
    name: 'TikTok',
    handle: '@stematelpwt',
    href: 'https://www.tiktok.com/@stematelpwt',
    iconBg: 'bg-[#111113] text-white',
    glyph: 'tiktok',
    offsetClass: 'lg:-translate-x-2',
  },
];

const RIGHT_CHANNELS = [
  {
    id: 'yt',
    name: 'YouTube',
    handle: 'SMK Telkom Purwokerto',
    href: 'https://www.youtube.com/@SMKTelkomPurwokerto',
    iconBg: 'bg-[#FF0000] text-white',
    glyph: 'youtube',
    offsetClass: 'lg:translate-x-4',
  },
  {
    id: 'web',
    name: 'Website Resmi',
    handle: 'smktelkom-pwt.sch.id',
    href: 'https://smktelkom-pwt.sch.id',
    iconBg: 'bg-[#CD0B20] text-white',
    glyph: 'globe',
    offsetClass: 'lg:translate-x-10',
  },
  {
    id: 'tu',
    name: 'Layanan Tata Usaha',
    handle: 'info@smktelkom-pwt.sch.id',
    href: 'mailto:info@smktelkom-pwt.sch.id',
    iconBg: 'bg-[#16A34A] text-white',
    glyph: 'mail',
    offsetClass: 'lg:translate-x-2',
  },
];

const FOOTER_SOCIALS = [
  { label: 'Instagram', href: 'https://www.instagram.com/stematelpwt/', glyph: 'instagram' },
  { label: 'YouTube', href: 'https://www.youtube.com/@SMKTelkomPurwokerto', glyph: 'youtube' },
  { label: 'TikTok', href: 'https://www.tiktok.com/@stematelpwt', glyph: 'tiktok' },
  { label: 'Facebook', href: 'https://www.facebook.com/stematelpwt/', glyph: 'facebook' },
  { label: 'Website Resmi', href: 'https://smktelkom-pwt.sch.id', glyph: 'globe' },
];

export default function Lobby({ onGoToLogin, onGoToDashboard, onGoToPublic }) {
  const { user } = useAuth();
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSlide, setActiveSlide] = useState(2);
  const [activeFacility, setActiveFacility] = useState(1);
  const [activeStep, setActiveStep] = useState(WORKFLOW_STEPS[0].id);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [previewPoster, setPreviewPoster] = useState(null);

  // Refs untuk animasi putaran 3D melengkung pelan & mulus (60fps tanpa re-render)
  const orbitStageRef = useRef(null);
  const orbitCardRefs = useRef([]);
  const orbitPausedRef = useRef(false);
  const facilityPausedRef = useRef(false);
  const facilityTouchStartXRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 18);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const total = 7;
    let phase = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const layoutCards = () => {
      const stageWidth = orbitStageRef.current?.clientWidth || 1280;
      const isCompact = stageWidth < 768;
      // Jarak rapat proporsional seperti sebelumnya namun pas untuk kartu yang sedikit lebih besar
      const spacing = stageWidth < 640 ? 176 : isCompact ? 202 : Math.min(232, Math.max(210, stageWidth / 5.8));

      for (let i = 0; i < total; i += 1) {
        const el = orbitCardRefs.current[i];
        if (!el) continue;

        // Posisi melingkar kontinu pada rentang [-3.5, +3.5]
        let d = (i - 3 - phase) % total;
        if (d > total / 2) d -= total;
        if (d < -total / 2) d += total;

        const absD = Math.abs(d);
        const tx = d * spacing;
        const rotY = -d * (isCompact ? 8 : 11);
        const tz = -absD * absD * (isCompact ? 11 : 19);
        const ty = absD * absD * (isCompact ? 1.8 : 2.8);
        const scale = Math.max(0.85, 1.03 - absD * 0.045);
        const opacity = absD > 3.0 ? Math.max(0, 1 - (absD - 3.0) / 0.5) : 1;
        const zIndex = Math.round(50 - absD * 10);

        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(
          1
        )}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
        el.style.pointerEvents = opacity < 0.25 ? 'none' : 'auto';
      }
    };

    layoutCards();
    if (prefersReduced) {
      window.addEventListener('resize', layoutCards, { passive: true });
      return () => window.removeEventListener('resize', layoutCards);
    }

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (!orbitPausedRef.current) {
        phase = (phase + dt * 0.19) % total;
      }
      layoutCards();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', layoutCards, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', layoutCards);
    };
  }, []);

  // Auto-slide halus untuk showcase Fasilitas Sekolah (berhenti otomatis saat di-hover)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const timer = window.setInterval(() => {
      if (!facilityPausedRef.current) {
        setActiveFacility((prev) => (prev + 1) % SCHOOL_FACILITIES.length);
      }
    }, 5500);

    return () => window.clearInterval(timer);
  }, []);

  const handlePrimaryAccess = () => {
    if (user) {
      onGoToDashboard();
    } else {
      onGoToLogin();
    }
  };

  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePrevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + STEMATEL_POSTERS.length) % STEMATEL_POSTERS.length);
  };

  const handleNextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % STEMATEL_POSTERS.length);
  };

  const getRelativeOffset = (index) => {
    let diff = index - activeSlide;
    const half = Math.floor(STEMATEL_POSTERS.length / 2);
    if (diff > half) diff -= STEMATEL_POSTERS.length;
    if (diff < -half) diff += STEMATEL_POSTERS.length;
    return diff;
  };

  const handlePrevFacility = () => {
    setActiveFacility((prev) => (prev - 1 + SCHOOL_FACILITIES.length) % SCHOOL_FACILITIES.length);
  };

  const handleNextFacility = () => {
    setActiveFacility((prev) => (prev + 1) % SCHOOL_FACILITIES.length);
  };

  const getFacilityOffset = (index) => {
    const len = SCHOOL_FACILITIES.length;
    let diff = index - activeFacility;
    if (diff > len / 2) diff -= len;
    if (diff < -len / 2) diff += len;
    return diff;
  };

  return (
    <div className="min-h-screen bg-white text-[#1F2937] flex flex-col">
      {/* TOP HEADER ADAPTIF: TRANSPARAN ELEGAN DI ATAS HERO MERAH TELKOM, PUTIH BERSIH SAAT SCROLL */}
      <header
        className={`fixed top-0 inset-x-0 z-50 h-14 sm:h-16 px-4 sm:px-6 flex items-center transition-all duration-300 ${
          isScrolled
            ? 'bg-white/95 backdrop-blur-xl border-b border-zinc-200/90 shadow-xs'
            : 'bg-gradient-to-b from-[#9E0718]/75 via-[#B8091C]/35 to-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-[1360px] w-full mx-auto flex items-center justify-between gap-8">
          {/* Zona 1 (Kiri): Logo SMK Telkom Purwokerto Transparan Bersih (Putih di Atas Merah, Berwarna saat Scroll) */}
          <a
            href="#beranda"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="Beranda Sistem Administrasi Persuratan SMK Telkom Purwokerto"
            className="flex items-center shrink-0"
          >
            <img
              src="/logo-smk-telkom.png"
              alt="Logo SMK Telkom Purwokerto"
              className={`h-8 sm:h-9 w-auto object-contain shrink-0 transition-all duration-300 ${
                isScrolled ? '' : 'brightness-0 invert'
              }`}
            />
          </a>

          {/* Zona 2 (Tengah): 4 Tautan Navigasi Ringkas Satu Baris */}
          <nav
            aria-label="Navigasi halaman utama"
            className={`hidden lg:flex items-center gap-8 text-[13px] font-semibold tracking-[0.04em] uppercase transition-colors ${
              isScrolled ? 'text-zinc-600' : 'text-white/90'
            }`}
          >
            <a
              href="#beranda"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isScrolled ? 'hover:text-[#CD0B20]' : 'hover:text-white'
              }`}
            >
              Beranda
            </a>
            <a
              href="#standar"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isScrolled ? 'hover:text-[#CD0B20]' : 'hover:text-white'
              }`}
            >
              Layanan
            </a>
            <a
              href="#alur"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isScrolled ? 'hover:text-[#CD0B20]' : 'hover:text-white'
              }`}
            >
              Alur Kerja
            </a>
            <a
              href="#kontak-sekolah"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isScrolled ? 'hover:text-[#CD0B20]' : 'hover:text-white'
              }`}
            >
              Kontak TU
            </a>
          </nav>

          {/* Zona 3 (Kanan): Aksi Utama Pill + Logo NextGen Telkom Transparan Bersih */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {onGoToPublic && (
              <button
                type="button"
                onClick={onGoToPublic}
                className={`inline-flex lg:hidden items-center justify-center h-8 sm:h-9 px-3 sm:px-4 text-[11px] sm:text-xs font-semibold rounded-full transition-all whitespace-nowrap shrink-0 ${
                  isScrolled
                    ? 'text-zinc-700 bg-zinc-100 hover:bg-zinc-200'
                    : 'text-white bg-white/15 border border-white/35 hover:bg-white/25'
                }`}
              >
                Layanan
              </button>
            )}
            <button
              type="button"
              onClick={user ? onGoToDashboard : onGoToLogin}
              className={`inline-flex items-center justify-center h-8 sm:h-9 px-3.5 sm:px-5 text-[11px] sm:text-xs font-bold tracking-[0.04em] uppercase rounded-full transition-all whitespace-nowrap shrink-0 ${
                isScrolled
                  ? 'bg-[#CD0B20] hover:bg-[#A8091A] text-white shadow-xs'
                  : 'bg-white hover:bg-red-50 text-[#CD0B20] shadow-md shadow-black/15'
              }`}
            >
              {user ? 'Dashboard' : 'Login'}
            </button>

            <div
              className={`hidden sm:block h-5 w-px shrink-0 transition-colors ${
                isScrolled ? 'bg-zinc-200' : 'bg-white/30'
              }`}
              aria-hidden="true"
            />

            <img
              src="/logo-nextgen-telkom.png"
              alt="Logo NextGen Telkom"
              className={`hidden sm:block h-6 sm:h-7 w-auto object-contain shrink-0 transition-all duration-300 ${
                isScrolled ? '' : 'brightness-0 invert'
              }`}
            />
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ===================================================================== */}
        {/* SECTION 1A: MOBILE PRO MAX HERO (< 768px) — DESAIN KHUSUS APLIKASI HP */}
        {/* ===================================================================== */}
        <section
          id="beranda-mobile"
          aria-label="Beranda Mobile SMK Telkom Purwokerto"
          className="md:hidden relative overflow-hidden bg-[#CD0B20] pt-18 pb-10 px-4"
        >
          {/* Latar Merah Telkom Arsitektural + Pendaran Emas & Obsidian */}
          <div className="absolute inset-0 bg-[#CD0B20]" aria-hidden="true" />
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <ResilientImage
              src={HERO_EXECUTIVE_BG_IMG}
              alt=""
              className="w-full h-full object-cover object-center opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#960616]/85 via-[#CD0B20]/70 to-[#8F0515]/95" />
            <div className="absolute -right-24 top-16 w-64 h-64 rounded-full bg-[#FFE082]/18 blur-3xl" />
            <div className="absolute -left-20 bottom-20 w-56 h-56 rounded-full bg-black/25 blur-3xl" />
          </div>

          <div className="relative z-10 max-w-md mx-auto space-y-5">
            {/* Pill Status Resmi */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/14 border border-white/25 backdrop-blur-md text-[11px] font-semibold text-white/95">
                <span className="w-2 h-2 rounded-full bg-[#FFE082] shadow-[0_0_8px_#FFE082]" aria-hidden="true" />
                <span>Tata Usaha Digital · Pro</span>
              </span>
              <span className="font-mono text-[10.5px] font-semibold text-[#FFE082]/95 bg-black/20 border border-white/15 px-2.5 py-1 rounded-full">
                7 Unit · Cloud
              </span>
            </div>

            {/* Headline Editorial Pro Max */}
            <div className="space-y-2.5">
              <h1 className="font-display text-[32px] font-extrabold tracking-[-0.03em] leading-[1.06] text-white drop-shadow-[0_6px_22px_rgba(80,0,10,0.35)]">
                Kelola Persuratan{' '}
                <span className="bg-gradient-to-r from-[#FFF5CC] via-[#FFE082] to-[#FFD25A] bg-clip-text text-transparent">
                  Tertib &amp; Terintegrasi
                </span>
                <span className="text-white">.</span>
              </h1>
              <p className="text-[13.5px] leading-relaxed text-white/88">
                Portal resmi Tata Usaha SMK Telkom Purwokerto untuk Agenda Masuk, Keluar,
                Disposisi Pimpinan, dan Layanan Tamu real-time.
              </p>
            </div>

            {/* Kartu Utama Visual Kampus (Framed Bersih, Tidak Terpotong!) */}
            <div className="relative rounded-[24px] overflow-hidden border border-white/30 bg-[#111113] shadow-[0_24px_48px_-16px_rgba(35,0,5,0.65)]">
              <div className="relative aspect-[16/9.5]">
                <ResilientImage
                  src={HERO_GATE_IMG}
                  alt="Gerbang Kawasan Pendidikan Telkom Terpadu SMK Telkom Purwokerto"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0E0F12] via-[#0E0F12]/35 to-transparent" />

                {/* Lencana Atas */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[10px] font-bold text-white">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                    <span>Sistem Aktif · Real-Time</span>
                  </span>
                  <span className="w-7 h-7 rounded-xl bg-[#CD0B20] text-white font-display text-[11px] font-extrabold flex items-center justify-center shadow-md ring-2 ring-white/25">
                    TS
                  </span>
                </div>

                {/* Strip Info Bawah Kartu */}
                <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/12 backdrop-blur-xl border border-white/20 px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FFE082]">
                      Format Baku Resmi
                    </p>
                    <p className="font-mono text-xs font-bold text-white truncate mt-0.5">
                      SMKTEL.001/SIS/DOY/KS.00
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handlePrimaryAccess}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white text-[#CD0B20] text-[11px] font-extrabold shadow-sm active:scale-95 transition-transform cursor-pointer"
                  >
                    <span>{user ? 'Buka' : 'Masuk'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Bento 2x2 Akses Cepat Ala Super-App */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onGoToPublic || handlePrimaryAccess}
                className="group rounded-2xl bg-white p-3.5 text-left shadow-[0_14px_30px_-14px_rgba(40,0,5,0.45)] active:scale-[0.97] transition-all flex flex-col justify-between min-h-[108px] cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-red-50 border border-red-100 text-[#CD0B20] flex items-center justify-center">
                    <FileCheck2 className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                </div>
                <div className="mt-2.5">
                  <p className="font-display text-[13.5px] font-extrabold text-zinc-950 leading-tight">
                    Portal Tamu
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                    Ajukan surat &amp; lacak resi
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={handlePrimaryAccess}
                className="group rounded-2xl bg-[#111113] border border-white/15 p-3.5 text-left shadow-[0_14px_30px_-14px_rgba(0,0,0,0.6)] active:scale-[0.97] transition-all flex flex-col justify-between min-h-[108px] cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-[#CD0B20] text-white flex items-center justify-center">
                    <Monitor className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                </div>
                <div className="mt-2.5">
                  <p className="font-display text-[13.5px] font-extrabold text-white leading-tight">
                    {user ? 'Dashboard TU' : 'Login NIP'}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                    Agenda &amp; disposisi unit
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={onGoToPublic || handlePrimaryAccess}
                className="group rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 p-3.5 text-left active:scale-[0.97] transition-all flex flex-col justify-between min-h-[104px] cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-white/20 text-[#FFE082] flex items-center justify-center">
                    <CalendarDays className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[9.5px] font-bold text-[#FFE082] bg-black/20 px-1.5 py-0.5 rounded-md">
                    ANTI BENTROK
                  </span>
                </div>
                <div className="mt-2.5">
                  <p className="font-display text-[13.5px] font-bold text-white leading-tight">
                    Booking Ruang
                  </p>
                  <p className="text-[11px] text-white/80 mt-0.5 leading-snug">
                    Aula, lab &amp; lapangan
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setVideoModalOpen(true)}
                className="group rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 p-3.5 text-left active:scale-[0.97] transition-all flex flex-col justify-between min-h-[104px] cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-white text-[#CD0B20] flex items-center justify-center shadow-xs">
                    <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[9.5px] font-bold text-white/90 bg-white/15 px-1.5 py-0.5 rounded-md">
                    6 LANGKAH
                  </span>
                </div>
                <div className="mt-2.5">
                  <p className="font-display text-[13.5px] font-bold text-white leading-tight">
                    Lihat Panduan
                  </p>
                  <p className="text-[11px] text-white/80 mt-0.5 leading-snug">
                    Video tutorial singkat
                  </p>
                </div>
              </button>
            </div>

            {/* Tombol CTA Utama Penuh Mobile */}
            <button
              type="button"
              onClick={onGoToPublic || handlePrimaryAccess}
              className="w-full inline-flex items-center justify-between h-12 pl-5 pr-2 text-xs font-extrabold tracking-[0.06em] uppercase text-[#CD0B20] bg-white hover:bg-red-50 rounded-full shadow-[0_16px_34px_-10px_rgba(65,0,8,0.55)] active:scale-[0.98] transition-all cursor-pointer"
            >
              <span>Mulai Layanan Sekarang</span>
              <span className="w-8.5 h-8.5 rounded-full bg-[#111113] text-white flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </button>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* SECTION 1B: TABLET EDITORIAL HERO (768px–1023px) — SPLIT 2 KOLOM RAPI */}
        {/* ===================================================================== */}
        <section
          aria-label="Beranda Tablet SMK Telkom Purwokerto"
          className="hidden md:block lg:hidden relative overflow-hidden bg-[#CD0B20] pt-24 pb-14 px-6"
        >
          <div className="absolute inset-0 bg-[#CD0B20]" aria-hidden="true" />
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <ResilientImage
              src={HERO_EXECUTIVE_BG_IMG}
              alt=""
              className="w-full h-full object-cover object-center opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#9B0617]/90 via-[#CD0B20]/70 to-[#8E0515]/85" />
          </div>

          <div className="relative z-10 max-w-5xl mx-auto grid grid-cols-12 gap-7 items-center">
            <div className="col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-md text-xs font-semibold text-white">
                <span className="w-2 h-2 rounded-full bg-[#FFE082]" aria-hidden="true" />
                <span>Tata Usaha Digital · SMK Telkom Purwokerto</span>
              </div>

              <h1 className="font-display text-[40px] font-extrabold tracking-[-0.03em] leading-[1.06] text-white">
                Kelola Persuratan{' '}
                <span className="bg-gradient-to-r from-[#FFF3C4] via-[#FFE082] to-[#FFD25A] bg-clip-text text-transparent">
                  Tertib &amp; Terintegrasi
                </span>
                <span className="text-white">.</span>
              </h1>

              <p className="text-[15px] leading-relaxed text-white/90 max-w-lg">
                Portal Administrasi Tata Usaha SMK Telkom Purwokerto untuk Agenda Masuk, Agenda
                Keluar, Disposisi Pimpinan, dan Booking Fasilitas sekolah secara real-time.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onGoToPublic || handlePrimaryAccess}
                  className="group inline-flex items-center gap-3 h-11 pl-5 pr-1.5 text-xs font-bold tracking-[0.05em] uppercase text-[#CD0B20] bg-white hover:bg-red-50 rounded-full shadow-lg transition-all cursor-pointer"
                >
                  <span>Mulai Sekarang</span>
                  <span className="w-8 h-8 rounded-full bg-[#18181B] group-hover:bg-[#CD0B20] text-white flex items-center justify-center transition-colors">
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setVideoModalOpen(true)}
                  className="inline-flex items-center gap-2 h-11 px-5 text-xs font-semibold tracking-[0.05em] uppercase text-white bg-white/15 hover:bg-white/25 border border-white/45 backdrop-blur-md rounded-full transition-all cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Lihat Panduan</span>
                </button>
              </div>
            </div>

            <div className="col-span-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handlePrimaryAccess}
                className="col-span-2 relative rounded-2xl overflow-hidden aspect-[16/9] border-2 border-white/75 shadow-xl text-left cursor-pointer"
              >
                <ResilientImage
                  src={HERO_GATE_IMG}
                  alt="Gerbang SMK Telkom Purwokerto"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute inset-x-3 bottom-3 bg-white/95 rounded-xl p-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-medium text-zinc-500">Format Nomor Baku</p>
                    <p className="font-mono text-xs font-bold text-[#CD0B20]">SMKTEL · 7 Unit</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                    Cloud Live
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={handlePrimaryAccess}
                className="rounded-2xl bg-[#111113] border border-white/15 p-3.5 text-left space-y-2 shadow-lg cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-[#CD0B20] text-white font-display text-xs font-extrabold inline-flex items-center justify-center">
                  TS
                </span>
                <p className="font-display text-xs font-bold text-white leading-snug">
                  Agenda, Disposisi &amp; Arsip Cloud
                </p>
              </button>

              <button
                type="button"
                onClick={onGoToPublic || handlePrimaryAccess}
                className="rounded-2xl bg-white p-3.5 text-left space-y-2 shadow-lg cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-red-50 text-[#CD0B20] inline-flex items-center justify-center">
                  <CalendarDays className="w-4 h-4" aria-hidden="true" />
                </span>
                <p className="font-display text-xs font-bold text-zinc-950 leading-snug">
                  Booking Anti Bentrok
                </p>
              </button>
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* SECTION 1C: DESKTOP SIGNATURE HERO (1024px+) — 7-CARD 3D ORBIT UTUH   */}
        {/* ===================================================================== */}
        <section
          id="beranda"
          aria-labelledby="home-hero-title"
          className="hidden lg:flex relative min-h-[100svh] flex-col justify-between overflow-hidden bg-[#CD0B20] pt-40 pb-10"
        >
          {/* Latar Arsitektur Kaca Modern Merah Telkom (#CD0B20) Tanpa Awan */}
          <div className="absolute inset-0 bg-[#CD0B20]" aria-hidden="true" />
          <div
            className="absolute inset-0 pointer-events-none select-none overflow-hidden"
            aria-hidden="true"
          >
            <ResilientImage
              src={HERO_EXECUTIVE_BG_IMG}
              alt=""
              className="w-full h-full object-cover object-center"
            />
            {/* Veil lembut bagian atas agar logo & navigasi putih tetap kontras tajam tanpa mengubah kecerahan merah */}
            <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#CD0B20]/80 via-[#CD0B20]/30 to-transparent" />
            <div className="absolute inset-0 bg-[#CD0B20]/10" />
          </div>

          {/* Transisi Putih Bersih Halus di Dasar agar Menyatu ke Section Berikutnya */}
          <div
            className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white via-white/75 to-transparent pointer-events-none"
            aria-hidden="true"
          />

          {/* Bagian Atas Hero: Judul Besar Berani Dua Warna (Putih + Emas Hangat) & Dua Tombol Aksi */}
          <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-5 pt-2 sm:pt-4 lg:pt-6">
            <h1
              id="home-hero-title"
              className="font-display font-extrabold tracking-[-0.03em] leading-[1.04] drop-shadow-[0_8px_30px_rgba(105,0,14,0.3)]"
              style={{ fontSize: 'clamp(2.05rem, 5.4vw, 4.85rem)' }}
            >
              <span className="text-white block">Kelola Persuratan</span>
              <span className="block mt-1">
                <span className="bg-gradient-to-r from-[#FFF3C4] via-[#FFE082] to-[#FFD25A] bg-clip-text text-transparent">
                  Tertib &amp; Terintegrasi
                </span>
                <span className="text-white">.</span>
              </span>
            </h1>

            <p className="text-[15px] sm:text-[17px] leading-relaxed text-white/95 max-w-2xl mx-auto text-balance drop-shadow-[0_2px_12px_rgba(95,0,12,0.28)]">
              Portal Administrasi Tata Usaha SMK Telkom Purwokerto untuk Agenda Masuk, Agenda
              Keluar, Disposisi Pimpinan, dan Booking Fasilitas sekolah.
            </p>

            {/* Dual CTA Pill (Kaca Putih Bening + Putih Solid Kontras Tajam) */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 w-full max-w-[300px] sm:max-w-none mx-auto">
              <button
                type="button"
                onClick={onGoToPublic || handlePrimaryAccess}
                className="group order-1 sm:order-2 w-full sm:w-auto inline-flex items-center justify-between sm:justify-center gap-3 h-11 sm:h-12 pl-6 pr-2 text-xs sm:text-sm font-bold tracking-[0.05em] uppercase text-[#CD0B20] bg-white hover:bg-red-50 rounded-full shadow-[0_14px_34px_-8px_rgba(90,0,10,0.4)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="mx-auto sm:mx-0">Mulai Sekarang</span>
                <span className="w-8 h-8 rounded-full bg-[#18181B] group-hover:bg-[#CD0B20] text-white flex items-center justify-center transition-colors shrink-0">
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setVideoModalOpen(true)}
                className="order-2 sm:order-1 w-full sm:w-auto inline-flex items-center justify-center gap-2.5 h-11 sm:h-12 px-6 text-xs sm:text-sm font-semibold tracking-[0.05em] uppercase text-white bg-white/15 hover:bg-white/25 border border-white/55 backdrop-blur-md rounded-full shadow-[0_10px_28px_-10px_rgba(80,0,10,0.35)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>Lihat Panduan</span>
              </button>
            </div>
          </div>

          {/* Bagian Tengah-Bawah Hero: 7-Card 3D Curved Orbital Carousel Lebih Besar & Rapat Proporsional */}
          <div className="relative z-20 w-full max-w-[1440px] mx-auto px-2 sm:px-6 pt-9 sm:pt-11 pb-2">
            <div
              ref={orbitStageRef}
              onMouseEnter={() => {
                orbitPausedRef.current = true;
              }}
              onMouseLeave={() => {
                orbitPausedRef.current = false;
              }}
              onFocus={() => {
                orbitPausedRef.current = true;
              }}
              onBlur={() => {
                orbitPausedRef.current = false;
              }}
              className="relative h-[242px] sm:h-[314px] w-full flex items-center justify-center overflow-hidden"
              style={{ perspective: '1250px', transformStyle: 'preserve-3d' }}
            >
              {/* Kartu 1: Grafik Batang Agenda Keluar */}
              <button
                ref={(el) => {
                  orbitCardRefs.current[0] = el;
                }}
                type="button"
                onClick={handlePrimaryAccess}
                aria-label="Buka Agenda Keluar SMK Telkom Purwokerto"
                className="group absolute w-[168px] sm:w-[218px] h-[202px] sm:h-[252px] rounded-2xl bg-white/95 border border-white shadow-[0_22px_48px_-16px_rgba(90,0,10,0.35)] p-4 sm:p-5 flex flex-col justify-between text-left will-change-transform hover:ring-2 hover:ring-white cursor-pointer"
              >
                <div>
                  <p className="text-[10px] font-semibold text-[#CD0B20]">Agenda Keluar</p>
                  <p className="font-display text-xs font-bold text-zinc-900 leading-snug mt-0.5">
                    Statistik 7 Unit Sekolah
                  </p>
                </div>

                <div className="flex items-end justify-between gap-1.5 h-24 pt-2">
                  {HERO_BAR_DATA.map((bar) => (
                    <div key={bar.code} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                      <div
                        className="w-full rounded-t-sm bg-gradient-to-t from-[#CD0B20] to-red-400/85"
                        style={{ height: `${bar.height}%` }}
                      />
                      <span className="font-mono text-[7px] text-zinc-400">{bar.code}</span>
                    </div>
                  ))}
                </div>
              </button>

              {/* Kartu 2: Ringkasan Klasifikasi Unit */}
              <button
                ref={(el) => {
                  orbitCardRefs.current[1] = el;
                }}
                type="button"
                onClick={() => scrollTo('standar')}
                aria-label="Lihat daftar 7 unit kerja resmi"
                className="group absolute w-[168px] sm:w-[218px] h-[202px] sm:h-[252px] rounded-2xl bg-white border border-white shadow-[0_22px_48px_-16px_rgba(90,0,10,0.35)] p-4 flex flex-col justify-between text-left will-change-transform hover:ring-2 hover:ring-white cursor-pointer"
              >
                <div>
                  <p className="text-[10px] font-medium text-zinc-400">Standar Penomoran</p>
                  <p className="font-display text-lg font-extrabold text-zinc-950 tabular-nums mt-0.5">
                    7 Unit <span className="text-xs font-semibold text-[#CD0B20]">Resmi</span>
                  </p>
                </div>

                <div className="space-y-2">
                  {[
                    { name: 'Kesiswaan', code: 'SIS', pct: '82%' },
                    { name: 'Kurikulum', code: 'KUR', pct: '68%' },
                    { name: 'Sarpras', code: 'SAR', pct: '56%' },
                  ].map((u) => (
                    <div key={u.code} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-semibold text-zinc-700">{u.name}</span>
                        <span className="font-mono text-zinc-400">{u.code}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div className="h-full rounded-full bg-[#CD0B20]" style={{ width: u.pct }} />
                      </div>
                    </div>
                  ))}
                </div>
              </button>

              {/* Kartu 3: Foto Asli SMK Telkom Purwokerto + Ringkasan Mengambang */}
              <button
                ref={(el) => {
                  orbitCardRefs.current[2] = el;
                }}
                type="button"
                onClick={handlePrimaryAccess}
                aria-label="Akses Portal Tata Usaha SMK Telkom Purwokerto"
                className="group absolute w-[168px] sm:w-[218px] h-[202px] sm:h-[252px] rounded-2xl overflow-hidden bg-zinc-900 border-2 border-white/85 shadow-[0_24px_55px_-16px_rgba(70,0,10,0.4)] text-left will-change-transform hover:ring-2 hover:ring-white cursor-pointer"
              >
                <ResilientImage
                  src={HERO_GATE_IMG}
                  alt="Gerbang Kawasan Pendidikan Telkom Terpadu SMK Telkom Purwokerto"
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute inset-x-2.5 bottom-2.5 bg-white/95 backdrop-blur-xs rounded-xl p-2.5 shadow-sm grid grid-cols-2 divide-x divide-zinc-200">
                  <div className="pr-2">
                    <p className="text-[9px] font-medium text-zinc-500">Agenda Masuk</p>
                    <p className="font-mono text-xs font-bold text-zinc-950 mt-0.5">Terarsip</p>
                  </div>
                  <div className="pl-2">
                    <p className="text-[9px] font-medium text-zinc-500">Format Baku</p>
                    <p className="font-mono text-xs font-bold text-[#CD0B20] mt-0.5">SMKTEL</p>
                  </div>
                </div>
              </button>

              {/* Kartu 4: Kurva Tren Penomoran Otomatis */}
              <button
                ref={(el) => {
                  orbitCardRefs.current[3] = el;
                }}
                type="button"
                onClick={handlePrimaryAccess}
                aria-label="Penomoran otomatis dan arsip real-time"
                className="group absolute w-[168px] sm:w-[218px] h-[202px] sm:h-[252px] rounded-2xl bg-white border border-white shadow-[0_26px_60px_-14px_rgba(70,0,10,0.42)] p-4 flex flex-col justify-between text-left will-change-transform hover:ring-2 hover:ring-white cursor-pointer"
              >
                <div>
                  <p className="font-display text-[13px] font-bold text-zinc-900 leading-snug">
                    Ketertiban di Setiap Nomor Surat
                  </p>
                  <p className="font-mono text-[10px] text-[#CD0B20] font-semibold mt-1 truncate">
                    SMKTEL.001/SIS/DOY
                  </p>
                </div>

                <div className="relative h-24 w-full">
                  <svg viewBox="0 0 180 80" className="w-full h-full overflow-visible" aria-hidden="true">
                    <defs>
                      <linearGradient id="telkomAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#CD0B20" stopOpacity="0.34" />
                        <stop offset="100%" stopColor="#CD0B20" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 0 68 C 28 62, 46 44, 72 48 C 98 52, 118 22, 146 26 C 160 28, 170 14, 180 8 L 180 80 L 0 80 Z"
                      fill="url(#telkomAreaGrad)"
                    />
                    <path
                      d="M 0 68 C 28 62, 46 44, 72 48 C 98 52, 118 22, 146 26 C 160 28, 170 14, 180 8"
                      fill="none"
                      stroke="#CD0B20"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <circle cx="180" cy="8" r="3.5" fill="#CD0B20" />
                  </svg>
                </div>

                <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                  <span>Anti Ganda</span>
                  <span className="text-zinc-700 font-semibold">Otomatis</span>
                </div>
              </button>

              {/* Kartu 5: Kartu Obsidian Hitam Elegan */}
              <button
                ref={(el) => {
                  orbitCardRefs.current[4] = el;
                }}
                type="button"
                onClick={handlePrimaryAccess}
                aria-label="Sistem persuratan terpadu SMK Telkom Purwokerto"
                className="group absolute w-[168px] sm:w-[218px] h-[202px] sm:h-[252px] rounded-2xl bg-[#111113] border border-white/15 shadow-[0_24px_55px_-16px_rgba(0,0,0,0.55)] p-5 flex flex-col justify-between text-left will-change-transform hover:ring-2 hover:ring-white/60 cursor-pointer"
              >
                <div className="w-7 h-7 rounded-lg bg-[#CD0B20] text-white flex items-center justify-center font-display text-xs font-extrabold">
                  TS
                </div>

                <p className="font-display text-[13.5px] leading-[1.35] font-medium text-zinc-400">
                  <span className="text-white font-bold">Sistem</span> yang memadukan{' '}
                  <span className="text-white font-semibold">Agenda Masuk</span>,{' '}
                  <span className="text-white font-semibold">Disposisi</span>, dan{' '}
                  <span className="text-red-400 font-semibold">Arsip Cloud</span> sekolah.
                </p>

                <span className="font-mono text-[10px] text-zinc-500">
                  Tata Usaha · Purwokerto
                </span>
              </button>

              {/* Kartu 6: Kartu Kaca Transparan Merah (Disposisi & Scan PDF) */}
              <button
                ref={(el) => {
                  orbitCardRefs.current[5] = el;
                }}
                type="button"
                onClick={handlePrimaryAccess}
                aria-label="Fitur Disposisi dan Lampiran Scan Surat"
                className="group absolute w-[168px] sm:w-[218px] h-[202px] sm:h-[252px] rounded-2xl bg-[#CD0B20]/70 backdrop-blur-md border border-white/40 shadow-[0_22px_48px_-16px_rgba(90,0,10,0.4)] p-4 flex flex-col items-center justify-center text-center gap-3 will-change-transform hover:ring-2 hover:ring-white cursor-pointer"
              >
                <div className="w-11 h-11 rounded-full bg-white text-[#CD0B20] shadow-md flex items-center justify-center">
                  <FileCheck2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-sm font-bold text-white leading-tight">
                    Disposisi &amp; Scan
                  </p>
                  <p className="text-[11px] text-white/90 leading-snug">
                    Instruksi pimpinan &amp; pratinjau PDF
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-white/95">
                  <Paperclip className="w-3 h-3" aria-hidden="true" />
                  <span>PDF / Foto</span>
                </span>
              </button>

              {/* Kartu 7: Booking Fasilitas & Antrian */}
              <button
                ref={(el) => {
                  orbitCardRefs.current[6] = el;
                }}
                type="button"
                onClick={handlePrimaryAccess}
                aria-label="Fitur Booking Fasilitas dan Antrian Jadwal"
                className="group absolute w-[168px] sm:w-[218px] h-[202px] sm:h-[252px] rounded-2xl bg-white/95 border border-white shadow-[0_22px_48px_-16px_rgba(90,0,10,0.35)] p-4 flex flex-col justify-between text-left will-change-transform hover:ring-2 hover:ring-white cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold text-[#CD0B20]">Booking Jadwal</span>
                  <CalendarDays className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
                </div>

                <div className="space-y-1.5">
                  <div className="p-2 rounded-lg bg-zinc-50 border border-zinc-200/80">
                    <p className="text-[10px] font-bold text-zinc-900 truncate">Lapangan Utama</p>
                    <p className="font-mono text-[9px] text-zinc-500 mt-0.5">08 Jan · Disetujui</p>
                  </div>
                  <div className="p-2 rounded-lg bg-amber-50/70 border border-amber-200/70">
                    <p className="text-[10px] font-semibold text-amber-900 truncate">Antrian #1</p>
                    <p className="font-mono text-[9px] text-amber-700 mt-0.5">Naik Otomatis</p>
                  </div>
                </div>

                <div>
                  <p className="font-display text-lg font-extrabold text-zinc-950 tabular-nums leading-none">
                    Anti Bentrok
                  </p>
                </div>
              </button>
            </div>

            {/* Baris Penegasan Institusional Bersih di Bawah Lengkungan Kartu */}
            <div className="mt-5 text-center space-y-1">
              <p className="text-xs sm:text-[13px] font-semibold text-[#CD0B20] tracking-tight">
                Sistem Administrasi Persuratan Resmi · SMK Telkom Purwokerto
              </p>
              <p className="text-[11px] sm:text-xs text-zinc-700">
                Agenda Masuk &amp; Keluar · Disposisi Pimpinan · Booking Fasilitas · Sinkron Cloud Real-Time
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 2: TENTANG SMK TELKOM PURWOKERTO + 4 KARTU STATISTIK PITA MERAH */}
        <section
          id="tentang"
          aria-labelledby="tentang-stematel-title"
          className="relative bg-white py-16 lg:py-24 overflow-hidden"
        >
          {/* Watermark Latar Kampus Sangat Halus */}
          <div
            className="pointer-events-none select-none absolute inset-0 opacity-[0.04]"
            aria-hidden="true"
          >
            <img src={GEDUNG_IMG} alt="" className="w-full h-full object-cover grayscale" />
          </div>

          <div className="relative z-10 max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-10 space-y-14">
            {/* Baris Atas: Media Video Kiri + Deskripsi & 4 Kartu Keunggulan Kanan */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Kiri: Thumbnail Pratinjau UI Panduan Sistem Persuratan (Sesuai Isi Tutorial Interaktif) */}
              <div className="lg:col-span-6 relative">
                <div className="relative rounded-2xl overflow-hidden bg-[#18181B] border-2 border-[#CD0B20]/25 shadow-2xl aspect-[16/10] group">
                  {/* Miniatur Live Preview Antarmuka Persuratan SMK Telkom Purwokerto */}
                  <div className="absolute inset-0 bg-[#F7F8F9] flex flex-col select-none pointer-events-none">
                    {/* Mini Topbar */}
                    <div className="h-10 bg-white border-b border-zinc-200 px-3.5 flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded bg-[#CD0B20] text-white font-display font-extrabold text-[9px] flex items-center justify-center">
                          TS
                        </span>
                        <span className="font-display text-[11px] font-bold text-zinc-900">
                          Administrasi Persuratan
                        </span>
                        <span className="text-[10px] text-zinc-400 hidden sm:inline">
                          / Agenda Keluar
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-zinc-500">NIP 123456</span>
                    </div>

                    {/* Mini Workspace Body */}
                    <div className="flex-1 flex min-h-0">
                      {/* Mini Sidebar */}
                      <div className="hidden sm:block w-[126px] bg-white border-r border-zinc-200 p-2.5 space-y-1.5 shrink-0">
                        <div className="px-2 py-1.5 rounded-md text-[10px] font-medium text-zinc-500">
                          Dashboard
                        </div>
                        <div className="px-2 py-1.5 rounded-md text-[10px] font-medium text-zinc-500 flex items-center justify-between">
                          <span>Agenda Masuk</span>
                          <span className="font-mono text-[9px]">4</span>
                        </div>
                        <div className="px-2 py-1.5 rounded-md text-[10px] font-semibold bg-red-50 text-[#CD0B20] flex items-center justify-between">
                          <span>Agenda Keluar</span>
                          <span className="font-mono text-[9px]">12</span>
                        </div>
                        <div className="px-2 py-1.5 rounded-md text-[10px] font-medium text-zinc-500">
                          Disposisi
                        </div>
                        <div className="px-2 py-1.5 rounded-md text-[10px] font-medium text-zinc-500">
                          Booking
                        </div>
                      </div>

                      {/* Mini Main Panel */}
                      <div className="flex-1 p-3 sm:p-4 space-y-2.5 overflow-hidden">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-display text-xs font-bold text-zinc-900">
                              Buku Agenda Persuratan
                            </p>
                            <p className="text-[10px] text-zinc-500">
                              Nomor otomatis SMKTEL · 7 Unit Kerja
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-md bg-[#CD0B20] text-white text-[9px] font-semibold whitespace-nowrap">
                            + Catat Surat
                          </span>
                        </div>

                        {/* Mini Tabel Baris Surat */}
                        <div className="bg-white rounded-lg border border-zinc-200 divide-y divide-zinc-100 overflow-hidden">
                          {[
                            {
                              no: '#001',
                              kode: 'SMKTEL.001/SIS/DOY/12/2026',
                              perihal: 'Dispensasi Lomba LKS Provinsi',
                              status: 'Terkirim',
                              cls: 'bg-emerald-50 text-emerald-700',
                            },
                            {
                              no: '#002',
                              kode: 'AM.001/KUR/SMKTEL/12/2026',
                              perihal: 'Undangan Sinkronisasi Kurikulum',
                              status: 'Didisposisi',
                              cls: 'bg-amber-50 text-amber-800',
                            },
                            {
                              no: '#003',
                              kode: 'IZIN.001/SAR/SMKTEL/01/2027',
                              perihal: 'Booking Lapangan Utama (08 Jan)',
                              status: 'Disetujui',
                              cls: 'bg-red-50 text-[#CD0B20]',
                            },
                          ].map((row) => (
                            <div
                              key={row.no}
                              className="px-2.5 py-2 flex items-center justify-between gap-2 text-[10px]"
                            >
                              <div className="min-w-0">
                                <p className="font-mono font-semibold text-zinc-900 truncate">
                                  {row.kode}
                                </p>
                                <p className="text-[9px] text-zinc-500 truncate">{row.perihal}</p>
                              </div>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-semibold shrink-0 ${row.cls}`}
                              >
                                {row.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Overlay Scrim Halus agar Tombol Play dan Caption Terbaca Tajam */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111113]/85 via-[#111113]/25 to-[#111113]/15 group-hover:via-[#111113]/35 transition-colors" />

                  {/* Lencana TS Merah Konsisten di Pojok Kanan Atas */}
                  <div className="absolute top-0 right-0 bg-[#CD0B20] text-white px-3.5 py-2 font-display font-extrabold text-sm tracking-tight rounded-bl-xl shadow-md">
                    TS
                  </div>

                  {/* Tombol Play Tengah */}
                  <button
                    type="button"
                    onClick={() => setVideoModalOpen(true)}
                    aria-label="Putar panduan video cara kerja sistem persuratan"
                    className="absolute inset-0 flex items-center justify-center focus-visible:outline-none cursor-pointer"
                  >
                    <span className="w-16 h-16 rounded-full bg-white text-[#CD0B20] shadow-2xl ring-4 ring-[#CD0B20]/25 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Play className="w-7 h-7 fill-current ml-1" aria-hidden="true" />
                    </span>
                  </button>

                  {/* Caption Bawah */}
                  <div className="absolute inset-x-3 sm:inset-x-4 bottom-2.5 sm:bottom-4 flex justify-center pointer-events-none">
                    <p className="px-3 py-1.5 rounded-lg bg-[#111113]/85 border border-white/10 text-white text-[11px] sm:text-xs font-medium backdrop-blur-xs text-center line-clamp-1">
                      Tonton Panduan Layanan &amp; Persuratan (6 Langkah)
                    </p>
                  </div>
                </div>
              </div>

              {/* Kanan: Tentang Sistem Persuratan + 2x2 Kartu Fitur + Tombol */}
              <div className="lg:col-span-6 space-y-6">
                <div className="space-y-3">
                  <h2
                    id="tentang-stematel-title"
                    className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.15] text-zinc-950"
                  >
                    Portal <span className="text-[#CD0B20]">Administrasi Persuratan</span>
                  </h2>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-zinc-600">
                    Sistem internal khusus Tata Usaha SMK Telkom Purwokerto untuk mengelola
                    pencatatan Agenda Masuk, Agenda Keluar, penomoran surat otomatis antar unit,
                    serta arsip surat dinas secara tertib dan cepat.
                  </p>
                </div>

                {/* Grid 2x2 Kartu Berbingkai Merah Halus */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {ABOUT_HIGHLIGHTS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.title}
                        className="bg-white rounded-xl border border-[#CD0B20]/45 hover:border-[#CD0B20] px-4 py-3.5 flex items-center gap-3.5 transition-colors shadow-[0_2px_10px_-4px_rgba(205,11,32,0.08)]"
                      >
                        <div className="w-10 h-10 rounded-lg bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 leading-tight">
                          <p className="font-display text-sm font-bold text-[#CD0B20] truncate">
                            {item.title}
                          </p>
                          <p className="text-xs font-medium text-zinc-700 mt-0.5 truncate">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handlePrimaryAccess}
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#CD0B20] hover:bg-[#A8091A] text-white text-sm font-semibold shadow-sm transition-colors"
                  >
                    <span>{user ? 'Buka Dashboard Persuratan' : 'Masuk Layanan Persuratan'}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Baris Bawah: 4 Kartu Statistik Putih Diatas Pita Merah Horizontal */}
            <div className="relative pt-2">
              {/* Pita Merah Horizontal di Belakang 4 Kartu */}
              <div
                className="hidden md:block absolute inset-x-0 top-1/2 -translate-y-1/2 h-16 bg-[#CD0B20] rounded-full"
                aria-hidden="true"
              />

              <div className="relative z-10 max-w-[1060px] mx-auto grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 px-0 md:px-6">
                {SCHOOL_STATS.map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white rounded-2xl border border-[#CD0B20]/45 px-3.5 py-4 sm:px-5 sm:py-6 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.12)] flex flex-col justify-center space-y-1 sm:space-y-1.5"
                  >
                    <p className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#CD0B20] tabular-nums">
                      {stat.value}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-zinc-700 leading-snug">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: 5-CARD FANNED CAROUSEL — POSTER SMK TELKOM PURWOKERTO (BERSIH TANPA TEKS JUDUL) */}
        <section
          id="poster"
          aria-label="Galeri Poster SMK Telkom Purwokerto"
          className="bg-white py-16 lg:py-20 border-t border-zinc-100 overflow-hidden"
        >
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10">
            {/* 5-Card Staggered Fanned Poster Deck (Full Color, Tajam Tanpa Teks Header) */}
            <div className="relative h-[310px] sm:h-[445px] lg:h-[470px] flex items-center justify-center">
              {STEMATEL_POSTERS.map((poster, idx) => {
                const offset = getRelativeOffset(idx);
                const absOffset = Math.abs(offset);
                const isCenter = offset === 0;

                const translateX =
                  offset === 0
                    ? '0%'
                    : offset === -1
                    ? '-68%'
                    : offset === 1
                    ? '68%'
                    : offset === -2
                    ? '-124%'
                    : '124%';

                const scale = isCenter ? 1 : absOffset === 1 ? 0.86 : 0.74;
                const zIndex = 30 - absOffset * 10;
                const opacity = isCenter ? 1 : absOffset === 1 ? 0.92 : 0.58;

                return (
                  <div
                    key={poster.id}
                    onClick={() => {
                      if (isCenter) {
                        setPreviewPoster(poster);
                      } else {
                        setActiveSlide(idx);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isCenter) {
                          setPreviewPoster(poster);
                        } else {
                          setActiveSlide(idx);
                        }
                      }
                    }}
                    aria-label={
                      isCenter
                        ? `Perbesar poster ${poster.title}`
                        : `Tampilkan poster ${poster.title}`
                    }
                    aria-pressed={isCenter}
                    style={{
                      transform: `translateX(${translateX}) scale(${scale})`,
                      zIndex,
                      opacity,
                    }}
                    className={`absolute w-[215px] sm:w-[320px] lg:w-[350px] h-[282px] sm:h-[410px] lg:h-[445px] rounded-2xl overflow-hidden bg-zinc-900 border-2 transition-all duration-300 ease-out cursor-pointer select-none ${
                      isCenter
                        ? 'border-[#CD0B20] shadow-2xl shadow-black/25'
                        : 'border-white/70 shadow-lg hover:opacity-95'
                    }`}
                  >
                    <ResilientImage
                      src={poster.image}
                      alt={`Poster SMK Telkom Purwokerto — ${poster.title}`}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                );
              })}
            </div>

            {/* Navigasi Poster Ringkas */}
            <div className="mt-7 flex flex-col items-center gap-5">

              <div className="flex items-center justify-center gap-6">
                <button
                  type="button"
                  onClick={handlePrevSlide}
                  aria-label="Poster sebelumnya"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-gray-300 text-gray-800 hover:border-[#CD0B20] hover:text-[#CD0B20] transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <span className="text-xs font-mono text-gray-500 tabular-nums min-w-[96px] text-center">
                  {STEMATEL_POSTERS[activeSlide].index} / 0{STEMATEL_POSTERS.length}
                </span>

                <button
                  type="button"
                  onClick={handleNextSlide}
                  aria-label="Poster berikutnya"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-gray-300 text-gray-800 hover:border-[#CD0B20] hover:text-[#CD0B20] transition-colors"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 w-full px-1 pb-1">
                {STEMATEL_POSTERS.map((poster, idx) => {
                  const isSelected = idx === activeSlide;
                  return (
                    <button
                      key={poster.id}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      className={`px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-[#CD0B20] text-white shadow-xs'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      {poster.index}. {poster.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3B: SARANA BELAJAR — FASILITAS SEKOLAH SMK TELKOM PURWOKERTO */}
        <section
          id="fasilitas"
          aria-labelledby="fasilitas-sekolah-title"
          className="relative bg-[#FAFAFB] py-20 lg:py-24 border-t border-zinc-200/80 overflow-hidden"
        >
          {/* Latar belakang arsitektur gedung samar */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <ResilientImage
              src={GEDUNG_IMG}
              alt=""
              className="w-full h-full object-cover object-center opacity-[0.06] grayscale"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#FAFAFB]/80 via-transparent to-white" />
          </div>

          <div className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10">
            {/* Heading Kiri */}
            <div className="max-w-lg space-y-3">
              <div className="inline-flex items-center gap-3 text-sm font-medium text-zinc-600">
                <span>Sarana Belajar</span>
                <span className="w-6 h-px bg-zinc-400" aria-hidden="true" />
              </div>

              <h2
                id="fasilitas-sekolah-title"
                className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-[-0.025em] leading-[1.12] text-[#111827]"
              >
                Fasilitas <span className="text-[#CD0B20]">Sekolah</span>
              </h2>

              <p className="text-sm sm:text-[15px] leading-relaxed text-zinc-600">
                Jelajahi ruang kelas, laboratorium, perpustakaan, dan fasilitas pendukung lain yang digunakan siswa SMK Telkom Purwokerto untuk kegiatan belajar.
              </p>
            </div>

            {/* 3-Card Animated Tilted Perspective Showcase (Geser Halus + Auto-Slide + Swipe) */}
            <div
              onMouseEnter={() => {
                facilityPausedRef.current = true;
              }}
              onMouseLeave={() => {
                facilityPausedRef.current = false;
              }}
              onFocus={() => {
                facilityPausedRef.current = true;
              }}
              onBlur={() => {
                facilityPausedRef.current = false;
              }}
              onTouchStart={(e) => {
                facilityTouchStartXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = facilityTouchStartXRef.current;
                const endX = e.changedTouches[0]?.clientX ?? null;
                facilityTouchStartXRef.current = null;
                if (startX !== null && endX !== null) {
                  const delta = endX - startX;
                  if (delta > 45) handlePrevFacility();
                  else if (delta < -45) handleNextFacility();
                }
              }}
              className="relative mt-10 lg:mt-12 flex items-center justify-center gap-2 sm:gap-5"
            >
              {/* Panah Kiri Merah Solid */}
              <button
                type="button"
                onClick={handlePrevFacility}
                aria-label="Fasilitas sebelumnya"
                className="relative z-40 inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#CD0B20] hover:bg-[#A8091A] active:scale-95 text-white shadow-md transition-all shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              {/* Stage 6 Kartu Beranimasi Geser 3D */}
              <div className="relative w-full max-w-[1060px] h-[410px] sm:h-[405px] lg:h-[435px] flex items-center justify-center overflow-hidden">
                {SCHOOL_FACILITIES.map((facility, idx) => {
                  const offset = getFacilityOffset(idx);
                  const isCenter = offset === 0;
                  const isLeft = offset === -1;
                  const isRight = offset === 1;
                  const isVisibleSide = isLeft || isRight;

                  const translateX = isCenter
                    ? '0%'
                    : isLeft
                    ? '-74%'
                    : isRight
                    ? '74%'
                    : offset < 0
                    ? '-132%'
                    : '132%';
                  const translateY = isCenter ? '-22px' : isVisibleSide ? '2px' : '18px';
                  const scale = isCenter ? 1 : isVisibleSide ? 0.76 : 0.62;
                  const rotate = isCenter ? 0 : isLeft ? -3 : isRight ? 3 : offset < 0 ? -6 : 6;
                  const zIndex = isCenter ? 30 : isVisibleSide ? 20 : 5;
                  const opacity = isCenter ? 1 : isVisibleSide ? 0.96 : 0;

                  return (
                    <div
                      key={facility.id}
                      onClick={() => {
                        if (!isCenter) setActiveFacility(idx);
                      }}
                      role={isCenter ? undefined : 'button'}
                      tabIndex={isVisibleSide ? 0 : -1}
                      onKeyDown={(e) => {
                        if (!isCenter && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          setActiveFacility(idx);
                        }
                      }}
                      aria-label={isCenter ? undefined : `Lihat fasilitas ${facility.title}`}
                      style={{
                        transform: `translate3d(${translateX}, ${translateY}, 0) scale(${scale}) rotate(${rotate}deg)`,
                        zIndex,
                        opacity,
                        pointerEvents: isCenter || isVisibleSide ? 'auto' : 'none',
                      }}
                      className={`absolute w-[94%] sm:w-[66%] md:w-[49%] max-w-[500px] will-change-transform transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isVisibleSide ? 'cursor-pointer group' : ''
                      }`}
                    >
                      <div
                        className={`relative aspect-[16/10] rounded-2xl overflow-hidden bg-zinc-200 transition-shadow duration-500 ${
                          isCenter
                            ? 'border-4 border-white shadow-2xl'
                            : 'border-2 border-white/75 shadow-lg'
                        }`}
                      >
                        <ResilientImage
                          src={facility.image}
                          alt={`Fasilitas ${facility.title} SMK Telkom Purwokerto`}
                          className={`w-full h-full object-cover ${
                            facility.imagePos || 'object-center'
                          } transition-transform duration-500 ${
                            isVisibleSide ? 'group-hover:scale-105' : ''
                          }`}
                        />

                        {/* Tint Merah Halus Khusus Kartu Samping (Memudar Halus Saat Geser ke Tengah) */}
                        <div
                          className={`absolute inset-0 transition-opacity duration-500 ${
                            isCenter ? 'opacity-0 pointer-events-none' : 'opacity-100'
                          } ${
                            isLeft
                              ? 'bg-gradient-to-tr from-[#CD0B20]/90 via-[#CD0B20]/55 to-[#CD0B20]/20'
                              : 'bg-gradient-to-tl from-[#CD0B20]/90 via-[#CD0B20]/55 to-[#CD0B20]/20'
                          }`}
                        />

                        {/* Judul Samping */}
                        <span
                          className={`absolute left-5 bottom-4 font-display text-lg lg:text-xl font-bold text-white drop-shadow-xs transition-opacity duration-300 ${
                            isVisibleSide ? 'opacity-100' : 'opacity-0 pointer-events-none'
                          }`}
                        >
                          {facility.title}
                        </span>
                      </div>

                      {/* Callout Caption Merah Solid Kiri Bawah (Hanya Tampil pada Kartu Tengah Aktif) */}
                      <div
                        className={`relative sm:absolute sm:-bottom-12 sm:left-4 sm:right-8 mt-3 sm:mt-0 bg-[#CD0B20] text-white rounded-xl px-5 py-4 shadow-xl shadow-[#CD0B20]/20 transition-all duration-500 ${
                          isCenter
                            ? 'opacity-100 translate-y-0'
                            : 'opacity-0 translate-y-3 pointer-events-none'
                        }`}
                      >
                        <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight">
                          {facility.title}
                        </h3>
                        <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-white/90">
                          {facility.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Panah Kanan Merah Solid */}
              <button
                type="button"
                onClick={handleNextFacility}
                aria-label="Fasilitas berikutnya"
                className="relative z-40 inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#CD0B20] hover:bg-[#A8091A] active:scale-95 text-white shadow-md transition-all shrink-0 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            {/* 6-Step Horizontal Icon Timeline (01 — 06) */}
            <div className="mt-8 sm:mt-12 max-w-4xl mx-auto">
              <div className="relative grid grid-cols-3 sm:grid-cols-6 gap-y-6 gap-x-2">
                {/* Garis Penghubung Horizontal Desktop */}
                <div
                  className="hidden sm:block absolute top-[21px] left-[8.33%] right-[8.33%] h-px bg-zinc-200"
                  aria-hidden="true"
                />
                <div
                  className="hidden sm:block absolute top-[21px] left-[8.33%] h-[1.5px] bg-[#CD0B20] transition-all duration-300"
                  style={{
                    width: `${(activeFacility / (SCHOOL_FACILITIES.length - 1)) * 83.34}%`,
                  }}
                  aria-hidden="true"
                />

                {SCHOOL_FACILITIES.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive = idx === activeFacility;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveFacility(idx)}
                      aria-pressed={isActive}
                      className="relative z-10 flex flex-col items-center text-center group cursor-pointer"
                    >
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center border transition-all duration-200 ${
                          isActive
                            ? 'bg-[#CD0B20] border-[#CD0B20] text-white shadow-md shadow-[#CD0B20]/25 scale-105'
                            : 'bg-white border-zinc-300 text-zinc-500 group-hover:border-[#CD0B20] group-hover:text-[#CD0B20]'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span
                        className={`mt-2.5 text-xs sm:text-[13px] font-bold leading-snug transition-colors ${
                          isActive ? 'text-[#CD0B20]' : 'text-zinc-600 group-hover:text-zinc-900'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span
                        className={`mt-1 text-[10px] font-mono tabular-nums ${
                          isActive ? 'text-zinc-700 font-semibold' : 'text-zinc-400'
                        }`}
                      >
                        {item.step}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: BENTO STANDAR PENOMORAN SURAT & 7 UNIT PENGIRIM */}
        <section
          id="standar"
          aria-labelledby="standar-bento-title"
          className="bg-[#F3F4F6] py-20 lg:py-24 border-t border-gray-200"
        >
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-6 space-y-2.5">
                <p className="text-xs font-semibold text-[#CD0B20] tracking-wide">
                  Layanan Persuratan &amp; Standar Tata Naskah Dinas
                </p>
                <h2
                  id="standar-bento-title"
                  className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] leading-[1.15] text-gray-900"
                >
                  Layanan persuratan dan unit pengirim yang seragam.
                </h2>
              </div>
              <div className="lg:col-span-6 lg:flex lg:justify-end">
                <p className="text-sm sm:text-base leading-relaxed text-gray-600 max-w-md">
                  Seluruh surat keluar yang dicatat di portal ini mengikuti konvensi penomoran
                  resmi Tata Usaha SMK Telkom Purwokerto agar arsip konsisten sepanjang tahun.
                </p>
              </div>
            </div>

            {/* 3-Card Editorial Bento */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-4 bg-[#1F2937] text-white rounded-2xl p-7 sm:p-8 flex flex-col justify-between gap-8">
                <div className="space-y-4">
                  <p className="text-xs font-semibold text-red-400 tracking-wide">
                    Konvensi Nomor Surat Otomatis
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-snug text-white">
                    Agenda Masuk &amp; Keluar terstruktur otomatis.
                  </h3>

                  <div className="p-3.5 rounded-xl bg-black/35 border border-white/10 space-y-2.5">
                    <div>
                      <p className="text-[11px] font-medium text-gray-400">Agenda Keluar</p>
                      <p className="font-mono text-xs sm:text-sm font-medium text-white break-all">
                        SMKTEL.<span className="text-red-400">001</span>/
                        <span className="text-red-400">SIS</span>/DOY/KS.00/01/2026
                      </p>
                    </div>
                    <div className="pt-2 border-t border-white/10">
                      <p className="text-[11px] font-medium text-gray-400">Agenda Masuk</p>
                      <p className="font-mono text-xs sm:text-sm font-medium text-white break-all">
                        AM.<span className="text-red-400">001</span>/
                        <span className="text-red-400">SIS</span>/SMKTEL/01/2026
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={handlePrimaryAccess}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-gray-900 bg-white hover:bg-gray-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Buka Layanan Persuratan</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-4 relative min-h-[340px] rounded-2xl overflow-hidden bg-gray-900 border border-gray-200">
                <ResilientImage
                  src={ORI_HALAMAN_TU_IMG}
                  alt="Gedung Utama dan Halaman Tata Usaha SMK Telkom Purwokerto"
                  className="w-full h-full object-cover object-[50%_35%]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111113]/90 via-[#111113]/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 space-y-1">
                  <p className="text-xs font-medium text-white/75">
                    Pusat Administrasi Sekolah
                  </p>
                  <p className="font-display text-lg font-bold text-white">
                    Tata Usaha SMK Telkom Purwokerto
                  </p>
                  <p className="text-xs text-white/70">
                    Jl. D.I. Panjaitan No. 128, Purwokerto Selatan
                  </p>
                </div>
              </div>

              <div className="lg:col-span-4 bg-white rounded-2xl p-7 sm:p-8 border border-gray-200 flex flex-col justify-between gap-6">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-gray-500">Daftar Unit Terdaftar</p>
                  <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 tabular-nums">
                    7 <span className="text-[#CD0B20]">Unit Pengirim</span>
                  </p>
                  <p className="text-sm text-gray-600">
                    Tersedia langsung di pemilih unit dan filter Agenda Keluar.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-4 border-t border-gray-100">
                  {UNIT_OPTIONS.map((unit) => {
                    const [name, code] = unit.split('/');
                    return (
                      <div
                        key={unit}
                        className="px-3 py-2 rounded-lg bg-[#F3F4F6] border border-gray-200/80 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium text-gray-800 truncate">{name}</span>
                        <span className="font-mono text-[11px] font-semibold text-[#CD0B20] shrink-0">
                          {code}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 4-Column Metric Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 border border-gray-200 divide-y lg:divide-y-0 lg:divide-x divide-gray-200 bg-white rounded-xl overflow-hidden">
              {SYSTEM_METRICS.map((metric) => (
                <div key={metric.label} className="px-6 py-6 text-center space-y-1">
                  <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 tabular-nums">
                    {metric.value}
                  </p>
                  <p className="text-xs sm:text-sm text-gray-600">{metric.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5: 4-CARD INTERACTIVE ALUR KERJA PERSURATAN */}
        <section
          id="alur"
          aria-labelledby="alur-kerja-title"
          className="bg-white py-20 lg:py-24 border-t border-gray-200"
        >
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10">
            <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
              <p className="text-xs font-semibold text-[#CD0B20] tracking-wide">
                Alur Penggunaan Sistem
              </p>
              <h2
                id="alur-kerja-title"
                className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] leading-[1.15] text-gray-900"
              >
                Empat langkah sederhana pencatatan surat keluar.
              </h2>
              <p className="text-sm sm:text-base text-gray-600">
                Dirancang agar setiap staf tata usaha dapat mengoperasikan sistem sejak hari
                pertama tanpa proses rumit.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {WORKFLOW_STEPS.map((step) => {
                const isActive = activeStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveStep(step.id)}
                    aria-pressed={isActive}
                    className={`text-left rounded-2xl p-6 sm:p-7 border transition-all duration-200 flex flex-col justify-between gap-8 min-h-[240px] ${
                      isActive
                        ? 'bg-[#CD0B20] text-white border-[#CD0B20] shadow-xl shadow-[#CD0B20]/20'
                        : 'bg-[#F3F4F6]/80 text-gray-900 border-gray-200 hover:bg-white hover:border-gray-400'
                    }`}
                  >
                    <div className="flex items-baseline justify-between w-full">
                      <span
                        className={`font-display text-3xl font-extrabold tracking-tight tabular-nums ${
                          isActive ? 'text-white' : 'text-gray-900'
                        }`}
                      >
                        {step.number}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          isActive ? 'text-white/80' : 'text-gray-500'
                        }`}
                      >
                        Langkah {step.number}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3
                        className={`font-display text-lg font-bold tracking-tight ${
                          isActive ? 'text-white' : 'text-gray-900'
                        }`}
                      >
                        {step.title}
                      </h3>
                      <p
                        className={`text-sm leading-relaxed ${
                          isActive ? 'text-white/90' : 'text-gray-600'
                        }`}
                      >
                        {step.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 6: SHOWCASE KONSENTRIS DENGAN MODEL TRANSPARAN PILIHAN PENGGUNA */}
        <section
          aria-labelledby="showcase-stematel-title"
          className="relative bg-white pt-20 pb-0 lg:pt-24 border-t border-zinc-100 overflow-hidden"
        >
          {/* Lingkaran Konsentris Halus di Latar */}
          <div
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
            aria-hidden="true"
          >
            <div className="w-[760px] h-[760px] sm:w-[920px] sm:h-[920px] rounded-full border border-dashed border-zinc-200/90 absolute top-1/2 -translate-y-[44%]" />
            <div className="w-[540px] h-[540px] sm:w-[680px] sm:h-[680px] rounded-full border border-[#CD0B20]/20 absolute top-1/2 -translate-y-[42%]" />
            <div className="w-[360px] h-[360px] sm:w-[460px] sm:h-[460px] rounded-full border border-dashed border-zinc-200 absolute top-1/2 -translate-y-[32%]" />
            <div className="w-[240px] h-[240px] sm:w-[310px] sm:h-[310px] rounded-full border border-[#CD0B20]/15 absolute bottom-4" />
          </div>

          {/* Aksen Geometris Minimalis di Sisi Kiri & Kanan Atas */}
          <div
            className="hidden md:flex flex-col items-center gap-6 pointer-events-none select-none absolute left-10 xl:left-24 top-14 text-[#CD0B20]/70"
            aria-hidden="true"
          >
            <span className="text-xs font-light">+</span>
            <span className="w-2 h-2 rotate-45 bg-[#CD0B20]" />
          </div>
          <div
            className="hidden md:flex flex-col items-center gap-6 pointer-events-none select-none absolute right-10 xl:right-24 top-14 text-zinc-400"
            aria-hidden="true"
          >
            <span className="text-xs font-light">+</span>
            <span className="w-2 h-2 rotate-45 bg-[#CD0B20]" />
          </div>

          <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10">
            {/* Heading & CTA Terpusat */}
            <div className="text-center max-w-2xl mx-auto space-y-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#CD0B20]">
                Portal Tata Usaha
              </p>

              <h2
                id="showcase-stematel-title"
                className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-[-0.03em] leading-[1.14] text-zinc-950"
              >
                Siap Kelola Persuratan{' '}
                <span className="text-[#CD0B20]">Lebih Tertib</span>
                <br />
                di SMK Telkom Purwokerto?
              </h2>

              <div className="w-9 h-[2px] bg-[#CD0B20] mx-auto" aria-hidden="true" />

              <p className="text-sm sm:text-base text-zinc-500 max-w-xl mx-auto leading-relaxed">
                Akses portal administrasi resmi Tata Usaha SMK Telkom Purwokerto untuk
                pencatatan agenda keluar, penomoran baku otomatis, serta kanal informasi resmi sekolah.
              </p>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
                <button
                  type="button"
                  onClick={handlePrimaryAccess}
                  className="inline-flex items-center gap-3 pl-6 pr-2.5 py-2.5 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-full shadow-md shadow-[#CD0B20]/20 transition-colors whitespace-nowrap"
                >
                  <span>{user ? 'Buka Dashboard' : 'Login'}</span>
                  <span className="w-7 h-7 rounded-full bg-white text-[#CD0B20] flex items-center justify-center shrink-0">
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => scrollTo('kontak-sekolah')}
                  className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-dashed border-zinc-300 hover:border-zinc-500 rounded-full transition-colors whitespace-nowrap"
                >
                  Hubungi Tata Usaha
                </button>
              </div>
            </div>

            {/* Panggung Model Transparan + 6 Kartu Kanal Resmi */}
            <div className="relative mt-10 lg:mt-12 grid grid-cols-1 lg:grid-cols-12 items-end gap-8 lg:gap-4 pb-10 lg:pb-0">
              {/* Watermark Tipografi Besar di Belakang Model */}
              <div
                className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex flex-col items-center justify-center text-center leading-[0.92] z-0"
                aria-hidden="true"
              >
                <span className="font-display font-extrabold tracking-tight text-[2.3rem] sm:text-[5.5rem] lg:text-[6.8rem] text-zinc-900/[0.045] whitespace-nowrap">
                  SMK TELKOM
                </span>
                <span className="font-display font-extrabold tracking-tight text-[1.95rem] sm:text-[4.6rem] lg:text-[5.6rem] text-[#CD0B20]/[0.05] whitespace-nowrap">
                  PURWOKERTO
                </span>
              </div>

              {/* 3 Kartu Kanal Kiri */}
              <div className="order-2 lg:order-1 lg:col-span-4 flex flex-col gap-5 sm:grid sm:grid-cols-3 lg:flex lg:flex-col lg:items-end lg:gap-8 lg:pb-12 relative z-20">
                {LEFT_CHANNELS.map((ch) => (
                  <a
                    key={ch.id}
                    href={ch.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group w-full lg:w-[245px] bg-white border border-zinc-100 hover:border-zinc-300 rounded-2xl px-4 py-3 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.09)] flex items-center justify-between gap-3 transition-all ${ch.offsetClass}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${ch.iconBg}`}
                      >
                        <SocialGlyph type={ch.glyph} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 leading-tight">
                        <p className="text-xs font-bold text-zinc-900 truncate">{ch.name}</p>
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5">{ch.handle}</p>
                      </div>
                    </div>
                    <ArrowUpRight
                      className="w-3.5 h-3.5 text-zinc-300 group-hover:text-[#CD0B20] transition-colors shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </div>

              {/* Model Tengah (PNG Transparan Bersih) */}
              <div className="order-1 lg:order-2 lg:col-span-4 relative z-10 flex justify-center items-end">
                <div className="relative w-[300px] sm:w-[360px] lg:w-[400px]">
                  <img
                    src={MODEL_STEMATEL_IMG}
                    alt="Duta siswi SMK Telkom Purwokerto"
                    className="w-full h-auto object-contain select-none block"
                  />
                </div>
              </div>

              {/* 3 Kartu Kanal Kanan */}
              <div className="order-3 lg:col-span-4 flex flex-col gap-5 sm:grid sm:grid-cols-3 lg:flex lg:flex-col lg:items-start lg:gap-8 lg:pb-12 relative z-20">
                {RIGHT_CHANNELS.map((ch) => (
                  <a
                    key={ch.id}
                    href={ch.href}
                    target={ch.href.startsWith('http') ? '_blank' : undefined}
                    rel={ch.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className={`group w-full lg:w-[245px] bg-white border border-zinc-100 hover:border-zinc-300 rounded-2xl px-4 py-3 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.09)] flex items-center justify-between gap-3 transition-all ${ch.offsetClass}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${ch.iconBg}`}
                      >
                        <SocialGlyph type={ch.glyph} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 leading-tight">
                        <p className="text-xs font-bold text-zinc-900 truncate">{ch.name}</p>
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5">{ch.handle}</p>
                      </div>
                    </div>
                    <ArrowUpRight
                      className="w-3.5 h-3.5 text-zinc-300 group-hover:text-[#CD0B20] transition-colors shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER LENGKAP VERSI SMK TELKOM PURWOKERTO */}
      <footer id="kontak-sekolah" className="bg-white border-t border-zinc-200 text-zinc-700 pb-24 md:pb-0">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 pt-14 pb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-zinc-100">
            <div className="lg:col-span-4 space-y-5">
              <img
                src="/logo-smk-telkom.png"
                alt="Logo SMK Telkom Purwokerto"
                className="h-9 w-auto object-contain"
              />
              <p className="text-xs sm:text-[13px] leading-relaxed text-zinc-500 max-w-xs">
                Portal Sistem Administrasi Persuratan resmi Tata Usaha SMK Telkom Purwokerto untuk pencatatan Agenda Masuk, Agenda Keluar, penomoran otomatis, dan arsip surat dinas.
              </p>

              <div className="flex items-center gap-2.5 pt-1">
                {FOOTER_SOCIALS.map((soc) => (
                  <a
                    key={soc.label}
                    href={soc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${soc.label} SMK Telkom Purwokerto`}
                    className="w-9 h-9 rounded-full bg-zinc-100 hover:bg-[#CD0B20] text-zinc-700 hover:text-white flex items-center justify-center transition-colors"
                  >
                    <SocialGlyph type={soc.glyph} className="w-4 h-4" />
                  </a>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 space-y-4">
              <h3 className="font-display text-sm font-bold text-zinc-900">Menu Utama</h3>
              <ul className="space-y-2.5 text-[13px] text-zinc-500">
                <li>
                  <a href="#beranda" className="hover:text-[#CD0B20] transition-colors">
                    Beranda
                  </a>
                </li>
                <li>
                  <a href="#standar" className="hover:text-[#CD0B20] transition-colors">
                    Layanan Persuratan
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={handlePrimaryAccess}
                    className="font-semibold text-zinc-900 hover:text-[#CD0B20] transition-colors"
                  >
                    {user ? 'Buka Dashboard' : 'Login'}
                  </button>
                </li>
                <li>
                  <a href="#alur" className="hover:text-[#CD0B20] transition-colors">
                    Alur Penggunaan
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-4">
              <h3 className="font-display text-sm font-bold text-zinc-900">Layanan Surat</h3>
              <ul className="space-y-2.5 text-[13px] text-zinc-500">
                <li>
                  <button
                    type="button"
                    onClick={handlePrimaryAccess}
                    className="inline-flex items-center gap-1 hover:text-[#CD0B20] transition-colors"
                  >
                    <span>Agenda Keluar</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={handlePrimaryAccess}
                    className="inline-flex items-center gap-1 hover:text-[#CD0B20] transition-colors"
                  >
                    <span>Agenda Masuk</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                  </button>
                </li>
                <li>
                  <a href="#standar" className="hover:text-[#CD0B20] transition-colors">
                    Disposisi
                  </a>
                </li>
                <li>
                  <a href="#standar" className="hover:text-[#CD0B20] transition-colors">
                    Arsip Dokumen
                  </a>
                </li>
                <li>
                  <a href="#standar" className="hover:text-[#CD0B20] transition-colors">
                    Data Pegawai
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-4">
              <h3 className="font-display text-sm font-bold text-zinc-900">Hubungi Kami</h3>
              <ul className="space-y-2.5 text-[13px] text-zinc-500">
                <li>
                  <a href="#kontak-sekolah" className="hover:text-[#CD0B20] transition-colors">
                    Tata Usaha Sekolah
                  </a>
                </li>
                <li>
                  <a href="#standar" className="hover:text-[#CD0B20] transition-colors">
                    Standar Penomoran
                  </a>
                </li>
                <li>
                  <a href="#standar" className="hover:text-[#CD0B20] transition-colors">
                    7 Unit Pengirim
                  </a>
                </li>
                <li>
                  <a href="#alur" className="hover:text-[#CD0B20] transition-colors">
                    Pusat Bantuan
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-4">
              <h3 className="font-display text-sm font-bold text-zinc-900">Useful Links</h3>
              <ul className="space-y-2.5 text-[13px] text-zinc-500">
                <li>
                  <a
                    href="https://igracias.telkomschools.sch.id"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#CD0B20] transition-colors"
                  >
                    <span>iGracias TS</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://ypt.or.id"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#CD0B20] transition-colors"
                  >
                    <span>YPT</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://smktelkom-pwt.sch.id"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#CD0B20] transition-colors"
                  >
                    <span>Portal Stematel</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                  </a>
                </li>
              </ul>

              <div className="pt-3">
                <img
                  src="/logo-nextgen-telkom.png"
                  alt="Logo NextGen Telkom"
                  className="h-7 w-auto object-contain"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 py-10 border-b border-zinc-100 items-start">
            <div className="lg:col-span-6 space-y-5">
              <h3 className="font-display text-sm font-bold text-zinc-900">
                Informasi Kontak
              </h3>

              <ul className="space-y-3.5 text-[13px] text-zinc-600">
                <li className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#CD0B20] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed">
                    Jl. D.I. Panjaitan No. 128, Karangreja, Purwokerto Kidul, Kec. Purwokerto Selatan, Kab. Banyumas, Jawa Tengah 53147
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-[#CD0B20] shrink-0" aria-hidden="true" />
                  <a
                    href="mailto:info@smktelkom-pwt.sch.id"
                    className="hover:text-[#CD0B20] transition-colors"
                  >
                    info@smktelkom-pwt.sch.id
                  </a>
                </li>
                <li className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#CD0B20] shrink-0" aria-hidden="true" />
                  <a
                    href="tel:+62281632138"
                    className="hover:text-[#CD0B20] transition-colors tabular-nums"
                  >
                    (0281) 632138
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <h3 className="font-display text-sm font-bold text-zinc-900">
                Lokasi Sekolah
              </h3>

              <a
                href="https://www.google.com/maps/search/?api=1&query=SMK+Telkom+Purwokerto+Jl+DI+Panjaitan+No+128+Purwokerto"
                target="_blank"
                rel="noopener noreferrer"
                className="group block w-full min-h-[155px] rounded-2xl bg-[#F3F4F6] hover:bg-zinc-200/75 border border-zinc-200/70 px-6 py-8 transition-colors flex flex-col items-center justify-center text-center gap-2"
              >
                <MapPin className="w-6 h-6 text-[#CD0B20]" aria-hidden="true" />
                <p className="text-xs sm:text-sm font-medium text-zinc-700 group-hover:text-zinc-950 transition-colors">
                  Peta Lokasi SMK Telkom Purwokerto
                </p>
                <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 group-hover:text-[#CD0B20] transition-colors">
                  <span>Buka di Google Maps</span>
                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </span>
              </a>
            </div>
          </div>

          <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
            <p>© 2026 SMK Telkom Purwokerto. Hak Cipta Dilindungi.</p>
            <div className="flex items-center gap-6">
              <a href="#standar" className="hover:text-zinc-900 transition-colors">
                Kebijakan Privasi
              </a>
              <a href="#alur" className="hover:text-zinc-900 transition-colors">
                Syarat &amp; Ketentuan
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Modal Video Panduan Interaktif Cara Kerja Sistem Persuratan */}
      <TutorialVideoModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        onStartNow={onGoToPublic || handlePrimaryAccess}
        isLoggedIn={Boolean(user)}
      />
      {/* Modal Pratinjau Poster SMK Telkom Purwokerto */}
      {previewPoster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau poster ${previewPoster.title}`}
          onClick={() => setPreviewPoster(null)}
        >
          <div
            className="relative max-w-md w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#CD0B20]">{previewPoster.label}</p>
                <p className="text-sm font-bold text-zinc-900 truncate">{previewPoster.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPoster(null)}
                aria-label="Tutup pratinjau poster"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-zinc-950">
              <ResilientImage
                src={previewPoster.image}
                alt={previewPoster.title}
                className="w-full max-h-[75vh] object-contain mx-auto"
              />
            </div>
          </div>
        </div>
      )}
      {/* FLOATING PRO MAX MOBILE APP DOCK (< 768px) — OBISIDIAN + MERAH TELKOM */}
      <nav
        aria-label="Navigasi Cepat Mobile Beranda"
        className="md:hidden fixed bottom-3 inset-x-3 z-40 pb-[env(safe-area-inset-bottom)] pointer-events-none"
      >
        <div className="pointer-events-auto max-w-md mx-auto rounded-full bg-[#111113]/92 backdrop-blur-xl border border-white/15 shadow-[0_20px_44px_-12px_rgba(15,23,42,0.58)] p-1.5 flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex-1 h-10 rounded-full inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-white/90 hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
          >
            <School className="w-3.5 h-3.5 text-[#FFE082]" aria-hidden="true" />
            <span>Beranda</span>
          </button>

          {onGoToPublic && (
            <button
              type="button"
              onClick={onGoToPublic}
              className="flex-1 h-10 rounded-full inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-white/90 hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
              <span>Layanan</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setVideoModalOpen(true)}
            className="flex-1 h-10 rounded-full inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-white/90 hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current text-white" aria-hidden="true" />
            <span>Panduan</span>
          </button>

          <button
            type="button"
            onClick={handlePrimaryAccess}
            className="h-10 px-4 rounded-full bg-[#CD0B20] hover:bg-[#B5081B] text-white text-[11px] font-extrabold tracking-wide uppercase inline-flex items-center justify-center gap-1 shadow-[0_8px_20px_-6px_rgba(205,11,32,0.7)] active:scale-95 transition-all shrink-0 cursor-pointer"
          >
            <span>{user ? 'Dashboard' : 'Login'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </nav>
    </div>
  );
}
