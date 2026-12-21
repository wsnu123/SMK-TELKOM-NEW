import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';

export default function ChangePasswordModal({ isOpen, onClose, user, onChangePassword }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const onCloseRef = useRef(onClose);
  const submittingRef = useRef(submitting);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    submittingRef.current = submitting;
  }, [submitting]);

  useEffect(() => {
    if (!isOpen) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setErrorMsg('');
    setSuccessMsg('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submittingRef.current) {
        onCloseRef.current?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!currentPassword.trim()) {
      setErrorMsg('Password saat ini wajib diisi.');
      return;
    }
    if (newPassword.trim().length < 4) {
      setErrorMsg('Password baru minimal 4 karakter.');
      return;
    }
    if (newPassword.trim() === currentPassword.trim()) {
      setErrorMsg('Password baru harus berbeda dari password saat ini.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setErrorMsg('Konfirmasi password baru tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onChangePassword(currentPassword.trim(), newPassword.trim());
      if (!res?.success) {
        setErrorMsg(res?.message || 'Gagal memperbarui password.');
        return;
      }
      setSuccessMsg(res.message || 'Password berhasil diperbarui.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 w-full bg-[#CD0B20]" aria-hidden="true" />

        <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200/80 text-[#CD0B20] flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="change-password-title"
                className="font-display text-base font-bold text-zinc-950 leading-tight"
              >
                Ubah Password Akun
              </h2>
              <p className="text-[11px] text-zinc-500 truncate">
                {user?.nama} · <span className="font-mono">{user?.nip}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!submitting) onClose();
            }}
            aria-label="Tutup modal ubah password"
            className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="px-3 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between gap-2 text-xs">
            <span className="text-zinc-500">Peran Akun</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900">
              <ShieldCheck className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
              {user?.role || 'Pegawai'}
            </span>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#CD0B20] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Password Saat Ini */}
          <div>
            <label
              htmlFor="cp-current"
              className="block text-xs font-semibold text-zinc-800 mb-1.5"
            >
              Password Saat Ini
            </label>
            <div className="relative">
              <input
                id="cp-current"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan password saat ini"
                className="w-full h-10 pl-3.5 pr-10 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((p) => !p)}
                aria-label={showCurrent ? 'Sembunyikan password saat ini' : 'Tampilkan password saat ini'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Password Baru */}
          <div>
            <label
              htmlFor="cp-new"
              className="block text-xs font-semibold text-zinc-800 mb-1.5"
            >
              Password Baru
            </label>
            <div className="relative">
              <input
                id="cp-new"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 4 karakter"
                className="w-full h-10 pl-3.5 pr-10 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowNew((p) => !p)}
                aria-label={showNew ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Konfirmasi Password Baru */}
          <div>
            <label
              htmlFor="cp-confirm"
              className="block text-xs font-semibold text-zinc-800 mb-1.5"
            >
              Konfirmasi Password Baru
            </label>
            <div className="relative">
              <input
                id="cp-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password baru"
                className="w-full h-10 pl-3.5 pr-10 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((p) => !p)}
                aria-label={
                  showConfirm
                    ? 'Sembunyikan konfirmasi password'
                    : 'Tampilkan konfirmasi password'
                }
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-9 px-4 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <span>Simpan Password</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
