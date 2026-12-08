import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Download,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { downloadCsvFile } from '../utils/exportAndPrint';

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
  { code: 'X', label: 'Kelas 10 (Tingkat X)', shortLabel: 'Kelas 10', angka: '10' },
  { code: 'XI', label: 'Kelas 11 (Tingkat XI)', shortLabel: 'Kelas 11', angka: '11' },
  { code: 'XII', label: 'Kelas 12 (Tingkat XII)', shortLabel: 'Kelas 12', angka: '12' },
];

const INDIVIDU_STORAGE_KEY = 'smktelkom_data_siswa_individu_v1';

const INITIAL_SISWA_INDIVIDU = [
  // KELAS 10 (Tingkat X)
  {
    id: 'siswa-10-01',
    nis: '541261001',
    nisn: '0104521801',
    nama: 'Aditya Pratama Wijaya',
    jk: 'L',
    tingkat: 'X',
    kelas: 'X PPLG 1',
    kode_program: 'PPLG',
    no_hp: '0812-3401-1001',
    status: 'Aktif',
  },
  {
    id: 'siswa-10-02',
    nis: '541261002',
    nisn: '0104521802',
    nama: 'Nabila Putri Maharani',
    jk: 'P',
    tingkat: 'X',
    kelas: 'X PPLG 2',
    kode_program: 'PPLG',
    no_hp: '0812-3401-1002',
    status: 'Aktif',
  },
  {
    id: 'siswa-10-03',
    nis: '541261003',
    nisn: '0104521803',
    nama: 'Bagas Satrio Nugroho',
    jk: 'L',
    tingkat: 'X',
    kelas: 'X TJKT 1',
    kode_program: 'TJKT',
    no_hp: '0812-3401-1003',
    status: 'Aktif',
  },
  {
    id: 'siswa-10-04',
    nis: '541261004',
    nisn: '0104521804',
    nama: 'Keysha Aurelia Zahra',
    jk: 'P',
    tingkat: 'X',
    kelas: 'X TJKT 3',
    kode_program: 'TJKT',
    no_hp: '0812-3401-1004',
    status: 'Aktif',
  },
  // KELAS 11 (Tingkat XI)
  {
    id: 'siswa-11-01',
    nis: '541251011',
    nisn: '0091409042',
    nama: 'Rafi Azhar Rahmat',
    jk: 'L',
    tingkat: 'XI',
    kelas: 'XI PPLG 3',
    kode_program: 'PPLG',
    no_hp: '0813-2811-1101',
    status: 'Aktif',
  },
  {
    id: 'siswa-11-02',
    nis: '541251012',
    nisn: '0091409055',
    nama: 'Alya Zahra Ramadhani',
    jk: 'P',
    tingkat: 'XI',
    kelas: 'XI PPLG 1',
    kode_program: 'PPLG',
    no_hp: '0813-2811-1102',
    status: 'Aktif',
  },
  {
    id: 'siswa-11-03',
    nis: '541251013',
    nisn: '0091409078',
    nama: 'Dimas Arya Saputra',
    jk: 'L',
    tingkat: 'XI',
    kelas: 'XI TJKT 2',
    kode_program: 'TJKT',
    no_hp: '0813-2811-1103',
    status: 'Aktif',
  },
  {
    id: 'siswa-11-04',
    nis: '541251014',
    nisn: '0091409091',
    nama: 'Salma Khairunnisa',
    jk: 'P',
    tingkat: 'XI',
    kelas: 'XI TJKT 4',
    kode_program: 'TJKT',
    no_hp: '0813-2811-1104',
    status: 'Aktif',
  },
  // KELAS 12 (Tingkat XII)
  {
    id: 'siswa-12-01',
    nis: '541241021',
    nisn: '0082314011',
    nama: 'Fajar Siddiq Alfarizi',
    jk: 'L',
    tingkat: 'XII',
    kelas: 'XII PPLG 1',
    kode_program: 'PPLG',
    no_hp: '0815-4200-1201',
    status: 'PKL / Prakerin',
  },
  {
    id: 'siswa-12-02',
    nis: '541241022',
    nisn: '0082314029',
    nama: 'Nadine Salsabila Putri',
    jk: 'P',
    tingkat: 'XII',
    kelas: 'XII PPLG 4',
    kode_program: 'PPLG',
    no_hp: '0815-4200-1202',
    status: 'Aktif',
  },
  {
    id: 'siswa-12-03',
    nis: '541241023',
    nisn: '0082314044',
    nama: 'Rizky Maulana Hakim',
    jk: 'L',
    tingkat: 'XII',
    kelas: 'XII TJKT 1',
    kode_program: 'TJKT',
    no_hp: '0815-4200-1203',
    status: 'PKL / Prakerin',
  },
  {
    id: 'siswa-12-04',
    nis: '541241024',
    nisn: '0082314067',
    nama: 'Citra Kirana Pramesti',
    jk: 'P',
    tingkat: 'XII',
    kelas: 'XII TJKT 5',
    kode_program: 'TJKT',
    no_hp: '0815-4200-1204',
    status: 'Aktif',
  },
];

function readIndividuList() {
  if (typeof window === 'undefined') return INITIAL_SISWA_INDIVIDU;
  try {
    const raw = window.localStorage.getItem(INDIVIDU_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(
        INDIVIDU_STORAGE_KEY,
        JSON.stringify(INITIAL_SISWA_INDIVIDU)
      );
      return INITIAL_SISWA_INDIVIDU;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : INITIAL_SISWA_INDIVIDU;
  } catch {
    return INITIAL_SISWA_INDIVIDU;
  }
}

function writeIndividuList(list) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INDIVIDU_STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('Gagal menyimpan data siswa individu ke localStorage:', err);
  }
}

export default function DataSiswaView({
  siswaList = [],
  onCreateRombel,
  onUpdateRombel,
  onDeleteRombel,
  onNavigateDashboard,
  canCrud = false,
  showToast,
}) {
  // 'individu' (Data Siswa Per Tingkat Kelas 10, 11, 12) | 'rombel' (Rekap Rombongan Belajar)
  const [activeMode, setActiveMode] = useState('individu');
  const [tingkatFilter, setTingkatFilter] = useState('ALL'); // 'ALL' | 'X' | 'XI' | 'XII'
  const [programFilter, setProgramFilter] = useState('ALL'); // 'ALL' | 'PPLG' | 'TJKT'
  const [searchQuery, setSearchQuery] = useState('');

  // State Data Siswa Individu per Tingkat (Kelas 10, 11, 12)
  const [individuList, setIndividuList] = useState(() => readIndividuList());
  const [siswaModalOpen, setSiswaModalOpen] = useState(false);
  const [editingSiswa, setEditingSiswa] = useState(null);
  const [deleteSiswaTarget, setDeleteSiswaTarget] = useState(null);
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

  // State Modal Rombel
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

  useEffect(() => {
    setIndividuList(readIndividuList());
  }, []);

  const summary = useMemo(() => {
    let totalL = 0;
    let totalP = 0;
    let totalSiswa = 0;
    const byTingkat = {
      X: { rombel: 0, l: 0, p: 0, total: 0, individu: 0 },
      XI: { rombel: 0, l: 0, p: 0, total: 0, individu: 0 },
      XII: { rombel: 0, l: 0, p: 0, total: 0, individu: 0 },
    };

    for (const item of siswaList) {
      const l = Number(item.jumlah_l) || 0;
      const p = Number(item.jumlah_p) || 0;
      const tot = l + p;
      totalL += l;
      totalP += p;
      totalSiswa += tot;

      if (byTingkat[item.tingkat]) {
        byTingkat[item.tingkat].rombel += 1;
        byTingkat[item.tingkat].l += l;
        byTingkat[item.tingkat].p += p;
        byTingkat[item.tingkat].total += tot;
      }
    }

    for (const s of individuList) {
      if (byTingkat[s.tingkat]) {
        byTingkat[s.tingkat].individu += 1;
      }
    }

    return {
      totalRombel: siswaList.length,
      totalL,
      totalP,
      totalSiswa,
      totalIndividu: individuList.length,
      byTingkat,
    };
  }, [siswaList, individuList]);

  // Daftar Rombel per Tingkat untuk dropdown form siswa
  const rombelOptionsByTingkat = useMemo(() => {
    const map = { X: [], XI: [], XII: [] };
    for (const r of siswaList) {
      if (map[r.tingkat] && !map[r.tingkat].includes(r.nama_rombel)) {
        map[r.tingkat].push(r.nama_rombel);
      }
    }
    if (map.X.length === 0) map.X = ['X PPLG 1', 'X PPLG 2', 'X TJKT 1', 'X TJKT 2'];
    if (map.XI.length === 0) map.XI = ['XI PPLG 1', 'XI PPLG 2', 'XI TJKT 1', 'XI TJKT 2'];
    if (map.XII.length === 0) map.XII = ['XII PPLG 1', 'XII PPLG 2', 'XII TJKT 1', 'XII TJKT 2'];
    return map;
  }, [siswaList]);

  const filteredIndividuList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return individuList.filter((item) => {
      if (tingkatFilter !== 'ALL' && item.tingkat !== tingkatFilter) return false;
      if (programFilter !== 'ALL' && item.kode_program !== programFilter) return false;
      if (!q) return true;
      return (
        String(item.nama || '').toLowerCase().includes(q) ||
        String(item.nis || '').toLowerCase().includes(q) ||
        String(item.nisn || '').toLowerCase().includes(q) ||
        String(item.kelas || '').toLowerCase().includes(q)
      );
    });
  }, [individuList, tingkatFilter, programFilter, searchQuery]);

  const groupedIndividuByTingkat = useMemo(() => {
    return {
      X: filteredIndividuList.filter((s) => s.tingkat === 'X'),
      XI: filteredIndividuList.filter((s) => s.tingkat === 'XI'),
      XII: filteredIndividuList.filter((s) => s.tingkat === 'XII'),
    };
  }, [filteredIndividuList]);

  const filteredRombelList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return siswaList.filter((item) => {
      if (tingkatFilter !== 'ALL' && item.tingkat !== tingkatFilter) return false;
      if (programFilter !== 'ALL' && item.kode_program !== programFilter) return false;
      if (!q) return true;
      return (
        String(item.nama_rombel || '').toLowerCase().includes(q) ||
        String(item.wali_kelas || '').toLowerCase().includes(q) ||
        String(item.program_keahlian || '').toLowerCase().includes(q)
      );
    });
  }, [siswaList, tingkatFilter, programFilter, searchQuery]);

  // ==================== HANDLERS DATA SISWA INDIVIDU PER TINGKAT (KELAS 10, 11, 12) ====================
  const handleOpenAddSiswa = (defaultTingkat = 'X') => {
    const defaultKelas = rombelOptionsByTingkat[defaultTingkat]?.[0] || `${defaultTingkat} PPLG 1`;
    const inferredProgram = defaultKelas.includes('TJKT') ? 'TJKT' : 'PPLG';
    setEditingSiswa(null);
    setSiswaFormError('');
    setSiswaForm({
      tingkat: defaultTingkat,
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
    setEditingSiswa(siswa);
    setSiswaFormError('');
    setSiswaForm({
      tingkat: siswa.tingkat || 'X',
      kelas: siswa.kelas || 'X PPLG 1',
      nis: siswa.nis || '',
      nisn: siswa.nisn || '',
      nama: siswa.nama || '',
      jk: siswa.jk || 'L',
      kode_program: siswa.kode_program || 'PPLG',
      no_hp: siswa.no_hp || '',
      status: siswa.status || 'Aktif',
    });
    setSiswaModalOpen(true);
  };

  const handleSaveSiswa = (e) => {
    e.preventDefault();
    setSiswaFormError('');
    const cleanNama = String(siswaForm.nama || '').trim();
    const cleanNis = String(siswaForm.nis || '').trim();
    const cleanNisn = String(siswaForm.nisn || '').trim();
    const cleanKelas = String(siswaForm.kelas || '').trim();

    if (cleanNama.length < 2) {
      setSiswaFormError('Nama lengkap siswa wajib diisi (minimal 2 karakter).');
      return;
    }
    if (!cleanNis) {
      setSiswaFormError('Nomor Induk Siswa (NIS) wajib diisi.');
      return;
    }
    if (!cleanKelas) {
      setSiswaFormError('Kelas / Rombel wajib dipilih atau diisi.');
      return;
    }

    const recordPayload = {
      tingkat: siswaForm.tingkat,
      kelas: cleanKelas,
      nis: cleanNis,
      nisn: cleanNisn || '-',
      nama: cleanNama,
      jk: siswaForm.jk === 'P' ? 'P' : 'L',
      kode_program: siswaForm.kode_program === 'TJKT' ? 'TJKT' : 'PPLG',
      no_hp: String(siswaForm.no_hp || '').trim() || '-',
      status: siswaForm.status || 'Aktif',
    };

    let nextList;
    if (editingSiswa) {
      nextList = individuList.map((s) =>
        s.id === editingSiswa.id ? { ...s, ...recordPayload } : s
      );
    } else {
      const newRecord = {
        id: `siswa-${siswaForm.tingkat}-${Date.now()}`,
        ...recordPayload,
      };
      nextList = [newRecord, ...individuList];
    }

    setIndividuList(nextList);
    writeIndividuList(nextList);
    setSiswaModalOpen(false);
    setEditingSiswa(null);
    if (showToast) {
      const labelTingkat =
        siswaForm.tingkat === 'X'
          ? 'Kelas 10'
          : siswaForm.tingkat === 'XI'
          ? 'Kelas 11'
          : 'Kelas 12';
      showToast(
        'success',
        editingSiswa
          ? `Data siswa "${cleanNama}" (${labelTingkat}) berhasil diperbarui.`
          : `Siswa baru "${cleanNama}" berhasil ditambahkan ke ${labelTingkat} (${cleanKelas}).`
      );
    }
  };

  const handleConfirmDeleteSiswa = () => {
    if (!deleteSiswaTarget) return;
    const nextList = individuList.filter((s) => s.id !== deleteSiswaTarget.id);
    setIndividuList(nextList);
    writeIndividuList(nextList);
    if (showToast) {
      showToast('success', `Data siswa "${deleteSiswaTarget.nama}" telah dihapus.`);
    }
    setDeleteSiswaTarget(null);
  };

  const handleExportSiswaCsv = () => {
    const headers = [
      'No',
      'Tingkat Kelas',
      'Rombel / Kelas',
      'NIS',
      'NISN',
      'Nama Lengkap Siswa',
      'L/P',
      'Program Keahlian',
      'No HP',
      'Status',
    ];
    const rows = filteredIndividuList.map((s, idx) => [
      idx + 1,
      s.tingkat === 'X' ? 'Kelas 10 (X)' : s.tingkat === 'XI' ? 'Kelas 11 (XI)' : 'Kelas 12 (XII)',
      s.kelas,
      s.nis,
      s.nisn,
      s.nama,
      s.jk,
      s.kode_program,
      s.no_hp,
      s.status,
    ]);
    const csv =
      '\uFEFF' +
      [
        headers.join(','),
        ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
      ].join('\r\n');
    downloadCsvFile(csv, `Data-Siswa-Per-Tingkat-SMK-Telkom.csv`);
    if (showToast) {
      showToast('success', 'Data siswa per tingkat (Kelas 10, 11, 12) berhasil diunduh (.CSV).');
    }
  };

  // ==================== HANDLERS DATA ROMBEL ====================
  const handleOpenAddRombel = (defaultTingkat = 'X') => {
    setEditingItem(null);
    setFormError('');
    setFormData({
      tingkat: defaultTingkat,
      kode_program: 'PPLG',
      nama_rombel: `${defaultTingkat} PPLG `,
      wali_kelas: '',
      jumlah_l: 18,
      jumlah_p: 17,
      tahun_pelajaran: '2026/2027',
    });
    setModalOpen(true);
  };

  const handleOpenEditRombel = (item) => {
    setEditingItem(item);
    setFormError('');
    setFormData({
      tingkat: item.tingkat || 'X',
      kode_program: item.kode_program || 'PPLG',
      nama_rombel: item.nama_rombel || '',
      wali_kelas: item.wali_kelas || '',
      jumlah_l: Number(item.jumlah_l) || 0,
      jumlah_p: Number(item.jumlah_p) || 0,
      tahun_pelajaran: item.tahun_pelajaran || '2026/2027',
    });
    setModalOpen(true);
  };

  const handleSubmitRombel = async (e) => {
    e.preventDefault();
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
      PROGRAM_OPTIONS.find((item) => item.code === formData.kode_program) ||
      PROGRAM_OPTIONS[0];

    const payload = {
      tingkat: formData.tingkat,
      kode_program: programMeta.code,
      program_keahlian: programMeta.label,
      nama_rombel: cleanNama,
      wali_kelas: cleanWali,
      jumlah_l: l,
      jumlah_p: p,
      total_siswa: l + p,
      tahun_pelajaran: String(formData.tahun_pelajaran || '2026/2027').trim(),
    };

    setSubmitting(true);
    try {
      if (editingItem) {
        await onUpdateRombel(editingItem.id, payload);
      } else {
        await onCreateRombel(payload);
      }
      setModalOpen(false);
      setEditingItem(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeleteRombel = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await onDeleteRombel(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const visibleTingkatMeta =
    tingkatFilter === 'ALL'
      ? TINGKAT_META
      : TINGKAT_META.filter((t) => t.code === tingkatFilter);

  return (
    <div className="space-y-7">
      {/* Header Halaman Identik Dashboard */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="inline-flex items-center gap-1 hover:text-[#CD0B20] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dashboard</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">Data Siswa Per Tingkat (Kelas 10, 11, 12)</span>
          </div>

          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
            Data Siswa Per Tingkat (Kelas 10, 11 &amp; 12)
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Pengisian dan pengelolaan data siswa serta rombongan belajar yang dikelompokkan untuk Kelas 10 (Tingkat X), Kelas 11 (Tingkat XI), dan Kelas 12 (Tingkat XII).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportSiswaCsv}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs sm:text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl transition-colors"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>Export CSV Siswa</span>
          </button>

          {activeMode === 'individu' ? (
            <button
              type="button"
              onClick={() => handleOpenAddSiswa(tingkatFilter === 'ALL' ? 'X' : tingkatFilter)}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Isi Data Siswa Baru</span>
            </button>
          ) : (
            canCrud && (
              <button
                type="button"
                onClick={() => handleOpenAddRombel(tingkatFilter === 'ALL' ? 'X' : tingkatFilter)}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Tambah Rombel</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Strip Ringkasan 4 Kolom Per Tingkat: Total & Kelas 10, Kelas 11, Kelas 12 */}
      <section
        aria-label="Ringkasan Data Siswa Per Tingkat"
        className="bg-white border border-zinc-200/90 rounded-2xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setTingkatFilter('ALL')}
          className={`p-6 text-left transition-colors ${
            tingkatFilter === 'ALL' ? 'bg-red-50/40' : 'hover:bg-zinc-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-zinc-700">Total Seluruh Tingkat</p>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-zinc-100 text-zinc-700">
              10 · 11 · 12
            </span>
          </div>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {summary.totalSiswa.toLocaleString('id-ID')}
          </p>
          <p className="text-xs text-zinc-500 mt-2 tabular-nums">
            {summary.totalRombel} rombel · {summary.totalIndividu} biodata siswa tercatat
          </p>
        </button>

        {TINGKAT_META.map((tg) => {
          const stat = summary.byTingkat[tg.code] || { rombel: 0, total: 0, individu: 0 };
          const isSelected = tingkatFilter === tg.code;
          return (
            <div
              key={tg.code}
              className={`p-6 flex flex-col justify-between transition-colors ${
                isSelected ? 'bg-red-50/40' : 'hover:bg-zinc-50/70'
              }`}
            >
              <div
                onClick={() => setTingkatFilter(isSelected ? 'ALL' : tg.code)}
                className="cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-zinc-900">{tg.label}</p>
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-red-50 text-[#CD0B20] border border-red-200">
                    {stat.rombel} Rombel
                  </span>
                </div>
                <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
                  {stat.total.toLocaleString('id-ID')}
                </p>
                <p className="text-xs text-zinc-500 mt-2 tabular-nums">
                  {stat.individu} siswa terdata di daftar {tg.shortLabel}
                </p>
              </div>

              <div className="pt-3 mt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setTingkatFilter(tg.code)}
                  className="text-xs font-semibold text-zinc-600 hover:text-zinc-950"
                >
                  Lihat {tg.shortLabel}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAddSiswa(tg.code)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#CD0B20] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Isi Siswa {tg.shortLabel}</span>
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Switcher Tab Mode: Data Siswa Per Tingkat (Kelas 10, 11, 12) vs Rekap Rombel */}
      <div className="bg-white border border-zinc-200/90 rounded-2xl overflow-hidden">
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
              <span>Data Siswa Per Tingkat (Kelas 10, 11, 12)</span>
              <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-red-50 text-[#CD0B20]">
                {individuList.length}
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
              <span>Rekap Rombongan Belajar (36 Rombel)</span>
            </button>
          </div>

          {/* Filter Tingkat Kelas 10, 11, 12 */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-zinc-100 rounded-xl">
              {[
                { id: 'ALL', label: 'Semua Tingkat' },
                { id: 'X', label: 'Kelas 10 (X)' },
                { id: 'XI', label: 'Kelas 11 (XI)' },
                { id: 'XII', label: 'Kelas 12 (XII)' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTingkatFilter(tab.id)}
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
        </div>

        {/* Toolbar Pencarian & Filter Jurusan */}
        <div className="p-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[220px] max-w-md">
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
                    ? 'Cari nama siswa, NIS, NISN, atau kelas (mis. X PPLG 1)...'
                    : 'Cari rombel (mis. XI PPLG 2) atau nama wali kelas...'
                }
                aria-label="Cari data siswa"
                className="w-full h-10 pl-10 pr-3.5 text-sm bg-zinc-50/70 border border-zinc-200 rounded-xl focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
              />
            </div>

            <div className="relative">
              <select
                value={programFilter}
                onChange={(e) => setProgramFilter(e.target.value)}
                aria-label="Filter Program Keahlian"
                className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none transition-all cursor-pointer"
              >
                <option value="ALL">Semua Jurusan (PPLG &amp; TJKT)</option>
                <option value="PPLG">PPLG — Pengembangan Perangkat Lunak &amp; Gim</option>
                <option value="TJKT">TJKT — Teknik Jaringan Komputer &amp; Telekomunikasi</option>
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {(tingkatFilter !== 'ALL' || programFilter !== 'ALL' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setTingkatFilter('ALL');
                setProgramFilter('ALL');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-[#CD0B20] hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>

        {/* ==================== MODE 1: DATA SISWA PER TINGKAT (KELAS 10, 11, 12) ==================== */}
        {activeMode === 'individu' ? (
          <div className="p-5 space-y-6">
            {visibleTingkatMeta.map((tg) => {
              const rows = groupedIndividuByTingkat[tg.code] || [];
              return (
                <section
                  key={tg.code}
                  aria-label={`Kelompok ${tg.label}`}
                  className="border border-zinc-200/90 rounded-2xl overflow-hidden bg-white"
                >
                  <div className="px-5 py-3.5 bg-zinc-50 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center justify-center px-3 py-1 rounded-lg bg-[#CD0B20] text-white font-display text-xs font-bold">
                        {tg.shortLabel}
                      </span>
                      <div>
                        <h2 className="font-display text-base font-bold text-zinc-950">
                          Kelompok Data Siswa {tg.label}
                        </h2>
                        <p className="text-xs text-zinc-500">
                          Menampilkan {rows.length} siswa tercatat pada {tg.shortLabel}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenAddSiswa(tg.code)}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold bg-white border border-zinc-200 hover:border-[#CD0B20] hover:text-[#CD0B20] text-zinc-800 transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[#CD0B20]" />
                      <span>+ Tambah Siswa {tg.shortLabel}</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50/50 border-b border-zinc-200/80 text-xs font-semibold text-zinc-500">
                          <th className="py-3 px-4 w-12">No</th>
                          <th className="py-3 px-4">NIS / NISN</th>
                          <th className="py-3 px-4">Nama Lengkap Siswa</th>
                          <th className="py-3 px-4">Kelas / Rombel</th>
                          <th className="py-3 px-4">Program Keahlian</th>
                          <th className="py-3 px-4 text-center">L/P</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 text-sm">
                        {rows.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-8 px-4 text-center text-xs text-zinc-500">
                              Belum ada data siswa pada {tg.label} yang sesuai filter. Klik{' '}
                              <button
                                type="button"
                                onClick={() => handleOpenAddSiswa(tg.code)}
                                className="font-semibold text-[#CD0B20] hover:underline"
                              >
                                + Tambah Siswa {tg.shortLabel}
                              </button>{' '}
                              untuk mengisi data.
                            </td>
                          </tr>
                        ) : (
                          rows.map((s, idx) => (
                            <tr key={s.id} className="hover:bg-zinc-50/80 transition-colors">
                              <td className="py-3 px-4 font-mono text-xs text-zinc-400 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-zinc-800 whitespace-nowrap">
                                <span className="font-semibold">{s.nis}</span>
                                <span className="text-zinc-400"> / {s.nisn || '-'}</span>
                              </td>
                              <td className="py-3 px-4 font-semibold text-zinc-900">
                                {s.nama}
                                {s.no_hp && s.no_hp !== '-' && (
                                  <p className="text-[11px] font-normal text-zinc-400 font-mono">
                                    HP: {s.no_hp}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-zinc-100 text-zinc-800">
                                  {s.kelas}
                                </span>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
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
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  {s.status || 'Aktif'}
                                </span>
                              </td>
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
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          /* ==================== MODE 2: REKAP ROMBONGAN BELAJAR (KELAS 10, 11, 12) ==================== */
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50/80 border-b border-zinc-200/80 text-xs font-semibold text-zinc-500">
                    <th className="py-3.5 px-4 w-14">No</th>
                    <th className="py-3.5 px-4">Rombel / Kelas</th>
                    <th className="py-3.5 px-4">Tingkat</th>
                    <th className="py-3.5 px-4">Program Keahlian</th>
                    <th className="py-3.5 px-4">Wali Kelas</th>
                    <th className="py-3.5 px-4 text-right">L</th>
                    <th className="py-3.5 px-4 text-right">P</th>
                    <th className="py-3.5 px-4 text-right">Total Siswa</th>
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
                      const l = Number(item.jumlah_l) || 0;
                      const p = Number(item.jumlah_p) || 0;
                      const tot = l + p;
                      const tingkatLabel =
                        item.tingkat === 'X'
                          ? 'Kelas 10 (X)'
                          : item.tingkat === 'XI'
                          ? 'Kelas 11 (XI)'
                          : 'Kelas 12 (XII)';
                      return (
                        <tr key={item.id} className="hover:bg-zinc-50/80 transition-colors">
                          <td className="py-3.5 px-4 font-mono text-xs text-zinc-400 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-display font-bold text-zinc-950">
                              {item.nama_rombel}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-zinc-100 text-zinc-700">
                              {tingkatLabel}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${
                                  item.kode_program === 'PPLG'
                                    ? 'bg-red-50 text-[#CD0B20] border-red-200'
                                    : 'bg-sky-50 text-sky-700 border-sky-200'
                                }`}
                              >
                                {item.kode_program}
                              </span>
                              <span className="text-xs text-zinc-600 hidden md:inline truncate max-w-[260px]">
                                {item.program_keahlian}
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
                                  title={`Edit ${item.nama_rombel}`}
                                  className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  title={`Hapus ${item.nama_rombel}`}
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
          </div>
        )}
      </div>

      {/* ==================== MODAL PENGISIAN DATA SISWA PER TINGKAT (KELAS 10, 11, 12) ==================== */}
      {siswaModalOpen && (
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
                  <h2
                    id="modal-siswa-individu-title"
                    className="font-display text-base font-bold text-zinc-950"
                  >
                    {editingSiswa
                      ? `Edit Data Siswa — ${editingSiswa.nama}`
                      : 'Formulir Pengisian Data Siswa Per Tingkat'}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Kelompok Kelas 10 (X), Kelas 11 (XI), dan Kelas 12 (XII)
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
                    Pilih Tingkat Kelas <span className="text-[#CD0B20]">*</span>
                  </label>
                  <select
                    value={siswaForm.tingkat}
                    onChange={(e) => {
                      const nextTingkat = e.target.value;
                      const firstRombel =
                        rombelOptionsByTingkat[nextTingkat]?.[0] || `${nextTingkat} PPLG 1`;
                      setSiswaForm((prev) => ({
                        ...prev,
                        tingkat: nextTingkat,
                        kelas: firstRombel,
                        kode_program: firstRombel.includes('TJKT') ? 'TJKT' : 'PPLG',
                      }));
                    }}
                    className="w-full h-10 px-3 text-sm font-semibold bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    <option value="X">Kelas 10 (Tingkat X)</option>
                    <option value="XI">Kelas 11 (Tingkat XI)</option>
                    <option value="XII">Kelas 12 (Tingkat XII)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Kelas / Rombel <span className="text-[#CD0B20]">*</span>
                  </label>
                  <select
                    value={siswaForm.kelas}
                    onChange={(e) => {
                      const nextKelas = e.target.value;
                      setSiswaForm((prev) => ({
                        ...prev,
                        kelas: nextKelas,
                        kode_program: nextKelas.includes('TJKT') ? 'TJKT' : 'PPLG',
                      }));
                    }}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    {(rombelOptionsByTingkat[siswaForm.tingkat] || []).map((rName) => (
                      <option key={rName} value={rName}>
                        {rName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    NIS <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="text"
                    value={siswaForm.nis}
                    onChange={(e) => setSiswaForm((prev) => ({ ...prev, nis: e.target.value }))}
                    placeholder="Contoh: 541261005"
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    NISN
                  </label>
                  <input
                    type="text"
                    value={siswaForm.nisn}
                    onChange={(e) => setSiswaForm((prev) => ({ ...prev, nisn: e.target.value }))}
                    placeholder="Contoh: 0104521809"
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Nama Lengkap Siswa <span className="text-[#CD0B20]">*</span>
                </label>
                <input
                  type="text"
                  value={siswaForm.nama}
                  onChange={(e) => setSiswaForm((prev) => ({ ...prev, nama: e.target.value }))}
                  placeholder="Nama lengkap sesuai dokumen resmi"
                  className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Jenis Kelamin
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

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Program Keahlian
                  </label>
                  <select
                    value={siswaForm.kode_program}
                    onChange={(e) =>
                      setSiswaForm((prev) => ({ ...prev, kode_program: e.target.value }))
                    }
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    <option value="PPLG">PPLG</option>
                    <option value="TJKT">TJKT</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Status Siswa
                  </label>
                  <select
                    value={siswaForm.status}
                    onChange={(e) => setSiswaForm((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="PKL / Prakerin">PKL / Prakerin</option>
                    <option value="Lulus / Alumni">Lulus / Alumni</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  No. HP / WhatsApp Siswa atau Wali (Opsional)
                </label>
                <input
                  type="text"
                  value={siswaForm.no_hp}
                  onChange={(e) => setSiswaForm((prev) => ({ ...prev, no_hp: e.target.value }))}
                  placeholder="Contoh: 0812-3456-7890"
                  className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                />
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSiswaModalOpen(false)}
                  className="h-10 px-4 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors"
                >
                  {editingSiswa ? 'Simpan Perubahan' : 'Simpan Data Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Siswa Individu */}
      {deleteSiswaTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-zinc-950/70 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-zinc-950">
                Hapus Data Siswa {deleteSiswaTarget.nama}?
              </h3>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Siswa kelas <strong>{deleteSiswaTarget.kelas}</strong> (NIS {deleteSiswaTarget.nis}) akan dihapus dari daftar.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteSiswaTarget(null)}
                className="h-9 px-4 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteSiswa}
                className="h-9 px-4 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl"
              >
                Ya, Hapus Siswa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Rombel */}
      {modalOpen && canCrud && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-rombel-title"
          className="fixed inset-0 z-50 bg-zinc-950/70 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 text-[#CD0B20] flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="modal-rombel-title"
                    className="font-display text-base font-bold text-zinc-950"
                  >
                    {editingItem ? `Edit Rombel ${editingItem.nama_rombel}` : 'Tambah Rombongan Belajar'}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Data Siswa SMK Telkom Purwokerto TP 2026/2027
                  </p>
                </div>
              </div>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Tingkat Kelas
                  </label>
                  <select
                    value={formData.tingkat}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, tingkat: e.target.value }))
                    }
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    <option value="X">Kelas 10 (Tingkat X)</option>
                    <option value="XI">Kelas 11 (Tingkat XI)</option>
                    <option value="XII">Kelas 12 (Tingkat XII)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Program Keahlian
                  </label>
                  <select
                    value={formData.kode_program}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, kode_program: e.target.value }))
                    }
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    {PROGRAM_OPTIONS.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.code} — {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Nama Rombel / Kelas <span className="text-[#CD0B20]">*</span>
                </label>
                <input
                  type="text"
                  value={formData.nama_rombel}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, nama_rombel: e.target.value }))
                  }
                  placeholder="Contoh: X PPLG 1"
                  className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Nama Wali Kelas <span className="text-[#CD0B20]">*</span>
                </label>
                <input
                  type="text"
                  value={formData.wali_kelas}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, wali_kelas: e.target.value }))
                  }
                  placeholder="Contoh: Siti Rohmah, S.Pd"
                  className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Siswa Laki-Laki (L)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.jumlah_l}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, jumlah_l: e.target.value }))
                    }
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Siswa Perempuan (P)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.jumlah_p}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, jumlah_p: e.target.value }))
                    }
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Total Siswa
                  </label>
                  <div className="h-10 px-3 rounded-xl bg-zinc-100 border border-zinc-200 flex items-center font-mono text-sm font-bold text-zinc-900">
                    {(Number(formData.jumlah_l) || 0) + (Number(formData.jumlah_p) || 0)}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 px-5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Tambah Rombel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Rombel */}
      {deleteTarget && canCrud && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-zinc-950/70 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-zinc-950">
                Hapus Rombel {deleteTarget.nama_rombel}?
              </h3>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Data rombel <strong>{deleteTarget.nama_rombel}</strong> (Wali Kelas:{' '}
                {deleteTarget.wali_kelas}) akan dihapus dari daftar.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-4 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDeleteRombel}
                className="h-9 px-4 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl disabled:opacity-60"
              >
                {submitting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
