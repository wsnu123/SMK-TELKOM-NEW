/**
 * Direktori Akun Internal SMK Telkom Purwokerto
 * - Developer (Super Admin): username `wisnu`
 * - 4 Admin Utama / Pengelola CRUD & Kelola Admin (Super Admin):
 *   1. Sutri Aniroh, S.Kom (23940003)
 *   2. Annisa Nur Rosita, S.Psi (22000017)
 *   3. Yuli Opiasari, S.E (20830002)
 *   4. Sri Mulani Widayati, S.Pd, M.Pd (96700039) — sekaligus Kepala Tata Usaha (penerima disposisi KS)
 * - Kepala Sekolah (satu-satunya yang berwenang ACC disposisi): Aris Puji Santoso, S.Kom, M.M (07790022)
 * - 4 Wakil Kepala Sekolah (Waka — penerima disposisi dari KS untuk menunjuk guru/karyawan):
 *   1. Waka Humas: Krisma Dwi Brata, S.Kom (20900025) — Humas/HUM
 *   2. Waka Kurikulum: Desti Nurcahyani, S.Pd.Si (20860019) — Kurikulum/KUR
 *   3. Waka Sarpras: Yogi Sasongko, S.Kom (25810003) — Sarpras/SAR
 *   4. Waka Kesiswaan: Arif Muttakin, S.T (19870007) — Kesiswaan/SIS
 * - Guru & Pegawai lainnya: role `Staf Unit`, login memakai NIP & password = NIP
 * Seluruh kata sandi disimpan dalam bentuk SHA-256 hex digest (bukan plaintext).
 */

export const AUTHORIZED_ADMIN_NIPS = [
  'wisnu',
  '23940003', // Sutri Aniroh, S.Kom
  '22000017', // Annisa Nur Rosita, S.Psi
  '20830002', // Yuli Opiasari, S.E
  '96700039', // Sri Mulani Widayati, S.Pd, M.Pd (Kepala TU & Super Admin)
];

const AUTHORIZED_ADMIN_NIP_SET = new Set(AUTHORIZED_ADMIN_NIPS.map((n) => n.toLowerCase()));

export const WAKA_PEJABAT_CONFIG = {
  '20900025': {
    nip: '20900025',
    nama: 'Krisma Dwi Brata, S.Kom',
    jabatan: 'Waka Humas',
    unit: 'Humas/HUM',
    units: ['Humas/HUM'],
    role: 'Waka',
  },
  '20860019': {
    nip: '20860019',
    nama: 'Desti Nurcahyani, S.Pd.Si',
    jabatan: 'Waka Kurikulum',
    unit: 'Kurikulum/KUR',
    units: ['Kurikulum/KUR'],
    role: 'Waka',
  },
  '25810003': {
    nip: '25810003',
    nama: 'Yogi Sasongko, S.Kom',
    jabatan: 'Waka Sarpras',
    unit: 'Sarpras/SAR',
    units: ['Sarpras/SAR', 'Logistik/LOG'],
    role: 'Waka',
  },
  '19870007': {
    nip: '19870007',
    nama: 'Arif Muttakin, S.T',
    jabatan: 'Waka Kesiswaan',
    unit: 'Kesiswaan/SIS',
    units: ['Kesiswaan/SIS'],
    role: 'Waka',
  },
};

export const KEPALA_TU_CONFIG = {
  nip: '96700039',
  nama: 'Sri Mulani Widayati, S.Pd, M.Pd',
  jabatan: 'Kepala Tata Usaha',
  unit: 'Umum/UM',
  units: ['Umum/UM', 'SDM/SDM'],
};

export const UNIT_PEJABAT_DISPOSISI_MAP = {
  'Humas/HUM': {
    nip: '20900025',
    nama: 'Krisma Dwi Brata, S.Kom',
    jabatan: 'Waka Humas',
  },
  'Kurikulum/KUR': {
    nip: '20860019',
    nama: 'Desti Nurcahyani, S.Pd.Si',
    jabatan: 'Waka Kurikulum',
  },
  'Sarpras/SAR': {
    nip: '25810003',
    nama: 'Yogi Sasongko, S.Kom',
    jabatan: 'Waka Sarpras',
  },
  'Kesiswaan/SIS': {
    nip: '19870007',
    nama: 'Arif Muttakin, S.T',
    jabatan: 'Waka Kesiswaan',
  },
  'Umum/UM': {
    nip: '96700039',
    nama: 'Sri Mulani Widayati, S.Pd, M.Pd',
    jabatan: 'Kepala Tata Usaha',
  },
  'Logistik/LOG': {
    nip: '25810003',
    nama: 'Yogi Sasongko, S.Kom',
    jabatan: 'Waka Sarpras (Logistik)',
  },
  'SDM/SDM': {
    nip: '96700039',
    nama: 'Sri Mulani Widayati, S.Pd, M.Pd',
    jabatan: 'Kepala Tata Usaha (SDM)',
  },
};

export function getPejabatPenerimaByUnit(unit) {
  return UNIT_PEJABAT_DISPOSISI_MAP[unit] || null;
}

export function formatPejabatPenerimaLabel(unit) {
  const pejabat = getPejabatPenerimaByUnit(unit);
  if (!pejabat) return unit || '-';
  return `${pejabat.jabatan} · ${pejabat.nama}`;
}

export function isWakaAccount(user) {
  if (!user) return false;
  const nipKey = String(user.nip || '').trim().toLowerCase();
  if (WAKA_PEJABAT_CONFIG[nipKey]) return true;
  return user.role === 'Waka';
}

export function isKepalaTuAccount(user) {
  if (!user) return false;
  const nipKey = String(user.nip || '').trim().toLowerCase();
  if (nipKey === KEPALA_TU_CONFIG.nip.toLowerCase()) return true;
  return String(user.jabatan || '').toLowerCase().includes('kepala tata usaha');
}

export function isDisposisiReceiver(user) {
  return isWakaAccount(user) || isKepalaTuAccount(user);
}

export function getDisposisiUnitsForUser(user) {
  if (!user) return [];
  const nipKey = String(user.nip || '').trim().toLowerCase();
  if (WAKA_PEJABAT_CONFIG[nipKey]) {
    return WAKA_PEJABAT_CONFIG[nipKey].units;
  }
  if (nipKey === KEPALA_TU_CONFIG.nip.toLowerCase() || isKepalaTuAccount(user)) {
    return KEPALA_TU_CONFIG.units;
  }
  if (user.role === 'Waka' && user.unit) {
    return [user.unit];
  }
  return user.unit ? [user.unit] : [];
}

/**
 * Menentukan apakah akun memiliki hak penuh Kelola Admin & CRUD persuratan.
 * Hanya 4 admin resmi (Bu Sutri, Bu Annisa Rosita, Bu Yuli Opiasari, Bu Sri Mulani)
 * dan Developer (wisnu) — tidak termasuk Kepala Sekolah, Waka, maupun Staf Unit.
 */
export function isAuthorizedCrudAdmin(user) {
  if (!user) return false;
  if (
    user.role === 'Kepala Sekolah' ||
    user.role === 'Staf Unit' ||
    user.role === 'Waka'
  ) {
    return false;
  }
  const nipKey = String(user.nip || '').trim().toLowerCase();
  if (AUTHORIZED_ADMIN_NIP_SET.has(nipKey)) return true;
  return user.role === 'Super Admin';
}

export const DEFAULT_PEGAWAI_DIRECTORY = [
  {
    id: 'pegawai-dev-wisnu',
    nip: 'wisnu',
    nama: 'Wisnu (Developer)',
    unit: 'Umum/UM',
    email: 'wsnu568@gmail.com',
    role: 'Super Admin',
    aktif: true,
    passwordHash: '45528769b64cd18b11a87912c54d043c0bb8bc906bf940834c2e200187c72f0a',
    created_at: '2026-11-01T07:00:00.000Z',
  },
  {
    id: 'pegawai-kepsek-07790022',
    nip: '07790022',
    nama: 'Aris Puji Santoso, S.Kom, M.M',
    unit: 'Umum/UM',
    email: 'kepsek@smktelkom-pwt.sch.id',
    role: 'Kepala Sekolah',
    aktif: true,
    passwordHash: '34edc5c547c1a384317e052b31a85fe037577aaa08878fdd4a27cc4b00d011f3',
    created_at: '2026-11-01T07:05:00.000Z',
  },
  {
    id: 'pegawai-guru-23940003',
    nip: '23940003',
    nama: 'Sutri Aniroh, S.Kom',
    unit: 'Umum/UM',
    email: '',
    role: 'Super Admin',
    aktif: true,
    passwordHash: 'ea8f1d9e6d246900b4a078748902ea78fc1dc81f8e4f1ad80f4ba8ae5e3c3e30',
    created_at: '2026-11-01T07:10:00.000Z',
  },
  {
    id: 'pegawai-guru-22000017',
    nip: '22000017',
    nama: 'Annisa Nur Rosita, S.Psi',
    unit: 'Kesiswaan/SIS',
    email: '',
    role: 'Super Admin',
    aktif: true,
    passwordHash: '6d2d708847114eac3d25b76e164cac93de9e01deafe0790c714d39518f0d86c1',
    created_at: '2026-11-01T07:11:00.000Z',
  },
  {
    id: 'pegawai-guru-20830002',
    nip: '20830002',
    nama: 'Yuli Opiasari, S.E',
    unit: 'Umum/UM',
    email: '',
    role: 'Super Admin',
    aktif: true,
    passwordHash: '77aa3363d603b44f526a0da37f2d5d021a7bd6896e17898d3bfd61e5e5b40f50',
    created_at: '2026-11-01T07:12:00.000Z',
  },
  {
    id: 'pegawai-guru-96700039',
    nip: '96700039',
    nama: 'Sri Mulani Widayati, S.Pd, M.Pd',
    unit: 'Umum/UM',
    email: '',
    role: 'Super Admin',
    jabatan: 'Kepala Tata Usaha',
    aktif: true,
    passwordHash: 'f82ddd7a7791edfe30b0d4cc768a482ee64f4160c89080183dc12b391b89e7a9',
    created_at: '2026-11-01T07:13:00.000Z',
  },
  {
    id: 'pegawai-default-123456',
    nip: '123456',
    nama: 'Admin Tata Usaha',
    unit: 'Umum/UM',
    email: 'tu@smktelkom-pwt.sch.id',
    role: 'Admin TU',
    aktif: true,
    passwordHash: '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9',
    created_at: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'pegawai-guru-25990015',
    nip: '25990015',
    nama: 'Agung Restu Saputra, S.Kom',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '7eb7c2b18b8f3cdd93b21ed797dd74a3dd82d825854838d31948dbbe306500d4',
    created_at: '2026-11-02T08:00:00.000Z',
  },
  {
    id: 'pegawai-guru-04850027',
    nip: '04850027',
    nama: 'Agus Indra Cahaya, S.Kom., M.Kom',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'ae073162e42cb57b6dccf6cff60f22ba58f5baaa6e334f49a30acac4515070cb',
    created_at: '2026-11-02T08:01:00.000Z',
  },
  {
    id: 'pegawai-guru-26850008',
    nip: '26850008',
    nama: 'Agus Prianto, S.T., M.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '4bc6feea81996a0767a638936604ba2b719ede6c3f072719f97580ab6be3de1a',
    created_at: '2026-11-02T08:02:00.000Z',
  },
  {
    id: 'pegawai-guru-06690023',
    nip: '06690023',
    nama: 'Agus Widodo, S.Kom',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '41a8bd5d8c09ad8ac8853a55444b633bd36454fa01af8c62a1b40dbbf1ab43ca',
    created_at: '2026-11-02T08:03:00.000Z',
  },
  {
    id: 'pegawai-guru-25880017',
    nip: '25880017',
    nama: 'Andang Joko Patrianto, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'fae8b180941aab7dd22201962894cba47843288f4fde841905344a28ff0bb5a7',
    created_at: '2026-11-02T08:04:00.000Z',
  },
  {
    id: 'pegawai-guru-18860124',
    nip: '18860124',
    nama: 'Arif Munandar, S.Si',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '75acf50eca43ca02b8919eabb3036b0fe6cd0eacfe625f0feeac0677964b74ac',
    created_at: '2026-11-02T08:05:00.000Z',
  },
  {
    id: 'pegawai-guru-19870007',
    nip: '19870007',
    nama: 'Arif Muttakin, S.T',
    unit: 'Kesiswaan/SIS',
    email: '',
    role: 'Waka',
    jabatan: 'Waka Kesiswaan',
    aktif: true,
    passwordHash: '0a91abdc4d2cc900938a07fb68806fac928b1d715486d8615e8214e383b696ec',
    created_at: '2026-11-02T08:06:00.000Z',
  },
  {
    id: 'pegawai-guru-20860016',
    nip: '20860016',
    nama: 'Aris Rianto, S.Kom',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'b58cc248b416bd69bfc58bda1542ba60c871147e1e1d04d6d2966c5f6e7de6cf',
    created_at: '2026-11-02T08:07:00.000Z',
  },
  {
    id: 'pegawai-guru-16850007',
    nip: '16850007',
    nama: 'Bayu Aji Sukma, S.Si',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'e42f7f28b392d108da142cfb463aaba7a8abf576c604280431cb8a92238cb66b',
    created_at: '2026-11-02T08:08:00.000Z',
  },
  {
    id: 'pegawai-guru-23840005',
    nip: '23840005',
    nama: 'Herdiyanto, S.Sos.I., M.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '4fef99d529d043dabe126f1ee3a8d38312d0720da39dbb9a8ce2f8d8034c02b6',
    created_at: '2026-11-02T08:09:00.000Z',
  },
  {
    id: 'pegawai-guru-25860007',
    nip: '25860007',
    nama: 'Imam Sugiarto, S.Pd.I., M.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'd0745e5f86549f744ded64b0955a596382834542f68a8427c3b2234317fda452',
    created_at: '2026-11-02T08:10:00.000Z',
  },
  {
    id: 'pegawai-guru-20900025',
    nip: '20900025',
    nama: 'Krisma Dwi Brata, S.Kom',
    unit: 'Humas/HUM',
    email: '',
    role: 'Waka',
    jabatan: 'Waka Humas',
    aktif: true,
    passwordHash: 'b8573adde556ad51980602317a4837a24707c8eb608910ece46c1c39c756b17f',
    created_at: '2026-11-02T08:11:00.000Z',
  },
  {
    id: 'pegawai-guru-26970040',
    nip: '26970040',
    nama: 'Oki Andrianto, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '1722d9d0f0869d80e94b2414ff38c4c138307ec3414727b9fae4dc34de5e94e5',
    created_at: '2026-11-02T08:12:00.000Z',
  },
  {
    id: 'pegawai-guru-25910019',
    nip: '25910019',
    nama: 'Prasetyo Adi Wibowo, S.Pd, M.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '05fe17fa74e05c573662fae99cc1d0ed9c920d5729047071eb2ca2c75bc499d8',
    created_at: '2026-11-02T08:13:00.000Z',
  },
  {
    id: 'pegawai-guru-19850011',
    nip: '19850011',
    nama: 'Ragil Rudi Priyanto, S.Si',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '01e50298827c9cae0fa6ff6818c740a38554e320cd0ed6f8292d97e668860058',
    created_at: '2026-11-02T08:14:00.000Z',
  },
  {
    id: 'pegawai-guru-25730009',
    nip: '25730009',
    nama: 'Ratnada, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'a356385e40be4ac22a73c4f09d70273ec95da69111c4b06d0acf07660e4e534a',
    created_at: '2026-11-02T08:15:00.000Z',
  },
  {
    id: 'pegawai-guru-21960016',
    nip: '21960016',
    nama: 'Thoriq Abdul Azis M, S.Kom',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'a4b6150d555a6dc740ff3e97f9a7bdec94ea126cfc391ee83ff30e812912b071',
    created_at: '2026-11-02T08:16:00.000Z',
  },
  {
    id: 'pegawai-guru-05720058',
    nip: '05720058',
    nama: 'Tofik Nurhadi, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'e1da4e5b26520e01309a01c926ea377016a9ba721a33b48acb9fc3820e643518',
    created_at: '2026-11-02T08:17:00.000Z',
  },
  {
    id: 'pegawai-guru-26010014',
    nip: '26010014',
    nama: 'Urip Zakhri Billah Hibatullah, S.Kom',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '2cd3e03b1466151b13091b3b5f702893a7082ba40315efe4951f936112e47850',
    created_at: '2026-11-02T08:18:00.000Z',
  },
  {
    id: 'pegawai-guru-25810003',
    nip: '25810003',
    nama: 'Yogi Sasongko, S.Kom',
    unit: 'Sarpras/SAR',
    email: '',
    role: 'Waka',
    jabatan: 'Waka Sarpras',
    aktif: true,
    passwordHash: '8343b42d11fa2064e3387b3dcf4f220757384b1274205ca6222d64abadb6ca24',
    created_at: '2026-11-02T08:19:00.000Z',
  },
  {
    id: 'pegawai-guru-25920024',
    nip: '25920024',
    nama: 'Anggita Laras Pratama, S.Pd, M.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '0896adc76537f9a3adbbaeb908a65ddad966b71d543f33474a2a74042338b576',
    created_at: '2026-11-02T08:20:00.000Z',
  },
  {
    id: 'pegawai-guru-26980051',
    nip: '26980051',
    nama: 'Aravika Prakusiya, S.Kom',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'c6cfc32092f99b22b60a745af781c102a955c32245eaf258b1469e60d025005c',
    created_at: '2026-11-02T08:22:00.000Z',
  },
  {
    id: 'pegawai-guru-06810040',
    nip: '06810040',
    nama: 'Bekti Abriyanti Dwi Laksani, S.Psi',
    unit: 'Kesiswaan/SIS',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'c264239be611fad72d2f534165b7735e49b0159d0d0d39e05d8fb8251f77e977',
    created_at: '2026-11-02T08:23:00.000Z',
  },
  {
    id: 'pegawai-guru-17840098',
    nip: '17840098',
    nama: 'Berlian Windasari, S.Kom',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '59031d880a7d5f0132513bcea8b8579b04d680a420afe60c2672ac6afbd1fd0c',
    created_at: '2026-11-02T08:24:00.000Z',
  },
  {
    id: 'pegawai-guru-20860019',
    nip: '20860019',
    nama: 'Desti Nurcahyani, S.Pd.Si',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Waka',
    jabatan: 'Waka Kurikulum',
    aktif: true,
    passwordHash: '292368fe64d5ec3ba214007454885ac3631bb91a1d0e8047c7dd23dfacaa8cc1',
    created_at: '2026-11-02T08:25:00.000Z',
  },
  {
    id: 'pegawai-guru-24900009',
    nip: '24900009',
    nama: 'Dewi Arimbi Suprobowati, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '8c0f7e0035553d290cb2726626a7e2e39d949fba7756856112ebd34afc95a75c',
    created_at: '2026-11-02T08:26:00.000Z',
  },
  {
    id: 'pegawai-guru-25940025',
    nip: '25940025',
    nama: 'Finka Ayu Fitriani, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'd431522e74f3aec49df08e4bb30f1ae25f43b59cfe59ff507b61bfaac1dfbda0',
    created_at: '2026-11-02T08:27:00.000Z',
  },
  {
    id: 'pegawai-guru-25860006',
    nip: '25860006',
    nama: 'Keksi Manik Setyawati, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '7591272d5e362767aee408e61eaf1bafbb36a18941d8c47ecd308a06eaebc6d5',
    created_at: '2026-11-02T08:28:00.000Z',
  },
  {
    id: 'pegawai-guru-23990015',
    nip: '23990015',
    nama: 'Nia Yuliana, S.Ak',
    unit: 'Umum/UM',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'eeb7e0e52e1b6de446fa858b434e1d925f7503ac30ed349950ad82aa58066da5',
    created_at: '2026-11-02T08:29:00.000Z',
  },
  {
    id: 'pegawai-guru-22890001',
    nip: '22890001',
    nama: 'Nina Wijiati, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '89cf82d8d448eee3947869e8dfe9d9aeb21f4cefd0f3555e6a47821fa69278c1',
    created_at: '2026-11-02T08:30:00.000Z',
  },
  {
    id: 'pegawai-guru-26030015',
    nip: '26030015',
    nama: 'Novi Lailatul Faizah, S.Kom',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'fed5f2853cf4f5d7fd9b3e68e6fe5a421614e789e580a9bb09cac3a1926c24dd',
    created_at: '2026-11-02T08:31:00.000Z',
  },
  {
    id: 'pegawai-guru-18920103',
    nip: '18920103',
    nama: 'Nurul Indah Sari, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '888e48e338bec90cadec170917b5266763d3beca085a13b415e2f19cdc8ac1db',
    created_at: '2026-11-02T08:32:00.000Z',
  },
  {
    id: 'pegawai-guru-25960027',
    nip: '25960027',
    nama: 'Princess Iqlima Kafilla, S.Kom., M.Kom',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '5bdcd3917de1bbe7727f5f396e94e8d76f4c39057a137dac34d20f599f0ff80a',
    created_at: '2026-11-02T08:33:00.000Z',
  },
  {
    id: 'pegawai-guru-03680011',
    nip: '03680011',
    nama: 'Siti Mufsohah Muhimmati, S.Ag',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '73399733f101116e822a11fe4b595df86bc8f11172e9fd7d9e70b8a1386cb6ea',
    created_at: '2026-11-02T08:34:00.000Z',
  },
  {
    id: 'pegawai-guru-96710040',
    nip: '96710040',
    nama: 'Susi Listyarini, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '2fccbfd8d1ffde594aea88b8b386bdd4ef212974b5c95c33f011c92e66a18244',
    created_at: '2026-11-02T08:36:00.000Z',
  },
  {
    id: 'pegawai-guru-07830021',
    nip: '07830021',
    nama: 'Tety Wityasari, S.E',
    unit: 'Umum/UM',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '15dc8da17973d3869e72792632a7e98f8c9d329e32d55631fae638aaa33be059',
    created_at: '2026-11-02T08:38:00.000Z',
  },
  {
    id: 'pegawai-guru-22800005',
    nip: '22800005',
    nama: 'Tisna Eka Darwati, S.Psi',
    unit: 'Kesiswaan/SIS',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: 'faf7a46b91a48473529f6c98e00f7af66cef2cbffe18582594ef1cf09ec77db6',
    created_at: '2026-11-02T08:39:00.000Z',
  },
  {
    id: 'pegawai-guru-95690007',
    nip: '95690007',
    nama: 'Wahyuni Tri Widayati, S.Pd',
    unit: 'Kurikulum/KUR',
    email: '',
    role: 'Staf Unit',
    aktif: true,
    passwordHash: '2491ef13c8ea0a7b074c7bd19fddc07e03b4c3a04aacf146113e4ba54d4e8ac7',
    created_at: '2026-11-02T08:40:00.000Z',
  },
];

/**
 * Menggabungkan direktori akun resmi (developer, kepala sekolah, 4 super admin, dan guru)
 * ke daftar localStorage tanpa menimpa passwordHash yang sudah diubah oleh pengguna.
 */
export function mergeDefaultPegawai(storedList) {
  const base = Array.isArray(storedList) ? [...storedList] : [];
  const legacyDummyNips = new Set(['100001', '123457', '200001']);
  const cleaned = base
    .filter((acc) => !legacyDummyNips.has(String(acc?.nip || '').trim()))
    .map((acc) => ({ ...acc }));

  let changed = cleaned.length !== base.length;
  const existingIndexByNip = new Map();
  cleaned.forEach((acc, idx) => {
    const key = String(acc?.nip || '').trim().toLowerCase();
    if (key) existingIndexByNip.set(key, idx);
  });

  // Pastikan 4 admin resmi + wisnu, Kepala Sekolah, Kepala TU, dan 4 Waka memiliki role, unit & jabatan resmi
  // tanpa menimpa passwordHash yang sudah diganti pengguna
  DEFAULT_PEGAWAI_DIRECTORY.forEach((defAcc) => {
    const key = defAcc.nip.toLowerCase();
    if (!existingIndexByNip.has(key)) {
      cleaned.push(defAcc);
      existingIndexByNip.set(key, cleaned.length - 1);
      changed = true;
    } else {
      const idx = existingIndexByNip.get(key);
      const current = cleaned[idx];
      const wakaMeta = WAKA_PEJABAT_CONFIG[key];

      if (key === KEPALA_TU_CONFIG.nip.toLowerCase()) {
        if (
          current.role !== 'Super Admin' ||
          current.unit !== KEPALA_TU_CONFIG.unit ||
          current.jabatan !== KEPALA_TU_CONFIG.jabatan
        ) {
          cleaned[idx] = {
            ...current,
            role: 'Super Admin',
            unit: KEPALA_TU_CONFIG.unit,
            jabatan: KEPALA_TU_CONFIG.jabatan,
          };
          changed = true;
        }
      } else if (wakaMeta) {
        if (
          current.role !== 'Waka' ||
          current.unit !== wakaMeta.unit ||
          current.jabatan !== wakaMeta.jabatan
        ) {
          cleaned[idx] = {
            ...current,
            role: 'Waka',
            unit: wakaMeta.unit,
            jabatan: wakaMeta.jabatan,
          };
          changed = true;
        }
      } else if (AUTHORIZED_ADMIN_NIP_SET.has(key) && current.role !== 'Super Admin') {
        cleaned[idx] = { ...current, role: 'Super Admin', unit: current.unit || defAcc.unit };
        changed = true;
      } else if (key === '07790022' && current.role !== 'Kepala Sekolah') {
        cleaned[idx] = { ...current, role: 'Kepala Sekolah' };
        changed = true;
      } else if (key === '123456' && current.role === 'Super Admin') {
        cleaned[idx] = { ...current, role: 'Admin TU' };
        changed = true;
      }
    }
  });

  // Urutkan agar Developer, Kepala Sekolah, 4 Super Admin (termasuk Kepala TU), dan 4 Waka tampil teratas
  const priorityOrder = {
    wisnu: 0,
    '07790022': 1,
    '96700039': 2,
    '23940003': 3,
    '22000017': 4,
    '20830002': 5,
    '20900025': 6,
    '20860019': 7,
    '25810003': 8,
    '19870007': 9,
    '123456': 10,
  };
  cleaned.sort((a, b) => {
    const pa = priorityOrder[String(a?.nip || '').toLowerCase()] ?? 100;
    const pb = priorityOrder[String(b?.nip || '').toLowerCase()] ?? 100;
    if (pa !== pb) return pa - pb;
    return String(a?.nama || '').localeCompare(String(b?.nama || ''), 'id');
  });

  return { list: cleaned, changed };
}
