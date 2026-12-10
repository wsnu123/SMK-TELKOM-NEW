import { createContext, useContext, useEffect, useState } from 'react';
import {
  changeServerPassword,
  fetchCurrentSession,
  loginWithServerNip,
  logoutServerSession,
} from '../services/apiClient';
import { DEMO_STORAGE_KEYS, isFirebaseConfigured } from '../firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Verifikasi sesi HttpOnly cookie dari server saat aplikasi dimuat (tetap aktif setelah refresh)
  useEffect(() => {
    let active = true;

    // Bersihkan sisa sesi plaintext lama dari localStorage bila masih ada
    try {
      localStorage.removeItem(DEMO_STORAGE_KEYS.SESSION);
    } catch {
      // Abaikan
    }

    (async () => {
      try {
        const res = await fetchCurrentSession();
        if (!active) return;
        if (res?.authenticated && res?.user) {
          setUser(res.user);
        } else {
          setUser(null);
        }
      } catch (err) {
        console.warn('Gagal memeriksa sesi server:', err);
        if (active) setUser(null);
      } finally {
        if (active) setAuthReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  /**
   * Login resmi menggunakan NIP & Password yang diverifikasi di server (scrypt + HttpOnly Cookie).
   */
  const loginWithNip = async (nipInput, passwordInput) => {
    const cleanNip = String(nipInput || '').trim();
    const cleanPassword = String(passwordInput || '').trim();

    if (!cleanNip || !cleanPassword) {
      return { success: false, message: 'NIP / Username dan Password wajib diisi.' };
    }

    try {
      const result = await loginWithServerNip(cleanNip, cleanPassword);
      if (result.success && result.user) {
        setUser(result.user);
        return { success: true, user: result.user };
      }
      return {
        success: false,
        message:
          result.message ||
          'NIP / Username atau Password tidak sesuai. Gunakan akun resmi yang terdaftar.',
      };
    } catch (error) {
      console.error('Kesalahan saat login NIP:', error);
      return {
        success: false,
        message: 'Tidak dapat terhubung ke server autentikasi. Coba lagi sesaat.',
      };
    }
  };

  /**
   * Ubah kata sandi akun aktif secara aman di server (di-hash ulang dengan scrypt).
   */
  const changePassword = async (currentPasswordInput, newPasswordInput) => {
    if (!user?.nip) {
      return { success: false, message: 'Sesi login tidak ditemukan.' };
    }
    const cleanCurrent = String(currentPasswordInput || '').trim();
    const cleanNew = String(newPasswordInput || '').trim();

    if (!cleanCurrent || !cleanNew) {
      return { success: false, message: 'Password saat ini dan password baru wajib diisi.' };
    }
    if (cleanNew.length < 4) {
      return { success: false, message: 'Password baru minimal 4 karakter.' };
    }
    if (cleanCurrent === cleanNew) {
      return { success: false, message: 'Password baru harus berbeda dari password saat ini.' };
    }

    try {
      return await changeServerPassword(cleanCurrent, cleanNew);
    } catch (error) {
      console.error('Kesalahan saat mengubah password:', error);
      return { success: false, message: 'Terjadi kesalahan saat menyimpan password baru.' };
    }
  };

  const logout = async () => {
    try {
      await logoutServerSession();
    } catch (error) {
      console.error('Kesalahan saat logout server:', error);
    } finally {
      try {
        localStorage.removeItem(DEMO_STORAGE_KEYS.SESSION);
      } catch {
        // Abaikan
      }
      setUser(null);
    }
  };

  const isServerMode = user?.mode === 'server';
  const isDemoMode = !isServerMode;

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isServerMode,
        isDemoMode,
        isFirebaseConfigured,
        loginWithNip,
        changePassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
