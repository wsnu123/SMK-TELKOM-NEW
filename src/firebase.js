import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import provisionedConfig from '../firebase-applet-config.json';
import {
  AUTHORIZED_ADMIN_NIPS,
  DEFAULT_PEGAWAI_DIRECTORY,
  formatPejabatPenerimaLabel,
  getDefaultForwardLabelForSurat,
  getDefaultForwardStatusForSurat,
  getDisposisiUnitsForUser,
  getPejabatPenerimaByUnit,
  isAuthorizedCrudAdmin,
  isDisposisiReceiver,
  isKepalaTuAccount,
  isPendingSuratMasukStatus,
  isSuratMasukForWaka,
  isSuratMasukVisibleToKepsek,
  isWakaAccount,
  KEPALA_TU_CONFIG,
  mergeDefaultPegawai,
  POH_PEJABAT_OPTIONS,
  UNIT_PEJABAT_DISPOSISI_MAP,
  WAKA_PEJABAT_CONFIG,
} from './seeds/pegawaiDirectory';

/**
 * ============================================================================
 * KONFIGURASI FIREBASE FIRESTORE (MODULAR SDK v10+)
 * ============================================================================
 * Aplikasi secara otomatis membaca konfigurasi dari `firebase-applet-config.json`.
 * Jika Anda ingin memakai project Firebase lain secara manual, ganti nilai pada
 * objek `manualFirebaseConfig` di bawah ini (atau kosongkan untuk Mode Demo).
 */
const manualFirebaseConfig = {
  // apiKey: "MASUKKAN_API_KEY_ANDA",
  // authDomain: "project-anda.firebaseapp.com",
  // projectId: "project-anda",
  // storageBucket: "project-anda.firebasestorage.app",
  // messagingSenderId: "000000000000",
  // appId: "1:000000000000:web:xxxxxxxxxxxx",
  // firestoreDatabaseId: "(default)",
};

const activeConfig =
  manualFirebaseConfig && manualFirebaseConfig.apiKey
    ? manualFirebaseConfig
    : provisionedConfig;

const isPlaceholderValue = (value) => {
  if (!value || typeof value !== 'string') return true;
  const normalized = value.trim().toLowerCase();
  return (
    normalized === '' ||
    normalized.includes('masukkan_') ||
    normalized.includes('your_') ||
    normalized.includes('placeholder') ||
    normalized === 'remixed-project-id'
  );
};

export const isFirebaseConfigured = Boolean(
  activeConfig &&
    !isPlaceholderValue(activeConfig.apiKey) &&
    !isPlaceholderValue(activeConfig.projectId) &&
    !isPlaceholderValue(activeConfig.appId)
);

export const ADMIN_EMAIL = 'wsnu568@gmail.com';
export const SUPER_ADMIN_EMAILS = ['wsnu568@gmail.com', 'velzmahbeb@gmail.com'];

export function isSuperAdminEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  return Boolean(normalized && SUPER_ADMIN_EMAILS.includes(normalized));
}

export const UNIT_OPTIONS = [
  'Kesiswaan/SIS',
  'Kurikulum/KUR',
  'Humas/HUM',
  'Sarpras/SAR',
  'Logistik/LOG',
  'Umum/UM',
  'SDM/SDM',
];

export const UNIT_KLASIFIKASI_MAP = {
  'Kesiswaan/SIS': { kodeUnit: 'SIS', klasifikasi: 'KS.00' },
  'Kurikulum/KUR': { kodeUnit: 'KUR', klasifikasi: 'KR.00' },
  'Humas/HUM': { kodeUnit: 'HUM', klasifikasi: 'HM.00' },
  'Sarpras/SAR': { kodeUnit: 'SAR', klasifikasi: 'SR.00' },
  'Logistik/LOG': { kodeUnit: 'LOG', klasifikasi: 'LG.00' },
  'Umum/UM': { kodeUnit: 'UM', klasifikasi: 'UM.00' },
  'SDM/SDM': { kodeUnit: 'SDM', klasifikasi: 'SD.00' },
};

export const ROMAN_MONTHS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

/**
 * Menghasilkan Nomor Surat resmi SMK Telkom Purwokerto secara otomatis
 * Format: SMKTEL.{NO_URUT}/{KODE_UNIT}/DOY/{KLASIFIKASI}/{BULAN}/{TAHUN}
 */
export function generateAutoNomorSurat(noUrut, unitPengirim, tglSurat) {
  const safeUrut = String(noUrut || '001').trim() || '001';
  const unitMeta = UNIT_KLASIFIKASI_MAP[unitPengirim] || {
    kodeUnit: (unitPengirim || 'UM').split('/')[1] || 'UM',
    klasifikasi: 'UM.00',
  };

  let month = String(new Date().getMonth() + 1).padStart(2, '0');
  let year = String(new Date().getFullYear());
  if (tglSurat && /^\d{4}-\d{2}-\d{2}$/.test(tglSurat)) {
    const [y, m] = tglSurat.split('-');
    year = y;
    month = m;
  }

  return `SMKTEL.${safeUrut}/${unitMeta.kodeUnit}/DOY/${unitMeta.klasifikasi}/${month}/${year}`;
}

/**
 * Menghasilkan Nomor Registrasi Agenda Masuk secara otomatis
 * Format: AM.{NO_URUT}/{KODE_UNIT}/SMKTEL/{BULAN}/{TAHUN}
 */
export function generateAutoNomorSuratMasuk(noUrut, unitPenerima, tglSurat) {
  const safeUrut = String(noUrut || '001').trim() || '001';
  const unitMeta = UNIT_KLASIFIKASI_MAP[unitPenerima] || {
    kodeUnit: (unitPenerima || 'UM').split('/')[1] || 'UM',
  };

  let month = String(new Date().getMonth() + 1).padStart(2, '0');
  let year = String(new Date().getFullYear());
  if (tglSurat && /^\d{4}-\d{2}-\d{2}$/.test(tglSurat)) {
    const [y, m] = tglSurat.split('-');
    year = y;
    month = m;
  }

  return `AM.${safeUrut}/${unitMeta.kodeUnit}/SMKTEL/${month}/${year}`;
}

export const SIFAT_SURAT_OPTIONS = ['Biasa', 'Penting', 'Segera', 'Rahasia'];

export const STATUS_KELUAR_OPTIONS = ['Draft', 'Menunggu TTD', 'Terkirim'];

export const STATUS_MASUK_OPTIONS = [
  'Diterima',
  'Diteruskan ke Kepsek',
  'Diteruskan ke POH KS',
  'Diteruskan ke Waka',
  'Didisposisi',
  'Selesai',
];

export const STATUS_DISPOSISI_OPTIONS = ['Menunggu', 'Diterima', 'Diproses', 'Selesai'];

export const FASILITAS_OPTIONS = [
  'Lapangan Utama / Olahraga',
  'Aula Serbaguna',
  'Lab Jaringan (Cisco/MikroTik)',
  'Lab Komputer / RPL',
  'Lab Robotik & IoT',
  'Ruang Rapat Pimpinan',
];

export const PIMPINAN_OPTIONS = [
  'Kepala Sekolah',
  'POH Kepala Sekolah',
];

/**
 * Menghasilkan Nomor Surat Izin Booking Fasilitas secara otomatis
 * Format: IZIN.{NO_URUT}/SAR/SMKTEL/{BULAN}/{TAHUN}
 */
export function generateAutoNomorBooking(noUrut, tglPakai) {
  const safeUrut = String(noUrut || '001').trim() || '001';
  let month = String(new Date().getMonth() + 1).padStart(2, '0');
  let year = String(new Date().getFullYear());
  if (tglPakai && /^\d{4}-\d{2}-\d{2}$/.test(tglPakai)) {
    const [y, m] = tglPakai.split('-');
    year = y;
    month = m;
  }
  return `IZIN.${safeUrut}/SAR/SMKTEL/${month}/${year}`;
}

export const JENIS_LAYANAN_TAMU_OPTIONS = [
  'Pengiriman Surat Dinas',
  'Permohonan Kunjungan / Kerja Sama',
  'Permohonan Peminjaman Fasilitas',
  'Permohonan Informasi / Legalisir',
  'Lainnya',
];

export const STATUS_TIKET_TAMU_OPTIONS = ['Diajukan', 'Diproses', 'Disetujui', 'Ditolak'];

export const ADMIN_ROLE_OPTIONS = ['Petugas Administrasi', 'Admin TU', 'Kepala Sekolah', 'Waka', 'Staf Unit'];

function readStorageArraySafe(storageKey, fallback = []) {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function extractLeadingSeqNumber(item) {
  if (!item || typeof item !== 'object') return 0;
  if (item.no_urut !== undefined && item.no_urut !== null) {
    const urutDigits = parseInt(String(item.no_urut).replace(/\D/g, ''), 10);
    if (!Number.isNaN(urutDigits) && urutDigits > 0 && urutDigits < 100000) {
      return urutDigits;
    }
  }
  const candidateStrings = [
    item.nomor_surat_tamu,
    item.nomor_surat,
    item.nomor_registrasi,
  ].filter(Boolean);
  for (const str of candidateStrings) {
    const s = String(str).trim();
    // Match leading 3-4 digits like "001/..." or "SMKTEL.004/..." or "SMKTel.015/..." or "AM.005/..." or "IZIN.003/..."
    const m = s.match(/^(?:SMKTEL\.|SMKTel\.|AM\.|IZIN\.)?(\d{1,5})(?:[A-Z])?(?:\/|$)/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!Number.isNaN(n) && n > 0 && n < 100000) return n;
    }
  }
  return 0;
}

/**
 * Menghitung nomor urut berikutnya secara berurutan (001, 002, 003, ...)
 * dengan memindai daftar yang diberikan dan penyimpanan lokal agar tidak pernah bentrok.
 */
export function getNextSequentialNumber({
  existingLists = [],
  storageKeys = [],
  excludeId = null,
} = {}) {
  let maxSeq = 0;
  const allItems = [];

  existingLists.forEach((list) => {
    if (Array.isArray(list)) allItems.push(...list);
  });

  storageKeys.forEach((key) => {
    const stored = readStorageArraySafe(key, []);
    if (Array.isArray(stored)) allItems.push(...stored);
  });

  allItems.forEach((item) => {
    if (!item) return;
    if (excludeId && (item.id === excludeId || item.kode_tiket === excludeId)) return;
    const seq = extractLeadingSeqNumber(item);
    if (seq > maxSeq) maxSeq = seq;
  });

  return String(maxSeq + 1).padStart(3, '0');
}

/**
 * Menghasilkan Nomor Surat Pengantar / Registrasi Otomatis yang Berurutan & Anti-Bentrok
 * untuk Portal Publik (Tamu/Instansi, Booking Fasilitas, Siswa/Alumni, Mahasiswa, & Guru).
 */
export function generateAutoNomorSuratTamu({
  noUrut = null,
  unitTujuan = 'Humas/HUM',
  kategori = 'tamu',
  kodeRingkas = 'INST',
  tglSurat = null,
  existingList = [],
} = {}) {
  const storedTickets = readStorageArraySafe('smktelkom_permohonan_tamu_v1', []);
  const storedMasuk = readStorageArraySafe('smktelkom_surat_masuk_v1', []);
  const storedKeluar = readStorageArraySafe('smktelkom_surat_keluar_v1', []);
  const combined = [
    ...(Array.isArray(existingList) ? existingList : []),
    ...storedTickets,
    ...storedMasuk,
    ...storedKeluar,
  ];

  const usedNumbers = new Set();
  let maxSeq = 0;
  combined.forEach((item) => {
    if (!item) return;
    [item.nomor_surat_tamu, item.nomor_surat, item.nomor_registrasi].forEach((val) => {
      if (val && typeof val === 'string') {
        usedNumbers.add(val.trim().toUpperCase());
      }
    });
    const seq = extractLeadingSeqNumber(item);
    if (seq > maxSeq) maxSeq = seq;
  });

  let seqNum = noUrut
    ? parseInt(String(noUrut).replace(/\D/g, ''), 10) || maxSeq + 1
    : maxSeq + 1;
  if (seqNum <= maxSeq && !noUrut) {
    seqNum = maxSeq + 1;
  }

  const unitMeta = UNIT_KLASIFIKASI_MAP[unitTujuan] || {
    kodeUnit: (unitTujuan || 'HUM').split('/')[1] || 'HUM',
    klasifikasi: 'HM.00',
  };

  let monthIdx = new Date().getMonth();
  let monthNum = String(monthIdx + 1).padStart(2, '0');
  let year = String(new Date().getFullYear());
  if (tglSurat && /^\d{4}-\d{2}-\d{2}$/.test(tglSurat)) {
    const [y, m] = tglSurat.split('-');
    year = y;
    monthNum = m;
    monthIdx = Math.max(0, Math.min(11, parseInt(m, 10) - 1));
  }
  const romanMonth = ROMAN_MONTHS[monthIdx] || 'XII';
  const cleanKode = String(kodeRingkas || 'INST').toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'INST';

  const buildCandidate = (n) => {
    const padded = String(n).padStart(3, '0');
    if (cleanKode === 'STG' || kategori === 'guru-surat-tugas') {
      return `SMKTel.${padded}/UM000/KS-00/${monthNum}/${year}`;
    }
    if (kategori === 'guru') {
      return `SMKTEL.${padded}/${unitMeta.kodeUnit}/${cleanKode}/${monthNum}/${year}`;
    }
    if (kategori === 'siswa-alumni' || kategori === 'mahasiswa') {
      return `SMKTEL.${padded}/${unitMeta.kodeUnit}/${cleanKode}/${romanMonth}/${year}`;
    }
    if (cleanKode === 'BOOK' || kategori === 'booking') {
      return `${padded}/BOOK-${unitMeta.kodeUnit}/SMKTEL/${romanMonth}/${year}`;
    }
    return `${padded}/${cleanKode}-${unitMeta.kodeUnit}/SMKTEL/${romanMonth}/${year}`;
  };

  let candidate = buildCandidate(seqNum);
  while (usedNumbers.has(candidate.toUpperCase())) {
    seqNum += 1;
    candidate = buildCandidate(seqNum);
  }

  return candidate;
}

/**
 * Memastikan pasangan (no_urut, nomor_surat) pada Agenda Masuk / Agenda Keluar / Booking
 * selalu berurutan dan TIDAK PERNAH BENTROK dengan data yang sudah ada.
 */
export function ensureUniqueSequentialSurat({
  mode = 'keluar', // 'keluar' | 'masuk' | 'booking'
  unit = 'Umum/UM',
  tglSurat = null,
  desiredNoUrut = '',
  desiredNomorSurat = '',
  existingList = [],
  excludeId = null,
} = {}) {
  const peerItems = (Array.isArray(existingList) ? existingList : []).filter(
    (item) => item && (!excludeId || item.id !== excludeId)
  );

  const usedUrut = new Set();
  const usedNomor = new Set();
  let maxSeq = 0;

  peerItems.forEach((item) => {
    const u = String(item.no_urut || '').trim();
    if (u) {
      usedUrut.add(u.toUpperCase());
      const parsed = parseInt(u.replace(/\D/g, ''), 10);
      if (!Number.isNaN(parsed)) {
        usedUrut.add(String(parsed).padStart(3, '0'));
        if (parsed > maxSeq) maxSeq = parsed;
      }
    }
    const n = String(item.nomor_surat || '').trim();
    if (n) {
      usedNomor.add(n.toUpperCase());
    }
  });

  const buildAutoForSeq = (seqStr) => {
    if (mode === 'masuk') return generateAutoNomorSuratMasuk(seqStr, unit, tglSurat);
    if (mode === 'booking') return generateAutoNomorBooking(seqStr, tglSurat);
    return generateAutoNomorSurat(seqStr, unit, tglSurat);
  };

  let rawUrut = String(desiredNoUrut || '').trim();
  let parsedUrut = parseInt(rawUrut.replace(/\D/g, ''), 10);
  if (!rawUrut || Number.isNaN(parsedUrut) || parsedUrut <= 0) {
    parsedUrut = maxSeq + 1;
    rawUrut = String(parsedUrut).padStart(3, '0');
  } else {
    rawUrut = String(parsedUrut).padStart(3, '0');
  }

  let candidateNomor = String(desiredNomorSurat || '').trim();
  const isDefaultAutoPattern =
    !candidateNomor ||
    candidateNomor.startsWith('SMKTEL.') ||
    candidateNomor.startsWith('SMKTel.') ||
    candidateNomor.startsWith('AM.') ||
    candidateNomor.startsWith('IZIN.');

  const hasCollision = (urutStr, nomorStr) =>
    usedUrut.has(urutStr.toUpperCase()) ||
    (nomorStr && usedNomor.has(nomorStr.toUpperCase()));

  if (!candidateNomor) {
    candidateNomor = buildAutoForSeq(rawUrut);
  }

  let bumped = false;
  while (hasCollision(rawUrut, candidateNomor)) {
    bumped = true;
    maxSeq = Math.max(maxSeq, parsedUrut) + 1;
    parsedUrut = maxSeq;
    rawUrut = String(parsedUrut).padStart(3, '0');
    if (isDefaultAutoPattern) {
      candidateNomor = buildAutoForSeq(rawUrut);
    } else {
      // Jika nomor surat eksternal bentrok persis dengan surat lain, tambahkan sufiks urut resmi
      candidateNomor = `${desiredNomorSurat.trim()} (Reg.${rawUrut})`;
    }
  }

  return {
    no_urut: rawUrut,
    nomor_surat: candidateNomor,
    wasAdjusted: bumped,
  };
}

/**
 * Menghasilkan Kode Resi Pelacakan berurutan & anti-bentrok
 * berformat TAMU-YYYYMMDD-0001 atau GURU-YYYYMMDD-0001
 */
export function generateResiCode(prefix = 'TAMU', existingTickets = []) {
  const safePrefix = String(prefix || 'TAMU').toUpperCase() === 'GURU' ? 'GURU' : 'TAMU';
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const datePart = `${yyyy}${mm}${dd}`;
  const codePrefix = `${safePrefix}-${datePart}-`;

  const stored = readStorageArraySafe('smktelkom_permohonan_tamu_v1', []);
  const allTickets = [
    ...(Array.isArray(existingTickets) ? existingTickets : []),
    ...stored,
  ];

  const existingCodes = new Set();
  let maxSeq = 0;

  allTickets.forEach((t) => {
    const code = String(t?.kode_tiket || t?.id || '').trim().toUpperCase();
    if (!code) return;
    existingCodes.add(code);
    const m = code.match(/^(?:TAMU|GURU)-\d{8}-(\d{3,8})$/);
    if (m) {
      const num = parseInt(m[1], 10);
      if (!Number.isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  });

  let nextSeq = Math.max(allTickets.length + 1, maxSeq + 1);
  let candidate = `${codePrefix}${String(nextSeq).padStart(4, '0')}`;
  while (existingCodes.has(candidate)) {
    nextSeq += 1;
    candidate = `${codePrefix}${String(nextSeq).padStart(4, '0')}`;
  }
  return candidate;
}

export function generateGuestTicketCode(existingTickets = []) {
  return generateResiCode('TAMU', existingTickets);
}

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

let app = null;
let db = null;
let auth = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(activeConfig);
    db = activeConfig.firestoreDatabaseId
      ? getFirestore(app, activeConfig.firestoreDatabaseId)
      : getFirestore(app);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
  } catch (error) {
    console.error('Gagal menginisialisasi Firebase SDK, beralih ke Mode Demo:', error);
    app = null;
    db = null;
    auth = null;
    googleProvider = null;
  }
}

export { app, db, auth, googleProvider };

/**
 * Validasi konektivitas awal ke Firestore saat aplikasi dimuat.
 */
export async function testConnection() {
  if (!db) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Koneksi Firestore offline. Periksa konfigurasi Firebase Anda.');
    }
    return false;
  }
}

if (typeof window !== 'undefined' && isFirebaseConfigured && db) {
  testConnection();
}

/**
 * Helper terstruktur untuk menangani dan melaporkan error operasi Firestore.
 */
export function handleFirestoreError(error, operationType, path) {
  const currentUser = auth?.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Data awal untuk Mode Demo (localStorage) agar aplikasi siap diuji tanpa error.
 */
export const DEMO_STORAGE_KEYS = {
  SESSION: 'smktelkom_surat_session_v1',
  SURAT_KELUAR: 'smktelkom_surat_keluar_v1',
  SURAT_MASUK: 'smktelkom_surat_masuk_v1',
  DISPOSISI: 'smktelkom_disposisi_v1',
  BOOKING_FASILITAS: 'smktelkom_booking_fasilitas_v1',
  PERMOHONAN_TAMU: 'smktelkom_permohonan_tamu_v1',
  PEGAWAI: 'smktelkom_pegawai_v1',
  DATA_SISWA: 'smktelkom_data_siswa_v1',
  DATA_GURU: 'smktelkom_data_guru_v1',
  SERTIFIKAT_GURU: 'smktelkom_sertifikat_guru_v1',
};

export {
  AUTHORIZED_ADMIN_NIPS,
  formatPejabatPenerimaLabel,
  getDefaultForwardLabelForSurat,
  getDefaultForwardStatusForSurat,
  getDisposisiUnitsForUser,
  getPejabatPenerimaByUnit,
  isAuthorizedCrudAdmin,
  isDisposisiReceiver,
  isKepalaTuAccount,
  isPendingSuratMasukStatus,
  isSuratMasukForWaka,
  isSuratMasukVisibleToKepsek,
  isWakaAccount,
  KEPALA_TU_CONFIG,
  mergeDefaultPegawai,
  POH_PEJABAT_OPTIONS,
  UNIT_PEJABAT_DISPOSISI_MAP,
  WAKA_PEJABAT_CONFIG,
};
export const DEFAULT_DEMO_PEGAWAI = DEFAULT_PEGAWAI_DIRECTORY;

export const INITIAL_DEMO_PERMOHONAN_TAMU = [
  {
    id: 'TAMU-20261207-D4T1',
    kode_tiket: 'TAMU-20261207-D4T1',
    jenis_layanan: 'Permohonan Kunjungan / Kerja Sama',
    nama_pengirim: 'Budi Santoso',
    instansi: 'PT Telkom Akses Witel Purwokerto',
    kontak: '0812-2701-4455',
    unit_tujuan: 'Humas/HUM',
    nomor_surat_tamu: '045/TA-PWT/EXT/XII/2026',
    perihal: 'Permohonan audiensi program kelas industri dan sinkronisasi kurikulum TJKT tahun 2027.',
    fasilitas: null,
    tgl_pemakaian: null,
    jam_mulai: null,
    jam_selesai: null,
    status_tiket: 'Diajukan',
    catatan_admin: null,
    nomor_registrasi: null,
    created_at: '2026-12-07T08:30:00.000Z',
  },
  {
    id: 'TAMU-20261207-F4S2',
    kode_tiket: 'TAMU-20261207-F4S2',
    jenis_layanan: 'Permohonan Peminjaman Fasilitas',
    nama_pengirim: 'Rina Kusuma',
    instansi: 'Forum Komunitas Digital Banyumas',
    kontak: '0856-4782-9910',
    unit_tujuan: 'Sarpras/SAR',
    nomor_surat_tamu: '012/FKDB/UND/XII/2026',
    perihal: 'Pengajuan peminjaman Aula Serbaguna untuk Workshop Keamanan Siber Pelajar Banyumas.',
    fasilitas: 'Aula Serbaguna',
    tgl_pemakaian: '2027-01-15',
    jam_mulai: '08:30',
    jam_selesai: '12:00',
    status_tiket: 'Diproses',
    catatan_admin: 'Berkas permohonan telah diterima Tata Usaha dan sedang diverifikasi jadwal oleh Waka Sarpras.',
    nomor_registrasi: null,
    created_at: '2026-12-07T09:45:00.000Z',
  },
];

export const INITIAL_DEMO_SURAT = [
  {
    id: 'demo-surat-1',
    no_urut: '001',
    tgl_surat: new Date().toISOString().slice(0, 10),
    unit_pengirim: 'Kesiswaan/SIS',
    nomor_surat: 'SMKTEL.001/SIS/DOY/KS.00/01/2026',
    ditujukan_kepada: 'SMP Telkom Purwokerto',
    lampiran: '1 Berkas',
    perihal: 'Dispensasi tugas dan pendampingan lomba LKS Tingkat Kabupaten',
    sifat_surat: 'Penting',
    status_surat: 'Terkirim',
    created_by: '123456',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-surat-2',
    no_urut: '002',
    tgl_surat: new Date().toISOString().slice(0, 10),
    unit_pengirim: 'Humas/HUM',
    nomor_surat: 'SMKTEL.002/HUM/DOY/HM.01/01/2026',
    ditujukan_kepada: 'PT Telkom Akses Witel Purwokerto',
    lampiran: '2 Lembar',
    perihal: 'Permohonan kunjungan industri dan sinkronisasi kurikulum TJKT',
    sifat_surat: 'Segera',
    status_surat: 'Menunggu TTD',
    created_by: '123456',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-surat-3',
    no_urut: '003',
    tgl_surat: '2026-11-18',
    unit_pengirim: 'Kurikulum/KUR',
    nomor_surat: 'SMKTEL.003/KUR/DOY/KR.02/11/2026',
    ditujukan_kepada: 'Orang Tua / Wali Siswa Kelas XII',
    lampiran: '-',
    perihal: 'Pemberitahuan jadwal Uji Kompetensi Keahlian (UKK) Tahun Ajaran 2026/2027',
    sifat_surat: 'Biasa',
    status_surat: 'Terkirim',
    created_by: '123456',
    created_at: '2026-11-18T08:00:00.000Z',
  },
];

function buildSampleScanSuratDataUrl(nomorSurat, asalSurat, perihal) {
  const safeNo = String(nomorSurat || '').replace(/[<>&"]/g, '');
  const safeAsal = String(asalSurat || '').replace(/[<>&"]/g, '');
  const safePerihal = String(perihal || '').replace(/[<>&"]/g, '').slice(0, 95);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1060" viewBox="0 0 800 1060"><rect width="800" height="1060" fill="#ffffff"/><rect x="24" y="24" width="752" height="1012" fill="none" stroke="#e4e4e7" stroke-width="2"/><rect x="48" y="48" width="704" height="110" rx="8" fill="#fef2f2" stroke="#fecaca"/><text x="400" y="88" font-family="Arial,sans-serif" font-size="20" font-weight="bold" fill="#991b1b" text-anchor="middle">${safeAsal}</text><text x="400" y="116" font-family="Arial,sans-serif" font-size="13" fill="#52525b" text-anchor="middle">ARSIP DIGITAL SCAN SURAT MASUK RESMI — SMK TELKOM PURWOKERTO</text><line x1="48" y1="176" x2="752" y2="176" stroke="#18181b" stroke-width="3"/><text x="64" y="224" font-family="Courier New,monospace" font-size="15" font-weight="bold" fill="#18181b">Nomor Surat : ${safeNo}</text><text x="64" y="254" font-family="Arial,sans-serif" font-size="14" fill="#27272a">Lampiran    : 1 (Satu) Berkas Resmi</text><text x="64" y="284" font-family="Arial,sans-serif" font-size="14" font-weight="bold" fill="#18181b">Perihal     : ${safePerihal}</text><text x="64" y="346" font-family="Arial,sans-serif" font-size="14" fill="#18181b">Kepada Yth. Kepala SMK Telkom Purwokerto (Aris Puji Santoso, S.Kom., M.M)</text><text x="64" y="372" font-family="Arial,sans-serif" font-size="14" fill="#3f3f46">di Purwokerto</text><text x="64" y="426" font-family="Arial,sans-serif" font-size="14" fill="#27272a">Dengan hormat, bersama surat resmi ini kami sampaikan dokumen terkait:</text><rect x="64" y="450" width="672" height="120" rx="8" fill="#fafafa" stroke="#e4e4e7"/><text x="84" y="490" font-family="Arial,sans-serif" font-size="14" font-weight="bold" fill="#18181b">${safePerihal}</text><text x="84" y="520" font-family="Arial,sans-serif" font-size="13" fill="#52525b">Diteruskan secara berjenjang: ACC Kepala Sekolah -&gt; Waka Unit -&gt; Guru/Karyawan Pelaksana.</text><rect x="460" y="680" width="260" height="150" rx="10" fill="#f0fdf4" stroke="#bbf7d0"/><text x="590" y="715" font-family="Arial,sans-serif" font-size="13" font-weight="bold" fill="#166534" text-anchor="middle">TERVERIFIKASI TATA USAHA</text><text x="590" y="745" font-family="Courier New,monospace" font-size="12" fill="#15803d" text-anchor="middle">ACC KEPALA SEKOLAH</text><text x="590" y="795" font-family="Arial,sans-serif" font-size="13" font-weight="bold" fill="#14532d" text-anchor="middle">Aris Puji Santoso, S.Kom., M.M</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const INITIAL_DEMO_SURAT_MASUK = [
  {
    id: 'demo-masuk-1',
    no_urut: '001',
    tgl_surat: new Date().toISOString().slice(0, 10),
    unit_pengirim: 'Kurikulum/KUR',
    nomor_surat: '421.5/108/DISDIK/2026',
    asal_surat: 'Dinas Pendidikan dan Kebudayaan Provinsi Jawa Tengah',
    lampiran: '1 Berkas',
    perihal: 'Undangan rapat koordinasi persiapan pelaksanaan LKS SMK tingkat provinsi',
    sifat_surat: 'Segera',
    status_surat: 'Didisposisi',
    berkas_nama: 'Scan_Undangan_LKS_Disdik_Jateng.svg',
    berkas_tipe: 'image/svg+xml',
    berkas_url: buildSampleScanSuratDataUrl(
      '421.5/108/DISDIK/2026',
      'Dinas Pendidikan dan Kebudayaan Provinsi Jawa Tengah',
      'Undangan rapat koordinasi persiapan pelaksanaan LKS SMK tingkat provinsi'
    ),
    created_by: '123456',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-masuk-2',
    no_urut: '002',
    tgl_surat: new Date().toISOString().slice(0, 10),
    unit_pengirim: 'Humas/HUM',
    nomor_surat: 'TEL.042/YPT-DIV/XII/2026',
    asal_surat: 'Yayasan Pendidikan Telkom (YPT) Bandung',
    lampiran: '2 Lembar',
    perihal: 'Surat edaran pedoman tata naskah dinas dan kalender akademik Telkom Schools',
    sifat_surat: 'Penting',
    status_surat: 'Didisposisi',
    berkas_nama: 'Scan_Edaran_Tata_Naskah_YPT.svg',
    berkas_tipe: 'image/svg+xml',
    berkas_url: buildSampleScanSuratDataUrl(
      'TEL.042/YPT-DIV/XII/2026',
      'Yayasan Pendidikan Telkom (YPT) Bandung',
      'Surat edaran pedoman tata naskah dinas dan kalender akademik Telkom Schools'
    ),
    created_by: '123456',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-masuk-3',
    no_urut: '003',
    tgl_surat: '2026-11-24',
    unit_pengirim: 'Kesiswaan/SIS',
    nomor_surat: '089/TA-PWT/XI/2026',
    asal_surat: 'PT Telkom Akses Witel Purwokerto',
    lampiran: '1 Lampiran',
    perihal: 'Konfirmasi penerimaan peserta Praktik Kerja Lapangan (PKL) program TJKT & PPLG',
    sifat_surat: 'Biasa',
    status_surat: 'Selesai',
    berkas_nama: 'Scan_Konfirmasi_PKL_Telkom_Akses.svg',
    berkas_tipe: 'image/svg+xml',
    berkas_url: buildSampleScanSuratDataUrl(
      '089/TA-PWT/XI/2026',
      'PT Telkom Akses Witel Purwokerto',
      'Konfirmasi penerimaan peserta Praktik Kerja Lapangan (PKL) program TJKT & PPLG'
    ),
    created_by: '123456',
    created_at: '2026-11-24T08:00:00.000Z',
  },
  {
    id: 'demo-masuk-4',
    no_urut: '004',
    tgl_surat: new Date().toISOString().slice(0, 10),
    unit_pengirim: 'Humas/HUM',
    nomor_surat: '052/DISKOMINFO-BMS/XII/2026',
    asal_surat: 'Dinas Komunikasi dan Informatika Kabupaten Banyumas',
    lampiran: '1 Berkas Proposal',
    perihal: 'Undangan kolaborasi program Smart School dan pendampingan keamanan siber pelajar Banyumas',
    sifat_surat: 'Segera',
    status_surat: 'Diteruskan ke Kepsek',
    berkas_nama: 'Scan_Undangan_Diskominfo_Banyumas.svg',
    berkas_tipe: 'image/svg+xml',
    berkas_url: buildSampleScanSuratDataUrl(
      '052/DISKOMINFO-BMS/XII/2026',
      'Dinas Komunikasi dan Informatika Kabupaten Banyumas',
      'Undangan kolaborasi program Smart School dan pendampingan keamanan siber pelajar Banyumas'
    ),
    created_by: '123456',
    created_at: new Date().toISOString(),
  },
];

export const INITIAL_DEMO_DISPOSISI = [
  {
    id: 'demo-disp-1',
    surat_masuk_id: 'demo-masuk-1',
    nomor_surat: '421.5/108/DISDIK/2026',
    asal_surat: 'Dinas Pendidikan dan Kebudayaan Provinsi Jawa Tengah',
    perihal: 'Undangan rapat koordinasi persiapan pelaksanaan LKS SMK tingkat provinsi',
    dari_pimpinan: 'Kepala Sekolah',
    acc_kepsek: true,
    acc_kepsek_oleh: 'Aris Puji Santoso, S.Kom, M.M',
    tujuan_unit: 'Kurikulum/KUR',
    pejabat_penerima: 'Waka Kurikulum · Desti Nurcahyani, S.Pd.Si',
    instruksi: 'Hadiri rapat koordinasi dan siapkan daftar peserta LKS dari jurusan PPLG & TJKT.',
    sifat_disposisi: 'Segera',
    tenggat_waktu: '2026-12-12',
    status_disposisi: 'Diproses',
    ditugaskan_kepada_nips: ['20860016', '22000005'],
    ditugaskan_kepada_nama: ['Aris Rianto, S.Kom', 'Fendi Riawan, S.Kom'],
    catatan_waka: 'Mohon koordinasikan seleksi peserta LKS dan laporkan daftar nama paling lambat H-2.',
    ditugaskan_oleh: 'Desti Nurcahyani, S.Pd.Si (Waka Kurikulum)',
    ditugaskan_at: '2026-12-07T08:30:00.000Z',
    berkas_nama: 'Scan_Undangan_LKS_Disdik_Jateng.svg',
    berkas_tipe: 'image/svg+xml',
    berkas_url: buildSampleScanSuratDataUrl(
      '421.5/108/DISDIK/2026',
      'Dinas Pendidikan dan Kebudayaan Provinsi Jawa Tengah',
      'Undangan rapat koordinasi persiapan pelaksanaan LKS SMK tingkat provinsi'
    ),
    created_by: '07790022',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-disp-2',
    surat_masuk_id: 'demo-masuk-2',
    nomor_surat: 'TEL.042/YPT-DIV/XII/2026',
    asal_surat: 'Yayasan Pendidikan Telkom (YPT) Bandung',
    perihal: 'Surat edaran pedoman tata naskah dinas dan kalender akademik Telkom Schools',
    dari_pimpinan: 'Kepala Sekolah',
    acc_kepsek: true,
    acc_kepsek_oleh: 'Aris Puji Santoso, S.Kom, M.M',
    tujuan_unit: 'Humas/HUM',
    pejabat_penerima: 'Waka Humas · Krisma Dwi Brata, S.Kom',
    instruksi: 'Sosialisasikan pedoman tata naskah dinas dan publikasi kalender akademik ke mitra dan media sekolah.',
    sifat_disposisi: 'Penting',
    tenggat_waktu: '2026-12-15',
    status_disposisi: 'Diterima',
    ditugaskan_kepada_nips: ['26970046'],
    ditugaskan_kepada_nama: ['Puas Triawan, S.Kom, M.Kom'],
    catatan_waka: 'Silakan siapkan rilis pengumuman kalender akademik di portal informasi publik.',
    ditugaskan_oleh: 'Krisma Dwi Brata, S.Kom (Waka Humas)',
    ditugaskan_at: '2026-12-07T09:15:00.000Z',
    berkas_nama: 'Scan_Edaran_Tata_Naskah_YPT.svg',
    berkas_tipe: 'image/svg+xml',
    berkas_url: buildSampleScanSuratDataUrl(
      'TEL.042/YPT-DIV/XII/2026',
      'Yayasan Pendidikan Telkom (YPT) Bandung',
      'Surat edaran pedoman tata naskah dinas dan kalender akademik Telkom Schools'
    ),
    created_by: '07790022',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-disp-3',
    surat_masuk_id: 'demo-masuk-2',
    nomor_surat: 'TEL.042/YPT-DIV/XII/2026',
    asal_surat: 'Yayasan Pendidikan Telkom (YPT) Bandung',
    perihal: 'Surat edaran pedoman tata naskah dinas dan kalender akademik Telkom Schools',
    dari_pimpinan: 'Kepala Sekolah',
    acc_kepsek: true,
    acc_kepsek_oleh: 'Aris Puji Santoso, S.Kom, M.M',
    tujuan_unit: 'Umum/UM',
    pejabat_penerima: 'Kepala Tata Usaha · Sri Mulani Widayati, S.Pd, M.Pd',
    instruksi: 'Sesuaikan template persuratan resmi Tata Usaha dengan pedoman YPT terbaru.',
    sifat_disposisi: 'Penting',
    tenggat_waktu: '2026-12-15',
    status_disposisi: 'Menunggu',
    ditugaskan_kepada_nips: [],
    ditugaskan_kepada_nama: [],
    catatan_waka: '',
    berkas_nama: 'Scan_Edaran_Tata_Naskah_YPT.svg',
    berkas_tipe: 'image/svg+xml',
    berkas_url: buildSampleScanSuratDataUrl(
      'TEL.042/YPT-DIV/XII/2026',
      'Yayasan Pendidikan Telkom (YPT) Bandung',
      'Surat edaran pedoman tata naskah dinas dan kalender akademik Telkom Schools'
    ),
    created_by: '07790022',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-disp-4',
    surat_masuk_id: 'demo-masuk-1',
    nomor_surat: '421.5/108/DISDIK/2026',
    asal_surat: 'Dinas Pendidikan dan Kebudayaan Provinsi Jawa Tengah',
    perihal: 'Undangan rapat koordinasi persiapan pelaksanaan LKS SMK tingkat provinsi',
    dari_pimpinan: 'Kepala Sekolah',
    acc_kepsek: true,
    acc_kepsek_oleh: 'Aris Puji Santoso, S.Kom, M.M',
    tujuan_unit: 'Kesiswaan/SIS',
    pejabat_penerima: 'Waka Kesiswaan · Arif Muttakin, S.T',
    instruksi: 'Siapkan surat dispensasi, akomodasi, dan pembina pendamping delegasi siswa LKS.',
    sifat_disposisi: 'Segera',
    tenggat_waktu: '2026-12-14',
    status_disposisi: 'Diterima',
    ditugaskan_kepada_nips: ['26040005'],
    ditugaskan_kepada_nama: ['Joshua Putra Fesha, S.Kom'],
    catatan_waka: 'Koordinasikan daftar siswa peserta LKS bersama pembina ekstrakurikuler.',
    ditugaskan_oleh: 'Arif Muttakin, S.T (Waka Kesiswaan)',
    ditugaskan_at: '2026-12-07T10:00:00.000Z',
    berkas_nama: 'Scan_Undangan_LKS_Disdik_Jateng.svg',
    berkas_tipe: 'image/svg+xml',
    berkas_url: buildSampleScanSuratDataUrl(
      '421.5/108/DISDIK/2026',
      'Dinas Pendidikan dan Kebudayaan Provinsi Jawa Tengah',
      'Undangan rapat koordinasi persiapan pelaksanaan LKS SMK tingkat provinsi'
    ),
    created_by: '07790022',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-disp-5',
    surat_masuk_id: 'demo-masuk-1',
    nomor_surat: '421.5/108/DISDIK/2026',
    asal_surat: 'Dinas Pendidikan dan Kebudayaan Provinsi Jawa Tengah',
    perihal: 'Undangan rapat koordinasi persiapan pelaksanaan LKS SMK tingkat provinsi',
    dari_pimpinan: 'Kepala Sekolah',
    acc_kepsek: true,
    acc_kepsek_oleh: 'Aris Puji Santoso, S.Kom, M.M',
    tujuan_unit: 'Sarpras/SAR',
    pejabat_penerima: 'Waka Sarpras · Yogi Sasongko, S.Kom',
    instruksi: 'Pastikan kesiapan perangkat lab komputer dan jaringan untuk pemusatan latihan LKS.',
    sifat_disposisi: 'Penting',
    tenggat_waktu: '2026-12-13',
    status_disposisi: 'Menunggu',
    ditugaskan_kepada_nips: [],
    ditugaskan_kepada_nama: [],
    catatan_waka: '',
    berkas_nama: 'Scan_Undangan_LKS_Disdik_Jateng.svg',
    berkas_tipe: 'image/svg+xml',
    berkas_url: buildSampleScanSuratDataUrl(
      '421.5/108/DISDIK/2026',
      'Dinas Pendidikan dan Kebudayaan Provinsi Jawa Tengah',
      'Undangan rapat koordinasi persiapan pelaksanaan LKS SMK tingkat provinsi'
    ),
    created_by: '07790022',
    created_at: new Date().toISOString(),
  },
];

export const INITIAL_DEMO_BOOKING = [
  {
    id: 'demo-booking-1',
    no_urut: '001',
    nomor_surat: 'IZIN.001/SAR/SMKTEL/01/2027',
    fasilitas: 'Lapangan Utama / Olahraga',
    tgl_pengajuan: new Date().toISOString().slice(0, 10),
    tgl_pemakaian: '2027-01-08',
    jam_mulai: '08:00',
    jam_selesai: '11:00',
    pemohon: 'OSIS SMK Telkom Purwokerto',
    unit_pj: 'Kesiswaan/SIS',
    keperluan: 'Turnamen Futsal Antar Kelas & Pembukaan Classmeeting Semester Genap',
    status_booking: 'Disetujui',
    created_by: '123456',
    created_at: '2026-12-07T08:00:00.000Z',
  },
  {
    id: 'demo-booking-2',
    no_urut: '002',
    nomor_surat: 'IZIN.002/SAR/SMKTEL/01/2027',
    fasilitas: 'Lapangan Utama / Olahraga',
    tgl_pengajuan: new Date().toISOString().slice(0, 10),
    tgl_pemakaian: '2027-01-08',
    jam_mulai: '09:00',
    jam_selesai: '12:00',
    pemohon: 'Ekstrakurikuler Basket Stematel',
    unit_pj: 'Kesiswaan/SIS',
    keperluan: 'Latihan gabungan persiapan kejuaraan tingkat Kabupaten Banyumas',
    status_booking: 'Daftar Tunggu',
    created_by: '123456',
    created_at: '2026-12-07T09:15:00.000Z',
  },
  {
    id: 'demo-booking-3',
    no_urut: '003',
    nomor_surat: 'IZIN.003/SAR/SMKTEL/01/2027',
    fasilitas: 'Aula Serbaguna',
    tgl_pengajuan: new Date().toISOString().slice(0, 10),
    tgl_pemakaian: '2027-01-12',
    jam_mulai: '13:00',
    jam_selesai: '16:00',
    pemohon: 'Tim Humas & Kemitraan Industri',
    unit_pj: 'Humas/HUM',
    keperluan: 'Seminar Karier Digital & Penandatanganan MoU Mitra Industri',
    status_booking: 'Disetujui',
    created_by: '123456',
    created_at: '2026-12-07T10:00:00.000Z',
  },
];

export async function sha256Hex(text) {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return text;
}
