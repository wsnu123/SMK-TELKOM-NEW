import { useMemo } from 'react';
import { ArrowRight, Plus } from 'lucide-react';

function getStatusPillClass(status) {
  const st = String(status || '').toLowerCase();
  if (st.includes('setuju') || st.includes('selesai') || st.includes('terkirim') || st.includes('disposisi')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (st.includes('tolak')) {
    return 'bg-red-50 text-[#CD0B20] border-red-200';
  }
  return 'bg-amber-50 text-amber-800 border-amber-200';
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
  dashboardBookTab,
  setDashboardBookTab,
  suratMasukList = [],
  suratKeluarList = [],
  pengantarLombaList = [],
  dispenSiswaList = [],
  guestTickets = [],
  sertifikatList = [],
  rekapArsipList = [],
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

    if (pendingKeluar > 0) items.push({ id: 'agenda-keluar', label: 'Surat Keluar', count: pendingKeluar });
    if (pendingPermintaan > 0) items.push({ id: 'permintaan-surat', label: 'Permintaan Surat', count: pendingPermintaan });
    if (pendingMasuk > 0) items.push({ id: 'agenda-masuk', label: 'Surat Masuk', count: pendingMasuk });
    if (pendingSertifikat > 0) items.push({ id: 'sertifikat-guru-tpa', label: 'Sertifikat', count: pendingSertifikat });

    return {
      items,
      total: items.reduce((acc, i) => acc + i.count, 0),
      pendingPermintaan,
    };
  }, [suratKeluarList, pengantarLombaList, dispenSiswaList, permintaanItems, pureSuratMasuk, sertifikatList]);

  const activeRekapCount = useMemo(() => {
    const activeArsip = (rekapArsipList || []).filter((r) => r?.deleted_from_rekap !== true);
    return Math.max(activeArsip.length, combinedSuratKeluar.length + pureSuratMasuk.length + permintaanItems.length);
  }, [rekapArsipList, combinedSuratKeluar.length, pureSuratMasuk.length, permintaanItems.length]);

  const activeTab =
    dashboardBookTab === 'masuk' || dashboardBookTab === 'permintaan' ? dashboardBookTab : 'keluar';

  const recentFeed = useMemo(() => {
    if (activeTab === 'masuk') {
      return pureSuratMasuk.slice(0, 8).map((item) => ({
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
      return permintaanItems.slice(0, 8).map((item) => ({
        ...item,
        targetView: 'permintaan-surat',
      }));
    }
    return combinedSuratKeluar.slice(0, 8).map((item) => ({
      ...item,
      targetView: 'agenda-keluar',
    }));
  }, [activeTab, pureSuratMasuk, permintaanItems, combinedSuratKeluar]);

  return (
    <div className="space-y-6">
      {/* 1. Header Sambutan Bersih & Tombol Aksi */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
            Halo, {user?.nama}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {user?.jabatan || user?.role || 'Petugas Administrasi'} · {stats.currentMonthLabel}
          </p>
        </div>

        {canManageCrud && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAdd('masuk')}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-sm font-semibold text-zinc-800 bg-white border border-zinc-300 hover:border-[#CD0B20] hover:text-[#CD0B20] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Surat Masuk</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdd('keluar')}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Catat Surat Keluar</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. Satu Baris Antrean Penting (Hanya Tampil Jika Ada yang Menunggu) */}
      {actionQueues.total > 0 && (
        <div className="bg-white border border-zinc-200 border-l-4 border-l-[#CD0B20] rounded-xl px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-zinc-700">
            Ada <strong className="font-bold text-zinc-950 tabular-nums">{actionQueues.total} item</strong> menunggu pemeriksaan Anda:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {actionQueues.items.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => onNavigate(q.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-50 hover:bg-[#CD0B20] text-[#CD0B20] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span className="font-mono font-bold tabular-nums">{q.count}</span>
                <span>{q.label}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 3. Ringkasan 4 Angka Utama — Satu Kontainer Putih Bersih & Lapang */}
      <section
        aria-label="Ringkasan Persuratan"
        className="bg-white rounded-2xl border border-zinc-200/90 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/80 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => onOpenBookUnit('agenda-keluar', 'ALL')}
          className="group p-5 sm:p-6 text-left hover:bg-red-50/30 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-zinc-500 group-hover:text-[#CD0B20] transition-colors">
            Surat Keluar
          </p>
          <p className="font-display text-3xl sm:text-4xl font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {loading ? '—' : combinedSuratKeluar.length}
          </p>
          <p className="text-xs text-zinc-500 mt-2 tabular-nums">
            Tugas {suratKeluarList.length} · Lomba {pengantarLombaList.length} · Dispen {dispenSiswaList.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('permintaan-surat')}
          className="group p-5 sm:p-6 text-left hover:bg-red-50/30 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-zinc-500 group-hover:text-[#CD0B20] transition-colors">
            Permintaan Surat
          </p>
          <p className="font-display text-3xl sm:text-4xl font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {loading ? '—' : permintaanItems.length}
          </p>
          <p className="text-xs text-zinc-500 mt-2">
            {actionQueues.pendingPermintaan > 0 ? (
              <span className="font-semibold text-[#CD0B20]">{actionQueues.pendingPermintaan} menunggu diproses</span>
            ) : (
              'Siswa, Alumni & Mahasiswa'
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenBookUnit('agenda-masuk', 'ALL')}
          className="group p-5 sm:p-6 text-left hover:bg-red-50/30 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-zinc-500 group-hover:text-[#CD0B20] transition-colors">
            Surat Masuk
          </p>
          <p className="font-display text-3xl sm:text-4xl font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {loading ? '—' : pureSuratMasuk.length}
          </p>
          <p className="text-xs text-zinc-500 mt-2 tabular-nums">
            {stats.masukBulanIni} surat bulan ini
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rekapitulasi')}
          className="group p-5 sm:p-6 text-left hover:bg-red-50/30 transition-colors cursor-pointer"
        >
          <p className="text-xs font-semibold text-zinc-500 group-hover:text-[#CD0B20] transition-colors">
            Arsip Rekapitulasi
          </p>
          <p className="font-display text-3xl sm:text-4xl font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {loading ? '—' : activeRekapCount}
          </p>
          <p className="text-xs text-zinc-500 mt-2">
            Seluruh arsip tersimpan
          </p>
        </button>
      </section>

      {/* 4. Daftar Surat Terbaru — Satu Fokus Utama, Lega & Gampang Dibaca */}
      <section
        aria-label="Daftar Surat Terbaru"
        className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden"
      >
        <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6">
            <h2 className="font-display text-base font-bold text-zinc-950">
              Surat Terbaru
            </h2>

            <div role="tablist" aria-label="Kategori surat terbaru" className="inline-flex items-center gap-5 text-sm">
              {[
                { id: 'keluar', label: 'Surat Keluar', count: combinedSuratKeluar.length },
                { id: 'permintaan', label: 'Permintaan Surat', count: permintaanItems.length },
                { id: 'masuk', label: 'Surat Masuk', count: pureSuratMasuk.length },
              ].map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setDashboardBookTab(tab.id)}
                    className={`pb-2 -mb-3 border-b-2 transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                      selected
                        ? 'border-[#CD0B20] text-[#CD0B20] font-semibold'
                        : 'border-transparent text-zinc-500 hover:text-zinc-900 font-medium'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono text-xs tabular-nums opacity-75">{tab.count}</span>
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
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#CD0B20] hover:underline whitespace-nowrap cursor-pointer"
          >
            <span>Lihat semua</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentFeed.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-1">
            <p className="text-sm font-semibold text-zinc-800">
              Belum ada {activeTab === 'masuk' ? 'surat masuk' : activeTab === 'permintaan' ? 'permintaan surat' : 'surat keluar'}
            </p>
            <p className="text-xs text-zinc-500">
              Data surat yang masuk atau dibuat akan otomatis tampil di sini.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {recentFeed.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => onNavigate(item.targetView)}
                  className="w-full px-5 sm:px-6 py-4 text-left hover:bg-zinc-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-zinc-950 leading-snug line-clamp-1">
                      {item.perihal}
                    </p>
                    <p className="text-xs text-zinc-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-[#CD0B20]">{item.typeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-zinc-700">{item.pihak}</span>
                      <span aria-hidden="true">·</span>
                      {item.nomor ? (
                        <span className="font-mono text-zinc-700">{item.nomor}</span>
                      ) : (
                        <span className="italic text-zinc-400">Belum bernomor</span>
                      )}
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
                    className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-center ${getStatusPillClass(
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

        <div className="px-5 sm:px-6 py-3 bg-zinc-50/70 border-t border-zinc-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <span>Nomor otomatis berikutnya</span>
          <span className="font-mono font-semibold text-zinc-800">
            {activeTab === 'masuk' ? nextAutoNomorMasuk : nextAutoNomorKeluar}
          </span>
        </div>
      </section>
    </div>
  );
}
