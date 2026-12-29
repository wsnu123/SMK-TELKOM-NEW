import QRCode from 'qrcode';
import {
  formatDateText,
  formatIdNumber,
  formatKelas,
  formatPersonName,
  formatSentenceCase,
  formatTempatTujuan,
  formatTimeText,
  formatTitleCase,
} from './letterAutoFormat.js';

/**
 * Pure domain utilities for:
 * 1. Filtering Agenda Masuk, Agenda Keluar, Disposisi, and 4-Category Rekapitulasi by month (YYYY-MM) & unit
 * 2. Exporting UTF-8 BOM CSV (Excel-ready) reports
 * 3. Generating print-ready HTML documents with Kop Sekolah SMK Telkom Purwokerto,
 *    exact official SURAT TUGAS layout (4-column personnel table + SPPD Visum box),
 *    auto official numbering, TTD signature block, and real scannable QR verification code.
 * 4. Generating downloadable Word-compatible (.doc) templates for every letter type.
 */

export const KOP_SEKOLAH = {
  yayasan: 'YAYASAN PENDIDIKAN TELKOM',
  namaSekolah: 'SMK TELKOM PURWOKERTO',
  akreditasi: 'TERAKREDITASI A · TELKOM SCHOOLS',
  alamat: 'Jl. D.I. Panjaitan No. 128, Purwokerto Selatan, Kab. Banyumas, Jawa Tengah 53147',
  kontak: 'Telp. (0281) 632138 · Website: smktelkom-pwt.sch.id · Email: office@smktelkom-pwt.sch.id',
  kepalaSekolah: 'Aris Puji Santoso, S.Kom., M.M',
  nipKepalaSekolah: '07790022',
  kota: 'Purwokerto',
};

export const REKAP_CATEGORIES = [
  'Surat Masuk',
  'Surat Keluar',
  'Surat Tugas Karyawan SMK Telkom',
  'Surat Umum',
];

export const REKAP_SURAT_KELUAR_CATEGORIES = [
  'Surat Tugas',
  'Surat Pengantar Lomba/Kegiatan Siswa',
  'Surat Siswa Aktif',
  'Surat Pengganti Kartu Pelajar',
  'Surat Tidak Ada UN / SKHUN',
  'Surat SKKB Tel-U',
  'Surat SKKB UTBK',
  'Surat SKKB Alumni',
  'Kartu Syarat Pengambilan Ijazah Kelulusan',
  'Surat Mahasiswa Observasi',
  'Mahasiswa Penelitian',
  'Surat Keluar Lainnya',
];

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const HARI_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export function formatTanggalIndonesia(dateStr) {
  if (!dateStr) return '-';
  const raw = String(dateStr).slice(0, 10);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return raw;
  const [, year, month, day] = match;
  const monthIdx = Number(month) - 1;
  return `${Number(day)} ${BULAN_ID[monthIdx] || month} ${year}`;
}

export function getHariIndonesia(dateStr) {
  if (!dateStr) return '';
  const match = String(dateStr).trim().slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const [, year, month, day] = match;
  const dt = new Date(Number(year), Number(month) - 1, Number(day));
  return Number.isNaN(dt.getTime()) ? '' : HARI_ID[dt.getDay()];
}

export function formatHariTanggalIndonesia(dateStr) {
  if (!dateStr) return '-';
  const raw = String(dateStr).trim();
  const match = raw.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return raw;
  const [, year, month, day] = match;
  const dt = new Date(Number(year), Number(month) - 1, Number(day));
  const hari = Number.isNaN(dt.getTime()) ? '' : HARI_ID[dt.getDay()];
  const tglText = `${Number(day)} ${BULAN_ID[Number(month) - 1] || month} ${year}`;
  return hari ? `${hari}, ${tglText}` : tglText;
}

/**
 * Format 1 hari atau rentang beberapa hari lengkap dengan nama hari bahasa Indonesia:
 * - 1 hari: "Selasa, 15 Desember 2026"
 * - Multi-hari (bulan & tahun sama): "Selasa s.d. Kamis, 15 s.d. 17 Desember 2026"
 * - Multi-hari (bulan beda, tahun sama): "Senin, 30 November s.d. Rabu, 2 Desember 2026"
 * - Multi-hari (tahun beda): "Rabu, 30 Desember 2026 s.d. Sabtu, 2 Januari 2027"
 */
export function formatHariTanggalRentang(startDate, endDate = '') {
  const startRaw = String(startDate || '').trim();
  const endRaw = String(endDate || '').trim();
  const m1 = startRaw.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m1) return startRaw || '-';

  const [, y1, mo1, d1] = m1;
  const dt1 = new Date(Number(y1), Number(mo1) - 1, Number(d1));
  const hari1 = Number.isNaN(dt1.getTime()) ? '' : HARI_ID[dt1.getDay()];
  const bln1 = BULAN_ID[Number(mo1) - 1] || mo1;

  const m2 = endRaw.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m2) {
    return hari1 ? `${hari1}, ${Number(d1)} ${bln1} ${y1}` : `${Number(d1)} ${bln1} ${y1}`;
  }

  const [, y2, mo2, d2] = m2;
  const dt2 = new Date(Number(y2), Number(mo2) - 1, Number(d2));
  if (Number.isNaN(dt2.getTime()) || dt2.getTime() <= dt1.getTime()) {
    return hari1 ? `${hari1}, ${Number(d1)} ${bln1} ${y1}` : `${Number(d1)} ${bln1} ${y1}`;
  }

  const hari2 = HARI_ID[dt2.getDay()];
  const bln2 = BULAN_ID[Number(mo2) - 1] || mo2;

  if (y1 === y2 && mo1 === mo2) {
    return `${hari1} s.d. ${hari2}, ${Number(d1)} s.d. ${Number(d2)} ${bln1} ${y1}`;
  }
  if (y1 === y2) {
    return `${hari1}, ${Number(d1)} ${bln1} s.d. ${hari2}, ${Number(d2)} ${bln2} ${y2}`;
  }
  return `${hari1}, ${Number(d1)} ${bln1} ${y1} s.d. ${hari2}, ${Number(d2)} ${bln2} ${y2}`;
}

/**
 * Resolve dynamic signatory details (KS, Waka a.n. KS, or POH Kepala Sekolah)
 * while defaulting cleanly to Kepala Sekolah SMK Telkom Purwokerto.
 */
export function resolvePenandatangan(surat = {}) {
  const rawTipe = String(surat?.penandatangan_tipe || 'ks').trim().toLowerCase();
  const tipe = rawTipe === 'waka' || rawTipe === 'poh' ? rawTipe : 'ks';
  const defaultJabatan =
    tipe === 'poh'
      ? 'POH Kepala Sekolah'
      : tipe === 'waka'
      ? 'a.n. Kepala Sekolah / Waka Bidang Kurikulum'
      : 'Kepala Sekolah';

  const jabatan =
    String(surat?.jabatan_penandatangan || '').trim() || defaultJabatan;
  const nama =
    String(surat?.nama_penandatangan || '').trim() || KOP_SEKOLAH.kepalaSekolah;
  const nip =
    String(surat?.nip_penandatangan || '').trim() || KOP_SEKOLAH.nipKepalaSekolah;

  return { tipe, jabatan, nama, nip };
}

/**
 * Resolve customizable document title for official Surat Keluar template
 * (defaults to SURAT TUGAS or the letter's category title, and supports any custom heading).
 */
export function resolveJudulSurat(surat = {}) {
  const custom = String(surat?.judul_surat || '').trim();
  if (custom) return custom.toUpperCase();

  if (surat?.jenis_template === 'dispen_siswa') {
    return 'SURAT DISPENSASI';
  }

  const rawKat = String(surat?.jenis_surat_rekap || surat?.kategori_rekap || '').trim();
  if (
    rawKat &&
    rawKat !== 'Surat Keluar' &&
    rawKat !== 'Surat Keluar Lainnya' &&
    rawKat !== 'Surat Masuk' &&
    rawKat !== 'Surat Tugas Karyawan SMK Telkom'
  ) {
    return rawKat.toUpperCase();
  }
  return 'SURAT TUGAS';
}

function toTitleCasePhrase(str = '') {
  return String(str || '')
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      if (/^(SMK|UN|SKHUN|SKKB|DIGI|UP|SPPD|PPDB|LKS|PKL|POH|KS)$/i.test(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === 'ALL') return 'Semua Bulan';
  const match = String(monthKey).match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthKey;
  const [, year, month] = match;
  return `${BULAN_ID[Number(month) - 1] || month} ${year}`;
}

export function extractMonthKey(record, dateField = 'tgl_surat') {
  const val = record?.[dateField] || record?.tgl_surat || record?.created_at || '';
  if (typeof val === 'string' && /^\d{4}-\d{2}/.test(val)) {
    return val.slice(0, 7);
  }
  if (val && typeof val.toDate === 'function') {
    return val.toDate().toISOString().slice(0, 7);
  }
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 7);
  }
  return '';
}

/** @param {Array<Record<string, any>>} [records] @param {string} [dateField] */
export function getAvailableMonths(records = [], dateField = 'tgl_surat') {
  const set = new Set();
  for (const rec of records) {
    const m = extractMonthKey(rec, dateField);
    if (m) set.add(m);
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

/** @param {Array<Record<string, any>>} [records] @param {{ month?: string, unit?: string, dateField?: string, unitField?: string }} [options] */
export function filterRecordsByMonthAndUnit(
  records = [],
  { month = 'ALL', unit = 'ALL', dateField = 'tgl_surat', unitField = 'unit_pengirim' } = {}
) {
  return records.filter((rec) => {
    const matchMonth =
      !month || month === 'ALL' || extractMonthKey(rec, dateField) === month;
    const recUnit = rec?.[unitField] || rec?.unit_pengirim || rec?.unit_tujuan || '';
    const matchUnit = !unit || unit === 'ALL' || recUnit === unit;
    return matchMonth && matchUnit;
  });
}

/**
 * Determine whether a letter record represents an official Surat Tugas Karyawan SMK Telkom.
 */
export function isSuratTugasRecord(record) {
  if (!record) return false;
  if (
    record.kategori_rekap === 'Surat Tugas Karyawan SMK Telkom' ||
    record.kategori_rekap === 'Surat Tugas'
  ) {
    return true;
  }
  if (record.kode_formulir === 'guru-surat-tugas') return true;
  if (
    record.sumber_pengajuan === 'karyawan' ||
    (record.nip_pemohon && (record.tempat || record.jam_mulai || record.tgl_kegiatan))
  ) {
    return true;
  }
  const combined = `${record.jenis_layanan || ''} ${record.perihal || ''} ${record.kategori_surat || ''}`.toLowerCase();
  return combined.includes('surat tugas') || combined.includes('perjalanan dinas') || combined.includes('penugasan');
}

/**
 * Classify any outgoing letter / service request into the exact Surat Keluar sub-category.
 */
export function classifyJenisSuratKeluar(record) {
  if (!record) return 'Surat Keluar Lainnya';

  const explicit = String(record.jenis_surat_rekap || record.kategori_rekap || '').trim();
  if (REKAP_SURAT_KELUAR_CATEGORIES.includes(explicit)) {
    return explicit;
  }
  if (explicit === 'Surat Tugas Karyawan SMK Telkom') {
    return 'Surat Tugas';
  }

  const kode = String(record.kode_formulir || '').trim().toLowerCase();
  const text = `${record.jenis_layanan || ''} ${record.perihal || ''} ${record.keperluan || ''} ${record.kategori_surat || ''}`.toLowerCase();

  if (kode === 'surat-siswa-aktif' || text.includes('siswa aktif')) {
    return 'Surat Siswa Aktif';
  }
  if (kode === 'pengganti-kartu-pelajar' || text.includes('kartu pelajar')) {
    return 'Surat Pengganti Kartu Pelajar';
  }
  if (
    kode === 'tidak-ada-un' ||
    text.includes('skhun') ||
    text.includes('tidak ada un') ||
    text.includes('un_skhun') ||
    text.includes('ujian nasional')
  ) {
    return 'Surat Tidak Ada UN / SKHUN';
  }
  if (
    kode === 'kartu-syarat-ijazah' ||
    text.includes('kartu syarat') ||
    text.includes('pengambilan ijazah') ||
    text.includes('pengambilan ijasah') ||
    text.includes('dokumen kelulusan') ||
    text.includes('tracer study')
  ) {
    return 'Kartu Syarat Pengambilan Ijazah Kelulusan';
  }
  if (
    kode === 'surat-skkb-alumni' ||
    ((text.includes('skkb') || text.includes('kelakuan baik')) && text.includes('alumni'))
  ) {
    return 'Surat SKKB Alumni';
  }
  if (
    kode === 'surat-skkb-utbk' ||
    ((text.includes('skkb') || text.includes('kelakuan baik')) &&
      (text.includes('utbk') || text.includes('snbt')))
  ) {
    return 'Surat SKKB UTBK';
  }
  if (
    kode === 'surat-skkb-telu' ||
    kode === 'surat-skkb' ||
    kode === 'surat-kelas-xii' ||
    text.includes('skkb') ||
    text.includes('kelakuan baik') ||
    text.includes('keterangan kelas xii')
  ) {
    return 'Surat SKKB Tel-U';
  }
  if (
    kode === 'mahasiswa-penelitian' ||
    text.includes('mahasiswa penelitian')
  ) {
    return 'Mahasiswa Penelitian';
  }
  if (kode === 'permintaan-surat-mahasiswa' || text.includes('observasi') || text.includes('mahasiswa')) {
    return 'Surat Mahasiswa Observasi';
  }
  if (
    kode === 'surat-pengantar-lomba' ||
    text.includes('pengantar lomba') ||
    text.includes('dispensasi lomba') ||
    (text.includes('lomba') && !text.includes('surat tugas'))
  ) {
    return 'Surat Pengantar Lomba/Kegiatan Siswa';
  }
  if (isSuratTugasRecord(record)) {
    return 'Surat Tugas';
  }

  return 'Surat Keluar Lainnya';
}

/**
 * Classify a record into one of the 4 official Rekapitulasi categories:
 * - 'Surat Masuk'
 * - 'Surat Keluar'
 * - 'Surat Tugas Karyawan SMK Telkom'
 * - 'Surat Umum'
 */
export function classifyRekapCategory(record, sourceType = 'keluar') {
  if (sourceType === 'masuk' || record?.arah_surat === 'masuk') {
    return 'Surat Masuk';
  }
  if (isSuratTugasRecord(record)) {
    return 'Surat Tugas Karyawan SMK Telkom';
  }
  if (record?.kategori_rekap && REKAP_CATEGORIES.includes(record.kategori_rekap)) {
    return record.kategori_rekap;
  }
  const text = `${record?.jenis_layanan || ''} ${record?.perihal || ''}`.toLowerCase();
  const isUmum =
    sourceType === 'tiket' ||
    record?.kategori_pemohon === 'guru' ||
    record?.kategori_pemohon === 'siswa-alumni' ||
    record?.kategori_pemohon === 'mahasiswa' ||
    text.includes('surat keterangan') ||
    text.includes('surat izin') ||
    text.includes('cuti') ||
    text.includes('rekomendasi') ||
    text.includes('aktif mengajar') ||
    text.includes('siswa aktif') ||
    text.includes('kartu pelajar') ||
    text.includes('kartu syarat') ||
    text.includes('pengambilan ijazah') ||
    text.includes('dokumen kelulusan') ||
    text.includes('skhun');

  if (isUmum && sourceType === 'tiket') {
    return 'Surat Umum';
  }
  return sourceType === 'keluar' ? 'Surat Keluar' : 'Surat Umum';
}

export function resolvePermintaanLayananId(record) {
  if (!record) return 'lainnya';
  const kode = String(record.kode_formulir || record.kode_layanan || '').trim().toLowerCase();
  const text = `${record.jenis_layanan || ''} ${record.perihal || ''} ${record.keperluan || ''} ${record.kategori_surat || ''}`.toLowerCase();

  if (kode === 'surat-siswa-aktif' || text.includes('siswa aktif')) {
    return 'surat-siswa-aktif';
  }
  if (kode === 'pengganti-kartu-pelajar' || text.includes('kartu pelajar')) {
    return 'pengganti-kartu-pelajar';
  }
  if (
    kode === 'tidak-ada-un' ||
    text.includes('tidak ada un') ||
    text.includes('skhun') ||
    text.includes('ujian nasional')
  ) {
    return 'tidak-ada-un';
  }
  if (
    kode === 'kartu-syarat-ijazah' ||
    text.includes('kartu syarat') ||
    text.includes('pengambilan ijazah') ||
    text.includes('pengambilan ijasah') ||
    text.includes('dokumen kelulusan') ||
    text.includes('tracer study')
  ) {
    return 'kartu-syarat-ijazah';
  }
  if (
    kode === 'surat-skkb-alumni' ||
    ((text.includes('skkb') || text.includes('kelakuan baik')) && text.includes('alumni'))
  ) {
    return 'surat-skkb-alumni';
  }
  if (
    kode === 'surat-skkb-utbk' ||
    ((text.includes('skkb') || text.includes('kelakuan baik')) &&
      (text.includes('utbk') || text.includes('snbt')))
  ) {
    return 'surat-skkb-utbk';
  }
  if (
    kode === 'surat-skkb-telu' ||
    kode === 'surat-skkb' ||
    text.includes('skkb') ||
    text.includes('kelakuan baik') ||
    text.includes('berkelakuan baik')
  ) {
    return 'surat-skkb-telu';
  }
  if (
    kode === 'mahasiswa-penelitian' ||
    text.includes('mahasiswa penelitian') ||
    (text.includes('penelitian') && !text.includes('observasi'))
  ) {
    return 'mahasiswa-penelitian';
  }
  if (
    kode === 'permintaan-surat-mahasiswa' ||
    record.kategori_pemohon === 'mahasiswa' ||
    text.includes('mahasiswa') ||
    text.includes('observasi')
  ) {
    return 'permintaan-surat-mahasiswa';
  }
  return 'lainnya';
}

const PERMINTAAN_LAYANAN_LABELS = {
  'surat-siswa-aktif': 'Surat Keterangan Siswa Aktif',
  'pengganti-kartu-pelajar': 'Surat Pengganti Kartu Pelajar',
  'tidak-ada-un': 'Surat Keterangan Tidak Ada UN / SKHUN',
  'surat-skkb-telu': 'Surat SKKB Tel-U',
  'surat-skkb-utbk': 'Surat SKKB UTBK',
  'surat-skkb-alumni': 'Surat SKKB Alumni',
  'kartu-syarat-ijazah': 'Kartu Syarat Pengambilan Ijazah Kelulusan',
  'permintaan-surat-mahasiswa': 'Surat Mahasiswa Observasi',
  'mahasiswa-penelitian': 'Mahasiswa Penelitian',
};

/**
 * Build unified Rekapitulasi records across Surat Masuk, Surat Keluar (termasuk Surat Tugas,
 * Pengantar Lomba, Dispen Siswa), dan Permintaan Surat (Siswa & Alumni, Mahasiswa).
 * @param {{ suratMasukList?: Array<Record<string, any>>, suratKeluarList?: Array<Record<string, any>>, guestTickets?: Array<Record<string, any>>, pengantarLombaList?: Array<Record<string, any>>, dispenSiswaList?: Array<Record<string, any>> }} [options]
 */
export function buildUnifiedRekapRecords({
  suratMasukList = [],
  suratKeluarList = [],
  guestTickets = [],
  pengantarLombaList = [],
  dispenSiswaList = [],
} = {}) {
  const result = [];
  const seenNumbers = new Set();
  const seenTicketCodes = new Set();

  // 1. Agenda Surat Masuk (pisahkan manual Permintaan Surat siswa-alumni/mahasiswa jika ada)
  for (const m of suratMasukList) {
    const nomor = m.nomor_surat || '-';
    const isPermintaanManual =
      m.kategori_surat_masuk === 'siswa-alumni' || m.kategori_surat_masuk === 'mahasiswa';
    const layananId = isPermintaanManual ? resolvePermintaanLayananId(m) : '';
    const jenisPermintaan = isPermintaanManual
      ? PERMINTAAN_LAYANAN_LABELS[layananId] || classifyJenisSuratKeluar(m) || 'Permintaan Surat'
      : 'Surat Masuk';

    result.push({
      ...m,
      rekap_id: `masuk-${m.id || nomor}`,
      grup_rekap: isPermintaanManual ? 'Permintaan Surat' : 'Surat Masuk',
      kategori_rekap: isPermintaanManual ? jenisPermintaan : 'Surat Masuk',
      jenis_surat_rekap: isPermintaanManual ? jenisPermintaan : 'Surat Masuk',
      layanan_id: layananId,
      kategori_pemohon: isPermintaanManual ? m.kategori_surat_masuk : '',
      termasuk_surat_keluar: false,
      sumber_data: isPermintaanManual
        ? m.kategori_surat_masuk === 'mahasiswa'
          ? 'Mahasiswa (Input Manual)'
          : 'Siswa & Alumni (Input Manual)'
        : 'Agenda Masuk',
      tgl_rekap: m.tgl_surat_masuk || m.tgl_surat || (typeof m.created_at === 'string' ? m.created_at.slice(0, 10) : ''),
      nomor_resmi: nomor,
      unit_kerja: m.unit_pengirim || 'Umum/UM',
      pengirim_penerima: m.asal_surat || '-',
      ditujukan_kepada_utama: m.ditujukan_kepada_utama || 'Kepala Sekolah & Petugas Administrasi',
      perihal_rekap: m.perihal || '-',
      status_rekap: m.status_surat || 'Diterima',
      raw_record: m,
      print_mode: 'masuk',
    });
  }

  // 2. Agenda Surat Keluar (termasuk pengajuan karyawan/guru atau input TU)
  for (const k of suratKeluarList) {
    const nomor = k.nomor_surat || '-';
    if (nomor && nomor !== '-') seenNumbers.add(nomor);
    if (k.kode_tiket_sumber) {
      seenNumbers.add(k.kode_tiket_sumber);
      seenTicketCodes.add(k.kode_tiket_sumber);
    }

    const jenisDetail = classifyJenisSuratKeluar(k);
    const isTugas = jenisDetail === 'Surat Tugas';
    const pemohonOrTujuan = k.nama_pemohon
      ? `${k.nama_pemohon}${k.nip_pemohon ? ` (NIP ${k.nip_pemohon})` : ''}`
      : k.ditujukan_kepada || k.tempat || '-';

    result.push({
      ...k,
      rekap_id: `keluar-${k.id || nomor}`,
      grup_rekap: 'Surat Keluar',
      kategori_rekap: jenisDetail,
      jenis_surat_rekap: jenisDetail,
      termasuk_surat_keluar: true,
      sumber_data: k.kode_tiket_sumber
        ? `Pengajuan (${k.kode_tiket_sumber})`
        : k.nama_pemohon
        ? 'Pengajuan Karyawan'
        : 'Agenda Keluar',
      tgl_rekap:
        k.tgl_kegiatan ||
        k.tgl_surat ||
        (typeof k.created_at === 'string' ? k.created_at.slice(0, 10) : ''),
      nomor_resmi: nomor,
      unit_kerja: k.unit_pengirim || 'Umum/UM',
      pengirim_penerima: pemohonOrTujuan,
      ditujukan_kepada_utama: k.tempat || k.ditujukan_kepada || '-',
      perihal_rekap: k.perihal || '-',
      status_rekap: k.status_surat || 'Terkirim',
      raw_record: k,
      print_mode: isTugas ? 'surat-tugas' : 'keluar',
    });
  }

  // 2b. Surat Pengantar Lomba
  for (const p of pengantarLombaList) {
    if (!p) continue;
    const nomor = p.nomor_surat || '-';
    if (nomor && nomor !== '-') seenNumbers.add(nomor);
    const tgl =
      p.tgl_surat ||
      p.tgl_kegiatan ||
      (typeof p.created_at === 'string' ? p.created_at.slice(0, 10) : '');
    const pemohon = p.nama_pemohon
      ? `${p.nama_pemohon}${p.nip_pemohon ? ` (NIP ${p.nip_pemohon})` : ''}`
      : p.penanggung_jawab || p.pembimbing || '-';

    result.push({
      ...p,
      rekap_id: `lomba-${p.id || nomor}`,
      grup_rekap: 'Surat Keluar',
      kategori_rekap: 'Surat Pengantar Lomba/Kegiatan Siswa',
      jenis_surat_rekap: 'Surat Pengantar Lomba/Kegiatan Siswa',
      termasuk_surat_keluar: true,
      sumber_data: p.nama_pemohon ? 'Pengajuan Karyawan (Lomba/Kegiatan)' : 'Pengantar Lomba/Kegiatan Siswa',
      tgl_rekap: tgl,
      nomor_resmi: nomor,
      unit_kerja: p.unit_pengirim || 'Kesiswaan/SIS',
      pengirim_penerima: pemohon,
      ditujukan_kepada_utama: p.penerima_tujuan || p.tempat_kegiatan || p.tempat || '-',
      perihal_rekap: p.nama_kegiatan || p.nama_lomba || p.perihal || 'Surat Pengantar Lomba/Kegiatan Siswa',
      status_rekap: p.status_surat || 'Menunggu Diproses',
      raw_record: p,
      print_mode: 'pengantar-lomba',
    });
  }

  // 2c. Surat Dispen Siswa
  for (const d of dispenSiswaList) {
    if (!d) continue;
    const nomor = d.nomor_surat || '-';
    if (nomor && nomor !== '-') seenNumbers.add(nomor);
    const tgl =
      d.tgl_surat ||
      (typeof d.created_at === 'string' ? d.created_at.slice(0, 10) : '');
    const pemohon = d.nama_pemohon
      ? `${d.nama_pemohon}${d.nip_pemohon ? ` (NIP ${d.nip_pemohon})` : ''}`
      : d.penanggung_jawab || '-';

    result.push({
      ...d,
      rekap_id: `dispen-${d.id || nomor}`,
      grup_rekap: 'Surat Keluar',
      kategori_rekap: 'Surat Dispen Siswa',
      jenis_surat_rekap: 'Surat Dispen Siswa',
      termasuk_surat_keluar: true,
      sumber_data: d.nama_pemohon ? 'Pengajuan Karyawan (Dispen)' : 'Surat Dispen Siswa',
      tgl_rekap: tgl,
      nomor_resmi: nomor,
      unit_kerja: d.unit_pengirim || 'Kesiswaan/SIS',
      pengirim_penerima: pemohon,
      ditujukan_kepada_utama: d.penerima_tujuan || d.tempat_kegiatan || '-',
      perihal_rekap: d.nama_kegiatan
        ? `${d.perihal || 'Dispensasi Siswa'} — ${d.nama_kegiatan}`
        : d.perihal || 'Surat Dispen Siswa',
      status_rekap: d.status_surat || 'Menunggu Diproses',
      raw_record: d,
      print_mode: 'dispen-siswa',
    });
  }

  // 3. Permintaan Surat (Siswa & Alumni, Mahasiswa) & Layanan Tamu / Pengajuan Guru
  for (const t of guestTickets) {
    if (!t) continue;
    // Skip facility booking & walk-in Buku Tamu records from official letter recapitulation
    if (
      t.jenis_layanan === 'Peminjaman Fasilitas' ||
      t.fasilitas ||
      t.is_buku_tamu === true ||
      t.jenis_layanan === 'Buku Tamu'
    ) {
      continue;
    }

    const isPermintaanSurat =
      t.kategori_pemohon === 'siswa-alumni' || t.kategori_pemohon === 'mahasiswa';

    const isAlreadyInKeluar = isPermintaanSurat
      ? Boolean(t.kode_tiket && seenTicketCodes.has(t.kode_tiket))
      : Boolean(
          (t.kode_tiket && seenTicketCodes.has(t.kode_tiket)) ||
            (t.nomor_registrasi && seenNumbers.has(t.nomor_registrasi))
        );
    if (isAlreadyInKeluar) continue;

    const isSuratMasukTamu =
      !isPermintaanSurat &&
      t.jenis_layanan === 'Pengajuan Surat Dinas' &&
      t.kategori_pemohon !== 'guru';

    const layananId = isPermintaanSurat ? resolvePermintaanLayananId(t) : '';
    const jenisDetail = isSuratMasukTamu
      ? 'Surat Masuk'
      : isPermintaanSurat
      ? PERMINTAAN_LAYANAN_LABELS[layananId] || t.jenis_layanan || classifyJenisSuratKeluar(t)
      : classifyJenisSuratKeluar(t);
    const isTugas = !isPermintaanSurat && jenisDetail === 'Surat Tugas';

    const tgl =
      typeof t.created_at === 'string' && /^\d{4}-\d{2}-\d{2}/.test(t.created_at)
        ? t.created_at.slice(0, 10)
        : new Date().toISOString().slice(0, 10);

    const nomor =
      t.nomor_registrasi ||
      t.nomor_surat_tamu ||
      t.kode_tiket ||
      `SMKTel.${String(t.id || '001').slice(-4)}/UM000/KS-00/12/2026`;

    const grupRekap = isPermintaanSurat
      ? 'Permintaan Surat'
      : isSuratMasukTamu
      ? 'Surat Masuk'
      : 'Surat Keluar';

    const sumberData =
      t.kategori_pemohon === 'siswa-alumni'
        ? `Siswa & Alumni (${t.kode_tiket || '-'})`
        : t.kategori_pemohon === 'mahasiswa'
        ? `Mahasiswa (${t.kode_tiket || '-'})`
        : t.kategori_pemohon === 'guru'
        ? `Pengajuan Guru (${t.kode_tiket || '-'})`
        : `Portal Layanan (${t.kode_tiket || '-'})`;

    result.push({
      ...t,
      rekap_id: `tiket-${t.kode_tiket || t.id}`,
      grup_rekap: grupRekap,
      kategori_rekap: jenisDetail,
      jenis_surat_rekap: jenisDetail,
      layanan_id: layananId,
      termasuk_surat_keluar: grupRekap === 'Surat Keluar',
      sumber_data: sumberData,
      tgl_rekap: tgl,
      tgl_surat: tgl,
      nomor_surat: nomor,
      nomor_resmi: nomor,
      unit_kerja: t.unit_tujuan || 'Umum/UM',
      unit_pengirim: t.unit_tujuan || 'Umum/UM',
      pengirim_penerima: t.instansi
        ? `${t.nama_pengirim || '-'} (${t.instansi})`
        : t.nama_pengirim || '-',
      ditujukan_kepada: t.instansi
        ? `${t.nama_pengirim || '-'} (${t.instansi})`
        : t.nama_pengirim || '-',
      ditujukan_kepada_utama:
        isSuratMasukTamu ? 'Kepala Sekolah & Petugas Administrasi' : `${t.nama_pengirim || '-'}`,
      perihal_rekap: t.perihal || t.jenis_layanan || '-',
      status_rekap: t.status_tiket || 'Diajukan',
      raw_record: {
        ...t,
        tgl_surat: tgl,
        nomor_surat: nomor,
        unit_pengirim: t.unit_tujuan || 'Umum/UM',
        ditujukan_kepada: t.nama_pengirim || '-',
      },
      print_mode: isPermintaanSurat
        ? 'permintaan-ticket'
        : isTugas
        ? 'surat-tugas'
        : isSuratMasukTamu
        ? 'masuk'
        : 'keluar',
    });
  }

  return result;
}

function escapeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/[",;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** @param {string} type @param {Array<Record<string, any>>} [records] */
export function buildAgendaCsv(type, records = []) {
  let headers = [];
  let rows = [];

  if (type === 'masuk') {
    headers = [
      'No Urut',
      'Tanggal Surat',
      'Nomor Surat',
      'Asal Surat / Instansi',
      'Ditujukan Kepada',
      'Unit Tujuan',
      'Perihal',
      'Lampiran',
      'Sifat',
      'Status',
      'Pencatat (NIP)',
    ];
    rows = records.map((r) => [
      r.no_urut || '-',
      r.tgl_surat || '-',
      r.nomor_surat || '-',
      r.asal_surat || '-',
      r.ditujukan_kepada_utama || 'Kepala Sekolah & Petugas Administrasi',
      r.unit_pengirim || '-',
      r.perihal || '-',
      r.lampiran || '-',
      r.sifat_surat || 'Biasa',
      r.status_surat || 'Diterima',
      r.created_by || '-',
    ]);
  } else if (type === 'keluar') {
    headers = [
      'No Urut',
      'Tanggal Surat',
      'Nomor Surat',
      'Unit Pengirim',
      'Ditujukan Kepada',
      'Perihal',
      'Lampiran',
      'Sifat',
      'Status',
      'Pencatat (NIP)',
    ];
    rows = records.map((r) => [
      r.no_urut || '-',
      r.tgl_surat || '-',
      r.nomor_surat || '-',
      r.unit_pengirim || '-',
      r.ditujukan_kepada || '-',
      r.perihal || '-',
      r.lampiran || '-',
      r.sifat_surat || 'Biasa',
      r.status_surat || 'Terkirim',
      r.created_by || '-',
    ]);
  } else if (type === 'rekap') {
    headers = [
      'No',
      'Kelompok Arsip',
      'Jenis / Kategori Surat',
      'Tanggal',
      'Nomor Surat / Registrasi',
      'Sumber Data',
      'Unit Kerja',
      'Pemohon / Pihak / Petugas',
      'Tujuan Utama',
      'Perihal',
      'Status',
    ];
    rows = records.map((r, idx) => [
      idx + 1,
      r.grup_rekap || (r.kategori_rekap === 'Surat Masuk' ? 'Surat Masuk' : 'Surat Keluar'),
      r.jenis_surat_rekap || r.kategori_rekap || '-',
      r.tgl_rekap || r.tgl_surat || '-',
      r.nomor_resmi || r.nomor_surat || '-',
      r.sumber_data || '-',
      r.unit_kerja || r.unit_pengirim || '-',
      r.pengirim_penerima || '-',
      r.ditujukan_kepada_utama || '-',
      r.perihal_rekap || r.perihal || '-',
      r.status_rekap || r.status_surat || '-',
    ]);
  } else {
    headers = [
      'Nomor Surat',
      'Asal Surat',
      'Perihal',
      'Dari Pimpinan',
      'ACC Kepala Sekolah',
      'Tujuan Unit',
      'Pejabat Penerima',
      'Instruksi Pimpinan',
      'Pelaksana Ditugaskan',
      'Sifat',
      'Tenggat Waktu',
      'Status',
    ];
    rows = records.map((r) => [
      r.nomor_surat || '-',
      r.asal_surat || '-',
      r.perihal || '-',
      r.dari_pimpinan || 'Kepala Sekolah',
      r.acc_kepsek ? `ACC (${r.acc_kepsek_oleh || 'Kepala Sekolah'})` : 'Menunggu',
      r.tujuan_unit || '-',
      r.pejabat_penerima || '-',
      r.instruksi || '-',
      Array.isArray(r.ditugaskan_kepada_nama) && r.ditugaskan_kepada_nama.length > 0
        ? r.ditugaskan_kepada_nama.join('; ')
        : 'Belum ditugaskan',
      r.sifat_disposisi || 'Biasa',
      r.tenggat_waktu || '-',
      r.status_disposisi || 'Menunggu',
    ]);
  }

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadCsvFile(csvContent, filename) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function generateQrSvg(payloadText, width = 96) {
  try {
    return await QRCode.toString(String(payloadText || 'SMK-TELKOM-PWT'), {
      type: 'svg',
      margin: 1,
      width,
      color: { dark: '#18181b', light: '#ffffff' },
    });
  } catch {
    return '';
  }
}

function getLogoSrc() {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/logo-smk-telkom.png`;
  }
  return '/logo-smk-telkom.png';
}

function buildKopHeaderHtml() {
  const logoSrc = getLogoSrc();
  return `
    <div class="kop-header">
      <div class="kop-logo-wrap">
        <img src="${logoSrc}" alt="Logo SMK Telkom Purwokerto" class="kop-logo" onerror="this.style.display='none'" />
      </div>
      <div class="kop-text">
        <div class="kop-yayasan">${escapeHtml(KOP_SEKOLAH.yayasan)}</div>
        <div class="kop-school">${escapeHtml(KOP_SEKOLAH.namaSekolah)}</div>
        <div class="kop-badge">${escapeHtml(KOP_SEKOLAH.akreditasi)}</div>
        <div class="kop-addr">${escapeHtml(KOP_SEKOLAH.alamat)}</div>
        <div class="kop-addr">${escapeHtml(KOP_SEKOLAH.kontak)}</div>
      </div>
    </div>
    <div class="kop-divider"></div>
  `;
}

const SHARED_PRINT_CSS = `
  @page { margin: 0; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    font-family: 'Times New Roman', Georgia, serif;
    color: #18181b;
    background: #ffffff;
    font-size: 12pt;
    line-height: 1.5;
  }
  .page-sheet {
    max-width: 820px;
    margin: 0 auto;
    padding: 18px 24px 28px;
    background: #fff;
  }
  .page-sheet.landscape { max-width: 1120px; font-family: 'Segoe UI', Arial, sans-serif; font-size: 9.5pt; }
  .kop-header {
    display: flex;
    align-items: center;
    gap: 16px;
    padding-bottom: 10px;
  }
  .kop-logo-wrap { width: 72px; flex-shrink: 0; text-align: center; }
  .kop-logo { width: 66px; height: 66px; object-fit: contain; }
  .kop-text { flex: 1; text-align: center; padding-right: 48px; }
  .kop-yayasan { font-size: 11pt; font-weight: 700; letter-spacing: 0.08em; color: #52525b; }
  .kop-school { font-size: 16.5pt; font-weight: 800; letter-spacing: 0.04em; color: #CD0B20; margin-top: 2px; }
  .kop-badge { font-size: 8.5pt; font-weight: 700; letter-spacing: 0.1em; color: #18181b; margin-top: 1px; }
  .kop-addr { font-size: 8.8pt; color: #3f3f46; line-height: 1.35; }
  .kop-divider { border-top: 3px solid #18181b; border-bottom: 1px solid #CD0B20; height: 5px; margin-bottom: 18px; }
  .doc-title { text-align: center; margin-bottom: 16px; }
  .doc-title h1 { font-size: 14pt; margin: 0; text-transform: uppercase; letter-spacing: 0.04em; text-decoration: underline; }
  .doc-title p { font-size: 11.5pt; margin: 3px 0 0; color: #18181b; }
  .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  .meta-table td { padding: 3px 4px; vertical-align: top; }
  .meta-table td.lbl { width: 135px; font-weight: 600; }
  .meta-table td.sep { width: 14px; }
  .box-table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  .box-table th, .box-table td { border: 1px solid #18181b; padding: 6px 9px; vertical-align: top; text-align: left; }
  .box-table th { background: #f4f4f5; font-weight: 700; font-size: 10pt; text-align: center; }
  .tugas-table { width: 100%; border-collapse: collapse; margin: 8px 0 14px; }
  .tugas-table th, .tugas-table td { border: 1px solid #18181b; padding: 5px 10px; font-size: 11.5pt; }
  .tugas-table th { font-weight: 700; text-align: center; background: #fafafa; }
  .visum-table { width: 100%; border-collapse: collapse; margin-top: 22px; page-break-inside: avoid; }
  .visum-table td { border: 1px solid #18181b; padding: 5px 10px; vertical-align: top; width: 50%; font-size: 11pt; }
  .sig-row { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 24px; gap: 24px; page-break-inside: avoid; }
  .qr-box { display: flex; align-items: center; gap: 10px; border: 1px solid #d4d4d8; padding: 8px 10px; border-radius: 6px; max-width: 320px; }
  .qr-svg svg { width: 72px; height: 72px; display: block; }
  .qr-meta { font-family: 'Segoe UI', Arial, sans-serif; font-size: 7.8pt; color: #3f3f46; line-height: 1.35; }
  .qr-meta strong { color: #18181b; display: block; font-size: 8.2pt; margin-bottom: 2px; }
  .ttd-block { text-align: left; min-width: 240px; }
  .ttd-space { height: 60px; display: flex; align-items: center; }
  .ttd-stamp { font-family: 'Segoe UI', Arial, sans-serif; font-size: 7.5pt; color: #CD0B20; border: 1.5px dashed #CD0B20; padding: 3px 8px; border-radius: 4px; font-weight: 700; letter-spacing: 0.04em; }
  .ttd-name { font-weight: 700; display: inline-block; border-bottom: 1.25px solid #000000; padding-bottom: 1.5px; margin-bottom: 2px; line-height: 1.15; text-decoration: none; }
  .ttd-nip { font-size: 10.5pt; font-weight: 700; color: #18181b; }
  .badge-pill { display: inline-block; padding: 2px 8px; border-radius: 4px; font-family: 'Segoe UI', Arial, sans-serif; font-size: 8pt; font-weight: 700; border: 1px solid #d4d4d8; background: #f4f4f5; }
  .badge-red { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
  .badge-green { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
  @media print {
    body { background: #fff; }
    .page-sheet { padding: 14mm 16mm; max-width: none; }
    .page-sheet.landscape { padding: 12mm 14mm; }
  }
`;

/**
 * Extract structured Surat Tugas fields (personnel list, activity name, day/date, time, venue)
 * from either an Agenda Keluar record or a Guru submission ticket.
 */
export function parseSuratTugasDetails(surat = {}) {
  let detailList = [];
  if (Array.isArray(surat.detail_isian)) {
    detailList = surat.detail_isian;
  } else if (typeof surat.detail_isian === 'string' && surat.detail_isian.trim().startsWith('[')) {
    try {
      detailList = JSON.parse(surat.detail_isian);
    } catch {
      detailList = [];
    }
  }

  const findDetail = (keywords) => {
    for (const item of detailList) {
      const lbl = String(item?.label || '').toLowerCase();
      if (keywords.some((kw) => lbl.includes(kw))) {
        return String(item?.value || '').trim();
      }
    }
    return '';
  };

  // Extract primary assignee and additional assignees
  const petugasRows = [];
  if (Array.isArray(surat.daftar_petugas) && surat.daftar_petugas.length > 0) {
    for (const p of surat.daftar_petugas) {
      if (!p || (!p.nama && !p.nip)) continue;
      petugasRows.push({
        nama: String(p.nama || '-').trim() || '-',
        nip: String(p.nip || '-').trim() || '-',
        keterangan: String(p.keterangan || '-').trim() || '-',
      });
    }
  } else {
    const primaryName =
      findDetail(['nama lengkap', 'nama']) ||
      surat.nama_pemohon ||
      surat.pengaju_nama ||
      surat.nama_pengirim ||
      (surat.ditujukan_kepada ? String(surat.ditujukan_kepada).split('(')[0].trim() : '') ||
      'Fendi Riawan, S.Kom';
    const primaryNip =
      findDetail(['nip']) ||
      surat.nip_pemohon ||
      surat.pengaju_nip ||
      surat.submitted_by_nip ||
      surat.nip ||
      surat.created_by ||
      (String(surat.instansi || '').match(/\((\d+)\)/)?.[1]) ||
      '22000005';
    const primaryKet =
      String(surat.keterangan_petugas || '').trim() ||
      findDetail(['keterangan', 'jabatan']) ||
      '-';

    petugasRows.push({
      nama: primaryName,
      nip: primaryNip,
      keterangan: primaryKet,
    });

    const tambahanRaw = findDetail(['peserta tambahan', 'kolektif']) || surat.peserta_tambahan || '';
    if (tambahanRaw && tambahanRaw !== '-') {
      const lines = tambahanRaw
        .split(/[\n;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const line of lines) {
        // Support format "Nama | NIP | Keterangan"
        if (line.includes('|')) {
          const [nPart = '', nipPart = '-', ketPart = '-'] = line.split('|').map((s) => s.trim());
          if (nPart) {
            petugasRows.push({
              nama: nPart,
              nip: nipPart || '-',
              keterangan: ketPart || '-',
            });
          }
          continue;
        }
        // Support format "Nama (NIP)" or "Nama - NIP"
        const matchNip = line.match(/^(.+?)\s*[-–(]\s*(\d{5,})\s*\)?(?:\s*[-–]\s*(.+))?$/);
        if (matchNip) {
          petugasRows.push({
            nama: matchNip[1].trim(),
            nip: matchNip[2].trim(),
            keterangan: matchNip[3]?.trim() || '-',
          });
        } else {
          petugasRows.push({
            nama: line,
            nip: '-',
            keterangan: '-',
          });
        }
      }
    }
  }

  const namaKegiatan =
    findDetail(['nama kegiatan', 'penugasan']) ||
    surat.nama_kegiatan ||
    surat.perihal ||
    'pelatihan Robotic - Training Tour 2026 PT Alpha Mechatronic';

  const rawDate =
    findDetail(['tanggal pelaksanaan', 'hari, tanggal', 'hari']) ||
    surat.tgl_pelaksanaan ||
    surat.tgl_kegiatan ||
    surat.tgl_surat ||
    new Date().toISOString().slice(0, 10);
  const rawEndDate = String(surat.tgl_kegiatan_selesai || surat.tgl_selesai || '').trim();
  const hariTanggal = /^\d{4}-\d{2}-\d{2}/.test(String(rawDate).trim())
    ? formatHariTanggalRentang(rawDate, rawEndDate)
    : String(rawDate).trim();

  let waktu = '';
  const isSampaiSelesai = /^s\.?d\.?\s*selesai$|^selesai$/i.test(
    String(surat.jam_selesai || '').trim()
  );
  if (surat.jam_mulai && isSampaiSelesai) {
    waktu = `Pukul ${surat.jam_mulai} WIB s.d. Selesai`;
  } else if (surat.jam_mulai && surat.jam_selesai) {
    waktu = `Pukul ${surat.jam_mulai} - ${surat.jam_selesai} WIB`;
  } else {
    const rawWaktu =
      findDetail(['waktu', 'jam']) ||
      surat.waktu_kegiatan ||
      'Pukul 08.00 WIB s.d. Selesai';
    const cleaned = String(rawWaktu)
      .trim()
      .replace(
        /(\d{1,2}[:.]\d{2})\s*(?:WIB\s*)?(?:s\.?d\.?|-|–)\s*(\d{1,2}[:.]\d{2})\s*(?:WIB)?/i,
        '$1 - $2 WIB'
      );
    waktu = /^pukul\b/i.test(cleaned) ? cleaned : `Pukul ${cleaned}`;
  }

  const tempat =
    findDetail(['tempat', 'penyelenggara', 'lokasi']) ||
    surat.tempat ||
    surat.tempat_kegiatan ||
    surat.penyelenggara ||
    'Ruang D.1.2, C. 1.1, B. 1.4 SMK Telkom Purwokerto';

  const tanggalTiba = surat.tanggal_tiba
    ? formatTanggalIndonesia(surat.tanggal_tiba)
    : '';
  const tanggalBerangkat = surat.tanggal_berangkat
    ? formatTanggalIndonesia(surat.tanggal_berangkat)
    : '';

  return {
    petugasRows,
    namaKegiatan,
    hariTanggal,
    waktu,
    tempat,
    tanggalTiba,
    tanggalBerangkat,
  };
}

export const DEFAULT_KOP_SURAT_TOP_CM = 5.0;
export const DEFAULT_PRINT_FONT_SCALE = 100;
export const DEFAULT_PAPER_SIZE = 'a4';

export const PAPER_SIZES = {
  a4: { id: 'a4', label: 'A4 (21 × 29,7 cm)', shortLabel: 'A4', widthMm: 210, heightMm: 297 },
  f4: { id: 'f4', label: 'F4 / Folio (21,5 × 33 cm)', shortLabel: 'F4 / Folio', widthMm: 215, heightMm: 330 },
};

export function resolvePaperSize(paperSize = DEFAULT_PAPER_SIZE) {
  const key = String(paperSize || DEFAULT_PAPER_SIZE).toLowerCase();
  return PAPER_SIZES[key] || PAPER_SIZES.a4;
}

export function applyPrintFontScale(html, fontScalePercent = DEFAULT_PRINT_FONT_SCALE) {
  if (!html || typeof html !== 'string') return html;
  const parsed = Number(fontScalePercent);
  const safePercent = Number.isFinite(parsed)
    ? Math.min(135, Math.max(85, Math.round(parsed)))
    : DEFAULT_PRINT_FONT_SCALE;
  if (safePercent === 100) return html;
  const factor = safePercent / 100;
  return html.replace(/font-size\s*:\s*([0-9]+(?:\.[0-9]+)?)pt/gi, (match, numStr, offset, full) => {
    const lastOpen = full.lastIndexOf('{', offset);
    if (lastOpen !== -1) {
      const selectorChunk = full.slice(Math.max(0, lastOpen - 40), lastOpen);
      if (/\.kop-guide\b/.test(selectorChunk)) return match;
    }
    const scaled = Math.round(Number(numStr) * factor * 10) / 10;
    return `font-size: ${scaled}pt`;
  });
}

/**
 * DOM-measured Auto-Layout script embedded into single-page official letters.
 * - Guarantees 1-page letters NEVER spill onto a broken page 2 (gently tightens spacing & font
 *   by the exact minimum needed until scrollHeight fits inside the physical paper height).
 * - Tastefully expands breathing room (line-height, gaps, cell padding, signature spacing) when
 *   a letter is short/sparse so it looks balanced and authoritative on A4 or F4/Folio paper.
 */
function buildAutoFitSinglePageScript({
  pageHeightMm = 297,
  allowExpand = true,
  minFontPt = 9.5,
  maxFontPt = 12.5,
} = {}) {
  return `<script data-smktel-autofit="1">
(function () {
  function mmToPx(mm) { return (mm * 96) / 25.4; }
  function autoFit() {
    var sheet = document.querySelector('.page-sheet');
    if (!sheet) return;
    if (document.body.getAttribute('data-smktel-multipage') === 'true') return;

    var body = document.body;
    var targetH = mmToPx(${pageHeightMm} - 5);

    body.style.fontSize = '';
    body.style.lineHeight = '';
    sheet.style.paddingBottom = '';

    var sigWraps = sheet.querySelectorAll('.pl-sig-wrap, .st-sig-wrap, .ds-sig-wrap, .sk-sig-wrap, .mhs-sig-wrap, .skkb-sig-wrap, .skkb-footer-table, .ssa-sig-wrap');
    var ttdSpaces = sheet.querySelectorAll('.pl-ttd-space, .st-ttd-space, .ds-ttd-space, .sk-ttd-space, .mhs-ttd-space, .skkb-ttd-space, .ssa-ttd-space');
    var tableCells = sheet.querySelectorAll('.pl-table th, .pl-table td, .st-table th, .st-table td, .ds-table th, .ds-table td');
    var tableWraps = sheet.querySelectorAll('.pl-table-wrap, .st-table, .ds-table');
    var listItems = sheet.querySelectorAll('.pl-list > li, .ds-list > li, .sk-list > li, .skkb-dash-list > li');
    var metaBlocks = sheet.querySelectorAll('.pl-date-top, .pl-meta, .pl-recipient, .st-title, .ds-recipient, .sk-title, .mhs-title, .skkb-title, .ssa-title');
    var kvCells = sheet.querySelectorAll('.sk-kv td, .mhs-kv td, .skkb-kv td, .ssa-kv td, .st-meta td, .pl-meta td, .ds-meta td');
    var visumDots = sheet.querySelectorAll('.st-visum-dots');
    var visumWraps = sheet.querySelectorAll('.st-visum');

    function resetOverrides() {
      body.style.fontSize = '';
      body.style.lineHeight = '';
      sheet.style.paddingBottom = '';
      sigWraps.forEach(function (el) { el.style.marginTop = ''; });
      ttdSpaces.forEach(function (el) { el.style.height = ''; });
      tableCells.forEach(function (el) { el.style.padding = ''; el.style.fontSize = ''; el.style.lineHeight = ''; });
      tableWraps.forEach(function (el) { el.style.marginTop = ''; el.style.marginBottom = ''; });
      listItems.forEach(function (el) { el.style.marginBottom = ''; });
      metaBlocks.forEach(function (el) { el.style.marginBottom = ''; });
      kvCells.forEach(function (el) { el.style.paddingTop = ''; el.style.paddingBottom = ''; });
      visumDots.forEach(function (el) { el.style.marginTop = ''; });
      visumWraps.forEach(function (el) { el.style.marginTop = ''; });
    }

    resetOverrides();

    var prevMinH = sheet.style.minHeight;
    sheet.style.minHeight = '0px';

    var cs = window.getComputedStyle(body);
    var baseFontPx = parseFloat(cs.fontSize) || 16;
    var baseFontPt = (baseFontPx * 72) / 96;
    var baseLineH = (parseFloat(cs.lineHeight) / baseFontPx) || 1.45;
    var baseCellFontPx = tableCells.length
      ? (parseFloat(window.getComputedStyle(tableCells[0]).fontSize) || (baseFontPx - 0.67))
      : (baseFontPx - 0.67);
    var baseCellFontPt = (baseCellFontPx * 72) / 96;

    var contentH = sheet.scrollHeight;

    // 1. OVERFLOW GUARD: If taller than 1 physical page, gently tighten step-by-step until it fits 100% cleanly
    if (contentH > targetH) {
      var compressTiers = [
        { lh: Math.min(baseLineH, 1.36), cellV: 4.0, cellH: 8, liMb: 4, blkMb: 8, tblM: 6, sigMt: 16, ttdH: 66, kvV: 1.8, visMt: 14, visDot: 52, drop: 0 },
        { lh: 1.30, cellV: 3.2, cellH: 8, liMb: 3.5, blkMb: 7, tblM: 5, sigMt: 14, ttdH: 60, kvV: 1.5, visMt: 12, visDot: 46, drop: 0.25 },
        { lh: 1.26, cellV: 2.8, cellH: 7, liMb: 3.0, blkMb: 6, tblM: 5, sigMt: 12, ttdH: 56, kvV: 1.5, visMt: 10, visDot: 42, drop: 0.5 },
        { lh: 1.23, cellV: 2.4, cellH: 7, liMb: 2.5, blkMb: 5, tblM: 4, sigMt: 10, ttdH: 52, kvV: 1.2, visMt: 8, visDot: 38, drop: 0.75 },
        { lh: 1.20, cellV: 2.0, cellH: 6, liMb: 2.0, blkMb: 4, tblM: 4, sigMt: 9, ttdH: 48, kvV: 1.0, visMt: 8, visDot: 34, drop: 1.0 },
        { lh: 1.18, cellV: 1.8, cellH: 6, liMb: 1.5, blkMb: 4, tblM: 3, sigMt: 8, ttdH: 46, kvV: 1.0, visMt: 6, visDot: 32, drop: 1.25 },
        { lh: 1.16, cellV: 1.5, cellH: 6, liMb: 1.5, blkMb: 3, tblM: 3, sigMt: 7, ttdH: 44, kvV: 0.8, visMt: 6, visDot: 30, drop: 1.5 },
        { lh: 1.14, cellV: 1.3, cellH: 5, liMb: 1.0, blkMb: 3, tblM: 2, sigMt: 6, ttdH: 42, kvV: 0.8, visMt: 5, visDot: 28, drop: 2.0 },
        { lh: 1.12, cellV: 1.0, cellH: 5, liMb: 1.0, blkMb: 2, tblM: 2, sigMt: 5, ttdH: 38, kvV: 0.5, visMt: 4, visDot: 26, drop: 2.5 },
      ];
      sheet.style.paddingBottom = '0.65cm';
      for (var i = 0; i < compressTiers.length; i++) {
        var t = compressTiers[i];
        var pt = Math.max(${minFontPt}, Math.round((baseFontPt - t.drop) * 4) / 4);
        var cellPt = Math.max(${minFontPt} - 0.5, Math.round((baseCellFontPt - t.drop) * 4) / 4);
        body.style.fontSize = pt + 'pt';
        body.style.lineHeight = String(t.lh);
        tableCells.forEach(function (el) {
          el.style.padding = t.cellV + 'px ' + t.cellH + 'px';
          el.style.fontSize = cellPt + 'pt';
          el.style.lineHeight = String(Math.max(1.12, t.lh - 0.08));
        });
        tableWraps.forEach(function (el) {
          el.style.marginTop = t.tblM + 'px';
          el.style.marginBottom = t.tblM + 'px';
        });
        listItems.forEach(function (el) { el.style.marginBottom = t.liMb + 'px'; });
        metaBlocks.forEach(function (el) { el.style.marginBottom = t.blkMb + 'px'; });
        sigWraps.forEach(function (el) { el.style.marginTop = t.sigMt + 'px'; });
        ttdSpaces.forEach(function (el) { el.style.height = t.ttdH + 'px'; });
        kvCells.forEach(function (el) {
          el.style.paddingTop = t.kvV + 'px';
          el.style.paddingBottom = t.kvV + 'px';
        });
        visumWraps.forEach(function (el) { el.style.marginTop = t.visMt + 'px'; });
        visumDots.forEach(function (el) { el.style.marginTop = t.visDot + 'px'; });
        if (sheet.scrollHeight <= targetH) break;
      }
    }
    // 2. AUTO-BALANCE: If content is sparse (< 84% of physical page), tastefully expand vertical rhythm & subtle polish so the sheet looks full, crisp, and professional
    else if (${allowExpand ? 'true' : 'false'} && contentH < targetH * 0.84) {
      var expandTiers = [
        { addPt: 0.25, lhAdd: 0.06, cellV: 6.0, liMb: 7, blkMb: 14, sigMt: 30, ttdH: 82, kvV: 3.0 },
        { addPt: 0.5,  lhAdd: 0.12, cellV: 7.0, liMb: 9, blkMb: 16, sigMt: 38, ttdH: 88, kvV: 3.5 },
        { addPt: 0.5,  lhAdd: 0.18, cellV: 8.0, liMb: 11, blkMb: 18, sigMt: 46, ttdH: 94, kvV: 4.2 },
      ];
      function applyExpand(b) {
        var pt = Math.min(${maxFontPt}, Math.round((baseFontPt + b.addPt) * 4) / 4);
        var cellPt = Math.min(${maxFontPt} - 0.5, Math.round((baseCellFontPt + b.addPt) * 4) / 4);
        var lh = Math.min(1.68, Math.round((baseLineH + b.lhAdd) * 100) / 100);
        body.style.fontSize = pt + 'pt';
        body.style.lineHeight = String(lh);
        tableCells.forEach(function (el) {
          el.style.padding = b.cellV + 'px 10px';
          el.style.fontSize = cellPt + 'pt';
          el.style.lineHeight = '1.3';
        });
        listItems.forEach(function (el) { el.style.marginBottom = b.liMb + 'px'; });
        metaBlocks.forEach(function (el) { el.style.marginBottom = b.blkMb + 'px'; });
        sigWraps.forEach(function (el) { el.style.marginTop = b.sigMt + 'px'; });
        ttdSpaces.forEach(function (el) { el.style.height = b.ttdH + 'px'; });
        kvCells.forEach(function (el) {
          el.style.paddingTop = b.kvV + 'px';
          el.style.paddingBottom = b.kvV + 'px';
        });
      }
      var lastSafe = null;
      for (var j = 0; j < expandTiers.length; j++) {
        applyExpand(expandTiers[j]);
        if (sheet.scrollHeight > targetH * 0.94) {
          if (lastSafe) applyExpand(lastSafe);
          else resetOverrides();
          break;
        }
        lastSafe = expandTiers[j];
        if (sheet.scrollHeight >= targetH * 0.87) break;
      }
    }

    sheet.style.minHeight = prevMinH;
    window.__smktelAutoFitDone = true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoFit);
  } else {
    autoFit();
  }
  window.addEventListener('load', autoFit);
  window.addEventListener('beforeprint', autoFit);
})();
</script>`;
}

export function applyPrintLayoutEnhancements(
  html,
  {
    paperSize = DEFAULT_PAPER_SIZE,
    fontScale = DEFAULT_PRINT_FONT_SCALE,
    forWord = false,
    kopMode = 'fisik',
    kopDataUrl = '',
  } = {}
) {
  if (!html || typeof html !== 'string') return html;
  const paper = resolvePaperSize(paperSize);
  let out = applyPrintFontScale(html, fontScale);

  // Suntik Kop Surat Digital resmi SMK Telkom Purwokerto (Halaman 1 saja) ke seluruh surat resmi berbasis .page-sheet
  if (kopMode === 'digital' && /<div class="page-sheet\b/i.test(out)) {
    const safeKopSrc = String(kopDataUrl || '/kop-surat-smktelkom.png').replace(/"/g, '&quot;');
    if (forWord) {
      out = out.replace(
        /(@page\s+WordSection1\s*\{[^}]*margin\s*:\s*)[0-9.]+cm/i,
        '$10.3cm'
      );
      out = out.replace(
        /(<div class="page-sheet[^"]*">)/i,
        `$1<div style="margin:0 -1.6cm 10pt -1.6cm;text-align:center;"><img src="${safeKopSrc}" width="720" style="width:100%;height:auto;display:block;" alt="Kop Surat SMK Telkom Purwokerto" /></div>`
      );
    } else {
      const digitalKopCss = `
    .page-sheet { position: relative !important; }
    .kop-guide { display: none !important; }
    .smktel-digital-kop {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      width: 100%;
      line-height: 0;
      pointer-events: none;
      z-index: 2;
    }
    .smktel-digital-kop img {
      width: 100%;
      height: auto;
      display: block;
    }`;
      if (/<\/style>/i.test(out)) {
        out = out.replace(/<\/style>/i, `${digitalKopCss}\n  </style>`);
      }
      out = out.replace(
        /(<div class="page-sheet[^"]*">)/i,
        `$1<div class="smktel-digital-kop"><img src="${safeKopSrc}" alt="Kop Surat SMK Telkom Purwokerto" /></div>`
      );
    }
  }

  if (forWord) {
    if (paper.id === 'f4') {
      out = out.replace(/size:\s*21cm\s+29\.7cm;/gi, 'size: 21.5cm 33cm;');
    }
    return out;
  }

  // Lock exact physical page dimensions (A4 or F4/Folio) with zero browser double-margins
  const isLandscapeDoc =
    /@page\s*\{\s*size:\s*(?:A4\s+)?landscape/i.test(out) ||
    /class="[^"]*\bpage-sheet\b[^"]*\blandscape\b/i.test(out);
  if (isLandscapeDoc) {
    out = out.replace(
      /@page\s*\{\s*size:\s*(?:A4\s+)?landscape;\s*margin:\s*0;\s*\}/i,
      `@page { size: ${paper.heightMm}mm ${paper.widthMm}mm; margin: 0; }`
    );
  } else {
    out = out.replace(
      /@page\s*\{\s*margin:\s*0;\s*\}/i,
      `@page { size: ${paper.widthMm}mm ${paper.heightMm}mm; margin: 0; }`
    );
    out = out.replace(
      /@page\s*\{\s*size:\s*A4\s+portrait;/i,
      `@page { size: ${paper.widthMm}mm ${paper.heightMm}mm;`
    );
  }
  // Sync preview sheet canvas dimensions with selected paper
  out = out.replace(
    /width:\s*210mm;\s*min-height:\s*297mm;/gi,
    `width: ${paper.widthMm}mm; min-height: ${paper.heightMm}mm;`
  );

  const isExplicitMultiPage = /data-smktel-multipage="true"/i.test(out);
  const alreadyHasScript = /data-smktel-autofit="1"/i.test(out);
  if (!isExplicitMultiPage && !alreadyHasScript && /<\/body>/i.test(out)) {
    const scriptTag = buildAutoFitSinglePageScript({
      pageHeightMm: paper.heightMm,
      allowExpand: Number(fontScale) === 100,
    });
    out = out.replace(/<\/body>/i, `${scriptTag}\n</body>`);
  }

  return out;
}

/**
 * Exact print formatter for SURAT TUGAS SMK Telkom Purwokerto
 * matching the official school document reference with dynamic signatory (KS / Waka / POH KS).
 * Reserves exact top space (default 5.0 cm) for pre-printed physical A4 letterhead (kop surat).
 */
export function buildSuratTugasPrintHtml({
  surat,
  qrSvg: _qrSvg = '',
  kopTopCm = DEFAULT_KOP_SURAT_TOP_CM,
  showKopGuide = false,
  forWord = false,
}) {
  const parsedTopCm = Number(kopTopCm);
  const safeTopCm = Number.isFinite(parsedTopCm)
    ? Math.min(8.0, Math.max(1.0, Math.round(parsedTopCm * 10) / 10))
    : DEFAULT_KOP_SURAT_TOP_CM;
  const topCmStr = safeTopCm.toFixed(1);
  const topCmLabel = topCmStr.replace('.', ',');
  const guideHeightCm = Math.max(0.8, safeTopCm - 1.0).toFixed(1);

  const tanggalCetak = formatTanggalIndonesia(
    surat?.tgl_penandatanganan || surat?.tgl_surat || new Date().toISOString().slice(0, 10)
  );
  const nomorSurat =
    surat?.nomor_surat ||
    surat?.nomor_registrasi ||
    'SMKTel.1589R/UM000/KS-00/12/2026';

  const {
    petugasRows: rawPetugasRows,
    namaKegiatan,
    hariTanggal,
    waktu,
    tempat,
    tanggalTiba,
    tanggalBerangkat,
  } = parseSuratTugasDetails(surat);

  const petugasRows = rawPetugasRows.slice(0, 10);
  const penandatangan = resolvePenandatangan(surat);
  const judulSurat = resolveJudulSurat(surat);
  const judulKalimat = toTitleCasePhrase(judulSurat);
  const isDenseTable = petugasRows.length > 5;

  // Format activity sentence cleanly matching: "Untuk mengikuti kegiatan ..., yang akan dilaksanakan pada:"
  const rawCleanActivity = String(namaKegiatan || '')
    .replace(/^Pengajuan Surat Tugas\s*\/?\s*Perjalanan Dinas\s*·?\s*/i, '')
    .replace(/^Surat Tugas\s*[:·-]?\s*/i, '')
    .replace(/^Untuk mengikuti kegiatan\s+/i, '')
    .replace(/^Mengikuti kegiatan\s+/i, '')
    .replace(/^Mengikuti\s+/i, '')
    .trim();
  const cleanActivity = rawCleanActivity ? formatTitleCase(rawCleanActivity) : '';
  const formattedWaktu = waktu && waktu !== '-' ? formatTimeText(waktu) : waktu;
  const formattedTempat = tempat && tempat !== '-' ? formatTitleCase(tempat) : tempat;
  const activityLead = `Untuk mengikuti kegiatan ${cleanActivity}`;

  const rowsHtml = petugasRows
    .map(
      (p, idx) => `
      <tr>
        <td style="text-align:center;width:8%;">${idx + 1}.</td>
        <td style="width:45%;">${escapeHtml(formatPersonName(p.nama) || p.nama)}</td>
        <td style="text-align:center;width:24%;">${escapeHtml(formatIdNumber(p.nip) || p.nip)}</td>
        <td style="text-align:center;width:23%;">${escapeHtml(
          p.keterangan && p.keterangan !== '-'
            ? formatSentenceCase(p.keterangan, { multiline: false })
            : '-'
        )}</td>
      </tr>`
    )
    .join('');

  const kopGuideHtml =
    showKopGuide && !forWord
      ? `<div class="kop-guide" aria-hidden="true">
        <span>Area Kop Surat Fisik (${topCmLabel} cm dari tepi atas &middot; otomatis kosong saat dicetak)</span>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(judulSurat)} — ${escapeHtml(nomorSurat)}</title>
  <style>
    @page { margin: 0; }
    ${forWord ? `@page WordSection1 { size: 21cm 29.7cm; margin: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; } div.WordSection1 { page: WordSection1; }` : ''}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Times New Roman', Times, serif;
      color: #000000;
      background: ${forWord ? '#ffffff' : '#f4f4f5'};
      font-size: ${isDenseTable ? '11.5pt' : '12pt'};
      line-height: ${isDenseTable ? '1.42' : '1.5'};
    }
    .page-sheet {
      position: relative;
      ${forWord ? 'width: 100%; margin: 0; padding: 0;' : `width: 210mm; min-height: 297mm; margin: 12px auto; padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.08);`}
      background: #ffffff;
    }
    .kop-guide {
      position: absolute;
      top: 0.5cm;
      left: 2.0cm;
      right: 2.0cm;
      height: ${guideHeightCm}cm;
      border: 1.5px dashed #d4d4d8;
      border-radius: 6px;
      background: repeating-linear-gradient(
        -45deg,
        #fafafa,
        #fafafa 6px,
        #f4f4f5 6px,
        #f4f4f5 12px
      );
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 0 12px;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #71717a;
      pointer-events: none;
    }
    .st-title {
      text-align: center;
      margin: 0 0 ${isDenseTable ? '12px' : '18px'};
    }
    .st-title h1 {
      font-size: 14.5pt;
      font-weight: 700;
      margin: 0;
      text-transform: uppercase;
      text-decoration: underline;
      letter-spacing: 0.02em;
    }
    .st-title p {
      font-size: 12pt;
      margin: 4px 0 0;
      color: #000000;
    }
    .st-table {
      width: 100%;
      border-collapse: collapse;
      margin: ${isDenseTable ? '8px 0 10px' : '12px 0 16px'};
    }
    .st-table th,
    .st-table td {
      border: 1px solid #000000;
      padding: ${isDenseTable ? '4px 8px' : '6px 10px'};
      font-size: ${isDenseTable ? '11.5pt' : '12pt'};
      color: #000000;
      background: #ffffff;
    }
    .st-table th {
      font-weight: 700;
      text-align: center;
    }
    .st-meta {
      width: calc(100% - 4px);
      border-collapse: collapse;
      margin: 0 0 ${isDenseTable ? '8px' : '12px'} 4px;
    }
    .st-meta td {
      padding: 2px 4px;
      vertical-align: top;
      font-size: inherit;
      color: #000000;
    }
    .st-meta td.lbl { width: 150px; }
    .st-meta td.sep { width: 14px; }
    .st-sig-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: ${isDenseTable ? '10px' : '20px'};
      page-break-inside: avoid;
    }
    .st-ttd-block {
      width: 48%;
      min-width: 270px;
      text-align: left;
      font-size: inherit;
      color: #000000;
      line-height: 1.4;
    }
    .st-ttd-space {
      height: ${isDenseTable ? '66px' : '84px'};
    }
    .st-ttd-name {
      font-weight: 700;
      ${forWord ? "text-decoration: underline;" : "display: inline-block; border-bottom: 1.25px solid #000000; padding-bottom: 1.5px; margin-bottom: 2px; line-height: 1.15; text-decoration: none;"}
    }
    .st-ttd-nip {
      font-weight: 400;
    }
    .st-visum {
      width: 100%;
      border-collapse: collapse;
      margin-top: ${isDenseTable ? '12px' : '22px'};
      page-break-inside: avoid;
    }
    .st-visum td {
      border: 1px solid #000000;
      padding: 4px 8px;
      vertical-align: top;
      width: 50%;
      font-size: ${isDenseTable ? '11pt' : '11.5pt'};
      line-height: 1.35;
      color: #000000;
    }
    .st-visum-sign {
      padding: 4px 8px 12px !important;
    }
    .st-visum-dots {
      margin-top: ${isDenseTable ? '46px' : '68px'};
      letter-spacing: 0.08em;
    }
    .st-table thead { display: table-header-group; }
    .st-table tr { break-inside: avoid; page-break-inside: avoid; }
    @media print {
      body { background: #ffffff; }
      .page-sheet {
        width: 100%;
        min-height: auto;
        margin: 0;
        box-shadow: none;
        padding: ${topCmStr}cm 2.0cm 1.4cm 2.0cm;
      }
      .kop-guide { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="page-sheet WordSection1">
    ${kopGuideHtml}
    <div class="st-title">
      <h1>${escapeHtml(judulSurat)}</h1>
      <p>Nomor : ${escapeHtml(nomorSurat)}</p>
    </div>

    <p style="margin:0 0 10px;">
      Yang bertanda tangan di bawah ini ${escapeHtml(penandatangan.jabatan)} SMK Telkom Purwokerto, dengan ini memberikan tugas kepada:
    </p>

    <table class="st-table">
      <thead>
        <tr>
          <th style="width:8%;">No</th>
          <th style="width:45%;">Nama</th>
          <th style="width:24%;">NIP</th>
          <th style="width:23%;">Keterangan</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <p style="margin:${isDenseTable ? '8px 0 6px' : '12px 0 8px'};text-align:justify;">
      ${escapeHtml(activityLead)}, yang akan dilaksanakan pada:
    </p>

    <table class="st-meta">
      <tr>
        <td class="lbl">Hari, Tanggal</td>
        <td class="sep">:</td>
        <td>${escapeHtml(hariTanggal)}</td>
      </tr>
      <tr>
        <td class="lbl">Waktu</td>
        <td class="sep">:</td>
        <td>${escapeHtml(formattedWaktu)}</td>
      </tr>
      <tr>
        <td class="lbl">Tempat</td>
        <td class="sep">:</td>
        <td>${escapeHtml(formattedTempat)}</td>
      </tr>
    </table>

    <p style="margin:${isDenseTable ? '8px 0 10px' : '12px 0 16px'};text-align:justify;">
      Demikian ${escapeHtml(judulKalimat)} ini dibuat untuk digunakan sebagaimana mestinya dan dilaksanakan dengan penuh tanggung jawab.
    </p>

    <div class="st-sig-wrap">
      <div class="st-ttd-block">
        <div>${escapeHtml(KOP_SEKOLAH.kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div style="font-weight:700;">${escapeHtml(penandatangan.jabatan)}</div>
        <div class="st-ttd-space"></div>
        <div class="st-ttd-name">${escapeHtml(penandatangan.nama)}</div>
        <div class="st-ttd-nip">NIP. ${escapeHtml(penandatangan.nip)}</div>
      </div>
    </div>

    <table class="st-visum">
      <tr>
        <td>
          <strong>Tiba di</strong>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${escapeHtml(formattedTempat)}
        </td>
        <td>
          <strong>Berangkat dari</strong>&nbsp;&nbsp;: ${escapeHtml(formattedTempat)}
        </td>
      </tr>
      <tr>
        <td>
          Pada Tanggal&nbsp;&nbsp;&nbsp;&nbsp;: ${escapeHtml(tanggalTiba)}
        </td>
        <td>
          Pada Tanggal&nbsp;&nbsp;&nbsp;&nbsp;: ${escapeHtml(tanggalBerangkat)}
        </td>
      </tr>
      <tr>
        <td class="st-visum-sign">
          <div>Tanda Tangan &amp; Stempel</div>
          <div class="st-visum-dots">.............................................</div>
        </td>
        <td class="st-visum-sign">
          <div>Tanda Tangan &amp; Stempel</div>
          <div class="st-visum-dots">.............................................</div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

/**
 * Exact print formatter for SURAT PENGANTAR LOMBA matching the attached official template PDF:
 * [Kota, Tanggal Bulan Tahun]
 * Nomor : ... / Perihal : ...
 * Kepada Yth. / [Penerima] / di Tempat
 * Numbered points 1..5 (or 1..6 when Lokasi Kegiatan 2 is filled), dynamic participant table No.|Nama|Kelas|NIS,
 * and right-aligned signature block with A4 physical letterhead spacing & Word (.doc) export support.
 */
export function buildSuratPengantarLombaPrintHtml({
  surat = {},
  qrSvg: _qrSvg = '',
  kopTopCm = DEFAULT_KOP_SURAT_TOP_CM,
  showKopGuide = false,
  forWord = false,
}) {
  const parsedTopCm = Number(kopTopCm);
  const safeTopCm = Number.isFinite(parsedTopCm)
    ? Math.min(8.0, Math.max(1.0, Math.round(parsedTopCm * 10) / 10))
    : DEFAULT_KOP_SURAT_TOP_CM;
  const topCmStr = safeTopCm.toFixed(1);
  const topCmLabel = topCmStr.replace('.', ',');
  const guideHeightCm = Math.max(0.8, safeTopCm - 1.0).toFixed(1);

  const kota = formatTitleCase(String(surat?.kota_surat || KOP_SEKOLAH.kota).trim()) || KOP_SEKOLAH.kota;
  const tanggalCetak = formatTanggalIndonesia(
    surat?.tgl_penandatanganan || surat?.tgl_surat || new Date().toISOString().slice(0, 10)
  );
  const nomorSurat = String(surat?.nomor_surat || '').trim() || '[Nomor Surat Menunggu ACC Admin]';
  const rawPerihalLomba = String(surat?.perihal || '').trim();
  const perihal = rawPerihalLomba ? formatTitleCase(rawPerihalLomba) : '[Perihal Surat]';
  const rawPenerimaLomba = String(surat?.penerima_tujuan || surat?.ditujukan_kepada || '').trim();
  const penerimaTujuan = rawPenerimaLomba
    ? formatTitleCase(rawPenerimaLomba)
    : '[Nama Penerima / Panitia / Instansi Tujuan]';
  const tempatTujuan = formatTempatTujuan(String(surat?.tempat_tujuan || '').trim()) || 'di Tempat';
  const rawKegiatanLomba = String(surat?.nama_kegiatan || '').trim();
  const namaKegiatan = rawKegiatanLomba
    ? formatTitleCase(rawKegiatanLomba)
    : '[Nama Kegiatan / Kompetisi]';
  const rawTglMulai = String(surat?.tgl_kegiatan_mulai || '').trim();
  const rawTglSelesai = String(surat?.tgl_kegiatan_selesai || '').trim();
  const rawTglKegiatan = String(surat?.tanggal_kegiatan || '').trim();
  const tanggalKegiatan = /^\d{4}-\d{2}-\d{2}$/.test(rawTglMulai)
    ? formatHariTanggalRentang(rawTglMulai, rawTglSelesai)
    : /^\d{4}-\d{2}-\d{2}$/.test(rawTglKegiatan)
    ? formatHariTanggalRentang(rawTglKegiatan, rawTglSelesai)
    : rawTglKegiatan
    ? formatDateText(rawTglKegiatan)
    : '[Hari, Tanggal Kegiatan]';
  const rawWaktuLomba = String(surat?.waktu_kegiatan || '').trim();
  const waktuLomba = rawWaktuLomba
    ? formatTimeText(rawWaktuLomba).replace(/^pukul\s+/i, '')
    : '';
  const rawLokasi1 = String(surat?.lokasi_1 || '').trim();
  const lokasi1 = rawLokasi1 ? formatTitleCase(rawLokasi1) : '[Lokasi Kegiatan 1]';
  const rawLokasi2 = String(surat?.lokasi_2 || '').trim();
  const lokasi2 = rawLokasi2 ? formatTitleCase(rawLokasi2) : '';
  const namaSekolah =
    formatTitleCase(String(surat?.nama_sekolah || '').trim()) || 'SMK Telkom Purwokerto';
  const tahunPelajaran = String(surat?.tahun_pelajaran || '').trim() || '2026/2027';

  const rawPeserta = Array.isArray(surat?.daftar_peserta) ? surat.daftar_peserta : [];
  const pesertaList = rawPeserta
    .filter(
      (p) => p && (String(p.nama || '').trim() || String(p.kelas || '').trim() || String(p.nis || '').trim())
    )
    .map((p) => ({
      nama: p.nama ? formatPersonName(p.nama) : '-',
      kelas: p.kelas ? formatKelas(p.kelas) : '-',
      nis: p.nis ? formatIdNumber(p.nis) : '-',
    }));
  const normalizedPeserta =
    pesertaList.length > 0
      ? pesertaList
      : [{ nama: '[Nama Peserta 1]', kelas: '[Kelas]', nis: '[NIS]' }];

  const pesertaCount = normalizedPeserta.length;
  const isMultiPage = pesertaCount >= 15;
  const isCompact1Page = !isMultiPage && pesertaCount >= 7;
  const isExtraCompact1Page = !isMultiPage && pesertaCount >= 11;
  const multiPageRepeatTopCm = Math.min(2.8, safeTopCm);
  const multiPageFirstExtraCm = Math.max(0, Math.round((safeTopCm - multiPageRepeatTopCm) * 10) / 10);
  const penandatangan = resolvePenandatangan(surat);

  // Start from clean official 12pt defaults; for <15 students the embedded DOM auto-fit engine
  // dynamically measures actual height (including long venue addresses) to fit 1 page cleanly
  // at the largest readable size, while >=15 students flow naturally across 2+ pages at 12pt.
  const bodyFontSize = isExtraCompact1Page ? '11pt' : '12pt';
  const bodyLineHeight = isExtraCompact1Page ? '1.3' : isCompact1Page ? '1.38' : '1.46';
  const blockGapPx = isExtraCompact1Page ? '6px' : isCompact1Page ? '9px' : '12px';
  const listItemGapPx = isExtraCompact1Page ? '3px' : isCompact1Page ? '4px' : '6px';
  const cellPad = isExtraCompact1Page ? '3px 7px' : isCompact1Page ? '4px 8px' : '5px 9px';
  const cellFontSize = isExtraCompact1Page ? '10.5pt' : '11.5pt';
  const cellLineHeight = isExtraCompact1Page ? '1.18' : '1.24';
  const sigTopMargin = isMultiPage ? '28px' : isExtraCompact1Page ? '12px' : isCompact1Page ? '18px' : '24px';
  const ttdSpaceHeight = isMultiPage ? '84px' : isExtraCompact1Page ? '58px' : isCompact1Page ? '68px' : '78px';
  const ttdLineHeight = isExtraCompact1Page ? '1.3' : '1.38';

  const pesertaRowsHtml = normalizedPeserta
    .map(
      (p, idx) => `
      <tr>
        <td style="text-align:center;width:8%;">${idx + 1}.</td>
        <td style="width:44%;">${escapeHtml(String(p.nama || '-').trim() || '-')}</td>
        <td style="text-align:center;width:24%;">${escapeHtml(String(p.kelas || '-').trim() || '-')}</td>
        <td style="text-align:center;width:24%;">${escapeHtml(String(p.nis || '-').trim() || '-')}</td>
      </tr>`
    )
    .join('');

  const kopGuideHtml =
    showKopGuide && !forWord
      ? `<div class="kop-guide" aria-hidden="true">
        <span>Area Kop Surat Fisik (${topCmLabel} cm dari tepi atas &middot; otomatis kosong saat dicetak)</span>
      </div>`
      : '';

  const cleanLokasi1 = lokasi1.replace(/\.+$/, '');
  const cleanLokasi2 = lokasi2.replace(/\.+$/, '');
  const point2Lokasi = cleanLokasi2
    ? `<li>dan ${escapeHtml(cleanLokasi2)}.</li>`
    : '';

  const innerLetterHtml = `
    <div class="pl-date-top">${escapeHtml(kota)}, ${escapeHtml(tanggalCetak)}</div>

    <table class="pl-meta">
      <tr>
        <td class="lbl">Nomor</td>
        <td class="sep">:</td>
        <td>${escapeHtml(nomorSurat)}</td>
      </tr>
      <tr>
        <td class="lbl">Perihal</td>
        <td class="sep">:</td>
        <td>${escapeHtml(perihal)}</td>
      </tr>
    </table>

    <div class="pl-recipient">
      <div>Kepada Yth.</div>
      <div>${escapeHtml(penerimaTujuan)}</div>
      <div>${escapeHtml(tempatTujuan)}</div>
    </div>

    <p style="margin:0 0 ${isExtraCompact1Page ? '4px' : '6px'};">Dengan hormat,</p>

    <ol class="pl-list">
      <li>Dalam rangka ${escapeHtml(namaKegiatan)} yang akan diselenggarakan pada ${/^(senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b/i.test(tanggalKegiatan) ? 'hari ' : 'tanggal '}${escapeHtml(tanggalKegiatan)}${waktuLomba ? ` pukul ${escapeHtml(waktuLomba)}` : ''} bertempat di ${escapeHtml(cleanLokasi1)}.</li>
      ${point2Lokasi}
      <li>Dengan ini kami menerangkan bahwa peserta berikut merupakan murid ${escapeHtml(namaSekolah)} yang mendapat penugasan dan rekomendasi dari sekolah untuk mengikuti kegiatan tersebut.
        <div class="pl-table-wrap">
          <table class="pl-table">
            <thead>
              <tr>
                <th style="width:8%;">No.</th>
                <th style="width:44%;">Nama</th>
                <th style="width:24%;">Kelas</th>
                <th style="width:24%;">NIS</th>
              </tr>
            </thead>
            <tbody>
              ${pesertaRowsHtml}
            </tbody>
          </table>
        </div>
      </li>
      <li>Peserta adalah benar-benar Murid Aktif ${escapeHtml(namaSekolah)} Tahun Pelajaran ${escapeHtml(tahunPelajaran)}.</li>
      <li>Dengan ini kami mendukung sepenuhnya serta memberikan izin kepada yang bersangkutan untuk mengikuti seluruh rangkaian kegiatan tersebut.</li>
      <li>Demikian surat pengantar ini kami buat agar dapat digunakan sebagaimana mestinya. Atas perhatian dan kerjasamanya kami ucapkan terima kasih.</li>
    </ol>

    <div class="pl-sig-wrap">
      <div class="pl-ttd-block">
        <div>${escapeHtml(penandatangan.jabatan)}</div>
        <div>${escapeHtml(namaSekolah)}</div>
        <div class="pl-ttd-space"></div>
        <div class="pl-ttd-name">${escapeHtml(penandatangan.nama)}</div>
        <div>NIP. ${escapeHtml(penandatangan.nip)}</div>
      </div>
    </div>`;

  const bodyWrappedHtml =
    isMultiPage && !forWord
      ? `<table class="pl-print-frame">
      <thead class="pl-print-only"><tr><td class="pl-print-top-spacer"></td></tr></thead>
      <tbody><tr><td class="pl-print-content">${innerLetterHtml}</td></tr></tbody>
      <tfoot class="pl-print-only"><tr><td class="pl-print-bottom-spacer"></td></tr></tfoot>
    </table>`
      : innerLetterHtml;

  return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="UTF-8" />
  <title>Surat Pengantar — ${escapeHtml(perihal)}</title>
  <style>
    @page { margin: 0; }
    ${forWord ? `@page WordSection1 { size: 21cm 29.7cm; margin: ${topCmStr}cm 1.8cm 1.2cm 1.8cm; } div.WordSection1 { page: WordSection1; }` : ''}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Times New Roman', Times, serif;
      color: #000000;
      background: ${forWord ? '#ffffff' : '#f4f4f5'};
      font-size: ${bodyFontSize};
      line-height: ${bodyLineHeight};
    }
    .page-sheet {
      position: relative;
      ${forWord ? 'width: 100%; margin: 0; padding: 0;' : `width: 210mm; min-height: 297mm; margin: 12px auto; padding: ${topCmStr}cm 1.8cm 1.2cm 1.8cm; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.08);`}
      background: #ffffff;
    }
    .pl-print-frame {
      width: 100%;
      border-collapse: collapse;
    }
    .pl-print-frame > tbody > tr > td.pl-print-content {
      padding: 0;
      vertical-align: top;
    }
    .pl-print-only {
      display: none;
    }
    .kop-guide {
      position: absolute;
      top: 0.5cm;
      left: 1.8cm;
      right: 1.8cm;
      height: ${guideHeightCm}cm;
      border: 1.5px dashed #d4d4d8;
      border-radius: 6px;
      background: repeating-linear-gradient(
        -45deg,
        #fafafa,
        #fafafa 6px,
        #f4f4f5 6px,
        #f4f4f5 12px
      );
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 0 12px;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #71717a;
      pointer-events: none;
    }
    .pl-date-top {
      text-align: right;
      margin: 0 0 ${blockGapPx};
    }
    .pl-meta {
      width: 100%;
      border-collapse: collapse;
      margin: 0 0 ${blockGapPx};
    }
    .pl-meta td {
      padding: 1.5px 4px 1.5px 0;
      vertical-align: top;
      color: #000000;
    }
    .pl-meta td.lbl { width: 92px; }
    .pl-meta td.sep { width: 14px; }
    .pl-recipient {
      margin: 0 0 ${blockGapPx};
      line-height: ${bodyLineHeight};
    }
    .pl-list {
      margin: 4px 0 0;
      padding-left: 22px;
    }
    .pl-list > li {
      margin-bottom: ${listItemGapPx};
      text-align: justify;
      padding-left: 4px;
    }
    .pl-table-wrap {
      margin: ${isExtraCompact1Page ? '4px 0 5px' : isCompact1Page ? '6px 0 6px' : '9px 0 10px'};
    }
    .pl-table {
      width: 100%;
      border-collapse: collapse;
    }
    .pl-table th,
    .pl-table td {
      border: 1px solid #000000;
      padding: ${cellPad};
      font-size: ${cellFontSize};
      line-height: ${cellLineHeight};
      color: #000000;
      background: #ffffff;
    }
    .pl-table th {
      font-weight: 700;
      text-align: center;
    }
    .pl-table thead { display: table-header-group; }
    .pl-table tr { break-inside: avoid; page-break-inside: avoid; }
    .pl-sig-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: ${sigTopMargin};
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .pl-ttd-block {
      width: 46%;
      min-width: 250px;
      text-align: left;
      color: #000000;
      line-height: ${ttdLineHeight};
    }
    .pl-ttd-space {
      height: ${ttdSpaceHeight};
    }
    .pl-ttd-name {
      font-weight: 700;
      ${forWord ? "text-decoration: underline;" : "display: inline-block; border-bottom: 1.25px solid #000000; padding-bottom: 1.5px; margin-bottom: 2px; line-height: 1.15; text-decoration: none;"}
    }
    @media print {
      body { background: #ffffff; }
      .page-sheet {
        width: 100%;
        min-height: auto;
        margin: 0;
        box-shadow: none;
        padding: ${isMultiPage ? '0' : `${topCmStr}cm 1.8cm 0.8cm 1.8cm`};
      }
      ${isMultiPage ? `.pl-print-only { display: table-header-group; }
      tfoot.pl-print-only { display: table-footer-group; }
      .pl-print-top-spacer { height: ${multiPageRepeatTopCm.toFixed(1)}cm; padding: 0; border: none; }
      .pl-print-bottom-spacer { height: 1.5cm; padding: 0; border: none; }
      .pl-print-frame > tbody > tr > td.pl-print-content { padding: ${multiPageFirstExtraCm.toFixed(1)}cm 1.8cm 0 1.8cm; }` : ''}
      .kop-guide { display: none !important; }
    }
  </style>
</head>
<body${isMultiPage ? ' data-smktel-multipage="true"' : ''}>
  <div class="page-sheet WordSection1">
    ${kopGuideHtml}
    ${bodyWrappedHtml}
  </div>
</body>
</html>`;
}

/**
 * Exact print formatter for SURAT DISPEN SISWA matching the official PDF template:
 * Nomor : ... / Lamp : ... / Hal : Rekomendasi Dispensasi / Izin
 * Kepada Yth. / [Bapak/Ibu Guru Kelas ...] / [Nama Sekolah] / Di tempat
 * Dengan hormat,
 * 1. Dalam rangka mengikuti kegiatan [Nama Kegiatan / Lomba] yang diselenggarakan oleh [Penyelenggara].
 * 2. Berikut rekomendasi dispensasi / izin kepada peserta didik yang mengikuti, dengan data sebagai berikut:
 *    a. Data peserta : Table [No | Nama | NIS | Kelas]
 *    b. Waktu Kegiatan : Table [Hari/Tanggal | Waktu | Tempat]
 * 3. Demikian surat dispensasi ini disampaikan, untuk dapat dipergunakan sebagaimana mestinya. Atas perhatian dan kerjasamanya kami ucapkan terima kasih.
 * Left-aligned signature block ([Kota, Tanggal], [Jabatan], [Nama Lengkap & Gelar], NIP. [...]) set by Petugas Administrasi.
 */
export function buildSuratDispenSiswaPrintHtml({
  surat = {},
  qrSvg: _qrSvg = '',
  kopTopCm = DEFAULT_KOP_SURAT_TOP_CM,
  showKopGuide = false,
  forWord = false,
}) {
  const parsedTopCm = Number(kopTopCm);
  const safeTopCm = Number.isFinite(parsedTopCm)
    ? Math.min(8.0, Math.max(1.0, Math.round(parsedTopCm * 10) / 10))
    : DEFAULT_KOP_SURAT_TOP_CM;
  const topCmStr = safeTopCm.toFixed(1);
  const topCmLabel = topCmStr.replace('.', ',');
  const guideHeightCm = Math.max(0.8, safeTopCm - 1.0).toFixed(1);

  const kota = formatTitleCase(String(surat?.kota_surat || KOP_SEKOLAH.kota).trim()) || KOP_SEKOLAH.kota;
  const tanggalCetak = formatTanggalIndonesia(
    surat?.tgl_penandatanganan || surat?.tgl_surat || new Date().toISOString().slice(0, 10)
  );
  const nomorSurat = String(surat?.nomor_surat || '').trim() || '[Nomor Surat Menunggu ACC Admin]';
  const rawLampiran = String(surat?.lampiran || '').trim();
  const lampiran = !rawLampiran || rawLampiran === '-' ? '-' : formatTitleCase(rawLampiran);
  const perihal =
    formatTitleCase(String(surat?.perihal || '').trim()) || 'Rekomendasi Dispensasi / Izin';
  const rawPenerimaDispen = String(surat?.penerima_tujuan || surat?.ditujukan_kepada || '').trim();
  const penerimaTujuan = rawPenerimaDispen
    ? formatTitleCase(rawPenerimaDispen)
    : '[Bapak/Ibu Guru Kelas ...]';
  const namaSekolah =
    formatTitleCase(String(surat?.nama_sekolah || '').trim()) || 'SMK Telkom Purwokerto';
  const tempatTujuan = formatTempatTujuan(String(surat?.tempat_tujuan || '').trim()) || 'di Tempat';
  const rawKegiatanDispen = String(surat?.nama_kegiatan || '').trim();
  const namaKegiatan = rawKegiatanDispen
    ? formatTitleCase(rawKegiatanDispen)
    : '[Nama Kegiatan / Lomba]';
  const rawPenyelenggara = String(surat?.penyelenggara || '').trim();
  const penyelenggara = rawPenyelenggara ? formatTitleCase(rawPenyelenggara) : '[Penyelenggara]';
  const rawTglMulaiDispen = String(surat?.tgl_kegiatan_mulai || '').trim();
  const rawTglSelesaiDispen = String(surat?.tgl_kegiatan_selesai || '').trim();
  const rawTglKegiatan = String(surat?.tanggal_kegiatan || '').trim();
  const tanggalKegiatan = /^\d{4}-\d{2}-\d{2}$/.test(rawTglMulaiDispen)
    ? formatHariTanggalRentang(rawTglMulaiDispen, rawTglSelesaiDispen)
    : /^\d{4}-\d{2}-\d{2}$/.test(rawTglKegiatan)
    ? formatHariTanggalRentang(rawTglKegiatan, rawTglSelesaiDispen)
    : rawTglKegiatan
    ? formatDateText(rawTglKegiatan)
    : '[Hari, Tanggal Bulan Tahun]';
  const rawWaktuDispen = String(surat?.waktu_kegiatan || '').trim();
  const waktuKegiatan = rawWaktuDispen
    ? formatTimeText(rawWaktuDispen)
    : '[Waktu WIB s.d. Selesai]';
  const rawTempatDispen = String(surat?.tempat_kegiatan || surat?.lokasi_1 || '').trim();
  const tempatKegiatan = rawTempatDispen ? formatTitleCase(rawTempatDispen) : '[Tempat Kegiatan]';
  const rawKetDispen = String(surat?.keterangan_kegiatan || surat?.keterangan_tambahan || '').trim();
  const keteranganKegiatan =
    !rawKetDispen || rawKetDispen === '-'
      ? '-'
      : formatSentenceCase(rawKetDispen, { multiline: false });

  const rawPeserta = Array.isArray(surat?.daftar_peserta) ? surat.daftar_peserta : [];
  const pesertaList = rawPeserta
    .filter(
      (p) => p && (String(p.nama || '').trim() || String(p.nis || '').trim() || String(p.kelas || '').trim())
    )
    .map((p) => ({
      nama: p.nama ? formatPersonName(p.nama) : '-',
      nis: p.nis ? formatIdNumber(p.nis) : '-',
      kelas: p.kelas ? formatKelas(p.kelas) : '-',
    }));
  const normalizedPeserta =
    pesertaList.length > 0
      ? pesertaList
      : [{ nama: '[Nama Peserta 1]', nis: '[NIS]', kelas: '[Kelas]' }];

  const isDenseTable = normalizedPeserta.length > 8;
  const isMultiPage = normalizedPeserta.length >= 15;
  const multiPageRepeatTopCm = Math.min(2.8, safeTopCm);
  const multiPageFirstExtraCm = Math.max(0, Math.round((safeTopCm - multiPageRepeatTopCm) * 10) / 10);
  const penandatangan = resolvePenandatangan(surat);

  const pesertaRowsHtml = normalizedPeserta
    .map(
      (p, idx) => `
      <tr>
        <td style="text-align:center;width:8%;">${idx + 1}</td>
        <td style="width:48%;">${escapeHtml(String(p.nama || '-').trim() || '-')}</td>
        <td style="text-align:center;width:22%;">${escapeHtml(String(p.nis || '-').trim() || '-')}</td>
        <td style="text-align:center;width:22%;">${escapeHtml(String(p.kelas || '-').trim() || '-')}</td>
      </tr>`
    )
    .join('');

  const kopGuideHtml =
    showKopGuide && !forWord
      ? `<div class="kop-guide" aria-hidden="true">
        <span>Area Kop Surat Fisik (${topCmLabel} cm dari tepi atas &middot; otomatis kosong saat dicetak)</span>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="UTF-8" />
  <title>Surat Dispen Siswa — ${escapeHtml(perihal)}</title>
  <style>
    @page { margin: 0; }
    ${forWord ? `@page WordSection1 { size: 21cm 29.7cm; margin: ${topCmStr}cm 1.9cm 1.4cm 1.9cm; } div.WordSection1 { page: WordSection1; }` : ''}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Times New Roman', Times, serif;
      color: #000000;
      background: ${forWord ? '#ffffff' : '#f4f4f5'};
      font-size: ${isDenseTable ? '11.5pt' : '12pt'};
      line-height: ${isDenseTable ? '1.42' : '1.5'};
    }
    .page-sheet {
      position: relative;
      ${forWord ? 'width: 100%; margin: 0; padding: 0;' : `width: 210mm; min-height: 297mm; margin: 12px auto; padding: ${topCmStr}cm 1.9cm 1.4cm 1.9cm; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.08);`}
      background: #ffffff;
    }
    .kop-guide {
      position: absolute;
      top: 0.5cm;
      left: 1.9cm;
      right: 1.9cm;
      height: ${guideHeightCm}cm;
      border: 1.5px dashed #d4d4d8;
      border-radius: 6px;
      background: repeating-linear-gradient(
        -45deg,
        #fafafa,
        #fafafa 6px,
        #f4f4f5 6px,
        #f4f4f5 12px
      );
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 0 12px;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #71717a;
      pointer-events: none;
    }
    .ds-meta {
      width: 100%;
      border-collapse: collapse;
      margin: 0 0 6px;
    }
    .ds-meta td {
      padding: 2px 4px 2px 0;
      vertical-align: top;
      color: #000000;
    }
    .ds-meta td.lbl { width: 88px; }
    .ds-meta td.sep { width: 14px; }
    .ds-recipient {
      margin: 0 0 8px;
      line-height: 1.45;
    }
    .ds-list {
      margin: 4px 0 0;
      padding-left: 22px;
    }
    .ds-list > li {
      margin-bottom: ${isDenseTable ? '6px' : '8px'};
      text-align: justify;
      padding-left: 4px;
    }
    .ds-sub-label {
      margin: ${isDenseTable ? '6px 0 4px' : '8px 0 6px'};
      text-align: left;
    }
    .ds-table {
      width: 100%;
      border-collapse: collapse;
      margin: 0 0 ${isDenseTable ? '8px' : '10px'};
    }
    .ds-table th,
    .ds-table td {
      border: 1px solid #000000;
      padding: ${isDenseTable ? '4px 8px' : '5.5px 10px'};
      font-size: ${isDenseTable ? '11pt' : '11.5pt'};
      color: #000000;
      background: #ffffff;
      vertical-align: middle;
    }
    .ds-table th {
      font-weight: 700;
      text-align: center;
    }
    .ds-table thead { display: table-header-group; }
    .ds-table tr { break-inside: avoid; page-break-inside: avoid; }
    .ds-sig-wrap {
      margin-top: ${isDenseTable ? '18px' : '24px'};
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .ds-ttd-block {
      text-align: left;
      color: #000000;
      line-height: 1.4;
    }
    .ds-ttd-space {
      height: ${isDenseTable ? '68px' : '78px'};
    }
    .ds-ttd-name {
      font-weight: 700;
      ${forWord ? "text-decoration: underline;" : "display: inline-block; border-bottom: 1.25px solid #000000; padding-bottom: 1.5px; margin-bottom: 2px; line-height: 1.15; text-decoration: none;"}
    }
    .ds-print-frame {
      width: 100%;
      border-collapse: collapse;
    }
    .ds-print-frame > tbody > tr > td.ds-print-content {
      padding: 0;
      vertical-align: top;
    }
    .ds-print-only {
      display: none;
    }
    @media print {
      body { background: #ffffff; }
      .page-sheet {
        width: 100%;
        min-height: auto;
        margin: 0;
        box-shadow: none;
        padding: ${isMultiPage ? '0' : `${topCmStr}cm 1.9cm 1.2cm 1.9cm`};
      }
      ${isMultiPage ? `.ds-print-only { display: table-header-group; }
      tfoot.ds-print-only { display: table-footer-group; }
      .ds-print-top-spacer { height: ${multiPageRepeatTopCm.toFixed(1)}cm; padding: 0; border: none; }
      .ds-print-bottom-spacer { height: 1.5cm; padding: 0; border: none; }
      .ds-print-frame > tbody > tr > td.ds-print-content { padding: ${multiPageFirstExtraCm.toFixed(1)}cm 1.9cm 0 1.9cm; }` : ''}
      .kop-guide { display: none !important; }
    }
  </style>
</head>
<body${isMultiPage ? ' data-smktel-multipage="true"' : ''}>
  <div class="page-sheet WordSection1">
    ${kopGuideHtml}
    ${isMultiPage && !forWord ? `<table class="ds-print-frame"><thead class="ds-print-only"><tr><td class="ds-print-top-spacer"></td></tr></thead><tbody><tr><td class="ds-print-content">` : ''}

    <table class="ds-meta">
      <tr>
        <td class="lbl">Nomor</td>
        <td class="sep">:</td>
        <td>${escapeHtml(nomorSurat)}</td>
      </tr>
      <tr>
        <td class="lbl">Lamp</td>
        <td class="sep">:</td>
        <td>${escapeHtml(lampiran)}</td>
      </tr>
      <tr>
        <td class="lbl">Hal</td>
        <td class="sep">:</td>
        <td>${escapeHtml(perihal)}</td>
      </tr>
    </table>

    <div class="ds-recipient">
      <div>Kepada Yth.</div>
      <div>${escapeHtml(penerimaTujuan)}</div>
      <div>${escapeHtml(namaSekolah)}</div>
      <div>${escapeHtml(tempatTujuan)}</div>
    </div>

    <p style="margin:0 0 6px;">Dengan hormat,</p>

    <ol class="ds-list">
      <li>Dalam rangka mengikuti kegiatan ${escapeHtml(namaKegiatan)} yang diselenggarakan oleh ${escapeHtml(penyelenggara)}.</li>
      <li>Untuk itu siswa yang ditunjuk sebagai peserta perlu mengikuti serangkaian persiapan latihan, pembinaan dan pendampingan secara intensif yang berpotensi mengurangi kehadiran siswa di kelas.</li>
      <li>Berikut rekomendasi dispensasi / izin kepada peserta didik yang mengikuti, dengan data sebagai berikut:
        <div class="ds-sub-label">a.&nbsp;&nbsp;Data peserta :</div>
        <table class="ds-table">
          <thead>
            <tr>
              <th style="width:8%;">No</th>
              <th style="width:48%;">Nama</th>
              <th style="width:22%;">NIS</th>
              <th style="width:22%;">Kelas</th>
            </tr>
          </thead>
          <tbody>
            ${pesertaRowsHtml}
          </tbody>
        </table>

        <div class="ds-sub-label">b.&nbsp;&nbsp;Waktu Kegiatan :</div>
        <table class="ds-table">
          <thead>
            <tr>
              <th style="width:26%;">Hari/Tanggal</th>
              <th style="width:22%;">Waktu</th>
              <th style="width:28%;">Tempat</th>
              <th style="width:24%;">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align:center;">${escapeHtml(tanggalKegiatan)}</td>
              <td style="text-align:center;">${escapeHtml(waktuKegiatan)}</td>
              <td>${escapeHtml(tempatKegiatan)}</td>
              <td>${escapeHtml(keteranganKegiatan)}</td>
            </tr>
          </tbody>
        </table>
      </li>
      <li>Demikian surat dispensasi ini disampaikan, untuk dapat dipergunakan sebagaimana mestinya. Atas perhatian dan kerjasamanya kami ucapkan terima kasih.</li>
    </ol>

    <div class="ds-sig-wrap">
      <div class="ds-ttd-block">
        <div>${escapeHtml(kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div>${escapeHtml(penandatangan.jabatan)}</div>
        <div class="ds-ttd-space"></div>
        <div class="ds-ttd-name">${escapeHtml(penandatangan.nama)}</div>
        <div>NIP. ${escapeHtml(penandatangan.nip)}</div>
      </div>
    </div>
    ${isMultiPage && !forWord ? `</td></tr></tbody><tfoot class="ds-print-only"><tr><td class="ds-print-bottom-spacer"></td></tr></tfoot></table>` : ''}
  </div>
</body>
</html>`;
}

/**
 * Ekstrak pasangan key/label -> value dari ticket.detail_isian (JSON array atau array)
 * agar semua template Permintaan Surat dapat membaca data isian formulir secara otomatis.
 */
function extractDetailFieldMap(record = {}) {
  const byKey = {};
  const byLabel = {};
  let rawList = [];
  if (Array.isArray(record?.detail_isian)) {
    rawList = record.detail_isian;
  } else if (typeof record?.detail_isian === 'string' && record.detail_isian.trim()) {
    try {
      const parsed = JSON.parse(record.detail_isian);
      if (Array.isArray(parsed)) rawList = parsed;
    } catch {
      // ignore non-JSON
    }
  }
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const val = String(item.value || '').trim();
    if (!val) continue;
    if (item.key) {
      byKey[String(item.key).trim().toLowerCase()] = val;
    }
    if (item.label) {
      byLabel[String(item.label).trim().toLowerCase()] = val;
    }
  }
  return { byKey, byLabel };
}

function pickTicketField(record, detailMap, keys = [], labelPatterns = []) {
  for (const k of keys) {
    const direct = String(record?.[k] || '').trim();
    if (direct) return direct;
    const fromKey = detailMap.byKey[String(k).toLowerCase()];
    if (fromKey) return fromKey;
  }
  for (const pat of labelPatterns) {
    const target = String(pat).toLowerCase();
    for (const [lbl, val] of Object.entries(detailMap.byLabel)) {
      if (lbl.includes(target)) return val;
    }
  }
  return '';
}

/**
 * Exact print formatter for SURAT KETERANGAN TIDAK ADA UN / SKHUN matching the official PDF template:
 * Centered SURAT KETERANGAN + Nomor : ...
 * Yang bertanda tangan di bawah ini : Nama (bold) / NIP / Jabatan
 * Dengan ini menerangkan bahwa : Nama / Tempat, Tanggal Lahir / NIS / NISN / Program Keahlian / Kompetensi Keahlian
 * Poin 1, 2, 3 + kalimat penutup + blok TTD kanan bawah.
 */
export function buildSuratTidakAdaUnPrintHtml({
  surat = {},
  qrSvg: _qrSvg = '',
  kopTopCm = DEFAULT_KOP_SURAT_TOP_CM,
  showKopGuide = false,
  forWord = false,
}) {
  const parsedTopCm = Number(kopTopCm);
  const safeTopCm = Number.isFinite(parsedTopCm)
    ? Math.min(8.0, Math.max(1.0, Math.round(parsedTopCm * 10) / 10))
    : DEFAULT_KOP_SURAT_TOP_CM;
  const topCmStr = safeTopCm.toFixed(1);
  const topCmLabel = topCmStr.replace('.', ',');
  const guideHeightCm = Math.max(0.8, safeTopCm - 1.0).toFixed(1);

  const detailMap = extractDetailFieldMap(surat);
  const kota = formatTitleCase(String(surat?.kota_surat || KOP_SEKOLAH.kota).trim()) || KOP_SEKOLAH.kota;
  const tanggalCetak = formatTanggalIndonesia(
    surat?.tgl_penandatanganan || surat?.tgl_surat || new Date().toISOString().slice(0, 10)
  );
  const nomorSurat =
    String(surat?.nomor_registrasi || surat?.nomor_surat || '').trim() ||
    '[Nomor Surat Menunggu ACC Admin]';

  const rawNamaSiswa = pickTicketField(
    surat,
    detailMap,
    ['nama', 'nama_peserta_didik', 'nama_pengirim'],
    ['nama peserta didik', 'nama lengkap']
  );
  const namaSiswa = rawNamaSiswa ? formatPersonName(rawNamaSiswa) : '[Nama Peserta Didik]';
  const rawTtl = pickTicketField(
    surat,
    detailMap,
    ['tempat_tanggal_lahir', 'ttl'],
    ['tempat, tanggal lahir', 'tempat tanggal lahir']
  );
  const ttl = rawTtl ? formatDateText(rawTtl) : '[Tempat, Tanggal Bulan Tahun]';
  const rawNisNisn = pickTicketField(surat, detailMap, ['nis_nisn', 'nis'], ['nis / nisn', 'nis/nisn', 'nis']);
  const nisNisn = rawNisNisn ? formatIdNumber(rawNisNisn) : '[NIS] / [NISN]';
  const rawProgramKeahlian = pickTicketField(surat, detailMap, ['program_keahlian'], ['program keahlian']);
  const programKeahlian = rawProgramKeahlian ? formatTitleCase(rawProgramKeahlian) : '[Program Keahlian]';
  const rawKompetensiKeahlian = pickTicketField(
    surat,
    detailMap,
    ['kompetensi_keahlian'],
    ['kompetensi keahlian']
  );
  const kompetensiKeahlian = rawKompetensiKeahlian
    ? formatTitleCase(rawKompetensiKeahlian)
    : '[Kompetensi Keahlian]';
  const rawSekolahUn = pickTicketField(surat, detailMap, ['nama_sekolah'], ['nama sekolah']);
  const namaSekolah = rawSekolahUn ? formatTitleCase(rawSekolahUn) : 'SMK Telkom Purwokerto';
  const tahunAjaran =
    pickTicketField(surat, detailMap, ['tahun_ajaran', 'tahun_lulus'], ['tahun ajaran', 'tahun lulus']) ||
    '[Tahun Ajaran]';
  const nomorIjazah =
    pickTicketField(surat, detailMap, ['nomor_ijazah'], ['nomor ijazah']) ||
    '[Nomor Ijazah]';
  const rawTglIjazah = pickTicketField(surat, detailMap, ['tanggal_ijazah'], ['tanggal ijazah']);
  const tanggalIjazah = /^\d{4}-\d{2}-\d{2}$/.test(rawTglIjazah)
    ? formatTanggalIndonesia(rawTglIjazah)
    : rawTglIjazah
    ? formatDateText(rawTglIjazah)
    : '[Tanggal Ijazah]';

  const penandatangan = resolvePenandatangan(surat);

  const kopGuideHtml =
    showKopGuide && !forWord
      ? `<div class="kop-guide" aria-hidden="true">
        <span>Area Kop Surat Fisik (${topCmLabel} cm dari tepi atas &middot; otomatis kosong saat dicetak)</span>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="UTF-8" />
  <title>Surat Keterangan Tidak Ada UN / SKHUN — ${escapeHtml(namaSiswa)}</title>
  <style>
    @page { margin: 0; }
    ${forWord ? `@page WordSection1 { size: 21cm 29.7cm; margin: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; } div.WordSection1 { page: WordSection1; }` : ''}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Times New Roman', Times, serif;
      color: #000000;
      background: ${forWord ? '#ffffff' : '#f4f4f5'};
      font-size: 12pt;
      line-height: 1.55;
    }
    .page-sheet {
      position: relative;
      ${forWord ? 'width: 100%; margin: 0; padding: 0;' : `width: 210mm; min-height: 297mm; margin: 12px auto; padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.08);`}
      background: #ffffff;
    }
    .kop-guide {
      position: absolute;
      top: 0.5cm;
      left: 2.0cm;
      right: 2.0cm;
      height: ${guideHeightCm}cm;
      border: 1.5px dashed #d4d4d8;
      border-radius: 6px;
      background: repeating-linear-gradient(
        -45deg,
        #fafafa,
        #fafafa 6px,
        #f4f4f5 6px,
        #f4f4f5 12px
      );
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 0 12px;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #71717a;
      pointer-events: none;
    }
    .sk-title {
      text-align: center;
      margin: 0 0 16px;
    }
    .sk-title h1 {
      font-size: 14pt;
      font-weight: 700;
      margin: 0;
      text-transform: uppercase;
      text-decoration: underline;
      letter-spacing: 0.02em;
    }
    .sk-title p {
      font-size: 12pt;
      margin: 4px 0 0;
      color: #000000;
    }
    .sk-lead {
      margin: 0 0 6px;
    }
    .sk-kv {
      width: calc(100% - 28px);
      border-collapse: collapse;
      margin: 0 0 10px 28px;
    }
    .sk-kv td {
      padding: 2px 4px 2px 0;
      vertical-align: top;
      color: #000000;
    }
    .sk-kv td.lbl { width: 175px; }
    .sk-kv td.sep { width: 14px; }
    .sk-list {
      margin: 6px 0 8px;
      padding-left: 22px;
    }
    .sk-list > li {
      margin-bottom: 6px;
      text-align: justify;
      padding-left: 4px;
    }
    .sk-closing {
      margin: 4px 0 0;
      text-align: justify;
    }
    .sk-sig-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 26px;
      page-break-inside: avoid;
    }
    .sk-ttd-block {
      width: 44%;
      min-width: 230px;
      text-align: left;
      color: #000000;
      line-height: 1.45;
    }
    .sk-ttd-space {
      height: 64px;
    }
    .sk-ttd-name {
      font-weight: 700;
      ${forWord ? "text-decoration: underline;" : "display: inline-block; border-bottom: 1.25px solid #000000; padding-bottom: 1.5px; margin-bottom: 2px; line-height: 1.15; text-decoration: none;"}
    }
    @media print {
      body { background: #ffffff; }
      .page-sheet {
        width: 100%;
        min-height: auto;
        margin: 0;
        box-shadow: none;
        padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm;
      }
      .kop-guide { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="page-sheet WordSection1">
    ${kopGuideHtml}

    <div class="sk-title">
      <h1>SURAT KETERANGAN</h1>
      <p>Nomor : ${escapeHtml(nomorSurat)}</p>
    </div>

    <p class="sk-lead">Yang bertanda tangan di bawah ini :</p>
    <table class="sk-kv">
      <tr>
        <td class="lbl">Nama</td>
        <td class="sep">:</td>
        <td><strong>${escapeHtml(penandatangan.nama)}</strong></td>
      </tr>
      <tr>
        <td class="lbl">NIP</td>
        <td class="sep">:</td>
        <td>${escapeHtml(penandatangan.nip)}</td>
      </tr>
      <tr>
        <td class="lbl">Jabatan</td>
        <td class="sep">:</td>
        <td>${escapeHtml(penandatangan.jabatan)}</td>
      </tr>
    </table>

    <p class="sk-lead">Dengan ini menerangkan bahwa :</p>
    <table class="sk-kv">
      <tr>
        <td class="lbl">Nama</td>
        <td class="sep">:</td>
        <td>${escapeHtml(namaSiswa)}</td>
      </tr>
      <tr>
        <td class="lbl">Tempat, Tanggal Lahir</td>
        <td class="sep">:</td>
        <td>${escapeHtml(ttl)}</td>
      </tr>
      <tr>
        <td class="lbl">NIS / NISN</td>
        <td class="sep">:</td>
        <td>${escapeHtml(nisNisn)}</td>
      </tr>
      <tr>
        <td class="lbl">Program Keahlian</td>
        <td class="sep">:</td>
        <td>${escapeHtml(programKeahlian)}</td>
      </tr>
      <tr>
        <td class="lbl">Kompetensi Keahlian</td>
        <td class="sep">:</td>
        <td>${escapeHtml(kompetensiKeahlian)}</td>
      </tr>
    </table>

    <ol class="sk-list">
      <li>Yang bersangkutan adalah benar-benar Peserta Didik ${escapeHtml(namaSekolah)} yang dinyatakan <strong>LULUS</strong> pada Tahun Ajaran ${escapeHtml(tahunAjaran)} dengan Nomor Ijazah ${escapeHtml(nomorIjazah)} tanggal ${escapeHtml(tanggalIjazah)}.</li>
      <li>Bahwa pada Tahun Ajaran ${escapeHtml(tahunAjaran)} tidak ada pelaksanaan Ujian Nasional sehingga tidak diterbitkan Surat Keterangan Hasil Ujian Nasional (SKHUN).</li>
      <li>Surat Keterangan ini dibuat dengan sesungguhnya untuk dapat dipergunakan sebagaimana mestinya.</li>
    </ol>

    <p class="sk-closing">Demikian Surat Keterangan ini dibuat untuk digunakan sebagaimana mestinya.</p>

    <div class="sk-sig-wrap">
      <div class="sk-ttd-block">
        <div>${escapeHtml(kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div>${escapeHtml(penandatangan.jabatan)},</div>
        <div class="sk-ttd-space"></div>
        <div class="sk-ttd-name">${escapeHtml(penandatangan.nama)}</div>
        <div>NIP. ${escapeHtml(penandatangan.nip)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Shared exact print formatter untuk SURAT KETERANGAN MAHASISWA:
 * - variant === 'observasi'  -> Surat Mahasiswa Observasi ("melakukan [Nama Kegiatan] bertempat di [Nama Sekolah], pada :")
 * - variant === 'penelitian' -> Mahasiswa Penelitian ("melakukan Penelitian/ Riset Individu bertempat di [Nama Sekolah], pada :")
 * Keduanya mengikuti format resmi A4 kop fisik, Times New Roman, perataan rapi (tidak pecah titik dua),
 * tanda tangan kanan bawah dinamis Petugas Administrasi, cetak PDF & unduh Word (.doc).
 */
function buildSuratKeteranganMahasiswaPrintHtml({
  surat = {},
  variant = 'observasi',
  kopTopCm = DEFAULT_KOP_SURAT_TOP_CM,
  showKopGuide = false,
  forWord = false,
}) {
  const isPenelitian = variant === 'penelitian';
  const parsedTopCm = Number(kopTopCm);
  const safeTopCm = Number.isFinite(parsedTopCm)
    ? Math.min(8.0, Math.max(1.0, Math.round(parsedTopCm * 10) / 10))
    : DEFAULT_KOP_SURAT_TOP_CM;
  const topCmStr = safeTopCm.toFixed(1);
  const topCmLabel = topCmStr.replace('.', ',');
  const guideHeightCm = Math.max(0.8, safeTopCm - 1.0).toFixed(1);

  const detailMap = extractDetailFieldMap(surat);
  const kota = String(surat?.kota_surat || KOP_SEKOLAH.kota).trim() || KOP_SEKOLAH.kota;
  const tanggalCetak = formatTanggalIndonesia(
    surat?.tgl_penandatanganan || surat?.tgl_surat || new Date().toISOString().slice(0, 10)
  );
  const nomorSurat =
    String(surat?.nomor_registrasi || surat?.nomor_surat || '').trim() ||
    '[Nomor Surat Menunggu ACC Admin]';

  const rawNamaMhs = pickTicketField(
    surat,
    detailMap,
    ['nama', 'nama_pengirim'],
    ['nama mahasiswa', 'nama lengkap']
  );
  const namaMahasiswa = rawNamaMhs
    ? formatPersonName(rawNamaMhs)
    : isPenelitian
    ? '[Nama Mahasiswa / Peneliti]'
    : '[Nama Mahasiswa / Peserta]';
  const rawLembaga = pickTicketField(
    surat,
    detailMap,
    ['lembaga', 'universitas', 'instansi'],
    ['lembaga', 'universitas', 'perguruan tinggi']
  );
  const lembaga = rawLembaga ? formatTitleCase(rawLembaga) : '[Nama Lembaga / Universitas]';
  const rawNimSemester = pickTicketField(
    surat,
    detailMap,
    ['nim_semester', 'nim'],
    ['nim / semester', 'nim/semester', 'nim']
  );
  const nimSemester = rawNimSemester ? formatIdNumber(rawNimSemester) : '[NIM] / [Semester]';
  const rawFakultasProdi = pickTicketField(
    surat,
    detailMap,
    ['fakultas_prodi'],
    ['fakultas / prodi', 'fakultas/prodi', 'fakultas']
  );
  const fakultasProdi = rawFakultasProdi
    ? formatTitleCase(rawFakultasProdi)
    : '[Fakultas] / [Program Studi]';
  const tahunAkademik =
    pickTicketField(surat, detailMap, ['tahun_akademik'], ['tahun akademik']) ||
    '[Tahun Akademik]';
  const rawSekolahMhs = pickTicketField(surat, detailMap, ['nama_sekolah'], ['nama sekolah']);
  const namaSekolah = rawSekolahMhs ? formatTitleCase(rawSekolahMhs) : 'SMK Telkom Purwokerto';
  const rawKegiatanMhs = pickTicketField(surat, detailMap, ['nama_kegiatan'], ['nama kegiatan']);
  const namaKegiatan = rawKegiatanMhs ? formatTitleCase(rawKegiatanMhs) : 'Observasi Pendahuluan';
  const rawHariTanggal = pickTicketField(
    surat,
    detailMap,
    ['hari_tanggal', 'tanggal_kegiatan'],
    ['hari / tanggal', 'hari/ tanggal', 'hari/tanggal', 'tanggal kegiatan']
  );
  const hariTanggal = /^\d{4}-\d{2}-\d{2}$/.test(rawHariTanggal)
    ? formatHariTanggalIndonesia(rawHariTanggal)
    : rawHariTanggal
    ? formatDateText(rawHariTanggal)
    : '[Hari / Tanggal Kegiatan]';
  const rawNarasumber = pickTicketField(surat, detailMap, ['narasumber'], ['narasumber']);
  const narasumber = rawNarasumber ? formatPersonName(rawNarasumber) : '[Nama Narasumber]';
  const rawMapelDiampu = pickTicketField(
    surat,
    detailMap,
    ['mapel_diampu'],
    ['mapel yang diampu', 'mata pelajaran']
  );
  const mapelDiampu = rawMapelDiampu
    ? formatTitleCase(rawMapelDiampu)
    : '[Mata Pelajaran yang Diampu]';

  const penandatangan = resolvePenandatangan(surat);

  const kegiatanSentence = isPenelitian
    ? `Yang bersangkutan telah selesai melakukan Penelitian/ Riset Individu bertempat di ${escapeHtml(namaSekolah)}, pada&nbsp;:`
    : `Yang bersangkutan telah selesai melakukan ${escapeHtml(namaKegiatan)} bertempat di ${escapeHtml(namaSekolah)}, pada&nbsp;:`;

  const docTitle = isPenelitian
    ? `Surat Keterangan Mahasiswa Penelitian — ${namaMahasiswa}`
    : `Surat Keterangan Mahasiswa Observasi — ${namaMahasiswa}`;

  const kopGuideHtml =
    showKopGuide && !forWord
      ? `<div class="kop-guide" aria-hidden="true">
        <span>Area Kop Surat Fisik (${topCmLabel} cm dari tepi atas &middot; otomatis kosong saat dicetak)</span>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page { margin: 0; }
    ${forWord ? `@page WordSection1 { size: 21cm 29.7cm; margin: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; } div.WordSection1 { page: WordSection1; }` : ''}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Times New Roman', Times, serif;
      color: #000000;
      background: ${forWord ? '#ffffff' : '#f4f4f5'};
      font-size: 12pt;
      line-height: 1.5;
    }
    .page-sheet {
      position: relative;
      ${forWord ? 'width: 100%; margin: 0; padding: 0;' : `width: 210mm; min-height: 297mm; margin: 12px auto; padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.08);`}
      background: #ffffff;
    }
    .kop-guide {
      position: absolute;
      top: 0.5cm;
      left: 2.0cm;
      right: 2.0cm;
      height: ${guideHeightCm}cm;
      border: 1.5px dashed #d4d4d8;
      border-radius: 6px;
      background: repeating-linear-gradient(
        -45deg,
        #fafafa,
        #fafafa 6px,
        #f4f4f5 6px,
        #f4f4f5 12px
      );
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 0 12px;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #71717a;
      pointer-events: none;
    }
    .mhs-title {
      text-align: center;
      margin: 0 0 16px;
    }
    .mhs-title h1 {
      font-size: 14pt;
      font-weight: 700;
      margin: 0;
      text-transform: uppercase;
      text-decoration: underline;
      letter-spacing: 0.02em;
    }
    .mhs-title p {
      font-size: 12pt;
      margin: 4px 0 0;
      color: #000000;
    }
    .mhs-lead {
      margin: 0 0 10px;
      text-align: justify;
    }
    .mhs-kv {
      width: calc(100% - 28px);
      border-collapse: collapse;
      margin: 0 0 12px 28px;
    }
    .mhs-kv td {
      padding: 2.5px 4px 2.5px 0;
      vertical-align: top;
      color: #000000;
    }
    .mhs-kv td.lbl { width: 170px; }
    .mhs-kv td.sep { width: 14px; }
    .mhs-closing {
      margin: 6px 0 0;
      text-align: justify;
    }
    .mhs-sig-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 30px;
      page-break-inside: avoid;
    }
    .mhs-ttd-block {
      width: 44%;
      min-width: 230px;
      text-align: left;
      color: #000000;
      line-height: 1.45;
    }
    .mhs-ttd-space {
      height: 68px;
    }
    .mhs-ttd-name {
      font-weight: 700;
      ${forWord ? "text-decoration: underline;" : "display: inline-block; border-bottom: 1.25px solid #000000; padding-bottom: 1.5px; margin-bottom: 2px; line-height: 1.15; text-decoration: none;"}
    }
    @media print {
      body { background: #ffffff; }
      .page-sheet {
        width: 100%;
        min-height: auto;
        margin: 0;
        box-shadow: none;
        padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm;
      }
      .kop-guide { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="page-sheet WordSection1">
    ${kopGuideHtml}

    <div class="mhs-title">
      <h1>SURAT KETERANGAN</h1>
      <p>Nomor : ${escapeHtml(nomorSurat)}</p>
    </div>

    <p class="mhs-lead">
      Yang bertanda tangan di bawah ini ${escapeHtml(penandatangan.jabatan)} ${escapeHtml(namaSekolah)}, dengan ini menerangkan bahwa&nbsp;:
    </p>

    <table class="mhs-kv">
      <tr>
        <td class="lbl">Nama</td>
        <td class="sep">:</td>
        <td>${escapeHtml(namaMahasiswa)}</td>
      </tr>
      <tr>
        <td class="lbl">Lembaga</td>
        <td class="sep">:</td>
        <td>${escapeHtml(lembaga)}</td>
      </tr>
      <tr>
        <td class="lbl">NIM / Semester</td>
        <td class="sep">:</td>
        <td>${escapeHtml(nimSemester)}</td>
      </tr>
      <tr>
        <td class="lbl">Fakultas / Prodi</td>
        <td class="sep">:</td>
        <td>${escapeHtml(fakultasProdi)}</td>
      </tr>
      <tr>
        <td class="lbl">Tahun Akademik</td>
        <td class="sep">:</td>
        <td>${escapeHtml(tahunAkademik)}</td>
      </tr>
    </table>

    <p class="mhs-lead">${kegiatanSentence}</p>

    <table class="mhs-kv">
      <tr>
        <td class="lbl">Hari/ Tanggal</td>
        <td class="sep">:</td>
        <td>${escapeHtml(hariTanggal)}</td>
      </tr>
      <tr>
        <td class="lbl">Narasumber</td>
        <td class="sep">:</td>
        <td>${escapeHtml(narasumber)}</td>
      </tr>
      <tr>
        <td class="lbl">Mapel yang diampu</td>
        <td class="sep">:</td>
        <td>${escapeHtml(mapelDiampu)}</td>
      </tr>
    </table>

    <p class="mhs-closing">Demikian Surat Keterangan ini dibuat untuk digunakan sebagaimana mestinya.</p>

    <div class="mhs-sig-wrap">
      <div class="mhs-ttd-block">
        <div>${escapeHtml(kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div>${escapeHtml(penandatangan.jabatan)},</div>
        <div class="mhs-ttd-space"></div>
        <div class="mhs-ttd-name">${escapeHtml(penandatangan.nama)}</div>
        <div>NIP. ${escapeHtml(penandatangan.nip)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function buildSuratMahasiswaObservasiPrintHtml(options = {}) {
  return buildSuratKeteranganMahasiswaPrintHtml({ ...options, variant: 'observasi' });
}

export function buildSuratMahasiswaPenelitianPrintHtml(options = {}) {
  return buildSuratKeteranganMahasiswaPrintHtml({ ...options, variant: 'penelitian' });
}

function resolveSkkbPhotoSrc(surat = {}) {
  if (surat?.foto_data_url && String(surat.foto_data_url).startsWith('data:image/')) {
    return String(surat.foto_data_url);
  }
  const url = String(surat?.berkas_url || '').trim();
  if (!url) return '';
  const tipe = String(surat?.berkas_tipe || '').toLowerCase();
  const nama = String(surat?.berkas_nama || '').toLowerCase();
  const isImage =
    tipe.startsWith('image/') ||
    url.startsWith('data:image/') ||
    /\.(jpe?g|png|webp)(\?.*)?$/i.test(nama) ||
    /\.(jpe?g|png|webp)(\?.*)?$/i.test(url);
  if (!isImage) return '';
  return url;
}

/**
 * Template Resmi "Surat Keterangan Berkelakuan Baik (SKKB) Tel-U"
 * Mengikuti format resmi lulusan SMK Telkom Purwokerto untuk pendaftaran Telkom University.
 */
export function buildSuratSkkbTeluPrintHtml({
  surat = {},
  qrSvg: _qrSvg = '',
  kopTopCm = DEFAULT_KOP_SURAT_TOP_CM,
  showKopGuide = false,
  forWord = false,
} = {}) {
  const parsedTopCm = Number(kopTopCm);
  const safeTopCm = Number.isFinite(parsedTopCm)
    ? Math.min(8.0, Math.max(1.0, Math.round(parsedTopCm * 10) / 10))
    : DEFAULT_KOP_SURAT_TOP_CM;
  const topCmStr = safeTopCm.toFixed(1);
  const topCmLabel = topCmStr.replace('.', ',');
  const guideHeightCm = Math.max(0.8, safeTopCm - 1.0).toFixed(1);

  const detailMap = extractDetailFieldMap(surat);
  const kota = formatTitleCase(String(surat?.kota_surat || KOP_SEKOLAH.kota).trim()) || KOP_SEKOLAH.kota;
  const tanggalCetak = formatTanggalIndonesia(
    surat?.tgl_penandatanganan || surat?.tgl_surat || new Date().toISOString().slice(0, 10)
  );
  const nomorSurat =
    String(surat?.nomor_registrasi || surat?.nomor_surat || '').trim() ||
    '[Nomor Surat Menunggu ACC Admin]';

  const rawNama = pickTicketField(surat, detailMap, ['nama', 'nama_pengirim'], ['nama peserta didik', 'nama lengkap']);
  const namaSiswa = rawNama ? formatPersonName(rawNama) : '[Nama Peserta Didik]';
  const rawTtl = pickTicketField(surat, detailMap, ['tempat_tanggal_lahir', 'ttl'], ['tempat, tanggal lahir', 'tempat tanggal lahir']);
  const ttl = rawTtl ? formatDateText(rawTtl) : '[Tempat, Tanggal Bulan Tahun]';
  const rawOrtu = pickTicketField(surat, detailMap, ['nama_orang_tua', 'nama_ortu'], ['nama orang tua']);
  const namaOrtu = rawOrtu ? formatPersonName(rawOrtu) : '[Nama Orang Tua]';
  const rawNisNisn = pickTicketField(surat, detailMap, ['nis_nisn', 'nis'], ['nis / nisn', 'nis/nisn', 'nis']);
  const nisNisn = rawNisNisn ? formatIdNumber(rawNisNisn) : '[NIS] / [NISN]';
  const rawKelasProgram = pickTicketField(
    surat,
    detailMap,
    ['kelas_program', 'kelas'],
    ['kelas / program keahlian', 'kelas/program keahlian', 'kelas']
  );
  const kelasProgram = rawKelasProgram ? formatTitleCase(rawKelasProgram) : '[Kelas] / [Program Keahlian]';
  const rawAlamat = pickTicketField(surat, detailMap, ['alamat'], ['alamat lengkap', 'alamat']);
  const alamat = rawAlamat ? formatTitleCase(rawAlamat) : '[Alamat Lengkap]';
  const rawSekolah = pickTicketField(surat, detailMap, ['nama_sekolah'], ['nama sekolah']);
  const namaSekolah = rawSekolah ? formatTitleCase(rawSekolah) : 'SMK Telkom Purwokerto';
  const npsn = pickTicketField(surat, detailMap, ['npsn'], ['npsn sekolah', 'npsn']) || '20301902';
  const tahunPelajaran =
    pickTicketField(surat, detailMap, ['tahun_pelajaran', 'tahun_ajaran', 'tahun_lulus'], ['tahun pelajaran', 'tahun ajaran']) ||
    '[Tahun Pelajaran]';
  const rawKeperluan = pickTicketField(surat, detailMap, ['keperluan'], ['keperluan surat', 'keperluan']);
  const cleanedRawKeperluan = rawKeperluan
    ? String(rawKeperluan).replace(/\s*telkom\s+university\b/gi, '').trim()
    : '';
  const keperluan = cleanedRawKeperluan ? formatTitleCase(cleanedRawKeperluan) : 'Calon Mahasiswa Baru';

  const penandatangan = resolvePenandatangan(surat);

  const kopGuideHtml =
    showKopGuide && !forWord
      ? `<div class="kop-guide" aria-hidden="true">
        <span>Area Kop Surat Fisik (${topCmLabel} cm dari tepi atas &middot; otomatis kosong saat dicetak)</span>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(`Surat SKKB Tel-U — ${namaSiswa}`)}</title>
  <style>
    @page { margin: 0; }
    ${forWord ? `@page WordSection1 { size: 21cm 29.7cm; margin: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; } div.WordSection1 { page: WordSection1; }` : ''}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Times New Roman', Times, serif;
      color: #000000;
      background: ${forWord ? '#ffffff' : '#f4f4f5'};
      font-size: 12pt;
      line-height: 1.48;
    }
    .page-sheet {
      position: relative;
      ${forWord ? 'width: 100%; margin: 0; padding: 0;' : `width: 210mm; min-height: 297mm; margin: 12px auto; padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.08);`}
      background: #ffffff;
    }
    .kop-guide {
      position: absolute;
      top: 0.5cm;
      left: 2.0cm;
      right: 2.0cm;
      height: ${guideHeightCm}cm;
      border: 1.5px dashed #d4d4d8;
      border-radius: 6px;
      background: repeating-linear-gradient(-45deg, #fafafa, #fafafa 6px, #f4f4f5 6px, #f4f4f5 12px);
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 0 12px;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #71717a;
      pointer-events: none;
    }
    .skkb-title { text-align: center; margin: 0 0 14px; }
    .skkb-title h1 {
      font-size: 14pt;
      font-weight: 700;
      margin: 0;
      text-transform: uppercase;
      text-decoration: underline;
      letter-spacing: 0.02em;
    }
    .skkb-title p { font-size: 12pt; margin: 4px 0 0; }
    .skkb-lead { margin: 0 0 6px; text-align: justify; }
    .skkb-kv { width: calc(100% - 26px); border-collapse: collapse; margin: 0 0 8px 26px; }
    .skkb-kv td { padding: 2px 4px 2px 0; vertical-align: top; }
    .skkb-kv td.lbl { width: 195px; }
    .skkb-kv td.sep { width: 14px; }
    .skkb-dash-list { margin: 6px 0 10px 26px; padding: 0; list-style: none; }
    .skkb-dash-list li { display: flex; gap: 10px; margin-bottom: 4px; text-align: justify; }
    .skkb-dash-list .dash { flex: 0 0 auto; }
    .skkb-sig-wrap { display: flex; justify-content: flex-end; margin-top: 26px; page-break-inside: avoid; }
    .skkb-ttd-block { width: 44%; min-width: 230px; text-align: left; line-height: 1.45; }
    .skkb-ttd-space { height: 64px; }
    .skkb-ttd-name { font-weight: 700; ${forWord ? "text-decoration: underline;" : "display: inline-block; border-bottom: 1.25px solid #000000; padding-bottom: 1.5px; margin-bottom: 2px; line-height: 1.15; text-decoration: none;"} }
    @media print {
      body { background: #ffffff; }
      .page-sheet { width: 100%; min-height: auto; margin: 0; box-shadow: none; padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; }
      .kop-guide { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="page-sheet WordSection1">
    ${kopGuideHtml}

    <div class="skkb-title">
      <h1>SURAT KETERANGAN</h1>
      <p>Nomor : ${escapeHtml(nomorSurat)}</p>
    </div>

    <p class="skkb-lead">Yang bertanda tangan di bawah ini&nbsp;:</p>
    <table class="skkb-kv">
      <tr><td class="lbl">Nama</td><td class="sep">:</td><td>${escapeHtml(penandatangan.nama)}</td></tr>
      <tr><td class="lbl">NIP</td><td class="sep">:</td><td>${escapeHtml(penandatangan.nip)}</td></tr>
      <tr><td class="lbl">Jabatan</td><td class="sep">:</td><td>${escapeHtml(penandatangan.jabatan)}</td></tr>
      <tr><td class="lbl">NPSN</td><td class="sep">:</td><td>${escapeHtml(npsn)}</td></tr>
    </table>

    <p class="skkb-lead">Dengan ini menerangkan bahwa:</p>
    <table class="skkb-kv">
      <tr><td class="lbl">Nama</td><td class="sep">:</td><td>${escapeHtml(namaSiswa)}</td></tr>
      <tr><td class="lbl">Tempat, Tanggal Lahir</td><td class="sep">:</td><td>${escapeHtml(ttl)}</td></tr>
      <tr><td class="lbl">Nama Orang Tua</td><td class="sep">:</td><td>${escapeHtml(namaOrtu)}</td></tr>
      <tr><td class="lbl">NIS/ NISN</td><td class="sep">:</td><td>${escapeHtml(nisNisn)}</td></tr>
      <tr><td class="lbl">Kelas / Program Keahlian</td><td class="sep">:</td><td>${escapeHtml(kelasProgram)}</td></tr>
      <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(alamat)}</td></tr>
    </table>

    <p class="skkb-lead">
      adalah benar-benar Peserta Didik ${escapeHtml(namaSekolah)} yang telah Lulus pada Tahun Pelajaran ${escapeHtml(tahunPelajaran)} dan berdasarkan pengamatan kami, Peserta Didik tersebut&nbsp;:
    </p>

    <ul class="skkb-dash-list">
      <li><span class="dash">-</span><span><strong>Berkelakuan baik selama berada di lingkungan ${escapeHtml(namaSekolah)}.</strong></span></li>
      <li><span class="dash">-</span><span>Tidak terlibat perkelahian, pengedaran dan pemakaian narkoba serta obat-obatan terlarang di lingkungan ${escapeHtml(namaSekolah)}.</span></li>
    </ul>

    <p class="skkb-lead">
      Demikian Surat Keterangan ini dibuat guna melengkapi berkas persyaratan ${escapeHtml(keperluan)} untuk dipergunakan sebagaimana mestinya.
    </p>

    <div class="skkb-sig-wrap">
      <div class="skkb-ttd-block">
        <div>${escapeHtml(kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div>${escapeHtml(penandatangan.jabatan)},</div>
        <div class="skkb-ttd-space"></div>
        <div class="skkb-ttd-name">${escapeHtml(penandatangan.nama)}</div>
        <div>NIP : ${escapeHtml(penandatangan.nip)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Template Resmi "Surat Keterangan Berkelakuan Baik (SKKB) UTBK"
 * Mengikuti format resmi siswa aktif SMK Telkom Purwokerto lengkap dengan kotak Pas Foto 4x6.
 */
export function buildSuratSkkbUtbkPrintHtml({
  surat = {},
  qrSvg: _qrSvg = '',
  kopTopCm = DEFAULT_KOP_SURAT_TOP_CM,
  showKopGuide = false,
  forWord = false,
} = {}) {
  const parsedTopCm = Number(kopTopCm);
  const safeTopCm = Number.isFinite(parsedTopCm)
    ? Math.min(8.0, Math.max(1.0, Math.round(parsedTopCm * 10) / 10))
    : DEFAULT_KOP_SURAT_TOP_CM;
  const topCmStr = safeTopCm.toFixed(1);
  const topCmLabel = topCmStr.replace('.', ',');
  const guideHeightCm = Math.max(0.8, safeTopCm - 1.0).toFixed(1);

  const detailMap = extractDetailFieldMap(surat);
  const kota = formatTitleCase(String(surat?.kota_surat || KOP_SEKOLAH.kota).trim()) || KOP_SEKOLAH.kota;
  const tanggalCetak = formatTanggalIndonesia(
    surat?.tgl_penandatanganan || surat?.tgl_surat || new Date().toISOString().slice(0, 10)
  );
  const nomorSurat =
    String(surat?.nomor_registrasi || surat?.nomor_surat || '').trim() ||
    '[Nomor Surat Menunggu ACC Admin]';

  const rawNama = pickTicketField(surat, detailMap, ['nama', 'nama_pengirim'], ['nama peserta didik', 'nama lengkap']);
  const namaSiswa = rawNama ? formatPersonName(rawNama) : '[Nama Peserta Didik]';
  const rawTtl = pickTicketField(surat, detailMap, ['tempat_tanggal_lahir', 'ttl'], ['tempat, tanggal lahir', 'tempat tanggal lahir']);
  const ttl = rawTtl ? formatDateText(rawTtl) : '[Tempat, Tanggal Bulan Tahun]';
  const rawOrtu = pickTicketField(surat, detailMap, ['nama_orang_tua', 'nama_ortu'], ['nama orang tua']);
  const namaOrtu = rawOrtu ? formatPersonName(rawOrtu) : '[Nama Orang Tua]';
  const rawNisNisn = pickTicketField(surat, detailMap, ['nis_nisn', 'nis'], ['nis / nisn', 'nis/nisn', 'nis']);
  const nisNisn = rawNisNisn ? formatIdNumber(rawNisNisn) : '[NIS] / [NISN]';
  const rawKelasProgram = pickTicketField(
    surat,
    detailMap,
    ['kelas_program', 'kelas'],
    ['kelas / program keahlian', 'kelas/program keahlian', 'kelas']
  );
  const kelasProgram = rawKelasProgram ? formatTitleCase(rawKelasProgram) : '[Kelas] / [Program Keahlian]';
  const rawTingkatKelas = pickTicketField(
    surat,
    detailMap,
    ['tingkat_kelas', 'kelas'],
    ['duduk di kelas', 'tingkat kelas', 'kelas']
  );
  const tingkatKelas = rawTingkatKelas ? formatKelas(rawTingkatKelas) : '[Tingkat Kelas]';
  const rawAlamat = pickTicketField(surat, detailMap, ['alamat'], ['alamat lengkap', 'alamat']);
  const alamat = rawAlamat ? formatTitleCase(rawAlamat) : '[Alamat Lengkap]';
  const noHp =
    pickTicketField(surat, detailMap, ['no_hp', 'kontak'], ['no. telp. / hp', 'nomor telepon', 'whatsapp']) ||
    String(surat?.kontak || '').trim() ||
    '[Nomor Telepon / HP]';
  const rawSekolah = pickTicketField(surat, detailMap, ['nama_sekolah'], ['nama sekolah']);
  const namaSekolah = rawSekolah ? formatTitleCase(rawSekolah) : 'SMK Telkom Purwokerto';
  const npsn = pickTicketField(surat, detailMap, ['npsn'], ['npsn sekolah', 'npsn']) || '20301902';
  const tahunPelajaran =
    pickTicketField(surat, detailMap, ['tahun_pelajaran', 'tahun_ajaran'], ['tahun pelajaran', 'tahun ajaran']) ||
    '[Tahun Pelajaran]';
  const rawKeperluan = pickTicketField(surat, detailMap, ['keperluan'], ['keperluan surat', 'keperluan']);
  const keperluan = rawKeperluan ? formatTitleCase(rawKeperluan) : 'Calon Mahasiswa Baru';

  const penandatangan = resolvePenandatangan(surat);

  const fotoBoxHtml = `<table style="width:3.4cm;height:4.8cm;border:1px solid #000000;border-collapse:collapse;margin:0 auto;">
        <tr>
          <td style="text-align:center;vertical-align:middle;font-size:10.5pt;color:#444444;line-height:1.5;">
            Foto<br/>4 x 6
          </td>
        </tr>
      </table>`;

  const kopGuideHtml =
    showKopGuide && !forWord
      ? `<div class="kop-guide" aria-hidden="true">
        <span>Area Kop Surat Fisik (${topCmLabel} cm dari tepi atas &middot; otomatis kosong saat dicetak)</span>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(`Surat SKKB UTBK — ${namaSiswa}`)}</title>
  <style>
    @page { margin: 0; }
    ${forWord ? `@page WordSection1 { size: 21cm 29.7cm; margin: ${topCmStr}cm 1.8cm 1.4cm 1.8cm; } div.WordSection1 { page: WordSection1; }` : ''}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Times New Roman', Times, serif;
      color: #000000;
      background: ${forWord ? '#ffffff' : '#f4f4f5'};
      font-size: 12pt;
      line-height: 1.44;
    }
    .page-sheet {
      position: relative;
      ${forWord ? 'width: 100%; margin: 0; padding: 0;' : `width: 210mm; min-height: 297mm; margin: 12px auto; padding: ${topCmStr}cm 1.8cm 1.4cm 1.8cm; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.08);`}
      background: #ffffff;
    }
    .kop-guide {
      position: absolute;
      top: 0.5cm;
      left: 1.8cm;
      right: 1.8cm;
      height: ${guideHeightCm}cm;
      border: 1.5px dashed #d4d4d8;
      border-radius: 6px;
      background: repeating-linear-gradient(-45deg, #fafafa, #fafafa 6px, #f4f4f5 6px, #f4f4f5 12px);
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 0 12px;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #71717a;
      pointer-events: none;
    }
    .skkb-title { text-align: center; margin: 0 0 10px; }
    .skkb-title h1 {
      font-size: 14pt;
      font-weight: 700;
      margin: 0;
      text-transform: uppercase;
      text-decoration: underline;
      letter-spacing: 0.02em;
    }
    .skkb-title p { font-size: 12pt; margin: 3px 0 0; }
    .skkb-lead { margin: 0 0 5px; text-align: justify; }
    .skkb-kv { width: calc(100% - 24px); border-collapse: collapse; margin: 0 0 6px 24px; }
    .skkb-kv td { padding: 1.5px 4px 1.5px 0; vertical-align: top; }
    .skkb-kv td.lbl { width: 190px; }
    .skkb-kv td.sep { width: 14px; }
    .skkb-dash-list { margin: 4px 0 8px 24px; padding: 0; list-style: none; }
    .skkb-dash-list li { display: flex; gap: 10px; margin-bottom: 3px; text-align: justify; }
    .skkb-dash-list .dash { flex: 0 0 auto; }
    .skkb-footer-table { width: 100%; border-collapse: collapse; margin-top: 18px; page-break-inside: avoid; }
    .skkb-footer-table td { vertical-align: top; }
    .skkb-ttd-space { height: 60px; }
    .skkb-ttd-name { font-weight: 700; ${forWord ? "text-decoration: underline;" : "display: inline-block; border-bottom: 1.25px solid #000000; padding-bottom: 1.5px; margin-bottom: 2px; line-height: 1.15; text-decoration: none;"} }
    @media print {
      body { background: #ffffff; }
      .page-sheet { width: 100%; min-height: auto; margin: 0; box-shadow: none; padding: ${topCmStr}cm 1.8cm 1.4cm 1.8cm; }
      .kop-guide { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="page-sheet WordSection1">
    ${kopGuideHtml}

    <div class="skkb-title">
      <h1>SURAT KETERANGAN</h1>
      <p>Nomor : ${escapeHtml(nomorSurat)}</p>
    </div>

    <p class="skkb-lead">Yang bertanda tangan di bawah ini&nbsp;:</p>
    <table class="skkb-kv">
      <tr><td class="lbl">Nama</td><td class="sep">:</td><td><strong>${escapeHtml(penandatangan.nama)}</strong></td></tr>
      <tr><td class="lbl">NIP</td><td class="sep">:</td><td>${escapeHtml(penandatangan.nip)}</td></tr>
      <tr><td class="lbl">Jabatan</td><td class="sep">:</td><td>${escapeHtml(penandatangan.jabatan)}</td></tr>
      <tr><td class="lbl">NPSN</td><td class="sep">:</td><td>${escapeHtml(npsn)}</td></tr>
    </table>

    <p class="skkb-lead">Dengan ini menerangkan bahwa&nbsp;:</p>
    <table class="skkb-kv">
      <tr><td class="lbl">Nama</td><td class="sep">:</td><td><strong>${escapeHtml(namaSiswa)}</strong></td></tr>
      <tr><td class="lbl">Tempat, Tanggal Lahir</td><td class="sep">:</td><td>${escapeHtml(ttl)}</td></tr>
      <tr><td class="lbl">Nama Orang Tua</td><td class="sep">:</td><td>${escapeHtml(namaOrtu)}</td></tr>
      <tr><td class="lbl">NIS / NISN</td><td class="sep">:</td><td>${escapeHtml(nisNisn)}</td></tr>
      <tr><td class="lbl">Kelas / Program Keahlian</td><td class="sep">:</td><td>${escapeHtml(kelasProgram)}</td></tr>
      <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(alamat)}</td></tr>
      <tr><td class="lbl">No. Telp. / HP</td><td class="sep">:</td><td>${escapeHtml(noHp)}</td></tr>
    </table>

    <p class="skkb-lead">
      Adalah benar-benar Peserta Didik Aktif ${escapeHtml(namaSekolah)} Tahun Pelajaran ${escapeHtml(tahunPelajaran)} yang duduk di kelas ${escapeHtml(tingkatKelas)} dan berdasarkan pengamatan kami, Peserta Didik tersebut&nbsp;:
    </p>

    <ul class="skkb-dash-list">
      <li><span class="dash">-</span><span><strong>Berkelakuan baik selama berada di lingkungan ${escapeHtml(namaSekolah)}.</strong></span></li>
      <li><span class="dash">-</span><span>Tidak terlibat perkelahian, pengedaran, dan pemakaian narkoba serta obat-obatan terlarang di lingkungan ${escapeHtml(namaSekolah)}.</span></li>
    </ul>

    <p class="skkb-lead">
      Surat Keterangan ini <strong>bersifat sementara dan dinyatakan tidak berlaku apabila&nbsp;:</strong>
    </p>

    <ul class="skkb-dash-list">
      <li><span class="dash">-</span><span>Peserta Didik tersebut sudah tidak menjadi siswa atau nantinya telah dinyatakan <strong>LULUS</strong> dari ${escapeHtml(namaSekolah)}.</span></li>
      <li><span class="dash">-</span><span>Di kemudian hari, Peserta Didik tersebut terbukti melakukan/terlibat dalam Tindakan kriminal/pidana atau sedang menjalani proses hukum di Kepolisian/Pengadilan.</span></li>
    </ul>

    <p class="skkb-lead">
      Demikian Surat Keterangan ini dibuat guna melengkapi berkas persyaratan ${escapeHtml(keperluan)} dan untuk dipergunakan sebagaimana mestinya.
    </p>

    <table class="skkb-footer-table">
      <tr>
        <td style="width:24%;">&nbsp;</td>
        <td style="width:34%;text-align:center;padding-top:4px;">
          ${fotoBoxHtml}
        </td>
        <td style="width:42%;text-align:left;padding-left:18px;line-height:1.45;">
          <div>${escapeHtml(kota)}, ${escapeHtml(tanggalCetak)}</div>
          <div>${escapeHtml(penandatangan.jabatan)},</div>
          <div class="skkb-ttd-space"></div>
          <div class="skkb-ttd-name">${escapeHtml(penandatangan.nama)}</div>
          <div>NIP. ${escapeHtml(penandatangan.nip)}</div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

/**
 * Template Resmi "Surat Keterangan Siswa Aktif" & "Surat Pengganti Kartu Pelajar"
 * Mengikuti format resmi SMK Telkom Purwokerto (identitas penandatangan + identitas peserta didik aktif + TTD kanan bawah).
 */
function buildSuratKeteranganSiswaAktifSharedPrintHtml({
  surat = {},
  qrSvg: _qrSvg = '',
  kopTopCm = DEFAULT_KOP_SURAT_TOP_CM,
  showKopGuide = false,
  forWord = false,
  variant = 'siswa_aktif', // 'siswa_aktif' | 'pengganti_kartu_pelajar'
} = {}) {
  const isPenggantiKartu = variant === 'pengganti_kartu_pelajar';
  const parsedTopCm = Number(kopTopCm);
  const safeTopCm = Number.isFinite(parsedTopCm)
    ? Math.min(8.0, Math.max(1.0, Math.round(parsedTopCm * 10) / 10))
    : DEFAULT_KOP_SURAT_TOP_CM;
  const topCmStr = safeTopCm.toFixed(1);
  const topCmLabel = topCmStr.replace('.', ',');
  const guideHeightCm = Math.max(0.8, safeTopCm - 1.0).toFixed(1);

  const detailMap = extractDetailFieldMap(surat);
  const kota = formatTitleCase(String(surat?.kota_surat || KOP_SEKOLAH.kota).trim()) || KOP_SEKOLAH.kota;
  const tanggalCetak = formatTanggalIndonesia(
    surat?.tgl_penandatanganan || surat?.tgl_surat || new Date().toISOString().slice(0, 10)
  );
  const nomorSurat =
    String(surat?.nomor_registrasi || surat?.nomor_surat || '').trim() ||
    '[Nomor Surat Menunggu ACC Admin]';

  const rawNama = pickTicketField(
    surat,
    detailMap,
    ['nama', 'nama_pengirim'],
    ['nama peserta didik', 'nama lengkap siswa', 'nama lengkap']
  );
  const namaSiswa = rawNama ? formatPersonName(rawNama) : '[Nama Peserta Didik]';
  const rawTtl = pickTicketField(
    surat,
    detailMap,
    ['tempat_tanggal_lahir', 'ttl'],
    ['tempat, tanggal lahir', 'tempat tanggal lahir']
  );
  const ttl = rawTtl ? formatDateText(rawTtl) : '[Tempat, Tanggal Bulan Tahun]';
  const rawOrtu = pickTicketField(surat, detailMap, ['nama_orang_tua', 'nama_ortu'], ['nama orang tua']);
  const namaOrtu = rawOrtu ? formatPersonName(rawOrtu) : '[Nama Orang Tua]';
  const rawNisNisn = pickTicketField(surat, detailMap, ['nis_nisn', 'nis'], ['nis / nisn', 'nis/nisn', 'nis']);
  const nisNisn = rawNisNisn ? formatIdNumber(rawNisNisn) : '[NIS] / [NISN]';
  const rawKelasProgram = pickTicketField(
    surat,
    detailMap,
    ['kelas_program', 'kelas'],
    ['kelas / program keahlian', 'kelas/program keahlian', 'kelas']
  );
  const kelasProgram = rawKelasProgram ? formatTitleCase(rawKelasProgram) : '[Kelas] / [Program Keahlian]';
  const rawAlamat = pickTicketField(surat, detailMap, ['alamat'], ['alamat lengkap', 'alamat']);
  const alamat = rawAlamat ? formatTitleCase(rawAlamat) : '[Alamat Lengkap]';
  const tahunPelajaran =
    pickTicketField(surat, detailMap, ['tahun_pelajaran', 'tahun_ajaran'], ['tahun pelajaran', 'tahun ajaran']) ||
    '2025/2026';
  const rawSekolah = pickTicketField(surat, detailMap, ['nama_sekolah'], ['nama sekolah']);
  const namaSekolah = rawSekolah ? formatTitleCase(rawSekolah) : 'SMK Telkom Purwokerto';

  const penandatangan = resolvePenandatangan(surat);

  const docTitle = isPenggantiKartu
    ? `Surat Pengganti Kartu Pelajar — ${namaSiswa}`
    : `Surat Keterangan Siswa Aktif — ${namaSiswa}`;

  const kopGuideHtml =
    showKopGuide && !forWord
      ? `<div class="kop-guide" aria-hidden="true">
        <span>Area Kop Surat Fisik (${topCmLabel} cm dari tepi atas &middot; otomatis kosong saat dicetak)</span>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page { margin: 0; }
    ${forWord ? `@page WordSection1 { size: 21cm 29.7cm; margin: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; } div.WordSection1 { page: WordSection1; }` : ''}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Times New Roman', Times, serif;
      color: #000000;
      background: ${forWord ? '#ffffff' : '#f4f4f5'};
      font-size: 12pt;
      line-height: 1.5;
    }
    .page-sheet {
      position: relative;
      ${forWord ? 'width: 100%; margin: 0; padding: 0;' : `width: 210mm; min-height: 297mm; margin: 12px auto; padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.08);`}
      background: #ffffff;
    }
    .kop-guide {
      position: absolute;
      top: 0.5cm;
      left: 2.0cm;
      right: 2.0cm;
      height: ${guideHeightCm}cm;
      border: 1.5px dashed #d4d4d8;
      border-radius: 6px;
      background: repeating-linear-gradient(-45deg, #fafafa, #fafafa 6px, #f4f4f5 6px, #f4f4f5 12px);
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 0 12px;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #71717a;
      pointer-events: none;
    }
    .ssa-title { text-align: center; margin: 0 0 16px; }
    .ssa-title h1 {
      font-size: 14pt;
      font-weight: 700;
      margin: 0;
      text-transform: uppercase;
      text-decoration: underline;
      letter-spacing: 0.02em;
    }
    .ssa-title p { font-size: 12pt; margin: 4px 0 0; }
    .ssa-lead { margin: 0 0 8px; text-align: justify; }
    .ssa-kv { width: calc(100% - 28px); border-collapse: collapse; margin: 0 0 10px 28px; }
    .ssa-kv td { padding: 2.5px 4px 2.5px 0; vertical-align: top; }
    .ssa-kv td.lbl { width: 195px; }
    .ssa-kv td.sep { width: 14px; }
    .ssa-sig-wrap { display: flex; justify-content: flex-end; margin-top: 32px; page-break-inside: avoid; }
    .ssa-ttd-block { width: 44%; min-width: 230px; text-align: left; line-height: 1.45; }
    .ssa-ttd-space { height: 68px; }
    .ssa-ttd-name { font-weight: 700; ${forWord ? "text-decoration: underline;" : "display: inline-block; border-bottom: 1.25px solid #000000; padding-bottom: 1.5px; margin-bottom: 2px; line-height: 1.15; text-decoration: none;"} }
    @media print {
      body { background: #ffffff; }
      .page-sheet { width: 100%; min-height: auto; margin: 0; box-shadow: none; padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; }
      .kop-guide { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="page-sheet WordSection1">
    ${kopGuideHtml}

    <div class="ssa-title">
      <h1>SURAT KETERANGAN</h1>
      <p>Nomor : ${escapeHtml(nomorSurat)}</p>
    </div>

    <p class="ssa-lead">Yang bertanda tangan di bawah ini&nbsp;:</p>
    <table class="ssa-kv">
      <tr><td class="lbl">Nama</td><td class="sep">:</td><td><strong>${escapeHtml(penandatangan.nama)}</strong></td></tr>
      <tr><td class="lbl">NIP</td><td class="sep">:</td><td>${escapeHtml(penandatangan.nip)}</td></tr>
      <tr><td class="lbl">Jabatan</td><td class="sep">:</td><td>${escapeHtml(penandatangan.jabatan)}</td></tr>
    </table>

    <p class="ssa-lead">Dengan ini menerangkan bahwa&nbsp;:</p>
    <table class="ssa-kv">
      <tr><td class="lbl">Nama</td><td class="sep">:</td><td><strong>${escapeHtml(namaSiswa)}</strong></td></tr>
      <tr><td class="lbl">Tempat, Tanggal Lahir</td><td class="sep">:</td><td>${escapeHtml(ttl)}</td></tr>
      <tr><td class="lbl">Nama Orang Tua</td><td class="sep">:</td><td>${escapeHtml(namaOrtu)}</td></tr>
      <tr><td class="lbl">NIS / NISN</td><td class="sep">:</td><td>${escapeHtml(nisNisn)}</td></tr>
      <tr><td class="lbl">Kelas / Program Keahlian</td><td class="sep">:</td><td>${escapeHtml(kelasProgram)}</td></tr>
      <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(alamat)}</td></tr>
    </table>

    <p class="ssa-lead" style="margin-bottom:4px;">
      Adalah benar-benar Peserta Didik Aktif Tahun Pelajaran ${escapeHtml(tahunPelajaran)} ${escapeHtml(namaSekolah)}.
    </p>
    <p class="ssa-lead">
      Demikian Surat Keterangan ini dibuat untuk digunakan sebagaimana mestinya.
    </p>

    <div class="ssa-sig-wrap">
      <div class="ssa-ttd-block">
        <div>${escapeHtml(kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div>${escapeHtml(penandatangan.jabatan)},</div>
        <div class="ssa-ttd-space"></div>
        <div class="ssa-ttd-name">${escapeHtml(penandatangan.nama)}</div>
        <div>NIP. ${escapeHtml(penandatangan.nip)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function buildSuratSiswaAktifPrintHtml(options = {}) {
  return buildSuratKeteranganSiswaAktifSharedPrintHtml({ ...options, variant: 'siswa_aktif' });
}

export function buildSuratPenggantiKartuPelajarPrintHtml(options = {}) {
  return buildSuratKeteranganSiswaAktifSharedPrintHtml({
    ...options,
    variant: 'pengganti_kartu_pelajar',
  });
}

/**
 * Template Resmi "Surat Keterangan Berkelakuan Baik (SKKB) Alumni"
 * Mengikuti format resmi alumni SMK Telkom Purwokerto (Jurusan & Program Keahlian terpisah,
 * Tahun Pelajaran + Tahun Lulus, dan keperluan surat dinamis).
 */
export function buildSuratSkkbAlumniPrintHtml({
  surat = {},
  qrSvg: _qrSvg = '',
  kopTopCm = DEFAULT_KOP_SURAT_TOP_CM,
  showKopGuide = false,
  forWord = false,
} = {}) {
  const parsedTopCm = Number(kopTopCm);
  const safeTopCm = Number.isFinite(parsedTopCm)
    ? Math.min(8.0, Math.max(1.0, Math.round(parsedTopCm * 10) / 10))
    : DEFAULT_KOP_SURAT_TOP_CM;
  const topCmStr = safeTopCm.toFixed(1);
  const topCmLabel = topCmStr.replace('.', ',');
  const guideHeightCm = Math.max(0.8, safeTopCm - 1.0).toFixed(1);

  const detailMap = extractDetailFieldMap(surat);
  const kota = formatTitleCase(String(surat?.kota_surat || KOP_SEKOLAH.kota).trim()) || KOP_SEKOLAH.kota;
  const tanggalCetak = formatTanggalIndonesia(
    surat?.tgl_penandatanganan || surat?.tgl_surat || new Date().toISOString().slice(0, 10)
  );
  const nomorSurat =
    String(surat?.nomor_registrasi || surat?.nomor_surat || '').trim() ||
    '[Nomor Surat Menunggu ACC Admin]';

  const rawNama = pickTicketField(
    surat,
    detailMap,
    ['nama', 'nama_pengirim'],
    ['nama alumni / peserta didik', 'nama peserta didik', 'nama alumni', 'nama lengkap']
  );
  const namaAlumni = rawNama ? formatPersonName(rawNama) : '[Nama Alumni / Peserta Didik]';
  const rawTtl = pickTicketField(
    surat,
    detailMap,
    ['tempat_tanggal_lahir', 'ttl'],
    ['tempat, tanggal lahir', 'tempat tanggal lahir']
  );
  const ttl = rawTtl ? formatDateText(rawTtl) : '[Tempat, Tanggal Bulan Tahun]';
  const rawOrtu = pickTicketField(surat, detailMap, ['nama_orang_tua', 'nama_ortu'], ['nama orang tua']);
  const namaOrtu = rawOrtu ? formatPersonName(rawOrtu) : '[Nama Orang Tua]';
  const rawNisNisn = pickTicketField(surat, detailMap, ['nis_nisn', 'nis'], ['nis / nisn', 'nis/nisn', 'nis']);
  const nisNisn = rawNisNisn ? formatIdNumber(rawNisNisn) : '[NIS] / [NISN]';

  const rawJurusan = pickTicketField(
    surat,
    detailMap,
    ['jurusan', 'kompetensi_keahlian'],
    ['jurusan', 'kompetensi keahlian']
  );
  const jurusan = rawJurusan ? formatTitleCase(rawJurusan) : '[Jurusan]';

  const rawProgramKeahlian = pickTicketField(
    surat,
    detailMap,
    ['program_keahlian', 'kelas_program'],
    ['program keahlian', 'kelas / program keahlian']
  );
  const programKeahlian = rawProgramKeahlian ? formatTitleCase(rawProgramKeahlian) : '[Program Keahlian]';

  const rawAlamat = pickTicketField(surat, detailMap, ['alamat'], ['alamat lengkap', 'alamat']);
  const alamat = rawAlamat ? formatTitleCase(rawAlamat) : '[Alamat Lengkap]';
  const rawSekolah = pickTicketField(surat, detailMap, ['nama_sekolah'], ['nama sekolah']);
  const namaSekolah = rawSekolah ? formatTitleCase(rawSekolah) : 'SMK Telkom Purwokerto';
  const npsn = pickTicketField(surat, detailMap, ['npsn'], ['npsn sekolah', 'npsn']) || '20301902';

  const tahunPelajaran =
    pickTicketField(surat, detailMap, ['tahun_pelajaran', 'tahun_ajaran'], ['tahun pelajaran', 'tahun ajaran']) ||
    '[Tahun Pelajaran]';
  const rawTahunLulus = pickTicketField(surat, detailMap, ['tahun_lulus'], ['tahun lulus']);
  const fallbackTahunLulus =
    !rawTahunLulus && typeof tahunPelajaran === 'string' && tahunPelajaran.includes('/')
      ? tahunPelajaran.split('/').pop().trim()
      : '';
  const tahunLulus = rawTahunLulus || fallbackTahunLulus || '[Tahun Lulus]';

  const rawKeperluan = pickTicketField(surat, detailMap, ['keperluan'], ['keperluan surat', 'keperluan']);
  const keperluan = rawKeperluan ? formatTitleCase(rawKeperluan) : '[Keperluan Surat]';

  const penandatangan = resolvePenandatangan(surat);

  const kopGuideHtml =
    showKopGuide && !forWord
      ? `<div class="kop-guide" aria-hidden="true">
        <span>Area Kop Surat Fisik (${topCmLabel} cm dari tepi atas &middot; otomatis kosong saat dicetak)</span>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(`Surat SKKB Alumni — ${namaAlumni}`)}</title>
  <style>
    @page { margin: 0; }
    ${forWord ? `@page WordSection1 { size: 21cm 29.7cm; margin: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; } div.WordSection1 { page: WordSection1; }` : ''}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Times New Roman', Times, serif;
      color: #000000;
      background: ${forWord ? '#ffffff' : '#f4f4f5'};
      font-size: 12pt;
      line-height: 1.46;
    }
    .page-sheet {
      position: relative;
      ${forWord ? 'width: 100%; margin: 0; padding: 0;' : `width: 210mm; min-height: 297mm; margin: 12px auto; padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.08);`}
      background: #ffffff;
    }
    .kop-guide {
      position: absolute;
      top: 0.5cm;
      left: 2.0cm;
      right: 2.0cm;
      height: ${guideHeightCm}cm;
      border: 1.5px dashed #d4d4d8;
      border-radius: 6px;
      background: repeating-linear-gradient(-45deg, #fafafa, #fafafa 6px, #f4f4f5 6px, #f4f4f5 12px);
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 0 12px;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #71717a;
      pointer-events: none;
    }
    .skkb-title { text-align: center; margin: 0 0 14px; }
    .skkb-title h1 {
      font-size: 14pt;
      font-weight: 700;
      margin: 0;
      text-transform: uppercase;
      text-decoration: underline;
      letter-spacing: 0.02em;
    }
    .skkb-title p { font-size: 12pt; margin: 4px 0 0; }
    .skkb-lead { margin: 0 0 6px; text-align: justify; }
    .skkb-kv { width: calc(100% - 26px); border-collapse: collapse; margin: 0 0 8px 26px; }
    .skkb-kv td { padding: 2px 4px 2px 0; vertical-align: top; }
    .skkb-kv td.lbl { width: 195px; }
    .skkb-kv td.sep { width: 14px; }
    .skkb-dash-list { margin: 6px 0 10px 26px; padding: 0; list-style: none; }
    .skkb-dash-list li { display: flex; gap: 10px; margin-bottom: 4px; text-align: justify; }
    .skkb-dash-list .dash { flex: 0 0 auto; }
    .skkb-sig-wrap { display: flex; justify-content: flex-end; margin-top: 26px; page-break-inside: avoid; }
    .skkb-ttd-block { width: 44%; min-width: 230px; text-align: left; line-height: 1.45; }
    .skkb-ttd-space { height: 64px; }
    .skkb-ttd-name { font-weight: 700; ${forWord ? "text-decoration: underline;" : "display: inline-block; border-bottom: 1.25px solid #000000; padding-bottom: 1.5px; margin-bottom: 2px; line-height: 1.15; text-decoration: none;"} }
    @media print {
      body { background: #ffffff; }
      .page-sheet { width: 100%; min-height: auto; margin: 0; box-shadow: none; padding: ${topCmStr}cm 2.0cm 1.6cm 2.0cm; }
      .kop-guide { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="page-sheet WordSection1">
    ${kopGuideHtml}

    <div class="skkb-title">
      <h1>SURAT KETERANGAN</h1>
      <p>Nomor : ${escapeHtml(nomorSurat)}</p>
    </div>

    <p class="skkb-lead">Yang bertanda tangan di bawah ini&nbsp;:</p>
    <table class="skkb-kv">
      <tr><td class="lbl">Nama</td><td class="sep">:</td><td><strong>${escapeHtml(penandatangan.nama)}</strong></td></tr>
      <tr><td class="lbl">NIP</td><td class="sep">:</td><td>${escapeHtml(penandatangan.nip)}</td></tr>
      <tr><td class="lbl">Jabatan</td><td class="sep">:</td><td>${escapeHtml(penandatangan.jabatan)}</td></tr>
      <tr><td class="lbl">NPSN</td><td class="sep">:</td><td>${escapeHtml(npsn)}</td></tr>
    </table>

    <p class="skkb-lead">Dengan ini menerangkan bahwa&nbsp;:</p>
    <table class="skkb-kv">
      <tr><td class="lbl">Nama</td><td class="sep">:</td><td><strong>${escapeHtml(namaAlumni)}</strong></td></tr>
      <tr><td class="lbl">Tempat, Tanggal Lahir</td><td class="sep">:</td><td>${escapeHtml(ttl)}</td></tr>
      <tr><td class="lbl">Nama Orang Tua</td><td class="sep">:</td><td>${escapeHtml(namaOrtu)}</td></tr>
      <tr><td class="lbl">NIS / NISN</td><td class="sep">:</td><td>${escapeHtml(nisNisn)}</td></tr>
      <tr><td class="lbl">Jurusan</td><td class="sep">:</td><td>${escapeHtml(jurusan)}</td></tr>
      <tr><td class="lbl">Program Keahlian</td><td class="sep">:</td><td>${escapeHtml(programKeahlian)}</td></tr>
      <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(alamat)}</td></tr>
    </table>

    <p class="skkb-lead">
      Adalah benar-benar Peserta Didik ${escapeHtml(namaSekolah)} Tahun Pelajaran ${escapeHtml(tahunPelajaran)} yang dinyatakan Lulus pada tahun ${escapeHtml(tahunLulus)} dan berdasarkan pengamatan kami selama menjadi Peserta Didik&nbsp;:
    </p>

    <ul class="skkb-dash-list">
      <li><span class="dash">-</span><span><strong>Berkelakuan baik selama berada di lingkungan ${escapeHtml(namaSekolah)}.</strong></span></li>
      <li><span class="dash">-</span><span>Tidak terlibat perkelahian, pengedaran, dan pemakaian narkoba serta obat-obatan terlarang di lingkungan ${escapeHtml(namaSekolah)}.</span></li>
    </ul>

    <p class="skkb-lead">
      Demikian Surat Keterangan ini dibuat guna melengkapi berkas persyaratan ${escapeHtml(keperluan)} dan untuk dipergunakan sebagaimana mestinya.
    </p>

    <div class="skkb-sig-wrap">
      <div class="skkb-ttd-block">
        <div>${escapeHtml(kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div>${escapeHtml(penandatangan.jabatan)},</div>
        <div class="skkb-ttd-space"></div>
        <div class="skkb-ttd-name">${escapeHtml(penandatangan.nama)}</div>
        <div>NIP. ${escapeHtml(penandatangan.nip)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function isSyaratDoneStatus(rawStatus) {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (!s) return false;
  return (
    s.startsWith('sudah') ||
    s.includes('lunas') ||
    s.includes('terverifikasi') ||
    s.includes('selesai') ||
    s === 'ya' ||
    s === 'done'
  );
}

function formatKartuDateValue(rawDate) {
  const clean = String(rawDate || '').trim();
  if (!clean) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return formatTanggalIndonesia(clean);
  }
  return formatDateText(clean);
}

/**
 * Ekstrak data identitas dan 3 syarat (Administrasi, Perpustakaan, Tracer Study)
 * untuk Kartu Syarat Pengambilan Ijazah / Dokumen Kelulusan SMK Telkom Purwokerto.
 */
export function extractKartuSyaratIjazahData(surat = {}) {
  const detailMap = extractDetailFieldMap(surat);
  const v =
    surat?.verifikasi_kelulusan && typeof surat.verifikasi_kelulusan === 'object'
      ? surat.verifikasi_kelulusan
      : {};

  const rawNama = pickTicketField(
    surat,
    detailMap,
    ['nama', 'nama_pengirim'],
    ['nama lengkap', 'nama peserta didik', 'nama alumni', 'nama']
  );
  const rawKelas = pickTicketField(
    surat,
    detailMap,
    ['kelas', 'kelas_program'],
    ['kelas', 'kelas / program keahlian']
  );
  const rawNis = pickTicketField(
    surat,
    detailMap,
    ['nis', 'nis_nisn'],
    ['nis', 'nis / nisn', 'nis/nisn']
  );
  const rawNisn = pickTicketField(surat, detailMap, ['nisn'], ['nisn']);

  const rawStatusAdmin =
    v.administrasi?.status ??
    pickTicketField(surat, detailMap, ['status_administrasi'], ['status administrasi']);
  const rawTglAdmin =
    v.administrasi?.tanggal ??
    pickTicketField(
      surat,
      detailMap,
      ['tanggal_administrasi'],
      ['tanggal verifikasi administrasi (opsional)', 'tanggal verifikasi administrasi', 'tanggal administrasi']
    );
  const rawPetugasAdmin =
    v.administrasi?.petugas ??
    pickTicketField(
      surat,
      detailMap,
      ['petugas_administrasi'],
      ['petugas administrasi (opsional)', 'petugas administrasi']
    );
  const adminDone =
    typeof v.administrasi?.done === 'boolean'
      ? v.administrasi.done
      : isSyaratDoneStatus(rawStatusAdmin);

  const rawStatusPerpus =
    v.perpustakaan?.status ??
    pickTicketField(
      surat,
      detailMap,
      ['status_perpustakaan'],
      ['status bebas perpustakaan', 'status perpustakaan']
    );
  const rawTglPerpus =
    v.perpustakaan?.tanggal ??
    pickTicketField(
      surat,
      detailMap,
      ['tanggal_perpustakaan'],
      ['tanggal bebas perpustakaan (opsional)', 'tanggal bebas perpustakaan', 'tanggal perpustakaan']
    );
  const rawPetugasPerpus =
    v.perpustakaan?.petugas ??
    pickTicketField(
      surat,
      detailMap,
      ['petugas_perpustakaan'],
      ['petugas perpustakaan (opsional)', 'petugas perpustakaan']
    );
  const perpusDone =
    typeof v.perpustakaan?.done === 'boolean'
      ? v.perpustakaan.done
      : isSyaratDoneStatus(rawStatusPerpus);

  const rawStatusTracer =
    v.tracer_study?.status ??
    pickTicketField(
      surat,
      detailMap,
      ['status_tracer_study'],
      ['status pengisian link tracer study', 'status tracer study']
    );
  const rawLinkTracer =
    v.tracer_study?.link ??
    pickTicketField(
      surat,
      detailMap,
      ['link_tracer_study'],
      ['link / bukti pengisian tracer study (opsional)', 'link / bukti pengisian tracer study', 'link tracer study']
    );
  const rawTglTracer =
    v.tracer_study?.tanggal ??
    pickTicketField(
      surat,
      detailMap,
      ['tanggal_tracer_study'],
      ['tanggal verifikasi tracer study (opsional)', 'tanggal verifikasi tracer study', 'tanggal tracer study']
    );
  const rawPetugasTracer =
    v.tracer_study?.petugas ??
    pickTicketField(
      surat,
      detailMap,
      ['petugas_tracer_study'],
      ['petugas tracer study (opsional)', 'petugas tracer study']
    );
  const tracerDone =
    typeof v.tracer_study?.done === 'boolean'
      ? v.tracer_study.done
      : isSyaratDoneStatus(rawStatusTracer);

  const formattedNis = rawNis ? formatIdNumber(rawNis) : '';
  const formattedNisn = rawNisn ? formatIdNumber(rawNisn) : '';
  const nisDisplay =
    formattedNis && formattedNisn && !formattedNis.includes(formattedNisn)
      ? `${formattedNis} / ${formattedNisn}`
      : formattedNis || formattedNisn;

  return {
    nama: rawNama ? formatPersonName(rawNama) : '',
    kelas: rawKelas ? formatKelas(rawKelas) : '',
    nis: nisDisplay,
    nisn: formattedNisn,
    administrasi: {
      done: adminDone,
      status_code: String(v.administrasi?.status_code || (adminDone ? 'lunas' : 'belum_verifikasi')),
      tagihan_nominal: String(v.administrasi?.tagihan_nominal || '').trim(),
      tagihan_rincian: String(v.administrasi?.tagihan_rincian || '').trim(),
      status: rawStatusAdmin || (adminDone ? 'Sudah Lunas / Terverifikasi Administrasi' : 'Belum Diverifikasi'),
      tanggal: formatKartuDateValue(rawTglAdmin),
      tanggalIso: /^\d{4}-\d{2}-\d{2}$/.test(String(rawTglAdmin || '').trim())
        ? String(rawTglAdmin).trim()
        : '',
      petugas: rawPetugasAdmin ? formatPersonName(rawPetugasAdmin) : '',
    },
    perpustakaan: {
      done: perpusDone,
      status_code: String(v.perpustakaan?.status_code || (perpusDone ? 'bebas' : 'belum_verifikasi')),
      tagihan_rincian: String(v.perpustakaan?.tagihan_rincian || '').trim(),
      status: rawStatusPerpus || (perpusDone ? 'Sudah Bebas Perpustakaan' : 'Belum Diverifikasi'),
      tanggal: formatKartuDateValue(rawTglPerpus),
      tanggalIso: /^\d{4}-\d{2}-\d{2}$/.test(String(rawTglPerpus || '').trim())
        ? String(rawTglPerpus).trim()
        : '',
      petugas: rawPetugasPerpus ? formatPersonName(rawPetugasPerpus) : '',
    },
    tracer_study: {
      done: tracerDone,
      status_code: String(v.tracer_study?.status_code || (tracerDone ? 'selesai' : 'belum')),
      status: rawStatusTracer || (tracerDone ? 'Sudah Mengisi Link Tracer Study' : 'Belum Mengisi'),
      link: String(rawLinkTracer || '').trim(),
      tanggal: formatKartuDateValue(rawTglTracer),
      tanggalIso: /^\d{4}-\d{2}-\d{2}$/.test(String(rawTglTracer || '').trim())
        ? String(rawTglTracer).trim()
        : '',
      petugas: rawPetugasTracer ? formatPersonName(rawPetugasTracer) : '',
    },
  };
}

/**
 * Template Resmi "Kartu Syarat Pengambilan Dokumen Kelulusan / Ijazah"
 * Mengikuti format kartu resmi SMK Telkom Purwokerto:
 * - Bingkai kartu tegas dengan logo SMK Telkom Purwokerto di kiri atas
 * - Judul: KARTU SYARAT PENGAMBILAN DOKUMEN KELULUSAN
 * - Identitas: Nama Lengkap, Kelas, NIS
 * - 3 Kolom Verifikasi: ADMINISTRASI | PERPUSTAKAAN | TRACER STUDY
 *   masing-masing memuat Tanggal, Petugas, serta ruang TTD & Stempel.
 */
export function buildKartuSyaratIjazahPrintHtml({
  surat = {},
  qrSvg: _qrSvg = '',
  forWord = false,
} = {}) {
  const data = extractKartuSyaratIjazahData(surat);
  const blankoMode = Boolean(surat?.kartu_blanko_mode);
  const copies = Number(surat?.kartu_copies) === 2 ? 2 : 1;
  const logoSrc = surat?.logo_data_url || getLogoSrc();

  const renderCheckBadge = (label) =>
    `<div class="verified-pill"><span class="verified-mark">&#10003;</span> ${escapeHtml(label)}</div>`;

  const renderTagihanBadge = (label, detail) =>
    `<div class="tagihan-pill">${escapeHtml(label)}</div>${
      detail ? `<div class="col-link-note">${escapeHtml(detail.slice(0, 85))}${detail.length > 85 ? '...' : ''}</div>` : ''
    }`;

  const renderColumnCell = (colKey, colData, subHint, verifiedLabel) => {
    const tglText = blankoMode ? '' : colData.tanggal;
    const petugasText = blankoMode ? '' : colData.petugas;
    const isVerified = !blankoMode && colData.done;
    const hasTagihan = !blankoMode && colData.status_code === 'ada_tagihan';
    const extraLinkHtml =
      colKey === 'tracer_study' && !blankoMode && colData.link
        ? `<div class="col-link-note">Link/Bukti: ${escapeHtml(colData.link.slice(0, 72))}${colData.link.length > 72 ? '...' : ''}</div>`
        : '';
    const tagihanHtml = hasTagihan
      ? colKey === 'administrasi'
        ? renderTagihanBadge(
            `Ada Tagihan${colData.tagihan_nominal ? `: ${colData.tagihan_nominal}` : ''}`,
            colData.tagihan_rincian
          )
        : renderTagihanBadge('Ada Tagihan Buku', colData.tagihan_rincian)
      : '';

    return `
      <td class="syarat-cell">
        <table class="meta-mini" cellpadding="0" cellspacing="0">
          <tr>
            <td class="m-lbl">Tanggal</td>
            <td class="m-sep">:</td>
            <td class="m-val">${tglText ? escapeHtml(tglText) : '&nbsp;'}</td>
          </tr>
          <tr>
            <td class="m-lbl">Petugas</td>
            <td class="m-sep">:</td>
            <td class="m-val">${petugasText ? escapeHtml(petugasText) : '&nbsp;'}</td>
          </tr>
          <tr>
            <td class="m-ttd" colspan="3">TTD &amp; Stempel</td>
          </tr>
        </table>
        <div class="stamp-space">
          ${isVerified ? renderCheckBadge(verifiedLabel) : tagihanHtml}
          ${extraLinkHtml}
        </div>
        ${subHint ? `<div class="col-subhint">${escapeHtml(subHint)}</div>` : ''}
      </td>`;
  };

  const renderSingleCard = () => `
    <div class="kartu-frame">
      <div class="kartu-inner">
        <table class="kartu-header-tbl" cellpadding="0" cellspacing="0">
          <tr>
            <td class="hdr-logo-cell">
              <img src="${logoSrc}" alt="SMK Telkom Purwokerto" class="kartu-logo" onerror="this.style.display='none'" />
            </td>
            <td class="hdr-title-cell">
              <div class="kartu-title-line1">KARTU SYARAT PENGAMBILAN</div>
              <div class="kartu-title-line2">DOKUMEN KELULUSAN</div>
            </td>
            <td class="hdr-spacer-cell">&nbsp;</td>
          </tr>
        </table>

        <table class="id-table" cellpadding="0" cellspacing="0">
          <tr>
            <td class="id-lbl">Nama Lengkap</td>
            <td class="id-sep">:</td>
            <td class="id-val">${data.nama ? `<strong>${escapeHtml(data.nama)}</strong>` : '&nbsp;'}</td>
          </tr>
          <tr>
            <td class="id-lbl">Kelas</td>
            <td class="id-sep">:</td>
            <td class="id-val">${data.kelas ? escapeHtml(data.kelas) : '&nbsp;'}</td>
          </tr>
          <tr>
            <td class="id-lbl">NIS</td>
            <td class="id-sep">:</td>
            <td class="id-val">${data.nis ? escapeHtml(data.nis) : '&nbsp;'}</td>
          </tr>
        </table>

        <table class="syarat-table" cellpadding="0" cellspacing="0">
          <thead>
            <tr>
              <th style="width: 33.33%;">ADMINISTRASI</th>
              <th style="width: 33.33%;">PERPUSTAKAAN</th>
              <th style="width: 33.34%;">TRACER STUDY</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              ${renderColumnCell('administrasi', data.administrasi, '', 'Terverifikasi')}
              ${renderColumnCell('perpustakaan', data.perpustakaan, 'Bebas Perpustakaan', 'Bebas Perpustakaan')}
              ${renderColumnCell('tracer_study', data.tracer_study, 'Mengisi Link Tracer Study', 'Sudah Mengisi Link')}
            </tr>
          </tbody>
        </table>
      </div>
    </div>`;

  const cardStackHtml =
    copies === 2
      ? `${renderSingleCard()}<div class="cut-divider"><span>- - - - - - - - - - &#9986; Gunting di sini - - - - - - - - - -</span></div>${renderSingleCard()}`
      : renderSingleCard();

  return `<!DOCTYPE html>
<html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(`Kartu Syarat Pengambilan Dokumen Kelulusan${data.nama ? ` — ${data.nama}` : ''}`)}</title>
  <style>
    @page { margin: 1.0cm 1.1cm; }
    ${forWord ? '@page WordSection1 { size: 21cm 29.7cm; margin: 1.0cm 1.1cm; } div.WordSection1 { page: WordSection1; }' : ''}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: Arial, 'Segoe UI', Helvetica, sans-serif;
      color: #111827;
      background: ${forWord ? '#ffffff' : '#f4f4f5'};
      font-size: 9.5pt;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page-sheet {
      ${forWord ? 'width: 100%; margin: 0; padding: 0;' : 'width: 210mm; min-height: 297mm; margin: 12px auto; padding: 11mm 11mm; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.08);'}
      background: #ffffff;
    }
    .kartu-frame {
      width: 100%;
      border: 2.5px solid #18181b;
      padding: 2px;
      background: #ffffff;
      page-break-inside: avoid;
    }
    .kartu-inner {
      border: 1px solid #18181b;
      padding: 12px 15px 14px;
      background: #ffffff;
    }
    .kartu-header-tbl {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
    }
    .hdr-logo-cell {
      width: 24%;
      vertical-align: top;
      text-align: left;
      padding-top: 2px;
    }
    .kartu-logo {
      height: 32px;
      width: auto;
      max-width: 150px;
      object-fit: contain;
      display: block;
    }
    .hdr-title-cell {
      width: 52%;
      vertical-align: middle;
      text-align: center;
      padding-top: 8px;
    }
    .hdr-spacer-cell {
      width: 24%;
    }
    .kartu-title-line1,
    .kartu-title-line2 {
      font-size: 13.5pt;
      font-weight: 800;
      letter-spacing: 0.025em;
      text-transform: uppercase;
      line-height: 1.22;
      color: #111827;
    }
    .id-table {
      width: 100%;
      border-collapse: collapse;
      margin: 4px 0 11px;
      font-size: 9.5pt;
    }
    .id-table td {
      padding: 2px 2px;
      vertical-align: top;
    }
    .id-lbl {
      width: 102px;
      font-weight: 700;
      color: #111827;
    }
    .id-sep {
      width: 12px;
      font-weight: 700;
      text-align: center;
    }
    .id-val {
      color: #111827;
    }
    .syarat-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border: 1.25px solid #18181b;
    }
    .syarat-table th {
      background-color: #c8ccd2;
      color: #111827;
      font-size: 10pt;
      font-weight: 800;
      letter-spacing: 0.03em;
      text-align: center;
      text-transform: uppercase;
      padding: 7px 6px;
      border: 1.25px solid #18181b;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .syarat-cell {
      border: 1.25px solid #18181b;
      vertical-align: top;
      padding: 8px 10px 7px;
      height: 178px;
    }
    .meta-mini {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.8pt;
      line-height: 1.45;
    }
    .meta-mini td {
      padding: 1px 0;
      vertical-align: top;
    }
    .m-lbl {
      width: 52px;
      font-weight: 700;
      color: #111827;
    }
    .m-sep {
      width: 10px;
      font-weight: 700;
    }
    .m-val {
      color: #111827;
      word-break: break-word;
    }
    .m-ttd {
      font-weight: 700;
      padding-top: 2px;
      color: #111827;
    }
    .stamp-space {
      min-height: 76px;
      padding-top: 10px;
      text-align: center;
    }
    .verified-pill {
      display: inline-block;
      padding: 3px 9px;
      border: 1.2px solid #047857;
      border-radius: 4px;
      color: #065f46;
      background-color: #ecfdf5;
      font-size: 8.2pt;
      font-weight: 700;
      letter-spacing: 0.01em;
    }
    .tagihan-pill {
      display: inline-block;
      padding: 3px 9px;
      border: 1.2px solid #b91c1c;
      border-radius: 4px;
      color: #991b1b;
      background-color: #fef2f2;
      font-size: 8pt;
      font-weight: 700;
      letter-spacing: 0.01em;
    }
    .verified-mark {
      font-weight: 900;
    }
    .col-link-note {
      margin-top: 6px;
      font-size: 7.5pt;
      color: #3f3f46;
      word-break: break-all;
      text-align: left;
      line-height: 1.3;
    }
    .col-subhint {
      margin-top: 6px;
      font-size: 7.5pt;
      font-style: italic;
      color: #52525b;
      text-align: center;
    }
    .cut-divider {
      text-align: center;
      margin: 16px 0;
      font-size: 8pt;
      color: #71717a;
      letter-spacing: 0.04em;
    }
    @media print {
      body { background: #ffffff; }
      .page-sheet { width: 100%; min-height: auto; margin: 0; padding: 0; box-shadow: none; }
    }
  </style>
</head>
<body data-smktel-multipage="true">
  <div class="page-sheet WordSection1">
    ${cardStackHtml}
  </div>
</body>
</html>`;
}

export function buildSuratResmiPrintHtml({
  surat,
  mode = 'keluar',
  qrSvg = '',
  kopTopCm = DEFAULT_KOP_SURAT_TOP_CM,
  showKopGuide = false,
  forWord = false,
  fontScale = DEFAULT_PRINT_FONT_SCALE,
  paperSize = DEFAULT_PAPER_SIZE,
  kopMode = 'fisik',
  kopDataUrl = '',
}) {
  const effectiveKopTopCm =
    kopMode === 'digital' ? Math.max(4.6, Number(kopTopCm) || DEFAULT_KOP_SURAT_TOP_CM) : kopTopCm;
  const effectiveShowKopGuide = kopMode === 'digital' ? false : showKopGuide;
  const withScale = (docHtml, allowDigitalKop = true) =>
    applyPrintLayoutEnhancements(docHtml, {
      paperSize,
      fontScale,
      forWord,
      kopMode: allowDigitalKop ? kopMode : 'fisik',
      kopDataUrl,
    });

  if (mode === 'pengantar_lomba' || surat?.jenis_template === 'pengantar_lomba') {
    return withScale(
      buildSuratPengantarLombaPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }
  if (mode === 'dispen_siswa' || surat?.jenis_template === 'dispen_siswa') {
    return withScale(
      buildSuratDispenSiswaPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }
  if (mode === 'tidak_ada_un' || surat?.jenis_template === 'tidak_ada_un') {
    return withScale(
      buildSuratTidakAdaUnPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }
  if (mode === 'mahasiswa_observasi' || surat?.jenis_template === 'mahasiswa_observasi') {
    return withScale(
      buildSuratMahasiswaObservasiPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }
  if (mode === 'mahasiswa_penelitian' || surat?.jenis_template === 'mahasiswa_penelitian') {
    return withScale(
      buildSuratMahasiswaPenelitianPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }
  if (mode === 'skkb_alumni' || surat?.jenis_template === 'skkb_alumni') {
    return withScale(
      buildSuratSkkbAlumniPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }
  if (mode === 'kartu_syarat_ijazah' || surat?.jenis_template === 'kartu_syarat_ijazah') {
    return withScale(buildKartuSyaratIjazahPrintHtml({ surat, qrSvg, forWord }), false);
  }
  if (mode === 'skkb_telu' || surat?.jenis_template === 'skkb_telu') {
    return withScale(
      buildSuratSkkbTeluPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }
  if (mode === 'skkb_utbk' || surat?.jenis_template === 'skkb_utbk') {
    return withScale(
      buildSuratSkkbUtbkPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }
  if (mode === 'siswa_aktif' || surat?.jenis_template === 'siswa_aktif') {
    return withScale(
      buildSuratSiswaAktifPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }
  if (
    mode === 'pengganti_kartu_pelajar' ||
    surat?.jenis_template === 'pengganti_kartu_pelajar'
  ) {
    return withScale(
      buildSuratPenggantiKartuPelajarPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }
  // Gunakan template resmi bersih (dengan judul dinamis, maks. 10 pegawai, & penandatangan KS/Waka/POH KS) untuk SEMUA Surat Keluar
  if (mode !== 'masuk') {
    return withScale(
      buildSuratTugasPrintHtml({
        surat,
        qrSvg,
        kopTopCm: effectiveKopTopCm,
        showKopGuide: effectiveShowKopGuide,
        forWord,
      })
    );
  }

  const isMasuk = mode === 'masuk';
  const tanggalCetak = formatTanggalIndonesia(surat.tgl_surat || new Date().toISOString().slice(0, 10));
  const tujuanAtauAsalLabel = isMasuk ? 'Asal Surat / Instansi' : 'Ditujukan Kepada';
  const tujuanAtauAsalVal = formatTitleCase(
    isMasuk ? surat.asal_surat || '' : surat.ditujukan_kepada || ''
  );
  const tujuanSuratMasuk = surat.ditujukan_kepada_utama || 'Kepala Sekolah & Petugas Administrasi';
  const docHeading = isMasuk ? 'LEMBAR REGISTRASI AGENDA SURAT MASUK' : 'SURAT DINAS RESMI';

  return withScale(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(surat.nomor_surat || 'Surat Resmi SMK Telkom Purwokerto')}</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  <div class="page-sheet">
    ${buildKopHeaderHtml()}
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;">
      <table class="meta-table" style="width:68%;margin-bottom:0;">
        <tr><td class="lbl">Nomor</td><td class="sep">:</td><td><strong>${escapeHtml(surat.nomor_surat || '-')}</strong></td></tr>
        <tr><td class="lbl">Lampiran</td><td class="sep">:</td><td>${escapeHtml(surat.lampiran || '-')}</td></tr>
        <tr><td class="lbl">Sifat</td><td class="sep">:</td><td>${escapeHtml(surat.sifat_surat || 'Biasa')}</td></tr>
        ${isMasuk ? `<tr><td class="lbl">Ditujukan Kepada</td><td class="sep">:</td><td><strong>${escapeHtml(tujuanSuratMasuk)}</strong></td></tr>` : ''}
        <tr><td class="lbl">Perihal</td><td class="sep">:</td><td><strong>${escapeHtml(formatTitleCase(surat.perihal || '') || '-')}</strong></td></tr>
      </table>
      <div style="text-align:right;font-size:10.5pt;">
        <div>${escapeHtml(KOP_SEKOLAH.kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div style="margin-top:6px;font-family:'Segoe UI',Arial,sans-serif;font-size:8.5pt;color:#52525b;">
          No. Urut Agenda: <strong>#${escapeHtml(surat.no_urut || '-')}</strong><br/>
          Unit: <strong>${escapeHtml(surat.unit_pengirim || '-')}</strong>
        </div>
      </div>
    </div>

    <div class="doc-title" style="margin-top:16px;">
      <h1>${docHeading}</h1>
    </div>

    <div style="margin:14px 0 18px;">
      <div>${escapeHtml(tujuanAtauAsalLabel)}:</div>
      <div style="font-weight:700;font-size:12pt;margin-top:2px;">Yth. ${escapeHtml(tujuanAtauAsalVal || '-')}</div>
      <div>di Tempat</div>
    </div>

    <p style="text-align:justify;margin:14px 0;">
      Dengan hormat,<br/><br/>
      ${
        isMasuk
          ? `Bersama lembar registrasi ini dicatat secara resmi penerimaan naskah dinas dari <strong>${escapeHtml(surat.asal_surat || '-')}</strong> dengan nomor surat <strong>${escapeHtml(surat.nomor_surat || '-')}</strong> perihal <em>"${escapeHtml(surat.perihal || '-')}"</em> yang ditujukan kepada <strong>${escapeHtml(tujuanSuratMasuk)}</strong> untuk ditindaklanjuti melalui unit <strong>${escapeHtml(surat.unit_pengirim || '-')}</strong>.`
          : `Sehubungan dengan agenda kegiatan dan administrasi resmi di lingkungan SMK Telkom Purwokerto, bersama ini kami sampaikan surat perihal <strong>"${escapeHtml(surat.perihal || '-')}"</strong> yang diterbitkan melalui unit <strong>${escapeHtml(surat.unit_pengirim || '-')}</strong> dengan status arsip <strong>${escapeHtml(surat.status_surat || 'Terkirim')}</strong>.`
      }
    </p>
    <p style="text-align:justify;margin:12px 0;">
      Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama yang baik, kami ucapkan terima kasih.
    </p>

    <table class="box-table" style="margin-top:18px;font-family:'Segoe UI',Arial,sans-serif;font-size:9pt;">
      <tr>
        <th style="width:25%;">Nomor Registrasi</th>
        <th style="width:25%;">${isMasuk ? 'Tujuan Utama' : 'Unit Pengelola'}</th>
        <th style="width:25%;">Status Administrasi</th>
        <th style="width:25%;">NIP Pencatat</th>
      </tr>
      <tr>
        <td>${escapeHtml(surat.nomor_surat || '-')}</td>
        <td>${escapeHtml(isMasuk ? tujuanSuratMasuk : surat.unit_pengirim || '-')}</td>
        <td>${escapeHtml(surat.status_surat || '-')}</td>
        <td>${escapeHtml(surat.created_by || '-')}</td>
      </tr>
    </table>

    ${
      isMasuk
        ? `<div class="sig-row">
      <div class="qr-box">
        <div class="qr-svg">${qrSvg}</div>
        <div class="qr-meta">
          <strong>Verifikasi Keaslian Digital</strong>
          Dokumen sah teregistrasi pada Sistem Administrasi SMK Telkom Purwokerto.<br/>
          Ref: ${escapeHtml(surat.nomor_surat || '-')}
        </div>
      </div>
      <div class="ttd-block">
        <div>${escapeHtml(KOP_SEKOLAH.kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div style="font-weight:700;">${escapeHtml(resolvePenandatangan(surat).jabatan)}</div>
        <div class="ttd-space"></div>
        <div class="ttd-name">${escapeHtml(resolvePenandatangan(surat).nama)}</div>
        <div class="ttd-nip" style="font-weight:400;">NIP. ${escapeHtml(resolvePenandatangan(surat).nip)}</div>
      </div>
    </div>`
        : `<div style="display:flex;justify-content:flex-end;margin-top:26px;page-break-inside:avoid;">
      <div class="ttd-block" style="width:48%;min-width:265px;">
        <div>${escapeHtml(KOP_SEKOLAH.kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div style="font-weight:700;">${escapeHtml(resolvePenandatangan(surat).jabatan)}</div>
        <div class="ttd-space" style="height:68px;"></div>
        <div class="ttd-name">${escapeHtml(resolvePenandatangan(surat).nama)}</div>
        <div class="ttd-nip" style="font-weight:400;">NIP. ${escapeHtml(resolvePenandatangan(surat).nip)}</div>
      </div>
    </div>`
    }
  </div>
</body>
</html>`, false);
}

export function buildLembarDisposisiPrintHtml({ disposisi, qrSvg = '' }) {
  const pelaksanaList = Array.isArray(disposisi.ditugaskan_kepada_nama)
    ? disposisi.ditugaskan_kepada_nama
    : [];
  const tanggalTenggat = formatTanggalIndonesia(disposisi.tenggat_waktu);
  const tanggalHariIni = formatTanggalIndonesia(new Date().toISOString().slice(0, 10));

  const approverCapacity =
    String(disposisi.dari_pimpinan || 'Kepala Sekolah').trim() || 'Kepala Sekolah';
  const isDefaultKepsek = approverCapacity.toLowerCase() === 'kepala sekolah';
  const approverUpper = approverCapacity.toUpperCase();
  const approverHeading = isDefaultKepsek
    ? 'Kepala SMK Telkom Purwokerto,'
    : `${approverCapacity} SMK Telkom Purwokerto,`;
  const approverNama =
    disposisi.acc_kepsek_oleh ||
    (isDefaultKepsek ? KOP_SEKOLAH.kepalaSekolah : approverCapacity);
  const approverNip =
    disposisi.acc_kepsek_nip ||
    (isDefaultKepsek ? KOP_SEKOLAH.nipKepalaSekolah : '');
  const penerimaUtamaLabel = isDefaultKepsek
    ? 'Kepala Sekolah & Petugas Administrasi SMK Telkom Purwokerto'
    : `${approverCapacity} & Petugas Administrasi SMK Telkom Purwokerto`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Lembar Disposisi — ${escapeHtml(disposisi.nomor_surat || '')}</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  <div class="page-sheet">
    ${buildKopHeaderHtml()}
    <div class="doc-title">
      <h1>LEMBAR DISPOSISI PIMPINAN</h1>
      <p>Kode Registrasi Surat: <strong>${escapeHtml(disposisi.nomor_surat || '-')}</strong></p>
    </div>

    <table class="box-table">
      <tr>
        <th style="width:28%;">Asal Surat / Pengirim</th>
        <td style="width:72%;">${escapeHtml(disposisi.asal_surat || '-')}</td>
      </tr>
      <tr>
        <th>Ditujukan Kepada</th>
        <td><strong>${escapeHtml(penerimaUtamaLabel)}</strong></td>
      </tr>
      <tr>
        <th>Nomor Surat</th>
        <td><strong>${escapeHtml(disposisi.nomor_surat || '-')}</strong></td>
      </tr>
      <tr>
        <th>Perihal</th>
        <td>${escapeHtml(disposisi.perihal || '-')}</td>
      </tr>
      <tr>
        <th>Sifat &amp; Tenggat Waktu</th>
        <td>
          <span class="badge-pill ${disposisi.sifat_disposisi === 'Segera' || disposisi.sifat_disposisi === 'Rahasia' ? 'badge-red' : ''}">
            ${escapeHtml(disposisi.sifat_disposisi || 'Biasa')}
          </span>
          &nbsp;&nbsp;Batas Tindak Lanjut: <strong>${escapeHtml(tanggalTenggat)}</strong>
        </td>
      </tr>
      <tr>
        <th>${isDefaultKepsek ? 'Status ACC Kepala Sekolah' : `Status ACC ${escapeHtml(approverCapacity)}`}</th>
        <td>
          <span class="badge-pill ${disposisi.acc_kepsek ? 'badge-green' : ''}">
            ${disposisi.acc_kepsek ? `DI-ACC ${escapeHtml(approverUpper)}` : 'MENUNGGU ACC'}
          </span>
          ${disposisi.acc_kepsek_oleh ? ` &mdash; ${escapeHtml(disposisi.acc_kepsek_oleh)}` : ''}
        </td>
      </tr>
    </table>

    <table class="box-table" style="margin-top:14px;">
      <tr>
        <th style="width:50%;">Diteruskan Kepada (Unit / Pejabat)</th>
        <th style="width:50%;">Instruksi / Isi Disposisi Pimpinan</th>
      </tr>
      <tr>
        <td>
          <div style="font-weight:700;font-size:11pt;">${escapeHtml(disposisi.tujuan_unit || '-')}</div>
          <div style="margin-top:4px;color:#3f3f46;">${escapeHtml(disposisi.pejabat_penerima || '-')}</div>
          <div style="margin-top:10px;font-size:9.5pt;">Status Tindak Lanjut: <strong>${escapeHtml(disposisi.status_disposisi || 'Menunggu')}</strong></div>
        </td>
        <td style="white-space:pre-line;">${escapeHtml(disposisi.instruksi || '-')}</td>
      </tr>
    </table>

    <table class="box-table" style="margin-top:14px;">
      <tr>
        <th style="width:50%;">Pelaksana Ditugaskan (Waka / Kepala TU)</th>
        <th style="width:50%;">Catatan Penugasan Unit</th>
      </tr>
      <tr>
        <td>
          ${
            pelaksanaList.length > 0
              ? `<ul style="margin:0;padding-left:18px;">${pelaksanaList.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>`
              : '<em style="color:#71717a;">Belum ditugaskan ke pelaksana unit</em>'
          }
          ${disposisi.ditugaskan_oleh ? `<div style="margin-top:8px;font-size:9pt;color:#52525b;">Ditunjuk oleh: ${escapeHtml(disposisi.ditugaskan_oleh)}</div>` : ''}
        </td>
        <td>${escapeHtml(disposisi.catatan_waka || 'Belum ada catatan tambahan dari pejabat unit.')}</td>
      </tr>
    </table>

    <div class="sig-row">
      <div class="qr-box">
        <div class="qr-svg">${qrSvg}</div>
        <div class="qr-meta">
          <strong>QR Verifikasi Lembar Disposisi</strong>
          Validasi resmi Sistem Disposisi SMK Telkom Purwokerto.<br/>
          No. Surat: ${escapeHtml(disposisi.nomor_surat || '-')}
        </div>
      </div>
      <div class="ttd-block">
        <div>${escapeHtml(KOP_SEKOLAH.kota)}, ${escapeHtml(tanggalHariIni)}</div>
        <div>${escapeHtml(approverHeading)}</div>
        <div class="ttd-space">
          <span class="ttd-stamp">ACC ${escapeHtml(approverUpper)} · TERVERIFIKASI</span>
        </div>
        <div class="ttd-name">${escapeHtml(approverNama)}</div>
        ${approverNip ? `<div class="ttd-nip">NIP. ${escapeHtml(approverNip)}</div>` : ''}
      </div>
    </div>
  </div>
</body>
</html>`;
}

/** @param {{ type?: string, categoryTitle?: string, records?: Array<Record<string, any>>, monthLabel?: string, unitLabel?: string, qrSvg?: string }} [options] */
export function buildReportPrintHtml({
  type = 'masuk',
  categoryTitle = '',
  records = [],
  monthLabel = 'Semua Bulan',
  unitLabel = 'Semua Unit',
  qrSvg = '',
} = {}) {
  const titleMap = {
    masuk: 'LAPORAN BUKU AGENDA SURAT MASUK',
    keluar: 'LAPORAN BUKU AGENDA SURAT KELUAR',
    disposisi: 'LAPORAN REKAPITULASI LEMBAR DISPOSISI',
    rekap: categoryTitle
      ? `LAPORAN REKAPITULASI — ${categoryTitle.toUpperCase()}`
      : 'LAPORAN REKAPITULASI PERSURATAN TERPADU',
  };
  const tanggalCetak = formatTanggalIndonesia(new Date().toISOString().slice(0, 10));

  let headerRow = '';
  let bodyRows = '';

  if (type === 'masuk') {
    headerRow = `
      <tr>
        <th style="width:4%;">No</th>
        <th style="width:10%;">Tgl Surat</th>
        <th style="width:17%;">Nomor Surat</th>
        <th style="width:16%;">Asal Surat</th>
        <th style="width:16%;">Ditujukan Kepada</th>
        <th style="width:10%;">Unit</th>
        <th style="width:18%;">Perihal</th>
        <th style="width:9%;">Status</th>
      </tr>`;
    bodyRows = records
      .map(
        (r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(r.tgl_surat || '-')}</td>
        <td><strong>${escapeHtml(r.nomor_surat || '-')}</strong></td>
        <td>${escapeHtml(r.asal_surat || '-')}</td>
        <td>${escapeHtml(r.ditujukan_kepada_utama || 'Kepala Sekolah & Petugas Administrasi')}</td>
        <td>${escapeHtml(r.unit_pengirim || '-')}</td>
        <td>${escapeHtml(r.perihal || '-')}</td>
        <td>${escapeHtml(r.status_surat || 'Diterima')}</td>
      </tr>`
      )
      .join('');
  } else if (type === 'keluar') {
    headerRow = `
      <tr>
        <th style="width:4%;">No</th>
        <th style="width:11%;">Tgl Surat</th>
        <th style="width:20%;">Nomor Surat</th>
        <th style="width:12%;">Unit</th>
        <th style="width:18%;">Ditujukan Kepada</th>
        <th style="width:23%;">Perihal</th>
        <th style="width:12%;">Status</th>
      </tr>`;
    bodyRows = records
      .map(
        (r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(r.tgl_surat || '-')}</td>
        <td><strong>${escapeHtml(r.nomor_surat || '-')}</strong></td>
        <td>${escapeHtml(r.unit_pengirim || '-')}</td>
        <td>${escapeHtml(r.ditujukan_kepada || '-')}</td>
        <td>${escapeHtml(r.perihal || '-')}</td>
        <td>${escapeHtml(r.status_surat || 'Terkirim')}</td>
      </tr>`
      )
      .join('');
  } else if (type === 'rekap') {
    headerRow = `
      <tr>
        <th style="width:4%;">No</th>
        <th style="width:15%;">Kategori</th>
        <th style="width:10%;">Tanggal</th>
        <th style="width:18%;">Nomor Surat / Resi</th>
        <th style="width:11%;">Unit</th>
        <th style="width:16%;">Pihak / Petugas</th>
        <th style="width:18%;">Perihal</th>
        <th style="width:8%;">Status</th>
      </tr>`;
    bodyRows = records
      .map(
        (r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>
          <strong>${escapeHtml(r.grup_rekap || r.kategori_rekap || '-')}</strong>
          ${
            r.jenis_surat_rekap && r.jenis_surat_rekap !== (r.grup_rekap || '')
              ? `<br/><span style="font-size:8.5pt;color:#52525b;">${escapeHtml(r.jenis_surat_rekap)}</span>`
              : ''
          }
        </td>
        <td>${escapeHtml(r.tgl_rekap || r.tgl_surat || '-')}</td>
        <td>${escapeHtml(r.nomor_resmi || r.nomor_surat || '-')}</td>
        <td>${escapeHtml(r.unit_kerja || r.unit_pengirim || '-')}</td>
        <td>${escapeHtml(r.pengirim_penerima || '-')}</td>
        <td>${escapeHtml(r.perihal_rekap || r.perihal || '-')}</td>
        <td>${escapeHtml(r.status_rekap || r.status_surat || '-')}</td>
      </tr>`
      )
      .join('');
  } else {
    headerRow = `
      <tr>
        <th style="width:4%;">No</th>
        <th style="width:16%;">Nomor Surat</th>
        <th style="width:15%;">Asal Surat</th>
        <th style="width:12%;">Unit Tujuan</th>
        <th style="width:23%;">Instruksi Pimpinan</th>
        <th style="width:14%;">Pelaksana</th>
        <th style="width:8%;">Tenggat</th>
        <th style="width:8%;">Status</th>
      </tr>`;
    bodyRows = records
      .map(
        (r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${escapeHtml(r.nomor_surat || '-')}</strong></td>
        <td>${escapeHtml(r.asal_surat || '-')}</td>
        <td>${escapeHtml(r.tujuan_unit || '-')}</td>
        <td>${escapeHtml(r.instruksi || '-')}</td>
        <td>${escapeHtml(
          Array.isArray(r.ditugaskan_kepada_nama) && r.ditugaskan_kepada_nama.length > 0
            ? r.ditugaskan_kepada_nama.join(', ')
            : 'Belum ditugaskan'
        )}</td>
        <td>${escapeHtml(r.tenggat_waktu || '-')}</td>
        <td>${escapeHtml(r.status_disposisi || 'Menunggu')}</td>
      </tr>`
      )
      .join('');
  }

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${titleMap[type] || 'Laporan Administrasi'} — SMK Telkom Purwokerto</title>
  <style>
    ${SHARED_PRINT_CSS}
    @page { size: landscape; margin: 0; }
  </style>
</head>
<body data-smktel-multipage="true">
  <div class="page-sheet landscape">
    ${buildKopHeaderHtml()}
    <div class="doc-title">
      <h1>${titleMap[type] || 'LAPORAN ADMINISTRASI PERSURATAN'}</h1>
      <p>Periode: <strong>${escapeHtml(monthLabel)}</strong> &nbsp;|&nbsp; Unit Kerja: <strong>${escapeHtml(unitLabel)}</strong> &nbsp;|&nbsp; Total Data: <strong>${records.length}</strong></p>
    </div>

    <table class="box-table">
      <thead>${headerRow}</thead>
      <tbody>
        ${bodyRows || `<tr><td colspan="${type === 'keluar' ? 7 : 8}" style="text-align:center;padding:18px;color:#71717a;">Tidak ada data pada filter bulan dan unit yang dipilih.</td></tr>`}
      </tbody>
    </table>

    <div class="sig-row">
      <div class="qr-box">
        <div class="qr-svg">${qrSvg}</div>
        <div class="qr-meta">
          <strong>Verifikasi Laporan Resmi</strong>
          Dicetak dari Sistem Administrasi SMK Telkom Purwokerto pada ${escapeHtml(tanggalCetak)}.<br/>
          Filter: ${escapeHtml(monthLabel)} · ${escapeHtml(unitLabel)}
        </div>
      </div>
      <div class="ttd-block">
        <div>${escapeHtml(KOP_SEKOLAH.kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div>Mengetahui, Kepala SMK Telkom Purwokerto</div>
        <div class="ttd-space">
          <span class="ttd-stamp">DOKUMEN REKAP RESMI</span>
        </div>
        <div class="ttd-name">${escapeHtml(KOP_SEKOLAH.kepalaSekolah)}</div>
        <div class="ttd-nip">NIP. ${escapeHtml(KOP_SEKOLAH.nipKepalaSekolah)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function buildBuktiResiPrintHtml({ ticket, qrSvg = '' }) {
  const tanggalCetak = formatTanggalIndonesia(new Date().toISOString().slice(0, 10));
  const kategoriMap = {
    guru: 'Guru & Pegawai Internal',
    'siswa-alumni': 'Siswa & Alumni',
    mahasiswa: 'Mahasiswa / Kampus',
    tamu: 'Tamu / Instansi Luar',
  };
  const kategoriLabel =
    kategoriMap[ticket.kategori_pemohon] ||
    (String(ticket.kode_tiket || '').startsWith('GURU-')
      ? 'Guru & Pegawai Internal'
      : 'Tamu / Layanan Publik');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Bukti Resi ${escapeHtml(ticket.kode_tiket || '')}</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  <div class="page-sheet">
    ${buildKopHeaderHtml()}
    <div class="doc-title">
      <h1>BUKTI RESI PELACAKAN LAYANAN SURAT</h1>
      <p>Kode Resi: <strong style="font-size:13pt;letter-spacing:0.06em;color:#CD0B20;">${escapeHtml(ticket.kode_tiket || '-')}</strong></p>
    </div>

    <table class="box-table">
      <tr><th style="width:32%;">Kode Resi Pelacakan</th><td><strong>${escapeHtml(ticket.kode_tiket || '-')}</strong></td></tr>
      <tr><th>Kategori Pemohon</th><td>${escapeHtml(kategoriLabel)}</td></tr>
      <tr><th>Jenis Layanan</th><td>${escapeHtml(ticket.jenis_layanan || '-')}</td></tr>
      <tr><th>Asal / Instansi / Unit</th><td>${escapeHtml(ticket.instansi || '-')}</td></tr>
      <tr><th>Unit Tujuan</th><td>${escapeHtml(ticket.unit_tujuan || '-')}</td></tr>
      <tr><th>Ringkasan Perihal</th><td>${escapeHtml(ticket.perihal_singkat || ticket.perihal || '-')}</td></tr>
      <tr><th>Status Terkini</th><td><strong>${escapeHtml(ticket.status_tiket || 'Diajukan')}</strong></td></tr>
      ${ticket.nomor_registrasi ? `<tr><th>Nomor Surat Resmi</th><td><strong>${escapeHtml(ticket.nomor_registrasi)}</strong></td></tr>` : ''}
      ${ticket.catatan_admin ? `<tr><th>Catatan Tata Usaha</th><td>${escapeHtml(ticket.catatan_admin)}</td></tr>` : ''}
    </table>

    <div class="sig-row">
      <div class="qr-box">
        <div class="qr-svg">${qrSvg}</div>
        <div class="qr-meta">
          <strong>Pindai untuk Verifikasi Resi</strong>
          Masukkan kode <strong>${escapeHtml(ticket.kode_tiket || '-')}</strong> pada menu Lacak Resi di Portal Layanan Publik SMK Telkom Purwokerto.
        </div>
      </div>
      <div class="ttd-block">
        <div>${escapeHtml(KOP_SEKOLAH.kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div>Pelayanan Tata Usaha</div>
        <div class="ttd-space">
          <span class="ttd-stamp">RESI DIGITAL SAH</span>
        </div>
        <div class="ttd-name">Tata Usaha SMK Telkom Purwokerto</div>
        <div class="ttd-nip">Layanan Administrasi Terpadu</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Generate a Word-compatible (.doc) official template for any letter schema in LAYANAN_SURAT_SCHEMAS.
 * If the schema is 'guru-surat-tugas', renders the exact SURAT TUGAS layout with the 4-column table & SPPD visum box.
 */
export function buildTemplateSuratDocHtml(schema) {
  if (!schema) return '';
  if (schema.id === 'kartu-syarat-ijazah') {
    return buildKartuSyaratIjazahPrintHtml({
      surat: { kartu_blanko_mode: true },
      forWord: true,
    });
  }
  if (schema.id === 'guru-surat-tugas') {
    return buildSuratTugasPrintHtml({
      surat: {
        nomor_surat: 'SMKTel.1589R/UM000/KS-00/12/2026',
        tgl_surat: new Date().toISOString().slice(0, 10),
        daftar_petugas: [
          { nama: 'Fendi Riawan, S.Kom', nip: '22000005', keterangan: '-' },
          { nama: 'Puas Triawan, S.Kom, M.Kom', nip: '26970046', keterangan: '-' },
          { nama: 'Joshua Putra Fesha, S.Kom', nip: '26040005', keterangan: '-' },
        ],
        nama_kegiatan: 'Mengikuti pelatihan Robotic - Training Tour 2026 PT Alpha Mechatronic',
        tgl_pelaksanaan: 'Kamis - Jumat, 03 - 04 Desember 2026',
        waktu_kegiatan: 'Pukul 08.00 WIB s.d selesai',
        tempat_kegiatan: 'Ruang D.1.2, C. 1.1, B. 1.4 SMK Telkom Purwokerto',
      },
      forWord: true,
    });
  }

  const tanggalCetak = formatTanggalIndonesia(new Date().toISOString().slice(0, 10));
  const fieldsRows = (schema.fields || [])
    .filter((f) => f.type !== 'file')
    .map(
      (f) => `
      <tr>
        <td class="lbl" style="width:210px;">${escapeHtml(f.label)}</td>
        <td class="sep">:</td>
        <td>....................................................................................</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Template Resmi — ${escapeHtml(schema.title)}</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  <div class="page-sheet">
    ${buildKopHeaderHtml()}
    <div class="doc-title" style="margin-top:12px;">
      <h1>${escapeHtml(schema.title.toUpperCase())}</h1>
      <p>Nomor : SMKTel.____/${escapeHtml((schema.unit_tujuan || 'UM/UM').split('/')[1] || 'UM')}000/KS-00/12/2026</p>
    </div>

    <p style="margin:14px 0 10px;">
      Yang bertanda tangan di bawah ini Kepala SMK Telkom Purwokerto menerangkan / menyatakan dengan sesungguhnya bahwa:
    </p>

    <table class="meta-table" style="margin-left:8px;margin-bottom:18px;">
      ${fieldsRows}
    </table>

    <p style="text-align:justify;margin:14px 0;">
      ${escapeHtml(schema.shortDesc || 'Dokumen ini diterbitkan secara resmi untuk dipergunakan sebagaimana mestinya.')}
      Demikian surat ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.
    </p>

    <div class="sig-row" style="margin-top:32px;">
      <div style="font-size:9pt;color:#52525b;">
        <em>Template Draf Resmi (${escapeHtml(schema.kodeRingkas || 'FORM')}) · Unit ${escapeHtml(schema.unit_tujuan || 'Umum/UM')}</em>
      </div>
      <div class="ttd-block">
        <div>${escapeHtml(KOP_SEKOLAH.kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div>Kepala Sekolah</div>
        <div class="ttd-space"></div>
        <div class="ttd-name">${escapeHtml(KOP_SEKOLAH.kepalaSekolah)}</div>
        <div class="ttd-nip">NIP. ${escapeHtml(KOP_SEKOLAH.nipKepalaSekolah)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadHtmlAsWordDoc(html, filename = 'Surat-Resmi-SMK-Telkom.doc') {
  if (typeof document === 'undefined' || !html) return;
  const blob = new Blob(['\uFEFF', html], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.doc') ? filename : `${filename}.doc`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Trigger download of either a custom uploaded template file/dataUrl or the generated Word-compatible (.doc) template.
 */
export function downloadTemplateSuratDoc(schema, customTemplate = null) {
  if (typeof document === 'undefined' || !schema) return;

  // If custom uploaded file (dataUrl) exists, download it directly
  if (customTemplate?.fileDataUrl) {
    const link = document.createElement('a');
    link.href = customTemplate.fileDataUrl;
    link.setAttribute(
      'download',
      customTemplate.fileName || `Template-${schema.id}.doc`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  const html = buildTemplateSuratDocHtml(schema);
  downloadHtmlAsWordDoc(
    html,
    `Template-${schema.kodeRingkas || 'Resmi'}-${String(schema.id || 'surat')}.doc`
  );
}

let persistentPrintIframe = null;

/**
 * Reliable A4-sized off-screen iframe print helper.
 * Uses physical 210mm x 297mm dimensions (avoiding 0x0 or wide-viewport Chrome
 * shrink-to-fit bugs) and keeps the iframe mounted while the Print Preview
 * dialog is open so interacting with "More settings" never force-closes it.
 */
export function printHtmlViaIframe(html, { paperSize = DEFAULT_PAPER_SIZE } = {}) {
  if (typeof document === 'undefined' || !html) return;

  const paper = resolvePaperSize(paperSize);
  const isLandscape =
    /@page\s*\{\s*size:\s*(?:A4\s+)?landscape/i.test(html) ||
    /class="[^"]*\bpage-sheet\b[^"]*\blandscape\b/i.test(html);
  const frameWidthMm = isLandscape ? paper.heightMm : paper.widthMm;
  const frameHeightMm = isLandscape ? paper.widthMm : paper.heightMm;

  if (persistentPrintIframe && persistentPrintIframe.parentNode) {
    persistentPrintIframe.parentNode.removeChild(persistentPrintIframe);
    persistentPrintIframe = null;
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'smktel-print-frame';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = `${frameWidthMm}mm`;
  iframe.style.height = `${frameHeightMm}mm`;
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // ignore print errors
    }
  };

  iframe.onload = () => {
    setTimeout(triggerPrint, 240);
  };

  persistentPrintIframe = iframe;
  document.body.appendChild(iframe);
  iframe.srcdoc = html;
}
