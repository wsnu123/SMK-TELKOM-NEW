import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  FileText,
  Home,
  Loader2,
  Lock,
  LogIn,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PUSTAKAWAN_CONFIG } from '../seeds/pegawaiDirectory';

import heroExecutiveBgImg from '../assets/images/telkom_hero_executive_red_1796653532446.jpg';

const HERO_EXECUTIVE_BG_IMG = heroExecutiveBgImg;
const REAL_GATE_PHOTO = '/assets/aistudio/image_0f326952.png';

export default function Login({ onBackToLobby, onLoginSuccess, onGoToPublic }) {
  const { loginWithNip } = useAuth();

  const [loginMode, setLoginMode] = useState('pegawai'); // 'pegawai' | 'perpustakaan'
  const [nip, setNip] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [bgError, setBgError] = useState(false);
  const [gateError, setGateError] = useState(false);

  const isPerpusMode = loginMode === 'perpustakaan';

  const handleSelectLoginMode = (nextMode) => {
    setLoginMode(nextMode);
    setErrorMessage('');
    setNip('');
    setPassword('');
  };

  const handleNipSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (
      isPerpusMode &&
      String(nip || '').trim().toLowerCase() !== PUSTAKAWAN_CONFIG.nip.toLowerCase()
    ) {
      setErrorMessage(
        `Menu Login Guru Perpustakaan hanya khusus untuk akun resmi ${PUSTAKAWAN_CONFIG.nama}.`
      );
      return;
    }

    setIsLoading(true);

    try {
      const result = await loginWithNip(nip, password);
      if (!result.success) {
        setErrorMessage(result.message || 'NIP atau kata sandi tidak sesuai.');
      } else if (onLoginSuccess) {
        onLoginSuccess();
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] lg:bg-white text-zinc-900 grid grid-cols-1 lg:grid-cols-12">
      {/* Panel Brand Merah Telkom (#CD0B20) Desktop */}
      <aside className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-[#CD0B20] text-white flex-col justify-between p-10 xl:p-14">
        {!bgError && (
          <img
            src={HERO_EXECUTIVE_BG_IMG}
            alt=""
            aria-hidden="true"
            onError={() => setBgError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#9E0618]/88 via-[#CD0B20]/70 to-[#780412]/90"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToLobby}
            aria-label="Kembali ke beranda SMK Telkom Purwokerto"
            className="inline-flex items-center gap-3.5 group cursor-pointer"
          >
            <img
              src="/logo-smk-telkom.png"
              alt="Logo SMK Telkom Purwokerto"
              className="h-9 w-auto object-contain brightness-0 invert transition-opacity group-hover:opacity-85"
            />
          </button>

          <img
            src="/logo-nextgen-telkom.png"
            alt="Telkom Schools NextGen"
            className="h-7 w-auto object-contain brightness-0 invert opacity-95"
          />
        </div>

        <div className="relative z-10 my-auto py-8 max-w-xl space-y-7">
          <div className="space-y-3.5">
            <div className="flex items-center gap-3">
              <span className="w-8 h-[2px] bg-[#FFE082]" aria-hidden="true" />
              <span className="text-[11px] font-bold tracking-[0.14em] uppercase text-white/85">
                Sistem Administrasi &amp; Persuratan
              </span>
            </div>

            <h2 className="font-display text-3xl xl:text-[42px] font-extrabold tracking-[-0.025em] leading-[1.08] text-white drop-shadow-[0_6px_24px_rgba(90,0,10,0.3)]">
              Portal Internal{' '}
              <span className="bg-gradient-to-r from-[#FFF3C4] via-[#FFE082] to-[#FFD25A] bg-clip-text text-transparent">
                SMK Telkom Purwokerto
              </span>
              <span className="text-white">.</span>
            </h2>

            <p className="text-sm xl:text-[15px] text-white/90 leading-relaxed max-w-lg">
              Satu ruang kerja terpadu untuk pengelolaan surat masuk, surat keluar, disposisi
              pimpinan, penjadwalan fasilitas, serta data induk sekolah.
            </p>
          </div>

          {!gateError && (
            <figure className="overflow-hidden rounded-2xl border border-white/25 bg-black/15 shadow-[0_24px_50px_-16px_rgba(70,0,8,0.55)]">
              <div className="aspect-[16/9] w-full overflow-hidden">
                <img
                  src={REAL_GATE_PHOTO}
                  alt="Gerbang Kawasan Pendidikan Telkom Terpadu — SMK Telkom Purwokerto"
                  onError={() => setGateError(true)}
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <figcaption className="px-4 py-2.5 bg-[#6E0410]/85 backdrop-blur-xs border-t border-white/15 flex items-center justify-between gap-3 text-xs text-white/90">
                <span className="font-medium truncate">
                  Kawasan Pendidikan Telkom Terpadu
                </span>
                <span className="text-white/70 shrink-0">Purwokerto</span>
              </figcaption>
            </figure>
          )}
        </div>

        <div className="relative z-10 pt-5 border-t border-white/20 flex items-center justify-between gap-4 text-xs text-white/80">
          <span>Jl. DI Panjaitan No. 128, Purwokerto</span>
          <span>Yayasan Pendidikan Telkom</span>
        </div>
      </aside>

      {/* Panel Form Masuk */}
      <div className="lg:col-span-6 xl:col-span-5 bg-[#F7F8FA] lg:bg-white flex flex-col justify-between min-h-screen relative">
        {/* Header Brand Mobile Pro Max — Senada dengan MobileLobbyApp */}
        <div className="lg:hidden relative overflow-hidden bg-[#CD0B20] text-white px-5 pt-5 pb-16">
          {!bgError && (
            <img
              src={HERO_EXECUTIVE_BG_IMG}
              alt=""
              aria-hidden="true"
              fetchPriority="high"
              onError={() => setBgError(true)}
              className="absolute inset-0 w-full h-full object-cover object-[60%_48%]"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-b from-[#CD0B20]/75 via-[#CD0B20]/35 to-[#9E0718]/80"
            aria-hidden="true"
          />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-xs font-semibold text-white active:scale-95 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Beranda</span>
            </button>

            <img
              src="/logo-smk-telkom.png"
              alt="Logo SMK Telkom Purwokerto"
              className="h-7 w-auto object-contain brightness-0 invert"
            />
          </div>

          <div className="relative z-10 mt-6 space-y-1">
            <h2 className="font-display text-[25px] font-bold tracking-tight text-white leading-tight">
              Portal Pegawai
            </h2>
            <p className="text-[13px] text-white/90 leading-relaxed max-w-[270px]">
              Masuk dengan NIP resmi untuk mengelola persuratan sekolah.
            </p>
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-between px-4 sm:px-8 lg:px-12 xl:px-16 pb-8 lg:py-6 bg-[#F5F6F8] lg:bg-white rounded-t-[30px] lg:rounded-none -mt-8 lg:mt-0 relative z-10">
          {/* Navigasi Atas Desktop */}
          <header className="hidden lg:flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-zinc-300/95 shadow-2xs text-xs sm:text-sm font-bold text-zinc-800 hover:border-[#CD0B20] hover:text-[#CD0B20] hover:bg-red-50/50 active:scale-[0.98] transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </button>
          </header>

          {/* Kartu Form Login Utama */}
          <main className="w-full max-w-[410px] mx-auto mt-5 lg:my-auto relative z-10 bg-white lg:bg-transparent rounded-[24px] lg:rounded-none border border-zinc-200/80 lg:border-0 shadow-[0_18px_40px_-20px_rgba(15,23,42,0.16)] lg:shadow-none p-5 sm:p-7 lg:p-0 lg:py-10">
            <div className="space-y-2 mb-5 sm:mb-6">
              <div className="hidden lg:inline-flex items-center gap-2">
                <span
                  className={`w-5 h-[2px] ${isPerpusMode ? 'bg-emerald-600' : 'bg-[#CD0B20]'}`}
                  aria-hidden="true"
                />
                <span
                  className={`text-xs font-bold tracking-[0.1em] uppercase ${
                    isPerpusMode ? 'text-emerald-700' : 'text-[#CD0B20]'
                  }`}
                >
                  {isPerpusMode ? 'Login Guru Perpustakaan' : 'Login Pegawai & Staf'}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-[30px] font-extrabold tracking-tight text-zinc-950 leading-tight">
                {isPerpusMode ? 'Portal Perpustakaan' : 'Masuk ke Akun Anda'}
              </h1>
              <p className="text-xs sm:text-sm text-zinc-500 leading-relaxed">
                {isPerpusMode
                  ? 'Akses khusus pengelolaan tagihan buku perpustakaan & unggah data tagihan.'
                  : 'Masukkan NIP atau username resmi beserta kata sandi dari Tata Usaha.'}
              </p>
            </div>

            {/* Pemilih Menu Login: Pegawai & TU vs Guru Perpustakaan */}
            <div
              role="tablist"
              aria-label="Pilih jenis login portal"
              className="grid grid-cols-2 gap-1.5 p-1 mb-5 rounded-xl bg-zinc-100 border border-zinc-200/80"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isPerpusMode}
                onClick={() => handleSelectLoginMode('pegawai')}
                className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  !isPerpusMode
                    ? 'bg-white text-[#CD0B20] shadow-xs border border-zinc-200/70'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Pegawai &amp; TU</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isPerpusMode}
                onClick={() => handleSelectLoginMode('perpustakaan')}
                className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  isPerpusMode
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-zinc-600 hover:text-emerald-700'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Guru Perpustakaan</span>
              </button>
            </div>

            {isPerpusMode && (
              <div className="mb-5 p-3.5 rounded-xl bg-emerald-50/90 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
                <BookOpen className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="font-bold text-emerald-950">{PUSTAKAWAN_CONFIG.nama}</p>
                  <p className="text-emerald-800/90 leading-relaxed">
                    Akses resmi khusus Guru Perpustakaan untuk mengatur tagihan buku perpustakaan
                    &amp; upload data. Masukkan NIP dan kata sandi Anda.
                  </p>
                </div>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mb-5 px-3.5 py-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-[#B40A1C] flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form key={loginMode} onSubmit={handleNipSubmit} noValidate className="space-y-4 sm:space-y-5">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-nip"
                  className="block text-[13px] font-semibold text-zinc-800"
                >
                  NIP / Username
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-nip"
                    type="text"
                    autoComplete={isPerpusMode ? 'off' : 'username'}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder={
                      isPerpusMode
                        ? 'Masukkan NIP Guru Perpustakaan'
                        : 'Contoh: 07790022 atau username'
                    }
                    className="w-full h-12 pl-10 pr-4 text-[15px] sm:text-sm font-mono bg-zinc-50/70 border border-zinc-300 rounded-xl text-zinc-950 placeholder:font-sans placeholder:text-zinc-400 focus:bg-white focus:border-[#CD0B20] focus:ring-4 focus:ring-red-500/10 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-[13px] font-semibold text-zinc-800"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isPerpusMode ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full h-12 pl-10 pr-12 text-[15px] sm:text-sm bg-zinc-50/70 border border-zinc-300 rounded-xl text-zinc-950 placeholder:text-zinc-400 focus:bg-white focus:border-[#CD0B20] focus:ring-4 focus:ring-red-500/10 outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className={`w-full h-12 inline-flex items-center justify-center gap-2 px-5 text-sm font-bold text-white active:scale-[0.99] rounded-xl transition-all disabled:opacity-60 mt-2 cursor-pointer ${
                  isPerpusMode
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-[0_10px_24px_-8px_rgba(5,150,105,0.45)]'
                    : 'bg-[#CD0B20] hover:bg-[#AE091B] shadow-[0_10px_24px_-8px_rgba(205,11,32,0.5)]'
                }`}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Memverifikasi akun...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {isPerpusMode ? 'Masuk Portal Perpustakaan' : 'Masuk Portal Internal'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-4 text-[11px] sm:text-xs text-zinc-500 leading-relaxed">
              Pendaftaran akun atau reset kata sandi hanya dilakukan oleh Petugas Administrasi Tata Usaha.
            </p>

            {onGoToPublic && (
              <div className="mt-6 pt-5 border-t border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-xs sm:text-[13px] text-zinc-500">
                  Siswa, alumni, atau mahasiswa?
                </span>
                <button
                  type="button"
                  onClick={onGoToPublic}
                  className="inline-flex items-center justify-center sm:justify-start gap-1.5 h-10 sm:h-auto px-4 sm:px-0 rounded-xl sm:rounded-none bg-red-50 sm:bg-transparent text-xs sm:text-[13px] font-bold text-[#CD0B20] hover:text-[#A8091A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Buka Portal Layanan Publik</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </main>

          {/* Footer Bawah */}
          <footer className="mt-6 lg:mt-0 pb-24 lg:pb-0 flex items-center justify-center sm:justify-between gap-4 text-xs text-zinc-400">
            <span>© 2026 SMK Telkom Purwokerto</span>
            <span className="hidden sm:inline">Tata Usaha &amp; Persuratan</span>
          </footer>
        </div>
      </div>

      {/* Bottom Navigation Bar Selalu Ada di Mobile */}
      <nav
        aria-label="Navigasi Cepat Login Mobile"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/98 border-t border-zinc-200/90 shadow-[0_-6px_24px_-10px_rgba(15,23,42,0.14)] pb-safe overflow-visible"
      >
        <div className="grid grid-cols-3 h-[62px] max-w-md mx-auto px-3 items-end overflow-visible">
          <button
            type="button"
            onClick={onGoToPublic || onBackToLobby}
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-500 hover:text-zinc-900 cursor-pointer select-none"
          >
            <span className="inline-flex items-center justify-center w-9 h-7 rounded-xl">
              <FileText className="w-[19px] h-[19px]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-medium leading-none">Layanan</span>
          </button>

          <button
            type="button"
            onClick={onBackToLobby}
            aria-label="Kembali ke Beranda"
            className="relative h-full flex flex-col items-center justify-end pb-2 group cursor-pointer select-none"
          >
            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-[52px] h-[52px] rounded-[17px] bg-gradient-to-br from-[#18181B] to-[#09090B] group-hover:from-[#CD0B20] group-hover:to-[#A8091A] border-[3.5px] border-white shadow-[0_8px_18px_-4px_rgba(15,23,42,0.3)] flex items-center justify-center transition-all">
              <Home className="w-5 h-5 text-[#FFE082] group-hover:text-white stroke-[2.2]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-bold text-zinc-900 leading-none">Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-current="page"
            className="h-full flex flex-col items-center justify-end pb-2 gap-1 text-[#CD0B20] cursor-pointer select-none"
          >
            <span className="inline-flex items-center justify-center w-9 h-7 rounded-xl bg-red-50">
              <LogIn className="w-[19px] h-[19px] stroke-[2.3]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-bold leading-none">Masuk</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
