import {
  Award,
  Check,
  ChevronDown,
  Copy,
  Eye,
  FileCheck2,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Search,
  SendHorizontal,
  Trash2,
} from 'lucide-react';
import {
  getDefaultForwardLabelForSurat,
  isSuratMasukForWaka,
  isSuratMasukVisibleToKepsek,
  SIFAT_SURAT_OPTIONS,
} from '../firebase';
import ReportExportBar from './ReportExportBar';

export default function AgendaSuratView({
  user,
  isMasukView,
  isKepsek,
  isWaka,
  isStafUnit,
  defaultHomeView,
  canCreateSurat,
  canManageCrud,
  canApproveDisposisi,
  canEditSurat,
  loading,
  stats,
  activeBookList,
  filteredActiveList,
  suggestedNoUrutMasuk,
  suggestedNoUrutKeluar,
  nextAutoNomorMasuk,
  nextAutoNomorKeluar,
  searchQuery,
  setSearchQuery,
  unitFilter,
  setUnitFilter,
  sifatFilter,
  setSifatFilter,
  setStatusFilter,
  hasActiveFilter,
  copiedId,
  formatTanggalIndo,
  onNavigate,
  onOpenAdd,
  onOpenEdit,
  onDeleteRequest,
  onCopyNomor,
  onForwardToKepsek,
  onPrintSurat,
  onPreviewAttachment,
  onOpenDisposisiFromSurat,
  onOpenPrintPreview,
  onShowToast,
  embedded = false,
}) {
  return (
    <div className={embedded ? 'space-y-6' : 'space-y-8'}>
      {/* Baris Judul & Aksi Utama */}
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <button
              type="button"
              onClick={() => onNavigate(defaultHomeView)}
              className="hover:text-[#CD0B20] transition-colors"
            >
              {isKepsek
                ? 'Meja Kepala Sekolah'
                : isWaka
                ? 'ACC & Disposisi'
                : isStafUnit
                ? 'Pengajuan Surat'
                : 'Ringkasan'}
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">
              {isMasukView ? 'Surat Masuk' : 'Surat Keluar'}
            </span>
            {unitFilter !== 'ALL' && (
              <>
                <span aria-hidden="true">/</span>
                <span className="text-[#CD0B20] font-medium">{unitFilter}</span>
              </>
            )}
          </div>

          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
            {isMasukView ? 'Surat Masuk' : 'Surat Keluar'}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {isMasukView
              ? 'Registrasi naskah dinas masuk, teruskan ke Kepala Sekolah / POH / Waka, export laporan, dan cetak lembar resmi.'
              : 'Buku agenda keluar dengan penomoran otomatis SMK Telkom Purwokerto, export laporan, dan cetak surat resmi.'}
          </p>
        </div>

        {canCreateSurat && (
          <button
            type="button"
            onClick={() => onOpenAdd(isMasukView ? 'masuk' : 'keluar')}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isMasukView ? 'Tambah Surat Masuk' : 'Tambah Surat Keluar'}</span>
          </button>
        )}
      </div>
      )}

      {/* Ringkasan Agenda Terbuka */}
      <section
        aria-label="Ringkasan Agenda"
        className="border-y border-zinc-200/90 py-5 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-5 lg:divide-x lg:divide-zinc-200/80"
      >
        <div>
          <p className="text-sm text-zinc-500">
            {isMasukView ? 'Total Surat Masuk' : 'Total Surat Keluar'}
          </p>
          <p className="font-display text-3xl font-semibold text-zinc-950 tabular-nums mt-1.5 leading-none">
            {loading ? '—' : activeBookList.length}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Arsip tercatat</p>
        </div>

        <div className="lg:pl-8">
          <p className="text-sm text-zinc-500">Bulan Ini</p>
          <p className="font-display text-3xl font-semibold text-zinc-950 tabular-nums mt-1.5 leading-none">
            {loading ? '—' : isMasukView ? stats.masukBulanIni : stats.keluarBulanIni}
          </p>
          <p className="text-xs text-zinc-500 mt-2 truncate">{stats.currentMonthLabel}</p>
        </div>

        <div className="lg:pl-8">
          <p className="text-sm text-zinc-500">Nomor Berikutnya</p>
          <p className="font-mono text-3xl font-semibold text-zinc-950 tabular-nums mt-1.5 leading-none">
            <span className="text-zinc-400 font-normal mr-0.5">#</span>
            {loading ? '—' : isMasukView ? suggestedNoUrutMasuk : suggestedNoUrutKeluar}
          </p>
          <p
            className="font-mono text-xs text-zinc-500 truncate mt-2"
            title={isMasukView ? nextAutoNomorMasuk : nextAutoNomorKeluar}
          >
            {isMasukView ? nextAutoNomorMasuk : nextAutoNomorKeluar}
          </p>
        </div>

        <div className="lg:pl-8">
          <p className="text-sm text-zinc-500">Data Ditampilkan</p>
          <p className="font-display text-2xl font-semibold text-zinc-950 tabular-nums mt-1.5 leading-tight">
            {filteredActiveList.length}
          </p>
          <p className="text-xs text-zinc-500 tabular-nums mt-2">
            dari {activeBookList.length} total catatan
          </p>
        </div>
      </section>

      {/* Bar Export Laporan PDF & Excel (CSV) */}
      <ReportExportBar
        type={isMasukView ? 'masuk' : 'keluar'}
        records={activeBookList}
        dateField="tgl_surat"
        unitField="unit_pengirim"
        onOpenPrintPreview={onOpenPrintPreview}
        onToast={(msg, t) => onShowToast(t || 'success', msg)}
      />

      {/* Panel Tabel Data */}
      <section
        aria-label={isMasukView ? 'Tabel Agenda Masuk' : 'Tabel Agenda Keluar'}
        className="bg-white border border-zinc-200/80 rounded-xl overflow-hidden"
      >
        <div className="p-3.5 sm:p-4 border-b border-zinc-200/80 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0 sm:max-w-sm">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isMasukView
                    ? 'Cari nomor, asal surat, atau perihal...'
                    : 'Cari nomor, tujuan, atau perihal...'
                }
                aria-label={isMasukView ? 'Cari agenda masuk' : 'Cari agenda keluar'}
                className="w-full h-10 pl-10 pr-3.5 text-sm bg-zinc-50/70 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
              />
            </div>

            <div className="relative shrink-0">
              <select
                value={sifatFilter}
                onChange={(e) => setSifatFilter(e.target.value)}
                aria-label="Filter Sifat Surat"
                className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none transition-all cursor-pointer"
              >
                <option value="ALL">Semua Sifat</option>
                {SIFAT_SURAT_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setUnitFilter('ALL');
                setSifatFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="text-sm font-semibold text-[#CD0B20] hover:text-[#A8091A] whitespace-nowrap"
            >
              Reset filter
            </button>
          )}
        </div>

        {/* Tampilan Kartu Native Mobile (< md) */}
        <div className="md:hidden divide-y divide-zinc-100">
          {loading ? (
            Array.from({ length: 3 }).map((_, idx) => (
              <div key={`m-skel-${idx}`} className="p-4 space-y-2.5 animate-pulse">
                <div className="flex justify-between">
                  <div className="h-4 w-28 bg-zinc-200 rounded" />
                  <div className="h-4 w-16 bg-zinc-200 rounded" />
                </div>
                <div className="h-4 w-3/4 bg-zinc-200 rounded" />
                <div className="h-3.5 w-1/2 bg-zinc-200 rounded" />
              </div>
            ))
          ) : filteredActiveList.length === 0 ? (
            <div className="py-12 px-5 text-center space-y-3">
              <p className="font-display text-base font-bold text-zinc-900">
                {activeBookList.length === 0
                  ? isMasukView
                    ? 'Buku Agenda Masuk Masih Kosong'
                    : 'Buku Agenda Keluar Masih Kosong'
                  : 'Tidak Ada Agenda yang Sesuai Filter'}
              </p>
              <p className="text-xs text-zinc-500 leading-relaxed">
                {activeBookList.length === 0
                  ? isMasukView
                    ? 'Catat surat masuk pertama lengkap dengan tanggal, nomor, dan asal surat.'
                    : 'Catat surat keluar pertama Anda—nomor urut & nomor surat dibuat otomatis.'
                  : 'Ubah kata kunci pencarian atau reset filter untuk menampilkan data.'}
              </p>
              {activeBookList.length === 0 && canCreateSurat && (
                <button
                  type="button"
                  onClick={() => onOpenAdd(isMasukView ? 'masuk' : 'keluar')}
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-bold text-white bg-[#CD0B20] active:scale-95 rounded-full transition-all"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{isMasukView ? 'Catat Surat Masuk' : 'Catat Surat Keluar'}</span>
                </button>
              )}
            </div>
          ) : (
            filteredActiveList.map((surat) => {
              const isCopied = copiedId === surat.id;
              const pihakText = isMasukView ? surat.asal_surat : surat.ditujukan_kepada;
              const sifat = surat.sifat_surat || 'Biasa';
              const status = surat.status_surat || (isMasukView ? 'Diterima' : 'Draft');
              const tglSuratMasuk = surat.tgl_surat_masuk || surat.tgl_terima || surat.tgl_surat;

              return (
                <article key={`m-${surat.id}`} className="p-4 space-y-2.5 bg-white active:bg-rose-50/30">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-zinc-900">#{surat.no_urut}</span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            sifat === 'Segera' || sifat === 'Rahasia'
                              ? 'bg-red-50 text-[#CD0B20]'
                              : sifat === 'Penting'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-zinc-100 text-zinc-600'
                          }`}
                        >
                          {sifat}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCopyNomor(surat)}
                        className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-zinc-800 hover:text-[#CD0B20] text-left break-all"
                      >
                        <span>{surat.nomor_surat}</span>
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        )}
                      </button>
                    </div>
                    <span className="font-mono text-[11px] text-zinc-500 tabular-nums shrink-0">
                      {formatTanggalIndo(tglSuratMasuk)}
                    </span>
                  </div>

                  <p className="text-sm font-bold text-zinc-950 leading-snug">{surat.perihal}</p>

                  <div className="text-xs text-zinc-600 space-y-0.5">
                    <p>
                      <span className="text-zinc-400">{isMasukView ? 'Asal: ' : 'Tujuan: '}</span>
                      <span className="font-medium text-zinc-800">{pihakText || '-'}</span>
                    </p>
                    {isMasukView && (
                      <p className="text-[11px] font-semibold text-[#CD0B20]">
                        Ditujukan: {surat.ditujukan_kepada_utama || 'Kepala Sekolah & Petugas Administrasi'}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isMasukView && canManageCrud && status === 'Diterima' && (
                        <button
                          type="button"
                          onClick={() => onForwardToKepsek(surat)}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 active:scale-95"
                        >
                          <SendHorizontal className="w-3.5 h-3.5" />
                          <span>{getDefaultForwardLabelForSurat(surat)}</span>
                        </button>
                      )}
                      {isMasukView &&
                        ((isKepsek && isSuratMasukVisibleToKepsek(surat)) ||
                          (!isKepsek && canApproveDisposisi && isSuratMasukForWaka(surat, user))) && (
                          <button
                            type="button"
                            onClick={() =>
                              isKepsek ? onNavigate('meja-kepsek') : onOpenDisposisiFromSurat(surat)
                            }
                            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold bg-red-50 text-[#CD0B20] border border-red-200 active:scale-95"
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>ACC</span>
                          </button>
                        )}
                      {surat.berkas_url && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewAttachment({
                              url: surat.berkas_url,
                              name: surat.berkas_nama || 'Scan Surat',
                              type: surat.berkas_tipe || '',
                              nomorSurat: surat.nomor_surat,
                            })
                          }
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold bg-zinc-100 text-zinc-700 active:scale-95"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>Scan</span>
                        </button>
                      )}
                    </div>

                    <div className="inline-flex items-center gap-1 ml-auto">
                      <button
                        type="button"
                        onClick={() => onPrintSurat(isMasukView ? 'masuk' : 'keluar', surat)}
                        aria-label={`Cetak surat ${surat.nomor_surat}`}
                        className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-700 active:scale-95 inline-flex items-center justify-center"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      {canEditSurat(surat) && (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenEdit(isMasukView ? 'masuk' : 'keluar', surat)}
                            aria-label={`Edit agenda ${surat.nomor_surat}`}
                            className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-700 active:scale-95 inline-flex items-center justify-center"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onDeleteRequest({
                                mode: isMasukView ? 'masuk' : 'keluar',
                                item: surat,
                              })
                            }
                            aria-label={`Hapus agenda ${surat.nomor_surat}`}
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
                <th className="py-3.5 px-4 whitespace-nowrap">No.</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Tanggal Surat</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Tanggal Surat Masuk</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Nomor Surat</th>
                <th className="py-3.5 px-4 whitespace-nowrap">
                  {isMasukView ? 'Asal Surat' : 'Tujuan'}
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">Perihal</th>
                <th className="py-3.5 px-4 whitespace-nowrap text-right">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-zinc-100 text-sm text-zinc-800">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="py-4 px-4"><div className="h-4 w-10 bg-zinc-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-24 bg-zinc-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-44 bg-zinc-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-36 bg-zinc-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-4 w-52 bg-zinc-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-6 w-20 bg-zinc-200 rounded" /></td>
                    <td className="py-4 px-4"><div className="h-7 w-16 bg-zinc-200 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : filteredActiveList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 px-6">
                    <div className="max-w-md mx-auto text-center space-y-4">
                      <div className="space-y-1.5">
                        <p className="font-display text-lg font-bold text-zinc-900">
                          {activeBookList.length === 0
                            ? isMasukView
                              ? 'Buku Agenda Masuk Masih Kosong'
                              : 'Buku Agenda Keluar Masih Kosong'
                            : 'Tidak Ada Agenda yang Sesuai Filter'}
                        </p>
                        <p className="text-sm text-zinc-500 leading-relaxed">
                          {activeBookList.length === 0
                            ? isMasukView
                              ? 'Catat surat masuk pertama lengkap dengan tanggal surat masuk, nomor surat, dan asal surat.'
                              : 'Catat surat keluar pertama Anda—nomor urut & nomor surat dibuat otomatis.'
                            : 'Ubah kata kunci pencarian atau reset filter untuk menampilkan data.'}
                        </p>
                      </div>

                      <div>
                        {activeBookList.length === 0 ? (
                          canCreateSurat && (
                            <button
                              type="button"
                              onClick={() => onOpenAdd(isMasukView ? 'masuk' : 'keluar')}
                              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors"
                            >
                              <Plus className="w-4 h-4" aria-hidden="true" />
                              <span>
                                {isMasukView
                                  ? 'Catat Surat Masuk Pertama'
                                  : 'Catat Surat Keluar Pertama'}
                              </span>
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setUnitFilter('ALL');
                              setSifatFilter('ALL');
                              setStatusFilter('ALL');
                            }}
                            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                          >
                            Reset Pencarian &amp; Filter
                          </button>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredActiveList.map((surat) => {
                  const isCopied = copiedId === surat.id;
                  const pihakText = isMasukView ? surat.asal_surat : surat.ditujukan_kepada;
                  const sifat = surat.sifat_surat || 'Biasa';
                  const status = surat.status_surat || (isMasukView ? 'Diterima' : 'Draft');
                  const tglSuratMasuk =
                    surat.tgl_surat_masuk || surat.tgl_terima || surat.tgl_surat;

                  return (
                    <tr
                      key={surat.id}
                      className="hover:bg-zinc-50/80 transition-colors align-top group"
                    >
                      <td className="py-4 px-4 font-mono text-sm font-semibold text-zinc-900 tabular-nums whitespace-nowrap">
                        #{surat.no_urut}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-zinc-500 tabular-nums whitespace-nowrap pt-4.5">
                        {formatTanggalIndo(surat.tgl_surat)}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-zinc-600 tabular-nums whitespace-nowrap pt-4.5">
                        {formatTanggalIndo(tglSuratMasuk)}
                      </td>
                      <td className="py-4 px-4">
                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => onCopyNomor(surat)}
                            title="Klik untuk menyalin nomor surat"
                            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-zinc-900 hover:text-[#CD0B20] transition-colors whitespace-nowrap"
                          >
                            <span>{surat.nomor_surat}</span>
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-zinc-300 group-hover:text-zinc-500 shrink-0" />
                            )}
                          </button>
                          <p className="text-xs text-zinc-500 whitespace-nowrap">
                            <span
                              className={
                                sifat === 'Segera' || sifat === 'Rahasia'
                                  ? 'text-[#CD0B20] font-semibold'
                                  : sifat === 'Penting'
                                  ? 'text-amber-700 font-medium'
                                  : 'text-zinc-400'
                              }
                            >
                              {sifat}
                            </span>
                          </p>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-sm text-zinc-800 max-w-[220px] leading-snug">
                        <p className="font-medium text-zinc-900">{pihakText || '-'}</p>
                        {isMasukView && (
                          <p className="text-[11px] font-semibold text-[#CD0B20] mt-1">
                            Ditujukan: {surat.ditujukan_kepada_utama || 'Kepala Sekolah & Petugas Administrasi'}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 text-sm text-zinc-700 max-w-[280px] leading-snug">
                        <p>{surat.perihal}</p>
                        {surat.berkas_url && (
                          <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewAttachment({
                                  url: surat.berkas_url,
                                  name: surat.berkas_nama || 'Scan Surat',
                                  type: surat.berkas_tipe || '',
                                  nomorSurat: surat.nomor_surat,
                                })
                              }
                              className="inline-flex items-center gap-1 font-semibold text-[#CD0B20] hover:underline"
                            >
                              <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Lihat Scan</span>
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                          {isMasukView && canManageCrud && status === 'Diterima' && (
                            <button
                              type="button"
                              onClick={() => onForwardToKepsek(surat)}
                              title="Teruskan ke Pimpinan Tujuan untuk ACC & disposisi"
                              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-colors whitespace-nowrap shrink-0"
                            >
                              <SendHorizontal className="w-3.5 h-3.5 shrink-0" />
                              <span>{getDefaultForwardLabelForSurat(surat)}</span>
                            </button>
                          )}
                          {isMasukView &&
                            ((isKepsek && isSuratMasukVisibleToKepsek(surat)) ||
                              (!isKepsek && canApproveDisposisi && isSuratMasukForWaka(surat, user))) && (
                              <button
                                type="button"
                                onClick={() =>
                                  isKepsek
                                    ? onNavigate('meja-kepsek')
                                    : onOpenDisposisiFromSurat(surat)
                                }
                                title="ACC & Beri Disposisi"
                                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold bg-red-50 text-[#CD0B20] border border-red-200 hover:bg-[#CD0B20] hover:text-white transition-colors whitespace-nowrap shrink-0"
                              >
                                <Award className="w-3.5 h-3.5 shrink-0" />
                                <span>ACC &amp; Disposisi</span>
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() =>
                              onPrintSurat(isMasukView ? 'masuk' : 'keluar', surat)
                            }
                            aria-label={`Cetak surat ${surat.nomor_surat}`}
                            title="Cetak Surat Siap Print (Kop Sekolah, TTD & QR)"
                            className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors shrink-0"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {surat.berkas_url && (
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewAttachment({
                                  url: surat.berkas_url,
                                  name: surat.berkas_nama || 'Scan Surat',
                                  type: surat.berkas_tipe || '',
                                  nomorSurat: surat.nomor_surat,
                                })
                              }
                              aria-label={`Lihat scan ${surat.nomor_surat}`}
                              title="Pratinjau Scan Berkas"
                              className="w-8 h-8 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors shrink-0"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          )}
                          {isMasukView && canApproveDisposisi && (
                            <button
                              type="button"
                              onClick={() => onOpenDisposisiFromSurat(surat)}
                              aria-label={`ACC & Disposisi surat ${surat.nomor_surat}`}
                              title="ACC & Buat Disposisi"
                              className="w-8 h-8 rounded-lg text-zinc-500 hover:text-amber-700 hover:bg-amber-50 inline-flex items-center justify-center transition-colors shrink-0"
                            >
                              <FileCheck2 className="w-4 h-4" />
                            </button>
                          )}
                          {canEditSurat(surat) && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenEdit(isMasukView ? 'masuk' : 'keluar', surat)
                                }
                                aria-label={`Edit agenda ${surat.nomor_surat}`}
                                title="Edit Agenda"
                                className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors shrink-0"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onDeleteRequest({
                                    mode: isMasukView ? 'masuk' : 'keluar',
                                    item: surat,
                                  })
                                }
                                aria-label={`Hapus agenda ${surat.nomor_surat}`}
                                title="Hapus Agenda"
                                className="w-8 h-8 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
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

        <div className="px-5 py-3 bg-zinc-50/70 border-t border-zinc-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <span className="tabular-nums">
            Menampilkan <strong className="text-zinc-800">{filteredActiveList.length}</strong> dari{' '}
            <strong className="text-zinc-800">{activeBookList.length}</strong>{' '}
            {isMasukView ? 'agenda masuk' : 'agenda keluar'}
          </span>
          <span className="font-mono text-zinc-500">
            NIP {user?.nip} · {user?.unit}
          </span>
        </div>
      </section>
    </div>
  );
}
