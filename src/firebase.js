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
  isPustakawanAccount,
  isSuratMasukForWaka,
  isSuratMasukVisibleToKepsek,
  isWakaAccount,
  KEPALA_TU_CONFIG,
  mergeDefaultPegawai,
  POH_PEJABAT_OPTIONS,
  PUSTAKAWAN_CONFIG,
  UNIT_PEJABAT_DISPOSISI_MAP,
  WAKA_PEJABAT_CONFIG,
} from './seeds/pegawaiDirectory';

/**
 * Konfigurasi penyimpanan utama sekarang menggunakan Server API + Private Vercel Blob.
 * Stub ekspor Firebase di bawah ini dipertahankan agar seluruh modul tetap ringan (0 KB Firebase SDK).
 */
export const isFirebaseConfigured = false;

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
  'Perpustakaan',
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

export const ADMIN_ROLE_OPTIONS = ['Petugas Administrasi', 'Admin TU', 'Kepala Sekolah', 'Waka', 'Pustakawan', 'Staf Unit'];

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

const app = null;
const db = null;
const auth = null;
const googleProvider = null;

export { app, db, auth, googleProvider };

export async function testConnection() {
  return false;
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
  isPustakawanAccount,
  isSuratMasukForWaka,
  isSuratMasukVisibleToKepsek,
  isWakaAccount,
  KEPALA_TU_CONFIG,
  mergeDefaultPegawai,
  POH_PEJABAT_OPTIONS,
  PUSTAKAWAN_CONFIG,
  UNIT_PEJABAT_DISPOSISI_MAP,
  WAKA_PEJABAT_CONFIG,
};
export const DEFAULT_DEMO_PEGAWAI = DEFAULT_PEGAWAI_DIRECTORY;

export const INITIAL_DEMO_PERMOHONAN_TAMU = [];

export const INITIAL_DEMO_SURAT = [];

export const INITIAL_DEMO_SURAT_MASUK = [];

export const INITIAL_DEMO_DISPOSISI = [];

export const INITIAL_DEMO_BOOKING = [];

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
