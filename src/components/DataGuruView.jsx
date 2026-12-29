import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Briefcase,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  DATA_GURU_SEED_VERSION,
  KATEGORI_GURU_OPTIONS,
  STATUS_KEPEGAWAIAN_OPTIONS,
  computeIndonesianDuration,
} from '../seeds/dataGuruSeed';

function cleanDash(value) {
  const str = String(value ?? '').trim();
  return str === '-' || str === '—' ? '' : str;
}

function resolveMasaKerja(guru) {
  return computeIndonesianDuration(guru?.tmt) || cleanDash(guru?.masa_kerja);
}

function resolveMasaKerjaCapeg(guru) {
  return computeIndonesianDuration(guru?.tmt_capeg) || cleanDash(guru?.masa_kerja_capeg);
}

function resolveUsia(guru) {
  return computeIndonesianDuration(guru?.tgl_lahir) || cleanDash(guru?.usia);
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getStatusBadgeClass(status) {
  switch (status) {
    case 'Pegtap':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Capeg':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Profesional Full Time':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Profesional Part Time':
      return 'bg-zinc-100 text-zinc-700 border-zinc-200';
    case 'SPK':
      return 'bg-violet-50 text-violet-700 border-violet-200';
    default:
      return 'bg-zinc-100 text-zinc-700 border-zinc-200';
  }
}

const EMPTY_GURU_FORM = {
  kategori: 'Guru',
  nip: '',
  nik_tg: '',
  nama: '',
  status_kepegawaian: 'Pegtap',
  profesi: '',
  alamat: '',
  no_hp: '',
  tmt: '',
  tmt_capeg: '',
  masa_kerja: '',
  masa_kerja_capeg: '',
  jenis_kelamin: 'L',
  tgl_lahir: '',
  tempat_lahir: '',
  usia: '',
  nuptk: '',
  s1: '',
  s2: '',
  sertifikasi_pendidik: '',
  sertifikasi_produktif: '',
  posisi_struktural: '',
  tmt_posisi: '',
  posisi_fungsional: '',
  type_profesional: '',
  login_password: '',
};

export default function DataGuruView({
  guruList = [],
  onCreateGuru,
  onUpdateGuru,
  onDeleteGuru,
  onNavigateDashboard,
  canCrud = true,
  showToast,
}) {
  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sertifikasiFilter, setSertifikasiFilter] = useState('ALL');
  const [genderFilter, setGenderFilter] = useState('ALL');

  const [detailTarget, setDetailTarget] = useState(null);
  const activeDetail = useMemo(() => {
    if (!detailTarget) return null;
    return guruList.find((g) => g.id === detailTarget.id) || detailTarget;
  }, [detailTarget, guruList]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_GURU_FORM);
  const [showLoginPwd, setShowLoginPwd] = useState(false);

  const stats = useMemo(() => {
    const pegtapCapeg = guruList.filter(
      (g) => g.status_kepegawaian === 'Pegtap' || g.status_kepegawaian === 'Capeg'
    ).length;
    const profesional = guruList.filter((g) =>
      String(g.status_kepegawaian || '').startsWith('Profesional')
    ).length;
    const spk = guruList.filter((g) => g.status_kepegawaian === 'SPK').length;
    const tersertifikasi = guruList.filter((g) => Boolean(g.sertifikasi_pendidik?.trim())).length;
    const struktural = guruList.filter((g) => Boolean(g.posisi_struktural?.trim())).length;
    const laki = guruList.filter((g) => g.jenis_kelamin === 'L').length;
    const perempuan = guruList.filter((g) => g.jenis_kelamin === 'P').length;
    return {
      total: guruList.length,
      pegtapCapeg,
      profesional,
      spk,
      tersertifikasi,
      struktural,
      laki,
      perempuan,
    };
  }, [guruList]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guruList.filter((g) => {
      if (kategoriFilter !== 'ALL' && (g.kategori || 'Guru') !== kategoriFilter) return false;
      if (statusFilter !== 'ALL' && g.status_kepegawaian !== statusFilter) return false;
      if (genderFilter !== 'ALL' && g.jenis_kelamin !== genderFilter) return false;
      if (sertifikasiFilter === 'YES' && !g.sertifikasi_pendidik?.trim()) return false;
      if (sertifikasiFilter === 'NO' && Boolean(g.sertifikasi_pendidik?.trim())) return false;
      if (!q) return true;
      return (
        String(g.nama || '').toLowerCase().includes(q) ||
        String(g.nip || '').toLowerCase().includes(q) ||
        String(g.nik_tg || '').toLowerCase().includes(q) ||
        String(g.nuptk || '').toLowerCase().includes(q) ||
        String(g.profesi || '').toLowerCase().includes(q) ||
        String(g.kategori || '').toLowerCase().includes(q) ||
        String(g.posisi_struktural || '').toLowerCase().includes(q) ||
        String(g.no_hp || '').toLowerCase().includes(q) ||
        String(g.alamat || '').toLowerCase().includes(q)
      );
    });
  }, [guruList, search, kategoriFilter, statusFilter, sertifikasiFilter, genderFilter]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormError('');
    setShowLoginPwd(false);
    setForm(EMPTY_GURU_FORM);
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormError('');
    setShowLoginPwd(false);
    setForm({
      ...EMPTY_GURU_FORM,
      ...item,
      login_password: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (form.nama.trim().length < 2) {
      setFormError('Nama lengkap guru wajib diisi.');
      return;
    }
    if (form.profesi.trim().length < 2) {
      setFormError('Profesi / Mata Pelajaran yang diampu wajib diisi.');
      return;
    }
    const cleanLoginPassword = String(form.login_password || '').trim();
    if (cleanLoginPassword && cleanLoginPassword.length < 4) {
      setFormError('Password login baru minimal 4 karakter.');
      return;
    }

    const tmtVal = form.tmt.trim();
    const tmtCapegVal = form.tmt_capeg.trim();
    const tglLahirVal = form.tgl_lahir.trim();

    const payload = {
      seed_version: editingItem?.seed_version || DATA_GURU_SEED_VERSION,
      kategori: form.kategori || 'Guru',
      nip: form.nip.trim(),
      nik_tg: form.nik_tg.trim(),
      nama: form.nama.trim(),
      status_kepegawaian: form.status_kepegawaian,
      profesi: form.profesi.trim(),
      alamat: form.alamat.trim(),
      no_hp: form.no_hp.trim(),
      tmt: tmtVal,
      tmt_capeg: tmtCapegVal,
      masa_kerja: form.masa_kerja.trim() || computeIndonesianDuration(tmtVal),
      masa_kerja_capeg: form.masa_kerja_capeg.trim() || computeIndonesianDuration(tmtCapegVal),
      jenis_kelamin: form.jenis_kelamin,
      tgl_lahir: tglLahirVal,
      tempat_lahir: form.tempat_lahir.trim(),
      usia: form.usia.trim() || computeIndonesianDuration(tglLahirVal),
      nuptk: form.nuptk.trim(),
      s1: form.s1.trim(),
      s2: form.s2.trim(),
      sertifikasi_pendidik: form.sertifikasi_pendidik.trim(),
      sertifikasi_produktif: form.sertifikasi_produktif.trim(),
      posisi_struktural: form.posisi_struktural.trim(),
      tmt_posisi: form.tmt_posisi.trim(),
      posisi_fungsional: form.posisi_fungsional.trim(),
      type_profesional: form.type_profesional.trim(),
      ...(cleanLoginPassword ? { login_password: cleanLoginPassword } : {}),
    };

    if (saving) return;
    setSaving(true);
    try {
      if (editingItem) {
        await onUpdateGuru(editingItem, payload);
      } else {
        await onCreateGuru(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err?.message || 'Gagal menyimpan data guru. Silakan coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'No',
      'Kategori',
      'NIP',
      'NIK_TG',
      'Nama',
      'Status Kepegawaian',
      'Profesi / Mapel',
      'L/P',
      'No HP',
      'Alamat',
      'Tempat Lahir',
      'Tanggal Lahir',
      'Usia',
      'NUPTK',
      'TMT',
      'TMT Capeg',
      'Masa Kerja TMT',
      'Masa Kerja Capeg',
      'Pendidikan S1',
      'Pendidikan S2',
      'Sertifikasi Pendidik',
      'Sertifikasi Produktif',
      'Posisi Struktural',
      'TMT Posisi',
      'Posisi Fungsional',
      'Tipe Profesional',
    ];
    const rows = filteredList.map((g, idx) => [
      idx + 1,
      g.kategori || 'Guru',
      g.nip || '',
      g.nik_tg || '',
      g.nama || '',
      g.status_kepegawaian || '',
      g.profesi || '',
      g.jenis_kelamin || '',
      cleanDash(g.no_hp),
      g.alamat || '',
      g.tempat_lahir || '',
      g.tgl_lahir || '',
      resolveUsia(g),
      g.nuptk || '',
      g.tmt || '',
      g.tmt_capeg || '',
      resolveMasaKerja(g),
      resolveMasaKerjaCapeg(g),
      g.s1 || '',
      g.s2 || '',
      g.sertifikasi_pendidik || '',
      g.sertifikasi_produktif || '',
      g.posisi_struktural || '',
      g.tmt_posisi || '',
      g.posisi_fungsional || '',
      g.type_profesional || '',
    ]);

    const csvContent =
      '\uFEFF' +
      [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Data_Induk_Guru_SMK_Telkom_PWT.csv`;
    link.click();
    URL.revokeObjectURL(url);
    if (showToast) {
      showToast('success', 'Data Induk Guru berhasil diekspor ke file CSV Excel.');
    }
  };

  return (
    <div className="space-y-7">
      {/* Header Judul & Aksi */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="hover:text-[#CD0B20] transition-colors"
            >
              Dashboard
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">Data Guru &amp; Kepegawaian</span>
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 leading-tight">
            Data Induk Guru &amp; Tenaga Pendidik
          </h1>
          <p className="text-sm text-zinc-500">
            Buku induk kepegawaian SMK Telkom Purwokerto · NIP, NUPTK, mapel, sertifikasi, dan jabatan struktural.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-400 hover:text-zinc-950 rounded-xl transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </button>

          {canCrud && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Data Guru</span>
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan 4 Metrik Utama */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 grid grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden">
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Total Guru &amp; Pimpinan</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {stats.total}
          </p>
          <p className="text-xs text-zinc-500 mt-2 tabular-nums">
            {stats.laki} Laki-laki · {stats.perempuan} Perempuan
          </p>
        </div>

        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Pegtap &amp; Capeg</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-emerald-700 tabular-nums mt-2 leading-none">
            {stats.pegtapCapeg}
          </p>
          <p className="text-xs text-zinc-500 mt-2 tabular-nums">
            {stats.profesional} Profesional{stats.spk > 0 ? ` · ${stats.spk} SPK` : ''}
          </p>
        </div>

        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Sertifikasi Pendidik</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-sky-700 tabular-nums mt-2 leading-none">
            {stats.tersertifikasi}
          </p>
          <p className="text-xs text-zinc-500 mt-2 tabular-nums">
            {stats.total > 0 ? `${Math.round((stats.tersertifikasi / stats.total) * 100)}%` : '0%'} tersertifikasi
          </p>
        </div>

        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Pejabat Struktural</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-[#CD0B20] tabular-nums mt-2 leading-none">
            {stats.struktural}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Kepsek, Waka, Kaprodi, Kaur</p>
        </div>
      </section>

      {/* Tabel Data Guru + Toolbar Pencarian */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/80 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-0 max-w-md">
            <Search
              className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama guru, NIP, NUPTK, mapel, jabatan..."
              className="w-full h-10 pl-10 pr-3.5 text-sm bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              aria-label="Filter Kategori Pegawai"
              className="h-10 px-3.5 text-sm font-medium bg-white border border-zinc-200 rounded-xl text-zinc-700 focus:border-[#CD0B20] outline-none"
            >
              <option value="ALL">Semua Kategori</option>
              {KATEGORI_GURU_OPTIONS.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter Status Kepegawaian"
              className="h-10 px-3.5 text-sm font-medium bg-white border border-zinc-200 rounded-xl text-zinc-700 focus:border-[#CD0B20] outline-none"
            >
              <option value="ALL">Semua Status</option>
              {STATUS_KEPEGAWAIAN_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={sertifikasiFilter}
              onChange={(e) => setSertifikasiFilter(e.target.value)}
              aria-label="Filter Sertifikasi"
              className="h-10 px-3.5 text-sm font-medium bg-white border border-zinc-200 rounded-xl text-zinc-700 focus:border-[#CD0B20] outline-none"
            >
              <option value="ALL">Semua Sertifikasi</option>
              <option value="YES">Tersertifikasi Pendidik</option>
              <option value="NO">Belum Sertifikasi</option>
            </select>

            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value)}
              aria-label="Filter Jenis Kelamin"
              className="h-10 px-3.5 text-sm font-medium bg-white border border-zinc-200 rounded-xl text-zinc-700 focus:border-[#CD0B20] outline-none"
            >
              <option value="ALL">L &amp; P</option>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>

            {(search ||
              kategoriFilter !== 'ALL' ||
              statusFilter !== 'ALL' ||
              sertifikasiFilter !== 'ALL' ||
              genderFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setKategoriFilter('ALL');
                  setStatusFilter('ALL');
                  setSertifikasiFilter('ALL');
                  setGenderFilter('ALL');
                }}
                className="h-10 px-3.5 text-sm font-semibold text-[#CD0B20] hover:bg-red-50 rounded-xl transition-colors"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Tampilan Kartu Native Mobile (< md) */}
        <div className="md:hidden divide-y divide-zinc-100">
          {filteredList.length === 0 ? (
            <div className="py-12 px-5 text-center text-zinc-500">
              <UserCheck className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
              <p className="font-medium text-sm text-zinc-700">Data guru tidak ditemukan</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Coba ubah kata kunci pencarian atau reset filter di atas.
              </p>
            </div>
          ) : (
            filteredList.map((guru) => (
              <article key={`m-${guru.id}`} className="p-4 space-y-2.5 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-zinc-950 leading-snug">{guru.nama}</p>
                    <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                      NIP {guru.nip || '—'} · {guru.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10.5px] font-semibold shrink-0 ${getStatusBadgeClass(
                      guru.status_kepegawaian
                    )}`}
                  >
                    {guru.status_kepegawaian}
                  </span>
                </div>

                <div className="text-xs text-zinc-700 space-y-0.5">
                  <p className="font-medium">{guru.profesi || '—'}</p>
                  {guru.posisi_struktural && (
                    <p className="text-[11px] font-semibold text-[#CD0B20]">{guru.posisi_struktural}</p>
                  )}
                  {cleanDash(guru.no_hp) && (
                    <p className="font-mono text-[11px] text-zinc-500">HP: {guru.no_hp}</p>
                  )}
                </div>

                <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailTarget(guru)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold text-zinc-700 bg-zinc-100 active:scale-95"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Detail</span>
                  </button>

                  {canCrud &&
                    (confirmDeleteId === guru.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            Promise.resolve(onDeleteGuru(guru)).catch(() => {});
                            setConfirmDeleteId(null);
                          }}
                          className="h-8 px-3 text-xs font-bold text-white bg-[#CD0B20] rounded-lg active:scale-95"
                        >
                          Ya, Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 px-2.5 text-xs font-medium text-zinc-600 bg-zinc-100 rounded-lg"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(guru)}
                          aria-label={`Edit ${guru.nama}`}
                          className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-700 active:scale-95 inline-flex items-center justify-center"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(guru.id)}
                          aria-label={`Hapus ${guru.nama}`}
                          className="w-8 h-8 rounded-lg bg-red-50 text-[#CD0B20] active:scale-95 inline-flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                </div>
              </article>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-zinc-50/80 border-b border-zinc-200/80 text-xs font-semibold text-zinc-500">
                <th className="py-3.5 px-4 text-center w-12">No</th>
                <th className="py-3.5 px-4">Nama Guru &amp; NIP</th>
                <th className="py-3.5 px-4">Profesi / Mapel</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 hidden lg:table-cell">Pendidikan &amp; Sertifikasi</th>
                <th className="py-3.5 px-4 hidden xl:table-cell">Struktural / Kontak</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-zinc-500">
                    <UserCheck className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                    <p className="font-medium text-zinc-700">Data guru tidak ditemukan</p>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Coba ubah kata kunci pencarian atau reset filter di atas.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredList.map((guru, index) => (
                  <tr key={guru.id} className="hover:bg-zinc-50/75 transition-colors">
                    <td className="py-2.5 px-3 text-center font-mono text-zinc-400 tabular-nums">
                      {index + 1}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-zinc-950 leading-snug">{guru.nama}</p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500 mt-0.5">
                        <span className="font-mono">{guru.nip || '—'}</span>
                        <span>·</span>
                        <span>{guru.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'}</span>
                        {guru.nuptk && (
                          <>
                            <span className="hidden sm:inline">·</span>
                            <span className="hidden sm:inline font-mono text-[10px] text-zinc-400">
                              NUPTK {guru.nuptk}
                            </span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-zinc-800">{guru.profesi || '—'}</p>
                      {guru.posisi_struktural && (
                        <p className="text-[11px] font-semibold text-[#CD0B20] mt-0.5 xl:hidden">
                          {guru.posisi_struktural}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getStatusBadgeClass(
                          guru.status_kepegawaian
                        )}`}
                      >
                        {guru.status_kepegawaian}
                      </span>
                      {resolveMasaKerja(guru) && (
                        <p className="text-[10px] text-zinc-400 mt-0.5">{resolveMasaKerja(guru)}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 hidden lg:table-cell max-w-[240px]">
                      <p className="text-zinc-700 truncate">
                        {guru.s2 || guru.s1 || '—'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {guru.sertifikasi_pendidik && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            Serdik
                          </span>
                        )}
                        {guru.sertifikasi_produktif && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-1.5 py-0.5 rounded truncate max-w-[160px]">
                            <Award className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{guru.sertifikasi_produktif}</span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 hidden xl:table-cell">
                      {guru.posisi_struktural ? (
                        <p className="font-semibold text-[#CD0B20] text-[11px]">
                          {guru.posisi_struktural}
                        </p>
                      ) : (
                        <p className="text-[11px] text-zinc-400">
                          {guru.posisi_fungsional || '—'}
                        </p>
                      )}
                      {cleanDash(guru.no_hp) && (
                        <p className="font-mono text-[11px] text-zinc-600 mt-0.5">
                          {guru.no_hp}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {confirmDeleteId === guru.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              Promise.resolve(onDeleteGuru(guru)).catch(() => {});
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[10px] font-semibold text-white bg-[#CD0B20] rounded-md"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[10px] font-medium text-zinc-600 bg-zinc-100 rounded-md"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailTarget(guru)}
                            title="Lihat Biodata Lengkap"
                            className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 transition-colors"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Detail</span>
                          </button>
                          {canCrud && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(guru)}
                                title={`Edit ${guru.nama}`}
                                className="w-7 h-7 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-200/70 inline-flex items-center justify-center"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(guru.id)}
                                title={`Hapus ${guru.nama}`}
                                className="w-7 h-7 rounded-md text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 bg-[#FAFAFB] border-t border-zinc-200 flex items-center justify-between text-[11px] text-zinc-500">
          <span>
            Menampilkan <strong className="text-zinc-800">{filteredList.length}</strong> dari{' '}
            <strong className="text-zinc-800">{guruList.length}</strong> data guru &amp; pimpinan
          </span>
          <span>SMK Telkom Purwokerto</span>
        </div>
      </section>

      {/* Modal Detail Biodata Lengkap Guru */}
      {activeDetail && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailTarget(null)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1.5 w-full bg-[#CD0B20]" />
            <div className="px-5 py-4 border-b border-zinc-100 flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getStatusBadgeClass(
                      activeDetail.status_kepegawaian
                    )}`}
                  >
                    {activeDetail.status_kepegawaian}
                  </span>
                  {activeDetail.kategori &&
                    activeDetail.kategori !== activeDetail.posisi_struktural && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200 text-[11px] font-semibold">
                        {activeDetail.kategori}
                      </span>
                    )}
                  {activeDetail.posisi_struktural && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-[#CD0B20] border border-red-200 text-[11px] font-semibold">
                      {activeDetail.posisi_struktural}
                    </span>
                  )}
                </div>
                <h2 className="font-display text-lg font-bold text-zinc-950 mt-1.5">
                  {activeDetail.nama}
                </h2>
                <p className="text-xs text-zinc-500">
                  {activeDetail.profesi} ·{' '}
                  {activeDetail.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'} · NIP{' '}
                  {activeDetail.nip || '—'}
                  {activeDetail.nik_tg ? ` · NIK TG ${activeDetail.nik_tg}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                aria-label="Tutup biodata"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DetailCard
                  icon={Phone}
                  label="No. HP / WhatsApp"
                  value={cleanDash(activeDetail.no_hp) || '—'}
                  mono
                />
                <DetailCard
                  icon={UserCheck}
                  label="NUPTK"
                  value={activeDetail.nuptk || '—'}
                  mono
                />
                <DetailCard
                  icon={GraduationCap}
                  label="Tempat, Tanggal Lahir"
                  value={
                    activeDetail.tempat_lahir || activeDetail.tgl_lahir
                      ? `${activeDetail.tempat_lahir || '-'}, ${activeDetail.tgl_lahir || '-'}${
                          resolveUsia(activeDetail) ? ` (${resolveUsia(activeDetail)})` : ''
                        }`
                      : '—'
                  }
                />
                <DetailCard
                  icon={Briefcase}
                  label="TMT & Masa Kerja"
                  value={
                    activeDetail.tmt ? (
                      <span className="block space-y-0.5">
                        <span className="block">
                          TMT: {activeDetail.tmt}
                          {resolveMasaKerja(activeDetail)
                            ? ` (${resolveMasaKerja(activeDetail)})`
                            : ''}
                        </span>
                        {activeDetail.tmt_capeg && (
                          <span className="block text-[11px] text-zinc-500">
                            Capeg: {activeDetail.tmt_capeg}
                            {resolveMasaKerjaCapeg(activeDetail)
                              ? ` (${resolveMasaKerjaCapeg(activeDetail)})`
                              : ''}
                          </span>
                        )}
                      </span>
                    ) : (
                      '—'
                    )
                  }
                />
              </div>

              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500">
                  <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                  Alamat Domisili
                </p>
                <p className="text-zinc-900 leading-relaxed">{activeDetail.alamat || '—'}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-white border border-zinc-200 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Pendidikan
                  </p>
                  <p className="text-zinc-900">
                    <span className="font-semibold">S1:</span> {activeDetail.s1 || '—'}
                  </p>
                  <p className="text-zinc-900">
                    <span className="font-semibold">S2:</span> {activeDetail.s2 || '—'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white border border-zinc-200 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Sertifikasi &amp; Jabatan
                  </p>
                  <p className="text-zinc-900">
                    <span className="font-semibold">Sertifikasi Pendidik:</span>{' '}
                    {activeDetail.sertifikasi_pendidik || 'Belum'}
                  </p>
                  <p className="text-zinc-900">
                    <span className="font-semibold">Sertifikasi Produktif:</span>{' '}
                    {activeDetail.sertifikasi_produktif || '—'}
                  </p>
                  <p className="text-zinc-900">
                    <span className="font-semibold">Fungsional:</span>{' '}
                    {activeDetail.posisi_fungsional || '—'}
                    {activeDetail.type_profesional ? ` · ${activeDetail.type_profesional}` : ''}
                  </p>
                  {(activeDetail.posisi_struktural || activeDetail.tmt_posisi) && (
                    <p className="text-zinc-900">
                      <span className="font-semibold">Struktural:</span>{' '}
                      {activeDetail.posisi_struktural || '—'}
                      {activeDetail.tmt_posisi ? ` (TMT ${activeDetail.tmt_posisi})` : ''}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#FAFAFB] border-t border-zinc-200 flex items-center justify-between gap-2">
              {canCrud ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = activeDetail;
                    setDetailTarget(null);
                    openEditModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Data Guru</span>
                </button>
              ) : (
                <span className="text-[11px] text-zinc-400">Mode Lihat Saja</span>
              )}
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="h-9 px-4 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Data Guru */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guru-modal-title"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1.5 w-full bg-[#CD0B20]" />
            <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between gap-3">
              <div>
                <h2 id="guru-modal-title" className="font-display text-base font-bold text-zinc-950">
                  {editingItem ? `Edit Data: ${editingItem.nama}` : 'Tambah Data Guru Baru'}
                </h2>
                <p className="text-[11px] text-zinc-500">
                  Lengkapi biodata kepegawaian, pendidikan, sertifikasi, dan jabatan struktural.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal guru"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#CD0B20] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-zinc-800 mb-1">
                    Nama Lengkap &amp; Gelar <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.nama}
                    onChange={(e) => setForm((p) => ({ ...p, nama: e.target.value }))}
                    placeholder="Contoh: Sutri Aniroh, S.Kom"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">
                    NIP / Username Login
                  </label>
                  <input
                    type="text"
                    value={form.nip}
                    onChange={(e) => setForm((p) => ({ ...p, nip: e.target.value }))}
                    placeholder="Contoh: 23940003"
                    className="w-full h-9 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                  {editingItem &&
                  form.nip.trim() &&
                  form.nip.trim() !== '-' &&
                  form.nip.trim().toLowerCase() !== String(editingItem.nip || '').trim().toLowerCase() ? (
                    <p className="mt-1 text-[10.5px] text-emerald-700 leading-snug">
                      NIP berubah: Username &amp; Password login guru otomatis ikut diperbarui ke{' '}
                      <strong className="font-mono">{form.nip.trim()}</strong>.
                    </p>
                  ) : (
                    <p className="mt-1 text-[10.5px] text-zinc-500 leading-snug">
                      Mengubah NIP otomatis memperbarui username &amp; password login guru.
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label className="inline-flex items-center gap-1 font-semibold text-zinc-800">
                      <KeyRound className="w-3 h-3 text-[#CD0B20]" aria-hidden="true" />
                      <span>Password Login (Opsional)</span>
                    </label>
                    {form.nip.trim().length >= 3 && form.nip.trim() !== '-' && (
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, login_password: p.nip.trim() }))}
                        className="text-[10.5px] font-semibold text-[#CD0B20] hover:underline"
                      >
                        Reset = NIP
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPwd ? 'text' : 'password'}
                      value={form.login_password || ''}
                      onChange={(e) => setForm((p) => ({ ...p, login_password: e.target.value }))}
                      placeholder="Kosongkan jika ikut NIP"
                      className="w-full h-9 pl-3 pr-9 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPwd((prev) => !prev)}
                      aria-label={showLoginPwd ? 'Sembunyikan password' : 'Lihat password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 p-0.5"
                    >
                      {showLoginPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <p className="mt-1 text-[10.5px] text-zinc-500 leading-snug">
                    Isi jika ingin menetapkan password khusus (min. 4 karakter).
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">NIK TG</label>
                  <input
                    type="text"
                    value={form.nik_tg}
                    onChange={(e) => setForm((p) => ({ ...p, nik_tg: e.target.value }))}
                    placeholder="Contoh: 705413 (opsional)"
                    className="w-full h-9 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">NUPTK</label>
                  <input
                    type="text"
                    value={form.nuptk}
                    onChange={(e) => setForm((p) => ({ ...p, nuptk: e.target.value }))}
                    placeholder="16 digit NUPTK (opsional)"
                    className="w-full h-9 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">Kategori</label>
                  <select
                    value={form.kategori || 'Guru'}
                    onChange={(e) => setForm((p) => ({ ...p, kategori: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  >
                    {KATEGORI_GURU_OPTIONS.map((kat) => (
                      <option key={kat} value={kat}>
                        {kat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">
                    Profesi / Mapel Diampu <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.profesi}
                    onChange={(e) => setForm((p) => ({ ...p, profesi: e.target.value }))}
                    placeholder="Contoh: Guru RPL / Guru TKJ / Guru MTK"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">
                    Status Kepegawaian
                  </label>
                  <select
                    value={form.status_kepegawaian}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status_kepegawaian: e.target.value }))
                    }
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  >
                    {STATUS_KEPEGAWAIAN_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">Jenis Kelamin</label>
                  <select
                    value={form.jenis_kelamin}
                    onChange={(e) => setForm((p) => ({ ...p, jenis_kelamin: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">No. HP / WA</label>
                  <input
                    type="text"
                    value={form.no_hp}
                    onChange={(e) => setForm((p) => ({ ...p, no_hp: e.target.value }))}
                    placeholder="08xxxxxxxxxx"
                    className="w-full h-9 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">Tempat Lahir</label>
                  <input
                    type="text"
                    value={form.tempat_lahir}
                    onChange={(e) => setForm((p) => ({ ...p, tempat_lahir: e.target.value }))}
                    placeholder="Contoh: Banyumas"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">Tanggal Lahir</label>
                  <input
                    type="text"
                    value={form.tgl_lahir}
                    onChange={(e) => setForm((p) => ({ ...p, tgl_lahir: e.target.value }))}
                    placeholder="Contoh: 15 May 1992"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-zinc-800 mb-1">Alamat Lengkap</label>
                  <textarea
                    rows={2}
                    value={form.alamat}
                    onChange={(e) => setForm((p) => ({ ...p, alamat: e.target.value }))}
                    placeholder="Alamat domisili sesuai KTP"
                    className="w-full p-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none resize-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">Pendidikan S1</label>
                  <input
                    type="text"
                    value={form.s1}
                    onChange={(e) => setForm((p) => ({ ...p, s1: e.target.value }))}
                    placeholder="Contoh: S1 Teknik Informatika"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">Pendidikan S2</label>
                  <input
                    type="text"
                    value={form.s2}
                    onChange={(e) => setForm((p) => ({ ...p, s2: e.target.value }))}
                    placeholder="Opsional"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">
                    Sertifikasi Pendidik
                  </label>
                  <select
                    value={form.sertifikasi_pendidik ? 'Sertifikasi Pendidik' : ''}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, sertifikasi_pendidik: e.target.value }))
                    }
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  >
                    <option value="">Belum Sertifikasi</option>
                    <option value="Sertifikasi Pendidik">Sudah Tersertifikasi Pendidik</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">
                    Sertifikasi Produktif / Kompetensi
                  </label>
                  <input
                    type="text"
                    value={form.sertifikasi_produktif}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, sertifikasi_produktif: e.target.value }))
                    }
                    placeholder="Contoh: MTCNA / Cyber Security"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">
                    Posisi Struktural
                  </label>
                  <input
                    type="text"
                    value={form.posisi_struktural}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, posisi_struktural: e.target.value }))
                    }
                    placeholder="Contoh: Waka Kurikulum / Kaprodi PPLG"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">
                    TMT Posisi Struktural
                  </label>
                  <input
                    type="text"
                    value={form.tmt_posisi}
                    onChange={(e) => setForm((p) => ({ ...p, tmt_posisi: e.target.value }))}
                    placeholder="Contoh: 01 April 2026"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">
                    Posisi Fungsional
                  </label>
                  <input
                    type="text"
                    value={form.posisi_fungsional}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, posisi_fungsional: e.target.value }))
                    }
                    placeholder="Contoh: Guru Pertama 2 / NJAG"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">
                    Tipe Profesional
                  </label>
                  <input
                    type="text"
                    value={form.type_profesional}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, type_profesional: e.target.value }))
                    }
                    placeholder="Full Time / Part Time (opsional)"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">TMT Masuk</label>
                  <input
                    type="text"
                    value={form.tmt}
                    onChange={(e) => setForm((p) => ({ ...p, tmt: e.target.value }))}
                    placeholder="Contoh: 01 Juli 2014"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-800 mb-1">TMT Capeg</label>
                  <input
                    type="text"
                    value={form.tmt_capeg}
                    onChange={(e) => setForm((p) => ({ ...p, tmt_capeg: e.target.value }))}
                    placeholder="Contoh: 01 Juli 2025 (opsional)"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-zinc-800 mb-1">Masa Kerja (otomatis jika dikosongkan)</label>
                  <input
                    type="text"
                    value={form.masa_kerja}
                    onChange={(e) => setForm((p) => ({ ...p, masa_kerja: e.target.value }))}
                    placeholder="Contoh: 12 Tahun, 5 Bulan"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 px-4 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Tambah Data Guru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailCard({ icon: Icon, label, value, mono = false }) {
  return (
    <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1">
      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500">
        <Icon className="w-3.5 h-3.5 text-zinc-400" />
        {label}
      </p>
      <p className={`text-zinc-900 font-medium ${mono ? 'font-mono' : ''}`}>{value}</p>
    </div>
  );
}
