import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  autoFormatFieldByName,
  formatDateText,
  formatIdNumber,
  formatKelas,
  formatPersonName,
  formatPhoneNumber,
  formatSentenceCase,
  formatSuratRecord,
  formatTempatTujuan,
  formatTimeText,
  formatTitleCase,
} from './letterAutoFormat.js';

describe('letterAutoFormat utilities', () => {
  it('formats Indonesian person names and academic titles cleanly without trailing dot accumulation', () => {
    assert.equal(formatPersonName('budi santoso s kom'), 'Budi Santoso, S.Kom');
    assert.equal(formatPersonName('siti aminah s pd m pd'), 'Siti Aminah, S.Pd, M.Pd');
    assert.equal(formatPersonName('dr. ahmad fauzi, m.m'), 'Dr. Ahmad Fauzi, M.M');
    assert.equal(formatPersonName('arif munandar, s.si'), 'Arif Munandar, S.Si');
    assert.equal(formatPersonName('  muhammad   rizki  '), 'Muhammad Rizki');
    // Regression: repeated formatting must NEVER accumulate dots (e.g. S.Kom....)
    assert.equal(formatPersonName('Agung Restu Saputra, S.Kom....'), 'Agung Restu Saputra, S.Kom');
    assert.equal(formatPersonName('Yussac Ibna Arif, S.Kom......'), 'Yussac Ibna Arif, S.Kom');
    const once = formatPersonName('Agung Restu Saputra, S.Kom.');
    assert.equal(once, 'Agung Restu Saputra, S.Kom');
    assert.equal(formatPersonName(formatPersonName(once)), once);
    assert.equal(
      formatPersonName(formatPersonName('Sri Mulani Widayati, S.Pd., M.Pd.')),
      'Sri Mulani Widayati, S.Pd, M.Pd'
    );
  });

  it('formats title case while keeping acronyms and minor words accurate', () => {
    assert.equal(
      formatTitleCase('  surat tugas pendampingan lks di smk telkom purwokerto  '),
      'Surat Tugas Pendampingan LKS di SMK Telkom Purwokerto'
    );
    assert.equal(
      formatTitleCase('obsevasi dan penelitan di smk telkom purwoketo'),
      'Observasi dan Penelitian di SMK Telkom Purwokerto'
    );
    assert.equal(
      formatTitleCase('bapak/ibu guru kelas xi pplg 1'),
      'Bapak/Ibu Guru Kelas XI PPLG 1'
    );
    assert.equal(
      formatTitleCase('rekomendasi pendaftaran tel-u jalur utbk'),
      'Rekomendasi Pendaftaran Tel-U Jalur UTBK'
    );
  });

  it('formats sentence case with typo fixes and preserved official abbreviations', () => {
    assert.equal(
      formatSentenceCase('mohon izin dispensai untuk kegiatn lks di smk telkom. terimaksih banyak'),
      'Mohon izin dispensasi untuk kegiatan LKS di SMK Telkom. Terima kasih banyak'
    );
  });

  it('formats class names, IDs, phone numbers, dates, and times consistently', () => {
    assert.equal(formatKelas('11 pplg 1'), 'XI PPLG 1');
    assert.equal(formatKelas('x tjkt 2'), 'X TJKT 2');
    assert.equal(formatIdNumber(' 1886 0124 '), '18860124');
    assert.equal(formatPhoneNumber('+62 812-3456-7890'), '081234567890');
    assert.equal(formatDateText('jumat , 12 desember 2026'), 'Jumat, 12 Desember 2026');
    assert.equal(formatDateText('12/12/2026'), '12 Desember 2026');
    assert.equal(formatDateText('2026-12-12'), '2026-12-12');
    assert.equal(formatTimeText('7.30 - selesai'), '07.30 WIB s.d. Selesai');
    assert.equal(formatTimeText('08:00 - 12:00'), '08.00 – 12.00 WIB');
    assert.equal(formatTimeText('pukul 8:00 sd selesai'), 'Pukul 08.00 WIB s.d. Selesai');
    assert.equal(formatTempatTujuan('ditempat'), 'di Tempat');
    assert.equal(formatTempatTujuan('purwokerto'), 'Purwokerto');
  });

  it('dispatches dynamic fields cleanly by field name and type', () => {
    assert.equal(autoFormatFieldByName('nama', 'ani rahmawati'), 'Ani Rahmawati');
    assert.equal(autoFormatFieldByName('kelas', '12 rpl 3'), 'XII RPL 3');
    assert.equal(autoFormatFieldByName('kontak', '+62 857 1122 3344'), '085711223344');
    assert.equal(autoFormatFieldByName('narasumber', 'desti nurcahyani s pd si'), 'Desti Nurcahyani, S.Pd.Si');
    assert.equal(autoFormatFieldByName('email', 'user@example.com', 'email'), 'user@example.com');
  });

  it('formats an entire surat record including peserta and petugas arrays', () => {
    const formatted = formatSuratRecord({
      kota_surat: 'purwoketo',
      perihal: 'rekomendasi dispensai lomba lks',
      tempat_tujuan: 'di tempat',
      waktu_kegiatan: '7.30 - selesai',
      tanggal_kegiatan: 'senin, 15 desember 2026',
      keterangan_kegiatan: 'mohon izin mengikuti kegiatn lomba',
      daftar_peserta: [{ nama: 'ahmad dahlan', nis: ' 54123 ', kelas: '11 pplg 2' }],
    });
    assert.equal(formatted.kota_surat, 'Purwokerto');
    assert.equal(formatted.perihal, 'Rekomendasi Dispensasi Lomba LKS');
    assert.equal(formatted.tempat_tujuan, 'di Tempat');
    assert.equal(formatted.waktu_kegiatan, '07.30 WIB s.d. Selesai');
    assert.equal(formatted.tanggal_kegiatan, 'Senin, 15 Desember 2026');
    assert.equal(formatted.keterangan_kegiatan, 'Mohon izin mengikuti kegiatan lomba');
    assert.deepEqual(formatted.daftar_peserta, [
      { nama: 'Ahmad Dahlan', nis: '54123', kelas: 'XI PPLG 2' },
    ]);
  });
});
