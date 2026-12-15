import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Send,
  Trash2,
  Trophy,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { INITIAL_DATA_SISWA } from '../seeds/dataSiswaSeed';
import { INITIAL_SISWA_INDIVIDU } from '../seeds/siswaIndividuSeed';
import {
  autoFormatFieldByName,
  formatIdNumber,
  formatKelas,
  formatPersonName,
  formatSuratRecord,
} from '../utils/letterAutoFormat';

const GRADE_SORT_ORDER = { X: 1, XI: 2, XII: 3 };

function compareKelasNames(a, b) {
  const pa = String(a || '').trim().split(/\s+/);
  const pb = String(b || '').trim().split(/\s+/);
  const ga = GRADE_SORT_ORDER[(pa[0] || '').toUpperCase()] || 99;
  const gb = GRADE_SORT_ORDER[(pb[0] || '').toUpperCase()] || 99;
  if (ga !== gb) return ga - gb;
  return String(a || '').localeCompare(String(b || ''), 'id', { numeric: true });
}

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultTahunPelajaran() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  return m >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}

function formatTanggalRingkas(isoStr) {
  if (!isoStr) return '-';
  const match = String(isoStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(isoStr);
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${match[3]} ${bulan[Number(match[2]) - 1] || match[2]} ${match[1]}`;
}

function getStatusBadge(status) {
  switch (status) {
    case 'Disetujui':
      return {
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        label: 'Disetujui (ACC)',
        Icon: CheckCircle2,
      };
    case 'Selesai':
      return {
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        label: 'Selesai',
        Icon: CheckCircle2,
      };
    case 'Ditolak':
      return {
        cls: 'bg-red-50 text-[#CD0B20] border-red-200',
        label: 'Ditolak / Perlu Revisi',
        Icon: XCircle,
      };
    default:
      return {
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
        label: 'Menunggu ACC Admin',
        Icon: Clock,
      };
  }
}

const PERIHAL_PENGANTAR_OPTIONS = [
  'Surat Pengantar Lomba',
  'Surat Pengantar Kegiatan',
];

function createEmptyForm() {
  return {
    kota_surat: 'Purwokerto',
    tgl_surat: getTodayIso(),
    perihal: 'Surat Pengantar Lomba',
    penerima_tujuan: '',
    tempat_tujuan: 'di Tempat',
    nama_kegiatan: '',
    tanggal_kegiatan: '',
    lokasi_1: '',
    lokasi_2: '',
    nama_sekolah: 'SMK Telkom Purwokerto',
    tahun_pelajaran: getDefaultTahunPelajaran(),
    daftar_peserta: [{ nama: '', kelas: '', nis: '' }],
  };
}

export default function PengantarLombaView({
  user,
  pengantarLombaList = [],
  siswaList = [],
  siswaIndividuList = [],
  loading = false,
  onCreatePengantarLomba,
  onUpdatePengantarLomba,
  onDeletePengantarLomba,
  onPrintPengantarLomba,
  onNavigateDashboard,
  showToast,
}) {
  const [form, setForm] = useState(() => createEmptyForm());
  const [editingItem, setEditingItem] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [quickKelasFilter, setQuickKelasFilter] = useState('');
  const [quickSelectedStudentId, setQuickSelectedStudentId] = useState('');

  const allStudents = useMemo(() => {
    const raw =
      Array.isArray(siswaIndividuList) && siswaIndividuList.length > 0
        ? siswaIndividuList
        : INITIAL_SISWA_INDIVIDU;
    return raw
      .filter((s) => s && String(s.nama || '').trim())
      .map((s, idx) => ({
        id: String(s.id || `${s.nis || idx}-${s.nama}`),
        nama: String(s.nama || '').trim(),
        kelas: String(s.kelas || '').trim(),
        nis: String(s.nis || '').trim(),
      }));
  }, [siswaIndividuList]);

  const kelasOptions = useMemo(() => {
    const set = new Set();
    const rombelSource =
      Array.isArray(siswaList) && siswaList.length > 0 ? siswaList : INITIAL_DATA_SISWA;
    rombelSource.forEach((r) => {
      const k = String(r?.kelas || r?.nama_rombel || '').trim();
      if (k) set.add(k);
    });
    allStudents.forEach((s) => {
      if (s.kelas) set.add(s.kelas);
    });
    return Array.from(set).sort(compareKelasNames);
  }, [siswaList, allStudents]);

  const studentsByLowerName = useMemo(() => {
    const map = new Map();
    for (const s of allStudents) {
      const key = s.nama.toLowerCase();
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(s);
    }
    return map;
  }, [allStudents]);

  const quickFilteredStudents = useMemo(() => {
    const base = quickKelasFilter
      ? allStudents.filter((s) => s.kelas === quickKelasFilter)
      : allStudents;
    return [...base].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }, [allStudents, quickKelasFilter]);

  const findStudentByName = (rawName, preferredKelas = '') => {
    const key = String(rawName || '').trim().toLowerCase();
    if (!key) return null;
    const matches = studentsByLowerName.get(key);
    if (!matches || matches.length === 0) return null;
    if (preferredKelas) {
      const exactKelas = matches.find(
        (m) => m.kelas.toLowerCase() === String(preferredKelas).trim().toLowerCase()
      );
      if (exactKelas) return exactKelas;
    }
    return matches[0];
  };

  const mySubmissions = useMemo(() => {
    const myNip = String(user?.nip || '').trim().toLowerCase();
    return pengantarLombaList
      .filter((item) => {
        if (!myNip) return true;
        return (
          String(item.nip_pemohon || '').trim().toLowerCase() === myNip ||
          String(item.created_by || '').trim().toLowerCase() === myNip
        );
      })
      .sort((a, b) =>
        String(b.created_at || b.tgl_surat || '').localeCompare(
          String(a.created_at || a.tgl_surat || '')
        )
      );
  }, [pengantarLombaList, user?.nip]);

  const summary = useMemo(() => {
    const total = mySubmissions.length;
    const menunggu = mySubmissions.filter((i) => (i.status_surat || 'Menunggu ACC') === 'Menunggu ACC').length;
    const disetujui = mySubmissions.filter(
      (i) => i.status_surat === 'Disetujui' || i.status_surat === 'Selesai'
    ).length;
    const ditolak = mySubmissions.filter((i) => i.status_surat === 'Ditolak').length;
    return { total, menunggu, disetujui, ditolak };
  }, [mySubmissions]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleFieldBlur = (field) => {
    setForm((prev) => {
      const current = prev[field];
      if (!current || !String(current).trim()) return prev;
      const formatted = autoFormatFieldByName(field, current);
      if (formatted === current) return prev;
      return { ...prev, [field]: formatted };
    });
  };

  const handlePesertaChange = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      daftar_peserta: prev.daftar_peserta.map((row, i) => {
        if (i !== idx) return row;
        if (field === 'nama') {
          const matched = findStudentByName(value, row.kelas);
          if (matched) {
            return {
              ...row,
              nama: matched.nama,
              nis: matched.nis || row.nis,
              kelas: matched.kelas || row.kelas,
            };
          }
        }
        return { ...row, [field]: value };
      }),
    }));
    if (errors.daftar_peserta) {
      setErrors((prev) => ({ ...prev, daftar_peserta: undefined }));
    }
  };

  const handlePesertaBlur = (idx, field) => {
    setForm((prev) => ({
      ...prev,
      daftar_peserta: prev.daftar_peserta.map((row, i) => {
        if (i !== idx) return row;
        const val = row[field];
        if (!val || !String(val).trim()) return row;
        if (field === 'nama') {
          const matched = findStudentByName(val, row.kelas);
          if (matched) {
            return {
              ...row,
              nama: matched.nama,
              nis: row.nis && row.nis.trim() ? formatIdNumber(row.nis) : matched.nis,
              kelas: row.kelas && row.kelas.trim() ? row.kelas : matched.kelas,
            };
          }
          const formattedName = formatPersonName(val);
          return formattedName === val ? row : { ...row, nama: formattedName };
        }
        const formatted = field === 'kelas' ? formatKelas(val) : formatIdNumber(val);
        return formatted === val ? row : { ...row, [field]: formatted };
      }),
    }));
  };

  const handleQuickAddStudent = (studentId) => {
    setQuickSelectedStudentId('');
    if (!studentId) return;
    const picked = allStudents.find((s) => s.id === studentId);
    if (!picked) return;
    setForm((prev) => {
      const current = prev.daftar_peserta || [];
      const alreadyExists = current.some(
        (r) =>
          (picked.nis && String(r.nis || '').trim() === picked.nis) ||
          (String(r.nama || '').trim().toLowerCase() === picked.nama.toLowerCase() &&
            String(r.kelas || '').trim().toLowerCase() === picked.kelas.toLowerCase())
      );
      if (alreadyExists) {
        showToast?.('error', `Siswa "${picked.nama}" sudah ada dalam daftar peserta.`);
        return prev;
      }
      const emptyIdx = current.findIndex(
        (r) =>
          !String(r.nama || '').trim() &&
          !String(r.kelas || '').trim() &&
          !String(r.nis || '').trim()
      );
      const nextEntry = { nama: picked.nama, kelas: picked.kelas, nis: picked.nis };
      if (emptyIdx >= 0) {
        return {
          ...prev,
          daftar_peserta: current.map((r, idx) => (idx === emptyIdx ? nextEntry : r)),
        };
      }
      return {
        ...prev,
        daftar_peserta: [...current, nextEntry],
      };
    });
    if (errors.daftar_peserta) {
      setErrors((prev) => ({ ...prev, daftar_peserta: undefined }));
    }
  };

  const handleAddPeserta = () => {
    setForm((prev) => ({
      ...prev,
      daftar_peserta: [
        ...prev.daftar_peserta,
        { nama: '', kelas: quickKelasFilter || '', nis: '' },
      ],
    }));
  };

  const handleRemovePeserta = (idx) => {
    setForm((prev) => {
      if (prev.daftar_peserta.length <= 1) return prev;
      return {
        ...prev,
        daftar_peserta: prev.daftar_peserta.filter((_, i) => i !== idx),
      };
    });
  };

  const handleStartEdit = (item) => {
    const rows =
      Array.isArray(item.daftar_peserta) && item.daftar_peserta.length > 0
        ? item.daftar_peserta.map((p) => ({
            nama: String(p.nama || ''),
            kelas: String(p.kelas || ''),
            nis: String(p.nis || ''),
          }))
        : [{ nama: '', kelas: '', nis: '' }];

    setEditingItem(item);
    setForm({
      kota_surat: item.kota_surat || 'Purwokerto',
      tgl_surat: item.tgl_surat || getTodayIso(),
      perihal: PERIHAL_PENGANTAR_OPTIONS.includes(item.perihal)
        ? item.perihal
        : 'Surat Pengantar Lomba',
      penerima_tujuan: item.penerima_tujuan || '',
      tempat_tujuan: 'di Tempat',
      nama_kegiatan: item.nama_kegiatan || '',
      tanggal_kegiatan: item.tanggal_kegiatan || '',
      lokasi_1: item.lokasi_1 || '',
      lokasi_2: item.lokasi_2 || '',
      nama_sekolah: item.nama_sekolah || 'SMK Telkom Purwokerto',
      tahun_pelajaran: item.tahun_pelajaran || getDefaultTahunPelajaran(),
      daftar_peserta: rows,
    });
    setErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
    setForm(createEmptyForm());
    setErrors({});
  };

  const validate = () => {
    const next = {};
    if (!form.kota_surat.trim()) next.kota_surat = 'Kota wajib diisi.';
    if (!form.tgl_surat.trim()) next.tgl_surat = 'Tanggal surat wajib diisi.';
    if (form.perihal.trim().length < 3) next.perihal = 'Perihal surat wajib diisi.';
    if (form.penerima_tujuan.trim().length < 2) {
      next.penerima_tujuan = 'Nama penerima / panitia / instansi tujuan wajib diisi.';
    }
    if (form.nama_kegiatan.trim().length < 3) {
      next.nama_kegiatan = 'Nama kegiatan / kompetisi wajib diisi.';
    }
    if (form.tanggal_kegiatan.trim().length < 2) {
      next.tanggal_kegiatan = 'Tanggal kegiatan wajib diisi.';
    }
    if (form.lokasi_1.trim().length < 2) {
      next.lokasi_1 = 'Lokasi kegiatan 1 wajib diisi.';
    }
    if (!form.nama_sekolah.trim()) next.nama_sekolah = 'Nama sekolah wajib diisi.';
    if (!form.tahun_pelajaran.trim()) next.tahun_pelajaran = 'Tahun pelajaran wajib diisi.';

    const cleanPeserta = form.daftar_peserta
      .map((p) => ({
        nama: p.nama.trim(),
        kelas: p.kelas.trim(),
        nis: p.nis.trim(),
      }))
      .filter((p) => p.nama || p.kelas || p.nis);

    if (cleanPeserta.length === 0) {
      next.daftar_peserta = 'Minimal 1 peserta siswa wajib diisi.';
    } else if (cleanPeserta.some((p) => !p.nama || !p.kelas || !p.nis)) {
      next.daftar_peserta = 'Lengkapi Nama, Kelas, dan NIS pada setiap baris peserta.';
    }

    return { nextErrors: next, cleanPeserta };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { nextErrors, cleanPeserta } = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      showToast?.('error', 'Mohon lengkapi seluruh kolom wajib pada formulir Pengantar Lomba/Kegiatan Siswa.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = formatSuratRecord({
        jenis_template: 'pengantar_lomba',
        kota_surat: form.kota_surat.trim(),
        tgl_surat: form.tgl_surat.trim(),
        perihal: PERIHAL_PENGANTAR_OPTIONS.includes(form.perihal)
          ? form.perihal
          : 'Surat Pengantar Lomba',
        penerima_tujuan: form.penerima_tujuan.trim(),
        tempat_tujuan: 'di Tempat',
        nama_kegiatan: form.nama_kegiatan.trim(),
        tanggal_kegiatan: form.tanggal_kegiatan.trim(),
        lokasi_1: form.lokasi_1.trim(),
        lokasi_2: form.lokasi_2.trim(),
        nama_sekolah: form.nama_sekolah.trim(),
        tahun_pelajaran: form.tahun_pelajaran.trim(),
        daftar_peserta: cleanPeserta,
        unit_pengirim: user?.unit || 'Kesiswaan/SIS',
      });

      if (editingItem) {
        await onUpdatePengantarLomba(editingItem, payload);
        setEditingItem(null);
      } else {
        await onCreatePengantarLomba(payload);
      }
      setForm(createEmptyForm());
      setErrors({});
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeletePengantarLomba(deleteTarget);
      if (editingItem?.id === deleteTarget.id) {
        handleCancelEdit();
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="hover:text-[#CD0B20] transition-colors"
            >
              Surat Keluar
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">Pengantar Lomba/Kegiatan Siswa</span>
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 leading-tight">
            Surat Pengantar Lomba/Kegiatan Siswa
          </h1>
          <p className="text-sm text-zinc-500">
            Isi seluruh data surat pengantar lomba/kegiatan siswa dan daftar peserta secara manual. Pengajuan akan di-ACC &amp; diberi nomor resmi oleh Petugas Administrasi Tata Usaha.
          </p>
        </div>
      </div>

      {/* Ringkasan Singkat */}
      <section
        aria-label="Ringkasan Pengantar Lomba/Kegiatan Siswa"
        className="border-y border-zinc-200/90 py-5 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-5 lg:divide-x lg:divide-zinc-200/80"
      >
        <div>
          <p className="text-sm text-zinc-500">Total Pengajuan</p>
          <p className="font-display text-3xl font-semibold text-zinc-950 tabular-nums mt-1.5 leading-none">
            {loading ? '—' : summary.total}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Pengantar lomba/kegiatan siswa Anda</p>
        </div>
        <div className="lg:pl-8">
          <p className="text-sm text-zinc-500">Menunggu ACC</p>
          <p className="font-display text-3xl font-semibold text-amber-600 tabular-nums mt-1.5 leading-none">
            {loading ? '—' : summary.menunggu}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Diproses Petugas Administrasi</p>
        </div>
        <div className="lg:pl-8">
          <p className="text-sm text-zinc-500">Sudah ACC / Selesai</p>
          <p className="font-display text-3xl font-semibold text-emerald-700 tabular-nums mt-1.5 leading-none">
            {loading ? '—' : summary.disetujui}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Nomor terbit &amp; siap cetak</p>
        </div>
        <div className="lg:pl-8">
          <p className="text-sm text-zinc-500">Ditolak / Revisi</p>
          <p className="font-display text-3xl font-semibold text-[#CD0B20] tabular-nums mt-1.5 leading-none">
            {loading ? '—' : summary.ditolak}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Dapat diedit &amp; diajukan ulang</p>
        </div>
      </section>

      {/* Formulir Pengisian Manual Surat Pengantar Lomba/Kegiatan Siswa */}
      <section className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#CD0B20]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-bold text-zinc-950">
                {editingItem
                  ? 'Perbarui Pengajuan Pengantar Lomba/Kegiatan Siswa'
                  : 'Formulir Pengantar Lomba/Kegiatan Siswa'}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Mengikuti format resmi Surat Pengantar Lomba/Kegiatan Siswa sekolah. Nomor surat dan penandatangan ditetapkan saat ACC Petugas Administrasi.
              </p>
            </div>
          </div>

          {editingItem && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Batal Edit</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-5 sm:p-6 space-y-6">
          {/* Blok 1: Tempat, Tanggal & Identitas Tujuan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="pl-kota" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Kota Penulisan <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="pl-kota"
                type="text"
                value={form.kota_surat}
                onChange={(e) => handleFieldChange('kota_surat', e.target.value)}
                onBlur={() => handleFieldBlur('kota_surat')}
                placeholder="Purwokerto"
                className={`w-full h-10 px-3 text-sm rounded-lg border outline-none transition-colors ${
                  errors.kota_surat
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              />
              {errors.kota_surat && <p className="mt-1 text-xs text-[#CD0B20]">{errors.kota_surat}</p>}
            </div>

            <div>
              <label htmlFor="pl-tgl" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Tanggal Surat <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="pl-tgl"
                type="date"
                value={form.tgl_surat}
                onChange={(e) => handleFieldChange('tgl_surat', e.target.value)}
                className={`w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border outline-none transition-colors ${
                  errors.tgl_surat
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              />
              {errors.tgl_surat && <p className="mt-1 text-xs text-[#CD0B20]">{errors.tgl_surat}</p>}
            </div>

            <div>
              <label htmlFor="pl-sekolah" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Nama Sekolah <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="pl-sekolah"
                type="text"
                value={form.nama_sekolah}
                onChange={(e) => handleFieldChange('nama_sekolah', e.target.value)}
                onBlur={() => handleFieldBlur('nama_sekolah')}
                placeholder="SMK Telkom Purwokerto"
                className={`w-full h-10 px-3 text-sm rounded-lg border outline-none transition-colors ${
                  errors.nama_sekolah
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              />
              {errors.nama_sekolah && (
                <p className="mt-1 text-xs text-[#CD0B20]">{errors.nama_sekolah}</p>
              )}
            </div>

            <div>
              <label htmlFor="pl-tapel" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Tahun Pelajaran <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="pl-tapel"
                type="text"
                value={form.tahun_pelajaran}
                onChange={(e) => handleFieldChange('tahun_pelajaran', e.target.value)}
                placeholder="2026/2027"
                className={`w-full h-10 px-3 text-sm font-mono rounded-lg border outline-none transition-colors ${
                  errors.tahun_pelajaran
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              />
              {errors.tahun_pelajaran && (
                <p className="mt-1 text-xs text-[#CD0B20]">{errors.tahun_pelajaran}</p>
              )}
            </div>
          </div>

          {/* Blok 2: Perihal & Kepada Yth */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5">
              <label htmlFor="pl-perihal" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Perihal Surat <span className="text-[#CD0B20]">*</span>
              </label>
              <select
                id="pl-perihal"
                value={form.perihal}
                onChange={(e) => handleFieldChange('perihal', e.target.value)}
                className={`w-full h-10 px-3 text-sm rounded-lg border outline-none transition-colors cursor-pointer ${
                  errors.perihal
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              >
                {PERIHAL_PENGANTAR_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {errors.perihal && <p className="mt-1 text-xs text-[#CD0B20]">{errors.perihal}</p>}
            </div>

            <div className="lg:col-span-5">
              <label htmlFor="pl-penerima" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Kepada Yth. (Panitia / Instansi Tujuan) <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="pl-penerima"
                type="text"
                value={form.penerima_tujuan}
                onChange={(e) => handleFieldChange('penerima_tujuan', e.target.value)}
                onBlur={() => handleFieldBlur('penerima_tujuan')}
                placeholder="Contoh: Panitia LKS SMK Tingkat Provinsi Jawa Tengah"
                className={`w-full h-10 px-3 text-sm rounded-lg border outline-none transition-colors ${
                  errors.penerima_tujuan
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              />
              {errors.penerima_tujuan && (
                <p className="mt-1 text-xs text-[#CD0B20]">{errors.penerima_tujuan}</p>
              )}
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="pl-tempat-tujuan" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Tempat Tujuan
              </label>
              <input
                id="pl-tempat-tujuan"
                type="text"
                readOnly
                value="di Tempat"
                aria-readonly="true"
                className="w-full h-10 px-3 text-sm rounded-lg border border-zinc-200 bg-zinc-100/80 text-zinc-600 cursor-not-allowed outline-none"
              />
            </div>
          </div>

          {/* Blok 3: Kegiatan, Tanggal Kegiatan, Lokasi 1 & Lokasi 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pl-kegiatan" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Nama Kegiatan / Kompetisi <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="pl-kegiatan"
                type="text"
                value={form.nama_kegiatan}
                onChange={(e) => handleFieldChange('nama_kegiatan', e.target.value)}
                onBlur={() => handleFieldBlur('nama_kegiatan')}
                placeholder="Contoh: Lomba Kompetensi Siswa (LKS) Bidang Cloud Computing"
                className={`w-full h-10 px-3 text-sm rounded-lg border outline-none transition-colors ${
                  errors.nama_kegiatan
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              />
              {errors.nama_kegiatan && (
                <p className="mt-1 text-xs text-[#CD0B20]">{errors.nama_kegiatan}</p>
              )}
            </div>

            <div>
              <label htmlFor="pl-tgl-kegiatan" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Tanggal Kegiatan <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="pl-tgl-kegiatan"
                type="text"
                value={form.tanggal_kegiatan}
                onChange={(e) => handleFieldChange('tanggal_kegiatan', e.target.value)}
                onBlur={() => handleFieldBlur('tanggal_kegiatan')}
                placeholder="Contoh: 15 Desember 2026 atau 15 s.d. 17 Desember 2026"
                className={`w-full h-10 px-3 text-sm rounded-lg border outline-none transition-colors ${
                  errors.tanggal_kegiatan
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              />
              {errors.tanggal_kegiatan && (
                <p className="mt-1 text-xs text-[#CD0B20]">{errors.tanggal_kegiatan}</p>
              )}
            </div>

            <div>
              <label htmlFor="pl-lokasi1" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Lokasi Kegiatan 1 <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="pl-lokasi1"
                type="text"
                value={form.lokasi_1}
                onChange={(e) => handleFieldChange('lokasi_1', e.target.value)}
                onBlur={() => handleFieldBlur('lokasi_1')}
                placeholder="Contoh: SMKN 2 Purwokerto, Jl. Gatot Subroto No. 81"
                className={`w-full h-10 px-3 text-sm rounded-lg border outline-none transition-colors ${
                  errors.lokasi_1
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              />
              {errors.lokasi_1 && <p className="mt-1 text-xs text-[#CD0B20]">{errors.lokasi_1}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="pl-lokasi2" className="text-xs font-semibold text-zinc-700">
                  Lokasi Kegiatan 2 (Opsional)
                </label>
                <span className="text-[11px] text-zinc-400">Kosongkan jika hanya 1 lokasi</span>
              </div>
              <input
                id="pl-lokasi2"
                type="text"
                value={form.lokasi_2}
                onChange={(e) => handleFieldChange('lokasi_2', e.target.value)}
                onBlur={() => handleFieldBlur('lokasi_2')}
                placeholder="Kosongkan jika tidak ada lokasi kedua"
                className="w-full h-10 px-3 text-sm rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-white outline-none transition-colors"
              />
            </div>
          </div>

          {/* Blok 4: Daftar Peserta Siswa (Dropdown Kelas + Auto-NIS, tetap bisa diedit manual) */}
          <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-zinc-900">
                  Daftar Peserta Siswa <span className="text-[#CD0B20]">*</span>
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Pilih cepat dari Data Induk atau ketik nama siswa — NIS &amp; Kelas terisi otomatis dan tetap bisa diedit manual.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddPeserta}
                className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-[#CD0B20] bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah Baris</span>
              </button>
            </div>

            {/* Bar Pilih Cepat dari Data Induk Siswa */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-lg bg-white border border-zinc-200/80">
              <div className="sm:col-span-4">
                <select
                  value={quickKelasFilter}
                  onChange={(e) => setQuickKelasFilter(e.target.value)}
                  aria-label="Filter kelas untuk tambah cepat siswa"
                  className="w-full h-9 px-2.5 text-xs font-medium rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-zinc-50/60 text-zinc-800 outline-none cursor-pointer"
                >
                  <option value="">Semua Kelas ({kelasOptions.length} Rombel)</option>
                  {kelasOptions.map((kls) => (
                    <option key={`qfilter-${kls}`} value={kls}>
                      {kls}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-8">
                <select
                  value={quickSelectedStudentId}
                  onChange={(e) => handleQuickAddStudent(e.target.value)}
                  aria-label="Pilih cepat siswa dari Data Induk"
                  className="w-full h-9 px-2.5 text-xs rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-white text-zinc-800 outline-none cursor-pointer"
                >
                  <option value="">
                    + Pilih siswa dari Data Induk ({quickFilteredStudents.length} siswa — otomatis isi Kelas &amp; NIS)...
                  </option>
                  {quickFilteredStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama} — {s.kelas} (NIS {s.nis || '-'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Datalist global nama siswa untuk auto-complete + auto-NIS */}
            <datalist id="pl-all-students-datalist">
              {allStudents.map((s) => (
                <option key={`dl-${s.id}`} value={s.nama}>
                  {s.kelas} · NIS {s.nis}
                </option>
              ))}
            </datalist>

            <div className="space-y-2">
              {form.daftar_peserta.map((row, idx) => {
                const hasCustomKelas =
                  row.kelas && !kelasOptions.includes(row.kelas);
                const rowDatalistId = row.kelas
                  ? `pl-students-row-${idx}`
                  : 'pl-all-students-datalist';
                const rowClassStudents = row.kelas
                  ? allStudents.filter(
                      (s) => s.kelas.toLowerCase() === String(row.kelas).trim().toLowerCase()
                    )
                  : [];

                return (
                  <div
                    key={`peserta-${idx}`}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-lg border border-zinc-200/80"
                  >
                    <div className="sm:col-span-1 flex items-center justify-between sm:justify-center">
                      <span className="font-mono text-xs font-semibold text-zinc-500 tabular-nums">
                        {idx + 1}.
                      </span>
                      {form.daftar_peserta.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePeserta(idx)}
                          aria-label={`Hapus peserta ${idx + 1}`}
                          className="sm:hidden text-zinc-400 hover:text-[#CD0B20] p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        list={rowDatalistId}
                        value={row.nama}
                        onChange={(e) => handlePesertaChange(idx, 'nama', e.target.value)}
                        onBlur={() => handlePesertaBlur(idx, 'nama')}
                        placeholder={`Ketik / pilih nama siswa ${idx + 1} (NIS otomatis)`}
                        aria-label={`Nama peserta ${idx + 1}`}
                        className="w-full h-9 px-3 text-sm rounded-lg border border-zinc-200 focus:border-[#CD0B20] outline-none"
                      />
                      {row.kelas && rowClassStudents.length > 0 && (
                        <datalist id={rowDatalistId}>
                          {rowClassStudents.map((s) => (
                            <option key={`dlr-${idx}-${s.id}`} value={s.nama}>
                              NIS {s.nis}
                            </option>
                          ))}
                        </datalist>
                      )}
                    </div>

                    <div className="sm:col-span-3">
                      <select
                        value={row.kelas}
                        onChange={(e) => handlePesertaChange(idx, 'kelas', e.target.value)}
                        aria-label={`Kelas peserta ${idx + 1}`}
                        className="w-full h-9 px-2.5 text-sm rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-white text-zinc-900 outline-none cursor-pointer"
                      >
                        <option value="">— Pilih Kelas —</option>
                        {hasCustomKelas && (
                          <option value={row.kelas}>{row.kelas}</option>
                        )}
                        {kelasOptions.map((kls) => (
                          <option key={`kls-${idx}-${kls}`} value={kls}>
                            {kls}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={row.nis}
                        onChange={(e) => handlePesertaChange(idx, 'nis', e.target.value)}
                        onBlur={() => handlePesertaBlur(idx, 'nis')}
                        placeholder="NIS (otomatis / manual)"
                        aria-label={`NIS peserta ${idx + 1}`}
                        className="w-full h-9 px-3 text-sm font-mono tabular-nums rounded-lg border border-zinc-200 focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div className="hidden sm:flex sm:col-span-1 justify-end">
                      <button
                        type="button"
                        disabled={form.daftar_peserta.length <= 1}
                        onClick={() => handleRemovePeserta(idx)}
                        aria-label={`Hapus peserta ${idx + 1}`}
                        className="w-8 h-8 rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 disabled:opacity-30 inline-flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {errors.daftar_peserta && (
              <p className="text-xs font-medium text-[#CD0B20]">{errors.daftar_peserta}</p>
            )}
          </div>

          <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-500">
              Pengaju: <strong className="text-zinc-800">{user?.nama}</strong> ({user?.nip})
            </p>
            <div className="flex items-center gap-2.5 ml-auto">
              {editingItem && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-4 h-10 text-sm font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Mengirim...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {editingItem
                        ? editingItem.status_surat === 'Ditolak'
                          ? 'Simpan & Ajukan Ulang'
                          : 'Simpan Perubahan'
                        : 'Ajukan Pengantar Lomba/Kegiatan Siswa'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Daftar Riwayat Pengantar Lomba */}
      <section className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200/80 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950">
              Riwayat Pengajuan Pengantar Lomba/Kegiatan Siswa
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Setelah di-ACC oleh Petugas Administrasi, nomor surat muncul otomatis dan dokumen siap dicetak atau diunduh sebagai Word (.doc).
            </p>
          </div>
          <span className="font-mono text-xs text-zinc-500 tabular-nums shrink-0">
            {mySubmissions.length} pengajuan
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-zinc-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
            <span>Memuat data pengantar lomba/kegiatan siswa...</span>
          </div>
        ) : mySubmissions.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <p className="font-display text-sm font-bold text-zinc-900">
              Belum Ada Pengajuan Pengantar Lomba/Kegiatan Siswa
            </p>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Lengkapi formulir di atas untuk mengajukan Surat Pengantar Lomba/Kegiatan Siswa ke Petugas Administrasi Tata Usaha.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {mySubmissions.map((item) => {
              const badge = getStatusBadge(item.status_surat);
              const StatusIcon = badge.Icon;
              const pesertaCount = Array.isArray(item.daftar_peserta)
                ? item.daftar_peserta.length
                : 0;
              const isApproved =
                item.status_surat === 'Disetujui' || item.status_surat === 'Selesai';
              const canDelete =
                item.status_surat === 'Menunggu ACC' ||
                item.status_surat === 'Ditolak' ||
                !item.status_surat;

              return (
                <div
                  key={item.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-zinc-50/60 transition-colors"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-semibold ${badge.cls}`}
                      >
                        <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{badge.label}</span>
                      </span>

                      <span className="font-mono text-xs font-semibold text-zinc-800">
                        {item.nomor_surat ? item.nomor_surat : 'Nomor menunggu ACC Petugas Administrasi'}
                      </span>

                      <span className="text-xs text-zinc-400 font-mono tabular-nums">
                        {formatTanggalRingkas(item.tgl_surat)}
                      </span>
                    </div>

                    <p className="font-semibold text-sm text-zinc-950">{item.perihal}</p>
                    <p className="text-xs text-zinc-600">
                      <span className="font-medium text-zinc-800">{item.nama_kegiatan}</span>
                      {' · '}
                      <span>{item.tanggal_kegiatan}</span>
                      {' · '}
                      <span>{item.lokasi_1}</span>
                      {item.lokasi_2 ? ` & ${item.lokasi_2}` : ''}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Kepada: <strong className="text-zinc-700">{item.penerima_tujuan}</strong>
                      {' · '}
                      <span className="tabular-nums">{pesertaCount} peserta siswa</span>
                    </p>
                    {item.catatan_admin && (
                      <p className="text-xs text-zinc-700 bg-zinc-50 border border-zinc-200/80 rounded-lg px-3 py-1.5">
                        <strong className="text-zinc-900">Catatan Petugas Administrasi:</strong>{' '}
                        {item.catatan_admin}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onPrintPengantarLomba && (
                      <button
                        type="button"
                        onClick={() => onPrintPengantarLomba(item)}
                        className={`inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                          isApproved
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                        }`}
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isApproved ? 'Cetak / Unduh Word' : 'Pratinjau Draf'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        aria-label={`Hapus ${item.perihal}`}
                        className="w-9 h-9 rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-lomba-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="space-y-1.5">
              <h2 id="delete-lomba-title" className="font-display text-base font-bold text-zinc-950">
                Hapus Pengajuan Pengantar Lomba/Kegiatan Siswa?
              </h2>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Pengajuan <strong className="text-zinc-900">{deleteTarget.perihal}</strong> akan dihapus permanen.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
