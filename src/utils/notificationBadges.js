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
 * - Kepala Sekolah (isKepsek): surat_masuk forwarded to Kepsek + active dispositions
 * - Waka / Kepala TU (isWaka / isKepalaTU): dispositions routed to their units that are not Selesai
 * - Staf Unit / Guru (isStafUnit): assigned dispositions not Selesai + own pending surat + own pending/revision certificates
 * - Admin TU / Super Admin (isAdminTU): pending guest tickets, surat_masuk waiting forwarding, active dispositions,
 *   waiting-list bookings, certificates awaiting verification
 *
 * @param {{
 *   roleFlags?: Record<string, boolean>,
 *   userNip?: string,
 *   userUnits?: string[],
 *   suratMasukList?: Array<Record<string, any>>,
 *   disposisiList?: Array<Record<string, any>>,
 *   permohonanTamuList?: Array<Record<string, any>>,
 *   bookingList?: Array<Record<string, any>>,
 *   sertifikatList?: Array<Record<string, any>>,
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

  const pendingSuratMasukAdmin = suratMasukList.filter(
    (item) => (item.status_surat || 'Diterima') === 'Diterima'
  ).length;

  const pendingSuratKeluarAdmin = suratKeluarList.filter(
    (item) => item.status_surat === 'Menunggu Diproses'
  ).length;

  const pendingKepsek = suratMasukList.filter(
    (item) => item.status_surat === 'Diteruskan ke Kepsek'
  ).length;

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

  // Map counts directly to sidebar menu keys
  const sidebarBadges = {
    'meja-kepsek': isKepsek || isSuperAdmin ? pendingKepsek : 0,
    'masuk': isAdminTU || isSuperAdmin ? pendingSuratMasukAdmin : 0,
    'keluar': isAdminTU || isSuperAdmin ? pendingSuratKeluarAdmin : 0,
    'disposisi': isWaka || isKepalaTU
      ? pendingUnitDisposisi
      : isKepsek || isAdminTU || isSuperAdmin
        ? activeDisposisiAll
        : 0,
    'tamu': isAdminTU || isSuperAdmin ? pendingGuestTickets : 0,
    'booking': isAdminTU || isSuperAdmin ? waitingBookings : 0,
    'sertifikat': isAdminTU || isSuperAdmin
      ? pendingSertifikatAll
      : myRevisionOrPendingSertifikat,
    'tugas-unit': isStafUnit ? assignedToMeDisposisi : 0,
    'pengajuan-surat': isStafUnit ? myPendingSurat : 0,
  };

  let totalActionRequired = 0;
  if (isSuperAdmin) {
    totalActionRequired =
      pendingKepsek +
      pendingSuratMasukAdmin +
      pendingSuratKeluarAdmin +
      pendingGuestTickets +
      waitingBookings +
      pendingSertifikatAll;
  } else if (isKepsek) {
    totalActionRequired = pendingKepsek + activeDisposisiAll;
  } else if (isWaka) {
    totalActionRequired = pendingUnitDisposisi;
  } else if (isKepalaTU) {
    totalActionRequired =
      pendingUnitDisposisi +
      pendingSuratMasukAdmin +
      pendingSuratKeluarAdmin +
      pendingGuestTickets +
      waitingBookings +
      pendingSertifikatAll;
  } else if (isAdminTU) {
    totalActionRequired =
      pendingSuratMasukAdmin +
      pendingSuratKeluarAdmin +
      pendingGuestTickets +
      waitingBookings +
      pendingSertifikatAll;
  } else {
    totalActionRequired =
      assignedToMeDisposisi + myPendingSurat + myRevisionOrPendingSertifikat;
  }

  return {
    pendingSuratMasukAdmin,
    pendingSuratKeluarAdmin,
    pendingKepsek,
    activeDisposisiAll,
    pendingUnitDisposisi,
    unassignedUnitDisposisi,
    assignedToMeDisposisi,
    pendingGuestTickets,
    myPendingSurat,
    waitingBookings,
    pendingSertifikatAll,
    myRevisionOrPendingSertifikat,
    mejaKepsek: sidebarBadges['meja-kepsek'],
    suratMasuk: sidebarBadges['masuk'],
    suratKeluar: sidebarBadges['keluar'],
    disposisi: sidebarBadges['disposisi'],
    disposisiUnit: isWaka || isKepalaTU ? pendingUnitDisposisi : sidebarBadges['tugas-unit'],
    bookingFasilitas: sidebarBadges['booking'],
    permohonanTamu: sidebarBadges['tamu'],
    sertifikat: sidebarBadges['sertifikat'],
    sidebarBadges,
    totalActionRequired,
  };
}
