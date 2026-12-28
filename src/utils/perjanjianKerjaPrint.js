/**
 * Generator HTML Resmi Siap Cetak / PDF / Word untuk Dokumen Perjanjian Kerja
 * SMK Telkom Purwokerto:
 * 1. Perjanjian Kerja Tenaga Profesional Full Time (Pasal 1-10 + Pertelaan)
 * 2. Perjanjian Kerja Tenaga Pendidik Paruh Waktu (Pasal 1-17 + Lampiran Pertelaan)
 */

const HARI_INDO = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_INDO = [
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

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function terbilangAngka(num) {
  const n = Math.floor(Math.abs(Number(num) || 0));
  const satuan = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas',
  ];
  if (n === 0) return 'Nol';
  if (n < 12) return satuan[n];
  if (n < 20) return `${satuan[n - 10]} Belas`;
  if (n < 100) {
    const puluh = Math.floor(n / 10);
    const sisa = n % 10;
    return `${satuan[puluh]} Puluh${sisa ? ` ${satuan[sisa]}` : ''}`;
  }
  if (n < 200) return `Seratus${n % 100 ? ` ${terbilangAngka(n % 100)}` : ''}`;
  if (n < 1000) {
    const ratus = Math.floor(n / 100);
    const sisa = n % 100;
    return `${satuan[ratus]} Ratus${sisa ? ` ${terbilangAngka(sisa)}` : ''}`;
  }
  if (n < 2000) return `Seribu${n % 1000 ? ` ${terbilangAngka(n % 1000)}` : ''}`;
  if (n < 1000000) {
    const ribu = Math.floor(n / 1000);
    const sisa = n % 1000;
    return `${terbilangAngka(ribu)} Ribu${sisa ? ` ${terbilangAngka(sisa)}` : ''}`;
  }
  return String(n);
}

export function parseIsoDateParts(isoDate) {
  const m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) {
    return {
      valid: false,
      hari: '................',
      tglNum: 0,
      tglStr: '..',
      tglTerbilang: '................',
      bulanNum: 0,
      bulanStr: '..',
      bulanNama: '................',
      tahunNum: 0,
      tahunTerbilang: '................',
      dmyDash: '..-..-....',
      longIndo: '................',
    };
  }
  const yyyy = Number(m[1]);
  const mm = Number(m[2]);
  const dd = Number(m[3]);
  const dt = new Date(yyyy, mm - 1, dd);
  const hari = HARI_INDO[dt.getDay()] || '';
  const bulanNama = BULAN_INDO[mm - 1] || m[2];
  return {
    valid: true,
    hari,
    tglNum: dd,
    tglStr: String(dd).padStart(2, '0'),
    tglTerbilang: terbilangAngka(dd),
    bulanNum: mm,
    bulanStr: String(mm).padStart(2, '0'),
    bulanNama,
    tahunNum: yyyy,
    tahunTerbilang: terbilangAngka(yyyy),
    dmyDash: `${String(dd).padStart(2, '0')}-${String(mm).padStart(2, '0')}-${yyyy}`,
    longIndo: `${dd} ${bulanNama} ${yyyy}`,
  };
}

export function formatRupiahDisplay(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed || trimmed === '-') return '-';
  if (/^rp/i.test(trimmed)) return trimmed;
  const digits = trimmed.replace(/[.\s]/g, '').replace(/,00$/, '');
  if (/^\d+$/.test(digits)) {
    const num = Number(digits);
    if (!Number.isNaN(num)) {
      return `Rp ${num.toLocaleString('id-ID')}`;
    }
  }
  return trimmed;
}

export function generateAutoNomorPerjanjian(noUrut, isoDate) {
  const safeUrut = String(noUrut || '001').trim() || '001';
  const parts = parseIsoDateParts(isoDate);
  const month = parts.valid ? parts.bulanStr : String(new Date().getMonth() + 1).padStart(2, '0');
  const year = parts.valid ? String(parts.tahunNum) : String(new Date().getFullYear());
  return `SMKTEL.${safeUrut}/SDM000/KS-00/${month}/${year}`;
}

function hasWaliKelasFilled(rec) {
  const raw = String(rec?.tunjangan_walas ?? '').trim().toLowerCase();
  if (!raw) return false;
  if (raw === '-' || raw === '0' || raw === 'rp 0' || raw === 'rp0' || raw === 'nihil' || raw === 'tidak' || raw === 'tidak ada') {
    return false;
  }
  return true;
}

function renderParafFooterRow(label1 = 'PIHAK PERTAMA', label2 = 'PIHAK KEDUA') {
  return `
    <tfoot>
      <tr>
        <td class="doc-print-foot">
          <div class="paraf-wrap">
            <table class="paraf-table">
              <tr>
                <td class="paraf-label">${escapeHtml(label1)}</td>
                <td class="paraf-colon">:</td>
                <td class="paraf-cell"></td>
              </tr>
              <tr>
                <td class="paraf-label">${escapeHtml(label2)}</td>
                <td class="paraf-colon">:</td>
                <td class="paraf-cell"></td>
              </tr>
            </table>
          </div>
        </td>
      </tr>
    </tfoot>
  `;
}

function renderKopHeaderSection({
  kopTopCm = 5.0,
  showKopGuide = false,
  kopMode = 'fisik',
  logoDataUrl = '',
} = {}) {
  const parsedTop = Number(kopTopCm);
  const safeTopCm = Number.isFinite(parsedTop)
    ? Math.min(8.0, Math.max(1.0, Math.round(parsedTop * 10) / 10))
    : 5.0;
  // Halaman 1 memiliki @page margin-top 1.8cm; sisanya diisi spacer agar judul pas di bawah kop fisik
  const spacerCm = Math.max(0.2, Math.round((safeTopCm - 1.8) * 100) / 100);
  const topLabel = safeTopCm.toFixed(1).replace('.', ',');

  if (kopMode === 'digital') {
    const logoSrc = logoDataUrl || '/logo-smk-telkom.png';
    return `
      <div class="kop-digital-wrap">
        <div class="kop-digital-ribbon"></div>
        <table class="kop-digital-table">
          <tr>
            <td class="kop-digital-logo-cell">
              <img src="${escapeHtml(logoSrc)}" alt="SMK Telkom Purwokerto" class="kop-digital-logo" />
            </td>
            <td class="kop-digital-text-cell">
              <div class="kop-ypt">YAYASAN PENDIDIKAN TELKOM</div>
              <div class="kop-school">SMK Telkom Purwokerto</div>
              <div class="kop-akred">Terakreditasi A</div>
              <div class="kop-prodi">Program Studi Keahlian :</div>
              <div class="kop-prodi-list">(1) Pengembangan Perangkat Lunak dan Gim (PPLG) &nbsp;(2) Teknik Jaringan Komputer dan Telekomunikasi (TJKT)</div>
              <div class="kop-addr">Jl. DI Panjaitan No. 128 Purwokerto 53147 Telp. 0281 - 632138</div>
              <div class="kop-web">http://www.smktelkom-pwt.sch.id &nbsp;&nbsp; e: office@smktelkom-pwt.sch.id</div>
            </td>
          </tr>
        </table>
        <div class="kop-digital-line"></div>
      </div>
    `;
  }

  return `
    <div class="kop-fisik-spacer" style="height:${spacerCm}cm;">
      ${
        showKopGuide
          ? `<div class="kop-guide-box">Area Kop Surat Fisik — Halaman 1 Saja (${escapeHtml(topLabel)} cm dari tepi atas kertas · Halaman 2 dst. polos tanpa kop)</div>`
          : ''
      }
    </div>
  `;
}

const KOP_SHARED_CSS = `
    .kop-fisik-spacer {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 0 4px 0;
    }
    .kop-guide-box {
      width: 100%;
      height: calc(100% - 6px);
      min-height: 26px;
      border: 1.5px dashed #d4d4d8;
      border-radius: 6px;
      background: repeating-linear-gradient(-45deg, #fafafa, #fafafa 6px, #f4f4f5 6px, #f4f4f5 12px);
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 4px 10px;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 8.5pt;
      color: #71717a;
    }
    .kop-digital-wrap {
      margin: 0 0 10px 0;
    }
    .kop-digital-ribbon {
      height: 14px;
      background: linear-gradient(90deg, #e5e7eb 0%, #e5e7eb 14%, #b91c1c 18%, #c8102e 100%);
      margin-bottom: 6px;
      border-radius: 2px;
    }
    .kop-digital-table {
      width: 100%;
      border-collapse: collapse;
    }
    .kop-digital-logo-cell {
      width: 72px;
      vertical-align: middle;
      text-align: left;
      padding-right: 8px;
    }
    .kop-digital-logo {
      max-width: 66px;
      max-height: 58px;
      object-fit: contain;
    }
    .kop-digital-text-cell {
      text-align: center;
      vertical-align: middle;
      font-family: Arial, Calibri, sans-serif;
      line-height: 1.24;
      color: #111;
    }
    .kop-ypt { font-size: 8.5pt; font-weight: 700; letter-spacing: 0.04em; }
    .kop-school { font-size: 15pt; font-weight: 800; letter-spacing: 0.01em; margin: 1px 0; }
    .kop-akred { font-size: 8.5pt; font-weight: 700; }
    .kop-prodi { font-size: 7.5pt; font-weight: 700; margin-top: 1px; }
    .kop-prodi-list { font-size: 7.3pt; }
    .kop-addr { font-size: 7.5pt; margin-top: 1px; }
    .kop-web { font-size: 7.5pt; font-weight: 600; }
    .kop-digital-line {
      border-top: 2px solid #c8102e;
      margin-top: 6px;
    }
    @page Section1 {
      size: 21cm 29.7cm;
      margin: 1.8cm 2.0cm 1.6cm 2.0cm;
    }
    div.Section1 {
      page: Section1;
    }
    .doc-print-shell {
      width: 100%;
      border-collapse: collapse;
      border: 0;
    }
    .doc-print-shell > tbody > tr > td.doc-print-body {
      padding: 0;
      border: 0;
      vertical-align: top;
    }
    .doc-print-shell > tfoot {
      display: table-footer-group;
    }
    .doc-print-shell > tfoot > tr > td.doc-print-foot {
      padding: 10px 0 0 0;
      border: 0;
      vertical-align: bottom;
    }
    @media print {
      .kop-guide-box { display: none !important; }
      body { background: #fff !important; padding: 0 !important; }
      .sheet { max-width: none !important; padding: 0 !important; box-shadow: none !important; }
    }
`;

function buildFullTimeHtml(rec, kopOptions = {}) {
  const tgl = parseIsoDateParts(rec.tanggal_perjanjian);
  const tglMulai = parseIsoDateParts(rec.tanggal_mulai);
  const tglSelesai = parseIsoDateParts(rec.tanggal_selesai);
  const tglPenetapan = parseIsoDateParts(rec.tanggal_penetapan || rec.tanggal_perjanjian);

  const nomor = rec.nomor_surat || 'SMKTEL......./SDM000/KS-00/..../............';
  const namaKepsek = rec.nama_kepsek || 'Aris Puji Santoso, S.Kom., M.M';
  const nipKepsek = rec.nip_kepsek || '07790022';
  const nama = rec.nama || '................................';
  const namaUpper = String(nama).toUpperCase();
  const nik = rec.nik || '-';
  const nip = rec.nip || '-';
  const ttl = rec.tempat_tanggal_lahir || '-';
  const profesi = rec.profesi || 'Guru';
  const includeWaliKelas = hasWaliKelasFilled(rec);
  const baseProfesiClean = String(rec.profesi_fungsional || profesi || 'Guru')
    .replace(/\s*dan\s+wali\s+kelas/gi, '')
    .trim() || 'Guru';
  const profesiPertelaan = includeWaliKelas
    ? `${baseProfesiClean} dan Wali Kelas`
    : baseProfesiClean;
  const pendidikan = rec.pendidikan || '-';
  const alamat = rec.alamat || '-';
  const posisiJabatan = rec.posisi_jabatan || '-';
  const jangkaWaktu = rec.jangka_waktu || '12 bulan';
  const lokasiKerja = rec.lokasi_kerja || 'SMK Telkom Purwokerto';

  const namaBank = rec.nama_bank || '-';
  const cabangBank = rec.cabang_bank || 'Purwokerto';
  const atasNama = rec.atas_nama_rekening || nama;
  const noRekening = rec.nomor_rekening || '-';
  const npwp = rec.npwp || '-';

  const tunjanganDasar = formatRupiahDisplay(rec.tunjangan_dasar);
  const insentifPremium = formatRupiahDisplay(rec.insentif_premium);
  const tunjanganFungsional = formatRupiahDisplay(rec.tunjangan_fungsional);
  const tunjanganStruktural = formatRupiahDisplay(rec.tunjangan_struktural);
  const tunjanganWalas = formatRupiahDisplay(rec.tunjangan_walas);
  const uangKompensasi = rec.uang_kompensasi ? formatRupiahDisplay(rec.uang_kompensasi) : '';

  const periodeMulaiText = tglMulai.valid ? tglMulai.longIndo : rec.tanggal_mulai || '6 Januari 2026';
  const periodeSelesaiText = tglSelesai.valid ? tglSelesai.longIndo : rec.tanggal_selesai || '31 Desember 2026';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Perjanjian Kerja Full Time - ${escapeHtml(nama)}</title>
  <style>
    @page { size: A4 portrait; margin: 18mm 20mm 16mm 20mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: Calibri, "Segoe UI", Arial, sans-serif;
      font-size: 10.5pt;
      line-height: 1.42;
      color: #111;
      background: #fff;
    }
    .sheet {
      width: 100%;
      max-width: 170mm;
      margin: 0 auto;
    }
    .doc-title {
      text-align: center;
      font-weight: 700;
      font-size: 11pt;
      line-height: 1.38;
      margin-bottom: 4px;
    }
    .title-rule {
      border: 0;
      border-top: 2px solid #111;
      border-bottom: 1px solid #111;
      height: 4px;
      margin: 5px 0 4px;
    }
    .doc-nomor {
      text-align: center;
      font-weight: 700;
      font-size: 10.5pt;
      margin-bottom: 14px;
    }
    p {
      margin: 0 0 8px 0;
      text-align: justify;
    }
    .party-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 8px;
    }
    .party-table td {
      vertical-align: top;
      padding: 1.5px 2px;
      text-align: justify;
    }
    .party-roman {
      width: 22px;
      font-weight: 700;
    }
    .ident-table {
      width: 100%;
      border-collapse: collapse;
      margin: 2px 0 6px 0;
    }
    .ident-table td {
      vertical-align: top;
      padding: 1.5px 2px;
    }
    .ident-label { width: 155px; }
    .ident-colon { width: 12px; text-align: center; }
    .pasal-head {
      text-align: center;
      font-weight: 700;
      margin: 14px 0 6px;
      page-break-after: avoid;
      break-after: avoid;
    }
    ol.alpha-list, ol.num-list {
      margin: 3px 0 8px 0;
      padding-left: 20px;
    }
    ol.alpha-list { list-style-type: lower-alpha; }
    ol.num-list { list-style-type: decimal; }
    ol.alpha-list li, ol.num-list li {
      margin-bottom: 3.5px;
      text-align: justify;
      padding-left: 3px;
    }
    .ayat-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 5px;
    }
    .ayat-table td {
      vertical-align: top;
      padding: 2px 2px;
      text-align: justify;
    }
    .ayat-num {
      width: 26px;
      white-space: nowrap;
    }
    .bank-table {
      width: 100%;
      border-collapse: collapse;
      margin: 4px 0 6px 14px;
    }
    .bank-table td {
      padding: 1.5px 3px;
      vertical-align: top;
    }
    .bank-alpha { width: 18px; }
    .bank-label { width: 135px; }
    .bank-colon { width: 12px; }
    .sig-grid {
      width: 100%;
      border-collapse: collapse;
      margin-top: 18px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sig-grid td {
      width: 50%;
      vertical-align: top;
      text-align: left;
      padding: 4px 10px;
    }
    .sig-space { height: 64px; }
    .sig-name {
      font-weight: 700;
      text-decoration: underline;
    }
    .ket-box {
      margin-top: 14px;
      font-size: 9.8pt;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .paraf-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 4px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .paraf-table {
      border-collapse: collapse;
      font-size: 9pt;
    }
    .paraf-label {
      padding: 3px 6px;
      text-align: right;
      white-space: nowrap;
    }
    .paraf-colon { padding: 3px 4px; }
    .paraf-cell {
      width: 46px;
      height: 22px;
      border: 1px solid #111;
    }
    .page-break {
      page-break-before: always;
      break-before: page;
    }
    .pertelaan-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 12px;
      font-size: 10pt;
    }
    .pertelaan-table td {
      border: 1px solid #111;
      padding: 5px 7px;
      vertical-align: top;
    }
    .pertelaan-no {
      width: 28px;
      text-align: center;
    }
    .pertelaan-key { width: 38%; }
    .inner-kv {
      width: 100%;
      border-collapse: collapse;
    }
    .inner-kv td {
      border: none !important;
      padding: 1.5px 0 !important;
    }
    .sub-indent { padding-left: 16px !important; }
${KOP_SHARED_CSS}
    @media screen {
      body { background: #f4f4f5; padding: 14px 0; }
      .sheet {
        background: #fff;
        padding: 18mm 20mm;
        box-shadow: 0 4px 20px rgba(0,0,0,0.08);
      }
    }
  </style>
</head>
<body data-smktel-multipage="true">
  <div class="sheet Section1">
    <table class="doc-print-shell">
      ${renderParafFooterRow('PIHAK PERTAMA', 'PIHAK KEDUA')}
      <tbody>
        <tr>
          <td class="doc-print-body">
    ${renderKopHeaderSection(kopOptions)}
    <div class="doc-title">
      PERJANJIAN KERJA<br />
      ANTARA<br />
      SMK TELKOM PURWOKERTO<br />
      DENGAN<br />
      ${escapeHtml(namaUpper)}<br />
      SEBAGAI<br />
      TENAGA PROFESIONAL FULL TIME
    </div>
    <hr class="title-rule" />
    <div class="doc-nomor">NOMOR : ${escapeHtml(nomor)}</div>

    <p>
      Pada hari ini <strong>${escapeHtml(tgl.hari)}</strong> Tanggal <strong>${escapeHtml(tgl.tglTerbilang)}</strong>
      Bulan <strong>${escapeHtml(tgl.bulanNama)}</strong> Tahun <strong>${escapeHtml(tgl.tahunTerbilang)}</strong>
      (${escapeHtml(tgl.dmyDash)}) bertempat di SMK Telkom Purwokerto, antara pihak-pihak :
    </p>

    <table class="party-table">
      <tr>
        <td class="party-roman">I.</td>
        <td>
          <strong>SMK TELKOM PURWOKERTO</strong> yang didirikan berdasarkan Akta Notaris atau Pendirian Sekolah
          <strong><em>nomor: 130/103/I/1993</em></strong> yang diselenggarakan oleh Yayasan Pendidikan Telkom di Bandung
          Provinsi Jawa Barat yang dalam perbuatan hukum ini diwakili secara sah oleh
          <strong>${escapeHtml(namaKepsek)}</strong> jabatan <strong>KEPALA SEKOLAH SMK TELKOM PURWOKERTO</strong>,
          selanjutnya dalam Perjanjian Kerja ini disebut <strong>PIHAK PERTAMA</strong>.
        </td>
      </tr>
      <tr>
        <td class="party-roman">II.</td>
        <td>
          <table class="ident-table">
            <tr>
              <td class="ident-label">Nama / NIK (KTP)</td>
              <td class="ident-colon">:</td>
              <td><strong>${escapeHtml(nama)}</strong> / ${escapeHtml(nik)}</td>
            </tr>
            <tr>
              <td class="ident-label">Tempat/ Tanggal lahir</td>
              <td class="ident-colon">:</td>
              <td>${escapeHtml(ttl)}</td>
            </tr>
            <tr>
              <td class="ident-label">Profesi</td>
              <td class="ident-colon">:</td>
              <td>${escapeHtml(profesi)}</td>
            </tr>
            <tr>
              <td class="ident-label">Pendidikan</td>
              <td class="ident-colon">:</td>
              <td>${escapeHtml(pendidikan)}</td>
            </tr>
            <tr>
              <td class="ident-label">Alamat</td>
              <td class="ident-colon">:</td>
              <td>${escapeHtml(alamat)}</td>
            </tr>
          </table>
          <p>
            Dalam perbuatan hukum ini bertindak untuk dan atas nama diri sendiri, selanjutnya dalam Perjanjian Kerja ini
            disebut <strong>PIHAK KEDUA</strong>.
          </p>
        </td>
      </tr>
    </table>

    <p>
      Selanjutnya PIHAK PERTAMA dan PIHAK KEDUA secara masing-masing disebut <strong>&ldquo;PIHAK&rdquo;</strong>,
      dan bersama-sama disebut <strong>&ldquo;PARA PIHAK&rdquo;</strong>.
    </p>

    <p>
      <strong>PARA PIHAK</strong> sepakat untuk mengikatkan diri dalam Perjanjian Kerja dengan mempertimbangkan
      ketentuan dan syarat-syarat sebagai berikut :
    </p>
    <ol class="alpha-list">
      <li>bahwa pada Sekolah <strong>SMK Telkom Purwokerto</strong> terdapat posisi sebagai <strong>${escapeHtml(profesiPertelaan)}</strong> yang perlu diisi.</li>
      <li>bahwa untuk memenuhi kebutuhan tenaga dimaksud pada butir a. di atas, PIHAK PERTAMA bermaksud merekrut PIHAK KEDUA.</li>
      <li>bahwa PIHAK KEDUA bersedia direkrut dan bekerja pada PIHAK PERTAMA dengan status sebagai Tenaga Profesional Full Time.</li>
    </ol>

    <p>
      Berdasarkan pertimbangan tersebut di atas, telah dicapai kata sepakat dan dengan ini <strong>PARA PIHAK</strong>
      menyatakan mengikatkan diri satu kepada yang lain dalam suatu hubungan kerja melalui Perjanjian Kerja antara
      SMK Telkom Purwokerto dengan <strong>${escapeHtml(nama)}</strong> sebagai Tenaga Profesional <em>Full Time</em>
      (yang selanjutnya disebut <strong>&ldquo;Perjanjian&rdquo;</strong>) dengan ketentuan-ketentuan dan syarat-syarat
      sebagai berikut:
    </p>

    <!-- PASAL 1 -->
    <div class="pasal-head">Pasal 1<br />LINGKUP TUGAS PEKERJAAN</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">1)</td>
        <td>
          PIHAK PERTAMA memberikan tugas pekerjaan kepada PIHAK KEDUA sebagaimana PIHAK KEDUA menerima tugas pekerjaan dari
          PIHAK PERTAMA sebagai <strong>Tenaga Profesional Full Time</strong> untuk melaksanakan tugas sebagai
          <strong>${escapeHtml(profesiPertelaan)}</strong> dengan lingkup pekerjaan sebagai berikut:
          <p style="margin-top:6px;margin-bottom:3px;"><strong>${includeWaliKelas ? 'A. Tugas sebagai Guru' : 'Tugas sebagai Guru'}</strong></p>
          <ol class="alpha-list">
            <li>Membuat perangkat pembelajaran Alur Tujuan Pembelajaran (ATP) dan Tujuan Pembelajaran, alat evaluasi, alat peraga, media pembelajaran modul atau kelengkapan lain untuk efektifnya proses KBM.</li>
            <li>Melaksanakan proses KBM sesuai jadwal yang ditetapkan.</li>
            <li>Melaksanakan kegiatan penilaian/evaluasi pembelajaran.</li>
            <li>Membuat analisis hasil belajar, penilaian tindakan kelas untuk perbaikan lebih lanjut.</li>
            <li>Melaksanakan program remedial dan pengayaan.</li>
            <li>Melaksanakan program semester.</li>
            <li>Mengisi jurnal kelas dan agenda kegiatan mengajar.</li>
            <li>Mengisi daftar nilai siswa dan absensi siswa.</li>
            <li>Membuat catatan kemajuan belajar, kesulitan belajar, analisis siswa atau kejadian yang menonjol bila ada dan bila perlu melaporkan ke Kepala Sekolah untuk penanganan lebih lanjut.</li>
            <li>Pengenalan dan pendalaman karakter tiap siswa di kelas yang dibinanya.</li>
            <li>Memantau perilaku siswa dalam rangka pembinaan dan bimbingan belajar.</li>
            <li>Memantau pengelolaan kelas tentang kebersihan, kelengkapan sarana kelas, piket kelas dan lain-lain untuk kenyamanan pembelajaran di kelas.</li>
            <li>Membuat hasil penilaian akademik, untuk penilaian formatif, sumatif maupun akhir jenjang.</li>
            <li>Berkoordinasi dengan orang tua siswa dan Kepala Sekolah untuk penanganan lebih lanjut siswa di kelas yang dibinanya.</li>
            <li>Mengisi dan membagi laporan hasil evaluasi belajar siswa sesuai panduan akademik.</li>
            <li>Menginventarisasi data kemajuan studi siswa dan melaporkannya kepada Kepala Sekolah.</li>
            <li>Mendampingi kegiatan siswa.</li>
            <li>Dalam menjalankan tugasnya guru produktif berkoordinasi dengan Kepala Program Jurusan dan guru non produktif berkoordinasi dengan Waka Kurikulum.</li>
            <li>Berperan aktif sesuai unit penugasannya.</li>
          </ol>

          ${
            includeWaliKelas
              ? `
          <p style="margin-top:6px;margin-bottom:3px;"><strong>B. Tugas Sebagai Wali Kelas</strong></p>
          <ol class="alpha-list">
            <li>Menyelenggarakan administrasi kelas;</li>
            <li>Memberikan motivasi kepada siswa agar belajar sungguh-sungguh baik di sekolah maupun di luar sekolah;</li>
            <li>Memantapkan siswa di kelas, dalam melaksanakan tatakrama, sopan santun, tata tertib, baik di sekolah maupun di luar sekolah;</li>
            <li>Menangani/mengatasi hambatan dan gangguan terhadap kelancaran kegiatan kelas dan atau kegiatan sekolah;</li>
            <li>Mengerahkan siswa di kelas untuk mengikuti kegiatan-kegiatan sekolah, seperti upacara bendera, pengajian rutin, perlombaan, dan sebagainya;</li>
            <li>Membimbing siswa di kelas dalam melaksanakan kegiatan ekstrakurikuler, pemilihan ketua kelas, pemilihan siswa berprestasi, acara kelas, dan sebagainya;</li>
            <li>Melakukan home visit (kunjungan rumah/orangtua/wali murid);</li>
            <li>Memberikan masukan dalam penentuan kenaikan kelas bagi siswa di kelas;</li>
            <li>Mengisi/membagikan buku laporan pendidikan (rapor) kepada orangtua/wali murid;</li>
            <li>Mengarahkan siswa agar peduli terhadap kebersihan dan peduli terhadap lingkungan;</li>
            <li>Membuat laporan tertulis secara rutin setiap bulan.</li>
          </ol>
          `
              : ''
          }
        </td>
      </tr>
      <tr>
        <td class="ayat-num">2)</td>
        <td>
          Atas kesepakatan <strong>PARA PIHAK</strong> untuk kepentingan SMK Telkom Purwokerto, sewaktu-waktu
          <strong>PIHAK PERTAMA</strong> dapat mengubah, menambah, dan atau mengurangi tugas tersebut pada ayat (1) Pasal
          ini, baik secara langsung maupun tidak langsung yang mempunyai kaitan dengan tugas pokok SMK Telkom Purwokerto.
        </td>
      </tr>
    </table>

    <!-- PASAL 2 -->
    <div class="pasal-head">Pasal 2<br />SIFAT HUBUNGAN KERJA</div>
    <p>
      PIHAK KEDUA sepakat bahwa hubungan kerja dalam Perjanjian Kerja ini adalah hubungan kerja sebagai Tenaga Profesional
      Full Time yang tidak dipersiapkan dan / atau dimaksud untuk diangkat sebagai Calon Pegawai atau Pegawai Tetap pada
      <strong>PIHAK PERTAMA</strong>.
    </p>

    <!-- PASAL 3 -->
    <div class="pasal-head">Pasal 3<br />JANGKA WAKTU PERJANJIAN KERJA</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1)</td>
        <td>Perjanjian Kerja ini diadakan dan berlaku terhitung mulai <strong>${escapeHtml(periodeMulaiText)}</strong> sampai dengan <strong>${escapeHtml(periodeSelesaiText)}</strong>.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2)</td>
        <td>Jangka waktu sebagaimana dimaksud pada ayat (1) Pasal ini dapat diperpanjang apabila ada permintaan dari salah satu pihak dan adanya kesepakatan dari <strong>PARA PIHAK</strong> untuk memperpanjang jangka waktu Perjanjian Kerja.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3)</td>
        <td>Apabila <strong>PARA PIHAK</strong> mengajukan permintaan perpanjangan jangka waktu kerja sebagaimana dimaksud pada ayat (2) Pasal ini, permintaan tersebut wajib diajukan secara tertulis, selambat-lambatnya 30 (tiga puluh) hari sebelum berakhirnya jangka waktu Perjanjian Kerja.</td>
      </tr>
      <tr>
        <td class="ayat-num">(4)</td>
        <td>Proses dan hal-hal terkait dengan perpanjangan jangka waktu Perjanjian Kerja berpedoman pada ketentuan yang berlaku pada <strong>PIHAK PERTAMA</strong>.</td>
      </tr>
    </table>

    <!-- PASAL 4 -->
    <div class="pasal-head">Pasal 4<br />HAK BAGI PIHAK KEDUA</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1)</td>
        <td>
          <strong>PIHAK KEDUA</strong> dalam melaksanakan tugas pekerjaan yang diberikan oleh <strong>PIHAK PERTAMA</strong>
          diberikan penghasilan dan tunjangan-tunjangan sesuai dengan ketentuan yang berlaku di YPT, yaitu:
          <ol class="alpha-list">
            <li>Gaji Bulanan, sebagaimana tercantum dalam Pertelaan Perjanjian Kerja ini.</li>
            <li>Tunjangan Hari Raya diberikan sesuai dengan kontribusi bekerja.</li>
            <li>BPJS Ketenagakerjaan sesuai dengan ketentuan; dan</li>
            <li>BPJS Kesehatan sesuai dengan ketentuan.</li>
          </ol>
        </td>
      </tr>
      <tr>
        <td class="ayat-num">(2)</td>
        <td><strong>Tunjangan Pajak Penghasilan (PPh) Pasal 21</strong> yang berkaitan dengan ayat (1) Pasal ini ditanggung oleh <strong>PIHAK PERTAMA</strong> selama <strong>PIHAK KEDUA</strong> memiliki NPWP.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3)</td>
        <td><strong>PIHAK KEDUA</strong> mendapatkan Uang Kompensasi pada saat berakhirnya Perjanjian Kerja dengan masa kerja paling sedikit 12 (dua belas) bulan besaran Uang Kompensasi 1 (satu) x upah pokok.</td>
      </tr>
    </table>

    <!-- PASAL 5 -->
    <div class="pasal-head">Pasal 5<br />KEWAJIBAN DAN TANGGUNG JAWAB PIHAK KEDUA</div>
    <p>Dalam pelaksanaan Perjanjian Kerja ini, <strong>PIHAK KEDUA</strong> mempunyai kewajiban dan tanggung jawab:</p>
    <ol class="alpha-list">
      <li>Melaksanakan tugas pekerjaan yang diberikan oleh <strong>PIHAK PERTAMA</strong>, sebagai <strong>Tenaga Profesional Full Time</strong> di Lokasi Kerja ${escapeHtml(lokasiKerja)} sebagai <strong>${escapeHtml(profesiPertelaan)}</strong>;</li>
      <li>Melaksanakan dan tunduk pada Perjanjian Kerja yang telah disepakati <strong>PARA PIHAK</strong>;</li>
      <li>Mengindahkan dan mentaati semua ketentuan/peraturan perundang-undangan yang berlaku, baik yang dikeluarkan oleh Pemerintah, YPT maupun Lembaga;</li>
      <li>Menjunjung tinggi nama baik <strong>PIHAK PERTAMA</strong> serta memegang kerahasiaan dari segala sesuatu yang diketahuinya dalam melaksanakan tugas;</li>
      <li>Mengindahkan dan mentaati petunjuk, perintah atasan serta melaksanakan tugas dengan penuh rasa tanggung jawab;</li>
      <li>Memberitahukan kepada <strong>PIHAK PERTAMA</strong> dalam hal tidak dapat melaksanakan tugas pekerjaannya;</li>
      <li>Memelihara dengan sebaik-baiknya semua peralatan dan perlengkapan kerja yang dipercayakan kepadanya;</li>
      <li>Kewajiban lain terkait dengan aturan Kepegawaian yang berlaku yang diatur dalam Kebijakan di YPT dan SMK Telkom Purwokerto;</li>
      <li>Menjaga dan memelihara semua data dan informasi khususnya yang berkaitan dengan lingkup pekerjaan <strong>PIHAK KEDUA</strong> dan YPT pada umumnya.</li>
    </ol>

    <!-- PASAL 6 -->
    <div class="pasal-head">Pasal 6<br />CARA PEMBAYARAN</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1)</td>
        <td>
          <strong>PIHAK PERTAMA</strong> akan melakukan pembayaran kepada pihak kedua sebagaimana dimaksud Pasal 4 perjanjian ini melalui:
          <table class="bank-table">
            <tr><td class="bank-alpha">a.</td><td class="bank-label">Nama Bank</td><td class="bank-colon">:</td><td>${escapeHtml(namaBank)}</td></tr>
            <tr><td class="bank-alpha">b.</td><td class="bank-label">Cabang</td><td class="bank-colon">:</td><td>${escapeHtml(cabangBank)}</td></tr>
            <tr><td class="bank-alpha">c.</td><td class="bank-label">Atas Nama</td><td class="bank-colon">:</td><td>${escapeHtml(atasNama)}</td></tr>
            <tr><td class="bank-alpha">d.</td><td class="bank-label">Nomor Rekening</td><td class="bank-colon">:</td><td>${escapeHtml(noRekening)}</td></tr>
            <tr><td class="bank-alpha">e.</td><td class="bank-label">NPWP</td><td class="bank-colon">:</td><td>${escapeHtml(npwp)}</td></tr>
          </table>
        </td>
      </tr>
      <tr>
        <td class="ayat-num">(2)</td>
        <td>Biaya transfer ditanggung oleh <strong>PIHAK KEDUA</strong>, apabila terjadi perubahan Nomor Rekening Bank maka perubahan tersebut hanya dapat dilakukan dengan persetujuan tertulis dari <strong>PIHAK KEDUA</strong> kepada <strong>PIHAK PERTAMA</strong>.</td>
      </tr>
    </table>

    <!-- PASAL 7 -->
    <div class="pasal-head">Pasal 7<br />LARANGAN BAGI PIHAK KEDUA</div>
    <p>
      Selain kewajiban dan tanggung jawab sebagaimana tersebut pada pasal-pasal Perjanjian Kerja ini, <strong>PIHAK KEDUA</strong>
      juga secara khusus menyetujui untuk dan mentaati ketentuan yang mengatur tentang larangan-larangan yang berlaku di
      YPT sebagaimana tersebut di bawah ini:
    </p>
    <ol class="alpha-list">
      <li>Menjadi Pengurus dan Anggota Organisasi Politik / Organisasi Massa yang dinyatakan terlarang oleh Pemerintah, maupun organisasi lain yang dapat mempengaruhi pelaksanaan tugas dan kewajiban sebagaimana dimaksud dalam Perjanjian Kerja;</li>
      <li>Melakukan tindakan atau kegiatan lain yang dapat merugikan nama baik YPT, Lembaga yang berada di bawah naungan YPT, Pemerintah / Negara;</li>
      <li>Bekerja di Institusi/Lembaga lain di luar YPT tanpa seizin atau sepengetahuan <strong>PIHAK PERTAMA</strong>;</li>
      <li>Mengadakan Perjanjian Kerja dengan pihak lain tanpa seizin atau sepengetahuan <strong>PIHAK PERTAMA</strong>;</li>
      <li>Larangan lainnya terkait dengan Peraturan Disiplin Pegawai yang berlaku yang diatur dalam Kebijakan di YPT.</li>
    </ol>

    <!-- PASAL 8 -->
    <div class="pasal-head">Pasal 8<br />PEMUTUSAN HUBUNGAN KERJA</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1)</td>
        <td>
          Hubungan kerja menurut Perjanjian ini setiap saat dapat diputuskan secara sepihak oleh <strong>PIHAK PERTAMA</strong>
          apabila <strong>PIHAK KEDUA</strong>:
          <ol class="alpha-list">
            <li>Dianggap lalai dalam melaksanakan tugas dan kewajiban sebagaimana dimaksud pada Pasal 1 dan 5; dan</li>
            <li>Melanggar larangan sebagaimana dimaksud pada Pasal 7.</li>
          </ol>
        </td>
      </tr>
      <tr>
        <td class="ayat-num">(2)</td>
        <td>Apabila <strong>PIHAK KEDUA</strong> karena alasan pribadi ingin memutuskan hubungan kerja, wajib mengajukan permohonan secara tertulis kepada <strong>PIHAK PERTAMA</strong> dalam jangka waktu 30 (tiga puluh) hari sebelumnya dengan mengemukakan alasannya dan putusnya hubungan kerja ditetapkan oleh <strong>PIHAK PERTAMA</strong>.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3)</td>
        <td>Dalam hal terjadi pemutusan Perjanjian Kerja karena hal-hal tersebut pada ayat (1) Pasal ini, <strong>PIHAK PERTAMA</strong> berhak secara sepihak untuk mengambil alih tugas pekerjaan <strong>PIHAK KEDUA</strong> dan <strong>PARA PIHAK</strong> sepakat untuk mengesampingkan berlakunya ketentuan Pasal 1266 KUH Perdata terhadap segala sesuatu yang bertalian dengan pemutusan Perjanjian Kerja menurut Pasal ini.</td>
      </tr>
      <tr>
        <td class="ayat-num">(4)</td>
        <td><strong>PIHAK PERTAMA</strong> dapat memutuskan hubungan kerja secara sepihak apabila <strong>PIHAK KEDUA</strong> lalai atau dengan sengaja melakukan perbuatan yang tidak terpuji yang dapat merugikan <strong>PIHAK PERTAMA</strong> secara materil atau nama baik <strong>PIHAK PERTAMA</strong>.</td>
      </tr>
      <tr>
        <td class="ayat-num">(5)</td>
        <td>Dalam hal terjadi pemutusan Perjanjian Kerja karena hal-hal tersebut pada ayat (2) Pasal ini, <strong>PIHAK KEDUA</strong> wajib membayar ganti rugi kepada <strong>PIHAK PERTAMA</strong> sebesar sisa waktu kontrak yang belum dipenuhi dikali penghasilan bulanan, kecuali apabila kewajibannya sudah dipenuhi sebelum masa waktu kontrak berakhir.</td>
      </tr>
      <tr>
        <td class="ayat-num">(6)</td>
        <td>Pemutusan hubungan kerja yang disebabkan oleh tindak pidana, tidak dapat membebaskan <strong>PIHAK KEDUA</strong> dari tuntutan pidana.</td>
      </tr>
      <tr>
        <td class="ayat-num">(7)</td>
        <td>Apabila status kepegawaian <strong>PIHAK KEDUA</strong> berubah menjadi calon pegawai tetap (capeg), maka perjanjian kerja ini berakhir dan <strong>PIHAK KEDUA</strong> mendapatkan uang kompensasi sebagaimana disebutkan dalam lampiran pertelaan kontrak amandemen secara proposional sesuai dengan peraturan perundang-undangan yang berlaku.</td>
      </tr>
      <tr>
        <td class="ayat-num">(8)</td>
        <td>Hubungan kerja ini putus demi hukum karena berakhirnya masa Perjanjian Kerja ini dan tidak dilanjutkan dengan hubungan kerja baru, maka Perjanjian Kerja ini berakhir dengan ketentuan bahwa <strong>PIHAK KEDUA</strong> wajib menyerahkan kembali semua data, barang inventaris milik <strong>PIHAK PERTAMA</strong>, Kartu Pengenal, dan lain-lain yang semula dipercayakan <strong>PIHAK PERTAMA</strong> kepada <strong>PIHAK KEDUA</strong>.</td>
      </tr>
    </table>

    <!-- PASAL 9 -->
    <div class="pasal-head">Pasal 9<br />PENYELESAIAN PERSELISIHAN</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1)</td>
        <td><strong>PARA PIHAK</strong> sepakat bahwa Perjanjian Kerjasama ini tunduk dan ditafsirkan sesuai dengan hukum yang berlaku di Republik Indonesia.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2)</td>
        <td>Dalam hal terjadi perselisihan antara <strong>PARA PIHAK</strong> terkait dengan pelaksanaan Perjanjian Kerjasama ini, akan diselesaikan secara musyawarah untuk mencapai mufakat.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3)</td>
        <td>Apabila jalan musyawarah sebagaimana dimaksud pada ayat (2) Pasal ini tidak tercapai, maka <strong>PARA PIHAK</strong> sepakat untuk menyelesaikan perselisihan tersebut melalui jalur hukum dengan sepakat memilih tempat kediaman hukum (domisili) yang umum dan tetap di Kantor Kepaniteraan Pengadilan Negeri Kota Purwokerto; Selama perselisihan masih dalam proses penyelesaian, <strong>PARA PIHAK</strong> harus tetap melaksanakan kewajiban-kewajibannya berdasarkan Perjanjian Kerjasama ini.</td>
      </tr>
    </table>

    <!-- PASAL 10 -->
    <div class="pasal-head">Pasal 10<br />PENUTUP</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1)</td>
        <td>Terhadap hal-hal yang belum di atur dan / atau apabila terjadi perubahan terhadap kesepakatan Perjanjian Kerja ini, <strong>PARA PIHAK</strong> sepakat akan dituangkan dalam Amandemen Perjanjian yang ditandatangani oleh <strong>PARA PIHAK</strong> yang menjadi satu kesatuan yang tidak terpisahkan dengan Perjanjian Kerja serta mempunyai kekuatan hukum yang sama dengan Perjanjian Kerja ini;</td>
      </tr>
      <tr>
        <td class="ayat-num">(2)</td>
        <td>Perjanjian Kerja ini dibuat rangkap 2 (dua) asli dan mempunyai kekuatan hukum yang sama setelah ditandatangani oleh <strong>PARA PIHAK</strong> di atas Materai cukup dan dibubuhi cap Lembaga oleh <strong>PIHAK PERTAMA</strong>;</td>
      </tr>
    </table>

    <p style="margin-top:8px;">
      Demikian Perjanjian Kerja ini dibuat dengan itikad baik tanpa adanya tekanan dari pihak manapun dan dalam keadaan
      sehat, baik jasmani maupun rohani untuk dipatuhi dan dilaksanakan serta berlaku dan mengikat setelah ditandatangani
      oleh PARA PIHAK;
    </p>

    <table class="sig-grid">
      <tr>
        <td>
          <strong>PIHAK PERTAMA</strong>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(namaKepsek)}</div>
          <div><strong>NIP ${escapeHtml(nipKepsek)}</strong></div>
        </td>
        <td>
          <strong>PIHAK KEDUA</strong>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(nama)}</div>
          <div><strong>NIP ${escapeHtml(nip)}</strong></div>
        </td>
      </tr>
    </table>

    <div class="ket-box">
      <strong>Keterangan :</strong>
      <ol class="num-list">
        <li>Perjanjian Kerja Rangkap kesatu, Materai ditempel pada kolom tanda tangan Pihak Kedua dan disimpan sebagai Arsip oleh Pihak Pertama.</li>
        <li>Perjanjian Kerja Rangkap kedua, Materai ditempel pada kolom tanda tangan Pihak Pertama dan disimpan sebagai Arsip oleh Pihak Kedua.</li>
      </ol>
    </div>
          </td>
        </tr>
      </tbody>
    </table>

    <!-- LAMPIRAN PERTELAAN -->
    <div class="page-break"></div>
    <table class="doc-print-shell">
      ${renderParafFooterRow('PIHAK PERTAMA', 'PIHAK KEDUA')}
      <tbody>
        <tr>
          <td class="doc-print-body">
    <div class="doc-title">
      PERTELAAN PERJANJIAN KERJA<br />
      TENAGA PROFESIONAL
    </div>
    <hr class="title-rule" />
    <div class="doc-nomor">
      NOMOR : ${escapeHtml(nomor)}<br />
      Tanggal : ${escapeHtml(tgl.valid ? tgl.longIndo : '................................')}
    </div>

    <table class="pertelaan-table">
      <tr>
        <td class="pertelaan-no">1.</td>
        <td class="pertelaan-key">
          <table class="inner-kv">
            <tr><td>Nama</td></tr>
            <tr><td>Tempat/Tanggal Lahir</td></tr>
            <tr><td>Profesi/ Fungsional</td></tr>
            <tr><td>Pendidikan</td></tr>
            <tr><td>Posisi/Jabatan</td></tr>
            <tr><td>Jangka Waktu</td></tr>
          </table>
        </td>
        <td>
          <table class="inner-kv">
            <tr><td>${escapeHtml(nama)}</td></tr>
            <tr><td>${escapeHtml(ttl)}</td></tr>
            <tr><td>${escapeHtml(profesiPertelaan)}</td></tr>
            <tr><td>${escapeHtml(pendidikan)}</td></tr>
            <tr><td>${escapeHtml(posisiJabatan)}</td></tr>
            <tr><td>${escapeHtml(jangkaWaktu)}</td></tr>
          </table>
        </td>
      </tr>
      <tr>
        <td class="pertelaan-no">2.</td>
        <td class="pertelaan-key">Lokasi Kerja</td>
        <td>${escapeHtml(lokasiKerja)}</td>
      </tr>
      <tr>
        <td class="pertelaan-no">3.</td>
        <td class="pertelaan-key">
          <table class="inner-kv">
            <tr><td>Penghasilan bulanan yang diterima :</td></tr>
            <tr><td><strong>Upah Pokok :</strong></td></tr>
            <tr><td class="sub-indent">Tunjangan Dasar</td></tr>
            <tr><td class="sub-indent">Insentif Premium</td></tr>
            <tr><td style="padding-top:6px;"><strong>Tunjangan Tidak Tetap :</strong></td></tr>
            <tr><td class="sub-indent">Tunjangan Fungsional</td></tr>
            <tr><td class="sub-indent">Tunjangan Struktural</td></tr>
            ${includeWaliKelas ? '<tr><td class="sub-indent">Tunjangan Wali Kelas</td></tr>' : ''}
          </table>
        </td>
        <td>
          <table class="inner-kv">
            <tr><td>&nbsp;</td></tr>
            <tr><td>&nbsp;</td></tr>
            <tr><td>${escapeHtml(tunjanganDasar)}</td></tr>
            <tr><td>${escapeHtml(insentifPremium)}</td></tr>
            <tr><td style="padding-top:6px;">&nbsp;</td></tr>
            <tr><td>${escapeHtml(tunjanganFungsional)}</td></tr>
            <tr><td>${escapeHtml(tunjanganStruktural)}</td></tr>
            ${includeWaliKelas ? `<tr><td>${escapeHtml(tunjanganWalas)}</td></tr>` : ''}
          </table>
        </td>
      </tr>
      <tr>
        <td class="pertelaan-no" rowspan="4"></td>
        <td class="pertelaan-key">Uang Kompensasi Pengakhiran Kontrak</td>
        <td>${escapeHtml(uangKompensasi || 'Sesuai ketentuan Pasal 4 ayat (3)')}</td>
      </tr>
      <tr>
        <td class="pertelaan-key"><strong>Fasilitas</strong></td>
        <td></td>
      </tr>
      <tr>
        <td class="pertelaan-key">a. BPJS Ketenagakerjaan</td>
        <td>JKK dan JKM ditanggung lembaga, JHT (3,7% lembaga, 2% pegawai), JP (2% lembaga, 1% pegawai)</td>
      </tr>
      <tr>
        <td class="pertelaan-key">b. BPJS Kesehatan</td>
        <td>4% ditanggung lembaga 1% ditanggung pegawai</td>
      </tr>
      <tr>
        <td class="pertelaan-no">4.</td>
        <td class="pertelaan-key">Keterangan</td>
        <td>- Dapat menerima fasilitas dan benefit lainnya sesuai ketentuan YPT dan diberikan sesuai kontribusi selama bekerja.</td>
      </tr>
    </table>

    <div style="display:flex;justify-content:flex-end;margin-top:16px;">
      <table style="border-collapse:collapse;font-size:10pt;">
        <tr><td style="padding:1px 8px 1px 0;">Ditetapkan di</td><td>: Purwokerto</td></tr>
        <tr><td style="padding:1px 8px 1px 0;">Pada tanggal</td><td>: ${escapeHtml(tglPenetapan.valid ? tglPenetapan.longIndo : '................................')}</td></tr>
      </table>
    </div>

    <table class="sig-grid" style="margin-top:10px;">
      <tr>
        <td style="text-align:center;">
          <strong>Mengetahui/ Menyetujui,<br />PIHAK KEDUA,</strong>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(namaUpper)}</div>
        </td>
        <td style="text-align:center;">
          <strong>Mengetahui/ Menyetujui,<br />PIHAK PERTAMA,<br />KEPALA SEKOLAH</strong>
          <div class="sig-space"></div>
          <div class="sig-name">${escapeHtml(String(namaKepsek).toUpperCase())}</div>
        </td>
      </tr>
    </table>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</body>
</html>`;
}

function buildParuhWaktuHtml(rec, kopOptions = {}) {
  const tgl = parseIsoDateParts(rec.tanggal_perjanjian);
  const tglMulai = parseIsoDateParts(rec.tanggal_mulai);
  const tglSelesai = parseIsoDateParts(rec.tanggal_selesai);
  const tglSeleksi = parseIsoDateParts(rec.tanggal_surat_seleksi);
  const tglSkKepsek = parseIsoDateParts(rec.sk_kepsek_tanggal);
  const tglPenetapan = parseIsoDateParts(rec.tanggal_penetapan || rec.tanggal_perjanjian);

  const nomor = rec.nomor_surat || 'SMKTEL......./SDM000/KS-00/..../............';
  const namaKepsek = rec.nama_kepsek || 'Aris Puji Santoso, S.Kom., M.M';
  const nipKepsek = rec.nip_kepsek || '07790022';
  const skKepsekNomor = rec.sk_kepsek_nomor || '0427/00/DGS-HC02/YPT/2025';
  const skKepsekTanggal = tglSkKepsek.valid ? tglSkKepsek.longIndo : rec.sk_kepsek_tanggal || '27 Juni 2025';

  const nama = rec.nama || '................................';
  const namaUpper = String(nama).toUpperCase();
  const nik = rec.nik || '-';
  const jenisKelamin = rec.jenis_kelamin || '-';
  const ttl = rec.tempat_tanggal_lahir || '-';
  const umur = rec.umur ? `${rec.umur} tahun` : '';
  const ttlUmur = umur ? `${ttl} / ${umur}` : ttl;
  const pendidikan = rec.pendidikan || '-';
  const nuptk = rec.nuptk || '-';
  const sertifikatPendidik = rec.status_sertifikat_pendidik || 'Belum memiliki';
  const pekerjaanKtp = rec.pekerjaan_ktp || 'Pegawai Swasta';
  const alamatKtp = rec.alamat || '-';
  const alamatDomisili = rec.alamat_domisili || alamatKtp;

  const mapelTugas = rec.mapel_tugas || rec.profesi || 'Guru Mata Pelajaran';
  const tahunPelajaran = rec.tahun_pelajaran || '2026/2027';
  const semesterTahun = rec.semester_tahun_pelajaran || `semester Genap Tahun Pelajaran ${tahunPelajaran}`;
  const jumlahJp = Number(rec.jumlah_jp_minggu || 3);
  const jumlahJpText = `${jumlahJp} (${terbilangAngka(jumlahJp).toLowerCase()})`;
  const menitPerJp = Number(rec.menit_per_jp || 45);
  const totalJamMinggu = rec.total_jam_minggu || '12';
  const maksJamHari = rec.maks_jam_hari || '6';
  const jadwalKerja = rec.jadwal_kerja || '07.00 s.d. 15.00 WIB';
  const lokasiKerja =
    rec.lokasi_kerja ||
    'Jl. D.I. Panjaitan No. 128, Purwokerto Kidul, Purwokerto Selatan, Kabupaten Banyumas, Jawa Tengah';
  const jabatanFungsional = rec.jabatan_fungsional || 'Non Jabatan Akademik';

  const nomorSeleksi = rec.nomor_surat_seleksi || '-';
  const tanggalSeleksiText = tglSeleksi.valid ? tglSeleksi.longIndo : rec.tanggal_surat_seleksi || '-';

  const periodeMulaiText = tglMulai.valid ? tglMulai.longIndo : rec.tanggal_mulai || '1 Januari 2027';
  const periodeSelesaiText = tglSelesai.valid ? tglSelesai.longIndo : rec.tanggal_selesai || '30 Juni 2027';

  const tanggalBayarNum = Number(rec.tanggal_bayar || 25);
  const tanggalBayarText = `${tanggalBayarNum} (${terbilangAngka(tanggalBayarNum)})`;
  const namaBank = rec.nama_bank || '-';
  const cabangBank = rec.cabang_bank || 'Purwokerto';
  const atasNama = rec.atas_nama_rekening || nama;
  const noRekening = rec.nomor_rekening || '-';
  const npwp = rec.npwp || nik;
  const upahPerJp = formatRupiahDisplay(rec.upah_per_jp || '100000');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Perjanjian Kerja Paruh Waktu - ${escapeHtml(nama)}</title>
  <style>
    @page { size: A4 portrait; margin: 18mm 20mm 16mm 20mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: Arial, Calibri, sans-serif;
      font-size: 10pt;
      line-height: 1.44;
      color: #111;
      background: #fff;
    }
    .sheet {
      width: 100%;
      max-width: 170mm;
      margin: 0 auto;
    }
    .doc-title {
      text-align: center;
      font-weight: 700;
      font-size: 11pt;
      line-height: 1.4;
      margin-bottom: 4px;
    }
    .title-rule {
      border: 0;
      border-top: 2px solid #111;
      border-bottom: 1px solid #111;
      height: 4px;
      margin: 6px 0 6px;
    }
    .doc-nomor {
      text-align: center;
      font-weight: 700;
      font-size: 10.5pt;
      margin-bottom: 14px;
    }
    p {
      margin: 0 0 8px 0;
      text-align: justify;
    }
    .party-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 8px;
    }
    .party-table td {
      vertical-align: top;
      padding: 2px 2px;
      text-align: justify;
    }
    .party-roman { width: 24px; font-weight: 700; }
    .ident-table {
      width: 100%;
      border-collapse: collapse;
      margin: 2px 0 6px 0;
    }
    .ident-table td { vertical-align: top; padding: 1.5px 2px; }
    .ident-label { width: 175px; }
    .ident-colon { width: 12px; text-align: center; }
    .pasal-head {
      text-align: center;
      font-weight: 700;
      margin: 14px 0 6px;
      page-break-after: avoid;
      break-after: avoid;
    }
    ol.alpha-list {
      margin: 3px 0 8px 0;
      padding-left: 22px;
      list-style-type: lower-alpha;
    }
    ol.alpha-list li {
      margin-bottom: 4px;
      text-align: justify;
      padding-left: 3px;
    }
    .ayat-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 5px;
    }
    .ayat-table td {
      vertical-align: top;
      padding: 2px 2px;
      text-align: justify;
    }
    .ayat-num { width: 28px; white-space: nowrap; }
    .bank-table {
      width: 100%;
      border-collapse: collapse;
      margin: 4px 0 6px 14px;
    }
    .bank-table td { padding: 1.5px 3px; vertical-align: top; }
    .bank-alpha { width: 18px; }
    .bank-label { width: 135px; }
    .bank-colon { width: 12px; }
    .sig-box-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 18px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sig-box-table td {
      width: 50%;
      border: 1px solid #111;
      padding: 10px 12px;
      text-align: center;
      vertical-align: top;
    }
    .sig-plain-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 14px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sig-plain-table td {
      width: 50%;
      text-align: center;
      vertical-align: top;
      padding: 6px 12px;
    }
    .sig-space { height: 64px; }
    .paraf-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 4px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .paraf-table { border-collapse: collapse; font-size: 8.8pt; }
    .paraf-label { padding: 3px 6px; text-align: right; white-space: nowrap; }
    .paraf-colon { padding: 3px 4px; }
    .paraf-cell { width: 52px; height: 22px; border: 1px solid #111; }
    .page-break { page-break-before: always; break-before: page; }
    .pertelaan-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 12px;
      font-size: 9.6pt;
    }
    .pertelaan-table td {
      border: 1px solid #111;
      padding: 6px 8px;
      vertical-align: top;
      text-align: justify;
    }
    .pertelaan-no { width: 28px; text-align: center !important; }
    .pertelaan-key { width: 34%; text-align: left !important; }
    .inner-kv { width: 100%; border-collapse: collapse; }
    .inner-kv td { border: none !important; padding: 1.5px 0 !important; text-align: left !important; }
${KOP_SHARED_CSS}
    @media screen {
      body { background: #f4f4f5; padding: 14px 0; }
      .sheet {
        background: #fff;
        padding: 18mm 20mm;
        box-shadow: 0 4px 20px rgba(0,0,0,0.08);
      }
    }
  </style>
</head>
<body data-smktel-multipage="true">
  <div class="sheet Section1">
    <table class="doc-print-shell">
      ${renderParafFooterRow('Paraf PIHAK PERTAMA', 'Paraf PIHAK KEDUA')}
      <tbody>
        <tr>
          <td class="doc-print-body">
    ${renderKopHeaderSection(kopOptions)}
    <div class="doc-title">
      PERJANJIAN KERJA<br />
      TENAGA PENDIDIK PARUH WAKTU<br />
      ANTARA<br />
      KEPALA SEKOLAH SMK TELKOM PURWOKERTO<br />
      DENGAN<br />
      ${escapeHtml(namaUpper)}
    </div>
    <hr class="title-rule" />
    <div class="doc-nomor">NOMOR: ${escapeHtml(nomor)}</div>

    <p>
      Pada hari ini, <strong>${escapeHtml(tgl.hari)}</strong>, tanggal <strong>${escapeHtml(tgl.tglTerbilang)}</strong>
      bulan <strong>${escapeHtml(tgl.bulanNama)}</strong> tahun <strong>${escapeHtml(tgl.tahunTerbilang)}</strong>
      (${escapeHtml(tgl.dmyDash)}), bertempat di Purwokerto, oleh dan antara:
    </p>

    <table class="party-table">
      <tr>
        <td class="party-roman">I.</td>
        <td>
          <strong>SMK TELKOM PURWOKERTO</strong>, satuan pendidikan yang diselenggarakan oleh Yayasan Pendidikan Telkom
          (selanjutnya disebut &ldquo;YPT&rdquo;), badan hukum yayasan yang didirikan berdasarkan hukum Negara Republik
          Indonesia, beralamat di Jl. D.I. Panjaitan, Purwokerto Kidul, Purwokerto Sel., Kabupaten Banyumas, Jawa Tengah,
          dalam perbuatan hukum ini diwakili secara sah oleh <strong>${escapeHtml(namaKepsek)}</strong> selaku
          <strong>Kepala Sekolah</strong> berdasarkan Surat Keputusan Direktur Utama Nomor:
          <strong>${escapeHtml(skKepsekNomor)}</strong> tanggal <strong>${escapeHtml(skKepsekTanggal)}</strong>, oleh
          karena itu berwenang bertindak untuk dan atas nama <strong>SMK TELKOM PURWOKERTO</strong> (selanjutnya disebut
          &ldquo;Lembaga&rdquo;), selanjutnya dalam Perjanjian Kerja ini disebut <strong>PIHAK PERTAMA</strong>.
        </td>
      </tr>
      <tr>
        <td class="party-roman">II.</td>
        <td>
          <table class="ident-table">
            <tr><td class="ident-label">Nama</td><td class="ident-colon">:</td><td><strong>${escapeHtml(nama)}</strong></td></tr>
            <tr><td class="ident-label">NIK</td><td class="ident-colon">:</td><td>${escapeHtml(nik)}</td></tr>
            <tr><td class="ident-label">Jenis Kelamin</td><td class="ident-colon">:</td><td>${escapeHtml(jenisKelamin)}</td></tr>
            <tr><td class="ident-label">Tempat, Tanggal Lahir / Umur</td><td class="ident-colon">:</td><td>${escapeHtml(ttlUmur)}</td></tr>
            <tr><td class="ident-label">Pendidikan Terakhir</td><td class="ident-colon">:</td><td>${escapeHtml(pendidikan)}</td></tr>
            <tr><td class="ident-label">NUPTK</td><td class="ident-colon">:</td><td>${escapeHtml(nuptk)}</td></tr>
            <tr><td class="ident-label">Status Sertifikat Pendidik</td><td class="ident-colon">:</td><td>${escapeHtml(sertifikatPendidik)}</td></tr>
            <tr><td class="ident-label">Pekerjaan (sesuai KTP)</td><td class="ident-colon">:</td><td>${escapeHtml(pekerjaanKtp)}</td></tr>
            <tr><td class="ident-label">Alamat sesuai KTP</td><td class="ident-colon">:</td><td>${escapeHtml(alamatKtp)}</td></tr>
            <tr><td class="ident-label">Alamat Domisili</td><td class="ident-colon">:</td><td>${escapeHtml(alamatDomisili)}</td></tr>
          </table>
          <p>
            dalam perbuatan hukum ini bertindak untuk dan atas nama diri sendiri, selanjutnya dalam Perjanjian Kerja ini
            disebut <strong>PIHAK KEDUA</strong>.
          </p>
        </td>
      </tr>
    </table>

    <p>
      Selanjutnya <strong>PIHAK PERTAMA</strong> dan <strong>PIHAK KEDUA</strong> masing-masing disebut
      <strong>&ldquo;PIHAK&rdquo;</strong> dan bersama-sama disebut <strong>&ldquo;PARA PIHAK&rdquo;</strong>.
    </p>

    <p><strong>PARA PIHAK</strong> terlebih dahulu menerangkan hal-hal sebagai berikut:</p>
    <ol class="alpha-list">
      <li>bahwa YPT menyelenggarakan kegiatan pendidikan melalui satuan pendidikan dan unit kerja di lingkungannya, salah satunya Lembaga;</li>
      <li>bahwa pada Lembaga terdapat kebutuhan tenaga <strong>${escapeHtml(mapelTugas)}</strong> untuk periode <strong>tahun Pelajaran ${escapeHtml(tahunPelajaran)}</strong> sebanyak <strong>${escapeHtml(jumlahJpText)} jam per minggu</strong>, yang merupakan pekerjaan yang menurut jenis dan sifat atau kegiatannya dapat dilaksanakan untuk jangka waktu tertentu karena jumlah jam pelajaran atau kegiatannya bergantung pada jumlah peserta didik, rombongan belajar, atau struktur kurikulum yang ditetapkan setiap tahun pelajaran dan dituangkan dalam pembagian tugas mengajar setiap semester, sehingga bersifat tidak tetap dan tidak mencukupi beban kerja seorang guru tetap;</li>
      <li>bahwa kebutuhan sebagaimana diuraikan dalam butir b. di atas tidak memerlukan pekerja penuh waktu, dan PIHAK KEDUA dapat bekerja pada pihak lain, termasuk pada satuan pendidikan lain di luar lingkungan YPT, sehingga hubungan kerja ini diadakan secara paruh waktu dan tidak eksklusif;</li>
      <li>bahwa untuk memenuhi kebutuhan tenaga sebagaimana diuraikan dalam butir b. di atas, PIHAK PERTAMA telah melaksanakan seleksi, dan berdasarkan surat pemberitahuan lolos seleksi Nomor: <strong>${escapeHtml(nomorSeleksi)}</strong> tanggal <strong>${escapeHtml(tanggalSeleksiText)}</strong>, PIHAK KEDUA dinyatakan memenuhi persyaratan; dan</li>
      <li>bahwa PIHAK KEDUA bersedia bekerja pada PIHAK PERTAMA sebagai Tenaga Pendidik Paruh Waktu berdasarkan hubungan kerja untuk masa pekerjaan yang ditetapkan dalam Perjanjian Kerja ini.</li>
    </ol>

    <p>
      Berdasarkan hal-hal tersebut di atas, <strong>PARA PIHAK</strong> sepakat untuk mengadakan Perjanjian Kerja Tenaga
      Pendidik Paruh Waktu (selanjutnya disebut &ldquo;Perjanjian Kerja&rdquo;) dengan syarat dan ketentuan sebagai berikut:
    </p>

    <!-- PASAL 1 -->
    <div class="pasal-head">PASAL 1<br />JABATAN, LINGKUP PEKERJAAN, DAN TEMPAT KERJA</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>
          <strong>PIHAK PERTAMA</strong> dengan ini mengikatkan diri untuk mempekerjakan <strong>PIHAK KEDUA</strong>, dan
          <strong>PIHAK KEDUA</strong> dengan ini mengikatkan diri untuk bekerja pada <strong>PIHAK PERTAMA</strong>,
          sebagai Tenaga Pendidik Paruh Waktu dengan penugasan <strong>${escapeHtml(mapelTugas)}</strong> pada Lembaga,
          dengan lingkup pekerjaan sebagai berikut:
          <ol class="alpha-list">
            <li><strong>Melaksanakan Kegiatan Belajar Mengajar (KBM):</strong> mengajar <strong>${escapeHtml(mapelTugas)}</strong> pada kelas yang ditugaskan sesuai dengan jadwal dan alokasi waktu paruh waktu yang telah disepakati; dan</li>
            <li><strong>Ujian dan Penilaian:</strong> menyusun soal, melaksanakan ujian/asesmen, memeriksa dan menilai hasil belajar peserta didik untuk <strong>${escapeHtml(mapelTugas)}</strong> pada kelas yang diajarnya, serta mengisi (<em>input</em>) dan menyerahkan nilai tepat waktu kepada Lembaga.</li>
          </ol>
        </td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>Tempat kerja PIHAK KEDUA adalah Lembaga, beralamat di <strong>${escapeHtml(lokasiKerja)}</strong>, sebagaimana tercantum dalam Pertelaan Perjanjian Kerja. Untuk kegiatan Lembaga yang bersifat insidental di luar tempat kerja, antara lain kegiatan pembelajaran di luar Lembaga, PIHAK PERTAMA wajib memberitahukannya terlebih dahulu kepada PIHAK KEDUA.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3).</td>
        <td><strong>PIHAK KEDUA</strong> tidak dibebani tugas di luar lingkup pekerjaan sebagaimana dimaksud dalam ayat (1) Pasal ini, antara lain seperti tugas sebagai wali kelas, guru wali, guru piket, pembina ekstrakurikuler, pengawas ujian di luar mata pelajaran yang diajarnya, kepanitiaan, maupun penyusunan administrasi di luar penilaian. Penugasan demikian hanya dapat diberikan berdasarkan kesepakatan tertulis <strong>PARA PIHAK</strong> dengan imbalan tersendiri dan dengan tetap memenuhi batas sebagaimana dimaksud dalam Pasal 2 ayat (3).</td>
      </tr>
      <tr>
        <td class="ayat-num">(4).</td>
        <td>Perubahan jabatan atau jenis pekerjaan, tempat kerja, beban kerja, jumlah jam kerja, dan/atau Upah sebagaimana dimaksud dalam Pasal 5 hanya dapat dilakukan berdasarkan kesepakatan tertulis <strong>PARA PIHAK</strong> yang dituangkan dalam adendum Perjanjian Kerja, dengan ketentuan perubahan tersebut tetap memenuhi syarat pekerjaan yang dapat dilaksanakan untuk jangka waktu tertentu dan batas beban kerja paruh waktu menurut Peraturan Perundang-Undangan.</td>
      </tr>
    </table>

    <!-- PASAL 2 -->
    <div class="pasal-head">PASAL 2<br />SIFAT HUBUNGAN KERJA</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td><strong>PIHAK KEDUA</strong> bekerja secara paruh waktu, yaitu dengan beban kerja kurang dari 24 (dua puluh empat) jam pelajaran tatap muka atau jam kegiatan yang setara dalam 1 (satu) minggu, yaitu di bawah beban kerja minimal guru sebagaimana dimaksud dalam Pasal 35 ayat (2) Undang-Undang Nomor 14 Tahun 2005 tentang Guru dan Dosen, dengan ketentuan bahwa seluruh waktu kerja <strong>PIHAK KEDUA</strong> pada YPT, termasuk waktu untuk ujian dan penilaian sebagaimana dimaksud dalam Pasal 1 ayat (1) butir b, dalam keadaan apa pun tetap kurang dari 7 (tujuh) jam dalam 1 (satu) hari dan kurang dari 35 (tiga puluh lima) jam dalam 1 (satu) minggu.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>Hubungan kerja berdasarkan Perjanjian Kerja ini tidak bersifat eksklusif. <strong>PIHAK KEDUA</strong> dapat bekerja pada pihak lain, termasuk satuan pendidikan lain di luar lingkungan YPT, sesuai dengan ketentuan Pasal 11.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3).</td>
        <td>Perjanjian Kerja ini tidak mengatur pengangkatan <strong>PIHAK KEDUA</strong> sebagai pegawai tetap pada <strong>PIHAK PERTAMA</strong>, YPT, maupun Lembaga. Pengangkatan sebagai pegawai tetap, apabila ada, dilaksanakan melalui proses rekrutmen dan seleksi sesuai dengan peraturan YPT dan/atau Lembaga yang berlaku (selanjutnya disebut <strong>&ldquo;Peraturan YPT&rdquo;</strong>).</td>
      </tr>
    </table>

    <!-- PASAL 3 -->
    <div class="pasal-head">PASAL 3<br />MASA PEKERJAAN DAN PENYELESAIAN PEKERJAAN</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>Perjanjian Kerja ini berlaku untuk jangka waktu <strong>${escapeHtml(semesterTahun)}</strong>, terhitung mulai tanggal <strong>${escapeHtml(periodeMulaiText)}</strong> sampai dengan tanggal <strong>${escapeHtml(periodeSelesaiText)}</strong> (selanjutnya disebut <strong>&ldquo;Masa Pekerjaan&rdquo;</strong>).</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>
          Masa Pekerjaan sebagaimana dimaksud dalam ayat (1) Pasal ini mencakup:
          <ol class="alpha-list">
            <li>pelaksanaan kegiatan pembelajaran atau kegiatan lain sesuai dengan kalender akademik Lembaga; dan</li>
            <li>penyelesaian pekerjaan sebagaimana dimaksud dalam ayat (3) Pasal ini.</li>
          </ol>
        </td>
      </tr>
      <tr>
        <td class="ayat-num">(3).</td>
        <td>Penyelesaian pekerjaan yang menjadi kewajiban <strong>PIHAK KEDUA</strong> dalam Masa Pekerjaan meliputi, antara lain, pengisian (<em>input</em>) dan penyerahan nilai mata pelajaran yang diajarnya pada sistem atau aplikasi yang ditetapkan Lembaga, dengan batas waktu mengikuti kalender akademik Lembaga yang telah diberitahukan kepada <strong>PIHAK KEDUA</strong>.</td>
      </tr>
      <tr>
        <td class="ayat-num">(4).</td>
        <td>Imbalan atas penyusunan soal, pelaksanaan ujian, penilaian, dan penyelesaian pekerjaan sebagaimana dimaksud dalam ayat (3) Pasal ini telah termasuk dalam Upah per jam pelajaran sebagaimana tercantum dalam Pertelaan Perjanjian Kerja. Pengawasan ujian di luar jadwal kerja hanya dilaksanakan dan dibayar sesuai dengan Pasal 4 ayat (3).</td>
      </tr>
      <tr>
        <td class="ayat-num">(5).</td>
        <td>Masa Pekerjaan dapat diperpanjang berdasarkan kesepakatan tertulis <strong>PARA PIHAK</strong> dan hasil analisis kebutuhan tenaga pada Lembaga untuk periode berikutnya, sepanjang pekerjaan sebagaimana dimaksud dalam Pasal 1 masih diperlukan, tetap memenuhi syarat untuk dilaksanakan untuk jangka waktu tertentu.</td>
      </tr>
      <tr>
        <td class="ayat-num">(6).</td>
        <td><strong>PIHAK</strong> yang menghendaki perpanjangan wajib menyampaikan permintaan secara tertulis kepada <strong>PIHAK</strong> lainnya selambat-lambatnya 30 (tiga puluh) hari sebelum berakhirnya Masa Pekerjaan, dan <strong>PIHAK</strong> lainnya wajib memberikan jawaban secara tertulis selambat-lambatnya 14 (empat belas) hari sebelum berakhirnya Masa Pekerjaan.</td>
      </tr>
      <tr>
        <td class="ayat-num">(7).</td>
        <td>Perpanjangan wajib dituangkan dalam adendum yang ditandatangani oleh <strong>PARA PIHAK</strong> sebelum berakhirnya Masa Pekerjaan. Dalam hal dilakukan perpanjangan, masa kerja <strong>PIHAK KEDUA</strong> tetap dihitung sejak dimulainya hubungan kerja berdasarkan Perjanjian Kerja ini.</td>
      </tr>
      <tr>
        <td class="ayat-num">(8).</td>
        <td>Proses perpanjangan dilaksanakan dengan berpedoman pada Peraturan YPT, sepanjang tidak bertentangan dengan Peraturan Perundang-Undangan.</td>
      </tr>
    </table>

    <!-- PASAL 4 -->
    <div class="pasal-head">PASAL 4<br />WAKTU KERJA</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>Waktu kerja <strong>PIHAK KEDUA</strong> terdiri atas <strong>${escapeHtml(jumlahJpText)}</strong> jam pelajaran tatap muka atau jam kegiatan dalam 1 (satu) minggu, yang tidak melebihi batas beban kerja sebagaimana dimaksud dalam Pasal 2 ayat (3), dengan 1 (satu) jam pelajaran sama dengan <strong>${escapeHtml(String(menitPerJp))} menit</strong>.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>Jadwal kerja <strong>PIHAK KEDUA</strong> ditetapkan oleh <strong>PIHAK PERTAMA</strong> pada setiap awal semester atau tahun pelajaran setelah berkoordinasi dengan <strong>PIHAK KEDUA</strong>. <strong>PARA PIHAK</strong> dapat menyesuaikan jadwal kerja dengan memperhatikan jadwal mengajar <strong>PIHAK KEDUA</strong> pada satuan pendidikan lain yang telah diberitahukan, berdasarkan kesepakatan <strong>PARA PIHAK</strong> dengan pemberitahuan tertulis dari <strong>PIHAK</strong> yang mengusulkan selambat-lambatnya 7 (tujuh) hari sebelum penyesuaian berlaku, sepanjang jumlah jam kerja sebagaimana dimaksud dalam ayat (1) Pasal ini tidak berubah. Selama belum tercapai kesepakatan, berlaku jadwal kerja yang berlaku sebelumnya. Perubahan jumlah jam kerja hanya dapat dilakukan berdasarkan kesepakatan tertulis <strong>PARA PIHAK</strong> dengan penyesuaian Upah secara proporsional.</td>
      </tr>
    </table>

    <!-- PASAL 5 -->
    <div class="pasal-head">PASAL 5<br />UPAH</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>Sebagai imbalan atas pelaksanaan pekerjaan berdasarkan Perjanjian Kerja ini, <strong>PIHAK PERTAMA</strong> wajib membayar kepada <strong>PIHAK KEDUA</strong> upah setiap bulan (selanjutnya disebut <strong>&ldquo;Upah&rdquo;</strong>) dengan komponen dan besaran sebagaimana tercantum dalam Pertelaan Perjanjian Kerja.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>Pajak Penghasilan Pasal 21 atas penghasilan <strong>PIHAK KEDUA</strong> berdasarkan Perjanjian Kerja ini ditanggung oleh <strong>PIHAK PERTAMA</strong> dalam bentuk tunjangan Pajak Penghasilan Pasal 21 sesuai dengan ketentuan Peraturan Perundang-Undangan di bidang perpajakan.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3).</td>
        <td>Upah dibayarkan berdasarkan kehadiran <strong>PIHAK KEDUA</strong>, yaitu atas jam pelajaran atau jam kegiatan yang terjadwal dan benar-benar dilaksanakan, sebagaimana tercatat pada sistem pencatatan kehadiran yang ditetapkan Lembaga. <strong>PIHAK PERTAMA</strong> tidak berkewajiban membayar Upah atas jam yang tidak dilaksanakan karena <strong>PIHAK KEDUA</strong> tidak masuk bekerja dan/atau tidak melakukan pekerjaan, kecuali dalam hal <strong>PIHAK PERTAMA</strong> tetap wajib membayar Upah menurut Peraturan Perundang-Undangan, termasuk atas jam terjadwal yang tidak dapat dilaksanakan karena pembatalan atau perubahan jadwal oleh Lembaga. Dalam hal demikian, Upah yang dibayarkan adalah sebesar Upah atas jam terjadwal yang tidak dilaksanakan tersebut. Hari libur resmi, cuti bersama, serta masa libur dan pekan kegiatan menurut kalender akademik yang telah diberitahukan kepada <strong>PIHAK KEDUA</strong> pada awal semester tidak termasuk jam terjadwal.</td>
      </tr>
    </table>

    <!-- PASAL 6 -->
    <div class="pasal-head">PASAL 6<br />JAMINAN SOSIAL</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td><strong>PIHAK PERTAMA</strong> mengikutsertakan <strong>PIHAK KEDUA</strong> dalam program jaminan sosial sesuai dengan Peraturan Perundang-Undangan, dengan rincian fasilitas sebagaimana tercantum dalam Pertelaan Perjanjian Kerja.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>Dalam hal <strong>PIHAK KEDUA</strong> juga terdaftar sebagai peserta program jaminan sosial melalui pemberi kerja lain, <strong>PIHAK KEDUA</strong> wajib memberitahukan hal tersebut secara tertulis kepada <strong>PIHAK PERTAMA</strong>, dan pendaftaran serta pembayaran iuran oleh <strong>PIHAK PERTAMA</strong> disesuaikan dengan ketentuan BPJS mengenai peserta yang bekerja pada lebih dari satu pemberi kerja.</td>
      </tr>
    </table>

    <!-- PASAL 7 -->
    <div class="pasal-head">PASAL 7<br />CARA PEMBAYARAN UPAH</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>
          <strong>PIHAK PERTAMA</strong> wajib membayar Upah dan hak lainnya dalam mata uang Rupiah setiap bulan selambat-lambatnya tanggal <strong>${escapeHtml(tanggalBayarText)}</strong> setiap bulan melalui transfer ke rekening bank <strong>PIHAK KEDUA</strong> sebagai berikut:
          <table class="bank-table">
            <tr><td class="bank-alpha">a.</td><td class="bank-label">Nama Bank</td><td class="bank-colon">:</td><td>${escapeHtml(namaBank)}</td></tr>
            <tr><td class="bank-alpha">b.</td><td class="bank-label">Cabang</td><td class="bank-colon">:</td><td>${escapeHtml(cabangBank)}</td></tr>
            <tr><td class="bank-alpha">c.</td><td class="bank-label">Atas Nama</td><td class="bank-colon">:</td><td>${escapeHtml(atasNama)}</td></tr>
            <tr><td class="bank-alpha">d.</td><td class="bank-label">Nomor Rekening</td><td class="bank-colon">:</td><td>${escapeHtml(noRekening)}</td></tr>
            <tr><td class="bank-alpha">e.</td><td class="bank-label">NPWP/NIK</td><td class="bank-colon">:</td><td>${escapeHtml(npwp)}</td></tr>
          </table>
        </td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>Upah yang dibayarkan melalui bank harus sudah dapat dicairkan oleh <strong>PIHAK KEDUA</strong> pada tanggal pembayaran sebagaimana dimaksud dalam ayat (1) Pasal ini. Biaya transfer ditanggung oleh <strong>PIHAK PERTAMA</strong>.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3).</td>
        <td><strong>PIHAK KEDUA</strong> wajib memberitahukan setiap perubahan rekening bank secara tertulis kepada <strong>PIHAK PERTAMA</strong> selambat-lambatnya 30 (tiga puluh) hari kerja sebelum tanggal pembayaran Upah, disertai bukti kepemilikan rekening.</td>
      </tr>
    </table>

    <!-- PASAL 8 -->
    <div class="pasal-head">PASAL 8<br />PELAKSANAAN CUTI BERSAMA</div>
    <p>Pelaksanaan cuti bersama menurut Peraturan Perundang-Undangan diatur sesuai dengan Peraturan YPT dan memperhatikan masa libur sekolah sesuai dengan kalender akademik.</p>

    <!-- PASAL 9 -->
    <div class="pasal-head">PASAL 9<br />KEWAJIBAN PIHAK PERTAMA DAN HAK NORMATIF PIHAK KEDUA</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>
          Selain kewajiban lain yang ditentukan dalam Perjanjian Kerja ini, <strong>PIHAK PERTAMA</strong> berkewajiban:
          <ol class="alpha-list">
            <li>menyediakan sarana dan prasarana kerja yang diperlukan untuk pelaksanaan pekerjaan; dan</li>
            <li>memberitahukan, menjelaskan, dan memberikan akses atas Peraturan YPT yang berlaku bagi <strong>PIHAK KEDUA</strong> sesuai dengan kepentingan dan kebutuhan.</li>
          </ol>
        </td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>
          <strong>PIHAK PERTAMA</strong> wajib memenuhi hak <strong>PIHAK KEDUA</strong> yang ditentukan dalam Peraturan Perundang-Undangan, yang tidak diuraikan kembali dalam Perjanjian Kerja ini, antara lain hak atas:
          <ol class="alpha-list">
            <li>Upah dan hak yang berkaitan dengan pembayaran Upah dan bukti pembayaran Upah;</li>
            <li>tunjangan hari raya keagamaan dan uang kompensasi;</li>
            <li>waktu istirahat, hari libur resmi, dan kesempatan menjalankan ibadah yang diwajibkan oleh agamanya;</li>
            <li>jaminan sosial;</li>
            <li>keselamatan dan kesehatan kerja serta pelindungan dari diskriminasi, pelecehan, dan kekerasan di tempat kerja, termasuk pelindungan data pribadi dan, dalam hal <strong>PIHAK KEDUA</strong> adalah guru, pelindungan hukum dan pelindungan profesi;</li>
            <li>tidak disyaratkan atau ditahannya ijazah dan/atau dokumen pribadi sebagai jaminan dalam hubungan kerja;</li>
            <li>surat keterangan kerja pada saat berakhirnya hubungan kerja; dan</li>
            <li>pelindungan dari pemutusan hubungan kerja yang dilarang menurut Peraturan Perundang-Undangan beserta hak-hak lain yang timbul pada saat berakhirnya hubungan kerja, termasuk hak ahli waris apabila <strong>PIHAK KEDUA</strong> meninggal dunia.</li>
          </ol>
        </td>
      </tr>
    </table>

    <!-- PASAL 10 -->
    <div class="pasal-head">PASAL 10<br />KEWAJIBAN DAN TANGGUNG JAWAB PIHAK KEDUA</div>
    <p>Dalam pelaksanaan Perjanjian Kerja ini, <strong>PIHAK KEDUA</strong> berkewajiban:</p>
    <ol class="alpha-list">
      <li>melaksanakan pekerjaan sebagaimana dimaksud dalam Pasal 1, termasuk penyelesaian pekerjaan sebagaimana dimaksud dalam Pasal 3 ayat (3), dengan penuh tanggung jawab, sesuai dengan jadwal kerja dan standar profesional yang berlaku;</li>
      <li>melaksanakan dan menaati Perjanjian Kerja ini;</li>
      <li>menaati Peraturan Perundang-Undangan dan Peraturan YPT yang telah diberitahukan kepada <strong>PIHAK KEDUA</strong>, sepanjang Peraturan YPT tersebut tidak bertentangan dengan Peraturan Perundang-Undangan;</li>
      <li>menjaga nama baik <strong>PIHAK PERTAMA</strong>, YPT, dan Lembaga;</li>
      <li>melaksanakan perintah kedinasan yang sah dari atasan yang berkaitan dengan pekerjaannya;</li>
      <li>memberitahukan kepada atasan langsung sesegera mungkin dalam hal tidak dapat melaksanakan pekerjaan, disertai alasan dan bukti yang sah;</li>
      <li>memelihara dengan sebaik-baiknya semua peralatan dan perlengkapan kerja yang dipercayakan kepadanya;</li>
      <li>menjunjung tinggi kepentingan terbaik peserta didik, bersikap objektif dan tidak diskriminatif, serta tidak melakukan kekerasan dalam bentuk apa pun, termasuk kekerasan fisik, psikis, seksual, dan perundungan, terhadap peserta didik dan warga Lembaga lainnya;</li>
      <li>menaati kode etik profesi serta ketentuan mengenai budaya sekolah aman dan nyaman, termasuk pencegahan dan penanganan kekerasan di satuan pendidikan, sebagaimana diatur dalam Peraturan Menteri Pendidikan Dasar dan Menengah Nomor 6 Tahun 2026 tentang Budaya Sekolah Aman dan Nyaman beserta perubahannya; dan</li>
      <li>melaksanakan kewajiban lain di bidang kepegawaian yang diatur dalam Peraturan YPT yang telah diberitahukan kepada <strong>PIHAK KEDUA</strong>, sepanjang dapat diterapkan bagi Tenaga Pendidik Paruh Waktu.</li>
    </ol>

    <!-- PASAL 11 -->
    <div class="pasal-head">PASAL 11<br />LARANGAN</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>
          Selain kewajiban sebagaimana dimaksud dalam Pasal 10, <strong>PIHAK KEDUA</strong> dilarang:
          <ol class="alpha-list">
            <li>menggunakan lingkungan, fasilitas, jam kerja, peserta didik, dan/atau media sosial (termasuk akun, kanal, atau grup yang mengatasnamakan atau berafiliasi dengan Lembaga) untuk kegiatan politik praktis, termasuk kampanye, atau bersikap tidak netral secara politik dalam pelaksanaan tugas, termasuk melalui penyebaran konten bermuatan politik praktis di media sosial dalam kapasitasnya sebagai Tenaga Pendidik pada Lembaga;</li>
            <li>menjadi pengurus atau anggota, baik secara langsung maupun tidak langsung, organisasi yang dinyatakan terlarang atau telah dibubarkan berdasarkan Peraturan Perundang-Undangan atau putusan pengadilan;</li>
            <li>melakukan perbuatan melawan hukum atau perbuatan tercela, baik dalam hubungan kedinasan maupun di luar kedinasan sepanjang berkaitan dengan statusnya sebagai Tenaga Pendidik pada Lembaga, yang secara nyata menurunkan kehormatan atau martabat, atau merugikan nama baik, <strong>PIHAK PERTAMA</strong>, YPT, atau Lembaga, termasuk melalui media sosial;</li>
            <li>melakukan pekerjaan untuk pihak lain pada jadwal kerja sebagaimana dimaksud dalam Pasal 4;</li>
            <li>melakukan pekerjaan atau kegiatan untuk pihak lain yang menimbulkan benturan kepentingan dengan <strong>PIHAK PERTAMA</strong>, YPT, atau Lembaga, antara lain memberikan bimbingan belajar berbayar kepada peserta didik Lembaga yang diajarnya, atau menjadi pimpinan, pejabat, atau komisaris pada instansi atau perusahaan lain yang menimbulkan benturan kepentingan, kecuali memperoleh persetujuan tertulis dari <strong>PIHAK PERTAMA</strong>;</li>
            <li>menyalahgunakan wewenang, tugas, atau kedudukannya sebagai Tenaga Pendidik untuk kepentingan pribadi atau golongan;</li>
            <li>memiliki atau menguasai, menjual, membeli, menggadaikan, menyewakan, meminjamkan, atau menggunakan barang, dokumen, uang, surat berharga, atau fasilitas milik <strong>PIHAK PERTAMA</strong>, YPT, atau Lembaga secara tidak sah, termasuk untuk kepentingan pribadi atau pihak lain tanpa izin pimpinan Lembaga atau pejabat yang berwenang;</li>
            <li>melakukan kegiatan yang secara nyata mengakibatkan pemborosan atau kerugian bagi <strong>PIHAK PERTAMA</strong>, YPT, atau Lembaga;</li>
            <li>meminta, menerima, atau memberikan sesuatu yang bersifat menguntungkan dirinya atau orang lain, baik secara langsung maupun tidak langsung, dari atau kepada pihak-pihak yang berhubungan dengan <strong>PIHAK PERTAMA</strong>, YPT, atau Lembaga, yang berpotensi memengaruhi pelaksanaan tugasnya;</li>
            <li>melakukan perundungan (<em>bullying</em>), pelecehan seksual, tindakan asusila, atau tindakan sewenang-wenang yang menimbulkan kerugian terhadap peserta didik, sesama Tenaga Pendidik atau pegawai, maupun warga Lembaga lainnya;</li>
            <li>menyebarkan informasi yang diketahuinya tidak benar atau melakukan penghasutan yang menimbulkan keresahan di lingkungan kerja, tanpa mengurangi hak <strong>PIHAK KEDUA</strong> untuk menyampaikan pendapat, pengaduan, atau pelaporan melalui mekanisme yang sah;</li>
            <li>membocorkan dan/atau memanfaatkan rahasia <strong>PIHAK PERTAMA</strong>, YPT, atau Lembaga untuk kepentingan pribadi, golongan, atau orang lain sebagaimana dimaksud dalam Pasal 12 ayat (1);</li>
            <li>mengunggah, menyebarluaskan, atau memperjualbelikan data pribadi, foto, video, nilai, atau informasi lain mengenai peserta didik, orang tua/wali, atau pegawai melalui media sosial atau media elektronik lainnya tanpa dasar yang sah menurut Peraturan Perundang-Undangan;</li>
            <li>menggunakan, mengedarkan, atau membawa narkotika, psikotropika, zat adiktif, minuman keras, senjata, dan/atau barang terlarang lainnya di lingkungan Lembaga;</li>
            <li>merokok di ruang kerja, ruang kelas, dan area lain yang ditetapkan sebagai kawasan tanpa rokok;</li>
            <li>memberikan keterangan atau laporan yang tidak benar atau dipalsukan; dan/atau</li>
            <li>melakukan pelanggaran disiplin dasar dan perbuatan lain yang dilarang dalam Peraturan YPT mengenai etika dan peraturan dasar kepegawaian yang telah diberitahukan kepada <strong>PIHAK KEDUA</strong>, sepanjang dapat diterapkan bagi Tenaga Pendidik Paruh Waktu dan tidak bertentangan dengan Peraturan Perundang-Undangan.</li>
          </ol>
        </td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>Larangan sebagaimana dimaksud dalam ayat (1) Pasal ini tidak mengurangi hak <strong>PIHAK KEDUA</strong> untuk berserikat dan berkumpul, termasuk membentuk, menjadi anggota, dan/atau menjadi pengurus serikat pekerja/serikat buruh atau organisasi profesi, hak untuk menyampaikan pendapat, pengaduan, atau pelaporan melalui mekanisme yang sah, serta hak politik <strong>PIHAK KEDUA</strong> sebagai warga negara yang dilaksanakan di luar waktu kerja dan lingkungan kerja serta tanpa menggunakan atribut, akun, atau fasilitas <strong>PIHAK PERTAMA</strong>, YPT, atau Lembaga.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3).</td>
        <td><strong>PIHAK KEDUA</strong> dapat bekerja pada pihak lain, termasuk sebagai pendidik pada satuan pendidikan lain di luar lingkungan YPT, di luar jadwal kerja sebagaimana dimaksud dalam Pasal 4. <strong>PARA PIHAK</strong> sepakat bahwa kegiatan tersebut bukan merupakan benturan kepentingan, sepanjang tidak bertentangan dengan ayat (1) butir d. dan butir e. Pasal ini serta Pasal 12.</td>
      </tr>
      <tr>
        <td class="ayat-num">(4).</td>
        <td>Untuk keperluan penyusunan jadwal kerja, <strong>PIHAK KEDUA</strong> wajib memberitahukan secara tertulis kepada <strong>PIHAK PERTAMA</strong> satuan pendidikan lain tempatnya bekerja beserta jadwalnya, termasuk setiap perubahannya.</td>
      </tr>
      <tr>
        <td class="ayat-num">(5).</td>
        <td><strong>PIHAK KEDUA</strong> wajib memberitahukan secara tertulis kepada <strong>PIHAK PERTAMA</strong> apabila memiliki hubungan perkawinan, pertalian darah, atau semenda dengan pegawai, Tenaga Pendidik, atau pejabat pada Lembaga yang berwenang menilai, mengawasi, menetapkan Upah, atau mengambil keputusan kepegawaian atas dirinya, dan wajib menghindarkan diri dari keterlibatan dalam pengambilan keputusan yang menimbulkan benturan kepentingan. Pemberitahuan tersebut dan keberadaan hubungan sebagaimana dimaksud tidak dapat dijadikan alasan untuk menjatuhkan sanksi atau mengakhiri hubungan kerja.</td>
      </tr>
    </table>

    <!-- PASAL 12 -->
    <div class="pasal-head">PASAL 12<br />KERAHASIAAN, DATA PRIBADI, DAN KEKAYAAN INTELEKTUAL</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td><strong>PIHAK KEDUA</strong> wajib menjaga kerahasiaan informasi yang diketahuinya karena pekerjaannya dan yang menurut sifatnya atau berdasarkan penetapan <strong>PIHAK PERTAMA</strong> bersifat rahasia, antara lain data peserta didik, nilai, soal ujian sebelum diujikan, serta data keuangan dan kepegawaian, baik selama maupun setelah berakhirnya Perjanjian Kerja, kecuali pengungkapannya diwajibkan oleh Peraturan Perundang-Undangan atau diminta oleh instansi yang berwenang.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td><strong>PIHAK KEDUA</strong> hanya dapat memproses data pribadi peserta didik, orang tua/wali, dan pegawai untuk kepentingan pelaksanaan tugas serta wajib menjaga kerahasiaan dan keamanannya sesuai dengan Peraturan Perundang-Undangan di bidang pelindungan data pribadi, dengan memperhatikan bahwa data anak merupakan data pribadi yang bersifat spesifik.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3).</td>
        <td><strong>PARA PIHAK</strong> sepakat bahwa <strong>PIHAK PERTAMA</strong> merupakan pemegang hak cipta atas ciptaan yang dibuat <strong>PIHAK KEDUA</strong> dalam rangka pelaksanaan pekerjaan berdasarkan Perjanjian Kerja ini, antara lain bahan ajar, modul, soal, dan media pembelajaran, tanpa mengurangi hak moral <strong>PIHAK KEDUA</strong> sebagai pencipta. <strong>PIHAK KEDUA</strong> tetap dapat menggunakan ciptaan tersebut untuk keperluan portofolio dan pengembangan profesi yang tidak bersifat komersial dengan menyebutkan sumbernya.</td>
      </tr>
      <tr>
        <td class="ayat-num">(4).</td>
        <td>Hak cipta atas ciptaan yang dibuat <strong>PIHAK KEDUA</strong> di luar jadwal kerja, tidak dalam rangka pelaksanaan pekerjaan, dan tanpa menggunakan fasilitas <strong>PIHAK PERTAMA</strong> tetap berada pada <strong>PIHAK KEDUA</strong>.</td>
      </tr>
    </table>

    <!-- PASAL 13 -->
    <div class="pasal-head">PASAL 13<br />PEMBINAAN DAN SANKSI</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>Dalam hal <strong>PIHAK KEDUA</strong> melanggar ketentuan dalam Perjanjian Kerja ini atau Peraturan YPT, <strong>PIHAK PERTAMA</strong> berhak memberikan teguran lisan atau surat peringatan pertama, kedua, dan ketiga secara berturut-turut, sesuai dengan tata cara yang diatur dalam Peraturan YPT, sepanjang dapat diterapkan bagi Tenaga Pendidik Paruh Waktu dan tidak bertentangan dengan Perjanjian Kerja ini maupun Peraturan Perundang-Undangan.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>Sebelum memberikan surat peringatan atau mengakhiri Perjanjian Kerja karena pelanggaran, <strong>PIHAK PERTAMA</strong> wajib memberikan kesempatan kepada <strong>PIHAK KEDUA</strong> untuk memberikan penjelasan dan membela diri.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3).</td>
        <td>
          <strong>PARA PIHAK</strong> sepakat bahwa yang merupakan pelanggaran bersifat mendesak dalam Perjanjian Kerja ini adalah perbuatan <strong>PIHAK KEDUA</strong> berupa:
          <ol class="alpha-list">
            <li>melakukan penipuan, pencurian, atau penggelapan barang dan/atau uang milik <strong>PIHAK PERTAMA</strong>, YPT, Lembaga, atau peserta didik;</li>
            <li>memberikan keterangan palsu atau yang dipalsukan sehingga merugikan <strong>PIHAK PERTAMA</strong>, termasuk memalsukan nilai atau dokumen akademik;</li>
            <li>mabuk, meminum minuman keras yang memabukkan, memakai dan/atau mengedarkan narkotika, psikotropika, dan zat adiktif lainnya di lingkungan kerja;</li>
            <li>melakukan perbuatan asusila atau perjudian di lingkungan kerja;</li>
            <li>melakukan kekerasan fisik, psikis, atau seksual, termasuk perundungan, terhadap peserta didik;</li>
            <li>menyerang, menganiaya, mengancam, atau mengintimidasi teman sekerja, peserta didik, atau pimpinan di lingkungan kerja;</li>
            <li>dengan ceroboh atau sengaja merusak atau membiarkan dalam keadaan bahaya barang milik <strong>PIHAK PERTAMA</strong> yang menimbulkan kerugian bagi <strong>PIHAK PERTAMA</strong>;</li>
            <li>membongkar atau membocorkan rahasia sebagaimana dimaksud dalam Pasal 12 ayat (1), termasuk soal ujian; dan/atau</li>
            <li>melakukan perbuatan lainnya di lingkungan kerja yang diancam pidana.</li>
          </ol>
        </td>
      </tr>
      <tr>
        <td class="ayat-num">(4).</td>
        <td><strong>PIHAK PERTAMA</strong> berhak menuntut ganti rugi kepada <strong>PIHAK KEDUA</strong> atas kerugian yang diderita <strong>PIHAK PERTAMA</strong> sebagai akibat kesengajaan atau kelalaian <strong>PIHAK KEDUA</strong>. Dalam hal ganti rugi tersebut diperhitungkan dengan Upah, pemotongannya dilakukan sesuai dengan ketentuan mengenai pemotongan Upah dalam PP 36/2021, termasuk batas pemotongan paling banyak 50% (lima puluh persen) dari setiap pembayaran Upah.</td>
      </tr>
      <tr>
        <td class="ayat-num">(5).</td>
        <td>Dalam hal <strong>PIHAK KEDUA</strong> diduga melakukan pelanggaran bersifat mendesak sebagaimana dimaksud dalam ayat (3) Pasal ini, <strong>PIHAK PERTAMA</strong> dapat membebaskan sementara <strong>PIHAK KEDUA</strong> dari tugas mengajar (skorsing) secara tertulis selama proses pemeriksaan dan penyelesaian, dengan tetap membayar Upah atas jam terjadwal sampai dengan tercapainya kesepakatan atau adanya putusan lembaga penyelesaian perselisihan hubungan industrial yang telah mempunyai kekuatan hukum tetap. Skorsing bukan merupakan sanksi dan tidak mengurangi hak <strong>PIHAK KEDUA</strong> sebagaimana dimaksud dalam ayat (2) Pasal ini.</td>
      </tr>
    </table>

    <!-- PASAL 14 -->
    <div class="pasal-head">PASAL 14<br />BERAKHIRNYA DAN PENGAKHIRAN PERJANJIAN KERJA</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>Perjanjian Kerja ini berakhir sesuai dengan ketentuan Peraturan Perundang-Undangan, antara lain karena berakhirnya Masa Pekerjaan atau karena terjadinya keadaan atau kejadian tertentu sebagaimana dimaksud dalam ayat (2) Pasal ini.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>
          <strong>PARA PIHAK</strong> sepakat bahwa keadaan atau kejadian tertentu yang dapat menyebabkan berakhirnya hubungan kerja meliputi:
          <ol class="alpha-list">
            <li><strong>PIHAK KEDUA</strong> melakukan pelanggaran bersifat mendesak sebagaimana dimaksud dalam Pasal 13 ayat (3), sepanjang menurut Peraturan Perundang-Undangan pelanggaran tersebut dapat menjadi dasar pengakhiran hubungan kerja tanpa didahului surat peringatan;</li>
            <li><strong>PIHAK KEDUA</strong> melakukan pelanggaran Perjanjian Kerja atau Peraturan YPT setelah sebelumnya diberikan surat peringatan pertama, kedua, dan ketiga secara berturut-turut, yang masing-masing berlaku paling lama 6 (enam) bulan kecuali ditentukan lain dalam Perjanjian Kerja ini atau Peraturan YPT;</li>
            <li><strong>PIHAK KEDUA</strong> mangkir selama 5 (lima) hari kerja terjadwal atau lebih berturut-turut tanpa keterangan secara tertulis yang dilengkapi dengan bukti yang sah dan telah dipanggil oleh <strong>PIHAK PERTAMA</strong> 2 (dua) kali secara patut dan tertulis; atau</li>
            <li>keadaan memaksa (<em>force majeure</em>) berupa bencana alam, kerusuhan sosial, atau gangguan keamanan yang mengakibatkan Lembaga tidak dapat lagi menyelenggarakan kegiatan dan <strong>PIHAK KEDUA</strong> tidak dapat ditempatkan pada Lembaga lain di lingkungan YPT.</li>
          </ol>
        </td>
      </tr>
      <tr>
        <td class="ayat-num">(3).</td>
        <td>Dalam hal <strong>PIHAK PERTAMA</strong> bermaksud mengakhiri Perjanjian Kerja berdasarkan ayat (2) Pasal ini, <strong>PIHAK PERTAMA</strong> wajib memberitahukan maksud dan alasan pengakhiran tersebut secara tertulis kepada <strong>PIHAK KEDUA</strong> selambat-lambatnya 14 (empat belas) hari kerja sebelum tanggal pengakhiran, kecuali dalam hal pelanggaran bersifat mendesak, yang pemberitahuannya dapat disampaikan bersamaan dengan skorsing sebagaimana dimaksud dalam Pasal 13 ayat (5). Dalam hal <strong>PIHAK KEDUA</strong> menolak pengakhiran dengan menyampaikan surat penolakan disertai alasan selambat-lambatnya 7 (tujuh) hari kerja setelah menerima pemberitahuan, <strong>PARA PIHAK</strong> wajib menyelesaikannya melalui perundingan bipartit secara musyawarah untuk mufakat dan, apabila tidak tercapai kesepakatan, melalui mekanisme sebagaimana dimaksud dalam Pasal 15, dan pengakhiran hanya dapat dilakukan setelah adanya putusan lembaga penyelesaian perselisihan hubungan industrial yang telah mempunyai kekuatan hukum tetap.</td>
      </tr>
      <tr>
        <td class="ayat-num">(4).</td>
        <td>Dalam hal salah satu <strong>PIHAK</strong> mengakhiri Perjanjian Kerja sebelum berakhirnya Masa Pekerjaan karena alasan selain sebagaimana dimaksud dalam Pasal 81 ayat (1) UU Pelindungan Ketenagakerjaan, <strong>PIHAK</strong> yang mengakhiri wajib membayar ganti rugi kepada <strong>PIHAK</strong> lainnya sebesar Upah <strong>PIHAK KEDUA</strong> sampai batas waktu berakhirnya Masa Pekerjaan, dengan Upah bulanan dihitung berdasarkan jam terjadwal dan tarif sebagaimana tercantum dalam Pertelaan Perjanjian Kerja. Ketentuan ini berlaku pula dalam hal <strong>PIHAK PERTAMA</strong> mengakhiri Perjanjian Kerja karena berkurangnya formasi, rombongan belajar, jam pelajaran, atau kebutuhan operasional Lembaga.</td>
      </tr>
      <tr>
        <td class="ayat-num">(5).</td>
        <td>Sebagai alternatif dari pengakhiran sebagaimana dimaksud dalam ayat (4) Pasal ini, <strong>PARA PIHAK</strong> dapat bersepakat secara tertulis untuk menyesuaikan jumlah jam kerja dan Upah secara proporsional, atau mengakhiri Perjanjian Kerja berdasarkan kesepakatan bersama yang dituangkan dalam perjanjian bersama.</td>
      </tr>
      <tr>
        <td class="ayat-num">(6).</td>
        <td><strong>PIHAK KEDUA</strong> yang bermaksud mengakhiri Perjanjian Kerja sebelum berakhirnya Masa Pekerjaan wajib mengajukan permohonan secara tertulis selambat-lambatnya 30 (tiga puluh) hari sebelum tanggal pengakhiran dan tetap melaksanakan kewajibannya sampai dengan tanggal tersebut. <strong>PIHAK PERTAMA</strong> dapat membebaskan <strong>PIHAK KEDUA</strong> secara tertulis, sebagian atau seluruhnya, dari kewajiban membayar ganti rugi sebagaimana dimaksud dalam ayat (4) Pasal ini.</td>
      </tr>
      <tr>
        <td class="ayat-num">(7).</td>
        <td>Pada saat berakhirnya Perjanjian Kerja, <strong>PIHAK KEDUA</strong> wajib menyerahkan kembali seluruh barang inventaris, kartu pengenal, dokumen, dan data milik <strong>PIHAK PERTAMA</strong> yang dipercayakan kepadanya.</td>
      </tr>
      <tr>
        <td class="ayat-num">(8).</td>
        <td>Berakhirnya Perjanjian Kerja karena perbuatan yang merupakan tindak pidana tidak menghapuskan tanggung jawab <strong>PIHAK KEDUA</strong>, baik secara pidana maupun perdata.</td>
      </tr>
    </table>

    <!-- PASAL 15 -->
    <div class="pasal-head">PASAL 15<br />PENYELESAIAN PERSELISIHAN</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>Perjanjian Kerja ini tunduk pada dan ditafsirkan sesuai dengan hukum Negara Republik Indonesia.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td><strong>PARA PIHAK</strong> sepakat untuk terlebih dahulu menyelesaikan setiap perselisihan yang timbul di antara <strong>PARA PIHAK</strong> sehubungan dengan Perjanjian Kerja ini melalui perundingan bipartit secara musyawarah untuk mencapai mufakat dan, apabila tidak tercapai kesepakatan, melalui mekanisme penyelesaian perselisihan hubungan industrial sesuai dengan Undang-Undang Nomor 2 Tahun 2004 tentang Penyelesaian Perselisihan Hubungan Industrial.</td>
      </tr>
    </table>

    <!-- PASAL 16 -->
    <div class="pasal-head">PASAL 16<br />KETENTUAN LAIN-LAIN</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>Pertelaan Perjanjian Kerja merupakan lampiran dan bagian yang tidak terpisahkan dari Perjanjian Kerja ini.</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>Dalam hal salah satu ketentuan dalam Perjanjian Kerja ini batal atau tidak dapat dilaksanakan berdasarkan hukum, hal tersebut tidak memengaruhi keabsahan dan keberlakuan ketentuan lainnya, dan <strong>PARA PIHAK</strong> sepakat untuk menggantinya dengan ketentuan yang sah dan dapat dilaksanakan yang paling mendekati maksud ketentuan semula.</td>
      </tr>
      <tr>
        <td class="ayat-num">(3).</td>
        <td>Dalam hal terjadi perubahan Peraturan Perundang-Undangan di bidang ketenagakerjaan, termasuk ditetapkannya peraturan pelaksanaan UU Pelindungan Ketenagakerjaan, yang mengatur lain dari ketentuan dalam Perjanjian Kerja ini, <strong>PARA PIHAK</strong> sepakat menyesuaikan Perjanjian Kerja ini melalui adendum sesuai dengan ketentuan peralihan dalam Peraturan Perundang-Undangan tersebut.</td>
      </tr>
      <tr>
        <td class="ayat-num">(4).</td>
        <td>Setiap perubahan dan/atau penambahan terhadap Perjanjian Kerja ini hanya sah apabila dibuat secara tertulis dalam bentuk amandemen atau adendum yang ditandatangani oleh <strong>PARA PIHAK</strong> dan merupakan bagian yang tidak terpisahkan dari Perjanjian Kerja ini.</td>
      </tr>
      <tr>
        <td class="ayat-num">(5).</td>
        <td>Setiap pemberitahuan berdasarkan Perjanjian Kerja ini wajib dibuat secara tertulis dan disampaikan secara langsung, melalui pos tercatat ke alamat <strong>PARA PIHAK</strong> sebagaimana tercantum dalam Perjanjian Kerja ini atau alamat lain yang diberitahukan secara tertulis, atau melalui surat elektronik ke alamat surat elektronik yang telah diberitahukan secara tertulis oleh <strong>PIHAK</strong> yang bersangkutan.</td>
      </tr>
      <tr>
        <td class="ayat-num">(6).</td>
        <td>Kecuali ditentukan lain secara tegas, setiap rujukan pada Pasal, ayat, atau butir dalam Perjanjian Kerja ini merupakan rujukan pada Pasal, ayat, atau butir dalam Perjanjian Kerja ini. Judul Pasal hanya dicantumkan untuk memudahkan pembacaan dan tidak memengaruhi penafsiran Perjanjian Kerja ini. Istilah &ldquo;Peraturan Perundang-Undangan&rdquo; dalam Perjanjian Kerja ini berarti seluruh peraturan perundang-undangan yang berlaku di Negara Republik Indonesia, sebagaimana diubah dari waktu ke waktu.</td>
      </tr>
    </table>

    <!-- PASAL 17 -->
    <div class="pasal-head">PASAL 17<br />PENUTUP</div>
    <table class="ayat-table">
      <tr>
        <td class="ayat-num">(1).</td>
        <td>Perjanjian Kerja ini mulai berlaku dan mengikat <strong>PARA PIHAK</strong> sejak tanggal ditandatangani, sedangkan hubungan kerja dimulai pada tanggal sebagaimana dimaksud dalam Pasal 3 ayat (1).</td>
      </tr>
      <tr>
        <td class="ayat-num">(2).</td>
        <td>Perjanjian Kerja ini dibuat dalam rangkap 2 (dua) asli, masing-masing dibubuhi meterai sesuai dengan ketentuan Peraturan Perundang-Undangan di bidang bea meterai, dan mempunyai kekuatan hukum yang sama. <strong>PIHAK PERTAMA</strong> dan <strong>PIHAK KEDUA</strong> masing-masing menerima 1 (satu) rangkap asli.</td>
      </tr>
    </table>

    <p style="margin-top:8px;">
      Demikian Perjanjian Kerja ini dibuat dan ditandatangani oleh <strong>PARA PIHAK</strong> pada hari, tanggal, dan
      tempat sebagaimana disebutkan pada bagian awal Perjanjian Kerja ini, dengan itikad baik, dalam keadaan sehat jasmani
      dan rohani, serta tanpa adanya kekhilafan, paksaan, atau penipuan dari pihak mana pun, untuk dipatuhi dan
      dilaksanakan oleh <strong>PARA PIHAK</strong>.
    </p>

    <table class="sig-box-table">
      <tr>
        <td>
          <strong>PIHAK PERTAMA,</strong><br />
          <span style="font-style:italic;font-size:9pt;color:#555;">[cap Lembaga]</span>
          <div class="sig-space"></div>
          <div><strong>(${escapeHtml(namaKepsek)})</strong></div>
          <div style="font-style:italic;font-size:9.2pt;">KEPALA SEKOLAH</div>
        </td>
        <td>
          <strong>PIHAK KEDUA,</strong>
          <div class="sig-space" style="height:78px;"></div>
          <div><strong>(${escapeHtml(namaUpper)})</strong></div>
        </td>
      </tr>
    </table>
          </td>
        </tr>
      </tbody>
    </table>

    <!-- LAMPIRAN PERTELAAN -->
    <div class="page-break"></div>
    <table class="doc-print-shell">
      ${renderParafFooterRow('Paraf PIHAK PERTAMA', 'Paraf PIHAK KEDUA')}
      <tbody>
        <tr>
          <td class="doc-print-body">
    <div class="doc-title">
      LAMPIRAN<br />
      PERTELAAN PERJANJIAN KERJA<br />
      TENAGA PENDIDIK PARUH WAKTU<br />
      Nomor : ${escapeHtml(nomor)}<br />
      Tanggal : ${escapeHtml(tgl.valid ? tgl.longIndo : '................................')}
    </div>

    <table class="pertelaan-table">
      <tr>
        <td class="pertelaan-no">1.</td>
        <td class="pertelaan-key">
          <table class="inner-kv">
            <tr><td>Nama / NIK</td></tr>
            <tr><td>Tempat / Tanggal Lahir</td></tr>
            <tr><td>Pendidikan / Jurusan</td></tr>
            <tr><td>Profesi</td></tr>
            <tr><td>NUPTK</td></tr>
            <tr><td>Sertifikat Pendidik</td></tr>
            <tr><td>Jabatan Fungsional</td></tr>
            <tr><td>Posisi</td></tr>
            <tr><td>Masa Pekerjaan</td></tr>
          </table>
        </td>
        <td>
          <table class="inner-kv">
            <tr><td>${escapeHtml(nama)} / ${escapeHtml(nik)}</td></tr>
            <tr><td>${escapeHtml(ttl)}</td></tr>
            <tr><td>${escapeHtml(pendidikan)}</td></tr>
            <tr><td>${escapeHtml(rec.profesi || 'Guru')}</td></tr>
            <tr><td>${escapeHtml(nuptk)}</td></tr>
            <tr><td>${escapeHtml(sertifikatPendidik)}</td></tr>
            <tr><td>${escapeHtml(jabatanFungsional)}</td></tr>
            <tr><td>${escapeHtml(mapelTugas)}</td></tr>
            <tr><td><strong>terhitung mulai ${escapeHtml(periodeMulaiText)} sampai dengan ${escapeHtml(periodeSelesaiText)}</strong></td></tr>
          </table>
        </td>
      </tr>
      <tr>
        <td class="pertelaan-no">2.</td>
        <td class="pertelaan-key">Lokasi Kerja</td>
        <td>SMK Telkom Purwokerto, ${escapeHtml(lokasiKerja)}</td>
      </tr>
      <tr>
        <td class="pertelaan-no">3.</td>
        <td class="pertelaan-key">Beban Kerja dan Jadwal Kerja</td>
        <td>
          Jam pelajaran tatap muka / jam kegiatan: <strong>${escapeHtml(String(jumlahJp))} JP</strong> per minggu (kurang dari 24 JP); 1 JP = ${escapeHtml(String(menitPerJp))} menit.<br />
          Seluruh waktu kerja: ${escapeHtml(String(totalJamMinggu))} jam per minggu dan paling lama ${escapeHtml(String(maksJamHari))} jam per hari (kurang dari 35 jam per minggu dan kurang dari 7 jam per hari).<br />
          Jadwal kerja: ${escapeHtml(jadwalKerja)}
        </td>
      </tr>
      <tr>
        <td class="pertelaan-no">4.</td>
        <td class="pertelaan-key">Upah per Jam Pelajaran (JP)</td>
        <td>
          Rumus Honor Profesional bulanan = <strong>${escapeHtml(upahPerJp)}</strong> &times; (jumlah JP terlaksana + jumlah JP terjadwal yang ditiadakan oleh Lembaga) dalam 1 (satu) bulan.<br /><br />
          Honor per JP telah mencakup penyusunan soal, pelaksanaan ujian, dan penilaian (Pasal 3 ayat (4)).
        </td>
      </tr>
      <tr>
        <td class="pertelaan-no">5.</td>
        <td class="pertelaan-key">Tunjangan Hari Raya Keagamaan</td>
        <td>
          <strong>Sesuai dengan ketentuan Peraturan Perundang-Undangan</strong>, dengan dasar perhitungan Upah sebulan berupa rata-rata Upah bulanan yang diterima selama masa kerja (paling lama 12 (dua belas) bulan terakhir sebelum Hari Raya Keagamaan).<br />
          Rumus: masa kerja &ge; 12 bulan = 1 &times; Upah sebulan; masa kerja 1 bulan s.d. &lt; 12 bulan = (masa kerja dalam bulan &divide; 12) &times; Upah sebulan.
        </td>
      </tr>
      <tr>
        <td class="pertelaan-no">6.</td>
        <td class="pertelaan-key">Kompensasi</td>
        <td>
          <strong>Sesuai dengan ketentuan Peraturan Perundang-Undangan</strong>, dengan dasar perhitungan Upah sebulan berupa rata-rata Upah bulanan yang diterima selama Masa Pekerjaan.<br />
          Rumus: (masa kerja dalam bulan &divide; 12) &times; Upah sebulan.
        </td>
      </tr>
      <tr>
        <td class="pertelaan-no">7.</td>
        <td class="pertelaan-key">Fasilitas Jaminan</td>
        <td>
          <strong>a. BPJS Ketenagakerjaan:</strong> sesuai dengan program yang wajib diikuti oleh pekerja penerima upah menurut ketentuan yang berlaku.<br />
          <strong>b. BPJS Kesehatan:</strong> sesuai dengan ketentuan yang berlaku.
        </td>
      </tr>
    </table>

    <div style="text-align:center;margin-top:18px;font-size:10pt;">
      Ditetapkan di : Purwokerto<br />
      Pada tanggal : ${escapeHtml(tglPenetapan.valid ? tglPenetapan.longIndo : '................................')}
    </div>

    <div style="text-align:center;font-weight:700;margin-top:14px;">Mengetahui/Menyetujui,</div>

    <table class="sig-plain-table">
      <tr>
        <td>
          <strong>PIHAK PERTAMA,</strong>
          <div class="sig-space"></div>
          <div><strong>(${escapeHtml(namaKepsek)})</strong></div>
          <div style="font-style:italic;font-size:9.2pt;">KEPALA SEKOLAH</div>
          <div>NIP ${escapeHtml(nipKepsek)}</div>
        </td>
        <td>
          <strong>PIHAK KEDUA,</strong>
          <div class="sig-space"></div>
          <div><strong>(${escapeHtml(namaUpper)})</strong></div>
        </td>
      </tr>
    </table>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</body>
</html>`;
}

export function buildPerjanjianKerjaPrintHtml(record = {}, options = {}) {
  if (String(record?.jenis_kontrak || '').toLowerCase() === 'paruh_waktu') {
    return buildParuhWaktuHtml(record, options);
  }
  return buildFullTimeHtml(record, options);
}
