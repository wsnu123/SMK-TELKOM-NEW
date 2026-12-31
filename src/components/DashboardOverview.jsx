import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  Database,
  FileText,
  GraduationCap,
  Inbox,
  Layers,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { fetchStorageUsageStats } from '../services/apiClient';

import heroExecutiveBgImg from '../assets/images/telkom_hero_executive_red_1796653532446.jpg';

const HERO_EXECUTIVE_BG_IMG = heroExecutiveBgImg;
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

function formatWhatsAppHref(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length < 8) return null;
  if (digits.startsWith('0')) return `https://wa.me/62${digits.slice(1)}`;
  if (digits.startsWith('62')) return `https://wa.me/${digits}`;
  return `https://wa.me/${digits}`;
}

function getGuestCategoryMeta(kategori) {
  if (kategori === 'siswa-alumni') {
    return {
      id: 'siswa-alumni',
      label: 'Siswa & Alumni',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200/80',
    };
  }
  if (kategori === 'mahasiswa') {
    return {
      id: 'mahasiswa',
      label: 'Mahasiswa',
      badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    };
  }
  return {
    id: 'tamu',
    label: 'Tamu Umum',
    badgeClass: 'bg-red-50 text-[#CD0B20] border-red-200/80',
  };
}

export default function DashboardOverview({
  user,
  loading,
  stats,
  canManageCrud,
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
  nextAutoNomorKeluar,
  formatTanggalIndo,
  onOpenAdd,
  onNavigate,
  onOpenBookUnit,
  onCreateGuestLog,
  onDeleteGuestTicket,
}) {
  const [guestCategoryFilter, setGuestCategoryFilter] = useState('all');
  const [guestSearch, setGuestSearch] = useState('');
  const [showAddGuestForm, setShowAddGuestForm] = useState(false);
  const [savingGuest, setSavingGuest] = useState(false);
  const [guestForm, setGuestForm] = useState({
    nama_pengirim: '',
    kontak: '',
    instansi: '',
    kategori_pemohon: 'tamu',
    perihal: '',
  });
  const [guestFormError, setGuestFormError] = useState('');
  const [storageStats, setStorageStats] = useState(null);
  const [loadingStorageStats, setLoadingStorageStats] = useState(false);

  const loadStorageStats = useCallback(async () => {
    if (!canManageCrud) return;
    setLoadingStorageStats(true);
    try {
      const data = await fetchStorageUsageStats();
      if (data && typeof data === 'object') setStorageStats(data);
    } catch {
      // Abaikan jika offline / bukan admin
    } finally {
      setLoadingStorageStats(false);
    }
  }, [canManageCrud]);

  useEffect(() => {
    if (!canManageCrud) return;
    const timer = window.setTimeout(() => {
      loadStorageStats();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [canManageCrud, loadStorageStats]);

  const formatBytesCompact = (bytes) => {
    const n = Number(bytes || 0);
    if (n >= 1024 * 1024 * 1024) return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
    if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${n} B`;
  };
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
      (s) => !s.status_verifikasi || s.status_verifikasi === 'Menunggu Verifikasi' || s.status_verifikasi === 'Menunggu'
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
    return (dataSiswaList || []).reduce(
      (acc, r) =>
        acc +
        Number(
          r?.total_siswa ??
            r?.total ??
            (Number(r?.jumlah_l || 0) + Number(r?.jumlah_p || 0))
        ),
      0
    );
  }, [dataSiswaIndividuList, dataSiswaList]);

  // Ringkasan semua tamu eksternal (Tamu Umum, Siswa & Alumni, Mahasiswa) beserta no. HP & keperluan
  const allGuestEntries = useMemo(() => {
    return (guestTickets || [])
      .filter((t) => t && t.kategori_pemohon !== 'guru')
      .map((t) => {
        const catMeta = getGuestCategoryMeta(t.kategori_pemohon);
        const rawDate = t.created_at ? String(t.created_at).slice(0, 10) : '';
        const phoneText = String(t.kontak || '').trim();
        return {
          key: `guest-${t.id || t.kode_tiket}`,
          id: t.id || t.kode_tiket,
          raw: t,
          nama: String(t.nama_pengirim || 'Tamu').trim(),
          instansi: String(t.instansi || '').trim(),
          kontak: phoneText,
          waHref: formatWhatsAppHref(phoneText),
          kategori: catMeta.id,
          kategoriLabel: catMeta.label,
          kategoriClass: catMeta.badgeClass,
          jenisLayanan: String(t.jenis_layanan || 'Kunjungan Tamu').trim(),
          keperluan: String(t.perihal || t.jenis_layanan || '-').trim(),
          tanggal: rawDate,
          status: t.status_tiket || 'Diajukan',
          kodeTiket: t.kode_tiket || '',
          isPermintaanSurat:
            t.kategori_pemohon === 'siswa-alumni' || t.kategori_pemohon === 'mahasiswa',
          sortTs: getSortTimestamp(t),
        };
      })
      .sort((a, b) => b.sortTs - a.sortTs);
  }, [guestTickets]);

  const guestCategoryCounts = useMemo(() => {
    let tamu = 0;
    let siswaAlumni = 0;
    let mahasiswa = 0;
    let todayCount = 0;
    const todayStr = new Date().toISOString().slice(0, 10);
    for (const item of allGuestEntries) {
      if (item.kategori === 'siswa-alumni') siswaAlumni += 1;
      else if (item.kategori === 'mahasiswa') mahasiswa += 1;
      else tamu += 1;
      if (item.tanggal === todayStr) todayCount += 1;
    }
    return {
      all: allGuestEntries.length,
      tamu,
      siswaAlumni,
      mahasiswa,
      todayCount,
    };
  }, [allGuestEntries]);

  const filteredGuestEntries = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return allGuestEntries
      .filter((item) => {
        if (guestCategoryFilter !== 'all' && item.kategori !== guestCategoryFilter) {
          return false;
        }
        if (!q) return true;
        return (
          item.nama.toLowerCase().includes(q) ||
          item.kontak.toLowerCase().includes(q) ||
          item.instansi.toLowerCase().includes(q) ||
          item.keperluan.toLowerCase().includes(q) ||
          item.jenisLayanan.toLowerCase().includes(q) ||
          item.kodeTiket.toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [allGuestEntries, guestCategoryFilter, guestSearch]);

  const handleSubmitQuickGuest = async (e) => {
    e.preventDefault();
    if (!onCreateGuestLog) return;
    const nama = guestForm.nama_pengirim.trim();
    const kontak = guestForm.kontak.trim();
    const keperluan = guestForm.perihal.trim();
    if (!nama || !kontak || !keperluan) {
      setGuestFormError('Nama tamu, nomor HP, dan keperluan wajib diisi.');
      return;
    }
    setGuestFormError('');
    setSavingGuest(true);
    try {
      await onCreateGuestLog({
        nama_pengirim: nama,
        kontak,
        instansi: guestForm.instansi.trim() || 'Tamu Umum',
        kategori_pemohon: guestForm.kategori_pemohon || 'tamu',
        perihal: keperluan,
      });
      setGuestForm({
        nama_pengirim: '',
        kontak: '',
        instansi: '',
        kategori_pemohon: 'tamu',
        perihal: '',
      });
      setShowAddGuestForm(false);
    } catch {
      // Toast error sudah ditampilkan oleh Dashboard
    } finally {
      setSavingGuest(false);
    }
  };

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
    <div className="space-y-4 sm:space-y-6">
      {/* 1. Radiant Telkom Red Architectural Hero Banner — Ringkas Ala App Header di Mobile */}
      <section
        aria-label="Sambutan Administrasi Persuratan"
        className="telkom-sheen animate-card-reveal relative rounded-[22px] sm:rounded-[28px] overflow-hidden bg-[#CD0B20] text-white shadow-[0_20px_48px_-20px_rgba(160,8,24,0.52)]"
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

        <div className="relative z-10 px-4 py-5 sm:px-8 sm:py-8 lg:px-10 lg:py-9 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-7">
          <div className="space-y-3 sm:space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-md text-[10.5px] sm:text-[11px] font-semibold tracking-wide text-white/95">
              <span className="w-2 h-2 rounded-full bg-[#FFE082] shadow-[0_0_8px_#FFE082]" aria-hidden="true" />
              <span>Tata Usaha Digital · {stats.currentMonthLabel}</span>
            </div>

            <div>
              <h1 className="font-display text-xl sm:text-[34px] font-extrabold tracking-tight leading-[1.15] drop-shadow-[0_4px_20px_rgba(90,0,10,0.3)]">
                <span className="text-white">Halo, </span>
                <span className="bg-gradient-to-r from-[#FFF3C4] via-[#FFE082] to-[#FFD25A] bg-clip-text text-transparent">
                  {user?.nama}
                </span>
              </h1>
              <p className="text-xs sm:text-[15px] text-white/90 mt-1.5 sm:mt-2 leading-relaxed max-w-xl">
                {user?.jabatan || user?.role || 'Petugas Administrasi'} — pantau surat keluar,
                permintaan layanan siswa &amp; mahasiswa, serta tamu secara tertib.
              </p>
            </div>

            {canManageCrud && (
              <div className="pt-0.5 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAdd('keluar')}
                  className="telkom-sheen group inline-flex items-center justify-between sm:justify-start gap-2 sm:gap-3 h-10 sm:h-11 pl-3.5 pr-1.5 sm:pl-5 sm:pr-1.5 rounded-full bg-white hover:bg-red-50 text-[#CD0B20] text-xs sm:text-sm font-bold shadow-[0_14px_30px_-8px_rgba(85,0,10,0.45)] active:scale-[0.98] sm:hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
                >
                  <span className="truncate">Surat Keluar</span>
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#CD0B20] group-hover:bg-[#A8091A] text-white flex items-center justify-center transition-transform duration-200 group-hover:rotate-12 shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenAdd('masuk')}
                  className="telkom-sheen inline-flex items-center justify-center gap-1.5 sm:gap-2 h-10 sm:h-11 px-3.5 sm:px-5 rounded-full bg-white/15 hover:bg-white/25 border border-white/45 backdrop-blur-md text-white text-xs sm:text-sm font-semibold active:scale-[0.98] sm:hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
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

      {/* 2. Empat Kartu Ringkasan 2x2 Padat di Mobile (Ala Super-App) + 4 Kolom di Desktop */}
      <section aria-label="Ringkasan Persuratan" className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5">
        {metricCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={card.onClick}
              className={`telkom-glass-card telkom-interactive-card telkom-sheen animate-card-reveal animate-stagger-${index + 1} group relative overflow-hidden rounded-2xl border border-zinc-200/80 p-3.5 sm:p-6 text-left shadow-[0_10px_26px_-18px_rgba(15,23,42,0.14)] hover:shadow-[0_22px_42px_-16px_rgba(205,11,32,0.26)] hover:border-red-200/90 active:scale-[0.98] flex flex-col justify-between cursor-pointer`}
            >
              <CardArcDecoration />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-red-50 to-rose-100/70 border border-red-100 text-[#CD0B20] group-hover:from-[#CD0B20] group-hover:to-[#B5081B] group-hover:text-white group-hover:border-[#CD0B20] group-hover:scale-105 group-hover:-rotate-3 flex items-center justify-center transition-all duration-200 shrink-0 shadow-xs">
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                </span>
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-zinc-50 group-hover:bg-red-50 text-zinc-400 group-hover:text-[#CD0B20] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 flex items-center justify-center transition-all duration-200">
                  <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                </span>
              </div>

              <div className="relative z-10 mt-3 sm:mt-5">
                <p className="text-[11px] sm:text-xs font-semibold text-zinc-500 group-hover:text-[#CD0B20] transition-colors truncate">
                  {card.label}
                </p>
                <p className="font-display text-2xl sm:text-[34px] font-extrabold text-zinc-950 tabular-nums mt-1 sm:mt-1.5 leading-none">
                  {loading ? '—' : card.value}
                </p>
              </div>

              <div className="relative z-10 mt-2.5 sm:mt-4 pt-2 sm:pt-3 border-t border-zinc-100">
                <p
                  className={`text-[10.5px] sm:text-xs truncate tabular-nums ${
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

      {/* 3. Ruang Kerja Utama — 12 Kolom Seimbang (8 Ringkasan Tamu + 4 Antrean & Direktori) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Kiri (8 Kolom): Ringkasan Tamu (Nama, No. HP, Keperluan / Ringkasan) */}
        <section
          aria-label="Ringkasan Tamu"
          className="lg:col-span-8 telkom-glass-card animate-card-reveal animate-stagger-3 rounded-2xl border border-zinc-200/80 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.14)] overflow-hidden"
        >
          <div className="px-5 sm:px-6 py-4 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#CD0B20] ring-4 ring-red-50" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-base font-bold text-zinc-950 leading-tight">
                    Ringkasan Tamu
                  </h2>
                  <p className="text-[11px] text-zinc-500">
                    Nama, nomor HP/WA, dan keperluan tamu terbaru
                  </p>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Filter kategori tamu"
                className="flex items-center p-1 rounded-full bg-zinc-100/90 border border-zinc-200/60 overflow-x-auto no-scrollbar max-w-full"
              >
                {[
                  { id: 'all', label: 'Semua', count: guestCategoryCounts.all },
                  { id: 'tamu', label: 'Tamu', count: guestCategoryCounts.tamu },
                  { id: 'siswa-alumni', label: 'Siswa/Alumni', count: guestCategoryCounts.siswaAlumni },
                  { id: 'mahasiswa', label: 'Mahasiswa', count: guestCategoryCounts.mahasiswa },
                ].map((tab) => {
                  const selected = guestCategoryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setGuestCategoryFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-full text-xs transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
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

            <div className="flex items-center gap-2.5">
              {canManageCrud && onCreateGuestLog && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAddGuestForm((prev) => !prev);
                    setGuestFormError('');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    showAddGuestForm
                      ? 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      : 'bg-[#CD0B20] text-white hover:bg-[#A8091A] shadow-xs'
                  }`}
                >
                  {showAddGuestForm ? (
                    <>
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tutup</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Catat Tamu</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate('permintaan-surat')}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#CD0B20] hover:text-[#A8091A] whitespace-nowrap cursor-pointer"
              >
                <span>Lihat semua</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Form Cepat Catat Tamu Langsung (Walk-in) */}
          {showAddGuestForm && canManageCrud && onCreateGuestLog && (
            <form
              onSubmit={handleSubmitQuickGuest}
              className="px-5 sm:px-6 py-4 bg-rose-50/45 border-b border-red-100 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-zinc-900">
                  Catat Ringkasan Tamu Baru
                </p>
                <span className="text-[11px] text-zinc-500">
                  Tersimpan otomatis ke database cloud
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                    Nama Tamu <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={guestForm.nama_pengirim}
                    onChange={(e) =>
                      setGuestForm((prev) => ({ ...prev, nama_pengirim: e.target.value }))
                    }
                    placeholder="Nama lengkap tamu"
                    className="w-full h-9 px-3 rounded-xl bg-white border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                    Nomor HP / WA <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={guestForm.kontak}
                    onChange={(e) =>
                      setGuestForm((prev) => ({ ...prev, kontak: e.target.value }))
                    }
                    placeholder="Contoh: 081234567890"
                    className="w-full h-9 px-3 rounded-xl bg-white border border-zinc-200 text-xs font-mono text-zinc-900 placeholder:text-zinc-400 placeholder:font-sans focus:outline-none focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                    Instansi / Asal (Opsional)
                  </label>
                  <input
                    type="text"
                    value={guestForm.instansi}
                    onChange={(e) =>
                      setGuestForm((prev) => ({ ...prev, instansi: e.target.value }))
                    }
                    placeholder="Orang Tua Siswa / Instansi / Kampus"
                    className="w-full h-9 px-3 rounded-xl bg-white border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                    Kategori Tamu
                  </label>
                  <select
                    value={guestForm.kategori_pemohon}
                    onChange={(e) =>
                      setGuestForm((prev) => ({ ...prev, kategori_pemohon: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-xl bg-white border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100"
                  >
                    <option value="tamu">Tamu Umum / Instansi</option>
                    <option value="siswa-alumni">Siswa &amp; Alumni</option>
                    <option value="mahasiswa">Mahasiswa</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                    Keperluan / Ringkasan <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={guestForm.perihal}
                    onChange={(e) =>
                      setGuestForm((prev) => ({ ...prev, perihal: e.target.value }))
                    }
                    placeholder="Contoh: Legalisir ijazah, koordinasi kunjungan industri, bertemu Waka Humas..."
                    className="w-full h-9 px-3 rounded-xl bg-white border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100"
                  />
                </div>
              </div>

              {guestFormError && (
                <p className="text-xs font-semibold text-[#CD0B20]">{guestFormError}</p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddGuestForm(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-zinc-200 bg-white text-xs font-semibold text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingGuest}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#CD0B20] hover:bg-[#A8091A] disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  {savingGuest ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Tamu</span>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Pencarian Ringkas Tamu */}
          {allGuestEntries.length > 0 && (
            <div className="px-5 sm:px-6 py-2.5 border-b border-zinc-100 bg-zinc-50/40">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={guestSearch}
                  onChange={(e) => setGuestSearch(e.target.value)}
                  placeholder="Cari nama tamu, nomor HP, instansi, atau keperluan..."
                  aria-label="Cari ringkasan tamu"
                  className="w-full h-8 pl-8 pr-3 rounded-xl bg-white border border-zinc-200/90 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100"
                />
              </div>
            </div>
          )}

          {filteredGuestEntries.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-2.5">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-red-50 border border-red-100 text-[#CD0B20] flex items-center justify-center">
                <Users className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-zinc-900">
                {allGuestEntries.length === 0
                  ? 'Belum ada data tamu tercatat'
                  : 'Tidak ada tamu yang cocok dengan pencarian'}
              </p>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto leading-relaxed">
                {allGuestEntries.length === 0
                  ? 'Tamu yang mengisi Portal Layanan Tamu atau dicatat langsung oleh admin (nama, no. HP, dan keperluan) akan langsung tampil rapi di sini.'
                  : 'Coba ubah kata kunci pencarian atau pilih tab kategori "Semua".'}
              </p>
              {allGuestEntries.length === 0 && canManageCrud && onCreateGuestLog && !showAddGuestForm && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddGuestForm(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#CD0B20] hover:bg-[#A8091A] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Catat Tamu Pertama</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Tabel Desktop: Nama, Nomor HP/WA, Keperluan / Ringkasan */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-100 bg-zinc-50/70 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      <th className="py-2.5 pl-6 pr-3 w-[28%]">Nama Tamu</th>
                      <th className="py-2.5 px-3 w-[23%]">Nomor HP / WA</th>
                      <th className="py-2.5 px-3">Keperluan / Ringkasan</th>
                      <th className="py-2.5 pl-3 pr-6 text-right w-[110px]">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredGuestEntries.map((item) => (
                      <tr
                        key={item.key}
                        className="group hover:bg-rose-50/35 transition-colors align-top"
                      >
                        <td className="py-3.5 pl-6 pr-3">
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-zinc-950 leading-snug">
                              {item.nama}
                            </p>
                            {item.instansi && (
                              <p className="text-[11px] text-zinc-500 leading-snug line-clamp-1">
                                {item.instansi}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${item.kategoriClass}`}
                              >
                                {item.kategoriLabel}
                              </span>
                              {item.tanggal && (
                                <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                                  {formatTanggalIndo(item.tanggal)}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="space-y-1.5">
                            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-zinc-800">
                              <Phone className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
                              <span className="break-all">{item.kontak || '-'}</span>
                            </div>
                            {item.waHref && (
                              <div>
                                <a
                                  href={item.waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold transition-colors"
                                >
                                  <MessageCircle className="w-3 h-3" aria-hidden="true" />
                                  <span>Chat WA</span>
                                </a>
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="space-y-1">
                            {item.jenisLayanan && item.jenisLayanan !== 'Buku Tamu' && (
                              <p className="text-[11px] font-bold text-[#CD0B20]">
                                {item.jenisLayanan}
                              </p>
                            )}
                            <p className="text-xs text-zinc-700 leading-relaxed line-clamp-2">
                              {item.keperluan}
                            </p>
                          </div>
                        </td>

                        <td className="py-3.5 pl-3 pr-6 text-right">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${getStatusPillClass(
                                item.status
                              )}`}
                            >
                              {item.status}
                            </span>

                            <div className="inline-flex items-center gap-1">
                              {item.isPermintaanSurat && (
                                <button
                                  type="button"
                                  onClick={() => onNavigate('permintaan-surat')}
                                  title="Buka di Permintaan Surat"
                                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-600 hover:text-[#CD0B20] hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  Proses
                                </button>
                              )}
                              {canManageCrud && onDeleteGuestTicket && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteGuestTicket(item.raw)}
                                  title={`Hapus data tamu ${item.nama}`}
                                  aria-label={`Hapus data tamu ${item.nama}`}
                                  className="w-7 h-7 rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Kartu Mobile: Nama, Nomor HP/WA, Keperluan / Ringkasan */}
              <ul className="sm:hidden divide-y divide-zinc-100">
                {filteredGuestEntries.map((item) => (
                  <li key={item.key} className="px-5 py-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-zinc-950 truncate">{item.nama}</p>
                        {item.instansi && (
                          <p className="text-xs text-zinc-500 truncate">{item.instansi}</p>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 ${getStatusPillClass(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-zinc-800 bg-zinc-100 px-2 py-0.5 rounded-md">
                        <Phone className="w-3 h-3 text-zinc-500" aria-hidden="true" />
                        {item.kontak || '-'}
                      </span>
                      {item.waHref && (
                        <a
                          href={item.waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-bold"
                        >
                          <MessageCircle className="w-3 h-3" aria-hidden="true" />
                          <span>WA</span>
                        </a>
                      )}
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${item.kategoriClass}`}
                      >
                        {item.kategoriLabel}
                      </span>
                    </div>

                    <div className="text-xs text-zinc-700 leading-relaxed">
                      {item.jenisLayanan && item.jenisLayanan !== 'Buku Tamu' && (
                        <span className="font-bold text-[#CD0B20] mr-1.5">
                          {item.jenisLayanan}:
                        </span>
                      )}
                      <span>{item.keperluan}</span>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[11px] text-zinc-400">
                      <span className="font-mono tabular-nums">
                        {item.tanggal ? formatTanggalIndo(item.tanggal) : ''}
                      </span>
                      <div className="flex items-center gap-2">
                        {item.isPermintaanSurat && (
                          <button
                            type="button"
                            onClick={() => onNavigate('permintaan-surat')}
                            className="font-bold text-[#CD0B20]"
                          >
                            Proses →
                          </button>
                        )}
                        {canManageCrud && onDeleteGuestTicket && (
                          <button
                            type="button"
                            onClick={() => onDeleteGuestTicket(item.raw)}
                            aria-label={`Hapus data tamu ${item.nama}`}
                            className="text-zinc-400 hover:text-[#CD0B20]"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="px-5 sm:px-6 py-3 bg-gradient-to-r from-zinc-50 via-white to-rose-50/40 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-500 font-medium tabular-nums">
              Menampilkan <strong className="text-zinc-800">{filteredGuestEntries.length}</strong> dari{' '}
              <strong className="text-zinc-800">{allGuestEntries.length}</strong> tamu · Hari ini:{' '}
              <strong className="text-[#CD0B20]">{guestCategoryCounts.todayCount}</strong>
            </span>
            <span className="font-mono font-bold text-zinc-700 bg-white border border-zinc-200/80 px-2.5 py-1 rounded-lg text-[11px]">
              Next: {nextAutoNomorKeluar || 'SMKTEL.001'}
            </span>
          </div>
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

            {/* Monitor Kapasitas Database & Lampiran (Khusus Admin) */}
            {canManageCrud && (
              <div className="rounded-xl bg-white border border-zinc-200/90 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0">
                      <Database className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <p className="text-xs font-bold text-zinc-900 truncate">Kapasitas Database</p>
                      <p className="text-[10px] text-zinc-500 truncate">
                        {storageStats?.backend === 'postgres'
                          ? 'Neon Postgres Cloud'
                          : storageStats?.backend === 'redis'
                          ? 'Upstash Redis Cloud'
                          : storageStats?.backend === 'blob'
                          ? 'Vercel Blob'
                          : 'Penyimpanan Lokal'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={loadStorageStats}
                    disabled={loadingStorageStats}
                    title="Segarkan kapasitas database"
                    aria-label="Segarkan kapasitas database"
                    className="w-7 h-7 rounded-lg border border-zinc-200 text-zinc-500 hover:text-[#CD0B20] hover:border-red-200 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${loadingStorageStats ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {storageStats ? (
                  (() => {
                    const pct = Math.min(
                      100,
                      Math.max(
                        0.2,
                        (Number(storageStats.totalBytes || 0) /
                          Math.max(1, Number(storageStats.quotaBytes || 1))) *
                          100
                      )
                    );
                    const barColor =
                      pct >= 85
                        ? 'bg-[#CD0B20]'
                        : pct >= 65
                        ? 'bg-amber-500'
                        : 'bg-emerald-500';
                    return (
                      <div className="space-y-2">
                        <div className="flex items-baseline justify-between text-[11px]">
                          <span className="font-mono font-bold text-zinc-900 tabular-nums">
                            {formatBytesCompact(storageStats.totalBytes)}
                          </span>
                          <span className="font-mono text-zinc-500 tabular-nums">
                            dari {formatBytesCompact(storageStats.quotaBytes)} ({pct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                            style={{ width: `${Math.max(2, pct)}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                          <div className="px-2 py-1.5 rounded-lg bg-zinc-50 border border-zinc-100">
                            <p className="text-zinc-500">Data Surat &amp; Induk</p>
                            <p className="font-mono font-bold text-zinc-900 mt-0.5">
                              {formatBytesCompact(storageStats.collectionsBytes)}
                            </p>
                          </div>
                          <div className="px-2 py-1.5 rounded-lg bg-zinc-50 border border-zinc-100">
                            <p className="text-zinc-500">Lampiran ({storageStats.uploadCount})</p>
                            <p className="font-mono font-bold text-zinc-900 mt-0.5">
                              {formatBytesCompact(storageStats.uploadsBytes)}
                            </p>
                          </div>
                        </div>
                        <p className="text-[10px] text-emerald-700 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Auto-kompres foto upload aktif (hemat hingga 90%)</span>
                        </p>
                      </div>
                    );
                  })()
                ) : (
                  <p className="text-[11px] text-zinc-400">Memuat pemakaian penyimpanan...</p>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
