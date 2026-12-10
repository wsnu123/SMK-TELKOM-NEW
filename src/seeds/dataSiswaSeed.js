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

function buildRombelRows(map, tingkat) {
  return Object.entries(map || {}).map(([namaRombel, students]) => {
    const kodeProgram = inferProgramCode(namaRombel);
    let jumlahL = 0;
    let jumlahP = 0;
    for (const entry of students) {
      if (entry[2] === 'P') jumlahP += 1;
      else jumlahL += 1;
    }
    const slug = namaRombel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return {
      id: `rombel-${slug}`,
      tingkat,
      kode_program: kodeProgram,
      program_keahlian: getProgramLabel(kodeProgram),
      nama_rombel: namaRombel,
      kelas: namaRombel,
      wali_kelas: '-',
      jumlah_l: jumlahL,
      jumlah_p: jumlahP,
      total: jumlahL + jumlahP,
      tahun_pelajaran: '2026/2027',
    };
  });
}

export const INITIAL_DATA_SISWA = [
  ...buildRombelRows(SISWA_KELAS_X_BY_CLASS, 'X'),
  ...buildRombelRows(SISWA_KELAS_XI_BY_CLASS, 'XI'),
  ...buildRombelRows(SISWA_KELAS_XII_BY_CLASS, 'XII'),
];
