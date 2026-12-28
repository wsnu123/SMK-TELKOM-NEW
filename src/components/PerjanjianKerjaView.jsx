import { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  FileDown,
  FileSignature,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  buildPerjanjianKerjaPrintHtml,
  generateAutoNomorPerjanjian,
} from '../utils/perjanjianKerjaPrint';
import { downloadHtmlAsWordDoc } from '../utils/exportAndPrint';
import { parseFlexibleDate } from '../seeds/dataGuruSeed';

const STATUS_KONTRAK_OPTIONS = ['Aktif', 'Draft', 'Selesai'];

function normalizeKey(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function calculateAgeFromDateText(dateText) {
  const dt = parseFlexibleDate(dateText);
  if (!dt || Number.isNaN(dt.getTime())) return '';
  const now = new Date();
  let age = now.getFullYear() - dt.getFullYear();
  const m = now.getMonth() - dt.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dt.getDate())) {
    age -= 1;
  }
  return age > 15 && age < 90 ? String(age) : '';
}

function inferJenisKontrakFromGuru(guru) {
  const st = String(guru?.status_kepegawaian || '').toLowerCase();
  if (st.includes('part') || st.includes('paruh') || st.includes('spk')) {
    return 'paruh_waktu';
  }
  return 'full_time';
}

function isContractStatusGuru(guru) {
  const st = String(guru?.status_kepegawaian || '').toLowerCase();
  return (
    st.includes('profesional') ||
    st.includes('full time') ||
    st.includes('part time') ||
    st.includes('paruh') ||
    st.includes('spk') ||
    st.includes('kontrak')
  );
}

function createBaseContractDefaults(jenis = 'full_time', noUrut = '001') {
  const today = new Date().toISOString().slice(0, 10);
  const isParuhWaktu = jenis === 'paruh_waktu';
  const year = new Date().getFullYear();

  return {
    id: null,
    guru_id: null,
    jenis_kontrak: isParuhWaktu ? 'paruh_waktu' : 'full_time',
    no_urut: noUrut,
    nomor_surat: generateAutoNomorPerjanjian(noUrut, today),
    tanggal_perjanjian: today,
    tanggal_penetapan: today,
    status_kontrak: 'Aktif',

    // Pihak Pertama
    nama_kepsek: 'Aris Puji Santoso, S.Kom., M.M',
    nip_kepsek: '07790022',
    sk_kepsek_nomor: '0427/00/DGS-HC02/YPT/2025',
    sk_kepsek_tanggal: '2025-06-27',

    // Pihak Kedua
    nama: '',
    nik: '',
    nip: '',
    jenis_kelamin: 'Perempuan',
    tempat_tanggal_lahir: '',
    umur: '',
    profesi: 'Guru',
    profesi_fungsional: 'Guru',
    pendidikan: '',
    nuptk: '-',
    status_sertifikat_pendidik: 'Belum memiliki',
    pekerjaan_ktp: 'Pegawai Swasta',
    alamat: '',
    alamat_domisili: '',
    posisi_jabatan: '-',
    jabatan_fungsional: 'Non Jabatan Akademik',

    // Lingkup & Jangka Waktu
    tanggal_mulai: `${year}-01-06`,
    tanggal_selesai: isParuhWaktu ? `${year}-06-30` : `${year}-12-31`,
    jangka_waktu: isParuhWaktu ? '6 bulan (1 Semester)' : '12 bulan',
    lokasi_kerja: isParuhWaktu
      ? 'Jl. D.I. Panjaitan No. 128, Purwokerto Kidul, Purwokerto Selatan, Kabupaten Banyumas, Jawa Tengah'
      : 'SMK Telkom Purwokerto',

    // Khusus Paruh Waktu
    mapel_tugas: 'Guru Mata Pelajaran',
    tahun_pelajaran: `${year}/${year + 1}`,
    semester_tahun_pelajaran: `semester Genap Tahun Pelajaran ${year}/${year + 1}`,
    jumlah_jp_minggu: '3',
    menit_per_jp: '45',
    total_jam_minggu: '12',
    maks_jam_hari: '6',
    jadwal_kerja: '07.00 s.d. 15.00 WIB',
    nomor_surat_seleksi: '',
    tanggal_surat_seleksi: today,

    // Penghasilan & Pembayaran
    tunjangan_dasar: '',
    insentif_premium: '',
    tunjangan_fungsional: '',
    tunjangan_struktural: '',
    tunjangan_walas: '',
    uang_kompensasi: '',
    upah_per_jp: 'Rp 100.000',
    tanggal_bayar: '25',

    // Rekening Bank
    nama_bank: 'Mandiri',
    cabang_bank: 'Purwokerto',
    atas_nama_rekening: '',
    nomor_rekening: '',
    npwp: '',
  };
}

function buildAutoContractFromGuru(guru, seqNo, savedOverride = null) {
  const jenis = savedOverride?.jenis_kontrak || inferJenisKontrakFromGuru(guru);
  const noUrut = savedOverride?.no_urut || String(seqNo).padStart(3, '0');
  const defaults = createBaseContractDefaults(jenis, noUrut);

  const ttl = [guru.tempat_lahir, guru.tgl_lahir].filter(Boolean).join(', ');
  const pendidikan = guru.s2 || guru.s1 || '';
  const jk =
    String(guru.jenis_kelamin || '').toUpperCase() === 'L'
      ? 'Laki-laki'
      : String(guru.jenis_kelamin || '').toUpperCase() === 'P'
      ? 'Perempuan'
      : defaults.jenis_kelamin;
  const isGuruCategory = String(guru.kategori || 'Guru').toLowerCase().includes('guru');
  const profesiLabel = String(guru.profesi || guru.kategori || 'Guru').trim();
  const profesiFungsional = isGuruCategory ? 'Guru' : profesiLabel;

  const autoFilled = {
    ...defaults,
    guru_id: String(guru.id || `guru-${guru.nip || seqNo}`),
    status_kepegawaian_guru: String(guru.status_kepegawaian || 'Pegtap'),
    kategori_guru: String(guru.kategori || 'Guru'),
    nama: String(guru.nama || '').trim(),
    nip: String(guru.nip || '').trim(),
    nik: String(guru.nik || '').trim(),
    jenis_kelamin: jk,
    tempat_tanggal_lahir: ttl,
    umur: calculateAgeFromDateText(guru.tgl_lahir),
    profesi: profesiLabel,
    profesi_fungsional: profesiFungsional,
    mapel_tugas: profesiLabel,
    pendidikan,
    nuptk: String(guru.nuptk || '').trim() || '-',
    status_sertifikat_pendidik: guru.sertifikasi_pendidik ? 'Sudah memiliki' : 'Belum memiliki',
    alamat: String(guru.alamat || '').trim(),
    alamat_domisili: String(guru.alamat || '').trim(),
    posisi_jabatan: String(guru.posisi_struktural || '').trim() || '-',
    jabatan_fungsional: String(guru.posisi_fungsional || '').trim() || 'Non Jabatan Akademik',
    atas_nama_rekening: String(guru.nama || '').trim(),
  };

  if (!savedOverride) {
    return {
      ...autoFilled,
      id: null,
      rowKey: `auto-${autoFilled.guru_id}`,
      isSavedInDb: false,
      isContractTarget: isContractStatusGuru(guru),
    };
  }

  return {
    ...autoFilled,
    ...savedOverride,
    id: savedOverride.id,
    guru_id: autoFilled.guru_id,
    status_kepegawaian_guru: autoFilled.status_kepegawaian_guru,
    kategori_guru: autoFilled.kategori_guru,
    rowKey: `saved-${savedOverride.id}`,
    isSavedInDb: true,
    isContractTarget: true,
  };
}

function getNextNoUrut(list = []) {
  let max = 0;
  for (const item of list || []) {
    const n = parseInt(String(item?.no_urut || '').replace(/\D/g, ''), 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return String(max + 1).padStart(3, '0');
}

function formatTanggalShort(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso || '-';
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${m[3]} ${bulan[Number(m[2]) - 1] || m[2]} ${m[1]}`;
}

export default function PerjanjianKerjaView({
  perjanjianList = [],
  guruList = [],
  loading = false,
  canCrud = true,
  onCreatePerjanjian,
  onUpdatePerjanjian,
  onDeletePerjanjian,
  onPrintPerjanjian,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState('KONTRAK_ONLY'); // 'KONTRAK_ONLY' | 'ALL_GURU' | 'SAVED_ONLY'
  const [jenisFilter, setJenisFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(() => createBaseContractDefaults('full_time', '001'));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);

  // Gabungkan otomatis seluruh Data Guru & Karyawan dengan data Perjanjian Kerja yang sudah tersimpan
  const mergedRows = useMemo(() => {
    const savedByGuruId = new Map();
    const savedByNip = new Map();
    const savedByNama = new Map();

    for (const saved of perjanjianList || []) {
      if (!saved) continue;
      if (saved.guru_id) savedByGuruId.set(String(saved.guru_id), saved);
      const nipKey = normalizeKey(saved.nip);
      if (nipKey) savedByNip.set(nipKey, saved);
      const namaKey = normalizeKey(saved.nama);
      if (namaKey && !savedByNama.has(namaKey)) savedByNama.set(namaKey, saved);
    }

    const usedSavedIds = new Set();
    const rows = [];
    let autoSeq = 1;

    for (const guru of guruList || []) {
      if (!guru || !guru.nama) continue;
      const gId = String(guru.id || `guru-${guru.nip || autoSeq}`);
      const gNipKey = normalizeKey(guru.nip);
      const gNamaKey = normalizeKey(guru.nama);

      const matched =
        savedByGuruId.get(gId) ||
        (gNipKey && savedByNip.get(gNipKey)) ||
        (gNamaKey && savedByNama.get(gNamaKey)) ||
        null;

      if (matched?.id) usedSavedIds.add(String(matched.id));
      rows.push(buildAutoContractFromGuru(guru, autoSeq, matched));
      autoSeq += 1;
    }

    // Tambahkan kontrak manual (pegawai baru / eksternal yang belum ada di Data Guru & Karyawan)
    for (const saved of perjanjianList || []) {
      if (!saved || (saved.id && usedSavedIds.has(String(saved.id)))) continue;
      const defaults = createBaseContractDefaults(
        saved.jenis_kontrak || 'full_time',
        saved.no_urut || String(autoSeq).padStart(3, '0')
      );
      rows.unshift({
        ...defaults,
        ...saved,
        status_kepegawaian_guru:
          saved.jenis_kontrak === 'paruh_waktu' ? 'Paruh Waktu (Baru)' : 'Full Time (Baru)',
        kategori_guru: saved.profesi || 'Tenaga Pendidik',
        rowKey: `manual-${saved.id}`,
        isSavedInDb: true,
        isContractTarget: true,
      });
    }

    return rows;
  }, [guruList, perjanjianList]);

  const stats = useMemo(() => {
    const kontrakRows = mergedRows.filter((r) => r.isContractTarget || r.isSavedInDb);
    let fullTime = 0;
    let paruhWaktu = 0;
    let savedCount = 0;
    for (const r of kontrakRows) {
      if (r.jenis_kontrak === 'paruh_waktu') paruhWaktu += 1;
      else fullTime += 1;
      if (r.isSavedInDb) savedCount += 1;
    }
    return {
      totalKontrak: kontrakRows.length,
      totalSemuaGuru: mergedRows.length,
      fullTime,
      paruhWaktu,
      savedCount,
    };
  }, [mergedRows]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedRows.filter((item) => {
      if (scopeFilter === 'KONTRAK_ONLY' && !item.isContractTarget && !item.isSavedInDb) {
        return false;
      }
      if (scopeFilter === 'SAVED_ONLY' && !item.isSavedInDb) {
        return false;
      }
      if (jenisFilter !== 'ALL' && (item.jenis_kontrak || 'full_time') !== jenisFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(item.nama || '').toLowerCase().includes(q) ||
        String(item.nomor_surat || '').toLowerCase().includes(q) ||
        String(item.nik || '').toLowerCase().includes(q) ||
        String(item.nip || '').toLowerCase().includes(q) ||
        String(item.profesi || '').toLowerCase().includes(q) ||
        String(item.status_kepegawaian_guru || '').toLowerCase().includes(q)
      );
    });
  }, [mergedRows, scopeFilter, jenisFilter, searchQuery]);

  const openCreateManualModal = (jenis = 'full_time') => {
    const nextUrut = getNextNoUrut([...(perjanjianList || []), ...mergedRows]);
    setForm(createBaseContractDefaults(jenis, nextUrut));
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (row) => {
    setForm({
      ...createBaseContractDefaults(row.jenis_kontrak || 'full_time', row.no_urut || '001'),
      ...row,
      id: row.isSavedInDb ? row.id : null,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handlePickGuruAutofill = (guruId) => {
    if (!guruId) return;
    const found = (guruList || []).find((g) => String(g.id || g.nip) === String(guruId));
    if (!found) return;
    const auto = buildAutoContractFromGuru(found, form.no_urut || '001', null);
    setForm((prev) => ({
      ...prev,
      guru_id: auto.guru_id,
      nama: auto.nama,
      nip: auto.nip,
      jenis_kelamin: auto.jenis_kelamin,
      tempat_tanggal_lahir: auto.tempat_tanggal_lahir,
      umur: auto.umur,
      pendidikan: auto.pendidikan,
      profesi: auto.profesi,
      profesi_fungsional: auto.profesi_fungsional,
      mapel_tugas: auto.mapel_tugas,
      nuptk: auto.nuptk,
      status_sertifikat_pendidik: auto.status_sertifikat_pendidik,
      alamat: auto.alamat,
      alamat_domisili: auto.alamat_domisili,
      atas_nama_rekening: auto.nama,
      posisi_jabatan: auto.posisi_jabatan,
      jabatan_fungsional: auto.jabatan_fungsional,
    }));
  };

  const handleJenisChange = (nextJenis) => {
    setForm((prev) => {
      const isPw = nextJenis === 'paruh_waktu';
      return {
        ...prev,
        jenis_kontrak: nextJenis,
        jangka_waktu: isPw ? '6 bulan (1 Semester)' : '12 bulan',
        lokasi_kerja: isPw
          ? 'Jl. D.I. Panjaitan No. 128, Purwokerto Kidul, Purwokerto Selatan, Kabupaten Banyumas, Jawa Tengah'
          : 'SMK Telkom Purwokerto',
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!String(form.nama || '').trim()) {
      setFormError('Nama lengkap Pihak Kedua wajib diisi.');
      return;
    }
    if (!String(form.nomor_surat || '').trim()) {
      setFormError('Nomor Perjanjian Kerja wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const {
        rowKey: _rk,
        isSavedInDb: _isSaved,
        isContractTarget: _isTarget,
        status_kepegawaian_guru: _stGuru,
        kategori_guru: _katGuru,
        ...cleanForm
      } = form;

      const payload = {
        ...cleanForm,
        nama: String(form.nama || '').trim(),
        nomor_surat: String(form.nomor_surat || '').trim(),
        atas_nama_rekening: String(form.atas_nama_rekening || form.nama || '').trim(),
      };

      if (form.id) {
        await onUpdatePerjanjian(form.id, payload);
      } else {
        await onCreatePerjanjian(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err?.message || 'Gagal menyimpan Perjanjian Kerja.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadWord = (item) => {
    const html = buildPerjanjianKerjaPrintHtml(item);
    const slugNama = String(item.nama || 'pegawai')
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '_');
    const jenisSlug = item.jenis_kontrak === 'paruh_waktu' ? 'Paruh_Waktu' : 'Full_Time';
    downloadHtmlAsWordDoc(html, `Perjanjian_Kerja_${jenisSlug}_${slugNama}`);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem?.id || !onDeletePerjanjian) return;
    setDeletingId(confirmDeleteItem.id);
    try {
      await onDeletePerjanjian(confirmDeleteItem);
      setConfirmDeleteItem(null);
    } finally {
      setDeletingId(null);
    }
  };

  const isParuhWaktu = form.jenis_kontrak === 'paruh_waktu';

  return (
    <div className="space-y-6">
      {/* Header Utama */}
      <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-2xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#CD0B20] to-[#9E0618] text-white flex items-center justify-center shrink-0 shadow-sm">
            <FileSignature className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-zinc-950 tracking-tight">
                Perjanjian Kerja Pegawai &amp; Tenaga Pendidik
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Sparkles className="w-3 h-3" />
                Otomatis dari Data Guru &amp; Karyawan
              </span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
              Seluruh identitas pegawai (Nama, NIP, TTL, Pendidikan, NUPTK, Alamat, Profesi) diambil
              otomatis dari <strong>Data Guru &amp; TPA</strong>. Langsung klik <strong>Cetak</strong> /{' '}
              <strong>Word</strong> atau <strong>Atur Kontrak</strong> untuk melengkapi gaji &amp; rekening.
            </p>
          </div>
        </div>

        {canCrud && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openCreateManualModal('full_time')}
              className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah PK Full Time</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateManualModal('paruh_waktu')}
              className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-bold text-zinc-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-700" />
              <span>Tambah PK Paruh Waktu</span>
            </button>
          </div>
        )}
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-zinc-500">Pegawai Kontrak (Auto)</p>
            <p className="font-display text-xl font-extrabold text-zinc-950">{stats.totalKontrak}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-zinc-500">Full Time</p>
            <p className="font-display text-xl font-extrabold text-zinc-950">{stats.fullTime}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-zinc-500">Paruh Waktu / SPK</p>
            <p className="font-display text-xl font-extrabold text-zinc-950">{stats.paruhWaktu}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-zinc-500">Sudah Dilengkapi</p>
            <p className="font-display text-xl font-extrabold text-zinc-950">{stats.savedCount}</p>
          </div>
        </div>
      </div>

      {/* Tabel Otomatis dari Data Guru & Karyawan */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama guru/karyawan, NIP, profesi, atau nomor surat..."
              className="w-full h-9 pl-9 pr-3 text-xs sm:text-sm bg-zinc-50/80 border border-zinc-200 rounded-xl focus:bg-white focus:border-[#CD0B20] outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              aria-label="Filter sumber pegawai"
              className="h-9 px-3 text-xs font-semibold bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none cursor-pointer"
            >
              <option value="KONTRAK_ONLY">
                Pegawai Kontrak / Full Time / SPK ({stats.totalKontrak})
              </option>
              <option value="ALL_GURU">
                Semua Guru &amp; Karyawan ({stats.totalSemuaGuru})
              </option>
              <option value="SAVED_ONLY">
                Sudah Dilengkapi / Tersimpan ({stats.savedCount})
              </option>
            </select>

            <select
              value={jenisFilter}
              onChange={(e) => setJenisFilter(e.target.value)}
              aria-label="Filter jenis template perjanjian"
              className="h-9 px-3 text-xs font-semibold bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none cursor-pointer"
            >
              <option value="ALL">Semua Template</option>
              <option value="full_time">Full Time (10 Pasal)</option>
              <option value="paruh_waktu">Paruh Waktu (17 Pasal)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Pegawai (Data Guru &amp; TPA)</th>
                <th className="py-3 px-3">Template &amp; Nomor</th>
                <th className="py-3 px-3">Pendidikan &amp; TTL</th>
                <th className="py-3 px-3">Masa Kerja</th>
                <th className="py-3 px-3">Status Data</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {loading && filteredList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-zinc-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#CD0B20]" />
                    Memuat data guru &amp; karyawan...
                  </td>
                </tr>
              ) : filteredList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-zinc-500">
                    <FileText className="w-8 h-8 mx-auto mb-2 text-zinc-300" />
                    <p className="font-semibold text-zinc-700">
                      Tidak ada pegawai yang cocok dengan filter pencarian.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => {
                  const isPw = item.jenis_kontrak === 'paruh_waktu';
                  return (
                    <tr key={item.rowKey} className="hover:bg-zinc-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-zinc-950">{item.nama || '-'}</p>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          {item.profesi || '-'}
                          {item.nip ? ` · NIP ${item.nip}` : ''}
                          {item.status_kepegawaian_guru ? ` · ${item.status_kepegawaian_guru}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="mb-1">
                          {isPw ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              <Clock className="w-3 h-3" />
                              Paruh Waktu (17 Pasal)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-red-50 text-[#CD0B20] border border-red-200">
                              <Briefcase className="w-3 h-3" />
                              Full Time (10 Pasal)
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[11px] text-zinc-600">{item.nomor_surat || '-'}</p>
                      </td>
                      <td className="py-3.5 px-3 max-w-[220px]">
                        <p className="text-zinc-800 truncate">{item.pendidikan || '-'}</p>
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                          {item.tempat_tanggal_lahir || '-'}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap text-zinc-700">
                        <div>
                          {formatTanggalShort(item.tanggal_mulai)} s.d.{' '}
                          {formatTanggalShort(item.tanggal_selesai)}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {isPw ? `${item.jumlah_jp_minggu || 3} JP/mgg` : item.jangka_waktu || '12 bulan'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {item.isSavedInDb ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            Tersimpan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                            <Sparkles className="w-3 h-3" />
                            Auto Data Guru
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canCrud && (
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              title="Atur nomor, gaji, rekening & detail kontrak"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-red-50 hover:text-[#CD0B20] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Atur</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onPrintPerjanjian && onPrintPerjanjian(item)}
                            title="Pratinjau & Cetak / Simpan PDF"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] transition-colors cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Cetak</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadWord(item)}
                            title="Unduh Format Word (.doc)"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer"
                          >
                            <FileDown className="w-4 h-4" />
                          </button>
                          {canCrud && item.isSavedInDb && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteItem(item)}
                              title="Reset / Hapus data tersimpan"
                              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Atur / Tambah Perjanjian Kerja */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="font-display text-base font-bold text-zinc-950">
                  {form.nama ? `Atur Perjanjian Kerja — ${form.nama}` : 'Tambah Perjanjian Kerja Baru'}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Identitas pegawai sudah terisi otomatis dari Data Guru &amp; Karyawan. Lengkapi NIK,
                  gaji/tunjangan, dan rekening lalu simpan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              id="perjanjian-kerja-form"
              onSubmit={handleSubmit}
              className="overflow-y-auto p-6 space-y-5"
            >
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#CD0B20]">
                  {formError}
                </div>
              )}

              {/* Pemilih Jenis Template + Auto-Fill Data Guru */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 rounded-xl bg-zinc-50 border border-zinc-200">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Jenis Template Perjanjian Kerja
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleJenisChange('full_time')}
                      className={`h-10 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        !isParuhWaktu
                          ? 'bg-[#CD0B20] border-[#CD0B20] text-white'
                          : 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      Full Time (10 Pasal)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJenisChange('paruh_waktu')}
                      className={`h-10 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        isParuhWaktu
                          ? 'bg-amber-600 border-amber-600 text-white'
                          : 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      Paruh Waktu (17 Pasal)
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Ganti / Tarik Ulang dari Data Guru &amp; Karyawan</span>
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => handlePickGuruAutofill(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none cursor-pointer"
                  >
                    <option value="">-- Pilih guru/karyawan untuk auto-isi identitas --</option>
                    {(guruList || [])
                      .filter((g) => g?.nama)
                      .map((g, idx) => (
                        <option key={`ag-${g.id || g.nip || idx}`} value={g.id || g.nip}>
                          {g.nama} {g.nip ? `(${g.nip})` : ''} · {g.status_kepegawaian || 'Pegawai'}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* 1. Nomor & Tanggal Dokumen */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-900 border-b border-zinc-200 pb-1.5">
                  1. Nomor, Tanggal &amp; Pihak Pertama
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      No. Urut
                    </label>
                    <input
                      type="text"
                      value={form.no_urut}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((p) => ({
                          ...p,
                          no_urut: val,
                          nomor_surat: generateAutoNomorPerjanjian(val, p.tanggal_perjanjian),
                        }));
                      }}
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Nomor Perjanjian Kerja *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.nomor_surat}
                      onChange={(e) => setForm((p) => ({ ...p, nomor_surat: e.target.value }))}
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Status Kontrak
                    </label>
                    <select
                      value={form.status_kontrak}
                      onChange={(e) => setForm((p) => ({ ...p, status_kontrak: e.target.value }))}
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    >
                      {STATUS_KONTRAK_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Tanggal Perjanjian (otomatis terbilang)
                    </label>
                    <input
                      type="date"
                      value={form.tanggal_perjanjian}
                      onChange={(e) => {
                        const dt = e.target.value;
                        setForm((p) => ({
                          ...p,
                          tanggal_perjanjian: dt,
                          tanggal_penetapan: p.tanggal_penetapan || dt,
                          nomor_surat: p.id ? p.nomor_surat : generateAutoNomorPerjanjian(p.no_urut, dt),
                        }));
                      }}
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Nama Kepala Sekolah (Pihak Pertama)
                    </label>
                    <input
                      type="text"
                      value={form.nama_kepsek}
                      onChange={(e) => setForm((p) => ({ ...p, nama_kepsek: e.target.value }))}
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      NIP Kepala Sekolah
                    </label>
                    <input
                      type="text"
                      value={form.nip_kepsek}
                      onChange={(e) => setForm((p) => ({ ...p, nip_kepsek: e.target.value }))}
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                </div>

                {isParuhWaktu && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Nomor SK Direktur Utama (Kepala Sekolah)
                      </label>
                      <input
                        type="text"
                        value={form.sk_kepsek_nomor}
                        onChange={(e) => setForm((p) => ({ ...p, sk_kepsek_nomor: e.target.value }))}
                        placeholder="0427/00/DGS-HC02/YPT/2025"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Tanggal SK Direktur Utama
                      </label>
                      <input
                        type="date"
                        value={form.sk_kepsek_tanggal}
                        onChange={(e) => setForm((p) => ({ ...p, sk_kepsek_tanggal: e.target.value }))}
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Identitas Pihak Kedua */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-900 border-b border-zinc-200 pb-1.5">
                  2. Identitas Pihak Kedua (Otomatis dari Data Guru &amp; Karyawan)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Nama Lengkap &amp; Gelar *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.nama}
                      onChange={(e) => setForm((p) => ({ ...p, nama: e.target.value }))}
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      NIK (KTP)
                    </label>
                    <input
                      type="text"
                      value={form.nik}
                      onChange={(e) => setForm((p) => ({ ...p, nik: e.target.value }))}
                      placeholder="16 digit NIK KTP"
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      NIP Pegawai
                    </label>
                    <input
                      type="text"
                      value={form.nip}
                      onChange={(e) => setForm((p) => ({ ...p, nip: e.target.value }))}
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Tempat, Tanggal Lahir
                    </label>
                    <input
                      type="text"
                      value={form.tempat_tanggal_lahir}
                      onChange={(e) => setForm((p) => ({ ...p, tempat_tanggal_lahir: e.target.value }))}
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Pendidikan Terakhir
                    </label>
                    <input
                      type="text"
                      value={form.pendidikan}
                      onChange={(e) => setForm((p) => ({ ...p, pendidikan: e.target.value }))}
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                </div>

                {isParuhWaktu && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Jenis Kelamin
                      </label>
                      <select
                        value={form.jenis_kelamin}
                        onChange={(e) => setForm((p) => ({ ...p, jenis_kelamin: e.target.value }))}
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      >
                        <option value="Laki-laki">Laki-laki</option>
                        <option value="Perempuan">Perempuan</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Umur (tahun)
                      </label>
                      <input
                        type="text"
                        value={form.umur}
                        onChange={(e) => setForm((p) => ({ ...p, umur: e.target.value }))}
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        NUPTK
                      </label>
                      <input
                        type="text"
                        value={form.nuptk}
                        onChange={(e) => setForm((p) => ({ ...p, nuptk: e.target.value }))}
                        className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Status Sertifikat Pendidik
                      </label>
                      <input
                        type="text"
                        value={form.status_sertifikat_pendidik}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, status_sertifikat_pendidik: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Alamat {isParuhWaktu ? 'sesuai KTP' : 'Lengkap'}
                    </label>
                    <input
                      type="text"
                      value={form.alamat}
                      onChange={(e) => setForm((p) => ({ ...p, alamat: e.target.value }))}
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  {isParuhWaktu ? (
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Alamat Domisili
                      </label>
                      <input
                        type="text"
                        value={form.alamat_domisili}
                        onChange={(e) => setForm((p) => ({ ...p, alamat_domisili: e.target.value }))}
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Profesi / Fungsional
                      </label>
                      <input
                        type="text"
                        value={form.profesi_fungsional}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, profesi_fungsional: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Masa Pekerjaan & Lingkup Penugasan */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-900 border-b border-zinc-200 pb-1.5">
                  3. Masa Pekerjaan &amp; Lingkup Penugasan
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Tanggal Mulai Kontrak
                    </label>
                    <input
                      type="date"
                      value={form.tanggal_mulai}
                      onChange={(e) => setForm((p) => ({ ...p, tanggal_mulai: e.target.value }))}
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Tanggal Selesai Kontrak
                    </label>
                    <input
                      type="date"
                      value={form.tanggal_selesai}
                      onChange={(e) => setForm((p) => ({ ...p, tanggal_selesai: e.target.value }))}
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Tanggal Penetapan Pertelaan
                    </label>
                    <input
                      type="date"
                      value={form.tanggal_penetapan}
                      onChange={(e) => setForm((p) => ({ ...p, tanggal_penetapan: e.target.value }))}
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                </div>

                {!isParuhWaktu ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Jangka Waktu
                      </label>
                      <input
                        type="text"
                        value={form.jangka_waktu}
                        onChange={(e) => setForm((p) => ({ ...p, jangka_waktu: e.target.value }))}
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Posisi / Jabatan
                      </label>
                      <input
                        type="text"
                        value={form.posisi_jabatan}
                        onChange={(e) => setForm((p) => ({ ...p, posisi_jabatan: e.target.value }))}
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Lokasi Kerja
                      </label>
                      <input
                        type="text"
                        value={form.lokasi_kerja}
                        onChange={(e) => setForm((p) => ({ ...p, lokasi_kerja: e.target.value }))}
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Penugasan / Mata Pelajaran
                        </label>
                        <input
                          type="text"
                          value={form.mapel_tugas}
                          onChange={(e) => setForm((p) => ({ ...p, mapel_tugas: e.target.value }))}
                          className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Tahun Pelajaran
                        </label>
                        <input
                          type="text"
                          value={form.tahun_pelajaran}
                          onChange={(e) => setForm((p) => ({ ...p, tahun_pelajaran: e.target.value }))}
                          className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Semester &amp; Tahun Pelajaran
                        </label>
                        <input
                          type="text"
                          value={form.semester_tahun_pelajaran}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, semester_tahun_pelajaran: e.target.value }))
                          }
                          className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Beban JP / Minggu
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="23"
                          value={form.jumlah_jp_minggu}
                          onChange={(e) => setForm((p) => ({ ...p, jumlah_jp_minggu: e.target.value }))}
                          className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Menit per JP
                        </label>
                        <input
                          type="number"
                          min="20"
                          max="90"
                          value={form.menit_per_jp}
                          onChange={(e) => setForm((p) => ({ ...p, menit_per_jp: e.target.value }))}
                          className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Jadwal Kerja
                        </label>
                        <input
                          type="text"
                          value={form.jadwal_kerja}
                          onChange={(e) => setForm((p) => ({ ...p, jadwal_kerja: e.target.value }))}
                          className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Nomor Surat Pemberitahuan Lolos Seleksi
                        </label>
                        <input
                          type="text"
                          value={form.nomor_surat_seleksi}
                          onChange={(e) => setForm((p) => ({ ...p, nomor_surat_seleksi: e.target.value }))}
                          className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Tanggal Surat Lolos Seleksi
                        </label>
                        <input
                          type="date"
                          value={form.tanggal_surat_seleksi}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, tanggal_surat_seleksi: e.target.value }))
                          }
                          className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* 4. Penghasilan & Rekening Bank */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-900 border-b border-zinc-200 pb-1.5">
                  4. Penghasilan (Pertelaan) &amp; Rekening Pembayaran
                </h4>

                {!isParuhWaktu ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Tunjangan Dasar
                      </label>
                      <input
                        type="text"
                        value={form.tunjangan_dasar}
                        onChange={(e) => setForm((p) => ({ ...p, tunjangan_dasar: e.target.value }))}
                        placeholder="Contoh: Rp 3.000.000"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Insentif Premium
                      </label>
                      <input
                        type="text"
                        value={form.insentif_premium}
                        onChange={(e) => setForm((p) => ({ ...p, insentif_premium: e.target.value }))}
                        placeholder="Contoh: Rp 500.000"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Tunjangan Fungsional
                      </label>
                      <input
                        type="text"
                        value={form.tunjangan_fungsional}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, tunjangan_fungsional: e.target.value }))
                        }
                        placeholder="Contoh: Rp 350.000"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Tunjangan Struktural
                      </label>
                      <input
                        type="text"
                        value={form.tunjangan_struktural}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, tunjangan_struktural: e.target.value }))
                        }
                        placeholder="-"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Tunjangan Wali Kelas
                      </label>
                      <input
                        type="text"
                        value={form.tunjangan_walas}
                        onChange={(e) => setForm((p) => ({ ...p, tunjangan_walas: e.target.value }))}
                        placeholder="Kosongkan jika bukan Wali Kelas"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                      <p className="text-[10px] mt-1 text-zinc-500 leading-snug">
                        {String(form.tunjangan_walas || '').trim() &&
                        !['-', '0', 'rp 0', 'rp0', 'nihil', 'tidak', 'tidak ada'].includes(
                          String(form.tunjangan_walas || '').trim().toLowerCase()
                        ) ? (
                          <span className="text-emerald-700 font-semibold">
                            ✓ Bagian Tugas &amp; Tunjangan Wali Kelas otomatis muncul di kontrak
                          </span>
                        ) : (
                          <span>Kosong = bagian Wali Kelas otomatis tidak ditampilkan</span>
                        )}
                      </p>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Uang Kompensasi (Opsional)
                      </label>
                      <input
                        type="text"
                        value={form.uang_kompensasi}
                        onChange={(e) => setForm((p) => ({ ...p, uang_kompensasi: e.target.value }))}
                        placeholder="Sesuai Pasal 4 ayat (3)"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Upah per Jam Pelajaran (JP)
                      </label>
                      <input
                        type="text"
                        value={form.upah_per_jp}
                        onChange={(e) => setForm((p) => ({ ...p, upah_per_jp: e.target.value }))}
                        placeholder="Rp 100.000"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Tanggal Pembayaran Setiap Bulan
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="31"
                        value={form.tanggal_bayar}
                        onChange={(e) => setForm((p) => ({ ...p, tanggal_bayar: e.target.value }))}
                        placeholder="25"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Nama Bank
                    </label>
                    <input
                      type="text"
                      value={form.nama_bank}
                      onChange={(e) => setForm((p) => ({ ...p, nama_bank: e.target.value }))}
                      placeholder="Mandiri / BNI / BRI"
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Cabang
                    </label>
                    <input
                      type="text"
                      value={form.cabang_bank}
                      onChange={(e) => setForm((p) => ({ ...p, cabang_bank: e.target.value }))}
                      placeholder="Purwokerto"
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Atas Nama
                    </label>
                    <input
                      type="text"
                      value={form.atas_nama_rekening}
                      onChange={(e) => setForm((p) => ({ ...p, atas_nama_rekening: e.target.value }))}
                      placeholder="Otomatis nama pegawai"
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Nomor Rekening
                    </label>
                    <input
                      type="text"
                      value={form.nomor_rekening}
                      onChange={(e) => setForm((p) => ({ ...p, nomor_rekening: e.target.value }))}
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      NPWP {isParuhWaktu ? '/ NIK' : ''}
                    </label>
                    <input
                      type="text"
                      value={form.npwp}
                      onChange={(e) => setForm((p) => ({ ...p, npwp: e.target.value }))}
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                </div>
              </div>
            </form>

            <div className="px-6 py-3.5 border-t border-zinc-200 bg-zinc-50/50 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                form="perjanjian-kerja-form"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Simpan Data Kontrak</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {confirmDeleteItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-zinc-950">
              Hapus Data Kontrak Tersimpan?
            </h3>
            <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
              Data Perjanjian Kerja tersimpan untuk <strong>{confirmDeleteItem.nama}</strong> akan
              dihapus (data induk guru tetap aman dan kembali ke mode otomatis).
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => setConfirmDeleteItem(null)}
                className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {deletingId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
