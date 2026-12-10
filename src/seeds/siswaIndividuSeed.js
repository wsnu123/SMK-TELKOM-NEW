import { SISWA_KELAS_X_BY_CLASS } from './siswaKelasXSeed.js';
import { SISWA_KELAS_XI_BY_CLASS } from './siswaKelasXISeed.js';
import { SISWA_KELAS_XII_BY_CLASS } from './siswaKelasXIISeed.js';

function inferProgramCode(className) {
  const upper = String(className || '').toUpperCase();
  if (upper.includes('TJKT') || upper.includes('TJA') || upper.includes('TKJ')) return 'TJKT';
  return 'PPLG';
}

function getProgramLabel(code) {
  return code === 'TJKT'
    ? 'Teknik Jaringan Komputer dan Telekomunikasi (TJKT)'
    : 'Pengembangan Perangkat Lunak dan Gim (PPLG)';
}

function flattenKelasMap(map, tingkat) {
  const rows = [];
  for (const [kelas, students] of Object.entries(map || {})) {
    const kodeProgram = inferProgramCode(kelas);
    const programLabel = getProgramLabel(kodeProgram);
    for (let idx = 0; idx < students.length; idx += 1) {
      const [nis, nama, jk] = students[idx];
      rows.push({
        id: `siswa-${tingkat.toLowerCase()}-${String(nis || idx).trim()}`,
        tingkat,
        kelas,
        nis: String(nis || '').trim(),
        nisn: '',
        nama: String(nama || '').trim(),
        jk: jk === 'P' ? 'P' : 'L',
        kode_program: kodeProgram,
        program_keahlian: programLabel,
        no_hp: '',
        status: 'Aktif',
        tahun_pelajaran: '2026/2027',
      });
    }
  }
  return rows;
}

export const INITIAL_SISWA_INDIVIDU = [
  ...flattenKelasMap(SISWA_KELAS_X_BY_CLASS, 'X'),
  ...flattenKelasMap(SISWA_KELAS_XI_BY_CLASS, 'XI'),
  ...flattenKelasMap(SISWA_KELAS_XII_BY_CLASS, 'XII'),
];
