import { useMemo } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Inbox,
  Layers,
  Plus,
  Send,
  UserCheck,
} from 'lucide-react';

const HERO_EXECUTIVE_BG_IMG = '/src/assets/images/telkom_hero_executive_red_1796653532446.jpg';
const GEDUNG_UTAMA_IMG = '/assets/aistudio/image_0626e82d.png';

function getStatusPillClass(status) {
  const st = String(status || '').toLowerCase();
  if (st.includes('setuju') || st.includes('selesai') || st.includes('terkirim') || st.includes('disposisi')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200/90';
  }
  if (st.includes('tolak')) {
    return 'bg-red-50 text-[#CD0B20] border-red-200/90';
  }
  return 'bg-amber-50 text-amber-800 border-amber-200/90';
}

function getSortTimestamp(item) {
  const raw = item?.created_at || item?.tgl_surat || item?.tgl_surat_masuk || '';
  const ts = Date.parse(String(raw));
  return Number.isNaN(ts) ? 0 : ts;
}

function CardArcDecoration() {
  return (
    <svg
      className="pointer-events-none absolute -right-5 -top-5 w-28 h-28 text-[#CD0B20] opacity-[0.055] group-hover:opacity-[0.13] transition-opacity duration-300"
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="88" cy="32" r="46" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="88" cy="32" r="30" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="88" cy="32" r="14" fill="currentColor" fillOpacity="0.22" />
    </svg>
  );
}

export default function DashboardOverview({
  user,
  loading,
  stats,
  canManageCrud,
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
  nextAutoNomorMasuk,
  nextAutoNomorKeluar,
  formatTanggalIndo,
  onOpenAdd,
  onNavigate,
  onOpenBookUnit,
}) {
  // Gabungkan semua jenis Surat Keluar agar angka & daftar terbaru selalu akurat
  const combinedSuratKeluar = useMemo(() => {
    const tugas = (suratKeluarList || []).map((item) => ({
      key: `tugas-${item.id}`,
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
      typeLabel: 'Pengantar Lomba',
      perihal: item.nama_kegiatan
        ? `${item.perihal || 'Surat Pengantar'} — ${item.nama_kegiatan}`
        : item.perihal || 'Pengantar Lomba/Kegiatan',
      nomor: item.nomor_surat || '',
      pihak: item.nama_pemohon || item.penerima_tujuan || 'Kesiswaan',
      tanggal: item.tgl_surat || '',
      status: item.status_surat || 'Menunggu ACC',
      sortTs: getSortTimestamp(item),
    }));

    const dispen = (dispenSiswaList || []).map((item) => ({
      key: `dispen-${item.id}`,
      typeLabel: 'Dispen Siswa',
      perihal: item.nama_kegiatan
        ? `${item.perihal || 'Surat Dispen'} — ${item.nama_kegiatan}`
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

  // Antrean tindak lanjut yang benar-benar menunggu
  const actionQueues = useMemo(() => {
    const items = [];
    const pendingKeluar =
      (suratKeluarList || []).filter(
        (s) => !s.status_surat || s.status_surat === 'Menunggu Diproses' || s.status_surat === 'Menunggu ACC' || s.status_surat === 'Draft'
      ).length +
      (pengantarLombaList || []).filter((s) => !s.status_surat || s.status_surat === 'Menunggu ACC').length +
      (dispenSiswaList || []).filter((s) => !s.status_surat || s.status_surat === 'Menunggu ACC').length;

    const pendingPermintaan = permintaanItems.filter(
      (p) => p.status === 'Diajukan' || p.status === 'Diproses' || p.status === 'Diterima'
    ).length;

    const pendingMasuk = pureSuratMasuk.filter(
      (s) => s.status_surat === 'Diterima' || String(s.status_surat || '').startsWith('Diteruskan')
    ).length;

    const pendingSertifikat = (sertifikatList || []).filter(
      (s) => !s.status || s.status === 'Menunggu Verifikasi' || s.status === 'Menunggu'
    ).length;

    if (pendingKeluar > 0) {
      items.push({ id: 'agenda-keluar', label: 'Surat Keluar', note: 'Menunggu ACC & penomoran', count: pendingKeluar });
    }
    if (pendingPermintaan > 0) {
      items.push({ id: 'permintaan-surat', label: 'Permintaan Surat', note: 'Layanan siswa, alumni & mhs', count: pendingPermintaan });
    }
    if (pendingMasuk > 0) {
      items.push({ id: 'agenda-masuk', label: 'Surat Masuk', note: 'Perlu disposisi pimpinan', count: pendingMasuk });
    }
    if (pendingSertifikat > 0) {
      items.push({ id: 'sertifikat-guru-tpa', label: 'Verifikasi Sertifikat', note: 'Unggahan guru & pegawai', count: pendingSertifikat });
    }

    return {
      items,
      total: items.reduce((acc, i) => acc + i.count, 0),
      pendingPermintaan,
      pendingSertifikat,
    };
  }, [suratKeluarList, pengantarLombaList, dispenSiswaList, permintaanItems, pureSuratMasuk, sertifikatList]);

  const activeRekapCount = useMemo(() => {
    const activeArsip = (rekapArsipList || []).filter((r) => r?.deleted_from_rekap !== true);
    return Math.max(activeArsip.length, combinedSuratKeluar.length + pureSuratMasuk.length + permintaanItems.length);
  }, [rekapArsipList, combinedSuratKeluar.length, pureSuratMasuk.length, permintaanItems.length]);

  const totalSiswaAktif = useMemo(() => {
    if (Array.isArray(dataSiswaIndividuList) && dataSiswaIndividuList.length > 0) {
      return dataSiswaIndividuList.length;
    }
    return (dataSiswaList || []).reduce((acc, r) => acc + Number(r?.jumlah || 0), 0);
  }, [dataSiswaIndividuList, dataSiswaList]);

  const activeTab =
    dashboardBookTab === 'masuk' || dashboardBookTab === 'permintaan' ? dashboardBookTab : 'keluar';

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

  const metricCards = [
    {
      id: 'surat-keluar',
      label: 'Surat Keluar',
      value: combinedSuratKeluar.length,
      detail: `Tugas ${suratKeluarList.length} · Lomba ${pengantarLombaList.length} · Dispen ${dispenSiswaList.length}`,
      icon: Send,
      onClick: () => onOpenBookUnit('agenda-keluar', 'ALL'),
    },
    {
      id: 'permintaan-surat',
      label: 'Permintaan Surat',
      value: permintaanItems.length,
      detail:
        actionQueues.pendingPermintaan > 0
          ? `${actionQueues.pendingPermintaan} menunggu diproses TU`
          : 'Siswa, Alumni & Mahasiswa',
      highlightDetail: actionQueues.pendingPermintaan > 0,
      icon: FileText,
      onClick: () => onNavigate('permintaan-surat'),
    },
    {
      id: 'surat-masuk',
      label: 'Surat Masuk',
      value: pureSuratMasuk.length,
      detail: `${stats.masukBulanIni} surat diterima bulan ini`,
      icon: Inbox,
      onClick: () => onOpenBookUnit('agenda-masuk', 'ALL'),
    },
    {
      id: 'rekapitulasi',
      label: 'Arsip Rekapitulasi',
      value: activeRekapCount,
      detail: 'Tersimpan aman di arsip cloud',
      icon: Layers,
      onClick: () => onNavigate('rekapitulasi'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Radiant Telkom Red Architectural Hero Banner — Senada dengan Beranda */}
      <section
        aria-label="Sambutan Administrasi Persuratan"
        className="telkom-sheen animate-card-reveal relative rounded-[28px] overflow-hidden bg-[#CD0B20] text-white shadow-[0_24px_54px_-22px_rgba(160,8,24,0.52)]"
      >
        {/* Latar Kaca Merah Telkom Bercahaya (Identik dengan Beranda) */}
        <img
          src={HERO_EXECUTIVE_BG_IMG}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none scale-[1.02]"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#B8091C]/90 via-[#CD0B20]/70 to-[#9E0718]/55 pointer-events-none"
          aria-hidden="true"
        />

        {/* Ornamen Geometri Arsitektural Berputar Halus */}
        <svg
          className="animate-orbit-slow pointer-events-none absolute -right-16 -top-24 w-[420px] h-[420px] text-white/15"
          viewBox="0 0 400 400"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="200" cy="200" r="185" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="200" cy="200" r="135" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 8" />
          <circle cx="200" cy="200" r="85" stroke="currentColor" strokeWidth="1" />
        </svg>

        <div className="relative z-10 px-6 py-7 sm:px-8 sm:py-8 lg:px-10 lg:py-9 flex flex-col lg:flex-row lg:items-center justify-between gap-7">
          <div className="space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-md text-[11px] font-semibold tracking-wide text-white/95">
              <span className="w-2 h-2 rounded-full bg-[#FFE082] shadow-[0_0_8px_#FFE082]" aria-hidden="true" />
              <span>Tata Usaha Digital · {stats.currentMonthLabel}</span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-[34px] font-extrabold tracking-tight leading-[1.12] drop-shadow-[0_4px_20px_rgba(90,0,10,0.3)]">
                <span className="text-white">Halo, </span>
                <span className="bg-gradient-to-r from-[#FFF3C4] via-[#FFE082] to-[#FFD25A] bg-clip-text text-transparent">
                  {user?.nama}
                </span>
              </h1>
              <p className="text-sm sm:text-[15px] text-white/90 mt-2 leading-relaxed max-w-xl">
                {user?.jabatan || user?.role || 'Petugas Administrasi'} — pantau surat keluar,
                permintaan layanan siswa &amp; mahasiswa, serta arsip rekapitulasi secara tertib.
              </p>
            </div>

            {canManageCrud && (
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAdd('keluar')}
                  className="telkom-sheen group inline-flex items-center gap-3 h-11 pl-5 pr-1.5 rounded-full bg-white hover:bg-red-50 text-[#CD0B20] text-sm font-bold shadow-[0_14px_30px_-8px_rgba(85,0,10,0.45)] hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>Catat Surat Keluar</span>
                  <span className="w-8 h-8 rounded-full bg-[#CD0B20] group-hover:bg-[#A8091A] text-white flex items-center justify-center transition-transform duration-200 group-hover:rotate-12 shrink-0">
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenAdd('masuk')}
                  className="telkom-sheen inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white/15 hover:bg-white/25 border border-white/45 backdrop-blur-md text-white text-sm font-semibold hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Surat Masuk</span>
                </button>
              </div>
            )}
          </div>

          {/* Bingkai Foto Asli Gedung Utama SMK Telkom Purwokerto dengan Efek Mengambang Halus */}
          <div className="hidden lg:block w-[320px] xl:w-[356px] shrink-0 animate-gentle-float">
            <div className="rounded-2xl p-2 bg-white/15 border border-white/30 backdrop-blur-md shadow-[0_22px_46px_-14px_rgba(75,0,10,0.5)]">
              <div className="relative rounded-xl overflow-hidden aspect-[16/9]">
                <img
                  src={GEDUNG_UTAMA_IMG}
                  alt="Gedung Utama SMK Telkom Purwokerto"
                  className="w-full h-full object-cover object-center"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#7A0411]/85 via-transparent to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 px-3.5 py-2.5 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold tracking-[0.12em] uppercase text-[#FFE082]">
                      Nomor Otomatis Berikutnya
                    </p>
                    <p className="font-mono text-xs font-semibold text-white truncate mt-0.5">
                      {nextAutoNomorKeluar || 'SMKTEL.001/SIS/DOY/KS.00'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Empat Kartu Ringkasan Berseni — Efek Kaca Translusen + Stagger Reveal + Kilau Hover */}
      <section aria-label="Ringkasan Persuratan" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {metricCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={card.onClick}
              className={`telkom-glass-card telkom-interactive-card telkom-sheen animate-card-reveal animate-stagger-${index + 1} group relative overflow-hidden rounded-2xl border border-zinc-200/80 p-5 sm:p-6 text-left shadow-[0_12px_30px_-18px_rgba(15,23,42,0.14)] hover:shadow-[0_22px_42px_-16px_rgba(205,11,32,0.26)] hover:border-red-200/90 flex flex-col justify-between cursor-pointer`}
            >
              <CardArcDecoration />

              <div className="relative z-10 flex items-center justify-between gap-3">
                <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-red-50 to-rose-100/70 border border-red-100 text-[#CD0B20] group-hover:from-[#CD0B20] group-hover:to-[#B5081B] group-hover:text-white group-hover:border-[#CD0B20] group-hover:scale-105 group-hover:-rotate-3 flex items-center justify-center transition-all duration-200 shrink-0 shadow-xs">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="w-8 h-8 rounded-full bg-zinc-50 group-hover:bg-red-50 text-zinc-400 group-hover:text-[#CD0B20] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 flex items-center justify-center transition-all duration-200">
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>

              <div className="relative z-10 mt-5">
                <p className="text-xs font-semibold text-zinc-500 group-hover:text-[#CD0B20] transition-colors">
                  {card.label}
                </p>
                <p className="font-display text-3xl sm:text-[34px] font-extrabold text-zinc-950 tabular-nums mt-1.5 leading-none">
                  {loading ? '—' : card.value}
                </p>
              </div>

              <div className="relative z-10 mt-4 pt-3 border-t border-zinc-100">
                <p
                  className={`text-xs truncate tabular-nums ${
                    card.highlightDetail ? 'font-semibold text-[#CD0B20]' : 'text-zinc-500'
                  }`}
                >
                  {card.detail}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* 3. Ruang Kerja Utama — 12 Kolom Seimbang (8 Aktivitas Terbaru + 4 Antrean & Direktori) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Kiri (8 Kolom): Aktivitas Surat Terbaru */}
        <section
          aria-label="Aktivitas Surat Terbaru"
          className="lg:col-span-8 telkom-glass-card animate-card-reveal animate-stagger-3 rounded-2xl border border-zinc-200/80 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.14)] overflow-hidden"
        >
          <div className="px-5 sm:px-6 py-4 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-3.5">
            <div className="flex flex-wrap items-center gap-3.5 sm:gap-4">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#CD0B20] ring-4 ring-red-50" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-zinc-950">
                  Aktivitas Surat Terbaru
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Kategori surat terbaru"
                className="inline-flex items-center p-1 rounded-full bg-zinc-100/90 border border-zinc-200/60"
              >
                {[
                  { id: 'keluar', label: 'Keluar', count: combinedSuratKeluar.length },
                  { id: 'permintaan', label: 'Permintaan', count: permintaanItems.length },
                  { id: 'masuk', label: 'Masuk', count: pureSuratMasuk.length },
                ].map((tab) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setDashboardBookTab(tab.id)}
                      className={`px-3 py-1 rounded-full text-xs transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                        selected
                          ? 'bg-white text-[#CD0B20] font-bold shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-950 font-medium'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          selected ? 'text-[#CD0B20]' : 'text-zinc-400'
                        }`}
                      >
                        {tab.count}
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
              className="inline-flex items-center gap-1 text-xs font-bold text-[#CD0B20] hover:text-[#A8091A] whitespace-nowrap cursor-pointer"
            >
              <span>Lihat semua</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {recentFeed.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-red-50 border border-red-100 text-[#CD0B20] flex items-center justify-center">
                {activeTab === 'masuk' ? (
                  <Inbox className="w-5 h-5" aria-hidden="true" />
                ) : activeTab === 'permintaan' ? (
                  <FileText className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Send className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <p className="text-sm font-bold text-zinc-900">
                Belum ada {activeTab === 'masuk' ? 'surat masuk' : activeTab === 'permintaan' ? 'permintaan surat' : 'surat keluar'}
              </p>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                Data surat terbaru yang diajukan atau dicatat akan langsung tampil rapi di sini.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {recentFeed.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.targetView)}
                    className="group relative w-full px-5 sm:px-6 py-4 text-left hover:bg-rose-50/35 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                  >
                    <span
                      className="absolute left-0 inset-y-2 w-1 rounded-r-full bg-[#CD0B20] opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-[#CD0B20] border border-red-100 text-[11px] font-bold">
                          {item.typeLabel}
                        </span>
                        {item.nomor ? (
                          <span className="font-mono text-[11px] font-medium text-zinc-600 bg-zinc-100/90 px-2 py-0.5 rounded-md">
                            {item.nomor}
                          </span>
                        ) : (
                          <span className="text-[11px] italic text-zinc-400">Belum bernomor</span>
                        )}
                      </div>

                      <p className="text-sm font-bold text-zinc-950 group-hover:text-[#CD0B20] transition-colors leading-snug line-clamp-1">
                        {item.perihal}
                      </p>

                      <p className="text-xs text-zinc-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium text-zinc-700">{item.pihak}</span>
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
                      className={`inline-flex items-center px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-center ${getStatusPillClass(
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

          {activeTab !== 'permintaan' && (
            <div className="px-5 sm:px-6 py-3 bg-gradient-to-r from-zinc-50 via-white to-rose-50/40 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-zinc-500 font-medium">Nomor agenda otomatis berikutnya</span>
              <span className="font-mono font-bold text-zinc-800 bg-white border border-zinc-200/80 px-2.5 py-1 rounded-lg">
                {activeTab === 'masuk' ? nextAutoNomorMasuk : nextAutoNomorKeluar}
              </span>
            </div>
          )}
        </section>

        {/* Kanan (4 Kolom): Satu Panel Terpadu Antrean & Direktori */}
        <aside className="lg:col-span-4 telkom-glass-card animate-card-reveal animate-stagger-4 rounded-2xl border border-zinc-200/80 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.14)] overflow-hidden">
          {/* Bagian Atas: Antrean Tindak Lanjut */}
          <div className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#CD0B20]" aria-hidden="true" />
                <h2 className="font-display text-[15px] font-bold text-zinc-950">
                  Antrean Tindak Lanjut
                </h2>
              </div>
              {actionQueues.total > 0 && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200/80 text-[#CD0B20] font-mono text-xs font-bold tabular-nums">
                  {actionQueues.total}
                </span>
              )}
            </div>

            {actionQueues.total === 0 ? (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-emerald-950">Semua antrean tertangani</p>
                  <p className="text-xs text-emerald-800/80 mt-0.5 leading-relaxed">
                    Tidak ada pengajuan atau permintaan surat yang menunggu persetujuan saat ini.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {actionQueues.items.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onNavigate(q.id)}
                    className="group w-full p-3.5 rounded-xl bg-rose-50/45 hover:bg-[#CD0B20] border border-red-100 hover:border-[#CD0B20] flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-zinc-900 group-hover:text-white transition-colors truncate">
                        {q.label}
                      </p>
                      <p className="text-[11px] text-zinc-500 group-hover:text-white/80 transition-colors truncate mt-0.5">
                        {q.note}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white group-hover:bg-white/20 text-[#CD0B20] group-hover:text-white font-mono text-xs font-bold tabular-nums shrink-0 shadow-2xs">
                      {q.count}
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bagian Bawah: Direktori Sekolah & Akses Cepat */}
          <div className="p-5 sm:p-6 border-t border-zinc-100 bg-gradient-to-b from-zinc-50/60 to-white space-y-3">
            <p className="text-[11px] font-bold tracking-[0.12em] uppercase text-zinc-400">
              Direktori &amp; Akses Cepat
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('data-siswa')}
                className="group rounded-xl bg-white border border-zinc-200/80 hover:border-red-200 hover:shadow-[0_10px_24px_-14px_rgba(205,11,32,0.28)] p-3.5 text-left transition-all cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-red-50 text-[#CD0B20] group-hover:bg-[#CD0B20] group-hover:text-white flex items-center justify-center transition-colors">
                  <GraduationCap className="w-4 h-4" aria-hidden="true" />
                </div>
                <p className="font-display text-xl font-extrabold text-zinc-950 tabular-nums mt-3 leading-none">
                  {totalSiswaAktif.toLocaleString('id-ID')}
                </p>
                <p className="text-xs font-semibold text-zinc-500 group-hover:text-[#CD0B20] transition-colors mt-1">
                  Data Siswa
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('data-guru')}
                className="group rounded-xl bg-white border border-zinc-200/80 hover:border-red-200 hover:shadow-[0_10px_24px_-14px_rgba(205,11,32,0.28)] p-3.5 text-left transition-all cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-red-50 text-[#CD0B20] group-hover:bg-[#CD0B20] group-hover:text-white flex items-center justify-center transition-colors">
                  <UserCheck className="w-4 h-4" aria-hidden="true" />
                </div>
                <p className="font-display text-xl font-extrabold text-zinc-950 tabular-nums mt-3 leading-none">
                  {(dataGuruList || []).length}
                </p>
                <p className="text-xs font-semibold text-zinc-500 group-hover:text-[#CD0B20] transition-colors mt-1">
                  Guru &amp; TPA
                </p>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('sertifikat-guru-tpa')}
              className="group w-full px-3.5 py-3 rounded-xl bg-white border border-zinc-200/80 hover:border-red-200 hover:bg-rose-50/40 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-900 group-hover:text-[#CD0B20] transition-colors truncate">
                    Sertifikat Guru &amp; TPA
                  </p>
                  <p className="text-[11px] text-zinc-500 truncate">
                    {sertifikatList.length} dokumen tercatat
                  </p>
                </div>
              </div>
              {actionQueues.pendingSertifikat > 0 ? (
                <span className="px-2 py-0.5 rounded-full bg-[#CD0B20] text-white font-mono text-[11px] font-bold tabular-nums shrink-0">
                  {actionQueues.pendingSertifikat} baru
                </span>
              ) : (
                <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#CD0B20] shrink-0 transition-colors" aria-hidden="true" />
              )}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
