import { useMemo } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  Inbox,
  Plus,
  Search,
  Send,
  UserCheck,
} from 'lucide-react';
import { ResilientImage } from './ResilientImage';

const HERO_EXECUTIVE_BG_IMG = '/src/assets/images/telkom_hero_executive_red_1796653532446.jpg';

function getEditorialStatusClass(status) {
  const st = String(status || '').toLowerCase();
  if (st.includes('setuju') || st.includes('selesai') || st.includes('terkirim') || st.includes('disposisi')) {
    return 'bg-zinc-950 text-white border-zinc-950';
  }
  if (st.includes('tolak')) {
    return 'bg-red-50 text-[#CD0B20] border-[#CD0B20]/30';
  }
  return 'bg-white text-zinc-800 border-zinc-300';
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
  const combinedSuratKeluar = useMemo(() => {
    const tugas = (suratKeluarList || []).map((item) => ({
      key: `tugas-${item.id}`,
      id: item.id,
      typeLabel: 'Surat Tugas',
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
      perihal: item.nama_kegiatan
        ? `${item.perihal || 'Surat Pengantar'} · ${item.nama_kegiatan}`
        : item.perihal || 'Pengantar Lomba/Kegiatan',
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
      perihal: item.nama_kegiatan
        ? `${item.perihal || 'Surat Dispen'} · ${item.nama_kegiatan}`
        : item.perihal || 'Surat Dispen Siswa',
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
        perihal: s.perihal || 'Permintaan Surat',
        nomor: s.nomor_surat || '',
        pihak: s.asal_surat || 'Pemohon',
        tanggal: s.tgl_surat_masuk || s.tgl_surat || '',
        status: s.status_surat || 'Diproses',
        sortTs: getSortTimestamp(s),
      }));

    return [...tickets, ...manualPermintaan].sort((a, b) => b.sortTs - a.sortTs);
  }, [guestTickets, suratMasukList]);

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
      items.push({ id: 'agenda-keluar', label: 'Surat Keluar', count: pendingTugas + pendingLomba + pendingDispen });
    }
    if (pendingPermintaan > 0) {
      items.push({ id: 'permintaan-surat', label: 'Permintaan Surat', count: pendingPermintaan });
    }
    if (pendingMasuk > 0) {
      items.push({ id: 'agenda-masuk', label: 'Surat Masuk', count: pendingMasuk });
    }
    if (pendingSertifikat > 0) {
      items.push({ id: 'sertifikat-guru-tpa', label: 'Sertifikat', count: pendingSertifikat });
    }
    return {
      items,
      total: items.reduce((acc, i) => acc + i.count, 0),
      pendingPermintaan,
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
  const maxUnitCount = Math.max(1, ...unitRows.map((u) => u.count || 0));
  const totalSiswaCount = dataSiswaIndividuList?.length || 1003;
  const totalRombelCount = dataSiswaList?.length || 35;
  const totalGuruCount = dataGuruList?.length || 0;

  return (
    <div className="space-y-6">
      {/* ================================================================
          EXECUTIVE TELKOM HERO BANNER (SENADA DENGAN BERANDA UTAMA)
         ================================================================ */}
      <section className="relative rounded-3xl overflow-hidden bg-[#111113] text-white border border-black/10 shadow-[0_24px_50px_-24px_rgba(17,17,19,0.5)]">
        <div className="absolute inset-0 pointer-events-none select-none" aria-hidden="true">
          <ResilientImage
            src={HERO_EXECUTIVE_BG_IMG}
            alt=""
            className="w-full h-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F0F12]/95 via-[#18070A]/85 to-[#CD0B20]/55" />
        </div>

        <div className="relative z-10 px-6 sm:px-8 py-6 sm:py-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-white/75">
              <span className="w-2 h-2 rounded-full bg-[#CD0B20]" aria-hidden="true" />
              <span>SMK Telkom Purwokerto</span>
              <span className="text-white/35">/</span>
              <span className="text-[#FFE082]">{stats.currentMonthLabel}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-[34px] font-extrabold tracking-[-0.03em] leading-[1.08] text-white">
              Halo, {user?.nama}
            </h1>
            <p className="text-sm text-white/75 leading-relaxed">
              {user?.jabatan || user?.role || 'Petugas Administrasi'} · Pusat kendali agenda surat masuk, keluar, layanan siswa, dan arsip cloud permanen.
            </p>
          </div>

          {canManageCrud && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAdd('masuk')}
                className="inline-flex items-center justify-center gap-2 h-11 px-5 text-xs font-bold uppercase tracking-[0.05em] text-white bg-white/10 hover:bg-white/20 border border-white/25 backdrop-blur-md rounded-full transition-all whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Surat Masuk</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAdd('keluar')}
                className="group inline-flex items-center justify-center gap-3 h-11 pl-5 pr-1.5 text-xs font-bold uppercase tracking-[0.05em] text-[#CD0B20] bg-white hover:bg-red-50 rounded-full shadow-[0_12px_28px_-8px_rgba(0,0,0,0.45)] transition-all whitespace-nowrap cursor-pointer"
              >
                <span>Catat Surat Keluar</span>
                <span className="w-8 h-8 rounded-full bg-[#111113] group-hover:bg-[#CD0B20] text-white flex items-center justify-center transition-colors shrink-0">
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Strip Antrean Kerja Terintegrasi di Dasar Hero */}
        <div className="relative z-10 px-6 sm:px-8 py-3.5 bg-black/35 backdrop-blur-md border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          {actionQueues.total > 0 ? (
            <>
              <div className="flex items-center gap-2.5 text-xs text-white/90">
                <span className="w-2 h-2 rounded-full bg-[#FFE082] animate-pulse shrink-0" />
                <span>
                  <strong className="font-mono text-[#FFE082] tabular-nums">{actionQueues.total}</strong> item perlu ditindaklanjuti sekarang
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {actionQueues.items.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onNavigate(q.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-[#CD0B20] border border-white/15 hover:border-[#CD0B20] text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    <span className="font-mono font-bold tabular-nums">{q.count}</span>
                    <span>{q.label}</span>
                    <ArrowRight className="w-3 h-3 opacity-80" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 text-xs text-white/80">
              <CheckCircle2 className="w-4 h-4 text-[#FFE082] shrink-0" />
              <span>Semua antrean persuratan terkendali. Tidak ada berkas tertunda.</span>
            </div>
          )}
        </div>
      </section>

      {/* ================================================================
          4 BLOK METRIK EDITORIAL (INDEX 01-04 · MONOKROM + CRIMSON)
         ================================================================ */}
      <section aria-label="Ringkasan Persuratan" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => onOpenBookUnit('agenda-keluar', 'ALL')}
          className="group bg-white rounded-2xl border border-zinc-200/90 hover:border-zinc-950 p-5 text-left transition-all cursor-pointer flex flex-col justify-between gap-5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold tracking-[0.12em] text-[#CD0B20]">01</span>
            <ArrowUpRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-950 transition-colors" />
          </div>
          <div>
            <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 tabular-nums leading-none">
              {loading ? '—' : combinedSuratKeluar.length}
            </p>
            <p className="text-xs font-bold uppercase tracking-[0.06em] text-zinc-900 mt-2.5">
              Surat Keluar
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5 truncate tabular-nums">
              Tugas {suratKeluarList.length} · Lomba {pengantarLombaList.length} · Dispen {dispenSiswaList.length}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('permintaan-surat')}
          className="group bg-white rounded-2xl border border-zinc-200/90 hover:border-zinc-950 p-5 text-left transition-all cursor-pointer flex flex-col justify-between gap-5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold tracking-[0.12em] text-zinc-400">02</span>
            {actionQueues.pendingPermintaan > 0 ? (
              <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#CD0B20] text-white">
                {actionQueues.pendingPermintaan} baru
              </span>
            ) : (
              <ArrowUpRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-950 transition-colors" />
            )}
          </div>
          <div>
            <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 tabular-nums leading-none">
              {loading ? '—' : permintaanItems.length}
            </p>
            <p className="text-xs font-bold uppercase tracking-[0.06em] text-zinc-900 mt-2.5">
              Permintaan Surat
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
              Siswa, Alumni &amp; Mahasiswa
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenBookUnit('agenda-masuk', 'ALL')}
          className="group bg-white rounded-2xl border border-zinc-200/90 hover:border-zinc-950 p-5 text-left transition-all cursor-pointer flex flex-col justify-between gap-5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold tracking-[0.12em] text-zinc-400">03</span>
            <ArrowUpRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-950 transition-colors" />
          </div>
          <div>
            <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 tabular-nums leading-none">
              {loading ? '—' : pureSuratMasuk.length}
            </p>
            <p className="text-xs font-bold uppercase tracking-[0.06em] text-zinc-900 mt-2.5">
              Surat Masuk
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5 truncate tabular-nums">
              {stats.masukBulanIni} tercatat bulan ini
            </p>
          </div>
        </button>

        {/* Kartu Obsidian Hitam Elegan (Signature Card Beranda) */}
        <button
          type="button"
          onClick={() => onNavigate('rekapitulasi')}
          className="group bg-[#111113] text-white rounded-2xl border border-[#111113] hover:bg-[#1A1A1E] p-5 text-left transition-all cursor-pointer flex flex-col justify-between gap-5 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold tracking-[0.12em] text-[#FFE082]">04</span>
            <span className="w-6 h-6 rounded-full bg-[#CD0B20] text-white flex items-center justify-center">
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
          <div>
            <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white tabular-nums leading-none">
              {loading ? '—' : activeRekapCount}
            </p>
            <p className="text-xs font-bold uppercase tracking-[0.06em] text-white mt-2.5">
              Arsip Rekapitulasi
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
              Permanen di Cloud Storage
            </p>
          </div>
        </button>
      </section>

      {/* ================================================================
          WORKSPACE 2 KOLOM: AKTIVITAS TERBARU + GRAFIK 7 UNIT & DIREKTORI
         ================================================================ */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Kiri (8 kolom): Aktivitas Surat Terbaru */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-base font-extrabold tracking-tight text-zinc-950">
                Aktivitas Surat Terbaru
              </h2>
              <div
                role="tablist"
                aria-label="Pilih kategori surat terbaru"
                className="inline-flex items-center p-0.5 bg-zinc-100 rounded-full border border-zinc-200/80"
              >
                {[
                  { id: 'keluar', label: 'Keluar', count: combinedSuratKeluar.length },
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
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                        selected
                          ? 'bg-[#111113] text-white'
                          : 'text-zinc-500 hover:text-zinc-950'
                      }`}
                    >
                      <span>{t.label}</span>
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          selected ? 'text-[#FFE082]' : 'text-zinc-400'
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
              className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.04em] text-[#CD0B20] hover:text-zinc-950 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {recentFeed.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="w-11 h-11 rounded-full bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto mb-3">
                {activeTab === 'masuk' ? (
                  <Inbox className="w-5 h-5" />
                ) : activeTab === 'permintaan' ? (
                  <FileCheck2 className="w-5 h-5" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
              </div>
              <p className="font-display text-sm font-bold text-zinc-900">
                Belum ada {activeTab === 'masuk' ? 'surat masuk' : activeTab === 'permintaan' ? 'permintaan surat' : 'surat keluar'}
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Data terbaru dari seluruh akun akan langsung tampil otomatis di sini.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {recentFeed.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.targetView)}
                    className="w-full px-5 py-4 text-left hover:bg-zinc-50/90 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer group"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#CD0B20]">
                          {item.typeLabel}
                        </span>
                        <span className="text-zinc-300" aria-hidden="true">·</span>
                        {item.nomor ? (
                          <span className="font-mono text-[11px] font-semibold text-zinc-800 bg-zinc-100 px-2 py-0.5 rounded whitespace-nowrap">
                            {item.nomor}
                          </span>
                        ) : (
                          <span className="text-[11px] italic text-zinc-400">Menunggu nomor</span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-zinc-950 group-hover:text-[#CD0B20] transition-colors leading-snug line-clamp-1">
                        {item.perihal}
                      </p>
                      <p className="text-xs text-zinc-500 flex flex-wrap items-center gap-x-2">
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
                      className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 self-start sm:self-center ${getEditorialStatusClass(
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

          <div className="px-5 py-3 bg-zinc-50 border-t border-zinc-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-500 font-medium">Nomor otomatis berikutnya</span>
            <span className="font-mono font-bold text-zinc-900">
              {activeTab === 'masuk' ? nextAutoNomorMasuk : nextAutoNomorKeluar}
            </span>
          </div>
        </div>

        {/* Kanan (4 kolom): Grafik Batang 7 Unit (Signature Beranda!) + Direktori Sekolah */}
        <div className="lg:col-span-4 space-y-5">
          {/* Grafik Batang 7 Unit Sekolah — Senada dengan Kartu 1 di Beranda */}
          <div className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#CD0B20]">
                  Statistik 7 Unit
                </p>
                <h2 className="font-display text-sm font-extrabold text-zinc-950 mt-0.5">
                  Distribusi {activeTab === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}
                </h2>
              </div>
              <span className="font-mono text-xs font-bold text-zinc-950 bg-zinc-100 px-2.5 py-1 rounded-full tabular-nums">
                {activeTab === 'masuk' ? pureSuratMasuk.length : combinedSuratKeluar.length}
              </span>
            </div>

            {/* Visual Bar Chart Bersih */}
            <div className="px-5 pt-5 pb-3 border-b border-zinc-100">
              <div className="flex items-end justify-between gap-2 h-24">
                {unitRows.map((u) => {
                  const pct = u.count > 0 ? Math.max(18, Math.round((u.count / maxUnitCount) * 100)) : 8;
                  return (
                    <button
                      key={`bar-${u.id}`}
                      type="button"
                      onClick={() =>
                        onOpenBookUnit(activeTab === 'masuk' ? 'agenda-masuk' : 'agenda-keluar', u.id)
                      }
                      title={`${u.name}: ${u.count} surat`}
                      className="group flex-1 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer"
                    >
                      <span className="font-mono text-[10px] font-bold text-zinc-500 group-hover:text-[#CD0B20] tabular-nums">
                        {u.count}
                      </span>
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          u.count > 0
                            ? 'bg-gradient-to-t from-[#CD0B20] to-[#EF4444] group-hover:from-[#111113] group-hover:to-zinc-700'
                            : 'bg-zinc-100 group-hover:bg-zinc-200'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                      <span className="font-mono text-[9px] font-semibold text-zinc-500 uppercase">
                        {u.code}
                      </span>
                    </button>
                  );
                })}
              </div>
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
                  placeholder="Cari unit kerja..."
                  aria-label="Cari unit kerja"
                  className="w-full h-8 pl-8 pr-3 text-xs bg-zinc-50 border border-zinc-200/90 rounded-lg focus:bg-white focus:border-zinc-950 outline-none transition-colors"
                />
              </div>
            </div>

            <ul className="divide-y divide-zinc-100 max-h-[210px] overflow-y-auto">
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
                      className={`font-mono text-xs font-bold tabular-nums ${
                        folder.count > 0 ? 'text-[#CD0B20]' : 'text-zinc-400'
                      }`}
                    >
                      {folder.count}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Kartu Direktori Sekolah — Obsidian Gelap Kontras Tajam */}
          <div className="bg-[#111113] text-white rounded-2xl border border-[#111113] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                Direktori Sekolah
              </p>
              <span className="w-2 h-2 rounded-full bg-[#CD0B20]" aria-hidden="true" />
            </div>
            <div className="divide-y divide-white/[0.08]">
              <button
                type="button"
                onClick={() => onNavigate('data-siswa')}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.05] transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <GraduationCap className="w-4 h-4 text-[#FFE082] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">Data Peserta Didik</p>
                    <p className="text-[11px] text-zinc-400 tabular-nums">
                      {totalSiswaCount.toLocaleString('id-ID')} siswa · {totalRombelCount} rombel
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('data-guru')}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.05] transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserCheck className="w-4 h-4 text-zinc-300 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">Data Guru &amp; TPA</p>
                    <p className="text-[11px] text-zinc-400 tabular-nums">
                      {totalGuruCount > 0 ? `${totalGuruCount} pegawai terdaftar` : 'Direktori pegawai'}
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('sertifikat-guru-tpa')}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.05] transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Award className="w-4 h-4 text-[#CD0B20] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">Sertifikat Guru &amp; TPA</p>
                    <p className="text-[11px] text-zinc-400 tabular-nums">
                      {(sertifikatList || []).length} dokumen tercatat
                    </p>
                  </div>
                </div>
                {notifBadges?.sertifikat > 0 ? (
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#CD0B20] text-white">
                    {notifBadges.sertifikat}
                  </span>
                ) : (
                  <ArrowUpRight className="w-4 h-4 text-zinc-500 shrink-0" />
                )}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
