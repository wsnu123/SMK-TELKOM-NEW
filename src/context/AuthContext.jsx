import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  DEFAULT_DEMO_PEGAWAI,
  DEMO_STORAGE_KEYS,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  isSuperAdminEmail,
  mergeDefaultPegawai,
  OperationType,
  sha256Hex,
} from '../firebase';

const AuthContext = createContext(null);

function getDemoPegawaiList() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEYS.PEGAWAI);
    const parsed = raw ? JSON.parse(raw) : [];
    const { list, changed } = mergeDefaultPegawai(parsed);
    if (!raw || changed) {
      localStorage.setItem(DEMO_STORAGE_KEYS.PEGAWAI, JSON.stringify(list));
    }
    return list;
  } catch {
    return DEFAULT_DEMO_PEGAWAI;
  }
}

function loadStoredSession() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEYS.SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.nip === 'string' && typeof parsed.nama === 'string') {
      if (parsed.mode === 'demo') {
        const list = getDemoPegawaiList();
        const match = list.find(
          (p) => String(p.nip || '').trim().toLowerCase() === parsed.nip.trim().toLowerCase()
        );
        if (match) {
          if (match.aktif === false) {
            localStorage.removeItem(DEMO_STORAGE_KEYS.SESSION);
            return null;
          }
          const synced = {
            ...parsed,
            nama: match.nama,
            unit: match.unit,
            role: match.role || parsed.role,
            jabatan: match.jabatan || parsed.jabatan || '',
            email: match.email || parsed.email || '',
          };
          if (
            synced.role !== parsed.role ||
            synced.nama !== parsed.nama ||
            synced.unit !== parsed.unit ||
            synced.jabatan !== (parsed.jabatan || '')
          ) {
            localStorage.setItem(DEMO_STORAGE_KEYS.SESSION, JSON.stringify(synced));
          }
          return synced;
        }
      }
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    // Jika Firebase belum dikonfigurasi, langsung baca sesi lokal dari localStorage
    if (!isFirebaseConfigured || !auth) {
      const localSession = loadStoredSession();
      setUser(localSession);
      setAuthReady(true);
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const pegawaiPath = `pegawai/${firebaseUser.uid}`;
          const pegawaiRef = doc(db, 'pegawai', firebaseUser.uid);
          let profileData = null;

          try {
            const snap = await getDoc(pegawaiRef);
            if (snap.exists()) {
              profileData = snap.data();
            } else if (firebaseUser.emailVerified) {
              const generatedNip = isSuperAdminEmail(firebaseUser.email)
                ? '123456'
                : `PGW-${firebaseUser.uid.slice(0, 6).toUpperCase()}`;
              const newProfile = {
                nip: generatedNip,
                nama: (firebaseUser.displayName || 'Admin Tata Usaha').slice(0, 100),
                unit: 'Umum/UM',
                ownerUid: firebaseUser.uid,
                created_at: serverTimestamp(),
              };
              await setDoc(pegawaiRef, newProfile);
              profileData = newProfile;
            }
          } catch (firestoreErr) {
            handleFirestoreError(firestoreErr, OperationType.GET, pegawaiPath);
          }

          let adminRecord = null;
          const normalizedEmail = (firebaseUser.email || '').trim().toLowerCase();
          if (firebaseUser.emailVerified && normalizedEmail) {
            try {
              const adminSnap = await getDoc(doc(db, 'admins', normalizedEmail));
              if (adminSnap.exists()) {
                adminRecord = adminSnap.data();
              }
            } catch {
              // Abaikan jika bukan admin terdaftar di koleksi admins
            }
          }

          const isPrimarySuperAdmin =
            firebaseUser.emailVerified === true && isSuperAdminEmail(normalizedEmail);
          const isAuthorizedAdmin =
            isPrimarySuperAdmin || Boolean(adminRecord && adminRecord.aktif === true);

          // Tolak sembarang akun Google yang tidak terdaftar sebagai Admin resmi
          if (!isAuthorizedAdmin) {
            await signOut(auth);
            const localSession = loadStoredSession();
            if (localSession && localSession.mode === 'demo' && localSession.isAdmin) {
              setUser(localSession);
            } else {
              setUser(null);
            }
            setAuthReady(true);
            return;
          }

          const resolvedRole = isPrimarySuperAdmin
            ? 'Super Admin'
            : adminRecord?.role || 'Admin TU';

          const sessionObj = {
            uid: firebaseUser.uid,
            email: normalizedEmail,
            nip: adminRecord?.nip || profileData?.nip || '123456',
            nama:
              adminRecord?.nama ||
              profileData?.nama ||
              firebaseUser.displayName ||
              'Admin Tata Usaha',
            unit: adminRecord?.unit || profileData?.unit || 'Umum/UM',
            role: resolvedRole,
            jabatan: adminRecord?.jabatan || profileData?.jabatan || '',
            isAdmin: true,
            mode: 'firestore',
          };

          localStorage.setItem(DEMO_STORAGE_KEYS.SESSION, JSON.stringify(sessionObj));
          setUser(sessionObj);
        } catch (err) {
          console.error('Gagal memuat profil pegawai Firestore:', err);
          const normalizedEmail = (firebaseUser.email || '').trim().toLowerCase();
          const isPrimarySuperAdmin =
            firebaseUser.emailVerified === true && isSuperAdminEmail(normalizedEmail);
          if (!isPrimarySuperAdmin) {
            await signOut(auth);
            setUser(null);
          } else {
            const fallbackSession = {
              uid: firebaseUser.uid,
              email: normalizedEmail,
              nip: '123456',
              nama: firebaseUser.displayName || 'Admin Tata Usaha',
              unit: 'Umum/UM',
              role: 'Super Admin',
              isAdmin: true,
              mode: 'firestore',
            };
            setUser(fallbackSession);
          }
        }
      } else {
        // Jika belum login Cloud, cek apakah ada sesi NIP terdaftar di localStorage
        const localSession = loadStoredSession();
        if (localSession && localSession.mode === 'demo' && localSession.isAdmin) {
          setUser(localSession);
        } else {
          setUser(null);
        }
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  /**
   * Login wajib menggunakan NIP & Password resmi yang terdaftar di Kelola Admin.
   */
  const loginWithNip = async (nipInput, passwordInput) => {
    const cleanNip = String(nipInput || '').trim();
    const cleanPassword = String(passwordInput || '').trim();

    if (!cleanNip || !cleanPassword) {
      return { success: false, message: 'NIP / Username dan Password wajib diisi.' };
    }

    try {
      const pegawaiList = getDemoPegawaiList();
      const inputHash = await sha256Hex(cleanPassword);
      const normalizedNip = cleanNip.toLowerCase();

      const matched = pegawaiList.find(
        (p) =>
          String(p.nip || '').trim().toLowerCase() === normalizedNip &&
          (p.passwordHash === inputHash || (p.password && p.password === cleanPassword))
      );

      if (!matched) {
        return {
          success: false,
          message: 'NIP / Username atau Password tidak sesuai. Gunakan akun resmi yang terdaftar.',
        };
      }

      if (matched.aktif === false) {
        return {
          success: false,
          message: 'Akun ini sedang dinonaktifkan. Hubungi Super Admin Tata Usaha.',
        };
      }

      const sessionObj = {
        uid: matched.id || `demo-${matched.nip}`,
        email: matched.email || '',
        nip: matched.nip,
        nama: matched.nama,
        unit: matched.unit,
        role:
          matched.role ||
          (String(matched.nip || '').toLowerCase() === 'wisnu' ? 'Super Admin' : 'Staf Unit'),
        jabatan: matched.jabatan || '',
        isAdmin: true,
        mode: 'demo',
      };

      localStorage.setItem(DEMO_STORAGE_KEYS.SESSION, JSON.stringify(sessionObj));
      setUser(sessionObj);
      return { success: true, user: sessionObj };
    } catch (error) {
      console.error('Kesalahan saat login NIP:', error);
      return { success: false, message: 'Terjadi kesalahan saat memverifikasi akun.' };
    }
  };

  /**
   * Sinkronisasi Cloud Firestore khusus Admin terdaftar (dipanggil dari dalam Dashboard).
   */
  const loginWithGoogle = async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      return {
        success: false,
        message: 'Konfigurasi Firebase belum tersedia.',
      };
    }

    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const signedUser = credential.user;
      const normalizedEmail = (signedUser?.email || '').trim().toLowerCase();
      const isPrimarySuperAdmin =
        signedUser?.emailVerified === true && isSuperAdminEmail(normalizedEmail);

      let isListedAdmin = false;
      if (!isPrimarySuperAdmin && signedUser?.emailVerified && normalizedEmail && db) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', normalizedEmail));
          isListedAdmin = adminSnap.exists() && adminSnap.data()?.aktif === true;
        } catch {
          isListedAdmin = false;
        }
      }

      if (!isPrimarySuperAdmin && !isListedAdmin) {
        await signOut(auth);
        return {
          success: false,
          message:
            'Akses Cloud ditolak. Email Google tersebut belum terdaftar di menu Kelola Admin.',
        };
      }

      return { success: true };
    } catch (error) {
      const code = error?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        return { success: false, message: 'Jendela verifikasi Google ditutup sebelum selesai.' };
      }
      return {
        success: false,
        message:
          error instanceof Error
            ? `Gagal menghubungkan Cloud: ${error.message}`
            : 'Gagal menghubungkan Cloud.',
      };
    }
  };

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
      const list = getDemoPegawaiList();
      const targetKey = String(user.nip).trim().toLowerCase();
      const idx = list.findIndex(
        (p) => String(p.nip || '').trim().toLowerCase() === targetKey
      );

      if (idx === -1) {
        return {
          success: false,
          message: 'Akun NIP lokal tidak ditemukan pada direktori pegawai.',
        };
      }

      const target = list[idx];
      const currentHash = await sha256Hex(cleanCurrent);
      const isValidCurrent =
        target.passwordHash === currentHash ||
        (target.password && target.password === cleanCurrent);

      if (!isValidCurrent) {
        return { success: false, message: 'Password saat ini tidak sesuai.' };
      }

      const nextHash = await sha256Hex(cleanNew);
      const updatedList = list.map((item, i) =>
        i === idx
          ? {
              ...item,
              passwordHash: nextHash,
              password: '',
              updated_at: new Date().toISOString(),
            }
          : item
      );

      localStorage.setItem(DEMO_STORAGE_KEYS.PEGAWAI, JSON.stringify(updatedList));
      return {
        success: true,
        message: 'Password berhasil diperbarui. Gunakan password baru untuk login berikutnya.',
        updatedList,
      };
    } catch (error) {
      console.error('Kesalahan saat mengubah password:', error);
      return { success: false, message: 'Terjadi kesalahan saat menyimpan password baru.' };
    }
  };

  const logout = async () => {
    try {
      if (auth && auth.currentUser) {
        await signOut(auth);
      }
    } catch (error) {
      console.error('Kesalahan saat signOut Firebase:', error);
    } finally {
      localStorage.removeItem(DEMO_STORAGE_KEYS.SESSION);
      setUser(null);
    }
  };

  const isDemoMode = !isFirebaseConfigured || !db || user?.mode !== 'firestore';
  const demoBadgeLabel = !isFirebaseConfigured
    ? 'Mode Demo (Firebase belum dikonfigurasi)'
    : 'Mode Demo (Penyimpanan Lokal)';

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isDemoMode,
        isFirebaseConfigured,
        demoBadgeLabel,
        loginWithNip,
        loginWithGoogle,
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
