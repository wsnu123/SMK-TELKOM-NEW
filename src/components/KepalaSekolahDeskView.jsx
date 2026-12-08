import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  Inbox,
  Loader2,
  Paperclip,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  formatPejabatPenerimaLabel,
  getPejabatPenerimaByUnit,
  SIFAT_SURAT_OPTIONS,
  UNIT_OPTIONS,
} from '../firebase';
import { getSifatBadgeClass } from './DisposisiView';

const KEPSEK_QUICK_INSTRUCTIONS = [
  'Tindak lanjuti segera sesuai ketentuan',
  'Koordinasikan dengan unit terkait & laporkan hasilnya',
  'Hadiri / wakili Kepala Sekolah pada kegiatan tersebut',
  'Siapkan surat balasan resmi untuk ditandatangani',
  'Telaah terlebih dahulu dan jadwalkan rapat koordinasi',
];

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

function getDisposisiStatusStyle(status) {
  switch (status) {
    case 'Selesai':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Diproses':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-sky-50 text-sky-700 border-sky-200';
  }
}

export default function KepalaSekolahDeskView({
  user,
  suratMasukList = [],
  disposisiList = [],
  loading = false,
  onSubmitMultiDisposisi,
  onPreviewAttachment,
  onPrintDisposisi,
}) {
  const [activeTab, setActiveTab] = useState('menunggu'); // 'menunggu' | 'pantau'
  const [searchQuery, setSearchQuery] = useState('');
  const [unitFilter, setUnitFilter] = useState('ALL');

  // Modal Disposisi Eksekutif Multi-Unit
  const [selectedSurat, setSelectedSurat] = useState(null);
  const [selectedUnits, setSelectedUnits] = useState([]);
  const [instruksi, setInstruksi] = useState('');
  const [sifatDisposisi, setSifatDisposisi] = useState('Penting');
  const [tenggatWaktu, setTenggatWaktu] = useState(getDefaultDeadline());
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Surat masuk yang diteruskan Admin TU ke Kepala Sekolah
  const pendingForKepsek = useMemo(() => {
    const priority = { Segera: 0, Rahasia: 1, Penting: 2, Biasa: 3 };
    return suratMasukList
      .filter((s) => s.status_surat === 'Diteruskan ke Kepsek')
      .sort((a, b) => {
        const pDiff = (priority[a.sifat_surat] ?? 3) - (priority[b.sifat_surat] ?? 3);
        if (pDiff !== 0) return pDiff;
        return String(b.tgl_surat || '').localeCompare(String(a.tgl_surat || ''));
      });
  }, [suratMasukList]);

  const stats = useMemo(() => {
    const menungguArahan = pendingForKepsek.length;
    const totalDisposisi = disposisiList.length;
    const selesaiUnit = disposisiList.filter((d) => d.status_disposisi === 'Selesai').length;
    return { menungguArahan, totalDisposisi, selesaiUnit };
  }, [pendingForKepsek, disposisiList]);

  const filteredPending = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pendingForKepsek;
    return pendingForKepsek.filter(
      (s) =>
        String(s.nomor_surat || '').toLowerCase().includes(q) ||
        String(s.asal_surat || '').toLowerCase().includes(q) ||
        String(s.perihal || '').toLowerCase().includes(q)
    );
  }, [pendingForKepsek, searchQuery]);

  const filteredDisposisi = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return disposisiList.filter((d) => {
      if (unitFilter !== 'ALL' && d.tujuan_unit !== unitFilter) return false;
      if (!q) return true;
      return (
        String(d.nomor_surat || '').toLowerCase().includes(q) ||
        String(d.asal_surat || '').toLowerCase().includes(q) ||
        String(d.perihal || '').toLowerCase().includes(q) ||
        String(d.instruksi || '').toLowerCase().includes(q)
      );
    });
  }, [disposisiList, unitFilter, searchQuery]);

  const openDisposisiModal = (surat) => {
    setSelectedSurat(surat);
    setSelectedUnits(
      UNIT_OPTIONS.includes(surat.unit_pengirim) ? [surat.unit_pengirim] : [UNIT_OPTIONS[0]]
    );
    setInstruksi('');
    setSifatDisposisi(surat.sifat_surat || 'Penting');
    setTenggatWaktu(getDefaultDeadline());
    setFormError('');
  };

  const toggleUnitSelection = (unit) => {
    setSelectedUnits((prev) =>
      prev.includes(unit) ? prev.filter((u) => u !== unit) : [...prev, unit]
    );
  };

  const handleConfirmDisposisi = async (e) => {
    e.preventDefault();
    setFormError('');

    if (selectedUnits.length === 0) {
      setFormError('Pilih minimal 1 unit tujuan disposisi.');
      return;
    }
    if (instruksi.trim().length < 3) {
      setFormError('Tuliskan arahan / instruksi disposisi (minimal 3 karakter).');
      return;
    }
    if (!tenggatWaktu) {
      setFormError('Pilih tenggat waktu tindak lanjut.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitMultiDisposisi(selectedSurat, {
        tujuan_units: selectedUnits,
        instruksi: instruksi.trim(),
        sifat_disposisi: sifatDisposisi,
        tenggat_waktu: tenggatWaktu,
        dari_pimpinan: 'Kepala Sekolah',
      });
      setSelectedSurat(null);
    } catch {
      setFormError('Gagal mengirim disposisi. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Executive Banner Kepala Sekolah */}
      <section className="rounded-2xl bg-gradient-to-br from-[#CD0B20] via-[#B4091B] to-[#8F0716] text-white p-6 sm:p-7 shadow-sm relative overflow-hidden">
        <div
          className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/[0.06] pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute right-24 -bottom-16 w-40 h-40 rounded-full bg-black/10 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-red-100/90 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FFE082]" aria-hidden="true" />
              Meja Arahan &amp; Disposisi Pimpinan · SMK Telkom Purwokerto
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Selamat datang, {user?.nama}
            </h1>
            <p className="text-xs sm:text-sm text-red-50/90 leading-relaxed">
              Hanya Kepala Sekolah yang berwenang memberikan ACC &amp; menerbitkan disposisi surat
              masuk. Arahan yang Anda ACC langsung diteruskan ke Waka / Kepala TU terkait untuk
              menunjuk guru atau karyawan pelaksana.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
            <div className="rounded-xl bg-white/15 backdrop-blur-xs border border-white/20 px-4 py-3 text-center">
              <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-white">
                {loading ? '—' : stats.menungguArahan}
              </p>
              <p className="text-[11px] text-red-100 mt-0.5 whitespace-nowrap">Menunggu Arahan</p>
            </div>
            <div className="rounded-xl bg-black/15 border border-white/15 px-4 py-3 text-center">
              <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-white">
                {loading ? '—' : stats.totalDisposisi}
              </p>
              <p className="text-[11px] text-red-100/90 mt-0.5 whitespace-nowrap">Total Disposisi</p>
            </div>
            <div className="rounded-xl bg-black/15 border border-white/15 px-4 py-3 text-center">
              <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#FFE082]">
                {loading ? '—' : stats.selesaiUnit}
              </p>
              <p className="text-[11px] text-red-100/90 mt-0.5 whitespace-nowrap">Selesai Unit</p>
            </div>
          </div>
        </div>
      </section>

      {/* Switcher Tab + Pencarian */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Tab Meja Kepala Sekolah"
          className="inline-flex items-center p-1 bg-zinc-200/75 rounded-xl self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'menunggu'}
            onClick={() => setActiveTab('menunggu')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'menunggu'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Inbox className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
            <span>Menunggu Arahan</span>
            <span
              className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md ${
                pendingForKepsek.length > 0
                  ? 'bg-red-50 text-[#CD0B20] font-bold'
                  : 'bg-zinc-100 text-zinc-500'
              }`}
            >
              {pendingForKepsek.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pantau'}
            onClick={() => setActiveTab('pantau')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
              activeTab === 'pantau'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5 text-zinc-600" aria-hidden="true" />
            <span>Pantau Progres Unit</span>
            <span className="font-mono text-[11px] text-zinc-500">{disposisiList.length}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'pantau' && (
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              aria-label="Filter unit tujuan"
              className="h-9 px-3 text-xs font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none cursor-pointer"
            >
              <option value="ALL">Semua Unit</option>
              {UNIT_OPTIONS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          )}

          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor, asal surat, perihal..."
              className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
            />
          </div>
        </div>
      </div>

      {/* TAB 1: SURAT MENUNGGU ARAHAN KEPALA SEKOLAH */}
      {activeTab === 'menunggu' ? (
        loading ? (
          <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center text-xs text-zinc-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
            <span>Memuat surat masuk yang diteruskan...</span>
          </div>
        ) : filteredPending.length === 0 ? (
          <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-base font-bold text-zinc-950">
              Semua Surat Sudah Ditindaklanjuti
            </h2>
            <p className="text-xs text-zinc-500 max-w-md mx-auto leading-relaxed">
              Belum ada surat masuk baru yang menunggu arahan Anda. Surat yang diteruskan Admin Tata
              Usaha akan langsung muncul di meja ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5">
            {filteredPending.map((surat) => (
              <article
                key={surat.id}
                className="bg-white rounded-2xl border border-zinc-200/90 hover:border-[#CD0B20]/40 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all overflow-hidden"
              >
                <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${getSifatBadgeClass(
                          surat.sifat_surat || 'Biasa'
                        )}`}
                      >
                        {surat.sifat_surat || 'Biasa'}
                      </span>
                      <span className="font-mono text-xs font-semibold text-zinc-800">
                        {surat.nomor_surat}
                      </span>
                      <span className="text-zinc-300">·</span>
                      <span className="text-xs text-zinc-500">
                        {formatTanggalIndo(surat.tgl_surat)}
                      </span>
                      <span className="text-zinc-300">·</span>
                      <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                        Diteruskan Admin TU
                      </span>
                    </div>

                    <div>
                      <p className="text-sm sm:text-base font-bold text-zinc-950 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-[#CD0B20] shrink-0" aria-hidden="true" />
                        <span className="truncate">{surat.asal_surat}</span>
                      </p>
                      <p className="text-xs sm:text-[13px] text-zinc-600 leading-relaxed mt-1">
                        {surat.perihal}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
                      <span>Usulan Unit: {surat.unit_pengirim}</span>
                      <span>·</span>
                      <span>Lampiran: {surat.lampiran || '-'}</span>
                      {surat.berkas_url && onPreviewAttachment && (
                        <button
                          type="button"
                          onClick={() => onPreviewAttachment(surat)}
                          className="inline-flex items-center gap-1 font-semibold text-[#CD0B20] hover:underline"
                        >
                          <Paperclip className="w-3 h-3" aria-hidden="true" />
                          <span>Lihat Scan Surat</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-zinc-100">
                    {surat.berkas_url && onPreviewAttachment && (
                      <button
                        type="button"
                        onClick={() => onPreviewAttachment(surat)}
                        className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pratinjau</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openDisposisiModal(surat)}
                      className="inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-xs transition-colors whitespace-nowrap"
                    >
                      <span>ACC &amp; Beri Disposisi</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      ) : (
        /* TAB 2: PANTAU PROGRES UNIT */
        <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
          {filteredDisposisi.length === 0 ? (
            <div className="p-10 text-center text-xs text-zinc-500">
              Belum ada riwayat disposisi yang sesuai filter.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {filteredDisposisi.map((d) => (
                <div
                  key={d.id}
                  className="p-4 sm:p-5 hover:bg-zinc-50/70 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                        ACC KS
                      </span>
                      <span className="text-xs font-bold text-[#CD0B20] bg-red-50 border border-red-200/80 px-2 py-0.5 rounded-md">
                        {d.pejabat_penerima || formatPejabatPenerimaLabel(d.tujuan_unit)}
                      </span>
                      <span className="font-mono text-xs text-zinc-600">{d.nomor_surat}</span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getSifatBadgeClass(
                          d.sifat_disposisi
                        )}`}
                      >
                        {d.sifat_disposisi}
                      </span>
                    </div>

                    <p className="text-xs font-bold text-zinc-900">{d.asal_surat}</p>
                    <p className="text-xs text-zinc-600">{d.perihal}</p>
                    <p className="text-xs text-zinc-800 bg-zinc-50 border border-zinc-200/70 rounded-lg px-3 py-2 mt-1">
                      <span className="font-semibold text-zinc-500">Arahan KS: </span>
                      {d.instruksi}
                    </p>

                    <div className="rounded-lg bg-indigo-50/55 border border-indigo-200/70 px-3 py-2 mt-1.5 space-y-1">
                      <p className="text-[11px] font-semibold text-indigo-900 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                        <span>Guru / Karyawan Ditugaskan oleh Waka / Kepala TU:</span>
                      </p>
                      {Array.isArray(d.ditugaskan_kepada_nama) && d.ditugaskan_kepada_nama.length > 0 ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap gap-1.5">
                            {d.ditugaskan_kepada_nama.map((nama, idx) => (
                              <span
                                key={`${d.id}-assignee-${idx}`}
                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-[11px] font-semibold text-indigo-900"
                              >
                                {nama}
                              </span>
                            ))}
                          </div>
                          {d.catatan_waka && (
                            <p className="text-[11px] text-indigo-900/80">
                              Catatan Waka/Kepala TU: {d.catatan_waka}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-zinc-500 italic">
                          Menunggu penunjukan guru/karyawan oleh{' '}
                          {d.pejabat_penerima || formatPejabatPenerimaLabel(d.tujuan_unit)}.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold whitespace-nowrap ${getDisposisiStatusStyle(
                        d.status_disposisi
                      )}`}
                    >
                      {d.status_disposisi === 'Selesai' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{d.status_disposisi}</span>
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-mono text-zinc-500 whitespace-nowrap">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      Tenggat: {formatTanggalIndo(d.tenggat_waktu)}
                    </span>

                    {onPrintDisposisi && (
                      <button
                        type="button"
                        onClick={() => onPrintDisposisi(d)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200/80 hover:text-zinc-950 rounded-xl transition-colors whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Cetak Disposisi</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL DISPOSISI EKSEKUTIF MULTI-UNIT */}
      {selectedSurat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="kepsek-disp-modal-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#CD0B20]">
                  Lembar Disposisi Kepala Sekolah
                </p>
                <h2
                  id="kepsek-disp-modal-title"
                  className="font-display text-lg font-bold text-zinc-950"
                >
                  Teruskan Arahan ke Unit Kerja
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSurat(null)}
                aria-label="Tutup lembar disposisi"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmDisposisi}
              noValidate
              className="flex-1 overflow-y-auto p-6 space-y-5"
            >
              {/* Ringkasan Surat */}
              <div className="rounded-xl bg-[#FAFAFB] border border-zinc-200 p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-zinc-900">
                    {selectedSurat.nomor_surat}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {formatTanggalIndo(selectedSurat.tgl_surat)}
                  </span>
                </div>
                <p className="text-sm font-bold text-zinc-950">{selectedSurat.asal_surat}</p>
                <p className="text-xs text-zinc-600 leading-relaxed">{selectedSurat.perihal}</p>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#CD0B20] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Pilih Satu atau Beberapa Unit Tujuan */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-zinc-900">
                    Disposisikan Kepada Waka / Kepala TU (Bisa pilih lebih dari 1) *
                  </label>
                  <span className="text-[11px] font-semibold text-[#CD0B20]">
                    {selectedUnits.length} unit dipilih
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {UNIT_OPTIONS.map((unit) => {
                    const [name, code] = unit.split('/');
                    const pejabat = getPejabatPenerimaByUnit(unit);
                    const checked = selectedUnits.includes(unit);
                    return (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => toggleUnitSelection(unit)}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2 ${
                          checked
                            ? 'bg-red-50/70 border-[#CD0B20] text-zinc-950 ring-1 ring-[#CD0B20]/30'
                            : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-bold truncate">
                            {pejabat ? pejabat.jabatan : name}{' '}
                            <span className="font-mono text-[10px] font-normal text-zinc-400">
                              ({code})
                            </span>
                          </p>
                          <p className="text-[11px] text-zinc-600 truncate">
                            {pejabat ? pejabat.nama : unit}
                          </p>
                        </div>
                        <span
                          className={`w-4 h-4 mt-0.5 rounded-md border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-[#CD0B20] border-[#CD0B20] text-white'
                              : 'border-zinc-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Instruksi Cepat + Teks Arahan */}
              <div className="space-y-2">
                <label
                  htmlFor="kepsek-instruksi"
                  className="block text-xs font-bold text-zinc-900"
                >
                  Isi Arahan / Instruksi Pimpinan *
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {KEPSEK_QUICK_INSTRUCTIONS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setInstruksi(chip)}
                      className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-red-50 hover:text-[#CD0B20] text-zinc-700 transition-colors"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>

                <textarea
                  id="kepsek-instruksi"
                  rows={3}
                  value={instruksi}
                  onChange={(e) => setInstruksi(e.target.value)}
                  placeholder="Tuliskan instruksi atau catatan tindak lanjut untuk unit terkait..."
                  className="w-full p-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none resize-y"
                />
              </div>

              {/* Sifat & Tenggat Waktu */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="kepsek-sifat"
                    className="block text-xs font-bold text-zinc-900 mb-1.5"
                  >
                    Sifat Disposisi
                  </label>
                  <select
                    id="kepsek-sifat"
                    value={sifatDisposisi}
                    onChange={(e) => setSifatDisposisi(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    {SIFAT_SURAT_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="kepsek-tenggat"
                    className="block text-xs font-bold text-zinc-900 mb-1.5"
                  >
                    Tenggat Tindak Lanjut *
                  </label>
                  <input
                    id="kepsek-tenggat"
                    type="date"
                    value={tenggatWaktu}
                    onChange={(e) => setTenggatWaktu(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              {/* Tombol Simpan */}
              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedSurat(null)}
                  className="px-4 py-2.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Mengirim Disposisi...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>
                        ACC &amp; Kirim Disposisi ({selectedUnits.length} Unit)
                      </span>
                    </>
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
