/**
 * Parser & generator template CSV/TSV/Copy-Paste Excel untuk Upload Data Tagihan
 * (Administrasi, Buku Perpustakaan, dan Gabungan Kelulusan).
 */

function normalizeIdKey(raw) {
  return String(raw || '')
    .trim()
    .replace(/[^0-9a-zA-Z]/g, '')
    .toLowerCase();
}

function normalizeNameKey(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ');
}

function normalizeHeaderKey(raw) {
  return String(raw || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function detectDelimiter(text) {
  const firstLines = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 5);

  if (firstLines.length === 0) return ',';
  const sample = firstLines.join('\n');
  const counts = {
    '\t': (sample.match(/\t/g) || []).length,
    ';': (sample.match(/;/g) || []).length,
    ',': (sample.match(/,/g) || []).length,
  };

  if (counts['\t'] >= counts[';'] && counts['\t'] >= counts[','] && counts['\t'] > 0) return '\t';
  if (counts[';'] > counts[','] && counts[';'] > 0) return ';';
  return ',';
}

function parseDelimitedMatrix(rawText) {
  const cleaned = String(rawText || '').replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(cleaned);
  const rows = [];
  let currentRow = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);

  return { rows, delimiter };
}

function isEmptyOrNihil(raw) {
  const v = String(raw || '').trim().toLowerCase();
  if (!v) return true;
  return (
    v === '-' ||
    v === '0' ||
    v === 'rp 0' ||
    v === 'rp0' ||
    v === 'nihil' ||
    v === 'tidak ada' ||
    v === 'tidak' ||
    v === 'kosong' ||
    v === 'none'
  );
}

function formatNominalIfNumeric(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed || isEmptyOrNihil(trimmed)) return '';
  if (/^rp/i.test(trimmed)) return trimmed;
  const numericOnly = trimmed.replace(/[.\s]/g, '').replace(/,00$/, '');
  if (/^\d+$/.test(numericOnly)) {
    const num = Number(numericOnly);
    if (!Number.isNaN(num) && num > 0) {
      return `Rp ${num.toLocaleString('id-ID')}`;
    }
    return '';
  }
  return trimmed;
}

function parseIsoDateFlexible(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yyyy = dmy[3];
    return `${yyyy}-${mm}-${dd}`;
  }
  return trimmed.slice(0, 20);
}

function inferAdminStatus(statusRaw, nominalRaw, rincianRaw) {
  const s = String(statusRaw || '').trim().toLowerCase();
  if (s) {
    if (/(lunas|bebas|clear|nihil|tidak ada|selesai|ok|sudah bayar|valid|^0$)/.test(s)) {
      return 'lunas';
    }
    if (/(ada|tagihan|belum lunas|tunggakan|kurang|cicil|menunggak|hutang|utang|spp)/.test(s)) {
      return 'ada_tagihan';
    }
    if (/(belum verif|pending|menunggu|-)/.test(s)) {
      return 'belum_verifikasi';
    }
  }
  if (!isEmptyOrNihil(nominalRaw) || !isEmptyOrNihil(rincianRaw)) {
    return 'ada_tagihan';
  }
  const cleanNom = String(nominalRaw || '').trim().toLowerCase();
  if (cleanNom === '0' || cleanNom === 'rp 0' || cleanNom === 'rp0') {
    return 'lunas';
  }
  return 'belum_verifikasi';
}

function inferPerpusStatus(statusRaw, rincianRaw) {
  const s = String(statusRaw || '').trim().toLowerCase();
  if (s) {
    if (/(bebas|lunas|clear|aman|nihil|tidak ada|selesai|ok|sudah kembali|^0$)/.test(s)) {
      return 'bebas';
    }
    if (/(ada|tagihan|belum kembali|pinjam|denda|tunggakan|kurang|hilang|rusak|buku)/.test(s)) {
      return 'ada_tagihan';
    }
    if (/(belum verif|pending|menunggu|-)/.test(s)) {
      return 'belum_verifikasi';
    }
  }
  if (!isEmptyOrNihil(rincianRaw)) {
    return 'ada_tagihan';
  }
  return 'belum_verifikasi';
}

function inferTracerStatus(statusRaw) {
  const s = String(statusRaw || '').trim().toLowerCase();
  if (!s) return undefined;
  if (/(selesai|sudah|lunas|ok|terverifikasi|lengkap|isi)/.test(s) && !/belum/.test(s)) {
    return 'selesai';
  }
  if (/(menunggu|konfirmasi|pending)/.test(s)) {
    return 'menunggu_verifikasi';
  }
  if (/(belum|tidak|kosong|-)/.test(s)) {
    return 'belum';
  }
  return undefined;
}

function mapHeadersToColumns(headerCells, scope) {
  const map = {};
  const normalized = headerCells.map(normalizeHeaderKey);

  const assignFirst = (field, predicate) => {
    if (map[field] !== undefined) return;
    const idx = normalized.findIndex((h, i) => !Object.values(map).includes(i) && predicate(h));
    if (idx !== -1) map[field] = idx;
  };

  // Identitas siswa
  assignFirst('nisn', (h) => h === 'nisn' || h.includes('nisn'));
  assignFirst('nis', (h) => h === 'nis' || h === 'no induk' || h === 'nomor induk' || h === 'nis siswa');
  assignFirst('nama', (h) =>
    ['nama', 'nama siswa', 'nama lengkap', 'siswa', 'peserta didik', 'nama peserta didik', 'alumni'].includes(h) ||
    h.includes('nama siswa') ||
    h.includes('nama lengkap')
  );
  assignFirst('kelas', (h) => h === 'kelas' || h === 'rombel' || h === 'kelas rombel' || h.includes('kelas'));

  if (scope === 'perpustakaan') {
    assignFirst('perpustakaan_status', (h) =>
      h.includes('status') || h === 'bebas perpus' || h === 'ket status'
    );
    assignFirst('tagihan_perpustakaan_rincian', (h) =>
      h.includes('rincian') ||
      h.includes('buku') ||
      h.includes('tagihan') ||
      h.includes('denda') ||
      h.includes('keterangan') ||
      h.includes('catatan') ||
      h.includes('pinjam')
    );
    assignFirst('tanggal_perpustakaan', (h) => h.includes('tanggal') || h.includes('tgl'));
    assignFirst('petugas_perpustakaan', (h) => h.includes('petugas') || h.includes('pustakawan'));
  } else if (scope === 'administrasi') {
    assignFirst('administrasi_status', (h) => h.includes('status'));
    assignFirst('tagihan_administrasi_nominal', (h) =>
      h.includes('nominal') ||
      h.includes('jumlah') ||
      h.includes('total') ||
      h.includes('biaya') ||
      h.includes('tunggakan') ||
      h.includes('kekurangan') ||
      h === 'tagihan'
    );
    assignFirst('tagihan_administrasi_rincian', (h) =>
      h.includes('rincian') ||
      h.includes('keterangan') ||
      h.includes('uraian') ||
      h.includes('detail') ||
      h.includes('catatan') ||
      h.includes('jenis tagihan')
    );
    assignFirst('tanggal_administrasi', (h) => h.includes('tanggal') || h.includes('tgl'));
    assignFirst('petugas_administrasi', (h) => h.includes('petugas'));
  } else {
    // Gabungan (all)
    assignFirst('administrasi_status', (h) =>
      h.includes('status admin') || h.includes('status keuangan') || h.includes('status spp')
    );
    assignFirst('tagihan_administrasi_nominal', (h) =>
      h.includes('nominal') || h.includes('jumlah tagihan') || h.includes('total tagihan') || h.includes('tagihan admin')
    );
    assignFirst('tagihan_administrasi_rincian', (h) =>
      h.includes('rincian admin') || h.includes('keterangan admin') || h.includes('rincian tagihan admin')
    );
    assignFirst('tanggal_administrasi', (h) => h.includes('tanggal admin') || h.includes('tgl admin'));
    assignFirst('petugas_administrasi', (h) => h.includes('petugas admin'));

    assignFirst('perpustakaan_status', (h) =>
      h.includes('status perpus') || h.includes('status buku')
    );
    assignFirst('tagihan_perpustakaan_rincian', (h) =>
      h.includes('rincian perpus') ||
      h.includes('rincian buku') ||
      h.includes('tagihan buku') ||
      h.includes('tagihan perpus') ||
      h.includes('buku')
    );
    assignFirst('tanggal_perpustakaan', (h) => h.includes('tanggal perpus') || h.includes('tgl perpus'));
    assignFirst('petugas_perpustakaan', (h) => h.includes('petugas perpus') || h.includes('pustakawan'));

    assignFirst('tracer_study_status', (h) => h.includes('tracer'));
  }

  return map;
}

/**
 * Parse teks CSV/TSV menjadi preview baris tagihan + payload siap kirim ke server.
 */
export function parseTagihanUploadText(rawText, { scope = 'perpustakaan', existingStudents = [], defaultPetugas = '' } = {}) {
  const { rows, delimiter } = parseDelimitedMatrix(rawText);
  if (rows.length < 2) {
    return {
      ok: false,
      error: 'Data minimal berisi 1 baris header kolom dan 1 baris data siswa.',
      items: [],
      warnings: [],
      stats: { total: 0, matched: 0, created: 0, warnings: 0 },
      delimiter,
    };
  }

  const headerRow = rows[0];
  const colMap = mapHeadersToColumns(headerRow, scope);

  if (colMap.nis === undefined && colMap.nisn === undefined && colMap.nama === undefined) {
    return {
      ok: false,
      error:
        'Kolom identitas siswa tidak dikenali. Pastikan baris pertama berisi header seperti "NIS", "NISN", atau "Nama Siswa".',
      items: [],
      warnings: [],
      stats: { total: 0, matched: 0, created: 0, warnings: 0 },
      delimiter,
    };
  }

  // Indeks siswa untuk auto-matching
  const byNisn = new Map();
  const byNis = new Map();
  const byNama = new Map();
  for (const s of existingStudents || []) {
    const kNisn = normalizeIdKey(s.nisn);
    const kNis = normalizeIdKey(s.nis);
    const kNama = normalizeNameKey(s.nama);
    if (kNisn) byNisn.set(kNisn, s);
    if (kNis) byNis.set(kNis, s);
    if (kNama && !byNama.has(kNama)) byNama.set(kNama, s);
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const warnings = [];
  const items = [];
  let matchedCount = 0;
  let newCount = 0;

  for (let rIdx = 1; rIdx < rows.length; rIdx += 1) {
    const row = rows[rIdx];
    const getCell = (field) => {
      const idx = colMap[field];
      return idx !== undefined ? String(row[idx] || '').trim() : '';
    };

    const rawNis = getCell('nis');
    const rawNisn = getCell('nisn');
    const rawNama = getCell('nama');
    const rawKelas = getCell('kelas');

    if (!rawNis && !rawNisn && !rawNama) continue;

    if (/e\+/i.test(rawNisn) || /e\+/i.test(rawNis)) {
      warnings.push(
        `Baris ${rIdx + 1} (${rawNama || rawNis || rawNisn}): NIS/NISN terbaca dalam format ilmiah Excel (${rawNisn || rawNis}). Format kolom menjadi Text di Excel agar angka tidak terpotong.`
      );
    }

    const kNisn = normalizeIdKey(rawNisn);
    const kNis = normalizeIdKey(rawNis);
    const kNama = normalizeNameKey(rawNama);

    const matchedStudent =
      (kNisn && byNisn.get(kNisn)) ||
      (kNis && byNis.get(kNis)) ||
      (kNama && byNama.get(kNama)) ||
      null;

    if (matchedStudent) matchedCount += 1;
    else newCount += 1;

    const finalNis = rawNis || String(matchedStudent?.nis || '').trim();
    const finalNisn = rawNisn || String(matchedStudent?.nisn || '').trim();
    const finalNama = rawNama || String(matchedStudent?.nama || '').trim();
    const finalKelas = rawKelas || String(matchedStudent?.kelas || (matchedStudent ? '' : 'Alumni')).trim();

    if (!finalNama && !finalNis && !finalNisn) {
      warnings.push(`Baris ${rIdx + 1} dilewati karena Nama, NIS, dan NISN kosong.`);
      continue;
    }

    const cleanKey = normalizeIdKey(finalNis || finalNisn);
    const recordId =
      matchedStudent?.id ||
      (cleanKey ? `kelulusan-${cleanKey}` : `kelulusan-import-${rIdx}-${Date.now()}`);

    const payload = {
      id: recordId,
      record_type: 'student',
      nis: finalNis,
      nisn: finalNisn,
      nama: finalNama,
      kelas: finalKelas,
      program_keahlian: String(matchedStudent?.program_keahlian || '').trim(),
      no_hp: String(matchedStudent?.no_hp || '').trim(),
    };

    if (scope === 'administrasi' || scope === 'all') {
      const rawStatus = getCell('administrasi_status');
      const rawNom = getCell('tagihan_administrasi_nominal');
      const rawRincian = getCell('tagihan_administrasi_rincian');
      const rawTgl = getCell('tanggal_administrasi');
      const rawPetugas = getCell('petugas_administrasi');

      if (scope === 'administrasi' || rawStatus || rawNom || rawRincian) {
        const admStatus = inferAdminStatus(rawStatus, rawNom, rawRincian);
        payload.administrasi_status = admStatus;
        payload.tagihan_administrasi_nominal =
          admStatus === 'ada_tagihan' ? formatNominalIfNumeric(rawNom) : '';
        payload.tagihan_administrasi_rincian =
          admStatus === 'ada_tagihan' && !isEmptyOrNihil(rawRincian) ? rawRincian : '';
        payload.tanggal_administrasi =
          parseIsoDateFlexible(rawTgl) || (admStatus !== 'belum_verifikasi' ? todayIso : '');
        payload.petugas_administrasi = rawPetugas || defaultPetugas || '';
      }
    }

    if (scope === 'perpustakaan' || scope === 'all') {
      const rawStatus = getCell('perpustakaan_status');
      const rawRincian = getCell('tagihan_perpustakaan_rincian');
      const rawTgl = getCell('tanggal_perpustakaan');
      const rawPetugas = getCell('petugas_perpustakaan');

      if (scope === 'perpustakaan' || rawStatus || rawRincian) {
        const perpusStatus = inferPerpusStatus(rawStatus, rawRincian);
        payload.perpustakaan_status = perpusStatus;
        payload.tagihan_perpustakaan_rincian =
          perpusStatus === 'ada_tagihan' && !isEmptyOrNihil(rawRincian) ? rawRincian : '';
        payload.tanggal_perpustakaan =
          parseIsoDateFlexible(rawTgl) || (perpusStatus !== 'belum_verifikasi' ? todayIso : '');
        payload.petugas_perpustakaan = rawPetugas || defaultPetugas || '';
      }
    }

    if (scope === 'all') {
      const rawTracer = getCell('tracer_study_status');
      const inferredTracer = inferTracerStatus(rawTracer);
      if (inferredTracer) {
        payload.tracer_study_status = inferredTracer;
      }
    }

    items.push({
      rowNumber: rIdx + 1,
      matched: Boolean(matchedStudent),
      payload,
    });
  }

  if (items.length === 0) {
    return {
      ok: false,
      error: 'Tidak ada baris data siswa yang valid untuk diunggah.',
      items: [],
      warnings,
      stats: { total: 0, matched: 0, created: 0, warnings: warnings.length },
      delimiter,
    };
  }

  return {
    ok: true,
    error: '',
    items,
    warnings,
    stats: {
      total: items.length,
      matched: matchedCount,
      created: newCount,
      warnings: warnings.length,
    },
    delimiter,
  };
}

export function buildTagihanTemplateCsv(scope = 'perpustakaan', defaultPetugas = '') {
  const todayIso = new Date().toISOString().slice(0, 10);
  const petugasPerpus = defaultPetugas || 'Nugrahani Puspita Sari, S.IPust';
  const petugasAdmin = defaultPetugas || 'Petugas Administrasi TU';

  if (scope === 'perpustakaan') {
    return [
      'NIS;NISN;Nama Siswa;Kelas;Status Perpustakaan;Rincian Tagihan Buku;Tanggal;Petugas Perpustakaan',
      `541241001;0081234567;Contoh Siswa Ada Tagihan;XII PPLG 1;Ada Tagihan;Buku Pemrograman Web XII (1 eks) belum kembali, denda Rp 10.000;${todayIso};${petugasPerpus}`,
      `541241002;0081234568;Contoh Siswa Bebas Perpus;XII PPLG 1;Bebas Perpus;-;${todayIso};${petugasPerpus}`,
    ].join('\r\n');
  }

  if (scope === 'administrasi') {
    return [
      'NIS;NISN;Nama Siswa;Kelas;Status Administrasi;Nominal Tagihan;Rincian Tagihan;Tanggal;Petugas Administrasi',
      `541241001;0081234567;Contoh Siswa Ada Tagihan;XII PPLG 1;Ada Tagihan;Rp 450.000;SPP Mei-Juni 2026 & Biaya Ujian;${todayIso};${petugasAdmin}`,
      `541241002;0081234568;Contoh Siswa Lunas;XII PPLG 1;Lunas;0;-;${todayIso};${petugasAdmin}`,
    ].join('\r\n');
  }

  return [
    'NIS;NISN;Nama Siswa;Kelas;Status Administrasi;Nominal Tagihan;Rincian Administrasi;Status Perpustakaan;Rincian Tagihan Buku;Status Tracer Study',
    '541241001;0081234567;Contoh Siswa 1;XII PPLG 1;Ada Tagihan;Rp 450.000;SPP Mei-Juni 2026;Ada Tagihan;Buku Basis Data XII belum kembali;Belum',
    '541241002;0081234568;Contoh Siswa 2;XII PPLG 1;Lunas;0;-;Bebas Perpus;-;Selesai',
  ].join('\r\n');
}

export function downloadTagihanTemplateCsv(scope = 'perpustakaan', defaultPetugas = '') {
  const csvBody = buildTagihanTemplateCsv(scope, defaultPetugas);
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const filename =
    scope === 'perpustakaan'
      ? 'template-tagihan-buku-perpustakaan.csv'
      : scope === 'administrasi'
      ? 'template-tagihan-administrasi.csv'
      : 'template-tagihan-kelulusan-gabungan.csv';
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
