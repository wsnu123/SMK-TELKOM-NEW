import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRoleNotificationBadges,
  getResiCategoryFromCode,
  isValidResiCode,
  normalizeResiCode,
} from './notificationBadges.js';

test('isValidResiCode accepts both TAMU and GURU resi formats and rejects invalid codes', () => {
  assert.equal(isValidResiCode('TAMU-20261207-D4T1'), true);
  assert.equal(isValidResiCode('guru-20261208-ab12cd'), true);
  assert.equal(isValidResiCode('INVALID-12345'), false);
  assert.equal(isValidResiCode(''), false);
  assert.equal(normalizeResiCode('  guru-20261208-ab12  '), 'GURU-20261208-AB12');
  assert.equal(getResiCategoryFromCode('GURU-20261208-AB12'), 'guru');
  assert.equal(getResiCategoryFromCode('TAMU-20261207-D4T1'), 'tamu');
});

test('computeRoleNotificationBadges computes tailored pending counts for KS, Waka, Kepala TU, Staf, and Admin TU', () => {
  const suratMasukList = [
    { id: 'm1', status_surat: 'Diterima' },
    { id: 'm2', status_surat: 'Diteruskan ke Kepsek' },
    { id: 'm3', status_surat: 'Diteruskan ke Kepsek' },
    { id: 'm4', status_surat: 'Selesai' },
  ];
  const disposisiList = [
    { id: 'd1', tujuan_unit: 'Kurikulum/KUR', status_disposisi: 'Menunggu', ditugaskan_kepada_nips: [] },
    { id: 'd2', tujuan_unit: 'Kurikulum/KUR', status_disposisi: 'Diproses', ditugaskan_kepada_nips: ['20860016'] },
    { id: 'd3', tujuan_unit: 'Umum/UM', status_disposisi: 'Menunggu', ditugaskan_kepada_nips: [] },
    { id: 'd4', tujuan_unit: 'Humas/HUM', status_disposisi: 'Selesai', ditugaskan_kepada_nips: ['20860016'] },
  ];
  const permohonanTamuList = [
    { id: 't1', status_tiket: 'Diajukan', submitted_by_nip: null },
    { id: 't2', status_tiket: 'Diajukan', submitted_by_nip: '20860016' },
    { id: 't3', status_tiket: 'Disetujui', submitted_by_nip: '20860016' },
  ];
  const bookingList = [
    { id: 'b1', status_booking: 'Daftar Tunggu' },
    { id: 'b2', status_booking: 'Disetujui' },
  ];
  const sertifikatList = [
    { id: 's1', nip: '20860016', status_verifikasi: 'Menunggu Verifikasi' },
    { id: 's2', nip: '99999999', status_verifikasi: 'Perlu Revisi' },
  ];

  // Kepala Sekolah
  const ks = computeRoleNotificationBadges({
    roleFlags: { isKepsek: true },
    suratMasukList,
    disposisiList,
    permohonanTamuList,
    bookingList,
    sertifikatList,
  });
  assert.equal(ks.sidebarBadges['meja-kepsek'], 2);
  assert.equal(ks.sidebarBadges.disposisi, 3);
  assert.equal(ks.totalActionRequired, 5);

  // Waka Kurikulum
  const waka = computeRoleNotificationBadges({
    roleFlags: { isWaka: true },
    userUnits: ['Kurikulum/KUR'],
    suratMasukList,
    disposisiList,
    permohonanTamuList,
    bookingList,
    sertifikatList,
  });
  assert.equal(waka.sidebarBadges.disposisi, 2);
  assert.equal(waka.unassignedUnitDisposisi, 1);
  assert.equal(waka.totalActionRequired, 2);

  // Kepala TU (Umum/UM + Admin TU responsibilities)
  const ktu = computeRoleNotificationBadges({
    roleFlags: { isKepalaTU: true, isAdminTU: true },
    userUnits: ['Umum/UM'],
    suratMasukList,
    disposisiList,
    permohonanTamuList,
    bookingList,
    sertifikatList,
  });
  assert.equal(ktu.sidebarBadges.disposisi, 1);
  assert.equal(ktu.sidebarBadges.masuk, 1);
  assert.equal(ktu.sidebarBadges.tamu, 2);
  assert.equal(ktu.sidebarBadges.booking, 0);
  assert.equal(ktu.sidebarBadges.sertifikat, 1);
  assert.equal(ktu.totalActionRequired, 5);

  // Staf Unit / Guru
  const staf = computeRoleNotificationBadges({
    roleFlags: { isStafUnit: true },
    userNip: '20860016',
    suratMasukList,
    disposisiList,
    permohonanTamuList,
    bookingList,
    sertifikatList,
  });
  assert.equal(staf.sidebarBadges['tugas-unit'], 1);
  assert.equal(staf.sidebarBadges['pengajuan-surat'], 1);
  assert.equal(staf.sidebarBadges.sertifikat, 1);
  assert.equal(staf.totalActionRequired, 3);
});

test('computeRoleNotificationBadges counts surat_masuk routed to Waka, POH KS, and KS+Waka', () => {
  const suratMasukList = [
    {
      id: 'w1',
      status_surat: 'Diteruskan ke Waka',
      tujuan_disposisi_role: 'waka',
      tujuan_waka_units: ['Kurikulum/KUR'],
    },
    {
      id: 'w2',
      status_surat: 'Diteruskan ke Waka',
      tujuan_disposisi_role: 'waka',
      tujuan_waka_units: ['Humas/HUM'],
    },
    {
      id: 'p1',
      status_surat: 'Diteruskan ke POH KS',
      tujuan_disposisi_role: 'poh',
      tujuan_poh_nip: '20860019',
    },
    {
      id: 'kw1',
      status_surat: 'Diteruskan ke Kepsek',
      tujuan_disposisi_role: 'kepsek_waka',
      tujuan_waka_units: ['ALL'],
    },
  ];

  const wakaKurikulum = computeRoleNotificationBadges({
    roleFlags: { isWaka: true },
    userNip: '20860019',
    userUnits: ['Kurikulum/KUR'],
    suratMasukList,
  });
  assert.equal(wakaKurikulum.pendingWakaSuratMasuk, 3);
  assert.equal(wakaKurikulum.disposisiUnit, 3);
  assert.equal(wakaKurikulum.totalActionRequired, 3);

  const wakaHumas = computeRoleNotificationBadges({
    roleFlags: { isWaka: true },
    userNip: '20900025',
    userUnits: ['Humas/HUM'],
    suratMasukList,
  });
  assert.equal(wakaHumas.pendingWakaSuratMasuk, 2);

  const ks = computeRoleNotificationBadges({
    roleFlags: { isKepsek: true },
    suratMasukList,
  });
  assert.equal(ks.mejaKepsek, 2);

  // Bu Lani (Kepala TU) menerima surat ke ALL & Umum/UM
  const kepalaTu = computeRoleNotificationBadges({
    roleFlags: { isSuperAdmin: true, isKepalaTU: true, isAdminTU: true },
    userNip: '96700039',
    userUnits: ['Umum/UM'],
    suratMasukList: [
      ...suratMasukList,
      {
        id: 'um1',
        status_surat: 'Diteruskan ke Waka',
        tujuan_disposisi_role: 'waka',
        tujuan_waka_units: ['Umum/UM'],
      },
    ],
  });
  assert.equal(kepalaTu.pendingWakaSuratMasuk, 2);
  assert.equal(kepalaTu.sidebarBadges.disposisi, 0);
  assert.equal(kepalaTu.sidebarBadges['meja-kepsek'], 0);

  // Petugas Administrasi biasa tidak memiliki badge Disposisi atau Meja Kepsek
  const regularSuperAdmin = computeRoleNotificationBadges({
    roleFlags: { isSuperAdmin: true, isAdminTU: true },
    suratMasukList,
    disposisiList: [
      { id: 'd1', tujuan_unit: 'Kurikulum/KUR', status_disposisi: 'Menunggu' },
    ],
  });
  assert.equal(regularSuperAdmin.sidebarBadges.disposisi, 0);
  assert.equal(regularSuperAdmin.sidebarBadges['meja-kepsek'], 0);
});

test('computeRoleNotificationBadges counts pending pengantar_lomba for Petugas Administrasi and Staf Unit', () => {
  const pengantarLombaList = [
    { id: 'pl1', status_surat: 'Menunggu ACC', nip_pemohon: '20860016' },
    { id: 'pl2', status_surat: 'Disetujui', nip_pemohon: '20860016' },
    { id: 'pl3', status_surat: 'Menunggu ACC', nip_pemohon: '20900099' },
  ];

  const superAdmin = computeRoleNotificationBadges({
    roleFlags: { isSuperAdmin: true, isAdminTU: true },
    pengantarLombaList,
  });
  assert.equal(superAdmin.pendingPengantarLombaAdmin, 2);
  assert.equal(superAdmin.suratKeluar, 2);
  assert.equal(superAdmin.permohonanTamu, 0);

  const staf = computeRoleNotificationBadges({
    roleFlags: { isStafUnit: true },
    userNip: '20860016',
    pengantarLombaList,
  });
  assert.equal(staf.myPendingPengantarLomba, 1);
  assert.equal(staf.pengantarLomba, 1);
});

test('computeRoleNotificationBadges counts pending dispen_siswa for Petugas Administrasi and Staf Unit', () => {
  const dispenSiswaList = [
    { id: 'ds1', status_surat: 'Menunggu ACC', nip_pemohon: '20860016' },
    { id: 'ds2', status_surat: 'Disetujui', nip_pemohon: '20860016' },
    { id: 'ds3', status_surat: 'Menunggu ACC', nip_pemohon: '20900099' },
  ];

  const superAdmin = computeRoleNotificationBadges({
    roleFlags: { isSuperAdmin: true, isAdminTU: true },
    dispenSiswaList,
  });
  assert.equal(superAdmin.pendingDispenSiswaAdmin, 2);
  assert.equal(superAdmin.suratKeluar, 2);

  const staf = computeRoleNotificationBadges({
    roleFlags: { isStafUnit: true },
    userNip: '20860016',
    dispenSiswaList,
  });
  assert.equal(staf.myPendingDispenSiswa, 1);
  assert.equal(staf.dispenSiswa, 1);
});


