import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Pencil,
  Printer,
  ScrollText,
  Send,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { buildStudentDirectory, formatStudentNisNisn } from '../utils/directoryAutoFill';
import {
  autoFormatFieldByName,
  formatIdNumber,
  formatKelas,
  formatPersonName,
  formatSuratRecord,
} from '../utils/letterAutoFormat';
import { formatHariTanggalRentang, getHariIndonesia } from '../utils/exportAndPrint';

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

function createEmptyForm() {
  const today = getTodayIso();
  return {
    kota_surat: 'Purwokerto',
    tgl_surat: today,
    lampiran: '-',
    perihal: 'Rekomendasi Dispensasi / Izin',
    penerima_tujuan: '',
    nama_sekolah: 'SMK Telkom Purwokerto',
    tempat_tujuan: 'di Tempat',
    nama_kegiatan: '',
    penyelenggara: '',
    tgl_kegiatan_mulai: today,
    tgl_kegiatan_selesai: '',
    tanggal_kegiatan: formatHariTanggalRentang(today, ''),
    jam_mulai: '08:00',
    jam_selesai: '12:00',
    jam_sampai_selesai: true,
    waktu_kegiatan: '08.00 WIB s.d. Selesai',
    tempat_kegiatan: '',
    keterangan_kegiatan: '',
    daftar_peserta: [{ nama: '', nis: '', kelas: '' }],
  };
}

export default function DispenSiswaView({
  user,
  dispenSiswaList = [],
  siswaList = [],
  siswaIndividuList = [],
  loading = false,
  onCreateDispenSiswa,
  onUpdateDispenSiswa,
  onDeleteDispenSiswa,
  onPrintDispenSiswa,
  onNavigateDashboard,
  showToast,
}) {
  const [form, setForm] = useState(() => createEmptyForm());
  const [editingItem, setEditingItem] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [mobileTab, setMobileTab] = useState('buat'); // 'buat' | 'riwayat'
  const [quickKelasFilter, setQuickKelasFilter] = useState('');
  const [quickSelectedStudentId, setQuickSelectedStudentId] = useState('');

  const { allStudents, kelasOptions, findStudentByName, findStudentByNisOrNisn } = useMemo(
    () => buildStudentDirectory(siswaIndividuList, siswaList),
    [siswaIndividuList, siswaList]
  );

  const quickFilteredStudents = useMemo(() => {
    const base = quickKelasFilter
      ? allStudents.filter((s) => s.kelas === quickKelasFilter)
      : allStudents;
    return [...base].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }, [allStudents, quickKelasFilter]);

  const mySubmissions = useMemo(() => {
    const myNip = String(user?.nip || '').trim().toLowerCase();
    return dispenSiswaList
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
  }, [dispenSiswaList, user?.nip]);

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
              nis: formatStudentNisNisn(matched) || row.nis,
              kelas: matched.kelas || row.kelas,
            };
          }
        } else if (field === 'nis') {
          const matched = findStudentByNisOrNisn(value);
          if (matched) {
            return {
              ...row,
              nis: formatStudentNisNisn(matched) || value,
              nama: matched.nama || row.nama,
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
              nis: row.nis && row.nis.trim() ? formatIdNumber(row.nis) : formatStudentNisNisn(matched),
              kelas: row.kelas && row.kelas.trim() ? row.kelas : matched.kelas,
            };
          }
          const formattedName = formatPersonName(val);
          return formattedName === val ? row : { ...row, nama: formattedName };
        }
        if (field === 'nis') {
          const matched = findStudentByNisOrNisn(val);
          if (matched) {
            return {
              ...row,
              nis: formatStudentNisNisn(matched) || formatIdNumber(val),
              nama: row.nama && row.nama.trim() ? row.nama : matched.nama,
              kelas: row.kelas && row.kelas.trim() ? row.kelas : matched.kelas,
            };
          }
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
        showToast?.('error', `Siswa "${picked.nama}" sudah ada di daftar.`);
        return prev;
      }
      const emptyIdx = current.findIndex(
        (r) =>
          !String(r.nama || '').trim() &&
          !String(r.kelas || '').trim() &&
          !String(r.nis || '').trim()
      );
      const nextEntry = { nama: picked.nama, nis: formatStudentNisNisn(picked), kelas: picked.kelas };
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
      daftar_peserta: [...prev.daftar_peserta, { nama: '', nis: '', kelas: quickKelasFilter || '' }],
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
            nis: String(p.nis || ''),
            kelas: String(p.kelas || ''),
          }))
        : [{ nama: '', nis: '', kelas: '' }];

    const itemMulai =
      item.tgl_kegiatan_mulai ||
      (/^\d{4}-\d{2}-\d{2}$/.test(String(item.tanggal_kegiatan || '').trim())
        ? String(item.tanggal_kegiatan).trim()
        : '');
    const itemSelesai = item.tgl_kegiatan_selesai || '';
    const rawWaktu = String(item.waktu_kegiatan || '').trim();
    const isSdSelesai =
      /^selesai$/i.test(String(item.jam_selesai || '').trim()) ||
      /s\.?d\.?\s*selesai/i.test(rawWaktu);
    const timeMatches = rawWaktu.match(/\d{1,2}[:.]\d{2}/g) || [];
    const parsedJamMulai =
      item.jam_mulai || (timeMatches[0] ? timeMatches[0].replace('.', ':').padStart(5, '0') : '08:00');
    const parsedJamSelesai =
      item.jam_selesai && item.jam_selesai !== 'selesai'
        ? item.jam_selesai
        : timeMatches[1]
        ? timeMatches[1].replace('.', ':').padStart(5, '0')
        : '12:00';

    setEditingItem(item);
    setForm({
      kota_surat: item.kota_surat || 'Purwokerto',
      tgl_surat: item.tgl_surat || getTodayIso(),
      lampiran: item.lampiran || '-',
      perihal: item.perihal || 'Rekomendasi Dispensasi / Izin',
      penerima_tujuan: item.penerima_tujuan || '',
      nama_sekolah: item.nama_sekolah || 'SMK Telkom Purwokerto',
      tempat_tujuan: 'di Tempat',
      nama_kegiatan: item.nama_kegiatan || '',
      penyelenggara: item.penyelenggara || '',
      tgl_kegiatan_mulai: itemMulai,
      tgl_kegiatan_selesai: itemSelesai,
      tanggal_kegiatan: itemMulai
        ? formatHariTanggalRentang(itemMulai, itemSelesai)
        : item.tanggal_kegiatan || '',
      jam_mulai: parsedJamMulai,
      jam_selesai: parsedJamSelesai,
      jam_sampai_selesai: isSdSelesai,
      waktu_kegiatan: rawWaktu || '08.00 WIB s.d. Selesai',
      tempat_kegiatan: item.tempat_kegiatan || '',
      keterangan_kegiatan:
        item.keterangan_kegiatan && item.keterangan_kegiatan !== '-'
          ? item.keterangan_kegiatan
          : item.keterangan_tambahan || '',
      daftar_peserta: rows,
    });
    setErrors({});
    setMobileTab('buat');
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
    if (form.perihal.trim().length < 3) next.perihal = 'Hal / Perihal surat wajib diisi.';
    if (form.penerima_tujuan.trim().length < 2) {
      next.penerima_tujuan = 'Tujuan Kepada Yth. (mis. Bapak/Ibu Guru Kelas ...) wajib diisi.';
    }
    if (!form.nama_sekolah.trim()) next.nama_sekolah = 'Nama sekolah wajib diisi.';
    if (form.nama_kegiatan.trim().length < 3) {
      next.nama_kegiatan = 'Nama kegiatan / lomba wajib diisi.';
    }
    if (form.penyelenggara.trim().length < 2) {
      next.penyelenggara = 'Penyelenggara kegiatan wajib diisi.';
    }
    const hasDate =
      Boolean(form.tgl_kegiatan_mulai && /^\d{4}-\d{2}-\d{2}$/.test(form.tgl_kegiatan_mulai)) ||
      form.tanggal_kegiatan.trim().length >= 2;
    if (!hasDate) {
      next.tanggal_kegiatan = 'Tanggal mulai kegiatan wajib dipilih.';
    }
    const hasWaktu = Boolean(String(form.jam_mulai || '').trim()) || form.waktu_kegiatan.trim().length >= 2;
    if (!hasWaktu) {
      next.waktu_kegiatan = 'Waktu kegiatan wajib diisi.';
    }
    if (form.tempat_kegiatan.trim().length < 2) {
      next.tempat_kegiatan = 'Tempat kegiatan wajib diisi.';
    }

    const cleanPeserta = form.daftar_peserta
      .map((p) => ({
        nama: p.nama.trim(),
        nis: p.nis.trim(),
        kelas: p.kelas.trim(),
      }))
      .filter((p) => p.nama || p.nis || p.kelas);

    if (cleanPeserta.length === 0) {
      next.daftar_peserta = 'Minimal 1 peserta didik wajib diisi.';
    } else if (cleanPeserta.some((p) => !p.nama || !p.nis || !p.kelas)) {
      next.daftar_peserta = 'Lengkapi Nama, NIS, dan Kelas pada setiap baris peserta.';
    }

    return { nextErrors: next, cleanPeserta };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { nextErrors, cleanPeserta } = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      showToast?.('error', 'Mohon lengkapi seluruh kolom wajib pada formulir Surat Dispen Siswa.');
      return;
    }

    setSubmitting(true);
    try {
      const cleanMulai = /^\d{4}-\d{2}-\d{2}$/.test(String(form.tgl_kegiatan_mulai || ''))
        ? form.tgl_kegiatan_mulai
        : '';
      const cleanSelesai =
        cleanMulai &&
        /^\d{4}-\d{2}-\d{2}$/.test(String(form.tgl_kegiatan_selesai || '')) &&
        form.tgl_kegiatan_selesai >= cleanMulai
          ? form.tgl_kegiatan_selesai
          : '';
      const resolvedTanggalText = cleanMulai
        ? formatHariTanggalRentang(cleanMulai, cleanSelesai)
        : form.tanggal_kegiatan.trim();
      const jm = String(form.jam_mulai || '').trim() || '08:00';
      const js = String(form.jam_selesai || '').trim() || '12:00';
      const resolvedWaktu = form.jam_sampai_selesai
        ? `${jm.replace(':', '.')} WIB s.d. Selesai`
        : `${jm.replace(':', '.')} - ${js.replace(':', '.')} WIB`;

      const payload = formatSuratRecord({
        jenis_template: 'dispen_siswa',
        kota_surat: form.kota_surat.trim(),
        tgl_surat: form.tgl_surat.trim(),
        lampiran: form.lampiran.trim() || '-',
        perihal: form.perihal.trim() || 'Rekomendasi Dispensasi / Izin',
        penerima_tujuan: form.penerima_tujuan.trim(),
        nama_sekolah: form.nama_sekolah.trim(),
        tempat_tujuan: 'di Tempat',
        nama_kegiatan: form.nama_kegiatan.trim(),
        penyelenggara: form.penyelenggara.trim(),
        tgl_kegiatan_mulai: cleanMulai,
        tgl_kegiatan_selesai: cleanSelesai,
        tanggal_kegiatan: resolvedTanggalText,
        jam_mulai: jm,
        jam_selesai: form.jam_sampai_selesai ? 'selesai' : js,
        waktu_kegiatan: resolvedWaktu,
        tempat_kegiatan: form.tempat_kegiatan.trim(),
        keterangan_kegiatan: form.keterangan_kegiatan.trim() || '-',
        daftar_peserta: cleanPeserta,
        unit_pengirim: user?.unit || 'Kesiswaan/SIS',
      });

      if (editingItem) {
        await onUpdateDispenSiswa(editingItem, payload);
        setEditingItem(null);
      } else {
        await onCreateDispenSiswa(payload);
      }
      setForm(createEmptyForm());
      setErrors({});
      setMobileTab('riwayat');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteDispenSiswa(deleteTarget);
      if (editingItem?.id === deleteTarget.id) {
        handleCancelEdit();
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4 lg:space-y-8">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="hidden lg:flex items-center gap-1.5 text-xs text-zinc-500">
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="hover:text-[#CD0B20] transition-colors"
            >
              Surat Keluar
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">Surat Dispen Siswa</span>
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 leading-tight">
            <span className="lg:hidden">Dispen Siswa</span>
            <span className="hidden lg:inline">Surat Dispen Siswa</span>
          </h1>
          <p className="hidden lg:block text-sm text-zinc-500">
            Isi seluruh data rekomendasi dispensasi / izin siswa sesuai template resmi sekolah. Nomor surat dan penandatangan ditetapkan oleh Petugas Administrasi saat ACC.
          </p>
        </div>
      </div>

      {/* Ringkasan & 2 Tab Besar Mobile (Ramah Lansia) */}
      <div className="lg:hidden space-y-3">
        <section
          aria-label="Ringkasan Dispen Siswa"
          className="bg-white rounded-2xl border border-zinc-200 grid grid-cols-3 divide-x divide-zinc-200 py-3.5 text-center shadow-xs"
        >
          <div>
            <p className="text-[13px] font-semibold text-zinc-600">Total</p>
            <p className="font-display text-[26px] font-bold text-zinc-950 tabular-nums leading-tight mt-0.5">
              {loading ? '—' : summary.total}
            </p>
          </div>
          <div>
            <p className="text-[13px] font-semibold text-zinc-600">Diproses</p>
            <p className="font-display text-[26px] font-bold text-[#CD0B20] tabular-nums leading-tight mt-0.5">
              {loading ? '—' : summary.menunggu}
            </p>
          </div>
          <div>
            <p className="text-[13px] font-semibold text-zinc-600">Selesai</p>
            <p className="font-display text-[26px] font-bold text-emerald-700 tabular-nums leading-tight mt-0.5">
              {loading ? '—' : summary.disetujui}
            </p>
          </div>
        </section>

        <div
          role="tablist"
          aria-label="Pilih tampilan dispen siswa"
          className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-zinc-200/80"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'buat'}
            onClick={() => setMobileTab('buat')}
            className={`h-12 rounded-xl text-[15px] font-bold transition-all cursor-pointer ${
              mobileTab === 'buat'
                ? 'bg-[#CD0B20] text-white shadow-sm'
                : 'text-zinc-700 hover:text-zinc-950'
            }`}
          >
            {editingItem ? 'Edit Dispen' : 'Buat Dispen'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'riwayat'}
            onClick={() => setMobileTab('riwayat')}
            className={`h-12 rounded-xl text-[15px] font-bold transition-all cursor-pointer ${
              mobileTab === 'riwayat'
                ? 'bg-[#CD0B20] text-white shadow-sm'
                : 'text-zinc-700 hover:text-zinc-950'
            }`}
          >
            Riwayat ({summary.total})
          </button>
        </div>
      </div>

      {/* Ringkasan Singkat Desktop */}
      <section
        aria-label="Ringkasan Surat Dispen Siswa"
        className="hidden lg:grid border-y border-zinc-200/90 py-5 grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-5 lg:divide-x lg:divide-zinc-200/80"
      >
        <div>
          <p className="text-sm text-zinc-500">Total Pengajuan</p>
          <p className="font-display text-3xl font-semibold text-zinc-950 tabular-nums mt-1.5 leading-none">
            {loading ? '—' : summary.total}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Dispen siswa Anda</p>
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

      {/* Formulir Pengisian Manual Surat Dispen Siswa (Sesuai Template Resmi) */}
      <section
        className={`${
          mobileTab !== 'buat' ? 'hidden lg:block' : 'block'
        } bg-white rounded-2xl lg:rounded-xl border border-zinc-200/80 overflow-hidden shadow-xs`}
      >
        <div className="px-4 sm:px-6 py-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ScrollText className="w-5 h-5 text-[#CD0B20]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-[17px] lg:text-base font-bold text-zinc-950">
                <span className="lg:hidden">
                  {editingItem ? 'Edit Surat Dispen' : 'Isi Data Dispen'}
                </span>
                <span className="hidden lg:inline">
                  {editingItem
                    ? 'Perbarui Pengajuan Surat Dispen Siswa'
                    : 'Formulir Surat Dispen Siswa (Sesuai Template Resmi)'}
                </span>
              </h2>
              <p className="hidden lg:block text-xs text-zinc-500 mt-0.5">
                Mengikuti format resmi Rekomendasi Dispensasi / Izin. Nomor surat dan penandatangan (Jabatan, Nama, NIP) ditentukan oleh Petugas Administrasi saat ACC.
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
          {/* Blok 1: Lampiran, Hal, Kota & Tanggal Surat */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-2">
              <label htmlFor="ds-lampiran" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Lamp (Lampiran)
              </label>
              <input
                id="ds-lampiran"
                type="text"
                value={form.lampiran}
                onChange={(e) => handleFieldChange('lampiran', e.target.value)}
                onBlur={() => handleFieldBlur('lampiran')}
                placeholder="-"
                className="w-full h-10 px-3 text-sm rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-white outline-none transition-colors"
              />
            </div>

            <div className="lg:col-span-5">
              <label htmlFor="ds-perihal" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Hal (Perihal Surat) <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="ds-perihal"
                type="text"
                value={form.perihal}
                onChange={(e) => handleFieldChange('perihal', e.target.value)}
                onBlur={() => handleFieldBlur('perihal')}
                placeholder="Rekomendasi Dispensasi / Izin"
                className={`w-full h-10 px-3 text-sm rounded-lg border outline-none transition-colors ${
                  errors.perihal
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              />
              {errors.perihal && <p className="mt-1 text-xs text-[#CD0B20]">{errors.perihal}</p>}
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="ds-kota" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Kota <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="ds-kota"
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

            <div className="lg:col-span-3">
              <label htmlFor="ds-tgl" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Tanggal Surat <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="ds-tgl"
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
          </div>

          {/* Blok 2: Kepada Yth. */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6">
              <label htmlFor="ds-penerima" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Kepada Yth. (Bapak/Ibu Guru Kelas ...) <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="ds-penerima"
                type="text"
                value={form.penerima_tujuan}
                onChange={(e) => handleFieldChange('penerima_tujuan', e.target.value)}
                onBlur={() => handleFieldBlur('penerima_tujuan')}
                placeholder="Contoh: Bapak/Ibu Guru Kelas XI PPLG 1 & XII TJKT 2"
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

            <div className="lg:col-span-4">
              <label htmlFor="ds-sekolah" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Nama Sekolah <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="ds-sekolah"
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

            <div className="lg:col-span-2">
              <label htmlFor="ds-tempat-tujuan" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Tempat Tujuan
              </label>
              <input
                id="ds-tempat-tujuan"
                type="text"
                readOnly
                value="di Tempat"
                aria-readonly="true"
                className="w-full h-10 px-3 text-sm rounded-lg border border-zinc-200 bg-zinc-100/80 text-zinc-600 cursor-not-allowed outline-none"
              />
            </div>
          </div>

          {/* Blok 3: Poin 1 — Nama Kegiatan / Lomba & Penyelenggara */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ds-kegiatan" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                1. Nama Kegiatan / Lomba <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="ds-kegiatan"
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
              <label htmlFor="ds-penyelenggara" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Diselenggarakan Oleh (Penyelenggara) <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="ds-penyelenggara"
                type="text"
                value={form.penyelenggara}
                onChange={(e) => handleFieldChange('penyelenggara', e.target.value)}
                onBlur={() => handleFieldBlur('penyelenggara')}
                placeholder="Contoh: Dinas Pendidikan dan Kebudayaan Provinsi Jawa Tengah"
                className={`w-full h-10 px-3 text-sm rounded-lg border outline-none transition-colors ${
                  errors.penyelenggara
                    ? 'border-[#CD0B20] bg-red-50/40'
                    : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                }`}
              />
              {errors.penyelenggara && (
                <p className="mt-1 text-xs text-[#CD0B20]">{errors.penyelenggara}</p>
              )}
            </div>
          </div>

          {/* Blok 4: Poin 2a — Data Peserta (Pilih Cepat + Auto Nama ↔ NIS/NISN ↔ Kelas) */}
          <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[15px] lg:text-xs font-bold text-zinc-900">
                  Daftar Peserta Siswa <span className="text-[#CD0B20]">*</span>
                </p>
                <p className="hidden lg:block text-[11px] text-zinc-500 mt-0.5">
                  Pilih cepat dari Data Induk atau ketik Nama / NIS / NISN — data otomatis terisi dan tetap bisa diedit manual.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddPeserta}
                className="inline-flex items-center gap-1.5 h-10 lg:h-9 px-3.5 lg:px-3 text-sm lg:text-xs font-bold lg:font-semibold text-[#CD0B20] bg-white border border-red-200 hover:bg-red-50 rounded-xl lg:rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-4 h-4 lg:w-3.5 lg:h-3.5" aria-hidden="true" />
                <span>Tambah Peserta</span>
              </button>
            </div>

            {/* Bar Pilih Cepat dari Data Induk Siswa */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-white border border-zinc-200/80">
              <div className="sm:col-span-4">
                <select
                  value={quickKelasFilter}
                  onChange={(e) => setQuickKelasFilter(e.target.value)}
                  aria-label="Filter kelas siswa"
                  className="w-full h-9 px-2.5 text-xs font-medium rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-zinc-50/60 text-zinc-800 outline-none cursor-pointer"
                >
                  <option value="">Semua Kelas ({kelasOptions.length})</option>
                  {kelasOptions.map((kls) => (
                    <option key={`ds-qfilter-${kls}`} value={kls}>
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
                    + Pilih siswa ({quickFilteredStudents.length} siswa — auto Nama, Kelas &amp; NIS)...
                  </option>
                  {quickFilteredStudents.map((s) => (
                    <option key={`ds-qopt-${s.id}`} value={s.id}>
                      {s.nama} — {s.kelas} (NIS {formatStudentNisNisn(s) || '-'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <datalist id="ds-all-students-datalist">
              {allStudents.map((s) => (
                <option key={`ds-dl-${s.id}`} value={s.nama}>
                  {s.kelas} · NIS {formatStudentNisNisn(s)}
                </option>
              ))}
            </datalist>
            <datalist id="ds-all-students-nis-datalist">
              {allStudents
                .filter((s) => s.nis || s.nisn)
                .map((s) => (
                  <option key={`ds-dlnis-${s.id}`} value={s.nis || s.nisn}>
                    {s.nama} · {s.kelas}
                  </option>
                ))}
            </datalist>

            <div className="space-y-2">
              {form.daftar_peserta.map((row, idx) => {
                const hasCustomKelas = row.kelas && !kelasOptions.includes(row.kelas);
                return (
                  <div
                    key={`dispen-peserta-${idx}`}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl lg:rounded-lg border border-zinc-200/80"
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
                        list="ds-all-students-datalist"
                        autoCapitalize="words"
                        autoCorrect="on"
                        spellCheck={true}
                        value={row.nama}
                        onChange={(e) => handlePesertaChange(idx, 'nama', e.target.value)}
                        onBlur={() => handlePesertaBlur(idx, 'nama')}
                        placeholder={`Nama siswa ${idx + 1} (auto-NIS/NISN)`}
                        aria-label={`Nama peserta ${idx + 1}`}
                        className="w-full h-9 px-3 text-sm rounded-lg border border-zinc-200 focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        list="ds-all-students-nis-datalist"
                        inputMode="numeric"
                        value={row.nis}
                        onChange={(e) => handlePesertaChange(idx, 'nis', e.target.value)}
                        onBlur={() => handlePesertaBlur(idx, 'nis')}
                        placeholder="NIS / NISN"
                        aria-label={`NIS peserta ${idx + 1}`}
                        className="w-full h-9 px-3 text-sm font-mono tabular-nums rounded-lg border border-zinc-200 focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <select
                        value={row.kelas}
                        onChange={(e) => handlePesertaChange(idx, 'kelas', e.target.value)}
                        aria-label={`Kelas peserta ${idx + 1}`}
                        className="w-full h-9 px-2.5 text-sm rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-white text-zinc-900 outline-none cursor-pointer"
                      >
                        <option value="">— Pilih Kelas —</option>
                        {hasCustomKelas && <option value={row.kelas}>{row.kelas}</option>}
                        {kelasOptions.map((kls) => (
                          <option key={`ds-kls-${idx}-${kls}`} value={kls}>
                            {kls}
                          </option>
                        ))}
                      </select>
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

          {/* Blok 5: Poin 3b — Waktu Kegiatan (Hari/Tanggal | Waktu | Tempat | Keterangan) */}
          <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/40 p-4 space-y-3">
            <div>
              <p className="text-xs font-bold text-zinc-900">
                3b. Waktu Kegiatan <span className="text-[#CD0B20]">*</span>
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Otomatis masuk ke tabel <strong>Hari/Tanggal | Waktu | Tempat | Keterangan</strong> pada surat resmi.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
              <div>
                <div className="h-5 flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="ds-tgl-mulai" className="text-xs font-semibold text-zinc-700">
                    Tanggal Mulai <span className="text-[#CD0B20]">*</span>
                  </label>
                  {getHariIndonesia(form.tgl_kegiatan_mulai) && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-red-50 border border-red-100 text-[11px] font-bold text-[#CD0B20]">
                      {getHariIndonesia(form.tgl_kegiatan_mulai)}
                    </span>
                  )}
                </div>
                <input
                  id="ds-tgl-mulai"
                  type="date"
                  value={form.tgl_kegiatan_mulai}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((prev) => {
                      const nextEnd =
                        prev.tgl_kegiatan_selesai && prev.tgl_kegiatan_selesai < val
                          ? ''
                          : prev.tgl_kegiatan_selesai;
                      return {
                        ...prev,
                        tgl_kegiatan_mulai: val,
                        tgl_kegiatan_selesai: nextEnd,
                        tanggal_kegiatan: val ? formatHariTanggalRentang(val, nextEnd) : prev.tanggal_kegiatan,
                      };
                    });
                    if (errors.tanggal_kegiatan) {
                      setErrors((prev) => ({ ...prev, tanggal_kegiatan: undefined }));
                    }
                  }}
                  className={`w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border outline-none transition-colors ${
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
                <div className="h-5 flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="ds-tgl-selesai" className="text-xs font-semibold text-zinc-700">
                    Sampai Tanggal <span className="font-normal text-zinc-400">(Opsional)</span>
                  </label>
                  {form.tgl_kegiatan_selesai && getHariIndonesia(form.tgl_kegiatan_selesai) ? (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          tgl_kegiatan_selesai: '',
                          tanggal_kegiatan: prev.tgl_kegiatan_mulai
                            ? formatHariTanggalRentang(prev.tgl_kegiatan_mulai, '')
                            : prev.tanggal_kegiatan,
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-100 text-[11px] font-bold text-[#CD0B20] hover:bg-red-100 cursor-pointer"
                    >
                      <span>{getHariIndonesia(form.tgl_kegiatan_selesai)}</span>
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="text-[11px] text-zinc-400">1 hari</span>
                  )}
                </div>
                <input
                  id="ds-tgl-selesai"
                  type="date"
                  min={form.tgl_kegiatan_mulai || undefined}
                  value={form.tgl_kegiatan_selesai}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      tgl_kegiatan_selesai: val,
                      tanggal_kegiatan: prev.tgl_kegiatan_mulai
                        ? formatHariTanggalRentang(prev.tgl_kegiatan_mulai, val)
                        : prev.tanggal_kegiatan,
                    }));
                  }}
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-white outline-none transition-colors"
                />
              </div>

              <div>
                <div className="h-5 flex items-center mb-1.5">
                  <label htmlFor="ds-jam-mulai" className="text-xs font-semibold text-zinc-700">
                    Jam Mulai <span className="text-[#CD0B20]">*</span>
                  </label>
                </div>
                <input
                  id="ds-jam-mulai"
                  type="time"
                  value={form.jam_mulai}
                  onChange={(e) => handleFieldChange('jam_mulai', e.target.value)}
                  className={`w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border outline-none transition-colors ${
                    errors.waktu_kegiatan
                      ? 'border-[#CD0B20] bg-red-50/40'
                      : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                  }`}
                />
                {errors.waktu_kegiatan && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{errors.waktu_kegiatan}</p>
                )}
              </div>

              <div>
                <div className="h-5 flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="ds-jam-selesai" className="text-xs font-semibold text-zinc-700">
                    Jam Selesai
                  </label>
                  <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={form.jam_sampai_selesai}
                      onChange={(e) => handleFieldChange('jam_sampai_selesai', e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#CD0B20] rounded cursor-pointer"
                    />
                    <span className={form.jam_sampai_selesai ? 'text-[#CD0B20]' : ''}>s.d. Selesai</span>
                  </label>
                </div>
                {form.jam_sampai_selesai ? (
                  <button
                    type="button"
                    onClick={() => handleFieldChange('jam_sampai_selesai', false)}
                    className="w-full h-10 px-3 text-xs font-semibold text-[#CD0B20] bg-red-50/70 border border-red-200 rounded-lg text-left"
                  >
                    s.d. Selesai
                  </button>
                ) : (
                  <input
                    id="ds-jam-selesai"
                    type="time"
                    value={form.jam_selesai}
                    onChange={(e) => handleFieldChange('jam_selesai', e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-white outline-none transition-colors"
                  />
                )}
              </div>
            </div>

            {(form.tgl_kegiatan_mulai || form.tanggal_kegiatan) && (
              <p className="text-[11px] text-zinc-600 bg-white border border-zinc-200/80 rounded-lg px-3 py-1.5 flex flex-wrap items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#CD0B20] shrink-0" aria-hidden="true" />
                <span className="text-zinc-500">Tercetak di surat:</span>
                <strong className="font-semibold text-zinc-900">
                  {form.tgl_kegiatan_mulai
                    ? formatHariTanggalRentang(form.tgl_kegiatan_mulai, form.tgl_kegiatan_selesai)
                    : form.tanggal_kegiatan}
                </strong>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-zinc-700">
                  {form.jam_sampai_selesai
                    ? `${(form.jam_mulai || '08:00').replace(':', '.')} WIB s.d. Selesai`
                    : `${(form.jam_mulai || '08:00').replace(':', '.')} – ${(form.jam_selesai || '12:00').replace(':', '.')} WIB`}
                </span>
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">

              <div>
                <label htmlFor="ds-tempat" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Tempat <span className="text-[#CD0B20]">*</span>
                </label>
                <input
                  id="ds-tempat"
                  type="text"
                  value={form.tempat_kegiatan}
                  onChange={(e) => handleFieldChange('tempat_kegiatan', e.target.value)}
                  onBlur={() => handleFieldBlur('tempat_kegiatan')}
                  placeholder="Contoh: Aula SMK Telkom Purwokerto"
                  className={`w-full h-10 px-3 text-sm rounded-lg border outline-none transition-colors ${
                    errors.tempat_kegiatan
                      ? 'border-[#CD0B20] bg-red-50/40'
                      : 'border-zinc-200 focus:border-[#CD0B20] bg-white'
                  }`}
                />
                {errors.tempat_kegiatan && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{errors.tempat_kegiatan}</p>
                )}
              </div>

              <div>
                <label htmlFor="ds-keterangan" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Keterangan
                </label>
                <input
                  id="ds-keterangan"
                  type="text"
                  value={form.keterangan_kegiatan}
                  onChange={(e) => handleFieldChange('keterangan_kegiatan', e.target.value)}
                  onBlur={() => handleFieldBlur('keterangan_kegiatan')}
                  placeholder="Contoh: Latihan intensif / Pembinaan"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-white outline-none transition-colors"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
            <p className="hidden lg:block text-xs text-zinc-500">
              Pengaju: <strong className="text-zinc-800">{user?.nama}</strong> ({user?.nip}) · Penandatangan &amp; Nomor Surat ditetapkan Petugas Administrasi
            </p>
            <div className="w-full lg:w-auto flex items-center gap-2.5 lg:ml-auto">
              {editingItem && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-4 h-12 lg:h-10 text-[15px] lg:text-sm font-semibold lg:font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl lg:rounded-lg transition-colors"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 lg:flex-none inline-flex items-center justify-center gap-2 h-13 lg:h-10 px-5 text-base lg:text-sm font-bold lg:font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl lg:rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 lg:w-4 lg:h-4 animate-spin" aria-hidden="true" />
                    <span>Mengirim...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
                    <span>
                      <span className="lg:hidden">
                        {editingItem ? 'Simpan Perubahan' : 'Ajukan Dispen'}
                      </span>
                      <span className="hidden lg:inline">
                        {editingItem
                          ? editingItem.status_surat === 'Ditolak'
                            ? 'Simpan & Ajukan Ulang'
                            : 'Simpan Perubahan'
                          : 'Ajukan Surat Dispen Siswa'}
                      </span>
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Daftar Riwayat Surat Dispen Siswa */}
      <section
        className={`${
          mobileTab !== 'riwayat' ? 'hidden lg:block' : 'block'
        } bg-white rounded-2xl lg:rounded-xl border border-zinc-200/80 overflow-hidden shadow-xs`}
      >
        <div className="px-4 lg:px-5 py-4 border-b border-zinc-200/80 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] lg:text-base font-bold text-zinc-950">
              <span className="lg:hidden">Riwayat Dispen</span>
              <span className="hidden lg:inline">Riwayat Pengajuan Surat Dispen Siswa</span>
            </h2>
            <p className="hidden lg:block text-xs text-zinc-500 mt-0.5">
              Setelah di-ACC oleh Petugas Administrasi, nomor surat &amp; penandatangan muncul otomatis dan dokumen siap dicetak atau diunduh sebagai Word (.doc).
            </p>
          </div>
          <span className="font-mono text-xs text-zinc-500 tabular-nums shrink-0">
            {mySubmissions.length} pengajuan
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-zinc-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
            <span>Memuat data surat dispen siswa...</span>
          </div>
        ) : mySubmissions.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <p className="font-display text-sm font-bold text-zinc-900">
              Belum Ada Pengajuan Surat Dispen Siswa
            </p>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Lengkapi formulir di atas untuk mengajukan Surat Dispen Siswa ke Petugas Administrasi Tata Usaha.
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
                      {item.penyelenggara ? ` · Penyelenggara: ${item.penyelenggara}` : ''}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {item.penerima_tujuan ? (
                        <>
                          Kepada Yth. <strong className="text-zinc-700">{item.penerima_tujuan}</strong>
                          {' · '}
                        </>
                      ) : null}
                      <span>
                        {[
                          item.tanggal_kegiatan,
                          item.waktu_kegiatan,
                          item.tempat_kegiatan,
                          item.keterangan_kegiatan && item.keterangan_kegiatan !== '-'
                            ? `Ket: ${item.keterangan_kegiatan}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {' · '}
                      <span className="tabular-nums font-medium text-zinc-700">{pesertaCount} peserta</span>
                    </p>
                    {item.catatan_admin && (
                      <p className="text-xs text-zinc-700 bg-zinc-50 border border-zinc-200/80 rounded-lg px-3 py-1.5">
                        <strong className="text-zinc-900">Catatan Petugas Administrasi:</strong>{' '}
                        {item.catatan_admin}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onPrintDispenSiswa && (
                      <button
                        type="button"
                        onClick={() => onPrintDispenSiswa(item)}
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
          aria-labelledby="delete-dispen-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="space-y-1.5">
              <h2 id="delete-dispen-title" className="font-display text-base font-bold text-zinc-950">
                Hapus Pengajuan Surat Dispen Siswa?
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
