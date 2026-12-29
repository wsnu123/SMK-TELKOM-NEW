import { createContext, useContext, useEffect, useState } from 'react';
import {
  changeServerPassword,
  fetchCurrentSession,
  loginWithServerNip,
  logoutServerSession,
} from '../services/apiClient';
import { DEMO_STORAGE_KEYS, isFirebaseConfigured } from '../firebase';

const AuthContext = createContext(null);
const UI_SESSION_CACHE_KEY = 'smktel_ui_session_v1';

function readCachedUiSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(UI_SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.nip && parsed.isAdmin) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCachedUiSession(userObj) {
  if (typeof window === 'undefined') return;
  try {
    if (userObj && userObj.nip) {
      window.sessionStorage.setItem(
        UI_SESSION_CACHE_KEY,
        JSON.stringify({
          uid: userObj.uid || '',
          nip: userObj.nip,
          nama: userObj.nama || '',
          unit: userObj.unit || '',
          email: userObj.email || '',
          role: userObj.role || '',
          jabatan: userObj.jabatan || '',
          isAdmin: Boolean(userObj.isAdmin),
          mode: userObj.mode || 'server',
        })
      );
    } else {
      window.sessionStorage.removeItem(UI_SESSION_CACHE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readCachedUiSession());
  const [authReady, setAuthReady] = useState(() => Boolean(readCachedUiSession()));

  // Verifikasi sesi HttpOnly cookie dari server secara paralel di latar belakang (0ms hidrasi saat refresh)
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
          writeCachedUiSession(res.user);
        } else {
          setUser(null);
          writeCachedUiSession(null);
        }
      } catch (err) {
        console.warn('Gagal memeriksa sesi server:', err);
        if (active && !readCachedUiSession()) setUser(null);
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
        writeCachedUiSession(result.user);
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
      writeCachedUiSession(null);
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
