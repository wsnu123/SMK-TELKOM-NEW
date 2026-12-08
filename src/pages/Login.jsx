import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login({ onBackToLobby, onLoginSuccess, onGoToPublic }) {
  const { loginWithNip, loginWithGoogle, isFirebaseConfigured } = useAuth();

  const [nip, setNip] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoadingNip, setIsLoadingNip] = useState(false);
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);

  const handleGoogleSubmit = async () => {
    setErrorMessage('');
    setIsLoadingGoogle(true);
    try {
      const result = await loginWithGoogle();
      if (!result.success) {
        setErrorMessage(result.message || 'Gagal masuk dengan akun Google.');
      } else if (onLoginSuccess) {
        onLoginSuccess();
      }
    } finally {
      setIsLoadingGoogle(false);
    }
  };

  const handleNipSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setIsLoadingNip(true);

    try {
      const result = await loginWithNip(nip, password);
      if (!result.success) {
        setErrorMessage(result.message || 'NIP atau Password tidak valid.');
      } else if (onLoginSuccess) {
        onLoginSuccess();
      }
    } finally {
      setIsLoadingNip(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-[#1F2937] flex flex-col">
      {/* Top Header Ringkas dengan 2 Logo Resmi */}
      <header className="bg-white border-b border-zinc-200 px-4 sm:px-6 h-16 flex items-center">
        <div className="max-w-[1360px] w-full mx-auto flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToLobby}
            aria-label="Kembali ke beranda SMK Telkom Purwokerto"
            className="flex items-center shrink-0"
          >
            <img
              src="/logo-smk-telkom.png"
              alt="Logo SMK Telkom Purwokerto"
              className="h-9 sm:h-10 w-auto object-contain shrink-0"
            />
          </button>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs sm:text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kembali ke Home</span>
            </button>

            <div className="hidden sm:block h-5 w-px bg-zinc-200 shrink-0" aria-hidden="true" />

            <img
              src="/logo-nextgen-telkom.png"
              alt="Logo NextGen Telkom"
              className="hidden sm:block h-7 sm:h-8 w-auto object-contain shrink-0"
            />
          </div>
        </div>
      </header>

      {/* Form Login Internal: Firebase Cloud Google Sign-In + NIP & Password */}
      <main className="flex-1 flex flex-col justify-center items-center p-4 sm:p-6">
        <div className="w-full max-w-[430px] space-y-5">
          <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-sm overflow-hidden">
            <div className="h-1.5 w-full bg-[#CD0B20]" aria-hidden="true" />

            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-1.5 text-center">
                <p className="text-xs font-semibold text-[#CD0B20] tracking-wide">
                  SMK Telkom Purwokerto
                </p>
                <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900">
                  Login Internal Sekolah
                </h1>
                <p className="text-xs sm:text-sm text-zinc-500">
                  Akses Kepala Sekolah, Waka, Kepala TU, Admin TU, serta Bapak/Ibu Guru &amp; TPA
                  secara real-time lintas perangkat.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-[#CD0B20] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Login Utama Cloud Firebase (Google Auth Asli) */}
              {isFirebaseConfigured && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handleGoogleSubmit}
                    disabled={isLoadingGoogle || isLoadingNip}
                    className="w-full h-11 inline-flex items-center justify-center gap-2.5 px-4 text-sm font-semibold text-zinc-900 bg-white hover:bg-zinc-50 border border-zinc-300 rounded-xl transition-colors disabled:opacity-60"
                  >
                    {isLoadingGoogle ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
                        <span>Menghubungkan ke Firebase...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                          />
                        </svg>
                        <span>Masuk dengan Akun Google (Firebase Cloud)</span>
                      </>
                    )}
                  </button>
                  <p className="text-[11px] text-center text-zinc-500">
                    Direkomendasikan untuk sinkronisasi real-time lintas perangkat menggunakan akun
                    Google sekolah yang terdaftar.
                  </p>

                  <div className="relative py-1">
                    <div className="absolute inset-0 flex items-center" aria-hidden="true">
                      <div className="w-full border-t border-zinc-200" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-3 text-[11px] font-medium text-zinc-400">
                        atau masuk dengan NIP &amp; Password
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Form NIP & Password */}
              <form onSubmit={handleNipSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="login-nip"
                    className="block text-xs font-semibold text-zinc-800 mb-1.5"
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
                      placeholder="Masukkan NIP guru atau username"
                      className="w-full h-11 pl-10 pr-3.5 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-zinc-800 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      className="w-full h-11 pl-10 pr-11 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 flex items-center justify-center transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoadingNip || isLoadingGoogle}
                  className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60"
                >
                  {isLoadingNip ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Memverifikasi...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" aria-hidden="true" />
                      <span>Masuk Portal Internal</span>
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Pendaftaran akun hanya dapat dilakukan oleh Super Admin.</span>
              </div>

              {onGoToPublic && (
                <div className="pt-3 border-t border-zinc-100 text-center">
                  <p className="text-xs text-zinc-500 mb-1.5">
                    Tamu dari instansi luar atau masyarakat umum?
                  </p>
                  <button
                    type="button"
                    onClick={onGoToPublic}
                    className="text-xs font-semibold text-[#CD0B20] hover:text-[#A8091A] hover:underline"
                  >
                    Buka Portal Layanan Tamu / Umum →
                  </button>
                </div>
              )}
            </div>
          </div>

          <p className="text-center text-xs text-zinc-500">
            © 2026 SMK Telkom Purwokerto • Telkom Schools
          </p>
        </div>
      </main>
    </div>
  );
}
