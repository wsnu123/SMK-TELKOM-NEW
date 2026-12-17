import { INITIAL_DATA_SISWA } from '../seeds/dataSiswaSeed';
import { INITIAL_SISWA_INDIVIDU } from '../seeds/siswaIndividuSeed';
import { DEFAULT_PEGAWAI_DIRECTORY } from '../seeds/pegawaiDirectory';

const GRADE_SORT_ORDER = { X: 1, XI: 2, XII: 3 };

export function compareKelasNames(a, b) {
  const pa = String(a || '').trim().split(/\s+/);
  const pb = String(b || '').trim().split(/\s+/);
  const ga = GRADE_SORT_ORDER[(pa[0] || '').toUpperCase()] || 99;
  const gb = GRADE_SORT_ORDER[(pb[0] || '').toUpperCase()] || 99;
  if (ga !== gb) return ga - gb;
  return String(a || '').localeCompare(String(b || ''), 'id', { numeric: true });
}

function stripAcademicTitles(rawName) {
  let clean = String(rawName || '').trim();
  if (!clean) return '';
  // Buang gelar belakang setelah koma (mis. "Anggita Laras Pratama, S.Pd, M.Pd" -> "Anggita Laras Pratama")
  if (clean.includes(',')) {
    clean = clean.split(',')[0].trim();
  }
  // Buang gelar depan umum
  clean = clean
    .replace(/^(?:prof\.?|dr\.?|drs\.?|dra\.?|ir\.?|h\.?|hj\.?|k\.?h\.?)\s+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.toLowerCase();
}

function cleanIdDigits(raw) {
  return String(raw || '')
    .trim()
    .replace(/[^0-9A-Za-z]/g, '')
    .toLowerCase();
}

export function formatStudentNisNisn(student) {
  if (!student) return '';
  const nis = String(student.nis || '').trim();
  const nisn = String(student.nisn || '').trim();
  if (nis && nisn) return `${nis} / ${nisn}`;
  return nis || nisn || '';
}

export function buildStudentDirectory(siswaIndividuList = [], siswaList = []) {
  const raw =
    Array.isArray(siswaIndividuList) && siswaIndividuList.length > 0
      ? siswaIndividuList
      : INITIAL_SISWA_INDIVIDU;

  const allStudents = raw
    .filter((s) => s && String(s.nama || '').trim())
    .map((s, idx) => {
      const nis = String(s.nis || '').trim();
      const nisn = String(s.nisn || '').trim();
      return {
        id: String(s.id || `${nis || nisn || idx}-${s.nama}`),
        nama: String(s.nama || '').trim(),
        kelas: String(s.kelas || '').trim(),
        tingkat: String(s.tingkat || '').trim(),
        nis,
        nisn,
        program_keahlian: String(s.program_keahlian || '').trim(),
        kode_program: String(s.kode_program || '').trim(),
        no_hp: String(s.no_hp || '').trim(),
      };
    });

  const kelasSet = new Set();
  const rombelSource =
    Array.isArray(siswaList) && siswaList.length > 0 ? siswaList : INITIAL_DATA_SISWA;
  rombelSource.forEach((r) => {
    const k = String(r?.kelas || r?.nama_rombel || '').trim();
    if (k) kelasSet.add(k);
  });
  allStudents.forEach((s) => {
    if (s.kelas) kelasSet.add(s.kelas);
  });
  const kelasOptions = Array.from(kelasSet).sort(compareKelasNames);

  const byLowerName = new Map();
  const byIdCode = new Map();

  for (const s of allStudents) {
    const nameKey = s.nama.toLowerCase().replace(/\s+/g, ' ');
    if (!byLowerName.has(nameKey)) byLowerName.set(nameKey, []);
    byLowerName.get(nameKey).push(s);

    const nisKey = cleanIdDigits(s.nis);
    if (nisKey && !byIdCode.has(nisKey)) byIdCode.set(nisKey, s);

    const nisnKey = cleanIdDigits(s.nisn);
    if (nisnKey && !byIdCode.has(nisnKey)) byIdCode.set(nisnKey, s);
  }

  const findStudentByName = (rawName, preferredKelas = '') => {
    const key = String(rawName || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!key) return null;
    const matches = byLowerName.get(key);
    if (!matches || matches.length === 0) return null;
    if (preferredKelas) {
      const exactKelas = matches.find(
        (m) => m.kelas.toLowerCase() === String(preferredKelas).trim().toLowerCase()
      );
      if (exactKelas) return exactKelas;
    }
    return matches[0];
  };

  const findStudentByNisOrNisn = (rawId) => {
    const text = String(rawId || '').trim();
    if (!text) return null;
    // Bisa berupa "541261004 / 0091234567" atau salah satu saja
    const segments = text.split(/[\/|,;\s]+/).filter(Boolean);
    for (const seg of segments) {
      const key = cleanIdDigits(seg);
      if (key.length >= 4 && byIdCode.has(key)) {
        return byIdCode.get(key);
      }
    }
    const whole = cleanIdDigits(text);
    if (whole.length >= 4 && byIdCode.has(whole)) {
      return byIdCode.get(whole);
    }
    return null;
  };

  return {
    allStudents,
    kelasOptions,
    findStudentByName,
    findStudentByNisOrNisn,
  };
}

export function buildPegawaiDirectory(pegawaiList = [], guruList = []) {
  const combined = [
    ...(Array.isArray(pegawaiList) ? pegawaiList : []),
    ...(Array.isArray(guruList) ? guruList : []),
    ...DEFAULT_PEGAWAI_DIRECTORY,
  ];

  const byNip = new Map();
  const byFullName = new Map();
  const byBaseName = new Map();
  const options = [];
  const seenKeys = new Set();

  for (const p of combined) {
    if (!p) continue;
    const nip = String(p.nip || '').trim();
    const nama = String(p.nama || '').trim();
    if (!nama) continue;
    const lowerNip = nip.toLowerCase();
    if (lowerNip === 'wisnu' || lowerNip === '123456') continue;

    const baseNameKey = stripAcademicTitles(nama);
    const dedupeKey = lowerNip || `name:${baseNameKey}`;
    if (seenKeys.has(dedupeKey) || (baseNameKey && byBaseName.has(baseNameKey))) {
      // Lengkapi no_hp / jabatan jika entri kedua punya info tambahan
      const existing =
        (lowerNip ? byNip.get(cleanIdDigits(nip)) : null) ||
        (baseNameKey ? byBaseName.get(baseNameKey) : null);
      if (existing) {
        if ((!existing.no_hp || existing.no_hp === '-') && p.no_hp && p.no_hp !== '-') {
          existing.no_hp = String(p.no_hp).trim();
        }
        if (!existing.jabatan && (p.jabatan || p.profesi)) {
          existing.jabatan = String(p.jabatan || p.profesi || '').trim();
        }
        if (!existing.unit && p.unit) existing.unit = String(p.unit).trim();
        const extraNipClean = cleanIdDigits(nip);
        if (extraNipClean && !byNip.has(extraNipClean)) {
          byNip.set(extraNipClean, existing);
        }
      }
      continue;
    }
    seenKeys.add(dedupeKey);

    const entry = {
      nip,
      nama,
      jabatan: String(p.jabatan || p.profesi || '').trim(),
      unit: String(p.unit || '').trim(),
      no_hp: String(p.no_hp || '').trim(),
    };
    options.push(entry);

    const nipClean = cleanIdDigits(nip);
    if (nipClean) byNip.set(nipClean, entry);

    const fullKey = nama.toLowerCase().replace(/\s+/g, ' ');
    if (!byFullName.has(fullKey)) byFullName.set(fullKey, entry);

    const baseKey = stripAcademicTitles(nama);
    if (baseKey && !byBaseName.has(baseKey)) {
      byBaseName.set(baseKey, entry);
    }
  }

  options.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));

  const findPegawaiByNip = (rawNip) => {
    const key = cleanIdDigits(rawNip);
    if (key.length < 4) return null;
    return byNip.get(key) || null;
  };

  const findPegawaiByName = (rawName) => {
    const trimmed = String(rawName || '').trim();
    if (trimmed.length < 3) return null;
    const fullKey = trimmed.toLowerCase().replace(/\s+/g, ' ');
    if (byFullName.has(fullKey)) return byFullName.get(fullKey);
    const baseKey = stripAcademicTitles(trimmed);
    if (baseKey && byBaseName.has(baseKey)) return byBaseName.get(baseKey);
    return null;
  };

  return {
    options,
    findPegawaiByNip,
    findPegawaiByName,
  };
}
