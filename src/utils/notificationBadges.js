import {
  isSuratMasukForWaka,
  isSuratMasukVisibleToKepsek,
} from '../seeds/pegawaiDirectory.js';

/**
 * Pure domain logic for role-based real-time notification badges & resi validation.
 * Decoupled from React/DOM so it can be deterministically unit-tested via node:test.
 */

export const RESI_CODE_REGEX = /^(TAMU|GURU)-[0-9]{8}-[A-Z0-9]{4,8}$/;

export function normalizeResiCode(raw) {
  return String(raw || '').trim().toUpperCase();
}

export function isValidResiCode(raw) {
  return RESI_CODE_REGEX.test(normalizeResiCode(raw));
}

export function getResiCategoryFromCode(raw) {
  const code = normalizeResiCode(raw);
  if (code.startsWith('GURU-')) return 'guru';
  if (code.startsWith('TAMU-')) return 'tamu';
  return null;
}

/**
 * Computes pending action counts per navigation tab tailored to the signed-in role:
 * - Kepala Sekolah (isKepsek): surat_masuk routed to Kepsek/POH/KS+Waka + active dispositions
 * - Waka / Kepala TU (isWaka / isKepalaTU): incoming surat_masuk routed to Waka/POH + dispositions routed to their units
 * - Staf Unit / Guru (isStafUnit): assigned dispositions not Selesai + own pending surat + own pending/revision certificates
 * - Admin TU / Petugas Administrasi (isAdminTU): pending guest tickets, surat_masuk waiting forwarding, active dispositions,
 *   waiting-list bookings, certificates awaiting verification
 *
 * @param {{
 *   roleFlags?: Record<string, boolean>,
 *   userNip?: string,
 *   userUnits?: string[],
 *   suratMasukList?: Array<Record<string, any>>,
 *   suratKeluarList?: Array<Record<string, any>>,
 *   disposisiList?: Array<Record<string, any>>,
 *   permohonanTamuList?: Array<Record<string, any>>,
 *   bookingList?: Array<Record<string, any>>,
 *   sertifikatList?: Array<Record<string, any>>,
 *   pengantarLombaList?: Array<Record<string, any>>,
 *   dispenSiswaList?: Array<Record<string, any>>,
 * }} [params]
 */
export function computeRoleNotificationBadges({
  roleFlags = {},
  userNip = '',
  userUnits = [],
  suratMasukList = [],
  suratKeluarList = [],
  disposisiList = [],
  permohonanTamuList = [],
  bookingList = [],
  sertifikatList = [],
  pengantarLombaList = [],
  dispenSiswaList = [],
} = {}) {
  const {
    isSuperAdmin = false,
    isAdminTU = false,
    isKepsek = false,
    isWaka = false,
    isKepalaTU = false,
    isStafUnit = false,
  } = roleFlags;

  const normalizedNip = String(userNip || '').trim();
  const unitSet = new Set(Array.isArray(userUnits) ? userUnits : []);
  const receiverPseudoUser = {
    nip: normalizedNip,
    role: isWaka ? 'Waka' : 'Petugas Administrasi',
    jabatan: isKepalaTU ? 'Kepala Tata Usaha' : '',
    unit: Array.from(unitSet)[0] || '',
  };

  const pendingSuratMasukAdmin = suratMasukList.filter(
    (item) => (item.status_surat || 'Diterima') === 'Diterima'
  ).length;

  const pendingSuratKeluarAdmin = suratKeluarList.filter(
    (item) => item.status_surat === 'Menunggu Diproses'
  ).length;

  const pendingKepsek = suratMasukList.filter((item) =>
    isSuratMasukVisibleToKepsek(item)
  ).length;

  const pendingWakaSuratMasuk =
    isWaka || isKepalaTU
      ? suratMasukList.filter((item) => {
          if (isWaka) {
            // Check against userUnits when unitSet is provided for Waka
            const status = item?.status_surat || 'Diterima';
            const roleTarget = item?.tujuan_disposisi_role || '';
            const isWakaRoute =
              status === 'Diteruskan ke Waka' ||
              status === 'Diteruskan ke POH KS' ||
              (status === 'Diteruskan ke Kepsek' && roleTarget === 'kepsek_waka');
            if (!isWakaRoute) return false;
            if (status === 'Diteruskan ke POH KS' || roleTarget === 'poh') {
              const pohNip = String(item?.tujuan_poh_nip || '').trim().toLowerCase();
              if (pohNip) return Boolean(normalizedNip && normalizedNip.toLowerCase() === pohNip);
              return true;
            }
            const targetUnits = Array.isArray(item?.tujuan_waka_units)
              ? item.tujuan_waka_units.filter(Boolean)
              : [];
            if (targetUnits.length === 0 || targetUnits.includes('ALL')) return true;
            return targetUnits.some((u) => unitSet.has(u));
          }
          return isSuratMasukForWaka(item, receiverPseudoUser);
        }).length
      : 0;

  const activeDisposisiAll = disposisiList.filter(
    (item) => item.status_disposisi !== 'Selesai'
  ).length;

  const pendingUnitDisposisi = disposisiList.filter((item) => {
    if (item.status_disposisi === 'Selesai') return false;
    if (unitSet.size === 0) return false;
    return unitSet.has(item.tujuan_unit);
  }).length;

  const unassignedUnitDisposisi = disposisiList.filter((item) => {
    if (item.status_disposisi === 'Selesai') return false;
    if (unitSet.size === 0 || !unitSet.has(item.tujuan_unit)) return false;
    return !Array.isArray(item.ditugaskan_kepada_nips) || item.ditugaskan_kepada_nips.length === 0;
  }).length;

  const assignedToMeDisposisi = disposisiList.filter((item) => {
    if (item.status_disposisi === 'Selesai') return false;
    const assignedNips = Array.isArray(item.ditugaskan_kepada_nips)
      ? item.ditugaskan_kepada_nips
      : [];
    return normalizedNip && assignedNips.includes(normalizedNip);
  }).length;

  const pendingGuestTickets = permohonanTamuList.filter(
    (item) => (item.status_tiket || 'Diajukan') === 'Diajukan'
  ).length;

  const myPendingSurat = permohonanTamuList.filter((item) => {
    if (item.status_tiket !== 'Diajukan' && item.status_tiket !== 'Diproses') return false;
    if (!normalizedNip) return false;
    return item.submitted_by_nip === normalizedNip;
  }).length;

  const waitingBookings = bookingList.filter(
    (item) =>
      item.status_booking === 'Menunggu Verifikasi' ||
      item.status_booking === 'Daftar Tunggu'
  ).length;

  const pendingSertifikatAll = sertifikatList.filter(
    (item) => (item.status_verifikasi || 'Menunggu Verifikasi') === 'Menunggu Verifikasi'
  ).length;

  const myRevisionOrPendingSertifikat = sertifikatList.filter((item) => {
    if (!normalizedNip || item.nip !== normalizedNip) return false;
    return (
      item.status_verifikasi === 'Perlu Revisi' ||
      item.status_verifikasi === 'Menunggu Verifikasi'
    );
  }).length;

  const pendingPengantarLombaAdmin = pengantarLombaList.filter(
    (item) => (item.status_surat || 'Menunggu ACC') === 'Menunggu ACC'
  ).length;

  const myPendingPengantarLomba = pengantarLombaList.filter((item) => {
    if ((item.status_surat || 'Menunggu ACC') !== 'Menunggu ACC') return false;
    if (!normalizedNip) return false;
    return (
      String(item.nip_pemohon || '').trim() === normalizedNip ||
      String(item.created_by || '').trim() === normalizedNip
    );
  }).length;

  const pendingDispenSiswaAdmin = dispenSiswaList.filter(
    (item) => (item.status_surat || 'Menunggu ACC') === 'Menunggu ACC'
  ).length;

  const myPendingDispenSiswa = dispenSiswaList.filter((item) => {
    if ((item.status_surat || 'Menunggu ACC') !== 'Menunggu ACC') return false;
    if (!normalizedNip) return false;
    return (
      String(item.nip_pemohon || '').trim() === normalizedNip ||
      String(item.created_by || '').trim() === normalizedNip
    );
  }).length;

  const receiverDisposisiUnitCount = pendingUnitDisposisi + pendingWakaSuratMasuk;

  // Map counts directly to sidebar menu keys
  const sidebarBadges = {
    'meja-kepsek': isKepsek ? pendingKepsek : 0,
    'masuk': isAdminTU || isSuperAdmin ? pendingSuratMasukAdmin : 0,
    'keluar':
      isAdminTU || isSuperAdmin
        ? pendingSuratKeluarAdmin + pendingPengantarLombaAdmin + pendingDispenSiswaAdmin
        : 0,
    'disposisi': isWaka || isKepalaTU
      ? pendingUnitDisposisi
      : isKepsek
        ? activeDisposisiAll
        : 0,
    'disposisi-unit': isWaka || isKepalaTU
      ? receiverDisposisiUnitCount
      : isStafUnit
        ? assignedToMeDisposisi
        : 0,
    'tamu': isAdminTU || isSuperAdmin ? pendingGuestTickets : 0,
    'booking': 0,
    'sertifikat': isAdminTU || isSuperAdmin
      ? pendingSertifikatAll
      : myRevisionOrPendingSertifikat,
    'tugas-unit': isStafUnit ? assignedToMeDisposisi : 0,
    'pengajuan-surat': isStafUnit ? myPendingSurat : 0,
    'pengantar-lomba': isStafUnit || isWaka ? myPendingPengantarLomba : 0,
    'dispen-siswa': isStafUnit || isWaka ? myPendingDispenSiswa : 0,
  };

  let totalActionRequired = 0;
  if (isSuperAdmin && isKepalaTU) {
    totalActionRequired =
      receiverDisposisiUnitCount +
      pendingSuratMasukAdmin +
      pendingSuratKeluarAdmin +
      pendingGuestTickets +
      pendingPengantarLombaAdmin +
      pendingDispenSiswaAdmin +
      pendingSertifikatAll;
  } else if (isSuperAdmin) {
    totalActionRequired =
      pendingSuratMasukAdmin +
      pendingSuratKeluarAdmin +
      pendingGuestTickets +
      pendingPengantarLombaAdmin +
      pendingDispenSiswaAdmin +
      pendingSertifikatAll;
  } else if (isKepsek) {
    totalActionRequired = pendingKepsek + activeDisposisiAll;
  } else if (isWaka) {
    totalActionRequired = receiverDisposisiUnitCount;
  } else if (isKepalaTU) {
    totalActionRequired =
      receiverDisposisiUnitCount +
      pendingSuratMasukAdmin +
      pendingSuratKeluarAdmin +
      pendingGuestTickets +
      pendingPengantarLombaAdmin +
      pendingDispenSiswaAdmin +
      pendingSertifikatAll;
  } else if (isAdminTU) {
    totalActionRequired =
      pendingSuratMasukAdmin +
      pendingSuratKeluarAdmin +
      pendingGuestTickets +
      pendingPengantarLombaAdmin +
      pendingDispenSiswaAdmin +
      pendingSertifikatAll;
  } else {
    totalActionRequired =
      assignedToMeDisposisi +
      myPendingSurat +
      myPendingPengantarLomba +
      myPendingDispenSiswa +
      myRevisionOrPendingSertifikat;
  }

  return {
    pendingSuratMasukAdmin,
    pendingSuratKeluarAdmin,
    pendingKepsek,
    pendingWakaSuratMasuk,
    activeDisposisiAll,
    pendingUnitDisposisi,
    unassignedUnitDisposisi,
    assignedToMeDisposisi,
    pendingGuestTickets,
    pendingPengantarLombaAdmin,
    pendingDispenSiswaAdmin,
    myPendingSurat,
    myPendingPengantarLomba,
    myPendingDispenSiswa,
    waitingBookings,
    pendingSertifikatAll,
    myRevisionOrPendingSertifikat,
    mejaKepsek: sidebarBadges['meja-kepsek'],
    suratMasuk: sidebarBadges['masuk'],
    suratKeluar: sidebarBadges['keluar'],
    disposisi: sidebarBadges['disposisi'],
    disposisiUnit: sidebarBadges['disposisi-unit'],
    bookingFasilitas: sidebarBadges['booking'],
    permohonanTamu: sidebarBadges['tamu'],
    sertifikat: sidebarBadges['sertifikat'],
    pengantarLomba: sidebarBadges['pengantar-lomba'],
    dispenSiswa: sidebarBadges['dispen-siswa'],
    sidebarBadges,
    totalActionRequired,
  };
}

