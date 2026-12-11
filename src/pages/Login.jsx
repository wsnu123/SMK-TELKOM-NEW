import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const HERO_EXECUTIVE_BG_IMG = '/src/assets/images/telkom_hero_executive_red_1796653532446.jpg';
const REAL_GATE_PHOTO = '/assets/aistudio/image_0f326952.png';

export default function Login({ onBackToLobby, onLoginSuccess, onGoToPublic }) {
  const { loginWithNip } = useAuth();

  const [nip, setNip] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [bgError, setBgError] = useState(false);
  const [gateError, setGateError] = useState(false);

  const handleNipSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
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
    <div className="min-h-screen bg-white text-zinc-900 grid grid-cols-1 lg:grid-cols-12">
      {/* Panel Brand Merah Telkom (#CD0B20) Senada dengan Beranda Utama */}
      <aside className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-[#CD0B20] text-white flex-col justify-between p-10 xl:p-14">
        {/* Latar Arsitektur Kaca Merah Telkom yang Sama dengan Lobby */}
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

        {/* Baris Logo Bersih (Putih Transparan Tanpa Kotak Stiker) */}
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

        {/* Konten Tengah: Headline Editorial + Bingkai Foto Asli Gerbang SMK Telkom Purwokerto */}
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

          {/* Foto Asli Gerbang Kawasan Pendidikan Telkom dalam Rasio Proporsional */}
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

        {/* Footer Panel Kiri */}
        <div className="relative z-10 pt-5 border-t border-white/20 flex items-center justify-between gap-4 text-xs text-white/80">
          <span>Jl. DI Panjaitan No. 128, Purwokerto</span>
          <span>Yayasan Pendidikan Telkom</span>
        </div>
      </aside>

      {/* Panel Form Masuk Kanan */}
      <div className="lg:col-span-6 xl:col-span-5 bg-white flex flex-col justify-between min-h-screen relative">
        {/* Garis Aksen Merah Telkom Tipis di Atas */}
        <div
          className="h-1 w-full bg-gradient-to-r from-[#CD0B20] via-[#E11D35] to-[#A8091A] lg:hidden"
          aria-hidden="true"
        />

        <div className="flex-1 flex flex-col justify-between px-6 py-6 sm:px-10 lg:px-12 xl:px-16">
          {/* Navigasi Atas Ringkas */}
          <header className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-zinc-600 hover:text-[#CD0B20] transition-colors py-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </button>

            <img
              src="/logo-smk-telkom.png"
              alt="Logo SMK Telkom Purwokerto"
              className="h-7 w-auto object-contain lg:hidden"
            />
          </header>

          {/* Form Login Utama */}
          <main className="w-full max-w-[390px] mx-auto my-auto py-10">
            <div className="space-y-2.5 mb-8">
              <div className="inline-flex items-center gap-2">
                <span className="w-5 h-[2px] bg-[#CD0B20]" aria-hidden="true" />
                <span className="text-xs font-bold tracking-[0.1em] uppercase text-[#CD0B20]">
                  Login Pegawai &amp; Staf
                </span>
              </div>
              <h1 className="font-display text-[30px] font-extrabold tracking-tight text-zinc-950 leading-tight">
                Masuk ke Akun Anda
              </h1>
              <p className="text-sm text-zinc-500 leading-relaxed">
                Masukkan NIP atau username resmi beserta kata sandi dari Tata Usaha.
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-[#B40A1C] flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleNipSubmit} noValidate className="space-y-5">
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
                    autoComplete="username"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder="Contoh: 07790022 atau username"
                    className="w-full h-12 pl-10 pr-4 text-sm font-mono bg-zinc-50/70 border border-zinc-300 rounded-xl text-zinc-950 placeholder:font-sans placeholder:text-zinc-400 focus:bg-white focus:border-[#CD0B20] focus:ring-4 focus:ring-red-500/10 outline-none transition-all"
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
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full h-12 pl-10 pr-12 text-sm bg-zinc-50/70 border border-zinc-300 rounded-xl text-zinc-950 placeholder:text-zinc-400 focus:bg-white focus:border-[#CD0B20] focus:ring-4 focus:ring-red-500/10 outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 flex items-center justify-center transition-colors cursor-pointer"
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
                className="w-full h-12 inline-flex items-center justify-center gap-2 px-5 text-sm font-bold text-white bg-[#CD0B20] hover:bg-[#AE091B] rounded-xl shadow-[0_10px_24px_-8px_rgba(205,11,32,0.5)] transition-all disabled:opacity-60 mt-2 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Memverifikasi akun...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk Portal Internal</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-5 text-xs text-zinc-500 leading-relaxed">
              Pendaftaran akun atau reset kata sandi hanya dilakukan oleh Petugas Administrasi Tata Usaha.
            </p>

            {onGoToPublic && (
              <div className="mt-8 pt-6 border-t border-zinc-200/80 flex items-center justify-between gap-4">
                <span className="text-[13px] text-zinc-500">Tamu, siswa, atau instansi luar?</span>
                <button
                  type="button"
                  onClick={onGoToPublic}
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#CD0B20] hover:text-[#A8091A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Portal Layanan Tamu</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </main>

          {/* Footer Bawah */}
          <footer className="flex items-center justify-between gap-4 text-xs text-zinc-400">
            <span>© 2026 SMK Telkom Purwokerto</span>
            <span className="hidden sm:inline">Tata Usaha &amp; Persuratan</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
