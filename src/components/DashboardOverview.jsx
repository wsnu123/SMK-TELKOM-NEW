import { ArrowRight, Plus, Search } from 'lucide-react';

function getQuietStatusTextClass(st) {
  if (st === 'Terkirim' || st === 'Selesai') return 'text-emerald-700';
  if (
    st === 'Diteruskan ke Kepsek' ||
    st === 'Diteruskan ke POH KS' ||
    st === 'Diteruskan ke Waka'
  ) {
    return 'text-indigo-700';
  }
  if (st === 'Menunggu TTD' || st === 'Didisposisi') return 'text-amber-700';
  return 'text-zinc-500';
}

export default function DashboardOverview({
  user,
  loading,
  stats,
  canManageCrud,
  notifBadges,
  pendingGuestCount,
  dashboardBookTab,
  setDashboardBookTab,
  suratMasukList,
  suratKeluarList,
  dashboardUnitFolders,
  dashboardCategorySearch,
  setDashboardCategorySearch,
  nextAutoNomorMasuk,
  nextAutoNomorKeluar,
  formatTanggalIndo,
  onOpenAdd,
  onNavigate,
  onOpenBookUnit,
}) {
  const isTabMasuk = dashboardBookTab === 'masuk';
  const recentLetters = (isTabMasuk ? suratMasukList : suratKeluarList).slice(0, 6);
  const unitRows = dashboardUnitFolders.filter((f) => f.id !== 'ALL');

  return (
    <div className="space-y-6 sm:space-y-10">
      {/* Baris Sambutan & Tombol Aksi Utama */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950">
            Halo, {user?.nama}
          </h1>
          <p className="text-sm text-zinc-500 mt-1.5">
            {user?.jabatan || user?.role || 'Admin TU'}{' '}
            <span aria-hidden="true">·</span> {stats.currentMonthLabel}
          </p>
        </div>

        {canManageCrud && (
          <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => onOpenAdd('masuk')}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 h-10 px-3 sm:px-4 text-xs sm:text-sm font-medium text-zinc-700 bg-white border border-zinc-300 hover:border-zinc-400 hover:text-zinc-950 rounded-xl sm:rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Surat Masuk</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdd('keluar')}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 h-10 px-3 sm:px-4 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl sm:rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Surat Keluar</span>
              <span className="hidden sm:inline">Catat Surat Keluar</span>
            </button>
          </div>
        )}
      </div>

      {/* Pemberitahuan Singkat Jika Ada Tindak Lanjut */}
      {notifBadges.totalActionRequired > 0 && (
        <div className="bg-white border border-zinc-200/80 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-zinc-700">
            Ada{' '}
            <span className="font-semibold text-zinc-950 tabular-nums">
              {notifBadges.totalActionRequired} item
            </span>{' '}
            yang menunggu pemeriksaan atau tindak lanjut Anda.
          </p>
          <button
            type="button"
            onClick={() => {
              if (pendingGuestCount > 0) onNavigate('permohonan-tamu');
              else onNavigate('agenda-masuk');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#CD0B20] hover:text-[#A8091A] transition-colors whitespace-nowrap"
          >
            <span>Tinjau sekarang</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Ringkasan Angka Terbuka — 3 Kartu Ringkas di Mobile, Pita Lega di Desktop */}
      <section
        aria-label="Ringkasan Persuratan"
        className="sm:border-y sm:border-zinc-200/90 sm:py-6 grid grid-cols-3 gap-2.5 sm:gap-x-8 sm:gap-y-6 sm:divide-x sm:divide-zinc-200/80"
      >
        <button
          type="button"
          onClick={() => onOpenBookUnit('agenda-masuk', 'ALL')}
          className="group text-left bg-white sm:bg-transparent border border-zinc-200/80 sm:border-0 rounded-xl sm:rounded-none p-3 sm:p-0 transition-opacity hover:opacity-80"
        >
          <p className="text-[11px] sm:text-sm text-zinc-500 truncate">Surat Masuk</p>
          <p className="font-display text-2xl sm:text-4xl font-semibold text-zinc-950 tabular-nums mt-1.5 sm:mt-2 leading-none">
            {loading ? '—' : stats.totalMasuk}
          </p>
          <p className="text-[10px] sm:text-xs text-zinc-500 mt-1.5 sm:mt-2.5 tabular-nums truncate">
            {stats.masukBulanIni} bln ini
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenBookUnit('agenda-keluar', 'ALL')}
          className="group text-left bg-white sm:bg-transparent border border-zinc-200/80 sm:border-0 rounded-xl sm:rounded-none p-3 sm:p-0 sm:pl-8 transition-opacity hover:opacity-80"
        >
          <p className="text-[11px] sm:text-sm text-zinc-500 truncate">Surat Keluar</p>
          <p className="font-display text-2xl sm:text-4xl font-semibold text-zinc-950 tabular-nums mt-1.5 sm:mt-2 leading-none">
            {loading ? '—' : stats.totalKeluar}
          </p>
          <p className="text-[10px] sm:text-xs text-zinc-500 mt-1.5 sm:mt-2.5 tabular-nums truncate">
            {stats.keluarBulanIni} bln ini
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('permintaan-surat')}
          className="group text-left bg-white sm:bg-transparent border border-zinc-200/80 sm:border-0 rounded-xl sm:rounded-none p-3 sm:p-0 sm:pl-8 transition-opacity hover:opacity-80"
        >
          <p className="text-[11px] sm:text-sm text-zinc-500 truncate">Permintaan</p>
          <p className="font-display text-2xl sm:text-4xl font-semibold text-zinc-950 tabular-nums mt-1.5 sm:mt-2 leading-none">
            {loading ? '—' : pendingGuestCount}
          </p>
          <p className="text-[10px] sm:text-xs text-zinc-500 mt-1.5 sm:mt-2.5 truncate">Menunggu</p>
        </button>
      </section>

      {/* Area Utama 2 Kolom Lega: Daftar Surat Terbaru & Daftar per Unit */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <h2 className="font-display text-lg font-semibold text-zinc-950">
                Surat Terbaru
              </h2>

              <div
                role="tablist"
                aria-label="Pilih buku surat terbaru"
                className="inline-flex items-center gap-4 text-sm"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={dashboardBookTab === 'keluar'}
                  onClick={() => setDashboardBookTab('keluar')}
                  className={`pb-1 border-b-2 transition-colors whitespace-nowrap ${
                    dashboardBookTab === 'keluar'
                      ? 'border-[#CD0B20] text-zinc-950 font-semibold'
                      : 'border-transparent text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  Keluar
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={dashboardBookTab === 'masuk'}
                  onClick={() => setDashboardBookTab('masuk')}
                  className={`pb-1 border-b-2 transition-colors whitespace-nowrap ${
                    dashboardBookTab === 'masuk'
                      ? 'border-[#CD0B20] text-zinc-950 font-semibold'
                      : 'border-transparent text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  Masuk
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onOpenBookUnit(isTabMasuk ? 'agenda-masuk' : 'agenda-keluar', 'ALL')
              }
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#CD0B20] hover:text-[#A8091A] transition-colors whitespace-nowrap"
            >
              <span>Lihat semua</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden">
            {recentLetters.length === 0 ? (
              <div className="px-6 py-14 text-center space-y-1.5">
                <p className="text-sm font-semibold text-zinc-800">
                  Belum ada {isTabMasuk ? 'surat masuk' : 'surat keluar'}
                </p>
                <p className="text-xs text-zinc-500">
                  Mulai catat surat baru lewat tombol di kanan atas.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {recentLetters.map((item) => {
                  const pihak = isTabMasuk ? item.asal_surat : item.ditujukan_kepada;
                  const status =
                    item.status_surat || (isTabMasuk ? 'Diterima' : 'Draft');
                  const unitLabel = String(item.unit_pengirim || '').split('/')[0];

                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenBookUnit(
                            isTabMasuk ? 'agenda-masuk' : 'agenda-keluar',
                            'ALL'
                          )
                        }
                        className="w-full px-4 sm:px-6 py-3.5 sm:py-4 text-left hover:bg-zinc-50/80 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-5"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="text-[15px] font-medium text-zinc-950 leading-snug line-clamp-1">
                            {item.perihal}
                          </p>
                          <p className="text-xs text-zinc-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-mono text-zinc-600">
                              {item.nomor_surat}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[240px]">
                              {pihak || unitLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-zinc-400">
                              {formatTanggalIndo(item.tgl_surat)}
                            </span>
                          </p>
                        </div>
                        <span
                          className={`text-xs font-medium whitespace-nowrap shrink-0 pt-0.5 ${getQuietStatusTextClass(
                            status
                          )}`}
                        >
                          {status}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="px-6 py-3 bg-zinc-50/60 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
              <span>Nomor otomatis berikutnya</span>
              <span className="font-mono font-medium text-zinc-800">
                {isTabMasuk ? nextAutoNomorMasuk : nextAutoNomorKeluar}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-zinc-950">
              Per Unit Kerja
            </h2>
            <span className="text-xs text-zinc-400">
              {isTabMasuk ? 'Surat masuk' : 'Surat keluar'}
            </span>
          </div>

          <div className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden">
            <div className="p-3 border-b border-zinc-100">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={dashboardCategorySearch}
                  onChange={(e) => setDashboardCategorySearch(e.target.value)}
                  placeholder="Cari unit..."
                  aria-label="Cari unit kerja"
                  className="w-full h-9 pl-9 pr-3 text-sm bg-zinc-50/80 border border-zinc-200/80 rounded-lg focus:bg-white focus:border-[#CD0B20] outline-none transition-colors"
                />
              </div>
            </div>

            {unitRows.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-zinc-500">
                Unit tidak ditemukan.
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {unitRows.map((folder) => {
                  const targetView = isTabMasuk ? 'agenda-masuk' : 'agenda-keluar';
                  return (
                    <li key={folder.id}>
                      <button
                        type="button"
                        onClick={() => onOpenBookUnit(targetView, folder.id)}
                        className="group w-full px-5 py-3 flex items-center justify-between gap-3 hover:bg-zinc-50/80 transition-colors text-left"
                      >
                        <span className="text-sm text-zinc-700 group-hover:text-zinc-950 truncate">
                          {folder.name}
                        </span>
                        <span className="font-mono text-sm font-medium text-zinc-900 tabular-nums shrink-0">
                          {folder.count}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
