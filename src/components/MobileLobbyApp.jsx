import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  Home,
  LayoutGrid,
  LogIn,
  Mail,
  MapPin,
  Phone,
  Play,
  Search,
  UserCheck,
} from 'lucide-react';
import { ResilientImage } from './ResilientImage';

export default function MobileLobbyApp({
  user,
  isScrolled,
  heroBgImg,
  heroGateImg,
  onPrimaryAccess,
  onGoToPublic,
  onOpenVideo,
}) {
  return (
    <div className="md:hidden min-h-screen bg-[#F6F7F9] text-zinc-900 flex flex-col overflow-x-clip">
      {/* 1. HEADER MOBILE BERSIH — LOGO KIRI, TOMBOL MASUK/PANEL KANAN */}
      <header
        className={`fixed top-0 inset-x-0 z-40 h-14 px-4 flex items-center justify-between transition-colors duration-150 ${
          isScrolled
            ? 'bg-white border-b border-zinc-200/90 shadow-xs'
            : 'bg-gradient-to-b from-[#9E0718]/85 to-transparent'
        }`}
      >
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Beranda SMK Telkom Purwokerto"
          className="flex items-center shrink-0 cursor-pointer"
        >
          <img
            src="/logo-smk-telkom.png"
            alt="Logo SMK Telkom Purwokerto"
            className={`h-7 w-auto object-contain transition-all duration-150 ${
              isScrolled ? '' : 'brightness-0 invert'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={onPrimaryAccess}
          className={`inline-flex items-center gap-1.5 h-8.5 px-3.5 rounded-full text-xs font-bold active:scale-95 transition-transform cursor-pointer ${
            isScrolled
              ? 'bg-[#CD0B20] text-white'
              : 'bg-white text-[#CD0B20] shadow-xs'
          }`}
        >
          <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{user ? 'Dashboard' : 'Masuk NIP'}</span>
        </button>
      </header>

      {/* 2. HERO MERAH TELKOM FRESH & RINGKAS — TANPA ELEMEN BERAT / NGELAG */}
      <section
        aria-label="Beranda Utama Mobile"
        className="relative overflow-hidden bg-gradient-to-br from-[#B8091C] via-[#CD0B20] to-[#980716] pt-[70px] pb-14 px-4"
      >
        <div
          className="absolute inset-0 pointer-events-none select-none overflow-hidden"
          aria-hidden="true"
        >
          <ResilientImage
            src={heroBgImg}
            alt=""
            eager
            className="w-full h-full object-cover object-center opacity-20"
          />
        </div>

        <div className="relative z-10 max-w-md mx-auto text-center space-y-2">
          <p className="inline-flex items-center px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[10.5px] font-bold tracking-[0.12em] uppercase text-[#FFE082]">
            Tata Usaha · SMK Telkom Purwokerto
          </p>
          <h1 className="font-display text-[26px] min-[390px]:text-[28px] font-extrabold tracking-[-0.02em] leading-[1.14] text-white">
            Portal Layanan Surat
            <span className="block text-[#FFE082]">Cepat &amp; Mudah Dipakai</span>
          </h1>
          <p className="text-[13px] leading-[1.5] text-white/90 max-w-[300px] mx-auto">
            Pilih menu sesuai peran Anda di bawah ini — langsung jalan tanpa bingung.
          </p>
        </div>
      </section>

      {/* 3. KONTEN UTAMA — 2 PILIHAN PERAN SANGAT JELAS AGAR GURU & SISWA TIDAK BINGUNG */}
      <main className="flex-1 -mt-8 relative z-20 px-4 pb-24 max-w-md w-full mx-auto space-y-4">
        {/* A. KARTU 1: KHUSUS GURU, STAF, PUSTAKAWAN & PIMPINAN */}
        <button
          type="button"
          onClick={onPrimaryAccess}
          className="w-full rounded-2xl bg-white border-2 border-[#CD0B20]/20 p-4 text-left shadow-[0_8px_24px_-12px_rgba(15,23,42,0.16)] active:scale-[0.985] transition-transform cursor-pointer space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-[#CD0B20] text-white flex items-center justify-center shrink-0 shadow-sm">
                <UserCheck className="w-5.5 h-5.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider text-[#CD0B20]">
                  Untuk Guru, Staf &amp; Pimpinan
                </span>
                <h2 className="font-display text-[17px] font-extrabold text-zinc-950 leading-tight mt-0.5">
                  {user ? `Buka Dashboard (${user.nama?.split(' ')[0]})` : 'Masuk Guru & Staf (NIP)'}
                </h2>
              </div>
            </div>
            <span className="w-8 h-8 rounded-full bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0 mt-1">
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>

          <p className="text-[12.5px] text-zinc-600 leading-relaxed">
            Ajukan <strong>Surat Tugas</strong>, <strong>Pengantar Lomba</strong>,{' '}
            <strong>Dispen Siswa</strong>, unggah <strong>Sertifikat</strong>, cek{' '}
            <strong>Disposisi</strong> &amp; <strong>Tagihan Perpus</strong>.
          </p>

          <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-xs font-bold text-[#CD0B20]">
            <span>{user ? 'Lanjut ke Panel Kerja Anda' : 'Login pakai NIP & Password'}</span>
            <span>Masuk →</span>
          </div>
        </button>

        {/* B. KARTU 2: KHUSUS SISWA, ALUMNI, MAHASISWA & TAMU */}
        <button
          type="button"
          onClick={onGoToPublic || onPrimaryAccess}
          className="w-full rounded-2xl bg-white border border-zinc-200/95 p-4 text-left shadow-[0_6px_18px_-12px_rgba(15,23,42,0.12)] active:scale-[0.985] transition-transform cursor-pointer space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-zinc-900 text-[#FFE082] flex items-center justify-center shrink-0">
                <GraduationCap className="w-5.5 h-5.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                  Tanpa Login · Akses Cepat
                </span>
                <h2 className="font-display text-[17px] font-extrabold text-zinc-950 leading-tight mt-0.5">
                  Layanan Siswa, Alumni &amp; Tamu
                </h2>
              </div>
            </div>
            <span className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0 mt-1">
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>

          <p className="text-[12.5px] text-zinc-600 leading-relaxed">
            Ajukan <strong>SKKB</strong>, <strong>Siswa Aktif</strong>,{' '}
            <strong>Kartu Syarat Ijazah</strong>, <strong>Observasi / Riset</strong>, dan{' '}
            <strong>Lacak Status Resi</strong>.
          </p>

          <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-xs font-bold text-zinc-800">
            <span>Langsung isi formulir tanpa akun</span>
            <span>Buka →</span>
          </div>
        </button>

        {/* C. PINTASAN CEPAT 4 TOMBOL (RINGKAS & LANGSUNG TERPAKAI) */}
        <section aria-label="Pintasan Cepat" className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-zinc-200/90 text-left active:scale-[0.98] transition-transform cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
              <Search className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-900 truncate">Lacak Resi</p>
              <p className="text-[10.5px] text-zinc-500 truncate">Cek progres surat</p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenVideo}
            className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-zinc-200/90 text-left active:scale-[0.98] transition-transform cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-900 truncate">Panduan</p>
              <p className="text-[10.5px] text-zinc-500 truncate">Cara pakai singkat</p>
            </div>
          </button>

          <a
            href="tel:+62281632138"
            className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-zinc-200/90 text-left active:scale-[0.98] transition-transform"
          >
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-900 truncate">Telepon TU</p>
              <p className="text-[10.5px] text-zinc-500 font-mono truncate">(0281) 632138</p>
            </div>
          </a>

          <a
            href="mailto:office@smktelkom-pwt.sch.id"
            className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-zinc-200/90 text-left active:scale-[0.98] transition-transform"
          >
            <span className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-900 truncate">Email TU</p>
              <p className="text-[10.5px] text-zinc-500 truncate">office@smktelkom...</p>
            </div>
          </a>
        </section>

        {/* D. 3 LANGKAH MUDAH (LANGSUNG TERBACA, TANPA PERLU KLIK ACCORDION) */}
        <section
          aria-label="Cara Penggunaan Singkat"
          className="rounded-2xl bg-white border border-zinc-200/90 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[14.5px] font-bold text-zinc-950">
              Cara Pakai dalam 3 Langkah
            </h2>
            <span className="text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              Simpel
            </span>
          </div>

          <ol className="space-y-2.5 text-xs text-zinc-600">
            <li className="flex items-start gap-2.5">
              <span className="w-5.5 h-5.5 rounded-full bg-[#CD0B20] text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div>
                <p className="font-bold text-zinc-900">Pilih Menu Sesuai Peran</p>
                <p className="text-[11.5px] leading-snug mt-0.5">
                  Guru/Staf klik <strong>Masuk Guru &amp; Staf (NIP)</strong>; Siswa/Tamu klik{' '}
                  <strong>Layanan Siswa &amp; Tamu</strong>.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5.5 h-5.5 rounded-full bg-[#CD0B20] text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                <p className="font-bold text-zinc-900">Isi Formulir Singkat</p>
                <p className="text-[11.5px] leading-snug mt-0.5">
                  Nama guru &amp; siswa tinggal pilih dari daftar, format surat dirapikan otomatis.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5.5 h-5.5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-bold text-zinc-900">Pantau &amp; Cetak Kapan Saja</p>
                <p className="text-[11.5px] leading-snug mt-0.5">
                  Data langsung masuk ke Tata Usaha dan siap dicetak dengan Kop Fisik maupun Kop Digital.
                </p>
              </div>
            </li>
          </ol>
        </section>

        {/* E. KARTU KAMPUS & KONTAK RINGKAS (LAZY-LOADED, SUPER RINGAN) */}
        <section className="rounded-2xl bg-white border border-zinc-200/90 overflow-hidden">
          {heroGateImg && (
            <div className="relative h-32 bg-zinc-900">
              <ResilientImage
                src={heroGateImg}
                alt="Gerbang SMK Telkom Purwokerto"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute inset-x-3.5 bottom-2.5 text-white">
                <p className="font-display text-sm font-bold leading-tight">
                  SMK Telkom Purwokerto
                </p>
                <p className="text-[11px] text-white/85">
                  Yayasan Pendidikan Telkom · Terakreditasi A
                </p>
              </div>
            </div>
          )}
          <div className="p-3.5 space-y-2 text-xs text-zinc-600">
            <p className="flex items-start gap-2 leading-relaxed">
              <MapPin className="w-3.5 h-3.5 text-[#CD0B20] shrink-0 mt-0.5" aria-hidden="true" />
              <span>Jl. D.I. Panjaitan No. 128, Purwokerto Selatan, Kab. Banyumas 53147</span>
            </p>
            <p className="text-[11px] text-zinc-400 pt-1 border-t border-zinc-100">
              © 2026 Tata Usaha SMK Telkom Purwokerto · office@smktelkom-pwt.sch.id
            </p>
          </div>
        </section>
      </main>

      {/* 4. BOTTOM NAV BAR PERMANEN & RINGAN (SELALU ADA DI MOBILE) */}
      <nav
        aria-label="Navigasi Utama Aplikasi Mobile"
        className="fixed inset-x-0 bottom-0 z-50 bg-white border-t border-zinc-200 shadow-[0_-4px_18px_-8px_rgba(15,23,42,0.14)] pb-safe overflow-visible"
      >
        <div className="grid grid-cols-5 h-[62px] max-w-md mx-auto px-1.5 items-end overflow-visible">
          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-600 hover:text-zinc-950 active:scale-95 transition-transform cursor-pointer"
          >
            <FileCheck2 className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">Layanan</span>
          </button>

          <button
            type="button"
            onClick={onGoToPublic || onPrimaryAccess}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-600 hover:text-zinc-950 active:scale-95 transition-transform cursor-pointer"
          >
            <Search className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">Cek Resi</span>
          </button>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-current="page"
            aria-label="Beranda"
            className="relative h-full flex flex-col items-center justify-end pb-2 active:scale-95 transition-transform cursor-pointer select-none"
          >
            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-[52px] h-[52px] rounded-[17px] bg-[#CD0B20] border-[3.5px] border-white shadow-[0_6px_16px_-4px_rgba(205,11,32,0.45)] flex items-center justify-center">
              <Home className="w-5 h-5 text-white stroke-[2.2]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-bold text-[#CD0B20] leading-none">
              Beranda
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenVideo}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-600 hover:text-zinc-950 active:scale-95 transition-transform cursor-pointer"
          >
            <Play className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium leading-none">Panduan</span>
          </button>

          <button
            type="button"
            onClick={onPrimaryAccess}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-600 hover:text-[#CD0B20] active:scale-95 transition-transform cursor-pointer"
          >
            {user ? (
              <LayoutGrid className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            ) : (
              <LogIn className="w-[19px] h-[19px] stroke-[1.9]" aria-hidden="true" />
            )}
            <span className="text-[10.5px] font-medium leading-none">
              {user ? 'Panel' : 'Masuk'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
