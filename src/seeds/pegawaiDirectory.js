export const AUTHORIZED_ADMIN_NIPS = ["wisnu", "23940003", "22000017", "20830002", "96700039"];

const AUTHORIZED_ADMIN_NIP_SET = new Set(AUTHORIZED_ADMIN_NIPS.map((n) => n.toLowerCase()));

export const WAKA_PEJABAT_CONFIG = {
  "20900025": {
    nip: "20900025",
    nama: "Krisma Dwi Brata, S.Kom",
    jabatan: "Waka Humas",
    unit: "Humas/HUM",
    units: ["Humas/HUM"],
    role: "Waka",
  },
  "20860019": {
    nip: "20860019",
    nama: "Desti Nurcahyani, S.Pd.Si",
    jabatan: "Waka Kurikulum",
    unit: "Kurikulum/KUR",
    units: ["Kurikulum/KUR"],
    role: "Waka",
  },
  "25810003": {
    nip: "25810003",
    nama: "Yogi Sasongko, S.Kom",
    jabatan: "Waka Sarpras",
    unit: "Sarpras/SAR",
    units: ["Sarpras/SAR", "Logistik/LOG"],
    role: "Waka",
  },
  "19870007": {
    nip: "19870007",
    nama: "Arif Muttakin, S.T",
    jabatan: "Waka Kesiswaan",
    unit: "Kesiswaan/SIS",
    units: ["Kesiswaan/SIS"],
    role: "Waka",
  },
};

export const KEPALA_TU_CONFIG = {
  nip: "96700039",
  nama: "Sri Mulani Widayati, S.Pd, M.Pd",
  jabatan: "Kepala Tata Usaha",
  unit: "Umum/UM",
  units: ["Umum/UM", "SDM/SDM"],
};

// Hanya 1 akun resmi Guru Perpustakaan (Pustakawan) yang berwenang mengatur tagihan buku perpus & upload data
export const PUSTAKAWAN_CONFIG = {
  id: "pegawai-pustakawan-06830047",
  nip: "06830047",
  nama: "Nugrahani Puspita Sari, S.IPust",
  unit: "Perpustakaan",
  email: "",
  role: "Pustakawan",
  jabatan: "Pustakawan (Guru Perpustakaan)",
  aktif: true,
  passwordHash: "055366db54be2b42a112adeed2ef59deff7ce53b558d1c10e9a750ce3d522606",
  created_at: "2026-11-02T08:45:00.000Z",
};

export const UNIT_PEJABAT_DISPOSISI_MAP = {
  "Humas/HUM": { nip: "20900025", nama: "Krisma Dwi Brata, S.Kom", jabatan: "Waka Humas" },
  "Kurikulum/KUR": { nip: "20860019", nama: "Desti Nurcahyani, S.Pd.Si", jabatan: "Waka Kurikulum" },
  "Sarpras/SAR": { nip: "25810003", nama: "Yogi Sasongko, S.Kom", jabatan: "Waka Sarpras" },
  "Kesiswaan/SIS": { nip: "19870007", nama: "Arif Muttakin, S.T", jabatan: "Waka Kesiswaan" },
  "Umum/UM": { nip: "96700039", nama: "Sri Mulani Widayati, S.Pd, M.Pd", jabatan: "Kepala Tata Usaha" },
  "Logistik/LOG": { nip: "25810003", nama: "Yogi Sasongko, S.Kom", jabatan: "Waka Sarpras (Logistik)" },
  "SDM/SDM": { nip: "96700039", nama: "Sri Mulani Widayati, S.Pd, M.Pd", jabatan: "Kepala Tata Usaha (SDM)" },
};

export function getPejabatPenerimaByUnit(unit) {
  return UNIT_PEJABAT_DISPOSISI_MAP[unit] || null;
}

export function formatPejabatPenerimaLabel(unit) {
  const pejabat = getPejabatPenerimaByUnit(unit);
  if (!pejabat) return unit || "-";
  return `${pejabat.jabatan} · ${pejabat.nama}`;
}

export function isWakaAccount(user) {
  if (!user) return false;
  if (WAKA_PEJABAT_CONFIG[String(user.nip || "").trim().toLowerCase()]) return true;
  return user.role === "Waka";
}

export function isKepalaTuAccount(user) {
  if (!user) return false;
  if (String(user.nip || "").trim().toLowerCase() === KEPALA_TU_CONFIG.nip.toLowerCase()) return true;
  return String(user.jabatan || "").toLowerCase().includes("kepala tata usaha");
}

export function isPustakawanAccount(user) {
  if (!user) return false;
  if (String(user.role || "").trim() === "Pustakawan") return true;
  const nipKey = String(user.nip || "").trim().toLowerCase();
  return nipKey === PUSTAKAWAN_CONFIG.nip.toLowerCase();
}

export function isDisposisiReceiver(user) {
  return isWakaAccount(user) || isKepalaTuAccount(user);
}

export function getDisposisiUnitsForUser(user) {
  if (!user) return [];
  const nipKey = String(user.nip || "").trim().toLowerCase();
  if (WAKA_PEJABAT_CONFIG[nipKey]) return WAKA_PEJABAT_CONFIG[nipKey].units;
  if (nipKey === KEPALA_TU_CONFIG.nip.toLowerCase() || isKepalaTuAccount(user)) return KEPALA_TU_CONFIG.units;
  if (user.role === "Waka" && user.unit) return [user.unit];
  return user.unit ? [user.unit] : [];
}

export function isAuthorizedCrudAdmin(user) {
  if (!user) return false;
  if (
    user.role === "Kepala Sekolah" ||
    user.role === "Staf Unit" ||
    user.role === "Waka" ||
    user.role === "Pustakawan"
  ) {
    return false;
  }
  const nipKey = String(user.nip || "").trim().toLowerCase();
  if (AUTHORIZED_ADMIN_NIP_SET.has(nipKey)) return true;
  return user.role === "Petugas Administrasi" || user.role === "Super Admin";
}

export const POH_PEJABAT_OPTIONS = [
  ...Object.values(WAKA_PEJABAT_CONFIG).map((p) => ({
    nip: p.nip,
    nama: p.nama,
    jabatan: p.jabatan,
    unit: p.unit,
  })),
  {
    nip: KEPALA_TU_CONFIG.nip,
    nama: KEPALA_TU_CONFIG.nama,
    jabatan: KEPALA_TU_CONFIG.jabatan,
    unit: KEPALA_TU_CONFIG.unit,
  },
];

/**
 * Bangun daftar pejabat POH KS / Waka secara dinamis:
 * menggabungkan daftar baku (4 Waka + Bu Lani / Kepala TU) dengan akun aktif ber-role "Waka"
 * atau berjabatan Waka / Kepala TU dari data pegawai terbaru.
 */
export function buildDynamicPohOptions(pegawaiList = []) {
  const byNip = new Map();

  for (const base of POH_PEJABAT_OPTIONS) {
    const key = String(base.nip || "").trim().toLowerCase();
    if (!key) continue;
    byNip.set(key, {
      nip: String(base.nip).trim(),
      nama: String(base.nama).trim(),
      jabatan: String(base.jabatan || "Waka").trim(),
      unit: String(base.unit || "Umum/UM").trim(),
    });
  }

  if (Array.isArray(pegawaiList)) {
    for (const p of pegawaiList) {
      if (!p || p.aktif === false) continue;
      const nip = String(p.nip || "").trim();
      const nama = String(p.nama || "").trim();
      if (!nip || !nama) continue;
      const key = nip.toLowerCase();
      const role = String(p.role || "").trim();
      const jab = String(p.jabatan || "").trim();
      const isPohCandidate =
        role === "Waka" ||
        /\bwaka\b|wakil kepala|kepala tata usaha|kepala tu/i.test(jab) ||
        byNip.has(key);

      if (!isPohCandidate) continue;

      const prev = byNip.get(key);
      const unitLabel = String(p.unit || prev?.unit || "Umum/UM").trim();
      const unitPrefix = unitLabel.split("/")[0] || "Sekolah";
      const resolvedJabatan =
        jab ||
        prev?.jabatan ||
        (role === "Waka" ? `Waka ${unitPrefix}` : "Waka / Pejabat POH");

      byNip.set(key, {
        nip,
        nama,
        jabatan: resolvedJabatan,
        unit: unitLabel,
      });
    }
  }

  return Array.from(byNip.values());
}

export function isPendingSuratMasukStatus(status) {
  return (
    status === "Diteruskan ke Kepsek" ||
    status === "Diteruskan ke POH KS" ||
    status === "Diteruskan ke Waka"
  );
}

export function isSuratMasukVisibleToKepsek(surat) {
  if (!surat) return false;
  const status = surat.status_surat || "Diterima";
  if (status === "Diteruskan ke Kepsek" || status === "Diteruskan ke POH KS") {
    return true;
  }
  return (
    surat.tujuan_disposisi_role === "kepsek_waka" && isPendingSuratMasukStatus(status)
  );
}

export function isSuratMasukForWaka(surat, user) {
  if (!surat || !user) return false;
  const status = surat.status_surat || "Diterima";
  const roleTarget = surat.tujuan_disposisi_role || "";
  const isWakaOrPohRoute =
    status === "Diteruskan ke Waka" ||
    status === "Diteruskan ke POH KS" ||
    (status === "Diteruskan ke Kepsek" && roleTarget === "kepsek_waka");

  if (!isWakaOrPohRoute) return false;

  const isWaka = isWakaAccount(user);
  const isKtu = isKepalaTuAccount(user);
  if (!isWaka && !isKtu) return false;

  const userNip = String(user.nip || "").trim().toLowerCase();
  const userUnits = getDisposisiUnitsForUser(user);

  if (status === "Diteruskan ke POH KS" || roleTarget === "poh") {
    const pohNip = String(surat.tujuan_poh_nip || "").trim().toLowerCase();
    if (pohNip) {
      return Boolean(userNip && userNip === pohNip);
    }
    return isWaka || isKtu;
  }

  const targetUnits = Array.isArray(surat.tujuan_waka_units)
    ? surat.tujuan_waka_units.filter(Boolean)
    : [];
  if (targetUnits.length === 0 || targetUnits.includes("ALL")) {
    return isWaka || isKtu;
  }
  return userUnits.some((u) => targetUnits.includes(u));
}

export function getDefaultForwardStatusForSurat(surat) {
  if (!surat) return "Diteruskan ke Kepsek";
  if (surat.tujuan_disposisi_role === "waka") return "Diteruskan ke Waka";
  if (surat.tujuan_disposisi_role === "poh") return "Diteruskan ke POH KS";
  return "Diteruskan ke Kepsek";
}

export function getDefaultForwardLabelForSurat(surat) {
  const target = getDefaultForwardStatusForSurat(surat);
  if (target === "Diteruskan ke Waka") return "Kirim Waka";
  if (target === "Diteruskan ke POH KS") return "Kirim POH";
  return "Kirim KS";
}


export const DEFAULT_PEGAWAI_DIRECTORY = [
  {
    "id": "pegawai-dev-wisnu",
    "nip": "wisnu",
    "nama": "Wisnu (Developer)",
    "unit": "Umum/UM",
    "email": "wsnu568@gmail.com",
    "role": "Petugas Administrasi",
    "aktif": true,
    "passwordHash": "scrypt$3c5b221b8950809c5709c64c22396162$7dddf15c347b42190014b57b01545df9dfe9ae939368176b89306560e804680df04243fe62ababf52d6b9fc0c7ca133ffd952acd3d499d13d46598e574566011",
    "created_at": "2026-11-01T07:00:00.000Z",
    "password": "",
    "updated_at": "2026-12-09T04:52:21.224Z"
  },
  {
    "id": "pegawai-kepsek-07790022",
    "nip": "07790022",
    "nama": "Aris Puji Santoso, S.Kom, M.M",
    "unit": "Umum/UM",
    "email": "kepsek@smktelkom-pwt.sch.id",
    "role": "Kepala Sekolah",
    "aktif": true,
    "passwordHash": "scrypt$a700e94ab40f0ecc8740c0ec0522e813$1ad916ccc9b65219908f7f2388c5d0d854cc0c7c83995c15ded59109371fc7785d1392fde908599e488051214529b2d36d581c6262b2358ca568a3c2b43ae64c",
    "created_at": "2026-11-01T07:05:00.000Z",
    "password": "",
    "updated_at": "2026-12-09T05:27:02.770Z"
  },
  {
    "id": "pegawai-guru-96700039",
    "nip": "96700039",
    "nama": "Sri Mulani Widayati, S.Pd, M.Pd",
    "unit": "Umum/UM",
    "email": "",
    "role": "Petugas Administrasi",
    "jabatan": "Kepala Tata Usaha",
    "aktif": true,
    "passwordHash": "f82ddd7a7791edfe30b0d4cc768a482ee64f4160c89080183dc12b391b89e7a9",
    "created_at": "2026-11-01T07:13:00.000Z"
  },
  {
    "id": "pegawai-guru-23940003",
    "nip": "23940003",
    "nama": "Sutri Aniroh, S.Kom",
    "unit": "Umum/UM",
    "email": "",
    "role": "Petugas Administrasi",
    "aktif": true,
    "passwordHash": "ea8f1d9e6d246900b4a078748902ea78fc1dc81f8e4f1ad80f4ba8ae5e3c3e30",
    "created_at": "2026-11-01T07:10:00.000Z"
  },
  {
    "id": "pegawai-guru-22000017",
    "nip": "22000017",
    "nama": "Annisa Nur Rosita, S.Psi",
    "unit": "Kesiswaan/SIS",
    "email": "",
    "role": "Petugas Administrasi",
    "aktif": true,
    "passwordHash": "6d2d708847114eac3d25b76e164cac93de9e01deafe0790c714d39518f0d86c1",
    "created_at": "2026-11-01T07:11:00.000Z"
  },
  {
    "id": "pegawai-guru-20830002",
    "nip": "20830002",
    "nama": "Yuli Opiasari, S.E",
    "unit": "Umum/UM",
    "email": "",
    "role": "Petugas Administrasi",
    "aktif": true,
    "passwordHash": "scrypt$8138b49ecf9059936fb761da1e809166$32106221346f512932c636bdae2e13c3c2aa1351677afda303da794965c06fccf217d8b1fbfb009663c9b09be6dbb4c5765f3bae12cddabe292fe7caaf0498a9",
    "created_at": "2026-11-01T07:12:00.000Z",
    "password": "",
    "updated_at": "2026-12-09T06:07:28.420Z"
  },
  {
    "id": "pegawai-guru-20900025",
    "nip": "20900025",
    "nama": "Krisma Dwi Brata, S.Kom",
    "unit": "Humas/HUM",
    "email": "",
    "role": "Waka",
    "jabatan": "Waka Humas",
    "aktif": true,
    "passwordHash": "scrypt$cfd9f9bbcb66481c0ebda5cbd94c6982$e981074b0b1df6ed6deca7418302c58fb0edb5fcc056aeeadfeee562311d4b1e243cb1abb574a098431c2dc1dce2a604a64773d0674a9c5809dbac4986092192",
    "created_at": "2026-11-02T08:11:00.000Z",
    "password": "",
    "updated_at": "2026-12-09T06:18:34.057Z"
  },
  {
    "id": "pegawai-guru-20860019",
    "nip": "20860019",
    "nama": "Desti Nurcahyani, S.Pd.Si",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Waka",
    "jabatan": "Waka Kurikulum",
    "aktif": true,
    "passwordHash": "292368fe64d5ec3ba214007454885ac3631bb91a1d0e8047c7dd23dfacaa8cc1",
    "created_at": "2026-11-02T08:25:00.000Z"
  },
  {
    "id": "pegawai-guru-25810003",
    "nip": "25810003",
    "nama": "Yogi Sasongko, S.Kom",
    "unit": "Sarpras/SAR",
    "email": "",
    "role": "Waka",
    "jabatan": "Waka Sarpras",
    "aktif": true,
    "passwordHash": "8343b42d11fa2064e3387b3dcf4f220757384b1274205ca6222d64abadb6ca24",
    "created_at": "2026-11-02T08:19:00.000Z"
  },
  {
    "id": "pegawai-guru-19870007",
    "nip": "19870007",
    "nama": "Arif Muttakin, S.T",
    "unit": "Kesiswaan/SIS",
    "email": "",
    "role": "Waka",
    "jabatan": "Waka Kesiswaan",
    "aktif": true,
    "passwordHash": "0a91abdc4d2cc900938a07fb68806fac928b1d715486d8615e8214e383b696ec",
    "created_at": "2026-11-02T08:06:00.000Z"
  },
  { ...PUSTAKAWAN_CONFIG },
  {
    "id": "pegawai-default-123456",
    "nip": "123456",
    "nama": "Admin Tata Usaha",
    "unit": "Umum/UM",
    "email": "office@smktelkom-pwt.sch.id",
    "role": "Admin TU",
    "aktif": true,
    "passwordHash": "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9",
    "created_at": "2026-11-01T08:00:00.000Z"
  },
  {
    "id": "pegawai-guru-25990015",
    "nip": "25990015",
    "nama": "Agung Restu Saputra, S.Kom",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "scrypt$e372418ad06cd4f4e9c6b035a54c141a$919e4fde8b5f72cb7d6658f3a134cb40a8282366d8b7a8411e5e273785197dfc3004206f89d48dbc79d747b9ae3e6bc8d67d3eb261087184003e07d062cc639d",
    "created_at": "2026-11-02T08:00:00.000Z",
    "password": "",
    "updated_at": "2026-12-09T06:20:09.151Z"
  },
  {
    "id": "pegawai-guru-04850027",
    "nip": "04850027",
    "nama": "Agus Indra Cahaya, S.Kom., M.Kom",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "ae073162e42cb57b6dccf6cff60f22ba58f5baaa6e334f49a30acac4515070cb",
    "created_at": "2026-11-02T08:01:00.000Z"
  },
  {
    "id": "pegawai-guru-26850008",
    "nip": "26850008",
    "nama": "Agus Prianto, S.T., M.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "4bc6feea81996a0767a638936604ba2b719ede6c3f072719f97580ab6be3de1a",
    "created_at": "2026-11-02T08:02:00.000Z"
  },
  {
    "id": "pegawai-guru-06690023",
    "nip": "06690023",
    "nama": "Agus Widodo, S.Kom",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "scrypt$7179db176dbfde82a9d693a9be864954$550b3241d0123b187a52aa0feb54118d4d2152b29e6bd77baeb688bda5fe045818ed08014688707f38d042f92c5bcf73c2ec8b2cc4139e1082c828f08dea1b67",
    "created_at": "2026-11-02T08:03:00.000Z",
    "password": "",
    "updated_at": "2026-12-09T04:55:45.454Z"
  },
  {
    "id": "pegawai-guru-25880017",
    "nip": "25880017",
    "nama": "Andang Joko Patrianto, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "fae8b180941aab7dd22201962894cba47843288f4fde841905344a28ff0bb5a7",
    "created_at": "2026-11-02T08:04:00.000Z"
  },
  {
    "id": "pegawai-guru-25920024",
    "nip": "25920024",
    "nama": "Anggita Laras Pratama, S.Pd, M.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "0896adc76537f9a3adbbaeb908a65ddad966b71d543f33474a2a74042338b576",
    "created_at": "2026-11-02T08:20:00.000Z"
  },
  {
    "id": "pegawai-guru-26980051",
    "nip": "26980051",
    "nama": "Aravika Prakusiya, S.Kom",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "c6cfc32092f99b22b60a745af781c102a955c32245eaf258b1469e60d025005c",
    "created_at": "2026-11-02T08:22:00.000Z"
  },
  {
    "id": "pegawai-guru-18860124",
    "nip": "18860124",
    "nama": "Arif Munandar, S.Si",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "75acf50eca43ca02b8919eabb3036b0fe6cd0eacfe625f0feeac0677964b74ac",
    "created_at": "2026-11-02T08:05:00.000Z"
  },
  {
    "id": "pegawai-guru-20860016",
    "nip": "20860016",
    "nama": "Aris Rianto, S.Kom",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "b58cc248b416bd69bfc58bda1542ba60c871147e1e1d04d6d2966c5f6e7de6cf",
    "created_at": "2026-11-02T08:07:00.000Z"
  },
  {
    "id": "pegawai-guru-16850007",
    "nip": "16850007",
    "nama": "Bayu Aji Sukma, S.Si",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "e42f7f28b392d108da142cfb463aaba7a8abf576c604280431cb8a92238cb66b",
    "created_at": "2026-11-02T08:08:00.000Z"
  },
  {
    "id": "pegawai-guru-06810040",
    "nip": "06810040",
    "nama": "Bekti Abriyanti Dwi Laksani, S.Psi",
    "unit": "Kesiswaan/SIS",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "c264239be611fad72d2f534165b7735e49b0159d0d0d39e05d8fb8251f77e977",
    "created_at": "2026-11-02T08:23:00.000Z"
  },
  {
    "id": "pegawai-guru-17840098",
    "nip": "17840098",
    "nama": "Berlian Windasari, S.Kom",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "59031d880a7d5f0132513bcea8b8579b04d680a420afe60c2672ac6afbd1fd0c",
    "created_at": "2026-11-02T08:24:00.000Z"
  },
  {
    "id": "pegawai-guru-24900009",
    "nip": "24900009",
    "nama": "Dewi Arimbi Suprobowati, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "8c0f7e0035553d290cb2726626a7e2e39d949fba7756856112ebd34afc95a75c",
    "created_at": "2026-11-02T08:26:00.000Z"
  },
  {
    "id": "pegawai-guru-25940025",
    "nip": "25940025",
    "nama": "Finka Ayu Fitriani, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "d431522e74f3aec49df08e4bb30f1ae25f43b59cfe59ff507b61bfaac1dfbda0",
    "created_at": "2026-11-02T08:27:00.000Z"
  },
  {
    "id": "pegawai-guru-23840005",
    "nip": "23840005",
    "nama": "Herdiyanto, S.Sos.I., M.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "4fef99d529d043dabe126f1ee3a8d38312d0720da39dbb9a8ce2f8d8034c02b6",
    "created_at": "2026-11-02T08:09:00.000Z"
  },
  {
    "id": "pegawai-guru-25860007",
    "nip": "25860007",
    "nama": "Imam Sugiarto, S.Pd.I., M.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "d0745e5f86549f744ded64b0955a596382834542f68a8427c3b2234317fda452",
    "created_at": "2026-11-02T08:10:00.000Z"
  },
  {
    "id": "pegawai-guru-25860006",
    "nip": "25860006",
    "nama": "Keksi Manik Setyawati, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "7591272d5e362767aee408e61eaf1bafbb36a18941d8c47ecd308a06eaebc6d5",
    "created_at": "2026-11-02T08:28:00.000Z"
  },
  {
    "id": "pegawai-guru-23990015",
    "nip": "23990015",
    "nama": "Nia Yuliana, S.Ak",
    "unit": "Umum/UM",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "eeb7e0e52e1b6de446fa858b434e1d925f7503ac30ed349950ad82aa58066da5",
    "created_at": "2026-11-02T08:29:00.000Z"
  },
  {
    "id": "pegawai-guru-22890001",
    "nip": "22890001",
    "nama": "Nina Wijiati, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "89cf82d8d448eee3947869e8dfe9d9aeb21f4cefd0f3555e6a47821fa69278c1",
    "created_at": "2026-11-02T08:30:00.000Z"
  },
  {
    "id": "pegawai-guru-26030015",
    "nip": "26030015",
    "nama": "Novi Lailatul Faizah, S.Kom",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "fed5f2853cf4f5d7fd9b3e68e6fe5a421614e789e580a9bb09cac3a1926c24dd",
    "created_at": "2026-11-02T08:31:00.000Z"
  },
  {
    "id": "pegawai-guru-18920103",
    "nip": "18920103",
    "nama": "Nurul Indah Sari, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "888e48e338bec90cadec170917b5266763d3beca085a13b415e2f19cdc8ac1db",
    "created_at": "2026-11-02T08:32:00.000Z"
  },
  {
    "id": "pegawai-guru-26970040",
    "nip": "26970040",
    "nama": "Oki Andrianto, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "1722d9d0f0869d80e94b2414ff38c4c138307ec3414727b9fae4dc34de5e94e5",
    "created_at": "2026-11-02T08:12:00.000Z"
  },
  {
    "id": "pegawai-guru-25910019",
    "nip": "25910019",
    "nama": "Prasetyo Adi Wibowo, S.Pd, M.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "05fe17fa74e05c573662fae99cc1d0ed9c920d5729047071eb2ca2c75bc499d8",
    "created_at": "2026-11-02T08:13:00.000Z"
  },
  {
    "id": "pegawai-guru-25960027",
    "nip": "25960027",
    "nama": "Princess Iqlima Kafilla, S.Kom., M.Kom",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "5bdcd3917de1bbe7727f5f396e94e8d76f4c39057a137dac34d20f599f0ff80a",
    "created_at": "2026-11-02T08:33:00.000Z"
  },
  {
    "id": "pegawai-guru-19850011",
    "nip": "19850011",
    "nama": "Ragil Rudi Priyanto, S.Si",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "01e50298827c9cae0fa6ff6818c740a38554e320cd0ed6f8292d97e668860058",
    "created_at": "2026-11-02T08:14:00.000Z"
  },
  {
    "id": "pegawai-guru-25730009",
    "nip": "25730009",
    "nama": "Ratnada, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "a356385e40be4ac22a73c4f09d70273ec95da69111c4b06d0acf07660e4e534a",
    "created_at": "2026-11-02T08:15:00.000Z"
  },
  {
    "id": "pegawai-guru-03680011",
    "nip": "03680011",
    "nama": "Siti Mufsohah Muhimmati, S.Ag",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "scrypt$7b04afcf3f042c2fa70ea9818e212729$3850a4ca968ce347bd29fe6d7a526554e31fff2f8113324e06bb66196efed0bff540f3d3ab6571a7f2b9ae709270f6fa46f122c3f86b966e0596e88019bda01a",
    "created_at": "2026-11-02T08:34:00.000Z",
    "password": "",
    "updated_at": "2026-12-09T06:14:07.279Z"
  },
  {
    "id": "pegawai-guru-96710040",
    "nip": "96710040",
    "nama": "Susi Listyarini, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "2fccbfd8d1ffde594aea88b8b386bdd4ef212974b5c95c33f011c92e66a18244",
    "created_at": "2026-11-02T08:36:00.000Z"
  },
  {
    "id": "pegawai-guru-07830021",
    "nip": "07830021",
    "nama": "Tety Wityasari, S.E",
    "unit": "Umum/UM",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "15dc8da17973d3869e72792632a7e98f8c9d329e32d55631fae638aaa33be059",
    "created_at": "2026-11-02T08:38:00.000Z"
  },
  {
    "id": "pegawai-guru-21960016",
    "nip": "21960016",
    "nama": "Thoriq Abdul Azis M, S.Kom",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "a4b6150d555a6dc740ff3e97f9a7bdec94ea126cfc391ee83ff30e812912b071",
    "created_at": "2026-11-02T08:16:00.000Z"
  },
  {
    "id": "pegawai-guru-22800005",
    "nip": "22800005",
    "nama": "Tisna Eka Darwati, S.Psi",
    "unit": "Kesiswaan/SIS",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "faf7a46b91a48473529f6c98e00f7af66cef2cbffe18582594ef1cf09ec77db6",
    "created_at": "2026-11-02T08:39:00.000Z"
  },
  {
    "id": "pegawai-guru-05720058",
    "nip": "05720058",
    "nama": "Tofik Nurhadi, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "e1da4e5b26520e01309a01c926ea377016a9ba721a33b48acb9fc3820e643518",
    "created_at": "2026-11-02T08:17:00.000Z"
  },
  {
    "id": "pegawai-guru-26010014",
    "nip": "26010014",
    "nama": "Urip Zakhri Billah Hibatullah, S.Kom",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "2cd3e03b1466151b13091b3b5f702893a7082ba40315efe4951f936112e47850",
    "created_at": "2026-11-02T08:18:00.000Z"
  },
  {
    "id": "pegawai-guru-95690007",
    "nip": "95690007",
    "nama": "Wahyuni Tri Widayati, S.Pd",
    "unit": "Kurikulum/KUR",
    "email": "",
    "role": "Staf Unit",
    "aktif": true,
    "passwordHash": "2491ef13c8ea0a7b074c7bd19fddc07e03b4c3a04aacf146113e4ba54d4e8ac7",
    "created_at": "2026-11-02T08:40:00.000Z"
  }
];

export function mergeDefaultPegawai(existingList = []) {
  const list = Array.isArray(existingList) ? [...existingList] : [];
  const existingNips = new Set(list.map((p) => String(p?.nip || "").trim().toLowerCase()));
  const existingIds = new Set(list.map((p) => String(p?.id || "").trim()).filter(Boolean));
  let changed = false;
  for (const def of DEFAULT_PEGAWAI_DIRECTORY) {
    const key = String(def.nip || "").trim().toLowerCase();
    const defId = String(def.id || "").trim();
    if ((defId && existingIds.has(defId)) || existingNips.has(key)) {
      continue;
    }
    list.push({ ...def });
    existingNips.add(key);
    if (defId) existingIds.add(defId);
    changed = true;
  }
  return { list, changed };
}
