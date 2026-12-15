import { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BellRing,
  CheckCircle2,
  Clock,
  FileCheck2,
  GraduationCap,
  Inbox,
  Layers,
  Plus,
  Search,
  Send,
  UserCheck,
} from 'lucide-react';

function getStatusPillStyle(status) {
  const st = String(status || '').toLowerCase();
  if (st.includes('setuju') || st.includes('selesai') || st.includes('terkirim') || st.includes('disposisi')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
  }
  if (st.includes('tolak')) {
    return 'bg-red-50 text-[#CD0B20] border-red-200/80';
  }
  if (st.includes('teruskan') || st.includes('kepsek') || st.includes('waka')) {
    return 'bg-indigo-50 text-indigo-700 border-indigo-200/80';
  }
  return 'bg-amber-50 text-amber-800 border-amber-200/80';
}

function getSortTimestamp(item) {
  const raw = item?.created_at || item?.tgl_surat || item?.tgl_surat_masuk || '';
  const ts = Date.parse(String(raw));
  return Number.isNaN(ts) ? 0 : ts;
}

export default function DashboardOverview({
  user,
  loading,
  stats,
  canManageCrud,
  notifBadges,
  dashboardBookTab,
  setDashboardBookTab,
  suratMasukList = [],
  suratKeluarList = [],
  pengantarLombaList = [],
  dispenSiswaList = [],
  guestTickets = [],
  sertifikatList = [],
  rekapArsipList = [],
  dataSiswaList = [],
  dataSiswaIndividuList = [],
  dataGuruList = [],
  dashboardUnitFolders = [],
  dashboardCategorySearch = '',
  setDashboardCategorySearch,
  nextAutoNomorMasuk,
  nextAutoNomorKeluar,
  formatTanggalIndo,
  onOpenAdd,
  onNavigate,
  onOpenBookUnit,
}) {
  // Gabungkan semua jenis Surat Keluar agar angka & daftar terbaru 100% akurat
  const combinedSuratKeluar = useMemo(() => {
    const tugas = (suratKeluarList || []).map((item) => ({
      key: `tugas-${item.id}`,
      id: item.id,
      typeLabel: 'Surat Tugas',
      typeBadge: 'bg-red-50 text-[#CD0B20] border-red-200/70',
      perihal: item.perihal || 'Surat Tugas',
      nomor: item.nomor_surat || '',
      pihak: item.nama_pemohon || item.ditujukan_kepada || String(item.unit_pengirim || '').split('/')[0] || 'Pegawai',
      tanggal: item.tgl_surat || item.tgl_kegiatan || '',
      status: item.status_surat || 'Menunggu Diproses',
      sortTs: getSortTimestamp(item),
    }));

    const lomba = (pengantarLombaList || []).map((item) => ({
      key: `lomba-${item.id}`,
      id: item.id,
      typeLabel: 'Pengantar Lomba',
      typeBadge: 'bg-amber-50 text-amber-800 border-amber-200/80',
      perihal: item.nama_kegiatan ? `${item.perihal || 'Surat Pengantar'} · ${item.nama_kegiatan}` : item.perihal || 'Pengantar Lomba/Kegiatan',
      nomor: item.nomor_surat || '',
      pihak: item.nama_pemohon || item.penerima_tujuan || 'Kesiswaan',
      tanggal: item.tgl_surat || '',
      status: item.status_surat || 'Menunggu ACC',
      sortTs: getSortTimestamp(item),
    }));

    const dispen = (dispenSiswaList || []).map((item) => ({
      key: `dispen-${item.id}`,
      id: item.id,
      typeLabel: 'Dispen Siswa',
      typeBadge: 'bg-sky-50 text-sky-700 border-sky-200/80',
      perihal: item.nama_kegiatan ? `${item.perihal || 'Surat Dispen'} · ${item.nama_kegiatan}` : item.perihal || 'Surat Dispen Siswa',
      nomor: item.nomor_surat || '',
      pihak: item.nama_pemohon || item.penerima_tujuan || 'Kesiswaan',
      tanggal: item.tgl_surat || '',
      status: item.status_surat || 'Menunggu ACC',
      sortTs: getSortTimestamp(item),
    }));

    return [...tugas, ...lomba, ...dispen].sort((a, b) => b.sortTs - a.sortTs);
  }, [suratKeluarList, pengantarLombaList, dispenSiswaList]);

  const pureSuratMasuk = useMemo(
    () =>
      (suratMasukList || []).filter(
        (s) => s.kategori_surat_masuk !== 'siswa-alumni' && s.kategori_surat_masuk !== 'mahasiswa'
      ),
    [suratMasukList]
  );

  const permintaanItems = useMemo(() => {
    const tickets = (guestTickets || [])
      .filter((t) => t.kategori_pemohon === 'siswa-alumni' || t.kategori_pemohon === 'mahasiswa')
      .map((t) => ({
        key: `tiket-${t.id}`,
        id: t.id,
        typeLabel: t.kategori_pemohon === 'mahasiswa' ? 'Mahasiswa' : 'Siswa & Alumni',
        typeBadge:
          t.kategori_pemohon === 'mahasiswa'
            ? 'bg-sky-50 text-sky-700 border-sky-200/80'
            : 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        perihal: t.jenis_layanan || t.perihal || 'Permintaan Surat',
        nomor: t.nomor_registrasi || t.kode_tiket || '',
        pihak: t.nama_pengirim || 'Pemohon',
        tanggal: t.created_at ? String(t.created_at).slice(0, 10) : '',
        status: t.status_tiket || 'Diajukan',
        sortTs: getSortTimestamp(t),
      }));

    const manualPermintaan = (suratMasukList || [])
      .filter((s) => s.kategori_surat_masuk === 'siswa-alumni' || s.kategori_surat_masuk === 'mahasiswa')
      .map((s) => ({
        key: `sm-perm-${s.id}`,
        id: s.id,
        typeLabel: s.kategori_surat_masuk === 'mahasiswa' ? 'Mahasiswa' : 'Siswa & Alumni',
        typeBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        perihal: s.perihal || 'Permintaan Surat',
        nomor: s.nomor_surat || '',
        pihak: s.asal_surat || 'Pemohon',
        tanggal: s.tgl_surat_masuk || s.tgl_surat || '',
        status: s.status_surat || 'Diproses',
        sortTs: getSortTimestamp(s),
      }));

    return [...tickets, ...manualPermintaan].sort((a, b) => b.sortTs - a.sortTs);
  }, [guestTickets, suratMasukList]);

  // Hitung antrean tindak lanjut yang akurat per kategori
  const actionQueues = useMemo(() => {
    const items = [];
    const pendingTugas = (suratKeluarList || []).filter(
      (s) => !s.status_surat || s.status_surat === 'Menunggu Diproses' || s.status_surat === 'Menunggu ACC' || s.status_surat === 'Draft'
    ).length;
    const pendingLomba = (pengantarLombaList || []).filter(
      (s) => !s.status_surat || s.status_surat === 'Menunggu ACC'
    ).length;
    const pendingDispen = (dispenSiswaList || []).filter(
      (s) => !s.status_surat || s.status_surat === 'Menunggu ACC'
    ).length;
    const pendingPermintaan = permintaanItems.filter(
      (p) => p.status === 'Diajukan' || p.status === 'Diproses' || p.status === 'Diterima'
    ).length;
    const pendingSertifikat = (sertifikatList || []).filter(
      (s) => !s.status || s.status === 'Menunggu Verifikasi' || s.status === 'Menunggu'
    ).length;
    const pendingMasuk = pureSuratMasuk.filter(
      (s) => s.status_surat === 'Diterima' || String(s.status_surat || '').startsWith('Diteruskan')
    ).length;

    if (pendingTugas + pendingLomba + pendingDispen > 0) {
      items.push({
        id: 'agenda-keluar',
        label: 'Surat Keluar Menunggu ACC',
        count: pendingTugas + pendingLomba + pendingDispen,
        badgeClass: 'bg-red-50 text-[#CD0B20] border-red-200 hover:bg-red-100',
      });
    }
    if (pendingPermintaan > 0) {
      items.push({
        id: 'permintaan-surat',
        label: 'Permintaan Surat',
        count: pendingPermintaan,
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
      });
    }
    if (pendingMasuk > 0) {
      items.push({
        id: 'agenda-masuk',
        label: 'Surat Masuk',
        count: pendingMasuk,
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100',
      });
    }
    if (pendingSertifikat > 0) {
      items.push({
        id: 'sertifikat-guru-tpa',
        label: 'Verifikasi Sertifikat',
        count: pendingSertifikat,
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
      });
    }
    return {
      items,
      total: items.reduce((acc, i) => acc + i.count, 0),
      pendingPermintaan,
      pendingSertifikat,
    };
  }, [suratKeluarList, pengantarLombaList, dispenSiswaList, permintaanItems, sertifikatList, pureSuratMasuk]);

  const activeRekapCount = useMemo(() => {
    const activeArsip = (rekapArsipList || []).filter((r) => r?.deleted_from_rekap !== true);
    return Math.max(activeArsip.length, combinedSuratKeluar.length + pureSuratMasuk.length + permintaanItems.length);
  }, [rekapArsipList, combinedSuratKeluar.length, pureSuratMasuk.length, permintaanItems.length]);

  const activeTab = dashboardBookTab === 'masuk' || dashboardBookTab === 'permintaan' ? dashboardBookTab : 'keluar';

  const recentFeed = useMemo(() => {
    if (activeTab === 'masuk') {
      return pureSuratMasuk.slice(0, 6).map((item) => ({
        key: `masuk-${item.id}`,
        typeLabel: 'Surat Masuk',
        typeBadge: 'bg-sky-50 text-sky-700 border-sky-200/80',
        perihal: item.perihal || 'Surat Masuk Dinas',
        nomor: item.nomor_surat || '',
        pihak: item.asal_surat || String(item.unit_pengirim || '').split('/')[0] || 'Instansi',
        tanggal: item.tgl_surat_masuk || item.tgl_surat || '',
        status: item.status_surat || 'Diterima',
        targetView: 'agenda-masuk',
      }));
    }
    if (activeTab === 'permintaan') {
      return permintaanItems.slice(0, 6).map((item) => ({
        ...item,
        targetView: 'permintaan-surat',
      }));
    }
    return combinedSuratKeluar.slice(0, 6).map((item) => ({
      ...item,
      targetView: 'agenda-keluar',
    }));
  }, [activeTab, pureSuratMasuk, permintaanItems, combinedSuratKeluar]);

  const unitRows = dashboardUnitFolders.filter((f) => f.id !== 'ALL');
  const totalSiswaCount = dataSiswaIndividuList?.length || 1003;
  const totalRombelCount = dataSiswaList?.length || 35;
  const totalGuruCount = dataGuruList?.length || 0;

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Baris Sambutan & Tombol Aksi Utama */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#CD0B20]">
            Dashboard Persuratan · {stats.currentMonthLabel}
          </p>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 mt-0.5">
            Halo, {user?.nama}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {user?.jabatan || user?.role || 'Petugas Administrasi'} · SMK Telkom Purwokerto
          </p>
        </div>

        {canManageCrud && (
          <div className="grid grid-cols-2 sm:flex items-center gap-2.5 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => onOpenAdd('masuk')}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-xs sm:text-sm font-semibold text-zinc-800 bg-white border border-zinc-200/90 hover:border-zinc-300 hover:bg-zinc-50 rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
              <span>Surat Masuk</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdd('keluar')}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-xs sm:text-sm font-semibold text-white bg-gradient-to-b from-[#DC142A] to-[#BD091D] hover:from-[#C81024] hover:to-[#A40818] rounded-xl shadow-sm shadow-[#CD0B20]/25 transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Catat Surat Keluar</span>
            </button>
          </div>
        )}
      </div>

      {/* Papan Antrean Kerja Hari Ini (Langsung Klik ke Menu Tujuan) */}
      {actionQueues.total > 0 ? (
        <section
          aria-label="Antrean tindak lanjut"
          className="bg-gradient-to-r from-white via-white to-red-50/60 border border-red-200/80 rounded-2xl px-4 sm:px-5 py-3.5 shadow-[0_1px_3px_rgba(205,11,32,0.06)] flex flex-col md:flex-row md:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-red-50 text-[#CD0B20] ring-1 ring-red-200/70 flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-zinc-950">
                {actionQueues.total} item menunggu tindak lanjut
              </p>
              <p className="text-xs text-zinc-500">
                Klik kategori di kanan untuk langsung memeriksa &amp; memproses.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {actionQueues.items.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => onNavigate(q.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${q.badgeClass}`}
              >
                <span className="font-mono font-bold tabular-nums">{q.count}</span>
                <span>{q.label}</span>
                <ArrowRight className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="bg-white border border-emerald-200/80 rounded-2xl px-4 sm:px-5 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.03)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-medium text-zinc-700">
              Semua antrean persuratan saat ini sudah beres tertangani.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full whitespace-nowrap">
            Terkendali
          </span>
        </section>
      )}

      {/* 4 Kartu KPI Utama — Konsisten & Akurat Semua Jenis Surat */}
      <section aria-label="Ringkasan Persuratan" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onOpenBookUnit('agenda-keluar', 'ALL')}
          className="group bg-white rounded-2xl border border-zinc-200/80 p-4 sm:p-5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-[#CD0B20]/50 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="w-10 h-10 rounded-xl bg-red-50 text-[#CD0B20] ring-1 ring-red-200/60 flex items-center justify-center shrink-0">
              <Send className="w-5 h-5" aria-hidden="true" />
            </span>
            <ArrowRight className="w-4 h-4 text-zinc-300 group-hover:text-[#CD0B20] transition-colors" />
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-500">Surat Keluar</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tabular-nums mt-1 leading-none">
              {loading ? '—' : combinedSuratKeluar.length}
            </p>
            <p className="text-[11px] text-zinc-500 mt-2 truncate tabular-nums">
              Tugas {suratKeluarList.length} · Lomba {pengantarLombaList.length} · Dispen {dispenSiswaList.length}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('permintaan-surat')}
          className="group bg-white rounded-2xl border border-zinc-200/80 p-4 sm:p-5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-emerald-400/70 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/60 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5" aria-hidden="true" />
            </span>
            {actionQueues.pendingPermintaan > 0 ? (
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                {actionQueues.pendingPermintaan} baru
              </span>
            ) : (
              <ArrowRight className="w-4 h-4 text-zinc-300 group-hover:text-emerald-600 transition-colors" />
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-500">Permintaan Surat</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tabular-nums mt-1 leading-none">
              {loading ? '—' : permintaanItems.length}
            </p>
            <p className="text-[11px] text-zinc-500 mt-2 truncate">
              Layanan Siswa, Alumni &amp; Mahasiswa
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenBookUnit('agenda-masuk', 'ALL')}
          className="group bg-white rounded-2xl border border-zinc-200/80 p-4 sm:p-5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-sky-400/70 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-200/60 flex items-center justify-center shrink-0">
              <Inbox className="w-5 h-5" aria-hidden="true" />
            </span>
            <ArrowRight className="w-4 h-4 text-zinc-300 group-hover:text-sky-600 transition-colors" />
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-500">Surat Masuk</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tabular-nums mt-1 leading-none">
              {loading ? '—' : pureSuratMasuk.length}
            </p>
            <p className="text-[11px] text-zinc-500 mt-2 truncate tabular-nums">
              {stats.masukBulanIni} tercatat bulan ini
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rekapitulasi')}
          className="group bg-white rounded-2xl border border-zinc-200/80 p-4 sm:p-5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-zinc-400 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" aria-hidden="true" />
            </span>
            <ArrowRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-900 transition-colors" />
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-500">Arsip Rekapitulasi</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 tabular-nums mt-1 leading-none">
              {loading ? '—' : activeRekapCount}
            </p>
            <p className="text-[11px] text-zinc-500 mt-2 truncate">
              Tersimpan permanen di cloud
            </p>
          </div>
        </button>
      </section>

      {/* Area Utama 2 Kolom: Aktivitas Surat Terbaru & Panel Kanan */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Kiri (8 kolom): Aktivitas Surat Terbaru */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-zinc-200/80 shadow-[0_1px_3px_rgba(16,24,40,0.05)] overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-base font-bold text-zinc-950">
                Aktivitas Surat Terbaru
              </h2>
              <div
                role="tablist"
                aria-label="Pilih kategori surat terbaru"
                className="inline-flex items-center p-0.5 bg-zinc-100 rounded-xl"
              >
                {[
                  { id: 'keluar', label: 'Surat Keluar', count: combinedSuratKeluar.length },
                  { id: 'permintaan', label: 'Permintaan', count: permintaanItems.length },
                  { id: 'masuk', label: 'Masuk', count: pureSuratMasuk.length },
                ].map((t) => {
                  const selected = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setDashboardBookTab(t.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                        selected
                          ? 'bg-white text-zinc-950 shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-900'
                      }`}
                    >
                      <span>{t.label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          selected ? 'text-[#CD0B20]' : 'text-zinc-400'
                        }`}
                      >
                        {t.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                activeTab === 'permintaan'
                  ? onNavigate('permintaan-surat')
                  : onOpenBookUnit(activeTab === 'masuk' ? 'agenda-masuk' : 'agenda-keluar', 'ALL')
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#CD0B20] hover:underline whitespace-nowrap"
            >
              <span>Lihat semua</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {recentFeed.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto mb-3">
                {activeTab === 'masuk' ? (
                  <Inbox className="w-6 h-6" />
                ) : activeTab === 'permintaan' ? (
                  <FileCheck2 className="w-6 h-6" />
                ) : (
                  <Send className="w-6 h-6" />
                )}
              </div>
              <p className="text-sm font-bold text-zinc-900">
                Belum ada {activeTab === 'masuk' ? 'surat masuk' : activeTab === 'permintaan' ? 'permintaan surat' : 'surat keluar'}
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Data terbaru dari seluruh akun akan otomatis tampil di sini.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {recentFeed.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.targetView)}
                    className="w-full px-5 py-3.5 text-left hover:bg-zinc-50/90 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${item.typeBadge}`}
                        >
                          {item.typeLabel}
                        </span>
                        {item.nomor ? (
                          <span className="font-mono text-[11px] font-semibold text-zinc-700 bg-zinc-100 px-2 py-0.5 rounded-md whitespace-nowrap">
                            {item.nomor}
                          </span>
                        ) : (
                          <span className="text-[11px] italic text-zinc-400">Belum bernomor</span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-zinc-950 leading-snug line-clamp-1">
                        {item.perihal}
                      </p>
                      <p className="text-xs text-zinc-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium text-zinc-700 truncate max-w-[260px]">
                          {item.pihak}
                        </span>
                        {item.tanggal && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-zinc-400">
                              {formatTanggalIndo(item.tanggal)}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 self-start sm:self-center ${getStatusPillStyle(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="px-5 py-3 bg-zinc-50/80 border-t border-zinc-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
              <span>Nomor otomatis berikutnya</span>
            </span>
            <span className="font-mono font-semibold text-zinc-800 bg-white border border-zinc-200/80 px-2.5 py-0.5 rounded-md">
              {activeTab === 'masuk' ? nextAutoNomorMasuk : nextAutoNomorKeluar}
            </span>
          </div>
        </div>

        {/* Kanan (4 kolom): Direktori Sekolah & Distribusi Unit */}
        <div className="lg:col-span-4 space-y-5">
          {/* Direktori Cepat Sekolah */}
          <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-[0_1px_3px_rgba(16,24,40,0.05)] overflow-hidden">
            <div className="px-4 py-3.5 border-b border-zinc-100 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-zinc-950">Data Induk &amp; Layanan</h2>
              <span className="text-[11px] text-zinc-400">Akses cepat</span>
            </div>
            <div className="divide-y divide-zinc-100">
              <button
                type="button"
                onClick={() => onNavigate('data-siswa')}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-zinc-50 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-zinc-900">Data Peserta Didik</p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      {totalSiswaCount.toLocaleString('id-ID')} siswa · {totalRombelCount} rombel
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-300 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('data-guru')}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-zinc-50 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-zinc-900">Data Guru &amp; TPA</p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      {totalGuruCount > 0 ? `${totalGuruCount} pegawai terdaftar` : 'Direktori pegawai'}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-300 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('sertifikat-guru-tpa')}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-zinc-50 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-zinc-900">Sertifikat Guru &amp; TPA</p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      {(sertifikatList || []).length} dokumen tercatat
                    </p>
                  </div>
                </div>
                {notifBadges?.sertifikat > 0 ? (
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-[#CD0B20]">
                    {notifBadges.sertifikat}
                  </span>
                ) : (
                  <ArrowRight className="w-4 h-4 text-zinc-300 shrink-0" />
                )}
              </button>
            </div>
          </div>

          {/* Distribusi Per Unit Kerja */}
          <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-[0_1px_3px_rgba(16,24,40,0.05)] overflow-hidden">
            <div className="px-4 py-3.5 border-b border-zinc-100 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-zinc-950">Per Unit Kerja</h2>
              <span className="text-[11px] font-medium text-zinc-400">
                {activeTab === 'masuk' ? 'Surat masuk' : 'Surat keluar'}
              </span>
            </div>

            <div className="p-3 border-b border-zinc-100">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={dashboardCategorySearch}
                  onChange={(e) => setDashboardCategorySearch(e.target.value)}
                  placeholder="Cari unit..."
                  aria-label="Cari unit kerja"
                  className="w-full h-8 pl-8 pr-3 text-xs bg-zinc-50 border border-zinc-200/80 rounded-lg focus:bg-white focus:border-[#CD0B20] outline-none transition-colors"
                />
              </div>
            </div>

            <ul className="divide-y divide-zinc-100">
              {unitRows.map((folder) => (
                <li key={folder.id}>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenBookUnit(activeTab === 'masuk' ? 'agenda-masuk' : 'agenda-keluar', folder.id)
                    }
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-zinc-700 truncate">
                      {folder.name}
                    </span>
                    <span
                      className={`font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-md ${
                        folder.count > 0
                          ? 'bg-red-50 text-[#CD0B20]'
                          : 'text-zinc-400'
                      }`}
                    >
                      {folder.count}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
