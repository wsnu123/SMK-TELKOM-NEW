import QRCode from 'qrcode';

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
  kontak: 'Telp. (0281) 632138 · Website: smktelkom-pwt.sch.id · Email: info@smktelkom-pwt.sch.id',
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

export function formatTanggalIndonesia(dateStr) {
  if (!dateStr) return '-';
  const raw = String(dateStr).slice(0, 10);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return raw;
  const [, year, month, day] = match;
  const monthIdx = Number(month) - 1;
  return `${Number(day)} ${BULAN_ID[monthIdx] || month} ${year}`;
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
  if (record.kategori_rekap === 'Surat Tugas Karyawan SMK Telkom') return true;
  if (record.kode_formulir === 'guru-surat-tugas') return true;
  const combined = `${record.jenis_layanan || ''} ${record.perihal || ''} ${record.kategori_surat || ''}`.toLowerCase();
  return combined.includes('surat tugas') || combined.includes('perjalanan dinas') || combined.includes('penugasan');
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
    text.includes('skhun');

  if (isUmum && sourceType === 'tiket') {
    return 'Surat Umum';
  }
  return sourceType === 'keluar' ? 'Surat Keluar' : 'Surat Umum';
}

/**
 * Build unified Rekapitulasi records across Surat Masuk, Surat Keluar,
 * Surat Tugas Karyawan SMK Telkom, and Surat Umum (including Guru submissions).
 * @param {{ suratMasukList?: Array<Record<string, any>>, suratKeluarList?: Array<Record<string, any>>, guestTickets?: Array<Record<string, any>> }} [options]
 */
export function buildUnifiedRekapRecords({
  suratMasukList = [],
  suratKeluarList = [],
  guestTickets = [],
} = {}) {
  const result = [];
  const seenNumbers = new Set();

  // 1. Agenda Surat Masuk
  for (const m of suratMasukList) {
    const nomor = m.nomor_surat || '-';
    result.push({
      ...m,
      rekap_id: `masuk-${m.id || nomor}`,
      kategori_rekap: 'Surat Masuk',
      sumber_data: 'Agenda Masuk',
      tgl_rekap: m.tgl_surat || (typeof m.created_at === 'string' ? m.created_at.slice(0, 10) : ''),
      nomor_resmi: nomor,
      unit_kerja: m.unit_pengirim || 'Umum/UM',
      pengirim_penerima: m.asal_surat || '-',
      ditujukan_kepada_utama: m.ditujukan_kepada_utama || 'Kepala Sekolah & Super Admin',
      perihal_rekap: m.perihal || '-',
      status_rekap: m.status_surat || 'Diterima',
      raw_record: m,
      print_mode: 'masuk',
    });
  }

  // 2. Agenda Surat Keluar (termasuk yang otomatis masuk dari pengajuan guru atau diinput TU)
  for (const k of suratKeluarList) {
    const nomor = k.nomor_surat || '-';
    if (nomor && nomor !== '-') seenNumbers.add(nomor);
    if (k.kode_tiket_sumber) seenNumbers.add(k.kode_tiket_sumber);

    const isTugas = isSuratTugasRecord(k);
    const text = `${k.perihal || ''} ${k.jenis_layanan || ''}`.toLowerCase();
    const isSuratUmum =
      !isTugas &&
      (k.kategori_rekap === 'Surat Umum' ||
        text.includes('surat keterangan') ||
        text.includes('rekomendasi') ||
        text.includes('izin') ||
        text.includes('cuti') ||
        text.includes('berita acara'));

    // Every outgoing letter is recorded in its primary category;
    // Furthermore, if it's Surat Tugas or Surat Umum, we also tag its secondary applicability
    const primaryCat = isTugas
      ? 'Surat Tugas Karyawan SMK Telkom'
      : isSuratUmum
      ? 'Surat Umum'
      : 'Surat Keluar';

    result.push({
      ...k,
      rekap_id: `keluar-${k.id || nomor}`,
      kategori_rekap: primaryCat,
      termasuk_surat_keluar: true,
      sumber_data: k.kode_tiket_sumber ? `Pengajuan Guru (${k.kode_tiket_sumber})` : 'Agenda Keluar',
      tgl_rekap: k.tgl_surat || (typeof k.created_at === 'string' ? k.created_at.slice(0, 10) : ''),
      nomor_resmi: nomor,
      unit_kerja: k.unit_pengirim || 'Umum/UM',
      pengirim_penerima: k.ditujukan_kepada || '-',
      ditujukan_kepada_utama: k.ditujukan_kepada || '-',
      perihal_rekap: k.perihal || '-',
      status_rekap: k.status_surat || 'Terkirim',
      raw_record: k,
      print_mode: isTugas ? 'surat-tugas' : 'keluar',
    });
  }

  // 3. Pengajuan Guru & Layanan Persuratan yang belum memiliki duplikat di suratKeluarList
  for (const t of guestTickets) {
    if (!t) continue;
    const isAlreadyInKeluar =
      (t.kode_tiket && seenNumbers.has(t.kode_tiket)) ||
      (t.nomor_registrasi && seenNumbers.has(t.nomor_registrasi));
    if (isAlreadyInKeluar) continue;

    // Skip facility booking tickets from letter recapitulation
    if (t.jenis_layanan === 'Peminjaman Fasilitas' || t.fasilitas) continue;

    const isTugas = isSuratTugasRecord(t);
    const isSuratMasukTamu = t.jenis_layanan === 'Pengajuan Surat Dinas' && t.kategori_pemohon !== 'guru';
    const primaryCat = isSuratMasukTamu
      ? 'Surat Masuk'
      : isTugas
      ? 'Surat Tugas Karyawan SMK Telkom'
      : 'Surat Umum';

    const tgl =
      typeof t.created_at === 'string' && /^\d{4}-\d{2}-\d{2}/.test(t.created_at)
        ? t.created_at.slice(0, 10)
        : new Date().toISOString().slice(0, 10);

    const nomor =
      t.nomor_registrasi ||
      t.nomor_surat_tamu ||
      `SMKTel.${String(t.kode_tiket || '001').slice(-4)}/UM000/KS-00/12/2026`;

    result.push({
      ...t,
      rekap_id: `tiket-${t.kode_tiket || t.id}`,
      kategori_rekap: primaryCat,
      termasuk_surat_keluar: t.kategori_pemohon === 'guru',
      sumber_data:
        t.kategori_pemohon === 'guru'
          ? `Pengajuan Guru (${t.kode_tiket})`
          : `Portal Layanan (${t.kode_tiket})`,
      tgl_rekap: tgl,
      tgl_surat: tgl,
      nomor_surat: nomor,
      nomor_resmi: nomor,
      unit_kerja: t.unit_tujuan || 'Umum/UM',
      unit_pengirim: t.unit_tujuan || 'Umum/UM',
      pengirim_penerima: `${t.nama_pengirim || '-'} (${t.instansi || 'SMK Telkom'})`,
      ditujukan_kepada: `${t.nama_pengirim || '-'} (${t.instansi || 'SMK Telkom'})`,
      ditujukan_kepada_utama:
        primaryCat === 'Surat Masuk'
          ? 'Kepala Sekolah & Super Admin'
          : `${t.nama_pengirim || '-'}`,
      perihal_rekap: t.perihal || t.jenis_layanan || '-',
      status_rekap: t.status_tiket || 'Diajukan',
      raw_record: {
        ...t,
        tgl_surat: tgl,
        nomor_surat: nomor,
        unit_pengirim: t.unit_tujuan || 'Umum/UM',
        ditujukan_kepada: t.nama_pengirim || '-',
      },
      print_mode: isTugas ? 'surat-tugas' : primaryCat === 'Surat Masuk' ? 'masuk' : 'keluar',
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
      r.ditujukan_kepada_utama || 'Kepala Sekolah & Super Admin',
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
      'Kategori Rekapitulasi',
      'Tanggal',
      'Nomor Surat / Registrasi',
      'Sumber Data',
      'Unit Kerja',
      'Pengirim / Penerima / Petugas',
      'Tujuan Utama',
      'Perihal',
      'Status',
    ];
    rows = records.map((r, idx) => [
      idx + 1,
      r.kategori_rekap || '-',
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
  @page { margin: 14mm 16mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    font-family: 'Times New Roman', Georgia, serif;
    color: #18181b;
    background: #ffffff;
    font-size: 11.5pt;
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
  .doc-title h1 { font-size: 13.5pt; margin: 0; text-transform: uppercase; letter-spacing: 0.04em; text-decoration: underline; }
  .doc-title p { font-size: 11pt; margin: 3px 0 0; color: #18181b; }
  .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  .meta-table td { padding: 3px 4px; vertical-align: top; }
  .meta-table td.lbl { width: 135px; font-weight: 600; }
  .meta-table td.sep { width: 14px; }
  .box-table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  .box-table th, .box-table td { border: 1px solid #18181b; padding: 6px 9px; vertical-align: top; text-align: left; }
  .box-table th { background: #f4f4f5; font-weight: 700; font-size: 10pt; text-align: center; }
  .tugas-table { width: 100%; border-collapse: collapse; margin: 8px 0 14px; }
  .tugas-table th, .tugas-table td { border: 1px solid #18181b; padding: 5px 10px; font-size: 11pt; }
  .tugas-table th { font-weight: 700; text-align: center; background: #fafafa; }
  .visum-table { width: 100%; border-collapse: collapse; margin-top: 22px; page-break-inside: avoid; }
  .visum-table td { border: 1px solid #18181b; padding: 5px 10px; vertical-align: top; width: 50%; font-size: 10.5pt; }
  .sig-row { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 24px; gap: 24px; page-break-inside: avoid; }
  .qr-box { display: flex; align-items: center; gap: 10px; border: 1px solid #d4d4d8; padding: 8px 10px; border-radius: 6px; max-width: 320px; }
  .qr-svg svg { width: 72px; height: 72px; display: block; }
  .qr-meta { font-family: 'Segoe UI', Arial, sans-serif; font-size: 7.8pt; color: #3f3f46; line-height: 1.35; }
  .qr-meta strong { color: #18181b; display: block; font-size: 8.2pt; margin-bottom: 2px; }
  .ttd-block { text-align: left; min-width: 240px; }
  .ttd-space { height: 60px; display: flex; align-items: center; }
  .ttd-stamp { font-family: 'Segoe UI', Arial, sans-serif; font-size: 7.5pt; color: #CD0B20; border: 1.5px dashed #CD0B20; padding: 3px 8px; border-radius: 4px; font-weight: 700; letter-spacing: 0.04em; }
  .ttd-name { font-weight: 700; text-decoration: underline; }
  .ttd-nip { font-size: 10.5pt; font-weight: 700; color: #18181b; }
  .badge-pill { display: inline-block; padding: 2px 8px; border-radius: 4px; font-family: 'Segoe UI', Arial, sans-serif; font-size: 8pt; font-weight: 700; border: 1px solid #d4d4d8; background: #f4f4f5; }
  .badge-red { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
  .badge-green { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
  @media print {
    body { background: #fff; }
    .page-sheet { padding: 0; max-width: none; }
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
      petugasRows.push({
        nama: p.nama || '-',
        nip: p.nip || '-',
        keterangan: p.keterangan || '-',
      });
    }
  } else {
    const primaryName =
      findDetail(['nama lengkap', 'nama']) ||
      surat.nama_pengirim ||
      (surat.ditujukan_kepada ? String(surat.ditujukan_kepada).split('(')[0].trim() : '') ||
      'Fendi Riawan, S.Kom';
    const primaryNip =
      findDetail(['nip']) ||
      surat.submitted_by_nip ||
      surat.nip ||
      (String(surat.instansi || '').match(/\((\d+)\)/)?.[1]) ||
      '22000005';
    const primaryKet = findDetail(['keterangan', 'jabatan']) || '-';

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
        // Support format "Nama (NIP)" or "Nama - NIP"
        const matchNip = line.match(/^(.+?)\s*[-–(]\s*(\d{5,})\s*\)?$/);
        if (matchNip) {
          petugasRows.push({
            nama: matchNip[1].trim(),
            nip: matchNip[2].trim(),
            keterangan: '-',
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

  const hariTanggal =
    findDetail(['tanggal pelaksanaan', 'hari, tanggal', 'hari']) ||
    surat.tgl_pelaksanaan ||
    formatTanggalIndonesia(surat.tgl_surat || new Date().toISOString().slice(0, 10));

  const waktu =
    findDetail(['waktu', 'jam']) ||
    surat.waktu_kegiatan ||
    'Pukul 08.00 WIB s.d selesai';

  const tempat =
    findDetail(['tempat', 'penyelenggara', 'lokasi']) ||
    surat.tempat_kegiatan ||
    surat.penyelenggara ||
    'Ruang D.1.2, C. 1.1, B. 1.4 SMK Telkom Purwokerto';

  return {
    petugasRows,
    namaKegiatan,
    hariTanggal,
    waktu,
    tempat,
  };
}

/**
 * Exact print formatter for SURAT TUGAS SMK Telkom Purwokerto
 * matching the official school document reference (/public/assets/aistudio/image_f288bf7d.png).
 */
export function buildSuratTugasPrintHtml({ surat, qrSvg = '' }) {
  const tanggalCetak = formatTanggalIndonesia(
    surat?.tgl_surat || new Date().toISOString().slice(0, 10)
  );
  const nomorSurat =
    surat?.nomor_surat ||
    surat?.nomor_registrasi ||
    'SMKTel.1589R/UM000/KS-00/12/2026';

  const { petugasRows, namaKegiatan, hariTanggal, waktu, tempat } =
    parseSuratTugasDetails(surat);

  // Format activity sentence cleanly
  const cleanActivity = String(namaKegiatan || '')
    .replace(/^Pengajuan Surat Tugas\s*\/?\s*Perjalanan Dinas\s*·?\s*/i, '')
    .replace(/^Surat Tugas\s*[:·-]?\s*/i, '')
    .trim();
  const activityLead = /^mengikuti\b/i.test(cleanActivity)
    ? cleanActivity
    : `Mengikuti ${cleanActivity}`;

  const rowsHtml = petugasRows
    .map(
      (p, idx) => `
      <tr>
        <td style="text-align:center;width:8%;">${idx + 1}.</td>
        <td style="width:47%;">${escapeHtml(p.nama)}</td>
        <td style="text-align:center;width:25%;">${escapeHtml(p.nip)}</td>
        <td style="text-align:center;width:20%;">${escapeHtml(p.keterangan || '-')}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>SURAT TUGAS — ${escapeHtml(nomorSurat)}</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  <div class="page-sheet">
    ${buildKopHeaderHtml()}

    <div class="doc-title" style="margin-top:10px;margin-bottom:18px;">
      <h1>SURAT TUGAS</h1>
      <p>Nomor &nbsp;:&nbsp; ${escapeHtml(nomorSurat)}</p>
    </div>

    <p style="margin:0 0 8px;">
      Yang bertanda tangan di bawah ini Kepala Sekolah SMK Telkom Purwokerto, dengan ini memberikan tugas kepada :
    </p>

    <table class="tugas-table">
      <thead>
        <tr>
          <th style="width:8%;">No</th>
          <th style="width:47%;">Nama</th>
          <th style="width:25%;">NIP</th>
          <th style="width:20%;">Keterangan</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <p style="margin:12px 0 8px;text-align:justify;">
      ${escapeHtml(activityLead)}, yang akan dilaksanakan pada:
    </p>

    <table class="meta-table" style="margin-left:4px;margin-bottom:14px;">
      <tr>
        <td class="lbl" style="width:140px;font-weight:400;">Hari, Tanggal</td>
        <td class="sep">:</td>
        <td>${escapeHtml(hariTanggal)}</td>
      </tr>
      <tr>
        <td class="lbl" style="width:140px;font-weight:400;">Waktu</td>
        <td class="sep">:</td>
        <td>${escapeHtml(waktu)}</td>
      </tr>
      <tr>
        <td class="lbl" style="width:140px;font-weight:400;">Tempat</td>
        <td class="sep">:</td>
        <td>${escapeHtml(tempat)}</td>
      </tr>
    </table>

    <p style="margin:12px 0 18px;text-align:justify;">
      Demikian Surat Tugas ini dibuat untuk digunakan sebagaimana mestinya dan dilaksanakan dengan penuh tanggung jawab.
    </p>

    <div class="sig-row" style="margin-top:18px;align-items:flex-start;">
      <div class="ttd-block">
        <div>${escapeHtml(KOP_SEKOLAH.kota)}, ${escapeHtml(tanggalCetak)}</div>
        <div>Kepala Sekolah</div>
        <div class="ttd-space">
          <span class="ttd-stamp">TTD RESMI · TERVERIFIKASI</span>
        </div>
        <div class="ttd-name">${escapeHtml(KOP_SEKOLAH.kepalaSekolah)}</div>
        <div class="ttd-nip">NIP. ${escapeHtml(KOP_SEKOLAH.nipKepalaSekolah)}</div>
      </div>

      <div class="qr-box" style="margin-top:12px;">
        <div class="qr-svg">${qrSvg}</div>
        <div class="qr-meta">
          <strong>QR Verifikasi Surat Tugas</strong>
          Dokumen sah SMK Telkom Purwokerto.<br/>
          No: ${escapeHtml(nomorSurat)}
        </div>
      </div>
    </div>

    <!-- Tabel SPPD / Visum Perjalanan Dinas (Sesuai Format Resmi SMK Telkom Purwokerto) -->
    <table class="visum-table">
      <tr>
        <td>
          <strong>Tiba di</strong> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${escapeHtml(tempat)}
        </td>
        <td>
          <strong>Berangkat dari</strong> : ${escapeHtml(tempat)}
        </td>
      </tr>
      <tr>
        <td>Pada Tanggal &nbsp;:</td>
        <td>Pada Tanggal &nbsp;&nbsp;&nbsp;:</td>
      </tr>
      <tr>
        <td style="height:105px;display:table-cell;vertical-align:top;">
          <div>Tanda Tangan &amp; Stempel</div>
          <div style="margin-top:58px;letter-spacing:1px;">................................................</div>
        </td>
        <td style="height:105px;display:table-cell;vertical-align:top;">
          <div>Tanda Tangan &amp; Stempel</div>
          <div style="margin-top:58px;letter-spacing:1px;">................................................</div>
        </td>
      </tr>
    </table>

    <!-- Bagian Visum Pejabat / Panitia Penyelenggara -->
    <div style="margin-top:18px;padding-top:12px;border-top:1px dashed #a1a1aa;page-break-inside:avoid;">
      <table class="meta-table" style="width:75%;margin-bottom:0;">
        <tr>
          <td class="lbl" style="width:140px;font-weight:400;">Tiba di</td>
          <td class="sep">:</td>
          <td>............................................................</td>
        </tr>
        <tr>
          <td class="lbl" style="width:140px;font-weight:400;">Pada Tanggal</td>
          <td class="sep">:</td>
          <td>............................................................</td>
        </tr>
        <tr>
          <td class="lbl" style="width:140px;font-weight:400;">Pejabat/Panitia</td>
          <td class="sep">:</td>
          <td>............................................................</td>
        </tr>
        <tr>
          <td class="lbl" style="width:140px;font-weight:400;">Tanda Tangan</td>
          <td class="sep">:</td>
          <td>............................................................</td>
        </tr>
      </table>
    </div>
  </div>
</body>
</html>`;
}

export function buildSuratResmiPrintHtml({ surat, mode = 'keluar', qrSvg = '' }) {
  // Automatically render the official SURAT TUGAS layout when printing a Surat Tugas
  if (mode !== 'masuk' && (mode === 'surat-tugas' || isSuratTugasRecord(surat))) {
    return buildSuratTugasPrintHtml({ surat, qrSvg });
  }

  const isMasuk = mode === 'masuk';
  const tanggalCetak = formatTanggalIndonesia(surat.tgl_surat || new Date().toISOString().slice(0, 10));
  const tujuanAtauAsalLabel = isMasuk ? 'Asal Surat / Instansi' : 'Ditujukan Kepada';
  const tujuanAtauAsalVal = isMasuk ? surat.asal_surat : surat.ditujukan_kepada;
  const tujuanSuratMasuk = surat.ditujukan_kepada_utama || 'Kepala Sekolah & Super Admin';
  const docHeading = isMasuk ? 'LEMBAR REGISTRASI AGENDA SURAT MASUK' : 'SURAT DINAS RESMI';

  return `<!DOCTYPE html>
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
        <tr><td class="lbl">Perihal</td><td class="sep">:</td><td><strong>${escapeHtml(surat.perihal || '-')}</strong></td></tr>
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

    <div class="sig-row">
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
        <div>Kepala SMK Telkom Purwokerto,</div>
        <div class="ttd-space">
          <span class="ttd-stamp">TERVERIFIKASI DIGITAL · E-SIGN</span>
        </div>
        <div class="ttd-name">${escapeHtml(KOP_SEKOLAH.kepalaSekolah)}</div>
        <div class="ttd-nip">NIP. ${escapeHtml(KOP_SEKOLAH.nipKepalaSekolah)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function buildLembarDisposisiPrintHtml({ disposisi, qrSvg = '' }) {
  const pelaksanaList = Array.isArray(disposisi.ditugaskan_kepada_nama)
    ? disposisi.ditugaskan_kepada_nama
    : [];
  const tanggalTenggat = formatTanggalIndonesia(disposisi.tenggat_waktu);
  const tanggalHariIni = formatTanggalIndonesia(new Date().toISOString().slice(0, 10));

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
        <td><strong>Kepala Sekolah &amp; Super Admin SMK Telkom Purwokerto</strong></td>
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
        <th>Status ACC Kepala Sekolah</th>
        <td>
          <span class="badge-pill ${disposisi.acc_kepsek ? 'badge-green' : ''}">
            ${disposisi.acc_kepsek ? 'DI-ACC KEPALA SEKOLAH' : 'MENUNGGU ACC'}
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
        <div>Kepala SMK Telkom Purwokerto,</div>
        <div class="ttd-space">
          <span class="ttd-stamp">ACC KEPALA SEKOLAH · TERVERIFIKASI</span>
        </div>
        <div class="ttd-name">${escapeHtml(disposisi.acc_kepsek_oleh || KOP_SEKOLAH.kepalaSekolah)}</div>
        <div class="ttd-nip">NIP. ${escapeHtml(KOP_SEKOLAH.nipKepalaSekolah)}</div>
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
        <td>${escapeHtml(r.ditujukan_kepada_utama || 'Kepala Sekolah & Super Admin')}</td>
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
        <td><strong>${escapeHtml(r.kategori_rekap || '-')}</strong></td>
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
    @page { size: A4 landscape; margin: 12mm 14mm; }
    ${SHARED_PRINT_CSS}
  </style>
</head>
<body>
  <div class="page-sheet landscape">
    ${buildKopHeaderHtml()}
    <div class="doc-title">
      <h1>${titleMap[type] || 'LAPORAN ADMINISTRASI PERSURATAN'}</h1>
      <p>Periode: <strong>${escapeHtml(monthLabel)}</strong> &nbsp;|&nbsp; Unit Kerja: <strong>${escapeHtml(unitLabel)}</strong> &nbsp;|&nbsp; Total Data: <strong>${records.length}</strong></p>
    </div>

    <table class="box-table">
      <thead>${headerRow}</thead>
      <tbody>
        ${bodyRows || `<tr><td colspan="8" style="text-align:center;padding:18px;color:#71717a;">Tidak ada data pada filter bulan dan unit yang dipilih.</td></tr>`}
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
  const blob = new Blob(['\uFEFF', html], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `Template-${schema.kodeRingkas || 'Resmi'}-${String(schema.id || 'surat')}.doc`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Safe iframe-based print helper (never relies on window.open popup windows).
 */
export function printHtmlViaIframe(html) {
  if (typeof document === 'undefined') return;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  setTimeout(triggerPrint, 300);
}
