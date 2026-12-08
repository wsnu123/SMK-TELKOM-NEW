import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  Paperclip,
  Play,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  formatPejabatPenerimaLabel,
  getDisposisiUnitsForUser,
  isDisposisiReceiver,
  isKepalaTuAccount,
} from '../firebase';
import { getSifatBadgeClass } from './DisposisiView';

function formatTanggalIndo(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [year, month, day] = isoDate.split('-');
  const bulan = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  return `${day} ${bulan[Number(month) - 1] || month} ${year}`;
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
  onPreviewAttachment,
  onPrintDisposisi,
}) {
  const isReceiver = isDisposisiReceiver(user);
  const isKepalaTU = isKepalaTuAccount(user);
  const receiverUnits = useMemo(() => getDisposisiUnitsForUser(user), [user]);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [staffTab, setStaffTab] = useState('auto'); // 'auto' | 'assigned' | 'unit' | 'all'
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Modal Penunjukan Guru / Karyawan (khusus Waka & Kepala TU)
  const [assignModalItem, setAssignModalItem] = useState(null);
  const [selectedStaff, setSelectedStaff] = useState([]); // [{ nip, nama, info }]
  const [staffSearch, setStaffSearch] = useState('');
  const [customStaffName, setCustomStaffName] = useState('');
  const [catatanWaka, setCatatanWaka] = useState('');
  const [assignError, setAssignError] = useState('');
  const [isSavingAssign, setIsSavingAssign] = useState(false);

  // Peta surat masuk berdasarkan id agar lampiran scan dapat dipratinjau dari disposisi
  const suratMasukById = useMemo(() => {
    const map = new Map();
    suratMasukList.forEach((s) => {
      if (s?.id) map.set(s.id, s);
    });
    return map;
  }, [suratMasukList]);

  // Gabungan direktori guru & karyawan (deduplikasi NIP / nama) untuk dipilih Waka / Kepala TU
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
      return disposisiList.filter((d) => receiverUnits.includes(d.tujuan_unit));
    }
    return disposisiList.filter((d) => d.tujuan_unit === user?.unit || isAssignedToMe(d));
  }, [disposisiList, isReceiver, receiverUnits, user?.unit, myNipLower, myNameLower]);

  const effectiveStaffTab = useMemo(() => {
    if (staffTab !== 'auto') return staffTab;
    if (assignedToMeList.length > 0) return 'assigned';
    if (unitScopedList.length > 0) return 'unit';
    return 'all';
  }, [staffTab, assignedToMeList.length, unitScopedList.length]);

  const activeSourceList = useMemo(() => {
    if (isReceiver) return unitScopedList;
    if (effectiveStaffTab === 'assigned') return assignedToMeList;
    if (effectiveStaffTab === 'unit') return unitScopedList;
    return disposisiList;
  }, [isReceiver, effectiveStaffTab, assignedToMeList, unitScopedList, disposisiList]);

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
      belumDitugaskan,
      menunggu,
      diterima,
      diproses,
      selesai,
    };
  }, [activeSourceList]);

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
      return (
        matched || {
          nip,
          nama,
          info: 'Guru / Karyawan',
          unit: '',
        }
      );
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

  const [unitName] = String(user?.unit || 'Unit Kerja').split('/');
  const pejabatTitle = user?.jabatan || (isKepalaTU ? 'Kepala Tata Usaha' : 'Wakil Kepala Sekolah');

  return (
    <div className="space-y-7">
      {/* Header Tugas & Disposisi Berjenjang (KS ACC -> Waka -> Guru/Karyawan) */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div
          className={`h-1 w-full bg-gradient-to-r ${
            isReceiver
              ? 'from-indigo-600 via-[#CD0B20] to-zinc-100'
              : 'from-[#CD0B20] via-[#CD0B20]/80 to-zinc-100'
          }`}
        />
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#CD0B20]">
              {isReceiver
                ? `Alur Disposisi Berjenjang (KS ACC → Waka → Guru/Karyawan) · ${receiverUnits.join(' & ')}`
                : `Alur Tugas Terusan Berjenjang (KS ACC → Waka → Guru/Karyawan) · ${user?.unit}`}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-950">
              {isReceiver
                ? `Tugas & Disposisi ${pejabatTitle}`
                : `Tugas & Disposisi — ${unitName}`}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-2xl">
              {isReceiver
                ? 'Terima disposisi yang sudah di-ACC Kepala Sekolah, delegasikan ke Guru/Karyawan lengkap dengan instruksi & file lampiran, serta pantau status pelaksanaan.'
                : 'Daftar tugas terusan berjenjang (Kepala Sekolah ACC → Waka/Kepala TU → Guru/Karyawan) lengkap dengan instruksi, file lampiran scan surat, dan tombol ubah status (Diterima / Diproses / Selesai).'}
            </p>
          </div>

          <div
            className={`grid gap-2.5 shrink-0 ${
              isReceiver ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {isReceiver && (
              <div className="rounded-xl bg-indigo-50/75 border border-indigo-200/80 px-3.5 py-2.5 text-center">
                <p className="font-display text-xl font-bold text-indigo-800 tabular-nums">
                  {loading ? '—' : stats.belumDitugaskan}
                </p>
                <p className="text-[11px] text-indigo-700 whitespace-nowrap">Perlu Ditugaskan</p>
              </div>
            )}
            <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 px-3.5 py-2.5 text-center">
              <p className="font-display text-xl font-bold text-sky-800 tabular-nums">
                {loading ? '—' : stats.diterima + stats.menunggu}
              </p>
              <p className="text-[11px] text-sky-700">Diterima</p>
            </div>
            <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-3.5 py-2.5 text-center">
              <p className="font-display text-xl font-bold text-amber-800 tabular-nums">
                {loading ? '—' : stats.diproses}
              </p>
              <p className="text-[11px] text-amber-700">Diproses</p>
            </div>
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-3.5 py-2.5 text-center">
              <p className="font-display text-xl font-bold text-emerald-800 tabular-nums">
                {loading ? '—' : stats.selesai}
              </p>
              <p className="text-[11px] text-emerald-700">Selesai</p>
            </div>
          </div>
        </div>
      </section>

      {/* Switcher Khusus Guru / Karyawan: Tugas Saya vs Unit Saya vs Semua Disposisi */}
      {!isReceiver && (
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-200/75 rounded-xl">
          <button
            type="button"
            onClick={() => setStaffTab('assigned')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              effectiveStaffTab === 'assigned'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
            <span>Ditugaskan ke Saya ({assignedToMeList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setStaffTab('unit')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              effectiveStaffTab === 'unit'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
            <span>Unit {unitName} ({unitScopedList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setStaffTab('all')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              effectiveStaffTab === 'all'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
            <span>Semua Tugas & Disposisi ({disposisiList.length})</span>
          </button>
        </div>
      )}

      {/* Filter & Cari */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-200/75 rounded-xl self-start">
          {(isReceiver
            ? ['ALL', 'BELUM_TUGAS', 'Menunggu', 'Diterima', 'Diproses', 'Selesai']
            : ['ALL', 'Diterima', 'Diproses', 'Selesai', 'Menunggu']
          ).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {st === 'ALL'
                ? `Semua (${stats.total})`
                : st === 'BELUM_TUGAS'
                ? `Belum Ditugaskan (${stats.belumDitugaskan})`
                : st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari disposisi, instruksi, nama guru..."
            className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
          />
        </div>
      </div>

      {/* Daftar Disposisi */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-10 text-center text-xs text-zinc-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
          <span>Memuat tugas & disposisi...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto">
            <FileCheck2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="font-display text-base font-bold text-zinc-900">
            {isReceiver
              ? `Belum Ada Disposisi Masuk untuk ${pejabatTitle}`
              : effectiveStaffTab === 'assigned'
              ? 'Belum Ada Penugasan Disposisi Khusus untuk Anda'
              : `Belum Ada Disposisi untuk Filter Ini`}
          </p>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            {isReceiver
              ? 'Disposisi yang telah di-ACC Kepala Sekolah untuk bidang Anda akan langsung tampil di meja ini.'
              : 'Klik tab "Unit" atau "Semua Tugas & Disposisi" di atas untuk melihat seluruh tugas terusan berjenjang.'}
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

            return (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-zinc-200/90 p-5 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
              >
                {/* Header Kartu Tugas & Disposisi */}
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                        ACC Kepala Sekolah
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${getSifatBadgeClass(
                          item.sifat_disposisi
                        )}`}
                      >
                        {item.sifat_disposisi}
                      </span>
                      <span className="font-mono text-xs font-semibold text-zinc-700">
                        {item.nomor_surat}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700">
                        {item.tujuan_unit}
                      </span>
                      {assignedToCurrentUser && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Tugas Anda
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-bold text-zinc-950 flex items-center gap-1.5 pt-0.5">
                      <Building2 className="w-4 h-4 text-[#CD0B20] shrink-0" aria-hidden="true" />
                      <span>{item.asal_surat}</span>
                    </p>
                    <p className="text-xs text-zinc-600 leading-relaxed">{item.perihal}</p>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-mono text-zinc-500 bg-zinc-50 border border-zinc-200 px-2.5 py-1 rounded-lg whitespace-nowrap">
                    <Calendar className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                    Tenggat: {formatTanggalIndo(item.tenggat_waktu)}
                  </span>
                </div>

                {/* Alur Terusan Berjenjang: 1. Kepala Sekolah ACC -> 2. Waka -> 3. Guru/Karyawan */}
                <div className="rounded-xl bg-[#FAFAFB] border border-zinc-200/90 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-2.5">
                    Alur Terusan Disposisi Berjenjang
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {/* Tahap 1: Kepala Sekolah ACC */}
                    <div className="rounded-lg bg-white border border-emerald-200/90 p-2.5 flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          Tahap 1 · ACC Kepala Sekolah
                        </p>
                        <p className="text-xs font-bold text-zinc-900 truncate">
                          {item.acc_kepsek_oleh || 'Aris Puji Santoso, S.Kom., M.M'}
                        </p>
                        <p className="text-[11px] text-emerald-700 font-medium">
                          Disetujui & Diinstruksikan ✓
                        </p>
                      </div>
                    </div>

                    {/* Tahap 2: Waka / Kepala TU */}
                    <div className="rounded-lg bg-white border border-indigo-200/90 p-2.5 flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                          Tahap 2 · Terusan Waka / Kepala TU
                        </p>
                        <p className="text-xs font-bold text-zinc-900 truncate">
                          {item.pejabat_penerima || formatPejabatPenerimaLabel(item.tujuan_unit)}
                        </p>
                        <p className="text-[11px] text-indigo-700 font-medium truncate">
                          Unit: {item.tujuan_unit}
                        </p>
                      </div>
                    </div>

                    {/* Tahap 3: Guru / Karyawan Pelaksana */}
                    <div className="rounded-lg bg-white border border-red-200/90 p-2.5 flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#CD0B20] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#CD0B20]">
                          Tahap 3 · Guru / Karyawan Pelaksana
                        </p>
                        <p className="text-xs font-bold text-zinc-900 truncate">
                          {assignees.length > 0
                            ? assignees.join(', ')
                            : `Tim Guru & Karyawan ${item.tujuan_unit}`}
                        </p>
                        <p className="text-[11px] text-zinc-600 font-medium">
                          Status: <span className="font-bold text-zinc-900">{currentStatus}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Kotak Instruksi Kepala Sekolah & Instruksi Waka */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {/* Instruksi Kepala Sekolah */}
                  <div className="rounded-xl bg-red-50/45 border border-red-100 p-3.5 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#CD0B20]">
                      Instruksi Utama Kepala Sekolah (ACC)
                    </p>
                    <p className="text-xs sm:text-sm text-zinc-900 font-medium leading-relaxed">
                      {item.instruksi}
                    </p>
                  </div>

                  {/* Instruksi / Catatan Terusan Waka & Pelaksana */}
                  <div
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      assignees.length > 0
                        ? 'bg-indigo-50/45 border-indigo-200/80'
                        : 'bg-zinc-50 border-dashed border-zinc-300'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                        <span>Instruksi Terusan Waka & Pelaksana ({assignees.length})</span>
                      </p>
                    </div>

                    {assignees.length > 0 ? (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap gap-1.5">
                          {assignees.map((nama, idx) => (
                            <span
                              key={`${item.id}-pelaksana-${idx}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-xs font-semibold text-indigo-950"
                            >
                              <UserCheck className="w-3 h-3 text-indigo-600" aria-hidden="true" />
                              <span>{nama}</span>
                            </span>
                          ))}
                        </div>
                        <p className="text-xs text-indigo-950/90 leading-relaxed bg-white/80 rounded-lg px-2.5 py-1.5 border border-indigo-100">
                          <span className="font-semibold text-indigo-800">Instruksi Waka: </span>
                          {item.catatan_waka || 'Segera tindak lanjuti sesuai arahan Kepala Sekolah dan laporkan hasilnya.'}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500">
                        {isReceiver
                          ? 'Belum ada guru/karyawan spesifik yang ditunjuk. Klik "Tunjuk Guru / Karyawan" untuk mendelegasikan tugas ini.'
                          : 'Diteruskan ke unit kerja. Silakan tindak lanjuti sesuai instruksi Kepala Sekolah.'}
                      </p>
                    )}
                  </div>
                </div>

                {/* Kotak File Lampiran Surat / Disposisi */}
                <div className="rounded-xl bg-zinc-50 border border-zinc-200/90 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-red-50 text-[#CD0B20] border border-red-100 flex items-center justify-center shrink-0">
                      <Paperclip className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                        File Lampiran Surat & Disposisi
                      </p>
                      <p className="text-xs font-semibold text-zinc-900 truncate">
                        {attachmentUrl ? attachmentName : 'Tidak ada berkas lampiran'}
                      </p>
                    </div>
                  </div>

                  {attachmentUrl && (
                    <div className="flex flex-wrap items-center gap-2">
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-red-50 text-[#CD0B20] border border-red-200 text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Lihat File Lampiran</span>
                        </button>
                      )}
                      <a
                        href={attachmentUrl}
                        download={attachmentName}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <span>Unduh Lampiran</span>
                      </a>
                    </div>
                  )}
                </div>

                {/* Baris Status & Tombol Ubah Status (Diterima / Diproses / Selesai) */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-zinc-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-zinc-600">Ubah Status Tugas:</span>
                    <div
                      role="group"
                      aria-label={`Ubah status disposisi ${item.nomor_surat}`}
                      className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-zinc-100 border border-zinc-200"
                    >
                      {['Diterima', 'Diproses', 'Selesai'].map((st) => {
                        const isActive =
                          currentStatus === st ||
                          (st === 'Diterima' && currentStatus === 'Menunggu');
                        const activeClass =
                          st === 'Diterima'
                            ? 'bg-sky-600 text-white shadow-xs'
                            : st === 'Diproses'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-emerald-600 text-white shadow-xs';
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(item, st)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                              currentStatus === st
                                ? activeClass
                                : isActive
                                ? 'bg-sky-100 text-sky-900 border border-sky-300'
                                : 'bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 border border-zinc-200/80'
                            }`}
                          >
                            {st === 'Diterima' && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                            {st === 'Diproses' && <Play className="w-3 h-3 fill-current" aria-hidden="true" />}
                            {st === 'Selesai' && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                            <span>{st}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onPrintDisposisi && (
                      <button
                        type="button"
                        onClick={() => onPrintDisposisi(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200/80 hover:text-zinc-950 rounded-xl transition-colors whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Cetak Lembar Disposisi</span>
                      </button>
                    )}

                    {isReceiver && onAssignDisposisi && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openAssignModal(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors whitespace-nowrap shadow-xs"
                      >
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {assignees.length > 0 ? 'Ubah Penugasan' : 'Tunjuk Guru / Karyawan'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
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
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                  Penugasan Pelaksana · {pejabatTitle}
                </p>
                <h2
                  id="waka-assign-modal-title"
                  className="font-display text-lg font-bold text-zinc-950"
                >
                  Tunjuk Guru / Karyawan untuk Disposisi
                </h2>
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

            <form
              onSubmit={handleSaveAssignment}
              className="flex-1 overflow-y-auto p-6 space-y-4"
            >
              {/* Ringkasan Disposisi KS */}
              <div className="rounded-xl bg-[#FAFAFB] border border-zinc-200 p-3.5 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-zinc-900">
                    {assignModalItem.nomor_surat}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                    ACC Kepala Sekolah
                  </span>
                </div>
                <p className="text-xs font-bold text-zinc-900">{assignModalItem.asal_surat}</p>
                <p className="text-xs text-zinc-600">
                  <span className="font-semibold text-zinc-700">Arahan KS: </span>
                  {assignModalItem.instruksi}
                </p>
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

              {/* Daftar Guru / Karyawan Terpilih */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-zinc-900">
                    Guru / Karyawan Terpilih ({selectedStaff.length}) *
                  </label>
                  {selectedStaff.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedStaff([])}
                      className="text-[11px] font-semibold text-[#CD0B20] hover:underline"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>

                {selectedStaff.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200/80">
                    {selectedStaff.map((st, idx) => (
                      <span
                        key={`sel-${st.nip || st.nama}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-xs font-semibold text-indigo-950"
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
                  <p className="text-xs text-zinc-500 bg-zinc-50 border border-dashed border-zinc-300 rounded-xl px-3 py-2.5">
                    Pilih satu atau beberapa guru/karyawan dari daftar di bawah.
                  </p>
                )}
              </div>

              {/* Cari & Pilih dari Direktori Guru / Karyawan */}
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
                    placeholder="Cari nama guru, karyawan, NIP, atau mapel..."
                    className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-zinc-300 rounded-xl focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none"
                  />
                </div>

                <div className="max-h-52 overflow-y-auto rounded-xl border border-zinc-200 divide-y divide-zinc-100">
                  {filteredDirectory.length === 0 ? (
                    <div className="p-4 text-center text-xs text-zinc-500">
                      Tidak ada guru/karyawan yang cocok dengan &ldquo;{staffSearch}&rdquo;.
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
                            checked ? 'bg-indigo-50/70' : 'hover:bg-zinc-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-900 truncate">
                              {candidate.nama}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate">
                              {candidate.nip ? (
                                <span className="font-mono">NIP {candidate.nip}</span>
                              ) : (
                                'Non-NIP'
                              )}
                              {candidate.info ? ` · ${candidate.info}` : ''}
                            </p>
                          </div>
                          <span
                            className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-indigo-600 border-indigo-600 text-white'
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

                {/* Tambah nama manual bila belum tercantum */}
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
                    placeholder="Atau ketik nama karyawan/staf tambahan..."
                    className="flex-1 h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-indigo-600 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomStaff}
                    className="inline-flex items-center gap-1 h-9 px-3 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tambah</span>
                  </button>
                </div>
              </div>

              {/* Catatan Penugasan Waka / Kepala TU */}
              <div className="space-y-1.5">
                <label
                  htmlFor="catatan-waka-input"
                  className="block text-xs font-bold text-zinc-900"
                >
                  Catatan / Instruksi Teknis dari {pejabatTitle}
                </label>
                <textarea
                  id="catatan-waka-input"
                  rows={2}
                  value={catatanWaka}
                  onChange={(e) => setCatatanWaka(e.target.value)}
                  placeholder="Contoh: Mohon segera koordinasikan pelaksanaan dan laporkan dokumentasi sebelum tenggat."
                  className="w-full p-3 text-xs bg-white border border-zinc-300 rounded-xl focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 outline-none resize-y"
                />
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSavingAssign}
                  onClick={() => setAssignModalItem(null)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingAssign}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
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
