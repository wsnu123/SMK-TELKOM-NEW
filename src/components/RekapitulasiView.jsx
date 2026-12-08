import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Inbox,
  Printer,
  Search,
  Send,
} from 'lucide-react';
import { UNIT_OPTIONS } from '../firebase';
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
  REKAP_CATEGORIES,
} from '../utils/exportAndPrint';

const CATEGORY_META = [
  {
    id: 'Surat Masuk',
    title: 'Surat Masuk',
    subtitle: 'Ditujukan kepada Kepala Sekolah & Super Admin',
    icon: Inbox,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    id: 'Surat Keluar',
    title: 'Surat Keluar',
    subtitle: 'Naskah dinas keluar resmi SMK Telkom Purwokerto',
    icon: Send,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'Surat Tugas Karyawan SMK Telkom',
    title: 'Surat Tugas Karyawan SMK Telkom',
    subtitle: 'Penugasan guru & pegawai lengkap tabel petugas & SPPD',
    icon: Briefcase,
    badgeClass: 'bg-red-50 text-[#CD0B20] border-red-200',
  },
  {
    id: 'Surat Umum',
    title: 'Surat Umum',
    subtitle: 'Surat keterangan, izin/cuti, rekomendasi & layanan umum',
    icon: FileText,
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
];

export default function RekapitulasiView({
  suratMasukList = [],
  suratKeluarList = [],
  guestTickets = [],
  onNavigateDashboard,
  onOpenPrintPreview,
  showToast,
}) {
  const [selectedCategory, setSelectedCategory] = useState('Surat Tugas Karyawan SMK Telkom');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [selectedUnit, setSelectedUnit] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [printingId, setPrintingId] = useState(null);

  const allRekapRecords = useMemo(() => {
    const unified = buildUnifiedRekapRecords({
      suratMasukList,
      suratKeluarList,
      guestTickets,
    });

    // Ensure the official reference Surat Tugas from the school example is always available in Surat Tugas Karyawan SMK Telkom
    const hasRefSuratTugas = unified.some((r) =>
      String(r.nomor_resmi || '').includes('1589R')
    );
    if (!hasRefSuratTugas) {
      unified.unshift({
        rekap_id: 'tugas-ref-1589R',
        kategori_rekap: 'Surat Tugas Karyawan SMK Telkom',
        termasuk_surat_keluar: true,
        sumber_data: 'Pengajuan Guru & Arsip TU',
        tgl_rekap: '2026-12-02',
        tgl_surat: '2026-12-02',
        nomor_resmi: 'SMKTel.1589R/UM000/KS-00/12/2026',
        nomor_surat: 'SMKTel.1589R/UM000/KS-00/12/2026',
        unit_kerja: 'Umum/UM',
        unit_pengirim: 'Umum/UM',
        pengirim_penerima: 'Fendi Riawan, S.Kom; Puas Triawan, S.Kom, M.Kom; Joshua Putra Fesha, S.Kom',
        ditujukan_kepada_utama: '3 Guru / Karyawan SMK Telkom Purwokerto',
        perihal_rekap: 'Mengikuti pelatihan Robotic - Training Tour 2026 PT Alpha Mechatronic',
        status_rekap: 'Terkirim',
        print_mode: 'surat-tugas',
        raw_record: {
          nomor_surat: 'SMKTel.1589R/UM000/KS-00/12/2026',
          tgl_surat: '2026-12-02',
          unit_pengirim: 'Umum/UM',
          kategori_rekap: 'Surat Tugas Karyawan SMK Telkom',
          daftar_petugas: [
            { nama: 'Fendi Riawan, S.Kom', nip: '22000005', keterangan: '-' },
            { nama: 'Puas Triawan,S.Kom,M.Kom', nip: '26970046', keterangan: '-' },
            { nama: 'Joshua Putra Fesha, S.Kom', nip: '26040005', keterangan: '-' },
          ],
          nama_kegiatan: 'Mengikuti pelatihan Robotic - Training Tour 2026 PT Alpha Mechatronic',
          tgl_pelaksanaan: 'Kamis - Jumat, 03 - 04 Desember 2026',
          waktu_kegiatan: 'Pukul 08.00 WIB s.d selesai',
          tempat_kegiatan: 'Ruang D.1.2, C. 1.1, B. 1.4 SMK Telkom Purwokerto',
          perihal: 'Mengikuti pelatihan Robotic - Training Tour 2026 PT Alpha Mechatronic',
        },
      });
    }

    return unified;
  }, [suratMasukList, suratKeluarList, guestTickets]);

  const availableMonths = useMemo(
    () => getAvailableMonths(allRekapRecords, 'tgl_rekap'),
    [allRekapRecords]
  );

  // Hitung jumlah per 4 kategori
  const categoryCounts = useMemo(() => {
    const counts = {
      'Surat Masuk': 0,
      'Surat Keluar': 0,
      'Surat Tugas Karyawan SMK Telkom': 0,
      'Surat Umum': 0,
    };
    for (const r of allRekapRecords) {
      if (counts[r.kategori_rekap] !== undefined) {
        counts[r.kategori_rekap] += 1;
      }
      // Outgoing items classified as Surat Tugas or Surat Umum also count in Surat Keluar tab when viewing Surat Keluar
      if (
        r.kategori_rekap !== 'Surat Keluar' &&
        r.termasuk_surat_keluar &&
        r.sumber_data === 'Agenda Keluar'
      ) {
        counts['Surat Keluar'] += 1;
      }
    }
    return counts;
  }, [allRekapRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRekapRecords.filter((rec) => {
      if (selectedCategory !== 'ALL') {
        if (selectedCategory === 'Surat Keluar') {
          const matchKeluar =
            rec.kategori_rekap === 'Surat Keluar' ||
            (rec.termasuk_surat_keluar && rec.sumber_data === 'Agenda Keluar');
          if (!matchKeluar) return false;
        } else if (rec.kategori_rekap !== selectedCategory) {
          return false;
        }
      }

      if (
        selectedMonth !== 'ALL' &&
        extractMonthKey(rec, 'tgl_rekap') !== selectedMonth
      ) {
        return false;
      }

      if (selectedUnit !== 'ALL' && rec.unit_kerja !== selectedUnit) {
        return false;
      }

      if (!q) return true;
      return (
        String(rec.nomor_resmi || '').toLowerCase().includes(q) ||
        String(rec.perihal_rekap || '').toLowerCase().includes(q) ||
        String(rec.pengirim_penerima || '').toLowerCase().includes(q) ||
        String(rec.sumber_data || '').toLowerCase().includes(q)
      );
    });
  }, [allRekapRecords, selectedCategory, selectedMonth, selectedUnit, searchQuery]);

  const handleExportCsv = () => {
    const csv = buildAgendaCsv('rekap', filteredRecords);
    const slug =
      selectedCategory === 'ALL'
        ? 'Semua-Kategori'
        : selectedCategory.replace(/\s+/g, '-');
    downloadCsvFile(csv, `Rekapitulasi-${slug}-SMK-Telkom.csv`);
    if (showToast) {
      showToast(
        'success',
        `File Excel/CSV Rekapitulasi (${filteredRecords.length} data) berhasil diunduh.`
      );
    }
  };

  const handlePrintRekapReport = async () => {
    setPrintingId('REPORT');
    try {
      const monthLabel = formatMonthLabel(selectedMonth);
      const unitLabel = selectedUnit === 'ALL' ? 'Semua Unit' : selectedUnit;
      const catTitle =
        selectedCategory === 'ALL'
          ? 'Seluruh Kategori Persuratan'
          : selectedCategory;
      const qrSvg = await generateQrSvg(
        `SMKTELKOM-REKAP|${catTitle}|${monthLabel}|TOTAL:${filteredRecords.length}`
      );
      const html = buildReportPrintHtml({
        type: 'rekap',
        categoryTitle: catTitle,
        records: filteredRecords,
        monthLabel,
        unitLabel,
        qrSvg,
      });
      if (onOpenPrintPreview) {
        onOpenPrintPreview({
          title: `Laporan Rekapitulasi — ${catTitle}`,
          subtitle: `Periode: ${monthLabel} · Unit: ${unitLabel} · ${filteredRecords.length} dokumen`,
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
      const nomor = item.nomor_resmi || raw.nomor_surat || 'SMKTel.1589R/UM000/KS-00/12/2026';
      const qrSvg = await generateQrSvg(
        `SMKTELKOM-VERIFY|${item.kategori_rekap}|NO:${nomor}|TGL:${item.tgl_rekap}`
      );
      const html =
        item.print_mode === 'surat-tugas' ||
        item.kategori_rekap === 'Surat Tugas Karyawan SMK Telkom'
          ? buildSuratTugasPrintHtml({ surat: raw, qrSvg })
          : buildSuratResmiPrintHtml({
              surat: raw,
              mode: item.print_mode === 'masuk' ? 'masuk' : 'keluar',
              qrSvg,
            });

      if (onOpenPrintPreview) {
        onOpenPrintPreview({
          title:
            item.kategori_rekap === 'Surat Tugas Karyawan SMK Telkom'
              ? `Cetak Surat Tugas Resmi — ${nomor}`
              : `Cetak ${item.kategori_rekap} — ${nomor}`,
          subtitle: `${item.perihal_rekap} · Kop Sekolah, TTD Kepala Sekolah & QR Verifikasi`,
          html,
        });
      }
    } finally {
      setPrintingId(null);
    }
  };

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
            <span className="text-zinc-800 font-medium">Rekapitulasi Persuratan (4 Kategori)</span>
          </div>

          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
            Rekapitulasi Persuratan Terpadu
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Data rekapan dipisahkan secara rapi menjadi 4 kategori: <strong>Surat Masuk</strong>,{' '}
            <strong>Surat Keluar</strong>, <strong>Surat Tugas Karyawan SMK Telkom</strong>, dan{' '}
            <strong>Surat Umum</strong> (otomatis mencakup seluruh pengajuan surat dari guru).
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

      {/* 4 Kartu Kategori Rekapitulasi Resmi */}
      <section
        aria-label="4 Kategori Rekapitulasi Persuratan"
        className="bg-white border border-zinc-200/90 rounded-2xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden"
      >
        {CATEGORY_META.map((cat) => {
          const Icon = cat.icon;
          const isSelected = selectedCategory === cat.id;
          const count = categoryCounts[cat.id] || 0;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`p-6 text-left transition-all flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'bg-red-50/50 ring-1 ring-inset ring-[#CD0B20]/30'
                  : 'hover:bg-zinc-50/70'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${cat.badgeClass}`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{cat.title}</span>
                  </span>
                  {isSelected && (
                    <span className="text-[11px] font-semibold text-[#CD0B20]">Aktif</span>
                  )}
                </div>
                <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums leading-none pt-1">
                  {count}
                </p>
              </div>
              <p className="text-xs text-zinc-500 leading-snug">{cat.subtitle}</p>
            </button>
          );
        })}
      </section>

      {/* Tabel & Filter Kategori Rekapitulasi */}
      <section className="bg-white border border-zinc-200/90 rounded-2xl overflow-hidden">
        {/* Baris Tab Kategori */}
        <div className="px-5 pt-4 pb-3 border-b border-zinc-200/80 bg-zinc-50/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {REKAP_CATEGORIES.map((catName) => {
              const active = selectedCategory === catName;
              return (
                <button
                  key={catName}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(catName)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-2 ${
                    active
                      ? 'bg-[#CD0B20] text-white shadow-2xs'
                      : 'bg-white border border-zinc-200 text-zinc-700 hover:border-zinc-300'
                  }`}
                >
                  <span>{catName}</span>
                  <span
                    className={`font-mono text-xs px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-600'
                    }`}
                  >
                    {categoryCounts[catName] || 0}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'ALL'}
              onClick={() => setSelectedCategory('ALL')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                selectedCategory === 'ALL'
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white border border-zinc-200 text-zinc-700 hover:border-zinc-300'
              }`}
            >
              Semua Kategori ({allRekapRecords.length})
            </button>
          </div>
        </div>

        {/* Toolbar Pencarian, Filter Bulan & Unit */}
        <div className="p-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor surat, nama guru/petugas, instansi, atau perihal..."
                className="w-full h-10 pl-10 pr-3.5 text-sm bg-zinc-50/70 border border-zinc-200 rounded-xl focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
              />
            </div>

            <div className="relative">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Filter Bulan Rekapitulasi"
                className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Bulan</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                aria-label="Filter Unit Rekapitulasi"
                className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Unit</option>
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {(selectedMonth !== 'ALL' || selectedUnit !== 'ALL' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedMonth('ALL');
                setSelectedUnit('ALL');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-[#CD0B20] hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>

        {/* Tabel Data Rekapitulasi */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50/80 border-b border-zinc-200/80 text-xs font-semibold text-zinc-500">
                <th className="py-3.5 px-4 w-12">No</th>
                <th className="py-3.5 px-4">Kategori &amp; Sumber</th>
                <th className="py-3.5 px-4">Tanggal &amp; Nomor</th>
                <th className="py-3.5 px-4">
                  {selectedCategory === 'Surat Masuk'
                    ? 'Asal Surat & Tujuan Utama'
                    : selectedCategory === 'Surat Tugas Karyawan SMK Telkom'
                    ? 'Pegawai / Guru Ditugaskan'
                    : 'Pihak Terkait / Pemohon'}
                </th>
                <th className="py-3.5 px-4">Perihal / Kegiatan</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Cetak Resmi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-sm">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-6 text-center text-sm text-zinc-500">
                    Belum ada data rekapan pada kategori <strong>{selectedCategory}</strong> yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((item, idx) => {
                  const isTugas =
                    item.kategori_rekap === 'Surat Tugas Karyawan SMK Telkom';
                  const isMasuk = item.kategori_rekap === 'Surat Masuk';
                  return (
                    <tr key={item.rekap_id} className="hover:bg-zinc-50/80 transition-colors align-top">
                      <td className="py-4 px-4 font-mono text-xs text-zinc-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
                            isTugas
                              ? 'bg-red-50 text-[#CD0B20] border-red-200'
                              : isMasuk
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : item.kategori_rekap === 'Surat Keluar'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {item.kategori_rekap}
                        </span>
                        <p className="text-[11px] text-zinc-400 mt-1">
                          {item.sumber_data} · {String(item.unit_kerja || '').split('/')[0]}
                        </p>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <p className="font-mono text-xs font-bold text-zinc-900">
                          {item.nomor_resmi}
                        </p>
                        <p className="font-mono text-[11px] text-zinc-500 mt-0.5">
                          {formatTanggalIndonesia(item.tgl_rekap)}
                        </p>
                      </td>
                      <td className="py-4 px-4 max-w-[230px]">
                        <p className="text-sm font-semibold text-zinc-900 leading-snug">
                          {item.pengirim_penerima}
                        </p>
                        {isMasuk && (
                          <p className="text-[11px] font-semibold text-[#CD0B20] mt-1">
                            Ditujukan: {item.ditujukan_kepada_utama || 'Kepala Sekolah & Super Admin'}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 max-w-[300px] text-sm text-zinc-700 leading-snug">
                        {item.perihal_rekap}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-zinc-100 text-zinc-800">
                          {item.status_rekap}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handlePrintSingleDocument(item)}
                          disabled={printingId === item.rekap_id}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-[#CD0B20] text-white transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5 shrink-0" />
                          <span>{isTugas ? 'Cetak Surat Tugas' : 'Cetak Surat'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 bg-zinc-50/70 border-t border-zinc-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <span>
            Menampilkan <strong>{filteredRecords.length}</strong> dokumen pada kategori{' '}
            <strong>{selectedCategory}</strong>
          </span>
          <span>Otomatis tersinkronisasi dengan Pengajuan Surat Guru &amp; Buku Agenda</span>
        </div>
      </section>
    </div>
  );
}
