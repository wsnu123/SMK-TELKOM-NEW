import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileUp,
  GraduationCap,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { downloadCsvFile } from '../utils/exportAndPrint';
import { INITIAL_SISWA_INDIVIDU } from '../seeds/siswaIndividuSeed';

const PROGRAM_OPTIONS = [
  {
    code: 'PPLG',
    label: 'Pengembangan Perangkat Lunak dan Gim (PPLG)',
  },
  {
    code: 'TJKT',
    label: 'Teknik Jaringan Komputer dan Telekomunikasi (TJKT)',
  },
];

const TINGKAT_META = [
  { code: 'X', label: 'Kelas 10 (Tingkat X)', shortLabel: 'Kelas 10' },
  { code: 'XI', label: 'Kelas 11 (Tingkat XI)', shortLabel: 'Kelas 11' },
  { code: 'XII', label: 'Kelas 12 (Tingkat XII)', shortLabel: 'Kelas 12' },
];

const PAGE_SIZE = 50;

function getRombelName(item) {
  return String(item?.nama_rombel || item?.kelas || '').trim();
}

function getRombelProgramCode(item) {
  const raw = String(item?.kode_program || item?.program_keahlian || '').toUpperCase();
  if (raw.includes('TJKT')) return 'TJKT';
  return 'PPLG';
}

function getRombelProgramLabel(item) {
  const code = getRombelProgramCode(item);
  return PROGRAM_OPTIONS.find((p) => p.code === code)?.label || code;
}

function parseCsvLine(line, delimiter = ',') {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectCsvDelimiter(headerLine) {
  const tabs = (headerLine.match(/\t/g) || []).length;
  const semis = (headerLine.match(/;/g) || []).length;
  const commas = (headerLine.match(/,/g) || []).length;
  if (tabs >= semis && tabs >= commas && tabs > 0) return '\t';
  if (semis > commas) return ';';
  return ',';
}

function inferTingkatFromKelas(rawTingkat, kelas) {
  const t = String(rawTingkat || '').trim().toUpperCase();
  if (t === 'XII' || t === '12') return 'XII';
  if (t === 'XI' || t === '11') return 'XI';
  if (t === 'X' || t === '10') return 'X';
  const k = String(kelas || '').trim().toUpperCase();
  if (/^(XII|12)\b/.test(k)) return 'XII';
  if (/^(XI|11)\b/.test(k)) return 'XI';
  if (/^(X|10)\b/.test(k)) return 'X';
  return 'X';
}

function normalizeKelasLabel(rawKelas, tingkat) {
  let k = String(rawKelas || '').replace(/\s+/g, ' ').trim();
  if (!k) return `${tingkat} PPLG 1`;
  k = k.replace(/^12\s+/i, 'XII ').replace(/^11\s+/i, 'XI ').replace(/^10\s+/i, 'X ');
  return k;
}

function inferProgramFromKelas(rawProgram, kelas) {
  const combined = `${String(rawProgram || '')} ${String(kelas || '')}`.toUpperCase();
  if (combined.includes('TJKT') || combined.includes('TKJ') || combined.includes('TJA')) {
    return 'TJKT';
  }
  return 'PPLG';
}

function normalizeJk(rawJk) {
  const val = String(rawJk || '').trim().toUpperCase();
  if (val === 'P' || val.startsWith('PEREMPUAN') || val === 'W' || val === 'F') return 'P';
  return 'L';
}

function parseUploadedSiswaCsv(text) {
  const lines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { error: 'File CSV kosong atau hanya berisi header tanpa baris siswa.' };
  }

  const delimiter = detectCsvDelimiter(lines[0]);
  const headers = parseCsvLine(lines[0], delimiter).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9/\s]/g, ' ').replace(/\s+/g, ' ').trim()
  );

  const findCol = (preds) => headers.findIndex((h) => preds.some((fn) => fn(h)));
  const idxNama = findCol([
    (h) => h === 'nama',
    (h) => h.includes('nama peserta'),
    (h) => h.includes('nama siswa'),
    (h) => h.includes('nama lengkap'),
    (h) => h.includes('nama'),
  ]);
  const idxNis = findCol([
    (h) => h === 'nis',
    (h) => h.includes('nis') && !h.includes('nisn'),
    (h) => h.includes('no induk'),
    (h) => h.includes('nomor induk'),
  ]);
  const idxNisn = findCol([(h) => h.includes('nisn')]);
  const idxKelas = findCol([
    (h) => h === 'kelas',
    (h) => h.includes('kelas'),
    (h) => h.includes('rombel'),
  ]);
  const idxTingkat = findCol([(h) => h === 'tingkat', (h) => h.includes('tingkat')]);
  const idxJk = findCol([
    (h) => h === 'l/p' || h === 'jk' || h === 'lp',
    (h) => h.includes('jenis kelamin') || h.includes('kelamin') || h.includes('gender'),
  ]);
  const idxProgram = findCol([
    (h) => h.includes('jurusan') || h.includes('program') || h.includes('kompetensi'),
  ]);
  const idxHp = findCol([
    (h) => h.includes('hp') || h.includes('wa') || h.includes('telp') || h.includes('kontak'),
  ]);
  const idxStatus = findCol([(h) => h === 'status' || h.includes('status')]);

  if (idxNama === -1) {
    return {
      error:
        'Kolom "Nama" / "Nama Peserta Didik" tidak ditemukan. Unduh template CSV resmi agar format kolom sesuai.',
    };
  }

  const parsedRows = [];
  let skippedCount = 0;
  let sciNisWarnings = 0;

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i], delimiter);
    const rawNama = String(cols[idxNama] || '').replace(/\s+/g, ' ').trim();
    if (!rawNama || rawNama.length < 2) {
      skippedCount += 1;
      continue;
    }

    let cleanNis = idxNis >= 0 ? String(cols[idxNis] || '').replace(/\s+/g, '').trim() : '';
    if (cleanNis && /e\+/i.test(cleanNis)) {
      sciNisWarnings += 1;
      cleanNis = '';
    }
    const cleanNisn = idxNisn >= 0 ? String(cols[idxNisn] || '').replace(/\s+/g, '').trim() : '';
    const rawKelas = idxKelas >= 0 ? cols[idxKelas] : '';
    const rawTingkat = idxTingkat >= 0 ? cols[idxTingkat] : '';
    const tingkat = inferTingkatFromKelas(rawTingkat, rawKelas);
    const kelas = normalizeKelasLabel(rawKelas, tingkat);
    const kode_program = inferProgramFromKelas(idxProgram >= 0 ? cols[idxProgram] : '', kelas);
    const jk = normalizeJk(idxJk >= 0 ? cols[idxJk] : 'L');
    const no_hp = idxHp >= 0 ? String(cols[idxHp] || '').trim() || '-' : '-';
    const status = idxStatus >= 0 ? String(cols[idxStatus] || '').trim() || 'Aktif' : 'Aktif';

    parsedRows.push({
      id: `SIS-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      tingkat,
      kelas,
      nis: cleanNis,
      nisn: cleanNisn || '-',
      nama: rawNama.toUpperCase(),
      jk,
      kode_program,
      no_hp,
      status,
    });
  }

  if (parsedRows.length === 0) {
    return { error: 'Tidak ada baris siswa valid yang dapat dibaca dari file tersebut.' };
  }

  return {
    rows: parsedRows,
    skippedCount,
    sciNisWarnings,
    hasKelasCol: idxKelas >= 0,
    hasNisCol: idxNis >= 0,
  };
}

function buildRombelsFromIndividu(individuRows, existingRombels, tahunPelajaran = '2026/2027') {
  const existingMap = new Map();
  for (const r of existingRombels || []) {
    const key = getRombelName(r).toUpperCase();
    if (key) existingMap.set(key, r);
  }

  const grouped = new Map();
  for (const s of individuRows) {
    const kelas = String(s.kelas || '').trim();
    if (!kelas) continue;
    const key = kelas.toUpperCase();
    if (!grouped.has(key)) {
      const prev = existingMap.get(key);
      const tingkat = inferTingkatFromKelas(s.tingkat, kelas);
      const progCode = inferProgramFromKelas(s.kode_program, kelas);
      grouped.set(key, {
        id: prev?.id || `RMB-${key.replace(/[^A-Z0-9]+/g, '-')}`,
        tingkat,
        kode_program: progCode,
        program_keahlian: progCode,
        kelas,
        nama_rombel: kelas,
        wali_kelas: prev?.wali_kelas || 'Belum ditentukan',
        jumlah_l: 0,
        jumlah_p: 0,
        total_siswa: 0,
        tahun_pelajaran: tahunPelajaran || prev?.tahun_pelajaran || '2026/2027',
      });
    }
    const entry = grouped.get(key);
    if (String(s.jk || '').toUpperCase() === 'P') {
      entry.jumlah_p += 1;
    } else {
      entry.jumlah_l += 1;
    }
    entry.total_siswa = entry.jumlah_l + entry.jumlah_p;
  }

  const tingkatOrder = { X: 1, XI: 2, XII: 3 };
  return Array.from(grouped.values()).sort((a, b) => {
    const diff = (tingkatOrder[a.tingkat] || 9) - (tingkatOrder[b.tingkat] || 9);
    if (diff !== 0) return diff;
    return a.nama_rombel.localeCompare(b.nama_rombel, 'id', { numeric: true });
  });
}

export default function DataSiswaView({
  siswaList = [],
  siswaIndividuList = [],
  onCreateSiswa,
  onUpdateSiswa,
  onDeleteSiswa,
  onBulkSyncSiswa,
  onCreateRombel,
  onUpdateRombel,
  onDeleteRombel,
  onNavigateDashboard,
  canCrud = false,
  showToast,
}) {
  const individuList = useMemo(
    () => (Array.isArray(siswaIndividuList) && siswaIndividuList.length > 0 ? siswaIndividuList : INITIAL_SISWA_INDIVIDU),
    [siswaIndividuList]
  );

  // 'individu' (Daftar Siswa Resmi) | 'rombel' (Rekap Rombongan Belajar)
  const [activeMode, setActiveMode] = useState('individu');
  const [tingkatFilter, setTingkatFilter] = useState('ALL'); // 'ALL' | 'X' | 'XI' | 'XII'
  const [programFilter, setProgramFilter] = useState('ALL'); // 'ALL' | 'PPLG' | 'TJKT'
  const [kelasFilter, setKelasFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Modal Tambah/Edit Siswa Individu (Petugas Administrasi)
  const [siswaModalOpen, setSiswaModalOpen] = useState(false);
  const [editingSiswa, setEditingSiswa] = useState(null);
  const [deleteSiswaTarget, setDeleteSiswaTarget] = useState(null);
  const [siswaSubmitting, setSiswaSubmitting] = useState(false);
  const [siswaFormError, setSiswaFormError] = useState('');
  const [siswaForm, setSiswaForm] = useState({
    tingkat: 'X',
    kelas: 'X PPLG 1',
    nis: '',
    nisn: '',
    nama: '',
    jk: 'L',
    kode_program: 'PPLG',
    no_hp: '',
    status: 'Aktif',
  });

  // Modal Rombel (Petugas Administrasi)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    tingkat: 'X',
    kode_program: 'PPLG',
    nama_rombel: '',
    wali_kelas: '',
    jumlah_l: 18,
    jumlah_p: 17,
    tahun_pelajaran: '2026/2027',
  });

  // Modal Upload Data Siswa Massal (Ganti Peserta Didik / Tahun Ajaran Baru / Tambah / NIS)
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState('replace'); // 'replace' | 'merge' | 'nis-only'
  const [uploadTahunPelajaran, setUploadTahunPelajaran] = useState(
    () => siswaList?.[0]?.tahun_pelajaran || '2026/2027'
  );
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadPreview, setUploadPreview] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [uploadingSiswa, setUploadingSiswa] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const csvImportInputRef = useRef(null);

  const activeTahunPelajaran = useMemo(
    () => siswaList?.[0]?.tahun_pelajaran || '2026/2027',
    [siswaList]
  );

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [tingkatFilter, programFilter, kelasFilter, searchQuery, activeMode]);

  // Daftar rombel per tingkat untuk form & dropdown filter
  const rombelOptionsByTingkat = useMemo(() => {
    const map = { X: [], XI: [], XII: [] };
    for (const r of siswaList) {
      const name = getRombelName(r);
      if (name && map[r.tingkat] && !map[r.tingkat].includes(name)) {
        map[r.tingkat].push(name);
      }
    }
    for (const s of individuList) {
      const name = String(s.kelas || '').trim();
      if (name && map[s.tingkat] && !map[s.tingkat].includes(name)) {
        map[s.tingkat].push(name);
      }
    }
    return map;
  }, [siswaList, individuList]);

  // Opsi kelas yang muncul pada filter dropdown sesuai tingkat & jurusan aktif
  const availableKelasOptions = useMemo(() => {
    const levels = tingkatFilter === 'ALL' ? ['X', 'XI', 'XII'] : [tingkatFilter];
    const list = [];
    for (const lvl of levels) {
      for (const name of rombelOptionsByTingkat[lvl] || []) {
        if (programFilter !== 'ALL' && !name.toUpperCase().includes(programFilter)) continue;
        list.push(name);
      }
    }
    return list;
  }, [rombelOptionsByTingkat, tingkatFilter, programFilter]);

  useEffect(() => {
    if (kelasFilter !== 'ALL' && !availableKelasOptions.includes(kelasFilter)) {
      setKelasFilter('ALL');
    }
  }, [kelasFilter, availableKelasOptions]);

  const summary = useMemo(() => {
    let totalL = 0;
    let totalP = 0;
    const rombelSets = { X: new Set(), XI: new Set(), XII: new Set() };
    const byTingkat = {
      X: { rombel: 0, l: 0, p: 0, total: 0, blankNis: 0 },
      XI: { rombel: 0, l: 0, p: 0, total: 0, blankNis: 0 },
      XII: { rombel: 0, l: 0, p: 0, total: 0, blankNis: 0 },
    };

    for (const r of siswaList) {
      const name = getRombelName(r);
      if (name && rombelSets[r.tingkat]) {
        rombelSets[r.tingkat].add(name.toUpperCase());
      }
    }

    for (const s of individuList) {
      const isP = String(s.jk || '').toUpperCase() === 'P';
      if (isP) totalP += 1;
      else totalL += 1;
      if (byTingkat[s.tingkat]) {
        byTingkat[s.tingkat].total += 1;
        if (isP) byTingkat[s.tingkat].p += 1;
        else byTingkat[s.tingkat].l += 1;
        if (!String(s.nis || '').trim()) {
          byTingkat[s.tingkat].blankNis += 1;
        }
        const k = String(s.kelas || '').trim();
        if (k) rombelSets[s.tingkat].add(k.toUpperCase());
      }
    }

    byTingkat.X.rombel = rombelSets.X.size;
    byTingkat.XI.rombel = rombelSets.XI.size;
    byTingkat.XII.rombel = rombelSets.XII.size;

    return {
      totalRombel: byTingkat.X.rombel + byTingkat.XI.rombel + byTingkat.XII.rombel,
      totalSiswa: individuList.length,
      totalL,
      totalP,
      byTingkat,
    };
  }, [siswaList, individuList]);

  const filteredIndividuList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return individuList.filter((item) => {
      if (tingkatFilter !== 'ALL' && item.tingkat !== tingkatFilter) return false;
      if (programFilter !== 'ALL' && item.kode_program !== programFilter) return false;
      if (kelasFilter !== 'ALL' && item.kelas !== kelasFilter) return false;
      if (!q) return true;
      return (
        String(item.nama || '').toLowerCase().includes(q) ||
        String(item.nis || '').toLowerCase().includes(q) ||
        String(item.nisn || '').toLowerCase().includes(q) ||
        String(item.kelas || '').toLowerCase().includes(q)
      );
    });
  }, [individuList, tingkatFilter, programFilter, kelasFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredIndividuList.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedIndividu = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredIndividuList.slice(start, start + PAGE_SIZE);
  }, [filteredIndividuList, safePage]);

  const filteredRombelList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return siswaList.filter((item) => {
      const rombelName = getRombelName(item);
      const progCode = getRombelProgramCode(item);
      if (tingkatFilter !== 'ALL' && item.tingkat !== tingkatFilter) return false;
      if (programFilter !== 'ALL' && progCode !== programFilter) return false;
      if (kelasFilter !== 'ALL' && rombelName !== kelasFilter) return false;
      if (!q) return true;
      return (
        rombelName.toLowerCase().includes(q) ||
        String(item.wali_kelas || '').toLowerCase().includes(q) ||
        String(item.program_keahlian || '').toLowerCase().includes(q)
      );
    });
  }, [siswaList, tingkatFilter, programFilter, kelasFilter, searchQuery]);

  // ==================== HANDLERS DATA SISWA INDIVIDU ====================
  const handleOpenAddSiswa = (defaultTingkat = 'X') => {
    if (!canCrud) return;
    const defaultKelas =
      kelasFilter !== 'ALL'
        ? kelasFilter
        : rombelOptionsByTingkat[defaultTingkat]?.[0] || `${defaultTingkat} PPLG 1`;
    const inferredTingkat = defaultKelas.startsWith('XII ')
      ? 'XII'
      : defaultKelas.startsWith('XI ')
      ? 'XI'
      : defaultTingkat;
    const inferredProgram = defaultKelas.toUpperCase().includes('TJKT') ? 'TJKT' : 'PPLG';
    setEditingSiswa(null);
    setSiswaFormError('');
    setSiswaForm({
      tingkat: inferredTingkat,
      kelas: defaultKelas,
      nis: '',
      nisn: '',
      nama: '',
      jk: 'L',
      kode_program: inferredProgram,
      no_hp: '',
      status: 'Aktif',
    });
    setSiswaModalOpen(true);
  };

  const handleOpenEditSiswa = (siswa) => {
    if (!canCrud) return;
    setEditingSiswa(siswa);
    setSiswaFormError('');
    setSiswaForm({
      tingkat: siswa.tingkat || 'X',
      kelas: siswa.kelas || 'X PPLG 1',
      nis: siswa.nis || '',
      nisn: siswa.nisn && siswa.nisn !== '-' ? siswa.nisn : '',
      nama: siswa.nama || '',
      jk: siswa.jk === 'P' ? 'P' : 'L',
      kode_program: siswa.kode_program === 'TJKT' ? 'TJKT' : 'PPLG',
      no_hp: siswa.no_hp && siswa.no_hp !== '-' ? siswa.no_hp : '',
      status: siswa.status || 'Aktif',
    });
    setSiswaModalOpen(true);
  };

  const handleSaveSiswa = async (e) => {
    e.preventDefault();
    if (!canCrud) return;
    setSiswaFormError('');
    const cleanNama = String(siswaForm.nama || '').trim().toUpperCase();
    const cleanNis = String(siswaForm.nis || '').trim();
    const cleanNisn = String(siswaForm.nisn || '').trim();
    const cleanKelas = String(siswaForm.kelas || '').trim();

    if (cleanNama.length < 2) {
      setSiswaFormError('Nama lengkap siswa wajib diisi (minimal 2 karakter).');
      return;
    }
    if (!cleanKelas) {
      setSiswaFormError('Kelas / Rombel wajib dipilih.');
      return;
    }
    if (cleanNis) {
      const duplicate = individuList.find(
        (s) => s.nis && s.nis === cleanNis && (!editingSiswa || s.id !== editingSiswa.id)
      );
      if (duplicate) {
        setSiswaFormError(`NIS ${cleanNis} sudah digunakan oleh ${duplicate.nama} (${duplicate.kelas}).`);
        return;
      }
    }

    const recordPayload = {
      tingkat: siswaForm.tingkat,
      kelas: cleanKelas,
      nis: cleanNis,
      nisn: cleanNisn || '-',
      nama: cleanNama,
      jk: siswaForm.jk === 'P' ? 'P' : 'L',
      kode_program: cleanKelas.toUpperCase().includes('TJKT') ? 'TJKT' : 'PPLG',
      no_hp: String(siswaForm.no_hp || '').trim() || '-',
      status: siswaForm.status || 'Aktif',
    };

    setSiswaSubmitting(true);
    try {
      if (editingSiswa && onUpdateSiswa) {
        await onUpdateSiswa(editingSiswa, recordPayload);
      } else if (!editingSiswa && onCreateSiswa) {
        await onCreateSiswa(recordPayload);
      }
      setSiswaModalOpen(false);
      setEditingSiswa(null);
    } finally {
      setSiswaSubmitting(false);
    }
  };

  const handleConfirmDeleteSiswa = async () => {
    if (!canCrud || !deleteSiswaTarget || !onDeleteSiswa) return;
    setSiswaSubmitting(true);
    try {
      await onDeleteSiswa(deleteSiswaTarget);
      setDeleteSiswaTarget(null);
    } finally {
      setSiswaSubmitting(false);
    }
  };

  // ==================== HANDLERS UPLOAD DATA SISWA MASSAL ====================
  const handleOpenUploadModal = () => {
    if (!canCrud) return;
    setUploadTahunPelajaran(activeTahunPelajaran || '2026/2027');
    setUploadFileName('');
    setUploadPreview(null);
    setUploadError('');
    setUploadModalOpen(true);
  };

  const handleDownloadUploadTemplate = () => {
    const headers = ['NIS', 'NISN', 'Nama Peserta Didik', 'Kelas', 'L/P', 'Jurusan', 'No HP', 'Status'];
    const sampleRows = [
      ['541261001', '0091234567', 'ANDI PRATAMA PUTRA', 'X PPLG 1', 'L', 'PPLG', '081234567890', 'Aktif'],
      ['541251002', '0087654321', 'CITRA AYU LESTARI', 'XI TJKT 1', 'P', 'TJKT', '081298765432', 'Aktif'],
      ['541241003', '0071122334', 'DIMAS SETIAWAN', 'XII PPLG 2', 'L', 'PPLG', '-', 'Aktif'],
    ];
    const csv =
      '\uFEFF' +
      [
        headers.join(','),
        ...sampleRows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')),
      ].join('\r\n');
    downloadCsvFile(csv, 'Template-Upload-Data-Siswa-SMK-Telkom.csv');
    showToast?.('success', 'Template CSV berhasil diunduh. Isi di Excel lalu simpan sebagai CSV.');
  };

  const processUploadFile = async (file) => {
    if (!file) return;
    setUploadError('');
    setUploadFileName(file.name);
    try {
      const text = await file.text();
      const parsed = parseUploadedSiswaCsv(text);
      if (parsed.error) {
        setUploadPreview(null);
        setUploadError(parsed.error);
        return;
      }
      const countsByTingkat = { X: 0, XI: 0, XII: 0 };
      const rombelSet = new Set();
      for (const r of parsed.rows) {
        if (countsByTingkat[r.tingkat] !== undefined) countsByTingkat[r.tingkat] += 1;
        if (r.kelas) rombelSet.add(r.kelas.toUpperCase());
      }
      setUploadPreview({
        ...parsed,
        countsByTingkat,
        rombelCount: rombelSet.size,
      });
    } catch (err) {
      setUploadPreview(null);
      setUploadError(err?.message || 'Gagal membaca file. Pastikan format file adalah CSV.');
    }
  };

  const handleUploadFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) await processUploadFile(file);
  };

  const handleConfirmUploadSiswa = async () => {
    if (!canCrud || !onBulkSyncSiswa || !uploadPreview?.rows?.length) return;
    setUploadError('');
    setUploadingSiswa(true);

    try {
      const uploadedRows = uploadPreview.rows;
      let nextIndividuList = [];
      let summaryLabel = '';

      if (uploadMode === 'replace') {
        nextIndividuList = uploadedRows;
        summaryLabel = `${uploadedRows.length.toLocaleString('id-ID')} peserta didik baru (TP ${uploadTahunPelajaran}) berhasil diunggah & menggantikan data lama`;
      } else if (uploadMode === 'nis-only') {
        const nisMap = new Map();
        for (const r of uploadedRows) {
          if (!r.nis) continue;
          nisMap.set(`${r.nama}|${r.kelas.toUpperCase()}`, r.nis);
          nisMap.set(r.nama, r.nis);
        }
        let updatedCount = 0;
        nextIndividuList = individuList.map((s) => {
          const exactKey = `${String(s.nama || '').trim().toUpperCase()}|${String(s.kelas || '').trim().toUpperCase()}`;
          const fallbackKey = String(s.nama || '').trim().toUpperCase();
          const nextNis = nisMap.get(exactKey) || nisMap.get(fallbackKey);
          if (nextNis && nextNis !== s.nis) {
            updatedCount += 1;
            return { ...s, nis: nextNis };
          }
          return s;
        });
        if (updatedCount === 0) {
          setUploadError(
            'Tidak ada NIS baru yang cocok dengan siswa yang sudah terdaftar (pastikan NIS bukan format 5,41E+08).'
          );
          setUploadingSiswa(false);
          return;
        }
        summaryLabel = `${updatedCount.toLocaleString('id-ID')} NIS siswa berhasil dilengkapi`;
      } else {
        // Mode 'merge': update jika NIS atau Nama+Kelas cocok, tambahkan sisanya
        const nextList = individuList.map((s) => ({ ...s }));
        const idxByNis = new Map();
        const idxByNamaKelas = new Map();
        nextList.forEach((s, idx) => {
          if (s.nis) idxByNis.set(String(s.nis).trim(), idx);
          idxByNamaKelas.set(
            `${String(s.nama || '').trim().toUpperCase()}|${String(s.kelas || '').trim().toUpperCase()}`,
            idx
          );
        });

        let addedCount = 0;
        let updatedCount = 0;
        for (const row of uploadedRows) {
          const matchIdx =
            (row.nis && idxByNis.has(row.nis) ? idxByNis.get(row.nis) : undefined) ??
            idxByNamaKelas.get(`${row.nama}|${row.kelas.toUpperCase()}`);
          if (matchIdx !== undefined) {
            nextList[matchIdx] = {
              ...nextList[matchIdx],
              ...row,
              id: nextList[matchIdx].id,
            };
            updatedCount += 1;
          } else {
            nextList.push(row);
            addedCount += 1;
          }
        }
        nextIndividuList = nextList;
        summaryLabel = `${addedCount.toLocaleString('id-ID')} siswa ditambahkan & ${updatedCount.toLocaleString('id-ID')} siswa diperbarui`;
      }

      const nextRombels =
        uploadMode === 'nis-only'
          ? null
          : buildRombelsFromIndividu(nextIndividuList, siswaList, uploadTahunPelajaran);

      await onBulkSyncSiswa(nextIndividuList, {
        summaryLabel,
        nextRombels,
      });

      setUploadModalOpen(false);
      setUploadPreview(null);
      setUploadFileName('');
      setTingkatFilter('ALL');
      setKelasFilter('ALL');
      setCurrentPage(1);
    } catch (err) {
      setUploadError(err?.message || 'Gagal menyimpan data siswa ke server.');
    } finally {
      setUploadingSiswa(false);
    }
  };

  const handleExportSiswaCsv = () => {
    const headers = [
      'No',
      'Tingkat',
      'Kelas',
      'NIS',
      'NISN',
      'Nama Peserta Didik',
      'L/P',
      'Jurusan',
      'Status',
    ];
    const rows = filteredIndividuList.map((s, idx) => [
      idx + 1,
      s.tingkat,
      s.kelas,
      s.nis || '',
      s.nisn && s.nisn !== '-' ? s.nisn : '',
      s.nama,
      s.jk,
      s.kode_program,
      s.status || 'Aktif',
    ]);
    const csv =
      '\uFEFF' +
      [
        headers.join(','),
        ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
      ].join('\r\n');
    const suffix = kelasFilter !== 'ALL' ? kelasFilter.replace(/\s+/g, '-') : tingkatFilter;
    downloadCsvFile(csv, `Data-Siswa-SMK-Telkom-2026-2027-${suffix}.csv`);
    showToast?.('success', `${filteredIndividuList.length} data siswa berhasil diunduh (.CSV).`);
  };

  // ==================== HANDLERS DATA ROMBEL ====================
  const handleOpenAddRombel = (defaultTingkat = 'X') => {
    if (!canCrud) return;
    setEditingItem(null);
    setFormError('');
    setFormData({
      tingkat: defaultTingkat,
      kode_program: 'PPLG',
      nama_rombel: `${defaultTingkat} PPLG `,
      wali_kelas: '',
      jumlah_l: 18,
      jumlah_p: 12,
      tahun_pelajaran: '2026/2027',
    });
    setModalOpen(true);
  };

  const handleOpenEditRombel = (item) => {
    if (!canCrud) return;
    setEditingItem(item);
    setFormError('');
    setFormData({
      tingkat: item.tingkat || 'X',
      kode_program: getRombelProgramCode(item),
      nama_rombel: getRombelName(item),
      wali_kelas: item.wali_kelas || '',
      jumlah_l: Number(item.jumlah_l) || 0,
      jumlah_p: Number(item.jumlah_p) || 0,
      tahun_pelajaran: item.tahun_pelajaran || '2026/2027',
    });
    setModalOpen(true);
  };

  const handleSubmitRombel = async (e) => {
    e.preventDefault();
    if (!canCrud) return;
    setFormError('');

    const cleanNama = String(formData.nama_rombel || '').trim();
    const cleanWali = String(formData.wali_kelas || '').trim();
    const l = Math.max(0, Number(formData.jumlah_l) || 0);
    const p = Math.max(0, Number(formData.jumlah_p) || 0);

    if (cleanNama.length < 3) {
      setFormError('Nama rombel wajib diisi (contoh: X PPLG 1).');
      return;
    }
    if (cleanWali.length < 3) {
      setFormError('Nama wali kelas wajib diisi.');
      return;
    }
    if (l + p <= 0) {
      setFormError('Total siswa dalam rombel harus lebih dari 0.');
      return;
    }

    const programMeta =
      PROGRAM_OPTIONS.find((item) => item.code === formData.kode_program) || PROGRAM_OPTIONS[0];

    const payload = {
      tingkat: formData.tingkat,
      kode_program: programMeta.code,
      program_keahlian: programMeta.code,
      kelas: cleanNama,
      nama_rombel: cleanNama,
      wali_kelas: cleanWali,
      jumlah_l: l,
      jumlah_p: p,
      total_siswa: l + p,
      tahun_pelajaran: String(formData.tahun_pelajaran || '2026/2027').trim(),
    };

    setSubmitting(true);
    try {
      if (editingItem && onUpdateRombel) {
        await onUpdateRombel(editingItem, payload);
      } else if (onCreateRombel) {
        await onCreateRombel(payload);
      }
      setModalOpen(false);
      setEditingItem(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeleteRombel = async () => {
    if (!canCrud || !deleteTarget || !onDeleteRombel) return;
    setSubmitting(true);
    try {
      await onDeleteRombel(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const showBlankNisHint =
    (tingkatFilter === 'XII' || tingkatFilter === 'ALL') &&
    summary.byTingkat.XII.blankNis > 0 &&
    activeMode === 'individu';

  return (
    <div className="space-y-7">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="inline-flex items-center gap-1 hover:text-[#CD0B20] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Beranda</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">Data Peserta Didik</span>
          </div>

          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
            Data Peserta Didik TP {activeTahunPelajaran}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Direktori resmi {summary.totalSiswa.toLocaleString('id-ID')} siswa aktif pada {summary.totalRombel} rombel (Kelas X, XI, XII) · tersinkron langsung untuk Guru, Kepala Sekolah, dan Petugas Administrasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportSiswaCsv}
            className="inline-flex items-center gap-1.5 h-10 px-4 text-xs sm:text-sm font-semibold text-zinc-800 bg-white border border-zinc-200/90 hover:border-red-200 hover:text-[#CD0B20] hover:bg-rose-50/40 rounded-full shadow-2xs transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          {canCrud && (
            <button
              type="button"
              onClick={handleOpenUploadModal}
              className="inline-flex items-center gap-1.5 h-10 px-4 text-xs sm:text-sm font-semibold text-[#CD0B20] bg-white border border-[#CD0B20]/80 hover:bg-red-50 rounded-full shadow-2xs transition-all cursor-pointer"
              title="Upload file CSV peserta didik baru (ganti tahun ajaran, tambah siswa, atau lengkapi NIS)"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Upload Siswa</span>
            </button>
          )}

          {canCrud && activeMode === 'individu' && (
            <button
              type="button"
              onClick={() => handleOpenAddSiswa(tingkatFilter === 'ALL' ? 'X' : tingkatFilter)}
              className="telkom-sheen inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-[#CD0B20] to-[#B5081B] hover:from-[#B5081B] hover:to-[#980616] rounded-full shadow-[0_10px_22px_-8px_rgba(205,11,32,0.52)] hover:-translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tambah Siswa</span>
            </button>
          )}

          {canCrud && activeMode === 'rombel' && (
            <button
              type="button"
              onClick={() => handleOpenAddRombel(tingkatFilter === 'ALL' ? 'X' : tingkatFilter)}
              className="telkom-sheen inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-[#CD0B20] to-[#B5081B] hover:from-[#B5081B] hover:to-[#980616] rounded-full shadow-[0_10px_22px_-8px_rgba(205,11,32,0.52)] hover:-translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tambah Rombel</span>
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan 4 Kartu Per Tingkat — Berseni & Bercahaya */}
      <section
        aria-label="Ringkasan Data Siswa Per Tingkat"
        className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4"
      >
        <button
          type="button"
          onClick={() => {
            setTingkatFilter('ALL');
            setKelasFilter('ALL');
          }}
          className={`telkom-interactive-card telkom-sheen group relative overflow-hidden p-4 sm:p-5 text-left rounded-2xl border cursor-pointer flex flex-col justify-between gap-4 ${
            tingkatFilter === 'ALL'
              ? 'bg-gradient-to-br from-white/95 via-white/95 to-rose-50/85 backdrop-blur-md text-zinc-950 border-[#CD0B20] ring-1 ring-[#CD0B20]/15 shadow-[0_14px_30px_-16px_rgba(205,11,32,0.34)]'
              : 'telkom-glass-card text-zinc-900 border-zinc-200/80 shadow-[0_10px_26px_-18px_rgba(15,23,42,0.14)] hover:border-red-200 hover:shadow-[0_16px_32px_-18px_rgba(205,11,32,0.22)]'
          }`}
        >
          <svg
            className={`pointer-events-none absolute -right-5 -top-5 w-24 h-24 text-[#CD0B20] transition-opacity duration-300 ${
              tingkatFilter === 'ALL' ? 'opacity-[0.13]' : 'opacity-[0.05] group-hover:opacity-[0.11]'
            }`}
            viewBox="0 0 120 120"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="88" cy="32" r="44" stroke="currentColor" strokeWidth="1.75" />
            <circle cx="88" cy="32" r="26" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
          </svg>
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span
              className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 transition-all duration-200 ${
                tingkatFilter === 'ALL'
                  ? 'bg-gradient-to-br from-[#CD0B20] to-[#B5081B] text-white shadow-[0_8px_18px_-6px_rgba(205,11,32,0.5)]'
                  : 'bg-red-50 text-[#CD0B20] border border-red-100 group-hover:bg-[#CD0B20] group-hover:text-white group-hover:border-[#CD0B20]'
              }`}
            >
              <Layers className="w-[18px] h-[18px]" aria-hidden="true" />
            </span>
            <span
              className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full ${
                tingkatFilter === 'ALL'
                  ? 'bg-[#CD0B20] text-white shadow-xs'
                  : 'bg-zinc-100 text-zinc-700'
              }`}
            >
              X · XI · XII
            </span>
          </div>
          <div className="relative z-10">
            <p
              className={`font-display text-3xl sm:text-4xl font-extrabold tabular-nums leading-none ${
                tingkatFilter === 'ALL' ? 'text-[#CD0B20]' : 'text-zinc-950'
              }`}
            >
              {summary.totalSiswa.toLocaleString('id-ID')}
            </p>
            <p className="text-xs font-bold uppercase tracking-[0.05em] mt-2 text-zinc-900">
              Seluruh Tingkat
            </p>
            <p className="text-[11px] mt-0.5 tabular-nums text-zinc-500">
              {summary.totalRombel} rombel · L {summary.totalL} · P {summary.totalP}
            </p>
          </div>
        </button>

        {TINGKAT_META.map((tg) => {
          const stat = summary.byTingkat[tg.code] || { rombel: 0, total: 0, l: 0, p: 0 };
          const isSelected = tingkatFilter === tg.code;
          return (
            <button
              key={tg.code}
              type="button"
              onClick={() => {
                setTingkatFilter(isSelected ? 'ALL' : tg.code);
                setKelasFilter('ALL');
              }}
              className={`telkom-interactive-card telkom-sheen group relative overflow-hidden p-4 sm:p-5 text-left rounded-2xl border cursor-pointer flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'bg-gradient-to-br from-white/95 via-white/95 to-rose-50/85 backdrop-blur-md text-zinc-950 border-[#CD0B20] ring-1 ring-[#CD0B20]/15 shadow-[0_14px_30px_-16px_rgba(205,11,32,0.34)]'
                  : 'telkom-glass-card text-zinc-900 border-zinc-200/80 shadow-[0_10px_26px_-18px_rgba(15,23,42,0.14)] hover:border-red-200 hover:shadow-[0_16px_32px_-18px_rgba(205,11,32,0.22)]'
              }`}
            >
              <svg
                className={`pointer-events-none absolute -right-5 -top-5 w-24 h-24 text-[#CD0B20] transition-opacity duration-300 ${
                  isSelected ? 'opacity-[0.13]' : 'opacity-[0.05] group-hover:opacity-[0.11]'
                }`}
                viewBox="0 0 120 120"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="88" cy="32" r="44" stroke="currentColor" strokeWidth="1.75" />
                <circle cx="88" cy="32" r="26" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
              </svg>
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span
                  className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 transition-all duration-200 ${
                    isSelected
                      ? 'bg-gradient-to-br from-[#CD0B20] to-[#B5081B] text-white shadow-[0_8px_18px_-6px_rgba(205,11,32,0.5)]'
                      : 'bg-red-50 text-[#CD0B20] border border-red-100 group-hover:bg-[#CD0B20] group-hover:text-white group-hover:border-[#CD0B20]'
                  }`}
                >
                  <GraduationCap className="w-[18px] h-[18px]" aria-hidden="true" />
                </span>
                <span
                  className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full ${
                    isSelected
                      ? 'bg-[#CD0B20] text-white shadow-xs'
                      : 'bg-red-50 text-[#CD0B20]'
                  }`}
                >
                  {stat.rombel} Rombel
                </span>
              </div>
              <div className="relative z-10">
                <p
                  className={`font-display text-3xl sm:text-4xl font-extrabold tabular-nums leading-none ${
                    isSelected ? 'text-[#CD0B20]' : 'text-zinc-950'
                  }`}
                >
                  {stat.total.toLocaleString('id-ID')}
                </p>
                <p className="text-xs font-bold uppercase tracking-[0.05em] mt-2 text-zinc-900">
                  {tg.label}
                </p>
                <p className="text-[11px] mt-0.5 tabular-nums text-zinc-500">
                  Laki-laki {stat.l} · Perempuan {stat.p}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Panel Utama Daftar Siswa & Rekap Rombel */}
      <div className="telkom-glass-card border border-zinc-200/80 rounded-2xl shadow-[0_14px_34px_-20px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Header Mode Switcher + Filter Tingkat */}
        <div className="px-5 pt-4 pb-3 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/50">
          <div className="inline-flex items-center p-1 bg-zinc-200/70 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveMode('individu')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeMode === 'individu'
                  ? 'bg-white text-zinc-950 shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <GraduationCap className="w-4 h-4 text-[#CD0B20]" />
              <span>Daftar Siswa Resmi</span>
              <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-red-50 text-[#CD0B20] tabular-nums">
                {individuList.length.toLocaleString('id-ID')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('rombel')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                activeMode === 'rombel'
                  ? 'bg-white text-zinc-950 shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Layers className="w-4 h-4 text-zinc-500" />
              <span>Rekap Rombel ({summary.totalRombel} Kelas)</span>
            </button>
          </div>

          <div className="inline-flex items-center p-1 bg-zinc-100 rounded-xl">
            {[
              { id: 'ALL', label: 'Semua' },
              { id: 'X', label: 'Kelas X' },
              { id: 'XI', label: 'Kelas XI' },
              { id: 'XII', label: 'Kelas XII' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setTingkatFilter(tab.id);
                  setKelasFilter('ALL');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  tingkatFilter === tab.id
                    ? 'bg-[#CD0B20] text-white shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Toolbar Pencarian, Jurusan & Kelas */}
        <div className="p-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0 sm:max-w-md">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeMode === 'individu'
                    ? 'Cari nama lengkap siswa, NIS, atau kelas...'
                    : 'Cari rombel atau nama wali kelas...'
                }
                aria-label="Cari data siswa"
                className="w-full h-10 pl-10 pr-3.5 text-sm bg-zinc-50/70 border border-zinc-200 rounded-xl focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
              />
            </div>

            <div className="relative">
              <select
                value={programFilter}
                onChange={(e) => setProgramFilter(e.target.value)}
                aria-label="Filter Jurusan"
                className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Jurusan</option>
                <option value="PPLG">PPLG</option>
                <option value="TJKT">TJKT</option>
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={kelasFilter}
                onChange={(e) => setKelasFilter(e.target.value)}
                aria-label="Filter Kelas / Rombel"
                className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Kelas ({availableKelasOptions.length})</option>
                {availableKelasOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-zinc-500">
            <span className="tabular-nums font-medium">
              {activeMode === 'individu'
                ? `${filteredIndividuList.length.toLocaleString('id-ID')} siswa ditemukan`
                : `${filteredRombelList.length} rombel`}
            </span>
            {(tingkatFilter !== 'ALL' || programFilter !== 'ALL' || kelasFilter !== 'ALL' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setTingkatFilter('ALL');
                  setProgramFilter('ALL');
                  setKelasFilter('ALL');
                  setSearchQuery('');
                }}
                className="font-semibold text-[#CD0B20] hover:underline"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Catatan Jujur untuk NIS Kelas XII yang terpotong format Excel 5,41E+08 */}
        {showBlankNisHint && (
          <div className="px-5 py-3 bg-amber-50/70 border-b border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <p className="leading-relaxed">
              <strong>Info NIS Kelas XII:</strong> Nama &amp; L/P 350 siswa Kelas XII sudah sesuai daftar resmi. Karena kolom NIS Kelas XII di lampiran Excel tampil sebagai <span className="font-mono">5,41E+08</span>, angka NIS tidak dikarang—{canCrud ? 'Petugas Administrasi dapat melengkapinya langsung per siswa atau via tombol Impor NIS CSV.' : 'Petugas Administrasi dapat melengkapinya agar akurat 100%.'}
            </p>
          </div>
        )}

        {/* ==================== MODE 1: DAFTAR SISWA RESMI ==================== */}
        {activeMode === 'individu' ? (
          <div>
            {/* Tampilan Kartu Native Mobile (< md) */}
            <div className="md:hidden divide-y divide-zinc-100">
              {paginatedIndividu.length === 0 ? (
                <div className="py-12 px-5 text-center text-xs text-zinc-500">
                  Tidak ada siswa yang cocok dengan pencarian atau filter.
                </div>
              ) : (
                paginatedIndividu.map((s) => {
                  const hasNis = Boolean(String(s.nis || '').trim());
                  return (
                    <article key={`m-${s.id}`} className="p-4 flex items-start justify-between gap-3 bg-white">
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-bold text-zinc-950 leading-snug">{s.nama}</p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-mono font-semibold text-zinc-700">
                            NIS {hasNis ? s.nis : '—'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 font-semibold">
                            {s.kelas}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded border font-semibold ${
                              s.kode_program === 'PPLG'
                                ? 'bg-red-50 text-[#CD0B20] border-red-200'
                                : 'bg-sky-50 text-sky-700 border-sky-200'
                            }`}
                          >
                            {s.kode_program}
                          </span>
                          <span className="font-mono font-bold text-zinc-500">{s.jk}</span>
                        </div>
                      </div>

                      {canCrud && (
                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEditSiswa(s)}
                            aria-label={`Edit ${s.nama}`}
                            className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-700 active:scale-95 inline-flex items-center justify-center"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteSiswaTarget(s)}
                            aria-label={`Hapus ${s.nama}`}
                            className="w-8 h-8 rounded-lg bg-red-50 text-[#CD0B20] active:scale-95 inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50/90 border-b border-zinc-200/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <th className="py-3.5 px-4 w-14">No</th>
                    <th className="py-3.5 px-4">Nomor Induk (NIS)</th>
                    <th className="py-3.5 px-4">Nama Peserta Didik</th>
                    <th className="py-3.5 px-4">Kelas / Rombel</th>
                    <th className="py-3.5 px-4">Jurusan</th>
                    <th className="py-3.5 px-4 text-center">L/P</th>
                    <th className="py-3.5 px-4">Status</th>
                    {canCrud && <th className="py-3.5 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {paginatedIndividu.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canCrud ? 8 : 7}
                        className="py-12 px-6 text-center text-sm text-zinc-500"
                      >
                        Tidak ada siswa yang cocok dengan pencarian atau filter.
                      </td>
                    </tr>
                  ) : (
                    paginatedIndividu.map((s, idx) => {
                      const rowNum = (safePage - 1) * PAGE_SIZE + idx + 1;
                      const hasNis = Boolean(String(s.nis || '').trim());
                      return (
                        <tr key={s.id} className="hover:bg-zinc-50/80 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs text-zinc-400 tabular-nums">
                            {rowNum}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                            {hasNis ? (
                              <span className="font-semibold text-zinc-900">{s.nis}</span>
                            ) : canCrud ? (
                              <button
                                type="button"
                                onClick={() => handleOpenEditSiswa(s)}
                                className="text-amber-700 hover:text-[#CD0B20] underline decoration-dotted font-medium"
                              >
                                Lengkapi NIS
                              </button>
                            ) : (
                              <span className="text-zinc-400 italic">Menunggu NIS</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-semibold text-zinc-900">
                            {s.nama}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-zinc-100 text-zinc-800">
                              {s.kelas}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${
                                s.kode_program === 'PPLG'
                                  ? 'bg-red-50 text-[#CD0B20] border-red-200'
                                  : 'bg-sky-50 text-sky-700 border-sky-200'
                              }`}
                            >
                              {s.kode_program}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-xs font-bold text-zinc-700">
                            {s.jk}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {s.status || 'Aktif'}
                            </span>
                          </td>
                          {canCrud && (
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditSiswa(s)}
                                  title={`Edit ${s.nama}`}
                                  className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteSiswaTarget(s)}
                                  title={`Hapus ${s.nama}`}
                                  className="w-8 h-8 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Paginasi Ringkas */}
            {filteredIndividuList.length > PAGE_SIZE && (
              <div className="px-5 py-3.5 border-t border-zinc-200/80 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-600">
                <span className="tabular-nums">
                  Menampilkan {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredIndividuList.length)} dari{' '}
                  {filteredIndividuList.length.toLocaleString('id-ID')} siswa
                </span>

                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="h-8 px-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 disabled:opacity-40 inline-flex items-center gap-1 font-medium"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Sebelumnya</span>
                  </button>
                  <span className="px-2.5 font-mono font-semibold text-zinc-800 tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="h-8 px-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 disabled:opacity-40 inline-flex items-center gap-1 font-medium"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ==================== MODE 2: REKAP ROMBONGAN BELAJAR ==================== */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50/90 border-b border-zinc-200/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <th className="py-3.5 px-4 w-14">No</th>
                  <th className="py-3.5 px-4">Rombel / Kelas</th>
                  <th className="py-3.5 px-4">Tingkat</th>
                  <th className="py-3.5 px-4">Program Keahlian</th>
                  <th className="py-3.5 px-4">Wali Kelas</th>
                  <th className="py-3.5 px-4 text-right">L</th>
                  <th className="py-3.5 px-4 text-right">P</th>
                  <th className="py-3.5 px-4 text-right">Total</th>
                  {canCrud && <th className="py-3.5 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {filteredRombelList.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canCrud ? 9 : 8}
                      className="py-12 px-6 text-center text-sm text-zinc-500"
                    >
                      Tidak ada rombongan belajar yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredRombelList.map((item, idx) => {
                    const rombelName = getRombelName(item);
                    const progCode = getRombelProgramCode(item);
                    const l = Number(item.jumlah_l) || 0;
                    const p = Number(item.jumlah_p) || 0;
                    const tot = l + p;
                    return (
                      <tr key={item.id} className="hover:bg-zinc-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs text-zinc-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMode('individu');
                              setTingkatFilter(item.tingkat || 'ALL');
                              setKelasFilter(rombelName);
                            }}
                            className="font-display font-bold text-zinc-950 hover:text-[#CD0B20] transition-colors text-left"
                            title={`Lihat daftar siswa ${rombelName}`}
                          >
                            {rombelName}
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-zinc-100 text-zinc-700">
                            Kelas {item.tingkat}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${
                                progCode === 'PPLG'
                                  ? 'bg-red-50 text-[#CD0B20] border-red-200'
                                  : 'bg-sky-50 text-sky-700 border-sky-200'
                              }`}
                            >
                              {progCode}
                            </span>
                            <span className="text-xs text-zinc-600 hidden md:inline truncate max-w-[260px]">
                              {getRombelProgramLabel(item)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-800 font-medium">
                          {item.wali_kelas || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs text-zinc-600 tabular-nums">
                          {l}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs text-zinc-600 tabular-nums">
                          {p}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-sm font-bold text-zinc-950 tabular-nums">
                          {tot}
                        </td>
                        {canCrud && (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEditRombel(item)}
                                title={`Edit ${rombelName}`}
                                className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                title={`Hapus ${rombelName}`}
                                className="w-8 h-8 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ==================== MODAL TAMBAH / EDIT SISWA (PETUGAS ADMINISTRASI) ==================== */}
      {canCrud && siswaModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-siswa-individu-title"
          className="fixed inset-0 z-50 bg-zinc-950/70 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 text-[#CD0B20] flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="modal-siswa-individu-title" className="font-display text-base font-bold text-zinc-950">
                    {editingSiswa ? `Edit Data Siswa` : 'Tambah Peserta Didik Baru'}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Perubahan langsung tersinkron ke seluruh Guru, Kepala Sekolah &amp; Petugas Administrasi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSiswaModalOpen(false)}
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSiswa} className="p-6 space-y-4">
              {siswaFormError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#CD0B20]">
                  {siswaFormError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Tingkat <span className="text-[#CD0B20]">*</span>
                  </label>
                  <select
                    value={siswaForm.tingkat}
                    onChange={(e) => {
                      const nextTingkat = e.target.value;
                      const firstRombel = rombelOptionsByTingkat[nextTingkat]?.[0] || `${nextTingkat} PPLG 1`;
                      setSiswaForm((prev) => ({
                        ...prev,
                        tingkat: nextTingkat,
                        kelas: firstRombel,
                        kode_program: firstRombel.includes('TJKT') ? 'TJKT' : 'PPLG',
                      }));
                    }}
                    className="w-full h-10 px-3 text-sm font-semibold bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    <option value="X">Kelas 10 (X)</option>
                    <option value="XI">Kelas 11 (XI)</option>
                    <option value="XII">Kelas 12 (XII)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Kelas / Rombel <span className="text-[#CD0B20]">*</span>
                  </label>
                  <select
                    value={siswaForm.kelas}
                    onChange={(e) => {
                      const k = e.target.value;
                      setSiswaForm((prev) => ({
                        ...prev,
                        kelas: k,
                        kode_program: k.toUpperCase().includes('TJKT') ? 'TJKT' : 'PPLG',
                      }));
                    }}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    {(rombelOptionsByTingkat[siswaForm.tingkat] || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Nomor Induk (NIS)
                  </label>
                  <input
                    type="text"
                    value={siswaForm.nis}
                    onChange={(e) => setSiswaForm((prev) => ({ ...prev, nis: e.target.value }))}
                    placeholder="Contoh: 541261004"
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Jenis Kelamin <span className="text-[#CD0B20]">*</span>
                  </label>
                  <select
                    value={siswaForm.jk}
                    onChange={(e) => setSiswaForm((prev) => ({ ...prev, jk: e.target.value }))}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Nama Lengkap Siswa <span className="text-[#CD0B20]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={siswaForm.nama}
                  onChange={(e) => setSiswaForm((prev) => ({ ...prev, nama: e.target.value }))}
                  placeholder="Nama lengkap sesuai daftar resmi"
                  className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={siswaForm.status}
                    onChange={(e) => setSiswaForm((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="PKL / Prakerin">PKL / Prakerin</option>
                    <option value="Mutasi / Pindah">Mutasi / Pindah</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    NISN (Opsional)
                  </label>
                  <input
                    type="text"
                    value={siswaForm.nisn}
                    onChange={(e) => setSiswaForm((prev) => ({ ...prev, nisn: e.target.value }))}
                    placeholder="Opsional"
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSiswaModalOpen(false)}
                  className="h-10 px-4 text-sm font-semibold text-zinc-600 hover:bg-zinc-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={siswaSubmitting}
                  className="h-10 px-5 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl disabled:opacity-60"
                >
                  {siswaSubmitting ? 'Menyimpan...' : editingSiswa ? 'Simpan Perubahan' : 'Simpan Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL KONFIRMASI HAPUS SISWA ==================== */}
      {canCrud && deleteSiswaTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-zinc-950/70 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-zinc-950">Hapus Data Siswa?</h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Anda akan menghapus <strong>{deleteSiswaTarget.nama}</strong> ({deleteSiswaTarget.kelas}) dari direktori siswa sekolah.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteSiswaTarget(null)}
                className="h-9 px-4 text-sm font-medium text-zinc-600 hover:bg-zinc-100 rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={siswaSubmitting}
                onClick={handleConfirmDeleteSiswa}
                className="h-9 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg disabled:opacity-60"
              >
                {siswaSubmitting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL TAMBAH / EDIT ROMBEL (PETUGAS ADMINISTRASI) ==================== */}
      {canCrud && modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-zinc-950/70 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-zinc-950">
                {editingItem ? `Edit Rombel ${getRombelName(editingItem)}` : 'Tambah Rombongan Belajar'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRombel} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#CD0B20]">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Tingkat</label>
                  <select
                    value={formData.tingkat}
                    onChange={(e) => setFormData((prev) => ({ ...prev, tingkat: e.target.value }))}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl outline-none"
                  >
                    <option value="X">Kelas X</option>
                    <option value="XI">Kelas XI</option>
                    <option value="XII">Kelas XII</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Program Keahlian</label>
                  <select
                    value={formData.kode_program}
                    onChange={(e) => setFormData((prev) => ({ ...prev, kode_program: e.target.value }))}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl outline-none"
                  >
                    <option value="PPLG">PPLG</option>
                    <option value="TJKT">TJKT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Nama Rombel</label>
                <input
                  type="text"
                  required
                  value={formData.nama_rombel}
                  onChange={(e) => setFormData((prev) => ({ ...prev, nama_rombel: e.target.value }))}
                  placeholder="Contoh: X PPLG 1"
                  className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Wali Kelas</label>
                <input
                  type="text"
                  required
                  value={formData.wali_kelas}
                  onChange={(e) => setFormData((prev) => ({ ...prev, wali_kelas: e.target.value }))}
                  placeholder="Nama lengkap wali kelas"
                  className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Jumlah Laki-laki (L)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.jumlah_l}
                    onChange={(e) => setFormData((prev) => ({ ...prev, jumlah_l: e.target.value }))}
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Jumlah Perempuan (P)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.jumlah_p}
                    onChange={(e) => setFormData((prev) => ({ ...prev, jumlah_p: e.target.value }))}
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 text-sm font-semibold text-zinc-600 hover:bg-zinc-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 px-5 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Rombel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL KONFIRMASI HAPUS ROMBEL ==================== */}
      {canCrud && deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-zinc-950/70 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-zinc-950">Hapus Rombel?</h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Anda akan menghapus rombel <strong>{getRombelName(deleteTarget)}</strong> dari rekapitulasi sekolah.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-4 text-sm font-medium text-zinc-600 hover:bg-zinc-100 rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDeleteRombel}
                className="h-9 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg disabled:opacity-60"
              >
                {submitting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL UPLOAD DATA SISWA MASSAL (CSV / EXCEL) ==================== */}
      {canCrud && uploadModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-upload-siswa-title"
          onClick={() => !uploadingSiswa && setUploadModalOpen(false)}
          className="fixed inset-0 z-50 bg-zinc-950/65 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-[#CD0B20] flex items-center justify-center shrink-0">
                  <FileUp className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 id="modal-upload-siswa-title" className="font-display text-base sm:text-lg font-bold text-zinc-950">
                    Upload Data Peserta Didik (CSV / Excel)
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Cocok untuk ganti peserta didik tahun ajaran baru, tambah siswa massal, atau lengkapi NIS.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={uploadingSiswa}
                onClick={() => setUploadModalOpen(false)}
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-5">
              {/* Pilihan Mode Upload */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-zinc-800">1. Pilih Mode Pembaruan Data</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'replace',
                      title: 'Ganti Semua (TA Baru)',
                      desc: 'Ganti seluruh siswa & rombel untuk tahun ajaran baru',
                      Icon: RefreshCw,
                    },
                    {
                      id: 'merge',
                      title: 'Tambah & Update',
                      desc: 'Tambah siswa baru & update yang sudah ada',
                      Icon: UserPlus,
                    },
                    {
                      id: 'nis-only',
                      title: 'Lengkapi NIS Saja',
                      desc: 'Hanya isi/update kolom NIS siswa terdaftar',
                      Icon: CheckCircle2,
                    },
                  ].map((opt) => {
                    const active = uploadMode === opt.id;
                    const OptIcon = opt.Icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setUploadMode(opt.id)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-red-50/70 border-[#CD0B20] ring-1 ring-[#CD0B20]/20'
                            : 'bg-white border-zinc-200 hover:border-zinc-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <OptIcon
                            className={`w-4 h-4 shrink-0 ${active ? 'text-[#CD0B20]' : 'text-zinc-400'}`}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-bold text-zinc-900">{opt.title}</span>
                        </div>
                        <p className="text-[11px] text-zinc-500 mt-1 leading-snug">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tahun Pelajaran + Unduh Template */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                {uploadMode !== 'nis-only' && (
                  <div>
                    <label
                      htmlFor="upload-tp-input"
                      className="block text-xs font-bold text-zinc-800 mb-1.5"
                    >
                      Tahun Pelajaran
                    </label>
                    <input
                      id="upload-tp-input"
                      type="text"
                      value={uploadTahunPelajaran}
                      onChange={(e) => setUploadTahunPelajaran(e.target.value)}
                      placeholder="Contoh: 2027/2028"
                      className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                )}

                <div className={uploadMode === 'nis-only' ? 'sm:col-span-2' : ''}>
                  <button
                    type="button"
                    onClick={handleDownloadUploadTemplate}
                    className="w-full h-10 px-3.5 inline-flex items-center justify-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Unduh Template CSV Resmi</span>
                  </button>
                </div>
              </div>

              {/* Dropzone File CSV */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-zinc-800">2. Pilih File Data Siswa (.CSV dari Excel)</p>
                <input
                  ref={csvImportInputRef}
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv"
                  onChange={handleUploadFileChange}
                  className="hidden"
                />
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) await processUploadFile(file);
                  }}
                  onClick={() => csvImportInputRef.current?.click()}
                  className={`p-6 rounded-2xl border-2 border-dashed text-center cursor-pointer transition-all ${
                    dragActive
                      ? 'border-[#CD0B20] bg-red-50/50'
                      : 'border-zinc-300 hover:border-[#CD0B20] hover:bg-zinc-50/70'
                  }`}
                >
                  <div className="w-11 h-11 rounded-2xl bg-zinc-100 text-zinc-600 flex items-center justify-center mx-auto mb-2.5">
                    <Upload className="w-5 h-5 text-[#CD0B20]" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold text-zinc-900">
                    {uploadFileName ? uploadFileName : 'Klik untuk pilih file CSV atau seret ke sini'}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Mendukung pemisah koma (,) maupun titik koma (;) dari Excel · Kolom: NIS, Nama, Kelas, L/P, Jurusan
                  </p>
                </div>
              </div>

              {uploadError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#CD0B20] flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{uploadError}</span>
                </div>
              )}

              {/* Ringkasan Pratinjau File */}
              {uploadPreview && (
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      <span>
                        {uploadPreview.rows.length.toLocaleString('id-ID')} siswa siap diproses ·{' '}
                        {uploadPreview.rombelCount} rombel terdeteksi
                      </span>
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono font-semibold">
                      <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200">
                        X: {uploadPreview.countsByTingkat.X}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                        XI: {uploadPreview.countsByTingkat.XI}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                        XII: {uploadPreview.countsByTingkat.XII}
                      </span>
                    </div>
                  </div>

                  {uploadPreview.sciNisWarnings > 0 && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      Perhatian: {uploadPreview.sciNisWarnings} baris memiliki NIS berformat ilmiah Excel (seperti 5,41E+08) dan dikosongkan otomatis agar tidak salah. Format kolom NIS sebagai Text di Excel sebelum simpan CSV.
                    </p>
                  )}

                  {uploadMode === 'replace' && (
                    <p className="text-[11px] text-[#CD0B20] bg-red-50 border border-red-200/80 rounded-lg px-3 py-2 font-medium">
                      Mode Ganti Semua aktif: seluruh {individuList.length.toLocaleString('id-ID')} data siswa lama akan diganti dengan {uploadPreview.rows.length.toLocaleString('id-ID')} data baru ini, dan Rekap Rombel otomatis diperbarui.
                    </p>
                  )}

                  <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] uppercase tracking-wider text-zinc-500">
                          <th className="py-2 px-3">NIS</th>
                          <th className="py-2 px-3">Nama Peserta Didik</th>
                          <th className="py-2 px-3">Kelas</th>
                          <th className="py-2 px-3">L/P</th>
                          <th className="py-2 px-3">Jurusan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {uploadPreview.rows.slice(0, 6).map((row) => (
                          <tr key={row.id}>
                            <td className="py-2 px-3 font-mono text-zinc-700">{row.nis || '—'}</td>
                            <td className="py-2 px-3 font-semibold text-zinc-900">{row.nama}</td>
                            <td className="py-2 px-3">{row.kelas}</td>
                            <td className="py-2 px-3 font-mono">{row.jk}</td>
                            <td className="py-2 px-3">{row.kode_program}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {uploadPreview.rows.length > 6 && (
                      <p className="px-3 py-1.5 text-[11px] text-zinc-400 bg-zinc-50/70 border-t border-zinc-100">
                        + {(uploadPreview.rows.length - 6).toLocaleString('id-ID')} siswa lainnya...
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-zinc-200 bg-zinc-50/60 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={uploadingSiswa}
                onClick={() => setUploadModalOpen(false)}
                className="h-10 px-4 text-xs sm:text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={uploadingSiswa || !uploadPreview?.rows?.length}
                onClick={handleConfirmUploadSiswa}
                className="inline-flex items-center gap-2 h-10 px-5 text-xs sm:text-sm font-semibold text-white bg-gradient-to-b from-[#DC142A] to-[#BD091D] hover:from-[#C81024] hover:to-[#A40818] rounded-xl shadow-sm shadow-[#CD0B20]/25 transition-all disabled:opacity-50"
              >
                {uploadingSiswa ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Menyimpan ke Cloud...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>Upload &amp; Simpan ke Cloud</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
