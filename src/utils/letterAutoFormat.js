/**
 * Utilitas Auto-Rapikan & Auto-Koreksi Penulisan Surat Dinas Resmi
 * SMK Telkom Purwokerto
 *
 * Bekerja 100% lokal (instan, tanpa API eksternal) untuk merapikan:
 * - Kapitalisasi cerdas (Title Case, Sentence Case, singkatan/akronim baku, kata hubung)
 * - Nama & gelar akademik resmi (S.Kom., S.Pd., M.M., M.Pd., dll.)
 * - Format kelas & jurusan (11 pplg 1 -> XI PPLG 1)
 * - Format jam/waktu konsisten (7.30 - selesai -> 07.30 WIB s.d. Selesai)
 * - Format hari/tanggal teks bebas (jumat, 12 desember 2026 -> Jumat, 12 Desember 2026)
 * - Spasi, tanda baca, singkatan dinas (s.d., Yth., a.n., Jl., No., WIB)
 * - Pembersihan NIP/NIS/NIM & penyeragaman nomor HP/WhatsApp
 * - Kamus koreksi typo kata umum persuratan sekolah
 */

const MINOR_WORDS = new Set([
  'di',
  'ke',
  'dari',
  'dan',
  'yang',
  'untuk',
  'pada',
  'atau',
  'dengan',
  'dalam',
  'serta',
  'sebagai',
  'oleh',
  'atas',
  'tentang',
  'terhadap',
  'bagi',
  'guna',
  'secara',
  'hingga',
  'sampai',
  'bahwa',
  'karena',
  'agar',
  'supaya',
  'tentang',
  'kepada',
  'diatas',
]);

const EXACT_CASE_TOKENS = new Map([
  // Sekolah, yayasan, lembaga, ujian
  ['smk', 'SMK'],
  ['sma', 'SMA'],
  ['smp', 'SMP'],
  ['sd', 'SD'],
  ['tk', 'TK'],
  ['mi', 'MI'],
  ['mts', 'MTs'],
  ['ma', 'MA'],
  ['man', 'MAN'],
  ['ypt', 'YPT'],
  ['tel-u', 'Tel-U'],
  ['telu', 'Tel-U'],
  ['utbk', 'UTBK'],
  ['snbp', 'SNBP'],
  ['snbt', 'SNBT'],
  ['kip', 'KIP'],
  ['un', 'UN'],
  ['unbk', 'UNBK'],
  ['skhun', 'SKHUN'],
  ['skkb', 'SKKB'],
  ['skl', 'SKL'],
  ['bnsp', 'BNSP'],
  ['ukk', 'UKK'],
  ['pas', 'PAS'],
  ['pat', 'PAT'],
  ['pts', 'PTS'],
  ['sts', 'STS'],
  ['sas', 'SAS'],
  ['ppdb', 'PPDB'],
  ['spmb', 'SPMB'],
  ['sppd', 'SPPD'],
  ['pkl', 'PKL'],
  // Jurusan & organisasi SMK Telkom
  ['pplg', 'PPLG'],
  ['rpl', 'RPL'],
  ['tjkt', 'TJKT'],
  ['tkj', 'TKJ'],
  ['tja', 'TJA'],
  ['dkv', 'DKV'],
  ['pg', 'PG'],
  ['it', 'IT'],
  ['ict', 'ICT'],
  ['iot', 'IoT'],
  ['ai', 'AI'],
  ['ui/ux', 'UI/UX'],
  ['osis', 'OSIS'],
  ['mpk', 'MPK'],
  ['pmr', 'PMR'],
  ['pks', 'PKS'],
  ['lks', 'LKS'],
  ['fls2n', 'FLS2N'],
  ['o2sn', 'O2SN'],
  // Administrasi, identitas, waktu, alamat
  ['tu', 'TU'],
  ['sdm', 'SDM'],
  ['ks', 'KS'],
  ['waka', 'Waka'],
  ['poh', 'POH'],
  ['tpa', 'TPA'],
  ['jp', 'JP'],
  ['tw', 'TW'],
  ['ktp', 'KTP'],
  ['kk', 'KK'],
  ['nis', 'NIS'],
  ['nisn', 'NISN'],
  ['nim', 'NIM'],
  ['nip', 'NIP'],
  ['nuptk', 'NUPTK'],
  ['wib', 'WIB'],
  ['wita', 'WITA'],
  ['wit', 'WIT'],
  ['dki', 'DKI'],
  ['diy', 'DIY'],
  ['ri', 'RI'],
  ['rt', 'RT'],
  ['rw', 'RW'],
  ['pt', 'PT'],
  ['cv', 'CV'],
  ['ud', 'UD'],
  ['tbk', 'Tbk.'],
  ['yth', 'Yth.'],
  ['yth.', 'Yth.'],
  ['jl', 'Jl.'],
  ['jl.', 'Jl.'],
  ['no.', 'No.'],
  ['kec.', 'Kec.'],
  ['kab.', 'Kab.'],
  ['kel.', 'Kel.'],
  ['ds.', 'Ds.'],
  ['prov.', 'Prov.'],
  ['s.d.', 's.d.'],
  ['s.d', 's.d.'],
  ['a.n.', 'a.n.'],
  ['a.n', 'a.n.'],
  ['u.b.', 'u.b.'],
  ['d.a.', 'd.a.'],
  ['bpk', 'Bapak'],
  ['bpk.', 'Bapak'],
  ['telkom', 'Telkom'],
  ['purwokerto', 'Purwokerto'],
  // Angka Romawi
  ['i', 'I'],
  ['ii', 'II'],
  ['iii', 'III'],
  ['iv', 'IV'],
  ['v', 'V'],
  ['vi', 'VI'],
  ['vii', 'VII'],
  ['viii', 'VIII'],
  ['ix', 'IX'],
  ['x', 'X'],
  ['xi', 'XI'],
  ['xii', 'XII'],
  ['xiii', 'XIII'],
]);

// Kamus koreksi typo kata umum persuratan sekolah (dicocokkan per batas kata)
const COMMON_LETTER_TYPOS = new Map([
  ['mngjukan', 'mengajukan'],
  ['mengajukn', 'mengajukan'],
  ['mengajukann', 'mengajukan'],
  ['pnilitan', 'penelitian'],
  ['penelitan', 'penelitian'],
  ['penelitain', 'penelitian'],
  ['penilitian', 'penelitian'],
  ['penelitiaan', 'penelitian'],
  ['obsevasi', 'observasi'],
  ['obsrvasi', 'observasi'],
  ['obervasi', 'observasi'],
  ['observsi', 'observasi'],
  ['kegiatn', 'kegiatan'],
  ['kegitan', 'kegiatan'],
  ['kegaitan', 'kegiatan'],
  ['kegiatann', 'kegiatan'],
  ['pelaksanan', 'pelaksanaan'],
  ['pelaksnaan', 'pelaksanaan'],
  ['pelaksaan', 'pelaksanaan'],
  ['pelaksanaaan', 'pelaksanaan'],
  ['keterngan', 'keterangan'],
  ['keteragan', 'keterangan'],
  ['ketrangan', 'keterangan'],
  ['keterangn', 'keterangan'],
  ['dispensai', 'dispensasi'],
  ['dispenssi', 'dispensasi'],
  ['dispenasi', 'dispensasi'],
  ['dispenisasi', 'dispensasi'],
  ['permohonn', 'permohonan'],
  ['permohnan', 'permohonan'],
  ['pmohonan', 'permohonan'],
  ['rekomendai', 'rekomendasi'],
  ['rekomndasi', 'rekomendasi'],
  ['rekomendsi', 'rekomendasi'],
  ['sertivikat', 'sertifikat'],
  ['sertipikat', 'sertifikat'],
  ['sertifikta', 'sertifikat'],
  ['sertifikatt', 'sertifikat'],
  ['purwoketo', 'Purwokerto'],
  ['purwkerto', 'Purwokerto'],
  ['purwokertto', 'Purwokerto'],
  ['purwokrto', 'Purwokerto'],
  ['telkm', 'Telkom'],
  ['tekom', 'Telkom'],
  ['telkomm', 'Telkom'],
  ['sekolh', 'sekolah'],
  ['skolah', 'sekolah'],
  ['sekoah', 'sekolah'],
  ['sisw', 'siswa'],
  ['sswa', 'siswa'],
  ['mahasisw', 'mahasiswa'],
  ['mhasiswa', 'mahasiswa'],
  ['mahasisa', 'mahasiswa'],
  ['mhsiswa', 'mahasiswa'],
  ['pendampingn', 'pendampingan'],
  ['pendampigan', 'pendampingan'],
  ['penyelengara', 'penyelenggara'],
  ['penylenggara', 'penyelenggara'],
  ['penyelenggra', 'penyelenggara'],
  ['berkelakuann', 'berkelakuan'],
  ['berkelkuan', 'berkelakuan'],
  ['persyaratn', 'persyaratan'],
  ['persyrtn', 'persyaratan'],
  ['pendaftarann', 'pendaftaran'],
  ['pndaftaran', 'pendaftaran'],
  ['administrsi', 'administrasi'],
  ['administasi', 'administrasi'],
  ['admnistrasi', 'administrasi'],
  ['komptisi', 'kompetisi'],
  ['kompetis', 'kompetisi'],
  ['olimpade', 'olimpiade'],
  ['olimpiad', 'olimpiade'],
  ['narasumbr', 'narasumber'],
  ['narsumber', 'narasumber'],
  ['pelajarn', 'pelajaran'],
  ['plajaran', 'pelajaran'],
  ['akademk', 'akademik'],
  ['akadmik', 'akademik'],
  ['semster', 'semester'],
  ['semestr', 'semester'],
  ['fakults', 'fakultas'],
  ['fklutas', 'fakultas'],
  ['univrsitas', 'universitas'],
  ['unversitas', 'universitas'],
  ['universits', 'universitas'],
  ['laboratrium', 'laboratorium'],
  ['labolatorium', 'laboratorium'],
  ['tnggal', 'tanggal'],
  ['tangal', 'tanggal'],
  ['tmpat', 'tempat'],
  ['tempt', 'tempat'],
  ['wktu', 'waktu'],
  ['selsai', 'selesai'],
  ['slesai', 'selesai'],
  ['diampuh', 'diampu'],
  ['terimaksih', 'terima kasih'],
  ['terimakash', 'terima kasih'],
  ['ditempat', 'di Tempat'],
  ['pembinaan', 'pembinaan'],
  ['bimtekk', 'Bimtek'],
  ['kurikulm', 'kurikulum'],
  ['kesiswan', 'kesiswaan'],
  ['pengantr', 'pengantar'],
  ['mengikuti', 'mengikuti'],
  ['mengikiti', 'mengikuti'],
  ['mngikuti', 'mengikuti'],
  ['bersangktn', 'bersangkutan'],
  ['brsangkutan', 'bersangkutan'],
  ['informtika', 'Informatika'],
  ['komputr', 'Komputer'],
  ['jaringn', 'Jaringan'],
  ['perangkt', 'Perangkat'],
  ['telekomuniksi', 'Telekomunikasi'],
  ['banyums', 'Banyumas'],
]);

// Gelar akademik depan & belakang yang sering digunakan di lingkungan sekolah
const PREFIX_TITLES = new Map([
  ['prof', 'Prof.'],
  ['prof.', 'Prof.'],
  ['dr', 'Dr.'],
  ['dr.', 'Dr.'],
  ['drs', 'Drs.'],
  ['drs.', 'Drs.'],
  ['dra', 'Dra.'],
  ['dra.', 'Dra.'],
  ['ir', 'Ir.'],
  ['ir.', 'Ir.'],
  ['h', 'H.'],
  ['h.', 'H.'],
  ['hj', 'Hj.'],
  ['hj.', 'Hj.'],
  ['kh', 'K.H.'],
  ['k.h', 'K.H.'],
  ['k.h.', 'K.H.'],
]);

const SUFFIX_DEGREE_PATTERNS = [
  // Multi-bagian dulu agar kecocokan terpanjang menang (tanpa titik berlebih di akhir gelar)
  { regex: /\bs\.?\s*pd\.?\s*si\b\.*/gi, replacement: 'S.Pd.Si' },
  { regex: /\bs\.?\s*pd\.?\s*i\b\.*/gi, replacement: 'S.Pd.I' },
  { regex: /\bs\.?\s*kom\.?\s*i\b\.*/gi, replacement: 'S.Kom.I' },
  { regex: /\bs\.?\s*tr\.?\s*kom\b\.*/gi, replacement: 'S.Tr.Kom' },
  { regex: /\bs\.?\s*tr\.?\s*t\b\.*/gi, replacement: 'S.Tr.T' },
  { regex: /\bs\.?\s*i\.?\s*kom\b\.*/gi, replacement: 'S.I.Kom' },
  { regex: /\bs\.?\s*i\.?\s*p\b\.*/gi, replacement: 'S.I.P' },
  { regex: /\ba\.?\s*md\.?\s*kom\b\.*/gi, replacement: 'A.Md.Kom' },
  { regex: /\ba\.?\s*md\.?\s*t\b\.*/gi, replacement: 'A.Md.T' },
  { regex: /\bm\.?\s*pd\.?\s*i\b\.*/gi, replacement: 'M.Pd.I' },
  { regex: /\bm\.?\s*b\.?\s*a\b\.*/gi, replacement: 'M.B.A' },
  { regex: /\bph\.?\s*d\b\.*/gi, replacement: 'Ph.D' },
  // Gelar umum dua segmen (dengan penjaga agar tidak memotong gelar multi-bagian)
  { regex: /\bs\.?\s*kom\b(?!\.i\b)\.+/gi, replacement: 'S.Kom' },
  { regex: /\bs\.?\s*kom\b(?!\.i\b)/gi, replacement: 'S.Kom' },
  { regex: /\bs\.?\s*pd\b(?!\.(?:si|i)\b)\.*/gi, replacement: 'S.Pd' },
  { regex: /\bs\.?\s*si\b\.*/gi, replacement: 'S.Si' },
  { regex: /\bs\.?\s*sn\b\.*/gi, replacement: 'S.Sn' },
  { regex: /\bs\.?\s*or\b\.*/gi, replacement: 'S.Or' },
  { regex: /\bs\.?\s*ag\b\.*/gi, replacement: 'S.Ag' },
  { regex: /\bs\.?\s*sos\b\.*/gi, replacement: 'S.Sos' },
  { regex: /\bs\.?\s*hum\b\.*/gi, replacement: 'S.Hum' },
  { regex: /\bs\.?\s*psi\b\.*/gi, replacement: 'S.Psi' },
  { regex: /\bs\.?\s*ak\b\.*/gi, replacement: 'S.Ak' },
  { regex: /\bs\.?\s*ab\b\.*/gi, replacement: 'S.AB' },
  { regex: /\bs\.?\s*mn\b\.*/gi, replacement: 'S.Mn' },
  { regex: /\bs\.?\s*st\b\.*/gi, replacement: 'S.ST' },
  { regex: /\bs\.?\s*e\b\.*/gi, replacement: 'S.E' },
  { regex: /\bs\.?\s*t\b(?!\.?(?:r|kom)\b)\.*/gi, replacement: 'S.T' },
  { regex: /\bs\.?\s*h\b\.*/gi, replacement: 'S.H' },
  { regex: /\bs\.?\s*s\b\.*/gi, replacement: 'S.S' },
  { regex: /\bm\.?\s*kom\b\.*/gi, replacement: 'M.Kom' },
  { regex: /\bm\.?\s*pd\b(?!\.i\b)\.*/gi, replacement: 'M.Pd' },
  { regex: /\bm\.?\s*si\b\.*/gi, replacement: 'M.Si' },
  { regex: /\bm\.?\s*sc\b\.*/gi, replacement: 'M.Sc' },
  { regex: /\bm\.?\s*cs\b\.*/gi, replacement: 'M.Cs' },
  { regex: /\bm\.?\s*eng\b\.*/gi, replacement: 'M.Eng' },
  { regex: /\bm\.?\s*ti\b\.*/gi, replacement: 'M.TI' },
  { regex: /\bm\.?\s*ag\b\.*/gi, replacement: 'M.Ag' },
  { regex: /\bm\.?\s*hum\b\.*/gi, replacement: 'M.Hum' },
  { regex: /\bm\.?\s*psi\b\.*/gi, replacement: 'M.Psi' },
  { regex: /\bm\.?\s*ak\b\.*/gi, replacement: 'M.Ak' },
  { regex: /\bm\.?\s*m\b\.*/gi, replacement: 'M.M' },
  { regex: /\bm\.?\s*t\b\.*/gi, replacement: 'M.T' },
  { regex: /\bm\.?\s*h\b\.*/gi, replacement: 'M.H' },
  { regex: /\ba\.?\s*md\b(?!\.(?:kom|t)\b)\.*/gi, replacement: 'A.Md' },
  { regex: /\bgr\b\.*/gi, replacement: 'Gr' },
];

const SUFFIX_DEGREE_EXACT_SET = new Set(SUFFIX_DEGREE_PATTERNS.map((p) => p.replacement));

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

const HARI_DAN_BULAN_MAP = new Map([
  ['senin', 'Senin'],
  ['selasa', 'Selasa'],
  ['rabu', 'Rabu'],
  ['kamis', 'Kamis'],
  ['jumat', 'Jumat'],
  ["jum'at", 'Jumat'],
  ['sabtu', 'Sabtu'],
  ['minggu', 'Minggu'],
  ['ahad', 'Ahad'],
  ['januari', 'Januari'],
  ['februari', 'Februari'],
  ['pebruari', 'Februari'],
  ['maret', 'Maret'],
  ['april', 'April'],
  ['mei', 'Mei'],
  ['juni', 'Juni'],
  ['juli', 'Juli'],
  ['agustus', 'Agustus'],
  ['september', 'September'],
  ['oktober', 'Oktober'],
  ['november', 'November'],
  ['nopember', 'November'],
  ['desember', 'Desember'],
]);

const GRADE_TO_ROMAN = {
  '10': 'X',
  '11': 'XI',
  '12': 'XII',
};

function isEmailOrUrl(text) {
  const s = String(text || '').trim();
  return /^https?:\/\//i.test(s) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

/**
 * Bersihkan spasi ganda, spasi sebelum tanda baca, serta singkatan s.d. / a.n.
 */
export function normalizeWhitespaceAndPunctuation(rawValue, { multiline = false } = {}) {
  const str = String(rawValue ?? '');
  if (!str.trim()) return '';
  if (isEmailOrUrl(str)) return str.trim();

  const processLine = (line) => {
    let out = line.replace(/\s+/g, ' ').trim();
    if (!out) return '';
    // Hapus spasi sebelum tanda baca penutup
    out = out.replace(/\s+([,.;?!])/g, '$1');
    // Pastikan ada spasi setelah titik koma, dan setelah koma kecuali angka desimal/rupiah (mis. 3,85 atau Rp 450.000,00)
    out = out.replace(/;([A-Za-zÀ-ÖØ-öø-ÿ0-9])/g, '; $1');
    out = out.replace(/,([A-Za-zÀ-ÖØ-öø-ÿ])/g, ', $1');
    out = out.replace(/([^0-9]),(\d)/g, '$1, $2');
    // Rapikan spasi di dalam tanda kurung
    out = out.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
    // Normalisasi singkatan dinas s/d, s.d, sd -> s.d.
    out = out.replace(/\bs\s*\/\s*d\.?\b/gi, 's.d.');
    out = out.replace(/\bs\.d\b(?!\.)/gi, 's.d.');
    out = out.replace(/\bsd\b(?=\s+(?:selesai|\d|senin|selasa|rabu|kamis|jumat|sabtu|minggu))/gi, 's.d.');
    out = out.replace(/\ba\s*\/\s*n\.?\b/gi, 'a.n.');
    return out;
  };

  if (!multiline) {
    return processLine(str);
  }

  return str
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => processLine(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Perbaiki salah ketik kata-kata umum persuratan bahasa Indonesia.
 */
export function fixCommonIndonesianLetterTypos(rawValue) {
  const str = String(rawValue ?? '');
  if (!str.trim() || isEmailOrUrl(str)) return str;

  return str.replace(/\b([A-Za-z]+)\b/g, (word) => {
    const replacement = COMMON_LETTER_TYPOS.get(word.toLowerCase());
    if (!replacement) return word;
    // Jika kata asli seluruhnya kapital (misal "PENELITAN"), pertahankan kapital jika bukan proper noun khusus
    if (word.length > 2 && word === word.toUpperCase() && replacement === replacement.toLowerCase()) {
      return replacement.toUpperCase();
    }
    return replacement;
  });
}

function capitalizeBasicWord(word) {
  if (!word) return '';
  const match = word.match(/^([^A-Za-zÀ-ÖØ-öø-ÿ]*)([A-Za-zÀ-ÖØ-öø-ÿ])(.*)$/);
  if (!match) return word;
  return `${match[1]}${match[2].toUpperCase()}${match[3].toLowerCase()}`;
}

function formatSingleWordForTitleCase(rawWord, isStartOfSegment) {
  if (!rawWord) return '';
  // Pecah pembungkus tanda baca depan/belakang (misal "(smk)", "purwokerto,")
  const wrapperMatch = rawWord.match(/^([("'\[{]*)(.*?)([)"'\]}.,;:!?]*)$/);
  if (!wrapperMatch) return capitalizeBasicWord(rawWord);

  const [, lead, core, trail] = wrapperMatch;
  if (!core) return rawWord;

  const coreLower = core.toLowerCase();
  const coreWithDotLower = `${coreLower}${trail.startsWith('.') ? '.' : ''}`;

  // Tangani bentuk dengan garis miring atau tanda hubung (misal "bapak/ibu", "tel-u", "ui/ux", "kurikulum/kur")
  if (EXACT_CASE_TOKENS.has(coreWithDotLower)) {
    const canonical = EXACT_CASE_TOKENS.get(coreWithDotLower);
    const restTrail = trail.startsWith('.') && canonical.endsWith('.') ? trail.slice(1) : trail;
    return `${lead}${canonical}${restTrail}`;
  }

  if (EXACT_CASE_TOKENS.has(coreLower)) {
    const canonical = EXACT_CASE_TOKENS.get(coreLower);
    const restTrail = trail.startsWith('.') && canonical.endsWith('.') ? trail.slice(1) : trail;
    return `${lead}${canonical}${restTrail}`;
  }

  // Tangani token gabungan seperti "Bapak/Ibu", "Observasi/Penelitian", "SMK-Telkom"
  if (core.includes('/')) {
    const formattedParts = core
      .split('/')
      .map((part) => formatSingleWordForTitleCase(part, true))
      .join('/');
    return `${lead}${formattedParts}${trail}`;
  }

  if (core.includes('-') && !/^\d+-\d+$/.test(core)) {
    const formattedParts = core
      .split('-')
      .map((part) => formatSingleWordForTitleCase(part, true))
      .join('-');
    return `${lead}${formattedParts}${trail}`;
  }

  // Tangani akronim berformat huruf besar + angka seperti "PPLG1", "XII", "S1", "D3"
  if (/^[a-z]{1,4}\d+$/i.test(core) && !/^(ke|di)\d+$/i.test(core)) {
    return `${lead}${core.toUpperCase()}${trail}`;
  }

  // Kata hubung tetap huruf kecil jika bukan awal segmen
  if (!isStartOfSegment && MINOR_WORDS.has(coreLower)) {
    return `${lead}${coreLower}${trail}`;
  }

  // Pertahankan singkatan bertitik seperti "S.Kom", "M.Pd", "s.d"
  if (/^[A-Za-z]{1,4}\.[A-Za-z]{1,5}(\.[A-Za-z]{1,4})?$/.test(core)) {
    const rebuilt = core
      .split('.')
      .map((seg) => (seg ? seg[0].toUpperCase() + seg.slice(1).toLowerCase() : ''))
      .join('.');
    return `${lead}${rebuilt}${trail}`;
  }

  return `${lead}${capitalizeBasicWord(core)}${trail}`;
}

/**
 * Title Case cerdas untuk nama kegiatan, perihal, instansi, tempat, kota, jurusan, dll.
 */
export function formatTitleCase(rawValue, { multiline = false } = {}) {
  const normalized = normalizeWhitespaceAndPunctuation(
    fixCommonIndonesianLetterTypos(rawValue),
    { multiline }
  );
  if (!normalized || isEmailOrUrl(normalized)) return normalized;

  const formatLine = (line) => {
    const tokens = line.split(' ');
    return tokens
      .map((token, idx) => {
        const prev = idx > 0 ? tokens[idx - 1] : '';
        const isStart =
          idx === 0 ||
          /[:.?!\-–—(]$/.test(prev) ||
          /^[(]/.test(token);
        return formatSingleWordForTitleCase(token, isStart);
      })
      .join(' ');
  };

  if (!multiline) return formatLine(normalized);
  return normalized.split('\n').map(formatLine).join('\n');
}

/**
 * Sentence Case cerdas untuk kalimat, keterangan, keperluan, alasan, catatan.
 */
export function formatSentenceCase(rawValue, { multiline = true } = {}) {
  const normalized = normalizeWhitespaceAndPunctuation(
    fixCommonIndonesianLetterTypos(rawValue),
    { multiline }
  );
  if (!normalized || isEmailOrUrl(normalized)) return normalized;

  const formatLine = (line) => {
    if (!line) return '';
    // Perbaiki token resmi/akronim di dalam kalimat tanpa memaksa kata biasa jadi Title Case
    let out = line
      .split(' ')
      .map((token) => {
        const wrapperMatch = token.match(/^([("'\[{]*)(.*?)([)"'\]}.,;:!?]*)$/);
        if (!wrapperMatch) return token;
        const [, lead, core, trail] = wrapperMatch;
        if (!core) return token;
        const coreLower = core.toLowerCase();
        const coreWithDotLower = `${coreLower}${trail.startsWith('.') ? '.' : ''}`;

        if (HARI_DAN_BULAN_MAP.has(coreLower)) {
          return `${lead}${HARI_DAN_BULAN_MAP.get(coreLower)}${trail}`;
        }
        // Jangan ubah huruf "i" tunggal di tengah kalimat menjadi "I" Romawi kecuali memang uppercase
        if (coreLower === 'i' && core !== 'I') {
          return token;
        }
        if (EXACT_CASE_TOKENS.has(coreWithDotLower)) {
          const canonical = EXACT_CASE_TOKENS.get(coreWithDotLower);
          const restTrail = trail.startsWith('.') && canonical.endsWith('.') ? trail.slice(1) : trail;
          return `${lead}${canonical}${restTrail}`;
        }
        if (EXACT_CASE_TOKENS.has(coreLower)) {
          const canonical = EXACT_CASE_TOKENS.get(coreLower);
          const restTrail = trail.startsWith('.') && canonical.endsWith('.') ? trail.slice(1) : trail;
          return `${lead}${canonical}${restTrail}`;
        }
        return token;
      })
      .join(' ');

    // Kapitalisasi huruf pertama kalimat
    out = out.replace(/^([^A-Za-zÀ-ÖØ-öø-ÿ]*)([a-zà-öø-ÿ])/, (_, p1, p2) => `${p1}${p2.toUpperCase()}`);
    // Kapitalisasi huruf pertama setelah titik/tanya/seru + spasi (kecuali setelah singkatan s.d., Yth., No., a.n., Jl.)
    out = out.replace(
      /(?<!\b(?:s\.d|yth|no|a\.n|u\.b|d\.a|jl|dr|drs|dra|ir|prof|h|hj|kec|kab|kel|ds|prov))([.?!]\s+)([a-zà-öø-ÿ])/gi,
      (_, sep, ch) => `${sep}${ch.toUpperCase()}`
    );
    return out;
  };

  if (!multiline) return formatLine(normalized);
  return normalized.split('\n').map(formatLine).join('\n');
}

/**
 * Format Nama Orang + Gelar Akademik Resmi Indonesia.
 * Contoh:
 * - "budi santoso s kom" -> "Budi Santoso, S.Kom."
 * - "siti aminah s pd m pd" -> "Siti Aminah, S.Pd., M.Pd."
 * - "dr. ahmad fauzi, m.m" -> "Dr. Ahmad Fauzi, M.M."
 */
export function formatPersonName(rawValue) {
  let text = normalizeWhitespaceAndPunctuation(rawValue, { multiline: false });
  if (!text) return '';

  // Pisahkan dulu nama utama dan gelar belakang jika sudah ada koma
  const hasExplicitComma = text.includes(',');
  let basePart = text;
  let explicitDegreeParts = [];

  if (hasExplicitComma) {
    const pieces = text.split(',').map((p) => p.trim()).filter(Boolean);
    basePart = pieces[0] || '';
    explicitDegreeParts = pieces.slice(1);
  }

  // Deteksi gelar belakang yang belum pakai koma di ujung basePart (misal "budi santoso s kom m pd")
  const extractedDegrees = [];
  const normalizeDegreeChunk = (chunk) => {
    let working = chunk.trim().replace(/\.{2,}/g, '.');
    for (const { regex, replacement } of SUFFIX_DEGREE_PATTERNS) {
      working = working.replace(regex, replacement);
    }
    return working.replace(/\.{2,}/g, '.').replace(/\.+$/, '');
  };

  // Uji apakah bagian belakang basePart mengandung gelar akademik setelah minimal 1 kata nama
  const baseWords = basePart.split(' ').filter(Boolean);
  if (baseWords.length >= 2) {
    // Normalisasi seluruh kandidat gelar pada tail (mulai dari kata ke-2 agar nama pertama tidak pernah tersentuh)
    const firstWord = baseWords[0];
    let tail = baseWords.slice(1).join(' ');
    const normalizedTail = normalizeDegreeChunk(tail);
    const tailTokens = normalizedTail.split(' ').filter(Boolean);

    // Kumpulkan gelar dari paling belakang secara berurutan
    const collectedFromEnd = [];
    while (tailTokens.length > 0) {
      const last = tailTokens[tailTokens.length - 1].replace(/,+$/, '');
      if (SUFFIX_DEGREE_EXACT_SET.has(last)) {
        collectedFromEnd.unshift(last);
        tailTokens.pop();
      } else {
        break;
      }
    }

    if (collectedFromEnd.length > 0) {
      basePart = [firstWord, ...tailTokens].join(' ');
      extractedDegrees.push(...collectedFromEnd);
    }
  }

  // Format kata-kata pada nama utama (hormati gelar depan seperti Dr., Drs., Prof., Ir., H., Hj.)
  const formattedBase = basePart
    .split(' ')
    .filter(Boolean)
    .map((word, idx) => {
      const cleanLower = word.toLowerCase();
      if (idx <= 1 && PREFIX_TITLES.has(cleanLower)) {
        return PREFIX_TITLES.get(cleanLower);
      }
      // Inisial 1 huruf dengan titik (misal "M." atau "A.")
      if (/^[a-z]\.$/i.test(word)) {
        return word.toUpperCase();
      }
      // Kata penghubung nama Arab/Belanda ("bin", "binti", "al-")
      if (idx > 0 && (cleanLower === 'bin' || cleanLower === 'binti')) {
        return cleanLower;
      }
      if (word.includes('-')) {
        return word
          .split('-')
          .map((p) => capitalizeBasicWord(p))
          .join('-');
      }
      if (word.includes("'")) {
        return word
          .split("'")
          .map((p) => capitalizeBasicWord(p))
          .join("'");
      }
      return capitalizeBasicWord(word);
    })
    .join(' ');

  // Format gelar eksplisit setelah koma (bisa berisi 1 atau lebih gelar dipisah spasi/koma)
  const formattedExplicitDegrees = [];
  for (const part of explicitDegreeParts) {
    const normalized = normalizeDegreeChunk(part);
    const pieces = normalized.split(/\s+/).filter(Boolean);
    const allDegrees = pieces.length > 0 && pieces.every((tok) => SUFFIX_DEGREE_EXACT_SET.has(tok));
    if (allDegrees) {
      formattedExplicitDegrees.push(...pieces);
    } else {
      formattedExplicitDegrees.push(normalized);
    }
  }

  const allDegrees = [...extractedDegrees, ...formattedExplicitDegrees].filter(Boolean);
  if (allDegrees.length === 0) return formattedBase;
  return `${formattedBase}, ${allDegrees.join(', ')}`;
}

/**
 * Format Kelas & Jurusan SMK Telkom (misal "11 pplg 1" -> "XI PPLG 1", "x tjkt 2" -> "X TJKT 2").
 */
export function formatKelas(rawValue) {
  const cleaned = normalizeWhitespaceAndPunctuation(rawValue, { multiline: false });
  if (!cleaned) return '';

  const upper = cleaned.toUpperCase();
  const tokens = upper.split(' ');
  if (tokens.length >= 1 && GRADE_TO_ROMAN[tokens[0]]) {
    tokens[0] = GRADE_TO_ROMAN[tokens[0]];
  }
  return tokens.join(' ');
}

/**
 * Format Waktu / Jam kegiatan secara konsisten (misal "7.30 - selesai" -> "07.30 WIB s.d. Selesai").
 */
export function formatTimeText(rawValue) {
  let text = normalizeWhitespaceAndPunctuation(fixCommonIndonesianLetterTypos(rawValue), {
    multiline: false,
  });
  if (!text) return '';

  // Jangan ubah jika formatnya hanya jam 24-jam standar untuk <input type="time"> atau preset "08:00"
  if (/^\d{2}:\d{2}$/.test(text)) {
    return text;
  }

  const hasPukulPrefix = /^pukul\b/i.test(text);
  let body = hasPukulPrefix ? text.replace(/^pukul\s+/i, '') : text;

  // Format jam "7:30", "7.30", "07:30", "8" (di awal atau setelah strip/s.d.) -> "07.30"
  const normalizeClock = (h, m = '00') =>
    `${String(Number(h)).padStart(2, '0')}.${String(m).padStart(2, '0')}`;

  // Pola rentang ke selesai: "7.30 - selesai" / "07:30 wib s.d selesai" / "07.30 sd selesai"
  const selesaiMatch = body.match(
    /^(\d{1,2})(?:[:.](\d{2}))?\s*(?:wib|wita|wit)?\s*(?:-|–|—|s\.?d\.?|s\/d|sampai(?:\s+dengan)?)\s*selesai$/i
  );
  if (selesaiMatch) {
    const start = normalizeClock(selesaiMatch[1], selesaiMatch[2] || '00');
    return `${hasPukulPrefix ? 'Pukul ' : ''}${start} WIB s.d. Selesai`;
  }

  // Pola rentang dua jam: "08:00 - 12:00", "8-12", "08.00 s.d. 12.00 wib"
  const rangeMatch = body.match(
    /^(\d{1,2})(?:[:.](\d{2}))?\s*(?:wib|wita|wit)?\s*(?:-|–|—|s\.?d\.?|s\/d|sampai(?:\s+dengan)?)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(wib|wita|wit)?$/i
  );
  if (rangeMatch) {
    const start = normalizeClock(rangeMatch[1], rangeMatch[2] || '00');
    const end = normalizeClock(rangeMatch[3], rangeMatch[4] || '00');
    const tz = (rangeMatch[5] || 'WIB').toUpperCase();
    return `${hasPukulPrefix ? 'Pukul ' : ''}${start} – ${end} ${tz}`;
  }

  // Pola jam tunggal dengan WIB atau Pukul: "pukul 08:00", "8.30 wib"
  const singleMatch = body.match(/^(\d{1,2})[:.](\d{2})\s*(wib|wita|wit)?$/i);
  if (singleMatch) {
    const start = normalizeClock(singleMatch[1], singleMatch[2]);
    const tz = (singleMatch[3] || 'WIB').toUpperCase();
    return `${hasPukulPrefix ? 'Pukul ' : ''}${start} ${tz}`;
  }

  // Fallback: rapikan jam & kata WIB / s.d. / Selesai di dalam teks bebas
  body = body.replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h, m) => normalizeClock(h, m));
  body = body.replace(/\bwib\b/gi, 'WIB').replace(/\bwita\b/gi, 'WITA').replace(/\bwit\b/gi, 'WIT');
  body = body.replace(/\bs\.d\.\s*selesai\b/gi, 's.d. Selesai');
  return `${hasPukulPrefix ? 'Pukul ' : ''}${body}`;
}

/**
 * Format Hari / Tanggal teks bebas (bukan ISO YYYY-MM-DD).
 * Contoh: "jumat, 12 desember 2026" -> "Jumat, 12 Desember 2026"
 *         "12/12/2026" -> "12 Desember 2026"
 */
export function formatDateText(rawValue) {
  const cleaned = normalizeWhitespaceAndPunctuation(fixCommonIndonesianLetterTypos(rawValue), {
    multiline: false,
  });
  if (!cleaned) return '';
  // Pertahankan ISO date (YYYY-MM-DD) agar input type="date" tidak rusak
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;

  // Konversi DD/MM/YYYY atau DD-MM-YYYY menjadi DD Bulan YYYY
  const dmyMatch = cleaned.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return `${String(day).padStart(2, '0')} ${BULAN_INDO[month - 1]} ${year}`;
    }
  }

  return cleaned
    .split(' ')
    .map((token, idx) => {
      const m = token.match(/^([("'\[{]*)(.*?)([)"'\]}.,;:!?]*)$/);
      if (!m) return token;
      const [, lead, core, trail] = m;
      const lower = core.toLowerCase();
      if (HARI_DAN_BULAN_MAP.has(lower)) {
        return `${lead}${HARI_DAN_BULAN_MAP.get(lower)}${trail}`;
      }
      if (lower === 's.d' || lower === 's.d.') {
        return `${lead}s.d.${trail.replace(/^\./, '')}`;
      }
      if (idx === 0) return `${lead}${capitalizeBasicWord(core)}${trail}`;
      return token;
    })
    .join(' ');
}

/**
 * Bersihkan NIP / NIS / NISN / NIM dari spasi nyasar.
 */
export function formatIdNumber(rawValue) {
  const s = String(rawValue ?? '').trim();
  if (!s) return '';
  // Jika berisi garis miring (misal "20231011 / Semester 5"), rapikan spasi saja
  if (s.includes('/')) {
    return formatTitleCase(s);
  }
  // Jika mayoritas angka & tanda hubung/spasi, hilangkan spasi nyasar
  if (/^[\d\s.\-]+$/.test(s)) {
    return s.replace(/\s+/g, '');
  }
  return s.replace(/\s+/g, ' ');
}

/**
 * Seragamkan nomor HP / WhatsApp Indonesia (+62 812-3456-7890 -> 081234567890).
 */
export function formatPhoneNumber(rawValue) {
  const s = String(rawValue ?? '').trim();
  if (!s || s.includes('@')) return s;

  // Hanya konversi jika isinya murni pola nomor telepon (+, angka, spasi, -, (, ))
  if (/^[+\d\s().-]+$/.test(s)) {
    let digits = s.replace(/\D/g, '');
    if (digits.startsWith('62') && digits.length >= 10) {
      digits = `0${digits.slice(2)}`;
    }
    return digits;
  }

  return normalizeWhitespaceAndPunctuation(s);
}

/**
 * Format tujuan "di Tempat" atau nama kota/tempat tujuan.
 */
export function formatTempatTujuan(rawValue) {
  const cleaned = normalizeWhitespaceAndPunctuation(rawValue, { multiline: false });
  if (!cleaned) return '';
  if (/^di\s*tempat$/i.test(cleaned)) {
    return 'di Tempat';
  }
  return formatTitleCase(cleaned);
}

/**
 * Format otomatis berdasarkan nama kolom formulir (untuk DynamicLayananForm & payload generik).
 */
export function autoFormatFieldByName(fieldName, rawValue, fieldType = 'text') {
  if (rawValue === null || rawValue === undefined) return '';
  const str = String(rawValue);
  if (!str.trim()) return '';

  const type = String(fieldType || 'text').toLowerCase();
  if (['file', 'date', 'select', 'radio', 'number', 'password', 'time'].includes(type)) {
    return str;
  }

  const key = String(fieldName || '').trim().toLowerCase();

  if (
    type === 'email' ||
    type === 'url' ||
    key.includes('email') ||
    key.includes('url') ||
    key.includes('link') ||
    key === 'nomor_surat' ||
    key === 'nomor_sertifikat' ||
    key === 'kode_tiket'
  ) {
    return str.trim();
  }

  if (key === 'judul_surat') {
    return normalizeWhitespaceAndPunctuation(fixCommonIndonesianLetterTypos(str)).toUpperCase();
  }

  if (key === 'tempat_tujuan') {
    return formatTempatTujuan(str);
  }

  if (key === 'kelas' || key.endsWith('_kelas') || key === 'rombel') {
    return formatKelas(str);
  }

  if (
    key === 'kontak' ||
    key.includes('hp') ||
    key.includes('telp') ||
    key.includes('telepon') ||
    key.includes('whatsapp') ||
    key === 'no_wa'
  ) {
    return formatPhoneNumber(str);
  }

  if (
    key === 'nip' ||
    key === 'nis' ||
    key === 'nisn' ||
    key === 'nim' ||
    key === 'npsn' ||
    key.startsWith('nis_') ||
    key.startsWith('nip_')
  ) {
    return formatIdNumber(str);
  }

  if (key.includes('waktu') || key === 'jam_kegiatan' || key === 'jam_pelaksanaan') {
    return formatTimeText(str);
  }

  if (
    key === 'hari_tanggal' ||
    key === 'tanggal_kegiatan' ||
    key === 'tgl_pelaksanaan' ||
    key === 'tanggal_pelaksanaan' ||
    key === 'tempat_tanggal_lahir' ||
    key === 'tanggal_ijazah' ||
    key === 'hari_tgl'
  ) {
    return formatDateText(str);
  }

  if (
    key === 'nama' ||
    key === 'nama_pengirim' ||
    key === 'nama_siswa' ||
    key === 'nama_pegawai' ||
    key === 'nama_mahasiswa' ||
    key === 'nama_peserta' ||
    key === 'nama_narasumber' ||
    key === 'narasumber' ||
    key === 'nama_pembina' ||
    key === 'nama_penandatangan' ||
    key === 'nama_ortu' ||
    key === 'nama_wali' ||
    key === 'nama_orang_tua' ||
    key === 'pemohon' ||
    key.startsWith('petugas_')
  ) {
    return formatPersonName(str);
  }

  if (
    type === 'textarea' ||
    key.includes('keterangan') ||
    key.includes('keperluan') ||
    key.includes('alasan') ||
    key.includes('catatan') ||
    key.includes('uraian') ||
    key.includes('deskripsi')
  ) {
    return formatSentenceCase(str, { multiline: type === 'textarea' });
  }

  if (key === 'lampiran') {
    const cleaned = normalizeWhitespaceAndPunctuation(str);
    return cleaned === '-' ? '-' : formatTitleCase(cleaned);
  }

  // Default untuk perihal, kegiatan, instansi, lembaga, fakultas/prodi, mapel, lokasi, kota, dll.
  return formatTitleCase(str, { multiline: type === 'textarea' });
}

/**
 * Rapikan satu paket objek data surat (dipakai saat submit maupun saat cetak/Word).
 * @param {Record<string, any>} [record]
 * @returns {Record<string, any>}
 */
export function formatSuratRecord(record = {}) {
  if (!record || typeof record !== 'object') return record;
  const out = { ...record };

  const titleFields = [
    'perihal',
    'tujuan',
    'pengirim',
    'tempat',
    'tempat_kegiatan',
    'lokasi_1',
    'lokasi_2',
    'kota_surat',
    'nama_sekolah',
    'penerima_tujuan',
    'nama_kegiatan',
    'penyelenggara',
    'instansi',
    'jenis_layanan',
    'jabatan_penandatangan',
  ];
  for (const field of titleFields) {
    if (typeof out[field] === 'string' && out[field].trim()) {
      out[field] = formatTitleCase(out[field]);
    }
  }

  if (typeof out.tempat_tujuan === 'string' && out.tempat_tujuan.trim()) {
    out.tempat_tujuan = formatTempatTujuan(out.tempat_tujuan);
  }
  if (typeof out.judul_surat === 'string' && out.judul_surat.trim()) {
    out.judul_surat = normalizeWhitespaceAndPunctuation(
      fixCommonIndonesianLetterTypos(out.judul_surat)
    ).toUpperCase();
  }
  if (typeof out.waktu_kegiatan === 'string' && out.waktu_kegiatan.trim()) {
    out.waktu_kegiatan = formatTimeText(out.waktu_kegiatan);
  }
  if (typeof out.tanggal_kegiatan === 'string' && out.tanggal_kegiatan.trim()) {
    out.tanggal_kegiatan = formatDateText(out.tanggal_kegiatan);
  }
  if (typeof out.nama_penandatangan === 'string' && out.nama_penandatangan.trim()) {
    out.nama_penandatangan = formatPersonName(out.nama_penandatangan);
  }
  if (typeof out.nama_pemohon === 'string' && out.nama_pemohon.trim()) {
    out.nama_pemohon = formatPersonName(out.nama_pemohon);
  }
  if (typeof out.nama_pengirim === 'string' && out.nama_pengirim.trim()) {
    out.nama_pengirim = formatPersonName(out.nama_pengirim);
  }
  if (typeof out.kontak === 'string' && out.kontak.trim()) {
    out.kontak = formatPhoneNumber(out.kontak);
  }
  if (typeof out.keterangan === 'string' && out.keterangan.trim()) {
    out.keterangan = formatSentenceCase(out.keterangan);
  }
  if (typeof out.keterangan_kegiatan === 'string' && out.keterangan_kegiatan.trim() && out.keterangan_kegiatan.trim() !== '-') {
    out.keterangan_kegiatan = formatSentenceCase(out.keterangan_kegiatan, { multiline: false });
  }
  if (typeof out.keterangan_tambahan === 'string' && out.keterangan_tambahan.trim()) {
    out.keterangan_tambahan = formatSentenceCase(out.keterangan_tambahan, { multiline: false });
  }

  if (Array.isArray(out.daftar_peserta)) {
    out.daftar_peserta = out.daftar_peserta.map((p) => {
      if (!p || typeof p !== 'object') return p;
      return {
        ...p,
        nama: p.nama ? formatPersonName(p.nama) : '',
        nis: p.nis ? formatIdNumber(p.nis) : '',
        kelas: p.kelas ? formatKelas(p.kelas) : '',
      };
    });
  }

  if (Array.isArray(out.daftar_petugas)) {
    out.daftar_petugas = out.daftar_petugas.map((p) => {
      if (!p || typeof p !== 'object') return p;
      return {
        ...p,
        nama: p.nama ? formatPersonName(p.nama) : '',
        nip: p.nip ? formatIdNumber(p.nip) : '',
        keterangan: p.keterangan ? formatSentenceCase(p.keterangan, { multiline: false }) : '',
      };
    });
  }

  return out;
}
