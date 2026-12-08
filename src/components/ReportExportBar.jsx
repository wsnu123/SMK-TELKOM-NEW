import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { UNIT_OPTIONS } from '../firebase';
import {
  buildAgendaCsv,
  buildReportPrintHtml,
  downloadCsvFile,
  filterRecordsByMonthAndUnit,
  formatMonthLabel,
  generateQrSvg,
  getAvailableMonths,
} from '../utils/exportAndPrint';

export default function ReportExportBar({
  type = 'masuk',
  records = [],
  dateField = 'tgl_surat',
  unitField = 'unit_pengirim',
  onOpenPrintPreview,
  onToast,
}) {
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [selectedUnit, setSelectedUnit] = useState('ALL');
  const [exportingPdf, setExportingPdf] = useState(false);

  const availableMonths = useMemo(
    () => getAvailableMonths(records, dateField),
    [records, dateField]
  );

  const filteredRecords = useMemo(
    () =>
      filterRecordsByMonthAndUnit(records, {
        month: selectedMonth,
        unit: selectedUnit,
        dateField,
        unitField,
      }),
    [records, selectedMonth, selectedUnit, dateField, unitField]
  );

  const typeLabelMap = {
    masuk: 'Agenda Masuk',
    keluar: 'Agenda Keluar',
    disposisi: 'Disposisi',
  };
  const typeLabel = typeLabelMap[type] || 'Laporan';

  const handleExportCsv = () => {
    const csv = buildAgendaCsv(type, filteredRecords);
    const monthSlug = selectedMonth === 'ALL' ? 'semua-bulan' : selectedMonth;
    const unitSlug =
      selectedUnit === 'ALL'
        ? 'semua-unit'
        : selectedUnit.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const filename = `laporan-${type}-${monthSlug}-${unitSlug}.csv`;
    downloadCsvFile(csv, filename);
    onToast?.(
      `Laporan Excel (CSV) ${typeLabel} (${filteredRecords.length} data) berhasil diunduh.`,
      'success'
    );
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const monthLabel = formatMonthLabel(selectedMonth);
      const unitLabel = selectedUnit === 'ALL' ? 'Semua Unit' : selectedUnit;
      const qrPayload = `SMKTEL-PWT|LAPORAN:${type.toUpperCase()}|PERIODE:${selectedMonth}|UNIT:${unitLabel}|TOTAL:${filteredRecords.length}`;
      const qrSvg = await generateQrSvg(qrPayload, 88);
      const html = buildReportPrintHtml({
        type,
        records: filteredRecords,
        monthLabel,
        unitLabel,
        qrSvg,
      });
      onOpenPrintPreview?.({
        title: `Export PDF — Laporan ${typeLabel}`,
        subtitle: `Periode: ${monthLabel} · Unit: ${unitLabel} · ${filteredRecords.length} data siap cetak/simpan PDF`,
        html,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-zinc-200/90 px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0">
          <Download className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-zinc-900">
            Export Laporan {typeLabel}
          </p>
          <p className="text-xs text-zinc-500 tabular-nums">
            {filteredRecords.length} dari {records.length} data sesuai filter bulan &amp; unit
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <select
          aria-label={`Filter bulan export ${typeLabel}`}
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="h-10 px-3 text-sm bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-800 focus:bg-white focus:border-[#CD0B20] outline-none"
        >
          <option value="ALL">Semua Bulan</option>
          {availableMonths.map((monthKey) => (
            <option key={monthKey} value={monthKey}>
              {formatMonthLabel(monthKey)}
            </option>
          ))}
        </select>

        <select
          aria-label={`Filter unit export ${typeLabel}`}
          value={selectedUnit}
          onChange={(e) => setSelectedUnit(e.target.value)}
          className="h-10 px-3 text-sm bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-800 focus:bg-white focus:border-[#CD0B20] outline-none"
        >
          <option value="ALL">Semua Unit</option>
          {UNIT_OPTIONS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 h-10 px-3.5 text-sm font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors whitespace-nowrap"
        >
          <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
          <span>Excel (CSV)</span>
        </button>

        <button
          type="button"
          onClick={handleExportPdf}
          disabled={exportingPdf}
          className="inline-flex items-center gap-2 h-10 px-3.5 text-sm font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl transition-colors whitespace-nowrap disabled:opacity-60"
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span>{exportingPdf ? 'Menyiapkan PDF...' : 'Export PDF'}</span>
        </button>
      </div>
    </div>
  );
}
