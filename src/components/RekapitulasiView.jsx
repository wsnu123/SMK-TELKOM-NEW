import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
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
} from '../utils/exportAndPrint';

function resolveRekapGroup(rec) {
  const jenis = rec.jenis_surat_rekap || rec.kategori_rekap || '';
  if (jenis === 'Surat Masuk') return 'Surat Masuk';
  return 'Surat Keluar';
}

function resolveSubLabel(rec) {
  const raw = rec.raw_record || rec;
  if (resolveRekapGroup(rec) === 'Surat Masuk') {
    return rec.sumber_data || 'Agenda Masuk';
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

export default function RekapitulasiView({
  suratMasukList = [],
  suratKeluarList = [],
  guestTickets = [],
  onNavigateDashboard,
  onOpenPrintPreview,
  showToast,
}) {
  const [selectedTab, setSelectedTab] = useState('SURAT_KELUAR');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [printingId, setPrintingId] = useState(null);

  const allRekapRecords = useMemo(() => {
    const unified = buildUnifiedRekapRecords({
      suratMasukList,
      suratKeluarList,
      guestTickets,
    });
    return unified;
  }, [suratMasukList, suratKeluarList, guestTickets]);

  const availableMonths = useMemo(
    () => getAvailableMonths(allRekapRecords, 'tgl_rekap'),
    [allRekapRecords]
  );

  const counts = useMemo(() => {
    let suratKeluar = 0;
    let suratMasuk = 0;
    let pengajuanKaryawan = 0;
    for (const r of allRekapRecords) {
      if (resolveRekapGroup(r) === 'Surat Masuk') {
        suratMasuk += 1;
      } else {
        suratKeluar += 1;
        const raw = r.raw_record || r;
        if (raw.sumber_pengajuan === 'karyawan' || raw.nip_pemohon || raw.nama_pemohon) {
          pengajuanKaryawan += 1;
        }
      }
    }
    return {
      ALL: allRekapRecords.length,
      SURAT_KELUAR: suratKeluar,
      SURAT_MASUK: suratMasuk,
      pengajuanKaryawan,
    };
  }, [allRekapRecords]);

  const selectedLabel =
    selectedTab === 'ALL'
      ? 'Seluruh Arsip'
      : selectedTab === 'SURAT_MASUK'
      ? 'Surat Masuk'
      : 'Surat Keluar';

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRekapRecords.filter((rec) => {
      const group = resolveRekapGroup(rec);
      if (selectedTab === 'SURAT_KELUAR' && group !== 'Surat Keluar') return false;
      if (selectedTab === 'SURAT_MASUK' && group !== 'Surat Masuk') return false;

      if (sourceFilter === 'KARYAWAN') {
        const raw = rec.raw_record || rec;
        const isKaryawan =
          group === 'Surat Keluar' &&
          (raw.sumber_pengajuan === 'karyawan' ||
            Boolean(raw.nip_pemohon) ||
            Boolean(raw.nama_pemohon) ||
            rec.jenis_surat_rekap === 'Surat Tugas');
        if (!isKaryawan) return false;
      } else if (sourceFilter === 'LAYANAN_TAMU') {
        const isPortal =
          String(rec.sumber_data || '').includes('Portal') ||
          String(rec.rekap_id || '').startsWith('tiket-') ||
          String(rec.raw_record?.lampiran || '').startsWith('Tiket ');
        if (!isPortal) return false;
      }

      if (selectedMonth !== 'ALL' && extractMonthKey(rec, 'tgl_rekap') !== selectedMonth) {
        return false;
      }

      if (!q) return true;
      const raw = rec.raw_record || rec;
      const timNames = Array.isArray(raw.daftar_petugas)
        ? raw.daftar_petugas.map((p) => `${p?.nama || ''} ${p?.nip || ''}`).join(' ').toLowerCase()
        : '';
      return (
        String(rec.nomor_resmi || '').toLowerCase().includes(q) ||
        String(rec.perihal_rekap || '').toLowerCase().includes(q) ||
        String(rec.pengirim_penerima || '').toLowerCase().includes(q) ||
        String(rec.ditujukan_kepada_utama || '').toLowerCase().includes(q) ||
        String(rec.sumber_data || '').toLowerCase().includes(q) ||
        timNames.includes(q)
      );
    });
  }, [allRekapRecords, selectedTab, sourceFilter, selectedMonth, searchQuery]);

  const handleExportCsv = () => {
    const csv = buildAgendaCsv('rekap', filteredRecords);
    const slug = selectedLabel.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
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
      const qrSvg = await generateQrSvg(
        `SMKTELKOM-REKAP|${selectedLabel}|${monthLabel}|TOTAL:${filteredRecords.length}`
      );
      const html = buildReportPrintHtml({
        type: 'rekap',
        categoryTitle: selectedLabel,
        records: filteredRecords,
        monthLabel,
        unitLabel: 'Semua Unit',
        qrSvg,
      });
      if (onOpenPrintPreview) {
        onOpenPrintPreview({
          title: `Laporan Rekapitulasi — ${selectedLabel}`,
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
      const nomor = item.nomor_resmi || raw.nomor_surat || '-';
      const isMasuk = resolveRekapGroup(item) === 'Surat Masuk';
      const qrSvg = await generateQrSvg(
        `SMKTELKOM-VERIFY|${isMasuk ? 'Surat Masuk' : 'Surat Keluar'}|NO:${nomor}|TGL:${item.tgl_rekap}`
      );
      const printMode = isMasuk ? 'masuk' : 'keluar';
      const html = isMasuk
        ? buildSuratResmiPrintHtml({ surat: raw, mode: 'masuk', qrSvg })
        : buildSuratTugasPrintHtml({ surat: raw, qrSvg });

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
            Seluruh pengajuan surat keluar karyawan (termasuk surat tugas), surat keluar resmi, dan
            surat masuk tersimpan otomatis di sini untuk diekspor ke Excel maupun dicetak PDF.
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

      {/* Ringkasan Utama (3 Kartu Bersih: Surat Keluar, Surat Masuk, Seluruh Arsip) */}
      <section
        aria-label="Ringkasan Total Rekapitulasi"
        className="bg-white border border-zinc-200/90 rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedTab('SURAT_KELUAR');
            setSourceFilter('ALL');
          }}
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
            Semua surat keluar &amp; pengajuan karyawan ({counts.pengajuanKaryawan} pengajuan)
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedTab('SURAT_MASUK');
            setSourceFilter('ALL');
          }}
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
            Surat dinas masuk &amp; permohonan layanan tamu
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedTab('ALL');
            setSourceFilter('ALL');
          }}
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
            Gabungan surat keluar dan surat masuk tercatat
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
                placeholder="Cari nomor surat, karyawan, pemohon, perihal..."
                className="w-full h-9 pl-9 pr-3 text-sm bg-zinc-50/70 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
              />
            </div>

            {selectedTab !== 'SURAT_MASUK' && (
              <div className="relative">
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  aria-label="Filter Sumber Surat"
                  className="appearance-none h-9 pl-3 pr-8 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                >
                  <option value="ALL">Semua Sumber</option>
                  <option value="KARYAWAN">Pengajuan Karyawan</option>
                  <option value="LAYANAN_TAMU">Layanan Siswa / Mhs / Tamu</option>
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
            {(selectedMonth !== 'ALL' || sourceFilter !== 'ALL' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMonth('ALL');
                  setSourceFilter('ALL');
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
                <th className="py-3 px-3.5 lg:w-[15%]">Jenis &amp; Sumber</th>
                <th className="py-3 px-3.5 lg:w-[22%]">Tanggal &amp; Nomor Surat</th>
                <th className="py-3 px-3.5 lg:w-[21%]">
                  {selectedTab === 'SURAT_MASUK'
                    ? 'Asal Surat'
                    : 'Pemohon / Pegawai'}
                </th>
                <th className="py-3 px-3.5 lg:w-[28%]">Perihal &amp; Tempat</th>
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
                  const subLabel = resolveSubLabel(item);
                  const raw = item.raw_record || item;
                  const petugasList = Array.isArray(raw.daftar_petugas) ? raw.daftar_petugas : [];
                  const extraRe = Math.max(0, petugasList.length - 1);
                  const tempat = raw.tempat || raw.tempat_kegiatan || '';

                  return (
                    <tr
                      key={item.rekap_id}
                      className="hover:bg-zinc-50/80 transition-colors align-top"
                    >
                      <td className="py-3.5 px-3.5 break-words">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                            isMasuk
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-red-50 text-[#CD0B20] border-red-200/80'
                          }`}
                        >
                          {group}
                        </span>
                        <p className="text-[11px] text-zinc-500 mt-1">{subLabel}</p>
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
                        <p className="text-[11px] text-zinc-500 mt-0.5">{item.unit_kerja}</p>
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
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200/80 whitespace-nowrap">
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
