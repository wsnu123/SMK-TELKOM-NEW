import { DEFAULT_PEGAWAI_DIRECTORY } from './pegawaiDirectory.js';

export const STATUS_KEPEGAWAIAN_OPTIONS = [
  'Pegtap',
  'Capeg',
  'Profesional Full Time',
  'Profesional Part Time',
];

const FEMALE_KEYWORDS = [
  'sri ',
  'sutri',
  'annisa',
  'yuli ',
  'desti',
  'anggita',
  'aravika',
  'bekti',
  'berlian',
  'dewi ',
  'finka',
  'keksi',
  'nia ',
  'nina ',
  'novi ',
  'nurul ',
  'princess',
  'ratnada',
  'siti ',
  'susi ',
  'tety ',
  'tisna',
  'wahyuni',
];

function inferGender(nama) {
  const lower = String(nama || '').toLowerCase();
  return FEMALE_KEYWORDS.some((kw) => lower.includes(kw)) ? 'P' : 'L';
}

function inferProfesi(pegawai) {
  if (pegawai.role === 'Kepala Sekolah') return 'Kepala Sekolah';
  if (pegawai.jabatan) return pegawai.jabatan;
  if (pegawai.role === 'Petugas Administrasi') return 'Staf Administrasi & Tata Usaha';
  if (pegawai.unit === 'Kesiswaan/SIS') return 'Guru Bimbingan Konseling / Kesiswaan';
  if (pegawai.unit === 'Umum/UM') return 'Tenaga Kependidikan / Administrasi';
  if (String(pegawai.nama || '').includes('S.Kom')) return 'Guru Produktif RPL / TKJ';
  if (String(pegawai.nama || '').includes('S.Si')) return 'Guru Matematika / IPAS';
  if (String(pegawai.nama || '').includes('S.Ag') || String(pegawai.nama || '').includes('S.Sos.I')) {
    return 'Guru Pendidikan Agama Islam';
  }
  return 'Guru Mata Pelajaran';
}

function inferPendidikan(nama) {
  const s2 = /M\.M|M\.Pd|M\.Kom|M\.Si|M\.T/i.test(nama) ? 'S2' : '';
  return { s1: 'S1', s2 };
}

export const INITIAL_DATA_GURU = DEFAULT_PEGAWAI_DIRECTORY.filter(
  (p) => p.nip !== 'wisnu' && p.nip !== '123456'
).map((p, idx) => {
  const { s1, s2 } = inferPendidikan(p.nama);
  const isStructural =
    p.role === 'Kepala Sekolah' ||
    p.role === 'Waka' ||
    Boolean(p.jabatan);

  return {
    id: `guru-${p.nip}`,
    nip: p.nip,
    nik_tg: p.nip,
    nama: p.nama,
    status_kepegawaian: idx < 22 ? 'Pegtap' : idx < 32 ? 'Capeg' : 'Profesional Full Time',
    profesi: inferProfesi(p),
    alamat: 'Purwokerto, Kab. Banyumas, Jawa Tengah',
    no_hp: '-',
    tmt: '',
    tmt_capeg: '',
    masa_kerja: '-',
    jenis_kelamin: inferGender(p.nama),
    tgl_lahir: '',
    tempat_lahir: 'Banyumas',
    usia: '',
    nuptk: '',
    s1,
    s2,
    sertifikasi_pendidik: idx % 2 === 0 ? 'Tersertifikasi' : '',
    sertifikasi_produktif: String(p.nama || '').includes('S.Kom') ? 'BNSP / Industri' : '',
    posisi_struktural: isStructural ? p.jabatan || p.role : '',
    tmt_posisi: '',
    posisi_fungsional: p.unit || 'Kurikulum/KUR',
    type_profesional: p.unit || 'Kurikulum/KUR',
  };
});
