import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  FileCheck2,
  Inbox,
  Loader2,
  Paperclip,
  Plus,
  Printer,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  formatPejabatPenerimaLabel,
  getDisposisiUnitsForUser,
  getPejabatPenerimaByUnit,
  isDisposisiReceiver,
  isKepalaTuAccount,
  isSuratMasukForWaka,
  SIFAT_SURAT_OPTIONS,
  UNIT_OPTIONS,
} from '../firebase';
import { getSifatBadgeClass } from './DisposisiView';
import InstruksiMemoryInput, { saveInstruksiToHistory } from './InstruksiMemoryInput';

function formatTanggalIndo(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [year, month, day] = isoDate.split('-');
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${day} ${bulan[Number(month) - 1] || month} ${year}`;
}

function getDefaultDeadline() {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function StafUnitInboxView({
  user,
  disposisiList = [],
  suratMasukList = [],
  guruList = [],
  pegawaiList = [],
  loading = false,
  onUpdateDisposisiStatus,
  onAssignDisposisi,
  onSubmitMultiDisposisi,
  onPreviewAttachment,
  onPrintDisposisi,
}) {
  const isReceiver = isDisposisiReceiver(user);
  const isKepalaTU = isKepalaTuAccount(user);
  const receiverUnits = useMemo(() => getDisposisiUnitsForUser(user), [user]);

  const [receiverTab, setReceiverTab] = useState('masuk'); // 'masuk' | 'disposisi'
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Modal Penunjukan Guru / Karyawan (khusus Waka & Kepala TU)
  const [assignModalItem, setAssignModalItem] = useState(null);
  const [selectedStaff, setSelectedStaff] = useState([]);
  const [staffSearch, setStaffSearch] = useState('');
  const [customStaffName, setCustomStaffName] = useState('');
  const [catatanWaka, setCatatanWaka] = useState('');
  const [assignError, setAssignError] = useState('');
  const [isSavingAssign, setIsSavingAssign] = useState(false);

  // Modal ACC & Beri Disposisi Surat Masuk (untuk Waka & POH KS)
  const [selectedSuratMasuk, setSelectedSuratMasuk] = useState(null);
  const [dispUnits, setDispUnits] = useState([]);
  const [dispRoleLabel, setDispRoleLabel] = useState('');
  const [dispInstruksi, setDispInstruksi] = useState('');
  const [dispSifat, setDispSifat] = useState('Penting');
  const [dispTenggat, setDispTenggat] = useState(getDefaultDeadline());
  const [dispError, setDispError] = useState('');
  const [isSavingDisp, setIsSavingDisp] = useState(false);

  const suratMasukById = useMemo(() => {
    const map = new Map();
    suratMasukList.forEach((s) => {
      if (s?.id) map.set(s.id, s);
    });
    return map;
  }, [suratMasukList]);

  const selectableStaffDirectory = useMemo(() => {
    const byKey = new Map();
    const skipNips = new Set(['wisnu', '123456', '07790022']);

    const upsert = (entry) => {
      const nama = String(entry?.nama || '').trim();
      const nip = String(entry?.nip || '').trim();
      if (!nama) return;
      if (nip && skipNips.has(nip.toLowerCase())) return;
      const key = nip ? `nip:${nip.toLowerCase()}` : `name:${nama.toLowerCase()}`;
      if (!byKey.has(key)) {
        byKey.set(key, {
          nip: nip || '',
          nama,
          info: entry.info || '',
          unit: entry.unit || '',
        });
      } else {
        const existing = byKey.get(key);
        byKey.set(key, {
          ...existing,
          info: existing.info || entry.info || '',
          unit: existing.unit || entry.unit || '',
        });
      }
    };

    guruList.forEach((g) => {
      upsert({
        nip: g.nip,
        nama: g.nama,
        info: g.mapel || g.tugas_tambahan || 'Guru / TPA',
        unit: g.unit || '',
      });
    });

    pegawaiList.forEach((p) => {
      if (p?.aktif === false) return;
      upsert({
        nip: p.nip,
        nama: p.nama,
        info: p.jabatan || p.role || 'Pegawai',
        unit: p.unit || '',
      });
    });

    return Array.from(byKey.values()).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }, [guruList, pegawaiList]);

  const myNipLower = String(user?.nip || '').trim().toLowerCase();
  const myNameLower = String(user?.nama || '').trim().toLowerCase();

  const isAssignedToMe = (disp) => {
    const nips = Array.isArray(disp.ditugaskan_kepada_nips) ? disp.ditugaskan_kepada_nips : [];
    const names = Array.isArray(disp.ditugaskan_kepada_nama) ? disp.ditugaskan_kepada_nama : [];
    const matchNip =
      myNipLower && nips.some((n) => String(n || '').trim().toLowerCase() === myNipLower);
    const matchName =
      myNameLower && names.some((nm) => String(nm || '').trim().toLowerCase() === myNameLower);
    return Boolean(matchNip || matchName);
  };

  const assignedToMeList = useMemo(
    () => disposisiList.filter((d) => isAssignedToMe(d)),
    [disposisiList, myNipLower, myNameLower]
  );

  const unitScopedList = useMemo(() => {
    if (isReceiver) {
      return disposisiList.filter((d) => receiverUnits.includes(d.tujuan_unit) || isAssignedToMe(d));
    }
    return assignedToMeList;
  }, [disposisiList, isReceiver, receiverUnits, assignedToMeList]);

  const activeSourceList = useMemo(() => {
    if (isReceiver) return unitScopedList;
    return assignedToMeList;
  }, [isReceiver, assignedToMeList, unitScopedList]);

  const incomingSuratMasukForMe = useMemo(() => {
    if (!isReceiver) return [];
    const priority = { Segera: 0, Rahasia: 1, Penting: 2, Biasa: 3 };
    return suratMasukList
      .filter((s) => isSuratMasukForWaka(s, user))
      .sort((a, b) => {
        const pDiff = (priority[a.sifat_surat] ?? 3) - (priority[b.sifat_surat] ?? 3);
        if (pDiff !== 0) return pDiff;
        return String(b.tgl_surat || '').localeCompare(String(a.tgl_surat || ''));
      });
  }, [isReceiver, suratMasukList, user]);

  const filteredIncomingMasuk = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return incomingSuratMasukForMe;
    return incomingSuratMasukForMe.filter(
      (s) =>
        String(s.nomor_surat || '').toLowerCase().includes(q) ||
        String(s.asal_surat || '').toLowerCase().includes(q) ||
        String(s.perihal || '').toLowerCase().includes(q) ||
        String(s.ditujukan_kepada_utama || '').toLowerCase().includes(q)
    );
  }, [incomingSuratMasukForMe, searchQuery]);

  const stats = useMemo(() => {
    const belumDitugaskan = activeSourceList.filter(
      (d) =>
        (!Array.isArray(d.ditugaskan_kepada_nama) || d.ditugaskan_kepada_nama.length === 0) &&
        d.status_disposisi !== 'Selesai'
    ).length;
    const menunggu = activeSourceList.filter((d) => d.status_disposisi === 'Menunggu').length;
    const diterima = activeSourceList.filter((d) => d.status_disposisi === 'Diterima').length;
    const diproses = activeSourceList.filter((d) => d.status_disposisi === 'Diproses').length;
    const selesai = activeSourceList.filter((d) => d.status_disposisi === 'Selesai').length;
    return {
      total: activeSourceList.length,
      perluAccMasuk: incomingSuratMasukForMe.length,
      belumDitugaskan,
      menunggu,
      diterima,
      diproses,
      selesai,
    };
  }, [activeSourceList, incomingSuratMasukForMe.length]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeSourceList.filter((d) => {
      if (statusFilter === 'BELUM_TUGAS') {
        const hasAssignees =
          Array.isArray(d.ditugaskan_kepada_nama) && d.ditugaskan_kepada_nama.length > 0;
        if (hasAssignees || d.status_disposisi === 'Selesai') return false;
      } else if (statusFilter !== 'ALL' && d.status_disposisi !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const assigneesText = Array.isArray(d.ditugaskan_kepada_nama)
        ? d.ditugaskan_kepada_nama.join(' ').toLowerCase()
        : '';
      return (
        String(d.nomor_surat || '').toLowerCase().includes(q) ||
        String(d.asal_surat || '').toLowerCase().includes(q) ||
        String(d.perihal || '').toLowerCase().includes(q) ||
        String(d.instruksi || '').toLowerCase().includes(q) ||
        String(d.catatan_waka || '').toLowerCase().includes(q) ||
        assigneesText.includes(q)
      );
    });
  }, [activeSourceList, statusFilter, searchQuery]);

  const filteredDirectory = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return selectableStaffDirectory;
    return selectableStaffDirectory.filter(
      (st) =>
        st.nama.toLowerCase().includes(q) ||
        st.nip.toLowerCase().includes(q) ||
        st.info.toLowerCase().includes(q) ||
        st.unit.toLowerCase().includes(q)
    );
  }, [selectableStaffDirectory, staffSearch]);

  const handleStatusChange = async (item, nextStatus) => {
    if (!onUpdateDisposisiStatus || item.status_disposisi === nextStatus) return;
    setBusyId(item.id);
    try {
      await onUpdateDisposisiStatus(item, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  const openAssignModal = (item) => {
    const existingNames = Array.isArray(item.ditugaskan_kepada_nama)
      ? item.ditugaskan_kepada_nama
      : [];
    const existingNips = Array.isArray(item.ditugaskan_kepada_nips)
      ? item.ditugaskan_kepada_nips
      : [];

    const initialSelected = existingNames.map((nama, idx) => {
      const nip = existingNips[idx] || '';
      const matched = selectableStaffDirectory.find(
        (s) =>
          (nip && s.nip.toLowerCase() === String(nip).toLowerCase()) ||
          s.nama.toLowerCase() === String(nama).toLowerCase()
      );
      return matched || { nip, nama, info: 'Guru / Karyawan', unit: '' };
    });

    setAssignModalItem(item);
    setSelectedStaff(initialSelected);
    setStaffSearch('');
    setCustomStaffName('');
    setCatatanWaka(item.catatan_waka || '');
    setAssignError('');
  };

  const isStaffSelected = (candidate) =>
    selectedStaff.some(
      (s) =>
        (candidate.nip && s.nip && s.nip.toLowerCase() === candidate.nip.toLowerCase()) ||
        s.nama.toLowerCase() === candidate.nama.toLowerCase()
    );

  const toggleStaffSelection = (candidate) => {
    setSelectedStaff((prev) => {
      const exists = prev.some(
        (s) =>
          (candidate.nip && s.nip && s.nip.toLowerCase() === candidate.nip.toLowerCase()) ||
          s.nama.toLowerCase() === candidate.nama.toLowerCase()
      );
      if (exists) {
        return prev.filter(
          (s) =>
            !(
              (candidate.nip && s.nip && s.nip.toLowerCase() === candidate.nip.toLowerCase()) ||
              s.nama.toLowerCase() === candidate.nama.toLowerCase()
            )
        );
      }
      return [...prev, candidate];
    });
  };

  const handleAddCustomStaff = () => {
    const clean = customStaffName.trim();
    if (clean.length < 2) return;
    const candidate = { nip: '', nama: clean, info: 'Input Manual', unit: '' };
    if (!isStaffSelected(candidate)) {
      setSelectedStaff((prev) => [...prev, candidate]);
    }
    setCustomStaffName('');
  };

  const handleSaveAssignment = async (e) => {
    e.preventDefault();
    setAssignError('');

    if (selectedStaff.length === 0) {
      setAssignError('Pilih minimal 1 guru atau karyawan yang ditugaskan.');
      return;
    }

    setIsSavingAssign(true);
    try {
      await onAssignDisposisi(assignModalItem, {
        ditugaskan_kepada_nips: selectedStaff.map((s) => s.nip || '').filter(Boolean),
        ditugaskan_kepada_nama: selectedStaff.map((s) => s.nama),
        catatan_waka: catatanWaka.trim(),
      });
      setAssignModalItem(null);
    } catch {
      setAssignError('Gagal menyimpan penugasan guru/karyawan. Silakan coba lagi.');
    } finally {
      setIsSavingAssign(false);
    }
  };

  const pejabatTitle = user?.jabatan || (isKepalaTU ? 'Kepala Tata Usaha' : 'Wakil Kepala Sekolah');

  const openAccDisposisiModal = (surat) => {
    const defaultUnit =
      receiverUnits.length > 0 && UNIT_OPTIONS.includes(receiverUnits[0])
        ? receiverUnits[0]
        : UNIT_OPTIONS.includes(surat.unit_pengirim)
        ? surat.unit_pengirim
        : UNIT_OPTIONS[0];
    setSelectedSuratMasuk(surat);
    setDispUnits([defaultUnit]);
    setDispRoleLabel('POH Kepala Sekolah');
    setDispInstruksi('');
    setDispSifat(surat.sifat_surat || 'Penting');
    setDispTenggat(getDefaultDeadline());
    setDispError('');
  };

  const toggleDispUnit = (unit) => {
    setDispUnits((prev) =>
      prev.includes(unit) ? prev.filter((u) => u !== unit) : [...prev, unit]
    );
  };

  const handleConfirmWakaDisposisi = async (e) => {
    e.preventDefault();
    setDispError('');
    if (!onSubmitMultiDisposisi) return;
    if (dispUnits.length === 0) {
      setDispError('Pilih minimal 1 unit tujuan disposisi.');
      return;
    }
    if (dispInstruksi.trim().length < 3) {
      setDispError('Tuliskan arahan / instruksi disposisi (minimal 3 karakter).');
      return;
    }
    if (!dispTenggat) {
      setDispError('Pilih tenggat waktu tindak lanjut.');
      return;
    }

    setIsSavingDisp(true);
    try {
      await onSubmitMultiDisposisi(selectedSuratMasuk, {
        tujuan_units: dispUnits,
        instruksi: dispInstruksi.trim(),
        sifat_disposisi: dispSifat,
        tenggat_waktu: dispTenggat,
        dari_pimpinan: dispRoleLabel || 'POH Kepala Sekolah',
      });
      saveInstruksiToHistory(dispInstruksi.trim());
      setSelectedSuratMasuk(null);
    } catch {
      setDispError('Gagal menyimpan ACC & disposisi. Silakan coba lagi.');
    } finally {
      setIsSavingDisp(false);
    }
  };

  const showMasukTab = isReceiver && receiverTab === 'masuk';

  return (
    <div className={!isReceiver ? 'space-y-4 lg:space-y-8' : 'space-y-8'}>
      {/* Header Bersih & Lega */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
            {isReceiver ? (
              `ACC & Disposisi ${pejabatTitle}`
            ) : (
              <>
                <span className="lg:hidden">Tugas Masuk</span>
                <span className="hidden lg:inline">Disposisi Saya</span>
              </>
            )}
          </h1>
          <p className={`${!isReceiver ? 'hidden lg:block' : 'block'} text-sm text-zinc-500 mt-1`}>
            {isReceiver
              ? 'ACC & disposisikan surat masuk yang ditujukan kepada Anda/POH, atau tugaskan guru/staf pada disposisi masuk.'
              : 'Daftar disposisi yang ditugaskan khusus kepada Anda.'}
          </p>
        </div>

        {/* Ringkasan Mobile Sederhana untuk Karyawan Biasa */}
        {!isReceiver && (
          <div className="lg:hidden bg-white rounded-2xl border border-zinc-200 grid grid-cols-2 divide-x divide-zinc-200 py-3.5 text-center shadow-xs">
            <div>
              <p className="text-[13px] font-semibold text-zinc-600">Tugas Baru</p>
              <p className="font-display text-[26px] font-bold text-[#CD0B20] tabular-nums leading-tight mt-0.5">
                {loading ? '—' : stats.diterima + stats.menunggu}
              </p>
            </div>
            <div>
              <p className="text-[13px] font-semibold text-zinc-600">Selesai</p>
              <p className="font-display text-[26px] font-bold text-emerald-700 tabular-nums leading-tight mt-0.5">
                {loading ? '—' : stats.selesai}
              </p>
            </div>
          </div>
        )}

        {/* Ringkasan Angka Sederhana Tanpa Kotak Warna-Warni */}
        <div
          className={`${
            !isReceiver ? 'hidden lg:inline-flex' : 'inline-flex'
          } items-center bg-white border border-zinc-200/90 rounded-xl divide-x divide-zinc-200/80 self-start sm:self-auto`}
        >
          {isReceiver && (
            <button
              type="button"
              onClick={() => setReceiverTab('masuk')}
              className="px-4 py-2.5 text-center hover:bg-red-50/40 transition-colors rounded-l-xl"
            >
              <p className="font-display text-lg font-bold text-[#CD0B20] tabular-nums leading-none">
                {loading ? '—' : stats.perluAccMasuk}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1 whitespace-nowrap">Perlu ACC</p>
            </button>
          )}
          {isReceiver && (
            <div className="px-4 py-2.5 text-center">
              <p className="font-display text-lg font-bold text-amber-600 tabular-nums leading-none">
                {loading ? '—' : stats.belumDitugaskan}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1 whitespace-nowrap">Belum Ditugaskan</p>
            </div>
          )}
          <div className="px-4 py-2.5 text-center">
            <p className="font-display text-lg font-bold text-zinc-950 tabular-nums leading-none">
              {loading ? '—' : stats.diterima + stats.menunggu}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">Diterima</p>
          </div>
          <div className="px-4 py-2.5 text-center">
            <p className="font-display text-lg font-bold text-emerald-600 tabular-nums leading-none">
              {loading ? '—' : stats.selesai}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">Selesai</p>
          </div>
        </div>
      </div>

      {/* Banner pengingat bila ada surat masuk menunggu ACC Waka / POH */}
      {isReceiver && stats.perluAccMasuk > 0 && receiverTab !== 'masuk' && (
        <div className="rounded-2xl bg-red-50/80 border border-red-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-800">
            <Inbox className="w-4 h-4 text-[#CD0B20] shrink-0" aria-hidden="true" />
            <span>
              Ada <strong className="text-[#CD0B20]">{stats.perluAccMasuk} surat masuk</strong>{' '}
              yang ditujukan kepada Anda / POH Kepala Sekolah untuk segera di-ACC dan didisposisikan.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setReceiverTab('masuk')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors whitespace-nowrap"
          >
            <span>Lihat &amp; ACC Surat Masuk</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Satu Baris Kontrol: Tab Mode (khusus Receiver) + Filter Status + Pencarian */}
      <div className="border-b border-zinc-200 flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3">
        {isReceiver ? (
          <div
            role="tablist"
            aria-label="Tab Meja Waka"
            className="inline-flex items-center p-1 bg-zinc-200/75 rounded-xl self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={receiverTab === 'masuk'}
              onClick={() => setReceiverTab('masuk')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                receiverTab === 'masuk'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Inbox className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
              <span>Surat Masuk (ACC &amp; Disposisi)</span>
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md ${
                  stats.perluAccMasuk > 0
                    ? 'bg-red-50 text-[#CD0B20] font-bold'
                    : 'bg-zinc-100 text-zinc-500'
                }`}
              >
                {stats.perluAccMasuk}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={receiverTab === 'disposisi'}
              onClick={() => setReceiverTab('disposisi')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                receiverTab === 'disposisi'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5 text-zinc-600" aria-hidden="true" />
              <span>Disposisi Masuk (Tunjuk Pelaksana)</span>
              <span className="font-mono text-[11px] text-zinc-500">{stats.total}</span>
            </button>
          </div>
        ) : (
          <p className="text-sm font-semibold text-zinc-800">
            {`Tugas Khusus Anda (${assignedToMeList.length})`}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {!showMasukTab && (
            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter status disposisi"
                className="appearance-none h-9 pl-3 pr-8 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Status ({stats.total})</option>
                {isReceiver && (
                  <option value="BELUM_TUGAS">Belum Ditugaskan ({stats.belumDitugaskan})</option>
                )}
                <option value="Menunggu">Menunggu</option>
                <option value="Diterima">Diterima</option>
                <option value="Diproses">Diproses</option>
                <option value="Selesai">Selesai</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}

          <div className="relative flex-1 sm:flex-none sm:w-60">
            <Search
              className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari perihal atau nomor surat..."
              className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
            />
          </div>
        </div>
      </div>

      {/* TAB MASUK (KHUSUS WAKA & POH KS): ACC & DISPOSISI SURAT MASUK */}
      {showMasukTab ? (
        loading ? (
          <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
            <span>Memuat surat masuk...</span>
          </div>
        ) : filteredIncomingMasuk.length === 0 ? (
          <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center space-y-2">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="font-display text-base font-bold text-zinc-900">
              Tidak Ada Surat Masuk Menunggu ACC
            </p>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Surat masuk yang dikirim Petugas Administrasi / Admin TU kepada Anda, POH Kepala Sekolah, atau
              Kepala Sekolah &amp; Waka akan tampil di sini untuk Anda ACC dan disposisikan.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5">
            {filteredIncomingMasuk.map((surat) => (
              <article
                key={surat.id}
                className="bg-white rounded-2xl border border-zinc-200/90 hover:border-[#CD0B20]/40 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all overflow-hidden"
              >
                <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${getSifatBadgeClass(
                          surat.sifat_surat || 'Biasa'
                        )}`}
                      >
                        {surat.sifat_surat || 'Biasa'}
                      </span>
                      <span className="font-mono text-xs font-semibold text-zinc-800">
                        {surat.nomor_surat}
                      </span>
                      <span className="text-zinc-300">·</span>
                      <span className="text-xs text-zinc-500">
                        {formatTanggalIndo(surat.tgl_surat)}
                      </span>
                      <span className="text-zinc-300">·</span>
                      <span className="text-[11px] font-semibold text-[#CD0B20] bg-red-50 border border-red-200 px-2 py-0.5 rounded-md">
                        {surat.status_surat === 'Diteruskan ke POH KS'
                          ? 'POH Kepala Sekolah'
                          : surat.tujuan_disposisi_role === 'kepsek_waka'
                          ? 'Kepala Sekolah & Waka'
                          : 'Diteruskan ke Waka'}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm sm:text-base font-bold text-zinc-950 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-[#CD0B20] shrink-0" aria-hidden="true" />
                        <span className="truncate">{surat.asal_surat}</span>
                      </p>
                      <p className="text-xs sm:text-[13px] text-zinc-600 leading-relaxed mt-1">
                        {surat.perihal}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
                      <span>Ditujukan: {surat.ditujukan_kepada_utama || pejabatTitle}</span>
                      <span>·</span>
                      <span>Lampiran: {surat.lampiran || '-'}</span>
                      {surat.berkas_url && onPreviewAttachment && (
                        <button
                          type="button"
                          onClick={() => onPreviewAttachment(surat)}
                          className="inline-flex items-center gap-1 font-semibold text-[#CD0B20] hover:underline"
                        >
                          <Paperclip className="w-3 h-3" aria-hidden="true" />
                          <span>Lihat Scan Surat</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-zinc-100">
                    {surat.berkas_url && onPreviewAttachment && (
                      <button
                        type="button"
                        onClick={() => onPreviewAttachment(surat)}
                        className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pratinjau</span>
                      </button>
                    )}

                    {onSubmitMultiDisposisi && (
                      <button
                        type="button"
                        onClick={() => openAccDisposisiModal(surat)}
                        className="inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-xs transition-colors whitespace-nowrap"
                      >
                        <span>ACC &amp; Beri Disposisi</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      ) : (
        <>

      {/* Daftar Disposisi — Tenang, Rapi, Mudah Dibaca */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center text-sm text-zinc-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
          <span>Memuat disposisi...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto">
            <FileCheck2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="font-display text-base font-bold text-zinc-900">
            {isReceiver ? 'Belum ada disposisi untuk bidang Anda' : 'Belum ada disposisi untuk Anda'}
          </p>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            {isReceiver
              ? 'Disposisi dari Kepala Sekolah untuk bidang Anda akan langsung tampil di sini.'
              : 'Disposisi bersifat khusus dan hanya tampil di sini jika Anda ditugaskan secara langsung sebagai pelaksana.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const isBusy = busyId === item.id;
            const linkedSurat = item.surat_masuk_id ? suratMasukById.get(item.surat_masuk_id) : null;
            const attachmentUrl = item.berkas_url || linkedSurat?.berkas_url || '';
            const attachmentName =
              item.berkas_nama || linkedSurat?.berkas_nama || `Lampiran_${item.nomor_surat || 'Disposisi'}.svg`;
            const attachmentType = item.berkas_tipe || linkedSurat?.berkas_tipe || 'image/svg+xml';

            const assignees = Array.isArray(item.ditugaskan_kepada_nama)
              ? item.ditugaskan_kepada_nama
              : [];
            const assignedToCurrentUser = isAssignedToMe(item);
            const currentStatus = item.status_disposisi || 'Menunggu';
            const isUrgent = item.sifat_disposisi === 'Segera' || item.sifat_disposisi === 'Sangat Segera';

            return (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-zinc-200/90 p-5 sm:p-6 space-y-5"
              >
                {/* Baris 1: Meta Ringkas + Tenggat */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-500">
                      <span className="font-mono font-semibold text-zinc-800">{item.nomor_surat}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.tujuan_unit}</span>
                      {isUrgent && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#CD0B20]">{item.sifat_disposisi}</span>
                        </>
                      )}
                      {assignedToCurrentUser && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-zinc-900">Ditugaskan ke Anda</span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950 leading-snug">
                      {item.perihal}
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Dari <span className="text-zinc-700 font-medium">{item.asal_surat}</span>
                    </p>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-[11px] text-zinc-400">Tenggat</p>
                    <p className="font-mono text-xs font-semibold text-zinc-800 mt-0.5">
                      {formatTanggalIndo(item.tenggat_waktu)}
                    </p>
                  </div>
                </div>

                {/* Baris 2: Arahan Pimpinan & Catatan Waka */}
                <div className="border-l-2 border-[#CD0B20] pl-4 space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-zinc-500">
                      Arahan {item.dari_pimpinan || 'Kepala Sekolah'}
                    </p>
                    <p className="text-sm text-zinc-900 mt-0.5 leading-relaxed">{item.instruksi}</p>
                  </div>

                  {(assignees.length > 0 || item.catatan_waka) && (
                    <div className="pt-2.5 border-t border-zinc-100 space-y-1">
                      <p className="text-xs text-zinc-500">
                        <span className="font-semibold text-zinc-700">Pelaksana:</span>{' '}
                        <span className="text-zinc-900 font-medium">
                          {assignees.length > 0 ? assignees.join(', ') : `Unit ${item.tujuan_unit}`}
                        </span>
                      </p>
                      {item.catatan_waka && (
                        <p className="text-xs text-zinc-600 leading-relaxed">
                          <span className="font-semibold text-zinc-700">Catatan Waka:</span>{' '}
                          {item.catatan_waka}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Baris 3: Ringkasan Alur & Lampiran dalam 1 Garis Tenang */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 pt-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-emerald-700 font-medium">
                      ✓ ACC {item.dari_pimpinan || 'Kepala Sekolah'}
                    </span>
                    <span className="text-zinc-300">→</span>
                    <span>{item.pejabat_penerima || formatPejabatPenerimaLabel(item.tujuan_unit)}</span>
                    <span className="text-zinc-300">→</span>
                    <span className="font-medium text-zinc-800">Status: {currentStatus}</span>
                  </div>

                  {attachmentUrl && (
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 text-zinc-600 max-w-[200px] truncate">
                        <Paperclip className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span className="truncate">{attachmentName}</span>
                      </span>
                      {onPreviewAttachment && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewAttachment({
                              url: attachmentUrl,
                              dataUrl: attachmentUrl,
                              name: attachmentName,
                              type: attachmentType,
                              nomorSurat: item.nomor_surat,
                            })
                          }
                          className="inline-flex items-center gap-1 font-semibold text-[#CD0B20] hover:underline whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat</span>
                        </button>
                      )}
                      <a
                        href={attachmentUrl}
                        download={attachmentName}
                        className="inline-flex items-center gap-1 font-semibold text-zinc-700 hover:text-zinc-950 hover:underline whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh</span>
                      </a>
                    </div>
                  )}
                </div>

                {/* Baris 4: Aksi Status & Cetak */}
                <div className="pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
                  {isReceiver ||
                  assignedToCurrentUser ||
                  (assignees.length === 0 && item.tujuan_unit === user?.unit) ? (
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs text-zinc-500 font-medium">Status:</span>
                      <div
                        role="group"
                        aria-label={`Ubah status disposisi ${item.nomor_surat}`}
                        className="inline-flex items-center p-0.5 rounded-lg bg-zinc-100 border border-zinc-200/80"
                      >
                        {['Diterima', 'Diproses', 'Selesai'].map((st) => {
                          const isCurrent = currentStatus === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(item, st)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
                                isCurrent
                                  ? st === 'Selesai'
                                    ? 'bg-emerald-600 text-white shadow-2xs'
                                    : 'bg-zinc-900 text-white shadow-2xs'
                                  : 'text-zinc-600 hover:text-zinc-950'
                              }`}
                            >
                              {isCurrent && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                              <span>{st}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <span>Status:</span>
                      <span className="font-semibold text-zinc-800">{currentStatus}</span>
                      {assignees.length > 0 && (
                        <>
                          <span className="text-zinc-300">·</span>
                          <span>Tertuju ke {assignees.join(', ')}</span>
                        </>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {onPrintDisposisi && (
                      <button
                        type="button"
                        onClick={() => onPrintDisposisi(item)}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                        <span>Cetak</span>
                      </button>
                    )}

                    {isReceiver && onAssignDisposisi && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openAssignModal(item)}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{assignees.length > 0 ? 'Ubah Pelaksana' : 'Tunjuk Pelaksana'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* MODAL ACC & DISPOSISI SURAT MASUK OLEH WAKA / POH KS */}
      {selectedSuratMasuk && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="waka-acc-disp-modal-title"
          onClick={() => {
            if (!isSavingDisp) setSelectedSuratMasuk(null);
          }}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#CD0B20]">
                  Lembar ACC &amp; Disposisi {pejabatTitle}
                </p>
                <h2
                  id="waka-acc-disp-modal-title"
                  className="font-display text-lg font-bold text-zinc-950"
                >
                  ACC Surat Masuk &amp; Teruskan Disposisi
                </h2>
              </div>
              <button
                type="button"
                disabled={isSavingDisp}
                onClick={() => setSelectedSuratMasuk(null)}
                aria-label="Tutup lembar disposisi"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmWakaDisposisi}
              noValidate
              className="flex-1 overflow-y-auto p-6 space-y-5"
            >
              <div className="rounded-xl bg-[#FAFAFB] border border-zinc-200 p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-zinc-900">
                    {selectedSuratMasuk.nomor_surat}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {formatTanggalIndo(selectedSuratMasuk.tgl_surat)}
                  </span>
                </div>
                <p className="text-sm font-bold text-zinc-950">{selectedSuratMasuk.asal_surat}</p>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  {selectedSuratMasuk.perihal}
                </p>
              </div>

              {dispError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#CD0B20] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{dispError}</span>
                </div>
              )}

              {/* Kapasitas ACC Pimpinan (khusus non-KS hanya POH Kepala Sekolah) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-zinc-900">
                  ACC Atas Nama / Kapasitas Pimpinan
                </label>
                <div className="px-3.5 py-2.5 rounded-xl border bg-emerald-50 border-emerald-500 text-emerald-900 ring-1 ring-emerald-500/30 text-xs font-semibold flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
                    <span>POH Kepala Sekolah</span>
                  </span>
                  <span className="text-[11px] font-medium text-emerald-700">
                    {pejabatTitle}
                  </span>
                </div>
              </div>

              {/* Pilih Satu atau Beberapa Unit Tujuan */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-zinc-900">
                    Disposisikan Kepada Waka / Kepala TU (Bisa pilih lebih dari 1) *
                  </label>
                  <span className="text-[11px] font-semibold text-[#CD0B20]">
                    {dispUnits.length} unit dipilih
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {UNIT_OPTIONS.map((unit) => {
                    const [name, code] = unit.split('/');
                    const pejabat = getPejabatPenerimaByUnit(unit);
                    const checked = dispUnits.includes(unit);
                    return (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => toggleDispUnit(unit)}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2 ${
                          checked
                            ? 'bg-red-50/70 border-[#CD0B20] text-zinc-950 ring-1 ring-[#CD0B20]/30'
                            : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-bold truncate">
                            {pejabat ? pejabat.jabatan : name}{' '}
                            <span className="font-mono text-[10px] font-normal text-zinc-400">
                              ({code})
                            </span>
                          </p>
                          <p className="text-[11px] text-zinc-600 truncate">
                            {pejabat ? pejabat.nama : unit}
                          </p>
                        </div>
                        <span
                          className={`w-4 h-4 mt-0.5 rounded-md border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-[#CD0B20] border-[#CD0B20] text-white'
                              : 'border-zinc-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <InstruksiMemoryInput
                id="waka-disp-instruksi"
                label="Isi Arahan / Instruksi Disposisi"
                value={dispInstruksi}
                onChange={setDispInstruksi}
                disposisiList={disposisiList}
                rows={3}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="waka-disp-sifat"
                    className="block text-xs font-bold text-zinc-900 mb-1.5"
                  >
                    Sifat Disposisi
                  </label>
                  <select
                    id="waka-disp-sifat"
                    value={dispSifat}
                    onChange={(e) => setDispSifat(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    {SIFAT_SURAT_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="waka-disp-tenggat"
                    className="block text-xs font-bold text-zinc-900 mb-1.5"
                  >
                    Tenggat Tindak Lanjut *
                  </label>
                  <input
                    id="waka-disp-tenggat"
                    type="date"
                    value={dispTenggat}
                    onChange={(e) => setDispTenggat(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSavingDisp}
                  onClick={() => setSelectedSuratMasuk(null)}
                  className="px-4 py-2.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingDisp}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {isSavingDisp ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Mengirim Disposisi...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>ACC &amp; Kirim Disposisi ({dispUnits.length} Unit)</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PENUNJUKAN GURU / KARYAWAN (KHUSUS WAKA & KEPALA TU) */}
      {assignModalItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="waka-assign-modal-title"
          onClick={() => {
            if (!isSavingAssign) setAssignModalItem(null);
          }}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h2 id="waka-assign-modal-title" className="font-display text-lg font-bold text-zinc-950">
                  Tunjuk Guru / Karyawan Pelaksana
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {assignModalItem.nomor_surat} · {pejabatTitle}
                </p>
              </div>
              <button
                type="button"
                disabled={isSavingAssign}
                onClick={() => setAssignModalItem(null)}
                aria-label="Tutup modal penugasan"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="border-l-2 border-[#CD0B20] pl-3.5 space-y-1">
                <p className="text-xs font-bold text-zinc-900">{assignModalItem.asal_surat}</p>
                <p className="text-xs text-zinc-600">{assignModalItem.instruksi}</p>
              </div>

              {assignError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#CD0B20] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{assignError}</span>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-zinc-900">
                    Pelaksana Terpilih ({selectedStaff.length})
                  </label>
                  {selectedStaff.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedStaff([])}
                      className="text-xs font-semibold text-[#CD0B20] hover:underline"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>

                {selectedStaff.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedStaff.map((st, idx) => (
                      <span
                        key={`sel-${st.nip || st.nama}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 text-xs font-semibold text-zinc-900"
                      >
                        <span>{st.nama}</span>
                        <button
                          type="button"
                          onClick={() => toggleStaffSelection(st)}
                          aria-label={`Hapus ${st.nama}`}
                          className="text-zinc-400 hover:text-[#CD0B20]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">
                    Pilih satu atau beberapa guru/karyawan dari daftar di bawah.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={staffSearch}
                    onChange={(e) => setStaffSearch(e.target.value)}
                    placeholder="Cari nama guru, karyawan, atau NIP..."
                    className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div className="max-h-52 overflow-y-auto rounded-xl border border-zinc-200 divide-y divide-zinc-100">
                  {filteredDirectory.length === 0 ? (
                    <div className="p-4 text-center text-xs text-zinc-500">
                      Tidak ada guru/karyawan yang cocok.
                    </div>
                  ) : (
                    filteredDirectory.map((candidate) => {
                      const checked = isStaffSelected(candidate);
                      return (
                        <button
                          key={`${candidate.nip || candidate.nama}`}
                          type="button"
                          onClick={() => toggleStaffSelection(candidate)}
                          className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors ${
                            checked ? 'bg-red-50/50' : 'hover:bg-zinc-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-900 truncate">
                              {candidate.nama}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate">
                              {candidate.nip ? `NIP ${candidate.nip}` : 'Non-NIP'}
                              {candidate.info ? ` · ${candidate.info}` : ''}
                            </p>
                          </div>
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[#CD0B20] border-[#CD0B20] text-white'
                                : 'border-zinc-300 bg-white'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={customStaffName}
                    onChange={(e) => setCustomStaffName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomStaff();
                      }
                    }}
                    placeholder="Atau ketik nama staf tambahan..."
                    className="flex-1 h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomStaff}
                    className="inline-flex items-center gap-1 h-9 px-3 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tambah</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="catatan-waka-input" className="block text-xs font-bold text-zinc-900">
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  id="catatan-waka-input"
                  rows={2}
                  value={catatanWaka}
                  onChange={(e) => setCatatanWaka(e.target.value)}
                  placeholder="Contoh: Mohon koordinasikan dan laporkan hasilnya sebelum tenggat."
                  className="w-full p-3 text-xs bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none resize-y"
                />
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSavingAssign}
                  onClick={() => setAssignModalItem(null)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingAssign}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {isSavingAssign ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Simpan Penugasan ({selectedStaff.length})</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
