import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ChevronDown,
  FileCheck2,
  FileSpreadsheet,
  Inbox,
  Layers,
  Loader2,
  MapPin,
  Printer,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  buildAgendaCsv,
  buildReportPrintHtml,
  buildSuratResmiPrintHtml,
  buildSuratTugasPrintHtml,
  buildUnifiedRekapRecords,
  downloadCsvFile,
  extractMonthKey,
  formatMonthLabel,
  formatTanggalIndonesia,
  generateQrSvg,
  getAvailableMonths,
  resolvePermintaanLayananId,
} from '../utils/exportAndPrint';

const PERMINTAAN_LAYANAN_OPTIONS = [
  { id: 'surat-siswa-aktif', label: 'Surat Keterangan Siswa Aktif' },
  { id: 'pengganti-kartu-pelajar', label: 'Surat Pengganti Kartu Pelajar' },
  { id: 'tidak-ada-un', label: 'Surat Keterangan Tidak Ada UN / SKHUN' },
  { id: 'surat-skkb-telu', label: 'Surat SKKB Tel-U' },
  { id: 'surat-skkb-utbk', label: 'Surat SKKB UTBK' },
  { id: 'surat-skkb-alumni', label: 'Surat SKKB Alumni' },
  { id: 'permintaan-surat-mahasiswa', label: 'Surat Mahasiswa Observasi' },
  { id: 'mahasiswa-penelitian', label: 'Mahasiswa Penelitian' },
];

const PERMINTAAN_STATUS_OPTIONS = ['Diajukan', 'Diproses', 'Disetujui', 'Selesai', 'Ditolak'];

function resolveRekapGroup(rec) {
  if (rec?.grup_rekap) return rec.grup_rekap;
  const jenis = rec?.jenis_surat_rekap || rec?.kategori_rekap || '';
  if (jenis === 'Surat Masuk') return 'Surat Masuk';
  if (
    rec?.print_mode === 'permintaan-ticket' ||
    rec?.kategori_pemohon === 'siswa-alumni' ||
    rec?.kategori_pemohon === 'mahasiswa'
  ) {
    return 'Permintaan Surat';
  }
  return 'Surat Keluar';
}

function resolveSubLabel(rec) {
  const raw = rec.raw_record || rec;
  const group = resolveRekapGroup(rec);
  if (group === 'Surat Masuk') {
    return rec.sumber_data || 'Agenda Masuk';
  }
  if (group === 'Permintaan Surat') {
    return rec.jenis_surat_rekap || raw.jenis_layanan || 'Permintaan Surat';
  }
  if (rec.print_mode === 'pengantar-lomba') {
    return 'Surat Pengantar Lomba/Kegiatan Siswa';
  }
  if (rec.print_mode === 'dispen-siswa') {
    return 'Surat Dispen Siswa';
  }
  if (raw.sumber_pengajuan === 'karyawan' || raw.nip_pemohon || raw.nama_pemohon) {
    return 'Pengajuan Karyawan';
  }
  const jenis = rec.jenis_surat_rekap || rec.kategori_rekap || '';
  if (jenis && jenis !== 'Surat Keluar' && jenis !== 'Surat Keluar Lainnya') {
    return jenis;
  }
  return rec.sumber_data || 'Agenda Keluar';
}

function getStatusBadgeClass(status) {
  const s = String(status || '').toLowerCase();
  if (s.includes('disetujui') || s.includes('selesai') || s.includes('terkirim') || s.includes('didisposisi')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
  }
  if (s.includes('ditolak') || s.includes('batal')) {
    return 'bg-red-50 text-[#CD0B20] border-red-200/80';
  }
  if (s.includes('menunggu') || s.includes('diajukan') || s.includes('diproses')) {
    return 'bg-amber-50 text-amber-800 border-amber-200/80';
  }
  return 'bg-zinc-100 text-zinc-700 border-zinc-200/80';
}

export default function RekapitulasiView({
  rekapArsipList = null,
  suratMasukList = [],
  suratKeluarList = [],
  pengantarLombaList = [],
  dispenSiswaList = [],
  guestTickets = [],
  canCrud = false,
  onDeleteRekap,
  onNavigateDashboard,
  onOpenPrintPreview,
  onPrintTicket,
  onPrintPengantarLomba,
  onPrintDispenSiswa,
  showToast,
}) {
  const [selectedTab, setSelectedTab] = useState('SURAT_KELUAR');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [layananFilter, setLayananFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [printingId, setPrintingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const allRekapRecords = useMemo(() => {
    // Gunakan koleksi arsip permanen `rekap_arsip` dari server agar data yang dihapus
    // di menu lain tetap tersimpan utuh di Rekapitulasi hingga dihapus di sini.
    const sourceRecords = Array.isArray(rekapArsipList)
      ? rekapArsipList.filter((r) => r && r.deleted_from_rekap !== true)
      : buildUnifiedRekapRecords({
          suratMasukList,
          suratKeluarList,
          pengantarLombaList,
          dispenSiswaList,
          guestTickets,
        });

    return [...sourceRecords].sort((a, b) => {
      const dateA = String(a.raw_record?.created_at || a.archived_at || a.tgl_rekap || '');
      const dateB = String(b.raw_record?.created_at || b.archived_at || b.tgl_rekap || '');
      return dateB.localeCompare(dateA);
    });
  }, [
    rekapArsipList,
    suratMasukList,
    suratKeluarList,
    pengantarLombaList,
    dispenSiswaList,
    guestTickets,
  ]);

  const availableMonths = useMemo(
    () => getAvailableMonths(allRekapRecords, 'tgl_rekap'),
    [allRekapRecords]
  );

  const counts = useMemo(() => {
    let suratKeluar = 0;
    let suratMasuk = 0;
    let permintaanSurat = 0;
    let permintaanSiswaAlumni = 0;
    let permintaanMahasiswa = 0;
    let pengajuanKaryawan = 0;

    for (const r of allRekapRecords) {
      const group = resolveRekapGroup(r);
      if (group === 'Surat Masuk') {
        suratMasuk += 1;
      } else if (group === 'Permintaan Surat') {
        permintaanSurat += 1;
        const kat = r.kategori_pemohon || r.raw_record?.kategori_pemohon || r.raw_record?.kategori_surat_masuk;
        if (kat === 'mahasiswa') {
          permintaanMahasiswa += 1;
        } else {
          permintaanSiswaAlumni += 1;
        }
      } else {
        suratKeluar += 1;
        const raw = r.raw_record || r;
        if (
          raw.sumber_pengajuan === 'karyawan' ||
          raw.nip_pemohon ||
          raw.nama_pemohon ||
          r.print_mode === 'pengantar-lomba' ||
          r.print_mode === 'dispen-siswa'
        ) {
          pengajuanKaryawan += 1;
        }
      }
    }

    return {
      ALL: allRekapRecords.length,
      SURAT_KELUAR: suratKeluar,
      SURAT_MASUK: suratMasuk,
      PERMINTAAN_SURAT: permintaanSurat,
      permintaanSiswaAlumni,
      permintaanMahasiswa,
      pengajuanKaryawan,
    };
  }, [allRekapRecords]);

  const selectedLabel =
    selectedTab === 'ALL'
      ? 'Seluruh Arsip'
      : selectedTab === 'SURAT_MASUK'
      ? 'Surat Masuk'
      : selectedTab === 'PERMINTAAN_SURAT'
      ? 'Permintaan Surat'
      : 'Surat Keluar';

  const selectedLayananLabel = useMemo(() => {
    if (layananFilter === 'ALL') return '';
    return PERMINTAAN_LAYANAN_OPTIONS.find((opt) => opt.id === layananFilter)?.label || '';
  }, [layananFilter]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRekapRecords.filter((rec) => {
      const group = resolveRekapGroup(rec);
      if (selectedTab === 'SURAT_KELUAR' && group !== 'Surat Keluar') return false;
      if (selectedTab === 'SURAT_MASUK' && group !== 'Surat Masuk') return false;
      if (selectedTab === 'PERMINTAAN_SURAT' && group !== 'Permintaan Surat') return false;

      if (selectedTab === 'SURAT_KELUAR' && sourceFilter !== 'ALL') {
        const raw = rec.raw_record || rec;
        if (sourceFilter === 'KARYAWAN') {
          const isKaryawan =
            rec.print_mode !== 'pengantar-lomba' &&
            rec.print_mode !== 'dispen-siswa' &&
            (raw.sumber_pengajuan === 'karyawan' ||
              Boolean(raw.nip_pemohon) ||
              Boolean(raw.nama_pemohon) ||
              rec.jenis_surat_rekap === 'Surat Tugas');
          if (!isKaryawan) return false;
        } else if (sourceFilter === 'LOMBA') {
          if (rec.print_mode !== 'pengantar-lomba') return false;
        } else if (sourceFilter === 'DISPEN') {
          if (rec.print_mode !== 'dispen-siswa') return false;
        } else if (sourceFilter === 'AGENDA') {
          const isAgenda =
            rec.print_mode !== 'pengantar-lomba' &&
            rec.print_mode !== 'dispen-siswa' &&
            !raw.nama_pemohon &&
            raw.sumber_pengajuan !== 'karyawan';
          if (!isAgenda) return false;
        }
      }

      if (selectedTab === 'ALL' && sourceFilter !== 'ALL') {
        if (sourceFilter === 'SURAT_KELUAR' && group !== 'Surat Keluar') return false;
        if (sourceFilter === 'SURAT_MASUK' && group !== 'Surat Masuk') return false;
        if (sourceFilter === 'PERMINTAAN_SURAT' && group !== 'Permintaan Surat') return false;
      }

      if (selectedTab === 'PERMINTAAN_SURAT') {
        if (layananFilter !== 'ALL') {
          const resolvedId = rec.layanan_id || resolvePermintaanLayananId(rec.raw_record || rec);
          if (resolvedId !== layananFilter) return false;
        }
        if (statusFilter !== 'ALL') {
          if (String(rec.status_rekap || '').toLowerCase() !== statusFilter.toLowerCase()) {
            return false;
          }
        }
      }

      if (selectedMonth !== 'ALL' && extractMonthKey(rec, 'tgl_rekap') !== selectedMonth) {
        return false;
      }

      if (!q) return true;
      const raw = rec.raw_record || rec;
      const timNames = Array.isArray(raw.daftar_petugas)
        ? raw.daftar_petugas.map((p) => `${p?.nama || ''} ${p?.nip || ''}`).join(' ').toLowerCase()
        : '';
      const pesertaNames = Array.isArray(raw.daftar_peserta)
        ? raw.daftar_peserta.map((p) => `${p?.nama || ''} ${p?.nis || ''} ${p?.kelas || ''}`).join(' ').toLowerCase()
        : '';
      return (
        String(rec.nomor_resmi || '').toLowerCase().includes(q) ||
        String(raw.kode_tiket || '').toLowerCase().includes(q) ||
        String(rec.jenis_surat_rekap || '').toLowerCase().includes(q) ||
        String(rec.perihal_rekap || '').toLowerCase().includes(q) ||
        String(rec.pengirim_penerima || '').toLowerCase().includes(q) ||
        String(rec.ditujukan_kepada_utama || '').toLowerCase().includes(q) ||
        String(rec.sumber_data || '').toLowerCase().includes(q) ||
        timNames.includes(q) ||
        pesertaNames.includes(q)
      );
    });
  }, [
    allRekapRecords,
    selectedTab,
    sourceFilter,
    layananFilter,
    statusFilter,
    selectedMonth,
    searchQuery,
  ]);

  const hasActiveFilter =
    selectedMonth !== 'ALL' ||
    sourceFilter !== 'ALL' ||
    layananFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    Boolean(searchQuery.trim());

  const handleSelectTab = (tab) => {
    setSelectedTab(tab);
    setSourceFilter('ALL');
    setLayananFilter('ALL');
    setStatusFilter('ALL');
  };

  const handleExportCsv = () => {
    const csv = buildAgendaCsv('rekap', filteredRecords);
    const labelForFile =
      selectedTab === 'PERMINTAAN_SURAT' && selectedLayananLabel
        ? `${selectedLabel}-${selectedLayananLabel}`
        : selectedLabel;
    const slug = labelForFile.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
    downloadCsvFile(csv, `Rekapitulasi-${slug}-SMK-Telkom.csv`);
    if (showToast) {
      showToast(
        'success',
        `File Excel/CSV Rekapitulasi ${selectedLabel} (${filteredRecords.length} data) berhasil diunduh.`
      );
    }
  };

  const handlePrintRekapReport = async () => {
    setPrintingId('REPORT');
    try {
      const monthLabel = formatMonthLabel(selectedMonth);
      const categoryTitle =
        selectedTab === 'PERMINTAAN_SURAT' && selectedLayananLabel
          ? `${selectedLabel} (${selectedLayananLabel})`
          : selectedLabel;
      const qrSvg = await generateQrSvg(
        `SMKTELKOM-REKAP|${categoryTitle}|${monthLabel}|TOTAL:${filteredRecords.length}`
      );
      const html = buildReportPrintHtml({
        type: 'rekap',
        categoryTitle,
        records: filteredRecords,
        monthLabel,
        unitLabel:
          selectedTab === 'PERMINTAAN_SURAT' && statusFilter !== 'ALL'
            ? `Status: ${statusFilter}`
            : 'Semua Unit',
        qrSvg,
      });
      if (onOpenPrintPreview) {
        onOpenPrintPreview({
          title: `Laporan Rekapitulasi — ${categoryTitle}`,
          subtitle: `Periode: ${monthLabel} · ${filteredRecords.length} dokumen`,
          html,
        });
      }
    } finally {
      setPrintingId(null);
    }
  };

  const handlePrintSingleDocument = async (item) => {
    const itemKey = item.rekap_id || item.id;
    setPrintingId(itemKey);
    try {
      const raw = item.raw_record || item;

      if (item.print_mode === 'permintaan-ticket' && onPrintTicket) {
        await onPrintTicket(raw);
        return;
      }
      if (item.print_mode === 'pengantar-lomba' && onPrintPengantarLomba) {
        await onPrintPengantarLomba(raw);
        return;
      }
      if (item.print_mode === 'dispen-siswa' && onPrintDispenSiswa) {
        await onPrintDispenSiswa(raw);
        return;
      }

      const nomor = item.nomor_resmi || raw.nomor_surat || '-';
      const isMasuk = resolveRekapGroup(item) === 'Surat Masuk' || item.print_mode === 'masuk';
      const isSuratTugas =
        item.print_mode === 'surat-tugas' ||
        raw.sumber_pengajuan === 'karyawan' ||
        Boolean(raw.nip_pemohon);

      const qrSvg = await generateQrSvg(
        `SMKTELKOM-VERIFY|${isMasuk ? 'Surat Masuk' : 'Surat Keluar'}|NO:${nomor}|TGL:${item.tgl_rekap}`
      );
      const printMode = isMasuk ? 'masuk' : 'keluar';
      const html = isMasuk
        ? buildSuratResmiPrintHtml({ surat: raw, mode: 'masuk', qrSvg })
        : isSuratTugas
        ? buildSuratTugasPrintHtml({ surat: raw, qrSvg })
        : buildSuratResmiPrintHtml({ surat: raw, mode: 'keluar', qrSvg });

      if (onOpenPrintPreview) {
        onOpenPrintPreview({
          title: `Cetak ${isMasuk ? 'Surat Masuk' : 'Surat Keluar'} — ${nomor}`,
          subtitle: `${item.perihal_rekap} · SMK Telkom Purwokerto`,
          html,
          suratContext: { surat: raw, mode: printMode, qrSvg },
        });
      }
    } finally {
      setPrintingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteRekap) return;
    setDeleting(true);
    try {
      await onDeleteRekap(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-7">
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
              <span>Dashboard</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">Rekapitulasi</span>
          </div>

          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
            Rekapitulasi Persuratan
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1">
            Arsip pengumpulan data seluruh surat keluar, surat masuk, dan permintaan surat. Data
            yang dihapus di menu lain tetap tersimpan aman di sini kecuali dihapus langsung dari
            Rekapitulasi.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 text-xs sm:text-sm font-semibold text-zinc-800 bg-white border border-zinc-200/90 hover:border-zinc-300 hover:bg-zinc-50 rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-all"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            onClick={handlePrintRekapReport}
            disabled={printingId === 'REPORT'}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-xs sm:text-sm font-semibold text-white bg-gradient-to-b from-[#DC142A] to-[#BD091D] hover:from-[#C81024] hover:to-[#A40818] rounded-xl shadow-sm shadow-[#CD0B20]/25 transition-all disabled:opacity-60"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Cetak PDF</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Utama — 4 Kartu Tab Elegan */}
      <section
        aria-label="Ringkasan Total Rekapitulasi"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        <button
          type="button"
          onClick={() => handleSelectTab('SURAT_KELUAR')}
          className={`group p-4 sm:p-5 text-left rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3 ${
            selectedTab === 'SURAT_KELUAR'
              ? 'bg-gradient-to-br from-white via-white to-red-50/70 border-[#CD0B20] shadow-md shadow-[#CD0B20]/10 ring-1 ring-[#CD0B20]/20'
              : 'bg-white border-zinc-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-zinc-300 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                selectedTab === 'SURAT_KELUAR'
                  ? 'bg-gradient-to-br from-[#DC142A] to-[#B4091B] text-white shadow-sm shadow-[#CD0B20]/25'
                  : 'bg-red-50 text-[#CD0B20] ring-1 ring-red-200/60'
              }`}
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </span>
            {selectedTab === 'SURAT_KELUAR' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#CD0B20] text-white text-[10px] font-semibold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-white/90" aria-hidden="true" />
                Aktif
              </span>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-500">Surat Keluar</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tabular-nums mt-1 leading-none">
              {counts.SURAT_KELUAR}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1.5 line-clamp-1">
              {counts.pengajuanKaryawan} pengajuan karyawan
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('SURAT_MASUK')}
          className={`group p-4 sm:p-5 text-left rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3 ${
            selectedTab === 'SURAT_MASUK'
              ? 'bg-gradient-to-br from-white via-white to-sky-50/80 border-sky-500 shadow-md shadow-sky-500/10 ring-1 ring-sky-400/25'
              : 'bg-white border-zinc-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-zinc-300 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                selectedTab === 'SURAT_MASUK'
                  ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/25'
                  : 'bg-sky-50 text-sky-600 ring-1 ring-sky-200/60'
              }`}
            >
              <Inbox className="w-4 h-4" aria-hidden="true" />
            </span>
            {selectedTab === 'SURAT_MASUK' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-semibold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-white/90" aria-hidden="true" />
                Aktif
              </span>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-500">Surat Masuk</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tabular-nums mt-1 leading-none">
              {counts.SURAT_MASUK}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1.5 line-clamp-1">
              Surat dinas &amp; instansi
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('PERMINTAAN_SURAT')}
          className={`group p-4 sm:p-5 text-left rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3 ${
            selectedTab === 'PERMINTAAN_SURAT'
              ? 'bg-gradient-to-br from-white via-white to-emerald-50/80 border-emerald-500 shadow-md shadow-emerald-500/10 ring-1 ring-emerald-400/25'
              : 'bg-white border-zinc-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-zinc-300 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                selectedTab === 'PERMINTAAN_SURAT'
                  ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                  : 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/60'
              }`}
            >
              <FileCheck2 className="w-4 h-4" aria-hidden="true" />
            </span>
            {selectedTab === 'PERMINTAAN_SURAT' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-semibold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-white/90" aria-hidden="true" />
                Aktif
              </span>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-500">Permintaan Surat</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tabular-nums mt-1 leading-none">
              {counts.PERMINTAAN_SURAT}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1.5 line-clamp-1">
              Siswa ({counts.permintaanSiswaAlumni}) · Mhs ({counts.permintaanMahasiswa})
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('ALL')}
          className={`group p-4 sm:p-5 text-left rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3 ${
            selectedTab === 'ALL'
              ? 'bg-gradient-to-br from-white via-white to-zinc-100/90 border-zinc-800 shadow-md shadow-zinc-900/10 ring-1 ring-zinc-700/20'
              : 'bg-white border-zinc-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-zinc-300 hover:shadow-md hover:-translate-y-0.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                selectedTab === 'ALL'
                  ? 'bg-zinc-900 text-white shadow-sm'
                  : 'bg-zinc-100 text-zinc-600'
              }`}
            >
              <Layers className="w-4 h-4" aria-hidden="true" />
            </span>
            {selectedTab === 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-900 text-white text-[10px] font-semibold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-white/90" aria-hidden="true" />
                Aktif
              </span>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-500">Seluruh Arsip</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tabular-nums mt-1 leading-none">
              {counts.ALL}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1.5 line-clamp-1">
              Gabungan semua arsip
            </p>
          </div>
        </button>
      </section>

      {/* Daftar Data Rekapitulasi (Kartu Mobile + Tabel Desktop) */}
      <section className="bg-white border border-zinc-200/80 rounded-2xl shadow-[0_1px_3px_rgba(16,24,40,0.05)] overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-zinc-200/80 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 flex-1 min-w-0">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor, resi, pemohon, perihal..."
                className="w-full h-9 pl-9 pr-3 text-sm bg-zinc-50/70 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              {selectedTab === 'SURAT_KELUAR' && (
                <div className="relative">
                  <select
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value)}
                    aria-label="Filter Jenis Surat Keluar"
                    className="w-full appearance-none h-9 pl-3 pr-7 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                  >
                    <option value="ALL">Semua Jenis</option>
                    <option value="KARYAWAN">Pengajuan Karyawan</option>
                    <option value="LOMBA">Pengantar Lomba/Kegiatan Siswa</option>
                    <option value="DISPEN">Dispen Siswa</option>
                    <option value="AGENDA">Agenda Keluar</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              {selectedTab === 'PERMINTAAN_SURAT' && (
                <>
                  <div className="relative col-span-2 sm:col-span-1">
                    <select
                      value={layananFilter}
                      onChange={(e) => setLayananFilter(e.target.value)}
                      aria-label="Filter Jenis Permintaan Surat"
                      className="w-full appearance-none h-9 pl-3 pr-7 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                    >
                      <option value="ALL">Semua Jenis Layanan</option>
                      {PERMINTAAN_LAYANAN_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  <div className="relative">
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      aria-label="Filter Status Permintaan Surat"
                      className="w-full appearance-none h-9 pl-3 pr-7 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                    >
                      <option value="ALL">Semua Status</option>
                      {PERMINTAAN_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </>
              )}

              {selectedTab === 'ALL' && (
                <div className="relative">
                  <select
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value)}
                    aria-label="Filter Kelompok Arsip"
                    className="w-full appearance-none h-9 pl-3 pr-7 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                  >
                    <option value="ALL">Semua Kelompok</option>
                    <option value="SURAT_KELUAR">Surat Keluar</option>
                    <option value="SURAT_MASUK">Surat Masuk</option>
                    <option value="PERMINTAAN_SURAT">Permintaan Surat</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              <div className={`relative ${selectedTab === 'SURAT_MASUK' ? 'col-span-2 sm:col-span-1' : ''}`}>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  aria-label="Filter Bulan Rekapitulasi"
                  className="w-full appearance-none h-9 pl-3 pr-7 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                >
                  <option value="ALL">Semua Bulan</option>
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5">
            <span className="text-xs font-semibold text-zinc-700 bg-zinc-100 px-2.5 py-1 rounded-lg">
              {selectedLabel}: {filteredRecords.length}
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMonth('ALL');
                  setSourceFilter('ALL');
                  setLayananFilter('ALL');
                  setStatusFilter('ALL');
                  setSearchQuery('');
                }}
                className="text-xs font-semibold text-[#CD0B20] hover:underline"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-zinc-500">
            Belum ada data rekapan pada kategori <strong>{selectedLabel}</strong> yang sesuai filter.
          </div>
        ) : (
          <>
            {/* Tampilan Kartu Mobile (< lg) — Tanpa Scroll Horizontal */}
            <div className="lg:hidden divide-y divide-zinc-100">
              {filteredRecords.map((item) => {
                const itemKey = item.rekap_id || item.id;
                const group = resolveRekapGroup(item);
                const isMasuk = group === 'Surat Masuk';
                const isPermintaan = group === 'Permintaan Surat';
                const subLabel = resolveSubLabel(item);
                const raw = item.raw_record || item;
                const petugasList = Array.isArray(raw.daftar_petugas) ? raw.daftar_petugas : [];
                const pesertaList = Array.isArray(raw.daftar_peserta) ? raw.daftar_peserta : [];
                const extraRe = Math.max(0, petugasList.length - 1);
                const tempat = raw.tempat || raw.tempat_kegiatan || '';
                const kodeTiket = raw.kode_tiket || item.kode_tiket || '';
                const showKodeTiketSub =
                  isPermintaan && kodeTiket && kodeTiket !== item.nomor_resmi;

                const groupBadgeClass = isMasuk
                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                  : isPermintaan
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                  : 'bg-red-50 text-[#CD0B20] border-red-200/80';

                return (
                  <article key={itemKey} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${groupBadgeClass}`}
                        >
                          {group}
                        </span>
                        <span className="text-[11px] font-medium text-zinc-500 truncate">
                          {subLabel}
                        </span>
                        {item.sumber_dihapus && (
                          <span
                            title="Data di menu asal sudah dihapus, arsip tetap tersimpan di Rekapitulasi"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-[10px] font-semibold text-zinc-600"
                          >
                            <Archive className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>Arsip Tersimpan</span>
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap shrink-0 ${getStatusBadgeClass(
                          item.status_rekap
                        )}`}
                      >
                        {item.status_rekap || 'Tercatat'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-zinc-950 leading-snug">
                        {item.perihal_rekap || '-'}
                      </p>
                      <p className="text-xs text-zinc-700 font-medium">
                        {item.pengirim_penerima || '-'}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {formatTanggalIndonesia(item.tgl_rekap)} ·{' '}
                        {isPermintaan
                          ? `${
                              (item.kategori_pemohon || raw.kategori_pemohon) === 'mahasiswa'
                                ? 'Mahasiswa'
                                : 'Siswa & Alumni'
                            } · ${item.unit_kerja}`
                          : item.unit_kerja}
                      </p>
                    </div>

                    <div className="rounded-lg bg-zinc-50 border border-zinc-200/70 px-3 py-2 space-y-1">
                      <p className="font-mono text-[11px] font-semibold text-zinc-900 break-all">
                        {item.nomor_resmi && item.nomor_resmi !== '-'
                          ? item.nomor_resmi
                          : 'Belum bernomor'}
                      </p>
                      {showKodeTiketSub && (
                        <p className="font-mono text-[10px] text-zinc-500 break-all">
                          Resi: {kodeTiket}
                        </p>
                      )}
                      {tempat && (
                        <p className="inline-flex items-start gap-1 text-[11px] text-zinc-500">
                          <MapPin className="w-3 h-3 text-zinc-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{tempat}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {extraRe > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#CD0B20] bg-red-50 border border-red-200/70 rounded px-1.5 py-0.5">
                            <Users className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>+{extraRe} rekan</span>
                          </span>
                        )}
                        {pesertaList.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/70 rounded px-1.5 py-0.5">
                            <Users className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{pesertaList.length} siswa</span>
                          </span>
                        )}
                      </div>

                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={printingId === itemKey}
                          onClick={() => handlePrintSingleDocument(item)}
                          className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold text-zinc-800 bg-white border border-zinc-200 hover:border-[#CD0B20] hover:text-[#CD0B20] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                        >
                          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cetak</span>
                        </button>
                        {canCrud && onDeleteRekap && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus data dari Rekapitulasi"
                            aria-label={`Hapus ${item.perihal_rekap || 'data'} dari Rekapitulasi`}
                            className="w-8 h-8 rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 border border-zinc-200/80 inline-flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Tabel Desktop (>= lg) */}
            <div className="hidden lg:block">
              <table className="w-full table-fixed text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50/90 border-b border-zinc-200/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <th className="py-3 px-4 w-[16%]">Jenis &amp; Sumber</th>
                    <th className="py-3 px-4 w-[24%]">Tanggal &amp; Nomor Surat</th>
                    <th className="py-3 px-4 w-[20%]">
                      {selectedTab === 'SURAT_MASUK'
                        ? 'Asal Surat'
                        : selectedTab === 'PERMINTAAN_SURAT'
                        ? 'Pemohon & Instansi'
                        : 'Pemohon / Pegawai'}
                    </th>
                    <th className="py-3 px-4 w-[26%]">
                      {selectedTab === 'PERMINTAAN_SURAT' ? 'Perihal & Keterangan' : 'Perihal & Tempat'}
                    </th>
                    <th className="py-3 px-4 w-[14%] text-right">Status &amp; Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-[13px] text-zinc-800">
                  {filteredRecords.map((item) => {
                    const itemKey = item.rekap_id || item.id;
                    const group = resolveRekapGroup(item);
                    const isMasuk = group === 'Surat Masuk';
                    const isPermintaan = group === 'Permintaan Surat';
                    const subLabel = resolveSubLabel(item);
                    const raw = item.raw_record || item;
                    const petugasList = Array.isArray(raw.daftar_petugas) ? raw.daftar_petugas : [];
                    const pesertaList = Array.isArray(raw.daftar_peserta) ? raw.daftar_peserta : [];
                    const extraRe = Math.max(0, petugasList.length - 1);
                    const tempat = raw.tempat || raw.tempat_kegiatan || '';
                    const kodeTiket = raw.kode_tiket || item.kode_tiket || '';
                    const showKodeTiketSub =
                      isPermintaan && kodeTiket && kodeTiket !== item.nomor_resmi;

                    const groupBadgeClass = isMasuk
                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                      : isPermintaan
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                      : 'bg-red-50 text-[#CD0B20] border-red-200/80';

                    return (
                      <tr
                        key={itemKey}
                        className="hover:bg-zinc-50/80 transition-colors align-top"
                      >
                        <td className="py-3.5 px-3.5 break-words">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${groupBadgeClass}`}
                          >
                            {group}
                          </span>
                          <p className="text-[11px] text-zinc-600 font-medium mt-1 leading-snug">
                            {subLabel}
                          </p>
                          {item.sumber_dihapus && (
                            <span
                              title="Data di menu asal sudah dihapus, namun arsip tetap tersimpan di Rekapitulasi"
                              className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-[10px] font-semibold text-zinc-600"
                            >
                              <Archive className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                              <span>Arsip Tersimpan</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <p className="font-mono text-xs font-medium text-zinc-600 tabular-nums">
                            {formatTanggalIndonesia(item.tgl_rekap)}
                          </p>
                          <div className="mt-1.5">
                            {item.nomor_resmi && item.nomor_resmi !== '-' ? (
                              <span
                                title={item.nomor_resmi}
                                className="inline-block font-mono text-[11px] font-semibold text-zinc-800 bg-zinc-100/85 border border-zinc-200/70 px-2 py-0.5 rounded-md whitespace-nowrap"
                              >
                                {item.nomor_resmi}
                              </span>
                            ) : (
                              <span className="text-[11px] italic text-zinc-400">
                                Belum bernomor
                              </span>
                            )}
                          </div>
                          {showKodeTiketSub && (
                            <p className="font-mono text-[10px] text-zinc-400 mt-1 whitespace-nowrap">
                              Resi: {kodeTiket}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-3.5 break-words">
                          <p className="font-semibold text-zinc-900 leading-snug">
                            {item.pengirim_penerima || '-'}
                          </p>
                          {extraRe > 0 && (
                            <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#CD0B20] bg-red-50 border border-red-200/70 rounded px-1.5 py-0.5">
                              <Users className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>+{extraRe} rekan ({petugasList.length} orang)</span>
                            </p>
                          )}
                          {pesertaList.length > 0 && (
                            <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/70 rounded px-1.5 py-0.5">
                              <Users className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{pesertaList.length} siswa</span>
                            </p>
                          )}
                          <p className="text-[11px] text-zinc-500 mt-0.5">
                            {isPermintaan
                              ? `${
                                  (item.kategori_pemohon || raw.kategori_pemohon) === 'mahasiswa'
                                    ? 'Mahasiswa'
                                    : 'Siswa & Alumni'
                                } · ${item.unit_kerja}`
                              : item.unit_kerja}
                          </p>
                        </td>

                        <td className="py-3.5 px-3.5 break-words leading-snug">
                          <p className="font-medium text-zinc-900">{item.perihal_rekap || '-'}</p>
                          {tempat && (
                            <p className="mt-1 inline-flex items-start gap-1 text-xs text-zinc-500">
                              <MapPin
                                className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{tempat}</span>
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-3.5 text-right">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${getStatusBadgeClass(
                                item.status_rekap
                              )}`}
                            >
                              {item.status_rekap || 'Tercatat'}
                            </span>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={printingId === itemKey}
                                onClick={() => handlePrintSingleDocument(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-zinc-800 bg-white border border-zinc-200 hover:border-[#CD0B20] hover:text-[#CD0B20] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                              >
                                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Cetak</span>
                              </button>
                              {canCrud && onDeleteRekap && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  title="Hapus dari Rekapitulasi"
                                  aria-label={`Hapus ${item.perihal_rekap || 'data'} dari Rekapitulasi`}
                                  className="w-7 h-7 rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 border border-transparent hover:border-red-200/70 inline-flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Modal Konfirmasi Hapus Khusus Rekapitulasi */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Hapus Data Rekapitulasi"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </div>
                <h2 className="font-display text-base font-bold text-zinc-950">
                  Hapus dari Rekapitulasi?
                </h2>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-sm text-zinc-600">
              <p>
                Data arsip berikut akan dihapus dari daftar <strong>Rekapitulasi Persuratan</strong>:
              </p>
              <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-3 space-y-1 text-xs">
                <p className="font-bold text-zinc-900">{deleteTarget.perihal_rekap || '-'}</p>
                <p className="font-mono text-zinc-600 break-all">
                  {deleteTarget.nomor_resmi && deleteTarget.nomor_resmi !== '-'
                    ? deleteTarget.nomor_resmi
                    : 'Belum bernomor'}
                </p>
                <p className="text-zinc-500">{deleteTarget.pengirim_penerima || '-'}</p>
              </div>
              <p className="text-xs text-zinc-500">
                Menghapus di Rekapitulasi tidak akan menghapus data asli di menu Surat Keluar /
                Masuk / Permintaan Surat (jika masih ada).
              </p>
            </div>

            <div className="px-5 py-3.5 bg-zinc-50/70 border-t border-zinc-100 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-4 text-xs sm:text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 h-9 px-4 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Ya, Hapus Rekap</span>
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
