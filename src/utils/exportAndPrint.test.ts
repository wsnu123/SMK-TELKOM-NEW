import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAgendaCsv,
  buildBuktiResiPrintHtml,
  buildLembarDisposisiPrintHtml,
  buildReportPrintHtml,
  buildSuratResmiPrintHtml,
  buildSuratTugasPrintHtml,
  buildTemplateSuratDocHtml,
  buildUnifiedRekapRecords,
  classifyRekapCategory,
  filterRecordsByMonthAndUnit,
  generateQrSvg,
  getAvailableMonths,
} from './exportAndPrint.js';

test('filterRecordsByMonthAndUnit and getAvailableMonths filter accurately by YYYY-MM and unit', () => {
  const sample = [
    { id: '1', tgl_surat: '2026-12-07', unit_pengirim: 'Humas/HUM' },
    { id: '2', tgl_surat: '2026-12-01', unit_pengirim: 'Kurikulum/KUR' },
    { id: '3', tgl_surat: '2026-11-18', unit_pengirim: 'Humas/HUM' },
  ];

  assert.deepEqual(getAvailableMonths(sample, 'tgl_surat'), ['2026-12', '2026-11']);
  assert.equal(
    filterRecordsByMonthAndUnit(sample, { month: '2026-12', unit: 'ALL' }).length,
    2
  );
  assert.equal(
    filterRecordsByMonthAndUnit(sample, { month: '2026-12', unit: 'Humas/HUM' }).length,
    1
  );
  assert.equal(
    filterRecordsByMonthAndUnit(sample, { month: 'ALL', unit: 'Humas/HUM' }).length,
    2
  );
});

test('buildAgendaCsv outputs UTF-8 BOM and escapes commas/quotes safely', () => {
  const csv = buildAgendaCsv('keluar', [
    {
      no_urut: '001',
      tgl_surat: '2026-12-08',
      nomor_surat: 'SMKTEL.001/HUM/DOY/HM.00/12/2026',
      unit_pengirim: 'Humas/HUM',
      ditujukan_kepada: 'PT Telkom, Tbk "Purwokerto"',
      perihal: 'Undangan rapat',
      lampiran: '1 Berkas',
      sifat_surat: 'Penting',
      status_surat: 'Terkirim',
      created_by: '123456',
    },
  ]);

  assert.ok(csv.startsWith('\uFEFFNo Urut,Tanggal Surat,Nomor Surat'));
  assert.ok(csv.includes('"PT Telkom, Tbk ""Purwokerto"""'));
});

test('print HTML builders include Kop Sekolah, auto number, signature, QR SVG, and escape XSS payloads', async () => {
  const qrSvg = await generateQrSvg('SMKTEL.001/HUM/DOY/HM.00/12/2026');
  assert.ok(qrSvg.includes('<svg'));

  const suratHtml = buildSuratResmiPrintHtml({
    surat: {
      no_urut: '001',
      tgl_surat: '2026-12-08',
      nomor_surat: 'SMKTEL.001/HUM/DOY/HM.00/12/2026',
      unit_pengirim: 'Humas/HUM',
      ditujukan_kepada: 'Mitra <script>alert(1)</script>',
      perihal: 'Sinkronisasi Kurikulum',
      lampiran: '1 Berkas',
    },
    mode: 'keluar',
    qrSvg,
  });
  assert.ok(suratHtml.includes('SMK TELKOM PURWOKERTO'));
  assert.ok(suratHtml.includes('Aris Puji Santoso'));
  assert.ok(suratHtml.includes('SMKTEL.001/HUM/DOY/HM.00/12/2026'));
  assert.ok(!suratHtml.includes('<script>alert(1)</script>'));
  assert.ok(suratHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));

  // Surat Masuk explicitly shows Kepala Sekolah & Petugas Administrasi recipient
  const masukHtml = buildSuratResmiPrintHtml({
    surat: {
      no_urut: '002',
      tgl_surat: '2026-12-08',
      nomor_surat: '421.5/108/DISDIK/2026',
      asal_surat: 'Dinas Pendidikan Jateng',
      unit_pengirim: 'Kurikulum/KUR',
      perihal: 'Edaran Kurikulum',
    },
    mode: 'masuk',
    qrSvg,
  });
  assert.ok(masukHtml.includes('Kepala Sekolah &amp; Petugas Administrasi'));

  const dispHtml = buildLembarDisposisiPrintHtml({
    disposisi: {
      nomor_surat: '421.5/108/DISDIK/2026',
      asal_surat: 'Dinas Pendidikan',
      perihal: 'Rapat LKS',
      acc_kepsek: true,
      tujuan_unit: 'Kurikulum/KUR',
      instruksi: 'Siapkan tim LKS',
      tenggat_waktu: '2026-12-15',
      ditugaskan_kepada_nama: ['Aris Rianto, S.Kom'],
    },
    qrSvg,
  });
  assert.ok(dispHtml.includes('LEMBAR DISPOSISI PIMPINAN'));
  assert.ok(dispHtml.includes('DI-ACC KEPALA SEKOLAH'));
  assert.ok(dispHtml.includes('Aris Rianto, S.Kom'));

  const reportHtml = buildReportPrintHtml({
    type: 'masuk',
    records: [{ tgl_surat: '2026-12-08', nomor_surat: 'AM.001', asal_surat: 'YPT', unit_pengirim: 'Umum/UM', perihal: 'Edaran' }],
    monthLabel: 'Desember 2026',
    unitLabel: 'Semua Unit',
    qrSvg,
  });
  assert.ok(reportHtml.includes('LAPORAN BUKU AGENDA SURAT MASUK'));
  assert.ok(reportHtml.includes('Desember 2026'));

  const resiHtml = buildBuktiResiPrintHtml({
    ticket: {
      kode_tiket: 'GURU-20261208-AB12CD',
      kategori_pemohon: 'guru',
      jenis_layanan: 'Surat Tugas',
      instansi: 'Kurikulum/KUR',
      unit_tujuan: 'Umum/UM',
      perihal_singkat: 'Pendampingan LKS',
      status_tiket: 'Diproses',
    },
    qrSvg,
  });
  assert.ok(resiHtml.includes('GURU-20261208-AB12CD'));
  assert.ok(resiHtml.includes('Guru &amp; Pegawai Internal'));
});

test('buildSuratTugasPrintHtml renders exact SURAT TUGAS layout with 4-column personnel table, activity fields, TTD Kepala Sekolah, and SPPD Visum box', async () => {
  const qrSvg = await generateQrSvg('SMKTel.1589R/UM000/KS-00/12/2026');
  const html = buildSuratTugasPrintHtml({
    surat: {
      nomor_surat: 'SMKTel.1589R/UM000/KS-00/12/2026',
      tgl_surat: '2026-12-02',
      daftar_petugas: [
        { nama: 'Fendi Riawan, S.Kom', nip: '22000005', keterangan: '-' },
        { nama: 'Puas Triawan,S.Kom,M.Kom', nip: '26970046', keterangan: '-' },
        { nama: 'Joshua Putra Fesha, S.Kom', nip: '26040005', keterangan: '-' },
      ],
      nama_kegiatan: 'Mengikuti pelatihan Robotic - Training Tour 2026 PT Alpha Mechatronic',
      tgl_pelaksanaan: 'Kamis - Jumat, 03 - 04 Desember 2026',
      waktu_kegiatan: 'Pukul 08.00 WIB s.d selesai',
      tempat_kegiatan: 'Ruang D.1.2, C. 1.1, B. 1.4 SMK Telkom Purwokerto',
    },
    qrSvg,
  });

  assert.ok(html.includes('<h1>SURAT TUGAS</h1>'));
  assert.ok(html.includes('SMKTel.1589R/UM000/KS-00/12/2026'));
  assert.ok(html.includes('Yang bertanda tangan di bawah ini Kepala Sekolah SMK Telkom Purwokerto, dengan ini memberikan tugas kepada :'));
  assert.ok(html.includes('Fendi Riawan, S.Kom'));
  assert.ok(html.includes('22000005'));
  assert.ok(html.includes('Puas Triawan,S.Kom,M.Kom'));
  assert.ok(html.includes('Joshua Putra Fesha, S.Kom'));
  assert.ok(html.includes('Hari, Tanggal'));
  assert.ok(html.includes('Kamis - Jumat, 03 - 04 Desember 2026'));
  assert.ok(html.includes('Pukul 08.00 WIB s.d selesai'));
  assert.ok(html.includes('Ruang D.1.2, C. 1.1, B. 1.4 SMK Telkom Purwokerto'));
  assert.ok(html.includes('Aris Puji Santoso, S.Kom., M.M'));
  assert.ok(html.includes('NIP. 07790022'));
  assert.ok(html.includes('Tiba di'));
  assert.ok(html.includes('Berangkat dari'));
  assert.ok(html.includes('Tanda Tangan &amp; Stempel'));
});

test('buildUnifiedRekapRecords separates records into Surat Masuk, Surat Keluar, Surat Tugas Karyawan SMK Telkom, and Surat Umum and includes Guru submissions', () => {
  const unified = buildUnifiedRekapRecords({
    suratMasukList: [
      {
        id: 'm1',
        nomor_surat: '421/01/DISDIK/2026',
        tgl_surat: '2026-12-05',
        asal_surat: 'Dinas Pendidikan Jateng',
        unit_pengirim: 'Kurikulum/KUR',
        perihal: 'Undangan Sosialisasi',
      },
    ],
    suratKeluarList: [
      {
        id: 'k1',
        nomor_surat: 'SMKTEL.010/HUM/DOY/HM.00/12/2026',
        tgl_surat: '2026-12-06',
        ditujukan_kepada: 'PT Telkom Indonesia',
        unit_pengirim: 'Humas/HUM',
        perihal: 'Kerja Sama Industri',
      },
    ],
    guestTickets: [
      {
        id: 'GURU-20261208-1122',
        kode_tiket: 'GURU-20261208-1122',
        kategori_pemohon: 'guru',
        kode_formulir: 'guru-surat-tugas',
        jenis_layanan: 'Pengajuan Surat Tugas / Perjalanan Dinas',
        nama_pengirim: 'Fendi Riawan, S.Kom',
        instansi: 'Guru/Pegawai (22000005)',
        unit_tujuan: 'Umum/UM',
        perihal: 'Surat Tugas Pelatihan Robotic',
      },
      {
        id: 'GURU-20261208-3344',
        kode_tiket: 'GURU-20261208-3344',
        kategori_pemohon: 'guru',
        kode_formulir: 'guru-keterangan-aktif',
        jenis_layanan: 'Surat Keterangan Aktif Mengajar / Bekerja',
        nama_pengirim: 'Siti Rohmah, S.Pd',
        instansi: 'Guru/Pegawai (198501)',
        unit_tujuan: 'SDM/SDM',
        perihal: 'Surat Keterangan Aktif Mengajar',
      },
    ],
  });

  assert.equal(unified.length, 4);
  assert.equal(unified[0].kategori_rekap, 'Surat Masuk');
  assert.equal(unified[0].ditujukan_kepada_utama, 'Kepala Sekolah & Petugas Administrasi');
  assert.equal(unified[1].kategori_rekap, 'Surat Keluar');
  assert.equal(unified[2].kategori_rekap, 'Surat Tugas Karyawan SMK Telkom');
  assert.equal(unified[3].kategori_rekap, 'Surat Umum');
  assert.equal(classifyRekapCategory({ kode_formulir: 'guru-surat-tugas' }, 'tiket'), 'Surat Tugas Karyawan SMK Telkom');

  const templateHtml = buildTemplateSuratDocHtml({
    id: 'guru-surat-tugas',
    title: 'Pengajuan Surat Tugas / Perjalanan Dinas',
  });
  assert.ok(templateHtml.includes('SURAT TUGAS'));
});
