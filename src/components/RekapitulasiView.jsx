import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  FileCheck2,
  FileSpreadsheet,
  Inbox,
  Layers,
  MapPin,
  Printer,
  Search,
  Send,
  Users,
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
    return 'Surat Pengantar Lomba';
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
  suratMasukList = [],
  suratKeluarList = [],
  pengantarLombaList = [],
  dispenSiswaList = [],
  guestTickets = [],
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

  const allRekapRecords = useMemo(() => {
    const unified = buildUnifiedRekapRecords({
      suratMasukList,
      suratKeluarList,
      pengantarLombaList,
      dispenSiswaList,
      guestTickets,
    });
    return [...unified].sort((a, b) => {
      const dateA = String(a.raw_record?.created_at || a.tgl_rekap || '');
      const dateB = String(b.raw_record?.created_at || b.tgl_rekap || '');
      return dateB.localeCompare(dateA);
    });
  }, [suratMasukList, suratKeluarList, pengantarLombaList, dispenSiswaList, guestTickets]);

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
    setPrintingId(item.rekap_id);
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
              <span>Dashboard</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">Rekapitulasi</span>
          </div>

          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
            Rekapitulasi Persuratan
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Seluruh surat keluar (termasuk pengajuan karyawan, pengantar lomba &amp; dispen siswa),
            surat masuk dinas, dan permintaan surat siswa/alumni/mahasiswa tersimpan otomatis di
            sini untuk diekspor ke Excel maupun dicetak PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs sm:text-sm font-semibold text-zinc-800 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Export Excel (.CSV)</span>
          </button>

          <button
            type="button"
            onClick={handlePrintRekapReport}
            disabled={printingId === 'REPORT'}
            className="inline-flex items-center gap-1.5 h-10 px-4 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Laporan PDF</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Utama (4 Kartu Bersih: Surat Keluar, Surat Masuk, Permintaan Surat, Seluruh Arsip) */}
      <section
        aria-label="Ringkasan Total Rekapitulasi"
        className="bg-white border border-zinc-200/90 rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => handleSelectTab('SURAT_KELUAR')}
          className={`p-5 text-left transition-colors ${
            selectedTab === 'SURAT_KELUAR'
              ? 'bg-red-50/50 ring-1 ring-inset ring-[#CD0B20]/30'
              : 'hover:bg-zinc-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#CD0B20]">
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Surat Keluar</span>
            </span>
            {selectedTab === 'SURAT_KELUAR' && (
              <span className="text-[11px] font-semibold text-[#CD0B20]">Aktif</span>
            )}
          </div>
          <p className="font-display text-3xl font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {counts.SURAT_KELUAR}
          </p>
          <p className="text-xs text-zinc-500 mt-1.5">
            Surat keluar, lomba &amp; dispen ({counts.pengajuanKaryawan} pengajuan)
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('SURAT_MASUK')}
          className={`p-5 text-left transition-colors ${
            selectedTab === 'SURAT_MASUK'
              ? 'bg-sky-50/50 ring-1 ring-inset ring-sky-400/40'
              : 'hover:bg-zinc-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700">
              <Inbox className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Surat Masuk</span>
            </span>
            {selectedTab === 'SURAT_MASUK' && (
              <span className="text-[11px] font-semibold text-sky-700">Aktif</span>
            )}
          </div>
          <p className="font-display text-3xl font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {counts.SURAT_MASUK}
          </p>
          <p className="text-xs text-zinc-500 mt-1.5">
            Surat dinas masuk &amp; undangan instansi
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('PERMINTAAN_SURAT')}
          className={`p-5 text-left transition-colors ${
            selectedTab === 'PERMINTAAN_SURAT'
              ? 'bg-emerald-50/60 ring-1 ring-inset ring-emerald-400/50'
              : 'hover:bg-zinc-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Permintaan Surat</span>
            </span>
            {selectedTab === 'PERMINTAAN_SURAT' && (
              <span className="text-[11px] font-semibold text-emerald-700">Aktif</span>
            )}
          </div>
          <p className="font-display text-3xl font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {counts.PERMINTAAN_SURAT}
          </p>
          <p className="text-xs text-zinc-500 mt-1.5">
            Siswa/Alumni ({counts.permintaanSiswaAlumni}) · Mahasiswa ({counts.permintaanMahasiswa})
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('ALL')}
          className={`p-5 text-left transition-colors ${
            selectedTab === 'ALL'
              ? 'bg-zinc-100/80 ring-1 ring-inset ring-zinc-400/40'
              : 'hover:bg-zinc-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Seluruh Arsip</span>
            </span>
            {selectedTab === 'ALL' && (
              <span className="text-[11px] font-semibold text-zinc-800">Aktif</span>
            )}
          </div>
          <p className="font-display text-3xl font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {counts.ALL}
          </p>
          <p className="text-xs text-zinc-500 mt-1.5">
            Gabungan surat keluar, masuk &amp; permintaan
          </p>
        </button>
      </section>

      {/* Tabel Data Rekapitulasi (5 Kolom Proporsional, Tanpa Scroll Horizontal) */}
      <section className="bg-white border border-zinc-200/90 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor surat, kode resi, pemohon, perihal..."
                className="w-full h-9 pl-9 pr-3 text-sm bg-zinc-50/70 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
              />
            </div>

            {selectedTab === 'SURAT_KELUAR' && (
              <div className="relative">
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  aria-label="Filter Jenis Surat Keluar"
                  className="appearance-none h-9 pl-3 pr-8 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                >
                  <option value="ALL">Semua Jenis Keluar</option>
                  <option value="KARYAWAN">Pengajuan Karyawan / Surat Tugas</option>
                  <option value="LOMBA">Surat Pengantar Lomba</option>
                  <option value="DISPEN">Surat Dispen Siswa</option>
                  <option value="AGENDA">Agenda Keluar Resmi</option>
                </select>
                <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}

            {selectedTab === 'PERMINTAAN_SURAT' && (
              <>
                <div className="relative">
                  <select
                    value={layananFilter}
                    onChange={(e) => setLayananFilter(e.target.value)}
                    aria-label="Filter Jenis Permintaan Surat"
                    className="appearance-none h-9 pl-3 pr-8 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                  >
                    <option value="ALL">Semua Jenis Layanan</option>
                    {PERMINTAAN_LAYANAN_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <div className="relative">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter Status Permintaan Surat"
                    className="appearance-none h-9 pl-3 pr-8 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                  >
                    <option value="ALL">Semua Status</option>
                    {PERMINTAAN_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </>
            )}

            {selectedTab === 'ALL' && (
              <div className="relative">
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  aria-label="Filter Kelompok Arsip"
                  className="appearance-none h-9 pl-3 pr-8 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                >
                  <option value="ALL">Semua Kelompok</option>
                  <option value="SURAT_KELUAR">Surat Keluar</option>
                  <option value="SURAT_MASUK">Surat Masuk</option>
                  <option value="PERMINTAAN_SURAT">Permintaan Surat</option>
                </select>
                <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}

            <div className="relative">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Filter Bulan Rekapitulasi"
                className="appearance-none h-9 pl-3 pr-8 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Bulan</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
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

        <div className="overflow-x-auto lg:overflow-x-visible">
          <table className="w-full lg:table-fixed text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50/80 border-b border-zinc-200/80 text-xs font-semibold text-zinc-500">
                <th className="py-3 px-3.5 lg:w-[17%]">Jenis &amp; Sumber</th>
                <th className="py-3 px-3.5 lg:w-[22%]">Tanggal &amp; Nomor Surat</th>
                <th className="py-3 px-3.5 lg:w-[21%]">
                  {selectedTab === 'SURAT_MASUK'
                    ? 'Asal Surat'
                    : selectedTab === 'PERMINTAAN_SURAT'
                    ? 'Pemohon & Instansi'
                    : 'Pemohon / Pegawai'}
                </th>
                <th className="py-3 px-3.5 lg:w-[26%]">
                  {selectedTab === 'PERMINTAAN_SURAT' ? 'Perihal & Keterangan' : 'Perihal & Tempat'}
                </th>
                <th className="py-3 px-3.5 lg:w-[14%] text-right">Status &amp; Cetak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-[13px] text-zinc-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 px-6 text-center text-sm text-zinc-500">
                    Belum ada data rekapan pada kategori <strong>{selectedLabel}</strong> yang
                    sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((item) => {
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
                      key={item.rekap_id}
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
                      </td>

                      <td className="py-3.5 px-3.5 break-words">
                        <p className="font-mono text-xs font-medium text-zinc-800 tabular-nums">
                          {formatTanggalIndonesia(item.tgl_rekap)}
                        </p>
                        <p className="font-mono text-[11px] font-semibold text-zinc-900 mt-1 break-all">
                          {item.nomor_resmi && item.nomor_resmi !== '-'
                            ? item.nomor_resmi
                            : 'Belum bernomor'}
                        </p>
                        {showKodeTiketSub && (
                          <p className="font-mono text-[10px] text-zinc-400 mt-0.5 break-all">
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
                          <button
                            type="button"
                            disabled={printingId === item.rekap_id}
                            onClick={() => handlePrintSingleDocument(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-zinc-800 bg-white border border-zinc-200 hover:border-[#CD0B20] hover:text-[#CD0B20] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                          >
                            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Cetak</span>
                          </button>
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
    </div>
  );
}
