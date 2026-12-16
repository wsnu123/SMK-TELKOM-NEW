import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  formatPejabatPenerimaLabel,
  getDisposisiUnitsForUser,
  isDisposisiReceiver,
  SIFAT_SURAT_OPTIONS,
  STATUS_DISPOSISI_OPTIONS,
  UNIT_OPTIONS,
} from '../firebase';
import ReportExportBar from './ReportExportBar';
import InstruksiMemoryInput, { saveInstruksiToHistory } from './InstruksiMemoryInput';

function formatTanggalIndo(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [year, month, day] = isoDate.split('-');
  const bulan = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  return `${day} ${bulan[Number(month) - 1] || month} ${year}`;
}

function getDefaultDeadline() {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function getSifatBadgeClass(sifat) {
  switch (sifat) {
    case 'Segera':
      return 'bg-red-50 text-[#CD0B20] border-red-200';
    case 'Penting':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Rahasia':
      return 'bg-zinc-900 text-white border-zinc-900';
    default:
      return 'bg-zinc-100 text-zinc-600 border-zinc-200';
  }
}

export default function DisposisiView({
  user,
  disposisiList,
  suratMasukList,
  loading,
  prefillSurat,
  onClearPrefill,
  onCreateDisposisi,
  onUpdateDisposisiStatus,
  onDeleteDisposisi,
  onNavigateDashboard,
  onOpenMyDisposisi,
  onPrintDisposisi,
  onOpenPrintPreview,
  showToast,
  canCrud = true,
  canApproveDisposisi = false,
}) {
  const isReceiver = isDisposisiReceiver(user);
  const receiverUnits = useMemo(() => getDisposisiUnitsForUser(user), [user]);
  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    surat_masuk_id: '',
    nomor_surat: '',
    asal_surat: '',
    perihal: '',
    dari_pimpinan: 'Kepala Sekolah',
    tujuan_unit: UNIT_OPTIONS[0],
    instruksi: '',
    sifat_disposisi: 'Penting',
    tenggat_waktu: getDefaultDeadline(),
    status_disposisi: 'Menunggu',
  });

  const defaultPimpinanRole = useMemo(() => {
    if (user?.role === 'Kepala Sekolah') return 'Kepala Sekolah';
    return 'POH Kepala Sekolah';
  }, [user]);

  // Otomatis buka modal ketika dipicu dari tabel Agenda Masuk (oleh Kepala Sekolah / POH / Waka)
  useEffect(() => {
    if (!prefillSurat || !canApproveDisposisi) return;
    setForm({
      surat_masuk_id: prefillSurat.id || '',
      nomor_surat: prefillSurat.nomor_surat || '',
      asal_surat: prefillSurat.asal_surat || '',
      perihal: prefillSurat.perihal || '',
      dari_pimpinan: defaultPimpinanRole,
      tujuan_unit: UNIT_OPTIONS.includes(prefillSurat.unit_pengirim)
        ? prefillSurat.unit_pengirim
        : UNIT_OPTIONS[0],
      instruksi: '',
      sifat_disposisi: prefillSurat.sifat_surat || 'Penting',
      tenggat_waktu: getDefaultDeadline(),
      status_disposisi: 'Menunggu',
    });
    setFormError('');
    setModalOpen(true);
  }, [prefillSurat, canApproveDisposisi, defaultPimpinanRole]);

  const stats = useMemo(() => {
    const menunggu = disposisiList.filter((d) => d.status_disposisi === 'Menunggu').length;
    const diproses = disposisiList.filter((d) => d.status_disposisi === 'Diproses').length;
    const selesai = disposisiList.filter((d) => d.status_disposisi === 'Selesai').length;
    return { total: disposisiList.length, menunggu, diproses, selesai };
  }, [disposisiList]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return disposisiList.filter((d) => {
      if (unitFilter !== 'ALL' && d.tujuan_unit !== unitFilter) return false;
      if (statusFilter !== 'ALL' && d.status_disposisi !== statusFilter) return false;
      if (!q) return true;
      return (
        String(d.nomor_surat || '').toLowerCase().includes(q) ||
        String(d.asal_surat || '').toLowerCase().includes(q) ||
        String(d.perihal || '').toLowerCase().includes(q) ||
        String(d.instruksi || '').toLowerCase().includes(q) ||
        String(d.dari_pimpinan || '').toLowerCase().includes(q)
      );
    });
  }, [disposisiList, search, unitFilter, statusFilter]);

  const handleOpenNew = () => {
    if (!canApproveDisposisi) return;
    const firstSurat = suratMasukList[0];
    setForm({
      surat_masuk_id: firstSurat?.id || '',
      nomor_surat: firstSurat?.nomor_surat || '',
      asal_surat: firstSurat?.asal_surat || '',
      perihal: firstSurat?.perihal || '',
      dari_pimpinan: defaultPimpinanRole,
      tujuan_unit: firstSurat?.unit_pengirim || UNIT_OPTIONS[0],
      instruksi: '',
      sifat_disposisi: firstSurat?.sifat_surat || 'Penting',
      tenggat_waktu: getDefaultDeadline(),
      status_disposisi: 'Menunggu',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSelectSuratMasuk = (suratId) => {
    const found = suratMasukList.find((s) => s.id === suratId);
    if (!found) {
      setForm((p) => ({ ...p, surat_masuk_id: '' }));
      return;
    }
    setForm((p) => ({
      ...p,
      surat_masuk_id: found.id,
      nomor_surat: found.nomor_surat || '',
      asal_surat: found.asal_surat || '',
      perihal: found.perihal || '',
      tujuan_unit: UNIT_OPTIONS.includes(found.unit_pengirim) ? found.unit_pengirim : p.tujuan_unit,
      sifat_disposisi: found.sifat_surat || p.sifat_disposisi,
    }));
  };

  const handleCloseModal = () => {
    if (isSubmitting) return;
    setModalOpen(false);
    if (onClearPrefill) onClearPrefill();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (form.nomor_surat.trim().length < 2) {
      setFormError('Nomor surat masuk wajib diisi.');
      return;
    }
    if (form.asal_surat.trim().length < 2) {
      setFormError('Asal surat wajib diisi.');
      return;
    }
    if (form.perihal.trim().length < 3) {
      setFormError('Perihal surat wajib diisi.');
      return;
    }
    if (form.instruksi.trim().length < 3) {
      setFormError('Instruksi / arahan pimpinan wajib diisi.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.tenggat_waktu)) {
      setFormError('Pilih batas waktu tindak lanjut yang valid.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onCreateDisposisi({
        surat_masuk_id: form.surat_masuk_id || null,
        nomor_surat: form.nomor_surat.trim(),
        asal_surat: form.asal_surat.trim(),
        perihal: form.perihal.trim(),
        dari_pimpinan: form.dari_pimpinan,
        tujuan_unit: form.tujuan_unit,
        instruksi: form.instruksi.trim(),
        sifat_disposisi: form.sifat_disposisi,
        tenggat_waktu: form.tenggat_waktu,
        status_disposisi: 'Menunggu',
      });
      saveInstruksiToHistory(form.instruksi.trim());
      setModalOpen(false);
      if (onClearPrefill) onClearPrefill();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Header */}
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
            <span className="text-zinc-800 font-medium">Disposisi Surat</span>
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 leading-tight">
            Lembar Disposisi Surat Masuk
          </h1>
          <p className="text-sm text-zinc-500">
            Arahan resmi Kepala Sekolah, POH Kepala Sekolah, dan Waka ke unit kerja lengkap dengan cetak lembar disposisi berkop &amp; QR verifikasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-auto">
          {isReceiver && onOpenMyDisposisi && (
            <button
              type="button"
              onClick={onOpenMyDisposisi}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Meja Penugasan {user?.jabatan || 'Unit'}</span>
            </button>
          )}
          {canApproveDisposisi && (
            <button
              type="button"
              onClick={handleOpenNew}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>ACC &amp; Buat Disposisi</span>
            </button>
          )}
        </div>
      </div>

      {/* Info Alur Kewenangan Disposisi */}
      <div className="rounded-2xl bg-white border border-zinc-200/90 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-zinc-600">
        <div className="flex items-center gap-2.5 min-w-0">
          <ShieldCheck className="w-4 h-4 text-[#CD0B20] shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-zinc-900">Kewenangan Disposisi:</strong>{' '}
            <strong className="text-zinc-900">Kepala Sekolah, POH Kepala Sekolah, dan Waka</strong>{' '}
            berwenang ACC &amp; menerbitkan disposisi surat masuk, serta menunjuk guru/karyawan
            pelaksana pada unit terkait.
          </span>
        </div>
      </div>

      {/* Ringkasan 4 Metrik */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden">
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Total Disposisi</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {loading ? '—' : stats.total}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Seluruh arahan tercatat</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Menunggu Tindak Lanjut</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-amber-600 tabular-nums mt-2 leading-none">
            {loading ? '—' : stats.menunggu}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Belum diproses unit tujuan</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Sedang Diproses</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-blue-600 tabular-nums mt-2 leading-none">
            {loading ? '—' : stats.diproses}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Dalam pelaksanaan staf</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Selesai Ditindaklanjuti</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-emerald-700 tabular-nums mt-2 leading-none">
            {loading ? '—' : stats.selesai}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Tuntas dan terarsip</p>
        </div>
      </section>

      {/* Bar Export Laporan PDF & Excel (CSV) per Bulan / Unit */}
      <ReportExportBar
        type="disposisi"
        records={disposisiList}
        dateField="tenggat_waktu"
        unitField="tujuan_unit"
        onOpenPrintPreview={onOpenPrintPreview}
        onToast={(msg, t) => showToast?.(t || 'success', msg)}
      />

      {/* Tabel Disposisi */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor surat, arahan, pimpinan..."
                className="w-full h-10 pl-10 pr-3.5 text-sm bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
              />
            </div>

            <div className="relative">
              <select
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
                aria-label="Filter Unit Tujuan Disposisi"
                className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Unit Tujuan</option>
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter Status Disposisi"
                className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Status</option>
                {STATUS_DISPOSISI_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <span className="text-xs font-mono tabular-nums text-zinc-500">
            {filteredList.length} disposisi
          </span>
        </div>

        {/* Tampilan Kartu Native Mobile (< md) */}
        <div className="md:hidden divide-y divide-zinc-100">
          {loading ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              Memuat data disposisi...
            </div>
          ) : filteredList.length === 0 ? (
            <div className="py-12 px-5 text-center space-y-1.5">
              <p className="font-semibold text-sm text-zinc-800">Belum ada disposisi surat</p>
              <p className="text-xs text-zinc-500">
                Buat disposisi baru atau klik ikon Disposisi langsung dari daftar Agenda Masuk.
              </p>
            </div>
          ) : (
            filteredList.map((disp) => {
              const [unitName, unitCode] = String(disp.tujuan_unit || '-').split('/');
              const assignees = Array.isArray(disp.ditugaskan_kepada_nama)
                ? disp.ditugaskan_kepada_nama
                : [];
              const isMyReceiverUnit = isReceiver && receiverUnits.includes(disp.tujuan_unit);

              return (
                <article key={`m-${disp.id}`} className="p-4 space-y-2.5 bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-zinc-900 truncate">
                        {disp.nomor_surat}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">{disp.asal_surat}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold shrink-0 ${
                        disp.status_disposisi === 'Selesai'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : disp.status_disposisi === 'Diproses'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {disp.status_disposisi || 'Menunggu'}
                    </span>
                  </div>

                  <p className="text-sm font-bold text-zinc-950 leading-snug">{disp.perihal}</p>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                      <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                      {disp.dari_pimpinan || 'Kepala Sekolah'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#CD0B20]">
                      <ArrowRight className="w-3 h-3" />
                      {unitName} {unitCode && `(${unitCode})`}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${getSifatBadgeClass(
                        disp.sifat_disposisi
                      )}`}
                    >
                      {disp.sifat_disposisi}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-700 bg-zinc-50 border border-zinc-200/70 rounded-xl px-3 py-2 leading-relaxed">
                    {disp.instruksi}
                  </p>

                  {assignees.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {assignees.map((nm, idx) => (
                        <span
                          key={`m-${disp.id}-nm-${idx}`}
                          className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-[10.5px] font-semibold text-indigo-900"
                        >
                          {nm}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-zinc-500 inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-zinc-400" />
                      {formatTanggalIndo(disp.tenggat_waktu)}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {onPrintDisposisi && (
                        <button
                          type="button"
                          onClick={() => onPrintDisposisi(disp)}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold text-zinc-700 bg-zinc-100 active:scale-95"
                        >
                          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cetak</span>
                        </button>
                      )}
                      {isMyReceiverUnit && onOpenMyDisposisi && (
                        <button
                          type="button"
                          onClick={onOpenMyDisposisi}
                          className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 active:scale-95"
                        >
                          Tunjuk
                        </button>
                      )}
                      {canApproveDisposisi && (
                        <>
                          {disp.status_disposisi === 'Menunggu' && (
                            <button
                              type="button"
                              onClick={() => onUpdateDisposisiStatus(disp, 'Diproses')}
                              className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 active:scale-95"
                            >
                              Proses
                            </button>
                          )}
                          {disp.status_disposisi !== 'Selesai' && (
                            <button
                              type="button"
                              onClick={() => onUpdateDisposisiStatus(disp, 'Selesai')}
                              className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 active:scale-95"
                            >
                              Selesai
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteDisposisi(disp)}
                            aria-label={`Hapus disposisi ${disp.nomor_surat}`}
                            className="w-8 h-8 rounded-lg bg-red-50 text-[#CD0B20] active:scale-95 inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50/80 border-b border-zinc-200/80 text-xs font-semibold text-zinc-500">
                <th className="py-3.5 px-4 whitespace-nowrap">Surat Masuk</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Dari → Diteruskan Ke</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Arahan / Instruksi</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Sifat &amp; Tenggat</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                <th className="py-3.5 px-4 whitespace-nowrap text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-sm text-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-400">
                    Memuat data disposisi...
                  </td>
                </tr>
              ) : filteredList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-zinc-500 space-y-1">
                    <p className="font-semibold text-zinc-800">Belum ada disposisi surat</p>
                    <p className="text-sm text-zinc-500">
                      Buat disposisi baru atau klik ikon Disposisi langsung dari daftar Agenda Masuk.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredList.map((disp) => {
                  const [unitName, unitCode] = String(disp.tujuan_unit || '-').split('/');
                  const assignees = Array.isArray(disp.ditugaskan_kepada_nama)
                    ? disp.ditugaskan_kepada_nama
                    : [];
                  const isMyReceiverUnit = isReceiver && receiverUnits.includes(disp.tujuan_unit);
                  return (
                    <tr key={disp.id} className="hover:bg-zinc-50/80 transition-colors align-top">
                      <td className="py-3 px-3.5 max-w-[205px]">
                        <p className="font-mono text-[11px] font-bold text-zinc-900 truncate">
                          {disp.nomor_surat}
                        </p>
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                          {disp.asal_surat}
                        </p>
                        <p className="text-xs text-zinc-700 line-clamp-2 mt-0.5 leading-snug">
                          {disp.perihal}
                        </p>
                      </td>

                      <td className="py-3 px-3 max-w-[185px]">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold whitespace-nowrap">
                          <ShieldCheck className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                          ACC {disp.dari_pimpinan || 'Kepala Sekolah'}
                        </span>
                        <p className="flex items-center gap-1 text-[11px] text-[#CD0B20] font-semibold mt-1">
                          <ArrowRight className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {unitName}{' '}
                            {unitCode && <span className="font-mono text-[10px]">({unitCode})</span>}
                          </span>
                        </p>
                        <p className="text-[10px] text-zinc-500 mt-0.5 leading-snug line-clamp-2">
                          {disp.pejabat_penerima || formatPejabatPenerimaLabel(disp.tujuan_unit)}
                        </p>
                      </td>

                      <td className="py-3 px-3 max-w-[215px] text-xs text-zinc-700 leading-snug space-y-1.5">
                        <p className="line-clamp-3">{disp.instruksi}</p>
                        <div className="pt-1 border-t border-zinc-100">
                          {assignees.length > 0 ? (
                            <div className="space-y-1">
                              <p className="text-[10px] font-semibold text-indigo-700 inline-flex items-center gap-1">
                                <Users className="w-3 h-3" aria-hidden="true" />
                                <span>Ditugaskan:</span>
                              </p>
                              <div className="flex flex-wrap gap-1">
                                {assignees.map((nm, idx) => (
                                  <span
                                    key={`${disp.id}-nm-${idx}`}
                                    className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-900"
                                  >
                                    {nm}
                                  </span>
                                ))}
                              </div>
                              {disp.catatan_waka && (
                                <p className="text-[10px] text-zinc-500 italic line-clamp-2">
                                  &ldquo;{disp.catatan_waka}&rdquo;
                                </p>
                              )}
                            </div>
                          ) : (
                            <p className="text-[10px] text-zinc-400 italic">
                              Belum ada pelaksana ditunjuk
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div>
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-semibold ${getSifatBadgeClass(
                              disp.sifat_disposisi
                            )}`}
                          >
                            {disp.sifat_disposisi}
                          </span>
                        </div>
                        <p className="mt-1.5 font-mono text-[11px] text-zinc-500 inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-zinc-400" />
                          {formatTanggalIndo(disp.tenggat_waktu)}
                        </p>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {disp.status_disposisi === 'Selesai' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Selesai
                          </span>
                        ) : disp.status_disposisi === 'Diproses' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
                            <Clock className="w-3 h-3" /> Diproses
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                            Menunggu
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3.5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1">
                          {onPrintDisposisi && (
                            <button
                              type="button"
                              onClick={() => onPrintDisposisi(disp)}
                              title="Cetak Lembar Disposisi Resmi (Kop & QR)"
                              aria-label={`Cetak lembar disposisi ${disp.nomor_surat}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200/80 hover:text-zinc-950 transition-colors whitespace-nowrap"
                            >
                              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Cetak</span>
                            </button>
                          )}
                          {isMyReceiverUnit && onOpenMyDisposisi && (
                            <button
                              type="button"
                              onClick={onOpenMyDisposisi}
                              className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors whitespace-nowrap"
                            >
                              Tunjuk
                            </button>
                          )}
                          {canApproveDisposisi ? (
                            <>
                              {disp.status_disposisi === 'Menunggu' && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateDisposisiStatus(disp, 'Diproses')}
                                  className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors whitespace-nowrap"
                                >
                                  Proses
                                </button>
                              )}
                              {disp.status_disposisi !== 'Selesai' && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateDisposisiStatus(disp, 'Selesai')}
                                  className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors whitespace-nowrap"
                                >
                                  Selesai
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onDeleteDisposisi(disp)}
                                aria-label={`Hapus disposisi ${disp.nomor_surat}`}
                                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            !isMyReceiverUnit && !onPrintDisposisi && (
                              <span className="text-xs text-zinc-400">Hanya Lihat</span>
                            )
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

      {/* Modal Buat Disposisi */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Buat Lembar Disposisi"
          onClick={handleCloseModal}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-zinc-200 overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950">
                  Buat Lembar Disposisi
                </h2>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Teruskan arahan pimpinan ke unit terkait untuk ditindaklanjuti.
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleCloseModal}
                className="w-8 h-8 rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#CD0B20]">
                  {formError}
                </div>
              )}

              {suratMasukList.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Pilih dari Agenda Masuk
                  </label>
                  <select
                    value={form.surat_masuk_id}
                    onChange={(e) => handleSelectSuratMasuk(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    <option value="">-- Input Manual --</option>
                    {suratMasukList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nomor_surat} — {s.asal_surat}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Nomor Surat <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.nomor_surat}
                    onChange={(e) => setForm((p) => ({ ...p, nomor_surat: e.target.value }))}
                    placeholder="421.5/108/DISDIK/2026"
                    className="w-full px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Asal Surat <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.asal_surat}
                    onChange={(e) => setForm((p) => ({ ...p, asal_surat: e.target.value }))}
                    placeholder="Instansi pengirim"
                    className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Perihal Surat <span className="text-[#CD0B20]">*</span>
                </label>
                <input
                  type="text"
                  value={form.perihal}
                  onChange={(e) => setForm((p) => ({ ...p, perihal: e.target.value }))}
                  placeholder="Ringkasan perihal surat masuk"
                  className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    ACC Pimpinan
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={
                      user?.role === 'Kepala Sekolah'
                        ? 'Kepala Sekolah (ACC Resmi)'
                        : 'POH Kepala Sekolah (ACC Resmi)'
                    }
                    className="w-full px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Diteruskan ke Waka / Kepala TU
                  </label>
                  <select
                    value={form.tujuan_unit}
                    onChange={(e) => setForm((p) => ({ ...p, tujuan_unit: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {formatPejabatPenerimaLabel(u)} ({u})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Sifat Disposisi
                  </label>
                  <select
                    value={form.sifat_disposisi}
                    onChange={(e) => setForm((p) => ({ ...p, sifat_disposisi: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    {SIFAT_SURAT_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Batas Waktu (Tenggat)
                  </label>
                  <input
                    type="date"
                    value={form.tenggat_waktu}
                    onChange={(e) => setForm((p) => ({ ...p, tenggat_waktu: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              <InstruksiMemoryInput
                id="disp-instruksi"
                label="Arahan / Instruksi Pimpinan"
                value={form.instruksi}
                onChange={(val) => setForm((p) => ({ ...p, instruksi: val }))}
                disposisiList={disposisiList}
                rows={2}
              />

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Kirim Disposisi</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
