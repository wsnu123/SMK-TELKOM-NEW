import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  FASILITAS_OPTIONS,
  generateAutoNomorBooking,
  UNIT_OPTIONS,
} from '../firebase';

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

export function timesOverlap(startA, endA, startB, endB) {
  if (!startA || !endA || !startB || !endB) return false;
  return startA < endB && startB < endA;
}

function getNextNoUrut(items) {
  let maxNum = 0;
  items.forEach((item) => {
    const n = parseInt(String(item.no_urut || '').replace(/\D/g, ''), 10);
    if (!Number.isNaN(n) && n > maxNum) maxNum = n;
  });
  return String(maxNum + 1).padStart(3, '0');
}

function getTodayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function getCreatedMillis(item) {
  if (!item?.created_at) return 0;
  if (typeof item.created_at === 'string') return new Date(item.created_at).getTime() || 0;
  if (typeof item.created_at?.toMillis === 'function') return item.created_at.toMillis();
  if (typeof item.created_at?.seconds === 'number') return item.created_at.seconds * 1000;
  return 0;
}

export default function BookingFasilitasView({
  bookingList,
  loading,
  onCreateBooking,
  onUpdateBookingStatus,
  onDeleteBooking,
  onNavigateDashboard,
  showToast,
  canCrud = true,
}) {
  const [search, setSearch] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [copiedId, setCopiedId] = useState(null);

  // Modal Tambah Booking
  const [modalOpen, setModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    fasilitas: FASILITAS_OPTIONS[0],
    tgl_pemakaian: '2027-01-08',
    jam_mulai: '08:00',
    jam_selesai: '11:00',
    pemohon: '',
    unit_pj: UNIT_OPTIONS[0],
    keperluan: '',
  });
  const [formError, setFormError] = useState('');

  const nextNoUrut = useMemo(() => getNextNoUrut(bookingList), [bookingList]);

  // Hitung urutan antrian (Daftar Tunggu) per (fasilitas + tgl_pemakaian) berdasarkan waktu pengajuan tercepat
  const queueRankMap = useMemo(() => {
    const groups = {};
    bookingList
      .filter((b) => b.status_booking === 'Daftar Tunggu')
      .forEach((b) => {
        const key = `${b.fasilitas}__${b.tgl_pemakaian}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(b);
      });

    const map = {};
    Object.values(groups).forEach((arr) => {
      arr
        .sort((a, b) => getCreatedMillis(a) - getCreatedMillis(b))
        .forEach((item, idx) => {
          map[item.id] = idx + 1;
        });
    });
    return map;
  }, [bookingList]);

  // Cek bentrok secara live pada form modal
  const liveConflict = useMemo(() => {
    if (!form.fasilitas || !form.tgl_pemakaian || !form.jam_mulai || !form.jam_selesai) {
      return null;
    }
    if (form.jam_mulai >= form.jam_selesai) return null;

    const overlappingApproved = bookingList.find(
      (b) =>
        b.status_booking === 'Disetujui' &&
        b.fasilitas === form.fasilitas &&
        b.tgl_pemakaian === form.tgl_pemakaian &&
        timesOverlap(form.jam_mulai, form.jam_selesai, b.jam_mulai, b.jam_selesai)
    );

    if (!overlappingApproved) return null;

    const waitingCount = bookingList.filter(
      (b) =>
        b.status_booking === 'Daftar Tunggu' &&
        b.fasilitas === form.fasilitas &&
        b.tgl_pemakaian === form.tgl_pemakaian &&
        timesOverlap(form.jam_mulai, form.jam_selesai, b.jam_mulai, b.jam_selesai)
    ).length;

    return {
      existing: overlappingApproved,
      nextQueuePosition: waitingCount + 1,
    };
  }, [bookingList, form.fasilitas, form.tgl_pemakaian, form.jam_mulai, form.jam_selesai]);

  const stats = useMemo(() => {
    const disetujui = bookingList.filter((b) => b.status_booking === 'Disetujui').length;
    const tunggu = bookingList.filter((b) => b.status_booking === 'Daftar Tunggu').length;
    const selesai = bookingList.filter((b) => b.status_booking === 'Selesai').length;
    return { total: bookingList.length, disetujui, tunggu, selesai };
  }, [bookingList]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...bookingList]
      .filter((item) => {
        if (facilityFilter !== 'ALL' && item.fasilitas !== facilityFilter) return false;
        if (statusFilter !== 'ALL' && item.status_booking !== statusFilter) return false;
        if (!q) return true;
        return (
          String(item.nomor_surat || '').toLowerCase().includes(q) ||
          String(item.pemohon || '').toLowerCase().includes(q) ||
          String(item.fasilitas || '').toLowerCase().includes(q) ||
          String(item.keperluan || '').toLowerCase().includes(q) ||
          String(item.tgl_pemakaian || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const dateCmp = String(a.tgl_pemakaian || '').localeCompare(String(b.tgl_pemakaian || ''));
        if (dateCmp !== 0) return dateCmp;
        return String(a.jam_mulai || '').localeCompare(String(b.jam_mulai || ''));
      });
  }, [bookingList, search, facilityFilter, statusFilter]);

  const handleOpenModal = () => {
    setForm({
      fasilitas: facilityFilter !== 'ALL' ? facilityFilter : FASILITAS_OPTIONS[0],
      tgl_pemakaian: '2027-01-08',
      jam_mulai: '08:00',
      jam_selesai: '11:00',
      pemohon: '',
      unit_pj: UNIT_OPTIONS[0],
      keperluan: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.tgl_pemakaian || !/^\d{4}-\d{2}-\d{2}$/.test(form.tgl_pemakaian)) {
      setFormError('Pilih tanggal pemakaian yang valid.');
      return;
    }
    if (!form.jam_mulai || !form.jam_selesai || form.jam_mulai >= form.jam_selesai) {
      setFormError('Jam selesai harus lebih akhir dari jam mulai.');
      return;
    }
    if (form.pemohon.trim().length < 2) {
      setFormError('Nama pemohon / organisasi wajib diisi.');
      return;
    }
    if (form.keperluan.trim().length < 3) {
      setFormError('Keperluan / nama kegiatan wajib diisi.');
      return;
    }

    const statusBooking = liveConflict ? 'Daftar Tunggu' : 'Disetujui';
    const nomorSurat = generateAutoNomorBooking(nextNoUrut, form.tgl_pemakaian);

    setIsSubmitting(true);
    try {
      await onCreateBooking({
        no_urut: nextNoUrut,
        nomor_surat: nomorSurat,
        fasilitas: form.fasilitas,
        tgl_pengajuan: getTodayStr(),
        tgl_pemakaian: form.tgl_pemakaian,
        jam_mulai: form.jam_mulai,
        jam_selesai: form.jam_selesai,
        pemohon: form.pemohon.trim(),
        unit_pj: form.unit_pj,
        keperluan: form.keperluan.trim(),
        status_booking: statusBooking,
      });
      setModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = async (item) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(item.nomor_surat);
      }
      setCopiedId(item.id);
      showToast('success', `Nomor izin ${item.nomor_surat} disalin.`);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1600);
    } catch {
      showToast('error', 'Gagal menyalin nomor izin.');
    }
  };

  const renderStatusBadge = (item) => {
    const rank = queueRankMap[item.id];
    if (item.status_booking === 'Disetujui') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
          Disetujui
        </span>
      );
    }
    if (item.status_booking === 'Daftar Tunggu') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold whitespace-nowrap">
          <Clock className="w-3 h-3" aria-hidden="true" />
          Antrian #{rank || 1}
        </span>
      );
    }
    if (item.status_booking === 'Selesai') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200 text-[11px] font-semibold whitespace-nowrap">
          Selesai
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 text-[#CD0B20] border border-red-200 text-[11px] font-semibold whitespace-nowrap">
        Dibatalkan
      </span>
    );
  };

  return (
    <div className="space-y-7">
      {/* Header Judul & Tombol Tambah */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="hover:text-[#CD0B20] transition-colors"
            >
              Dashboard
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">Booking Fasilitas</span>
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 leading-tight">
            Booking Fasilitas &amp; Antrian Jadwal
          </h1>
          <p className="text-sm text-zinc-500">
            Penjadwalan aula, lapangan, dan laboratorium secara anti-bentrok dengan sistem daftar tunggu otomatis.
          </p>
        </div>

        {canCrud && (
          <button
            type="button"
            onClick={handleOpenModal}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Ajukan Booking</span>
          </button>
        )}
      </div>

      {/* Ringkasan 4 Metrik */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden">
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Total Pengajuan</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {loading ? '—' : stats.total}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Seluruh jadwal tercatat</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Slot Terkunci</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-emerald-700 tabular-nums mt-2 leading-none">
            {loading ? '—' : stats.disetujui}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Jadwal aktif disetujui</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Daftar Tunggu</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-amber-600 tabular-nums mt-2 leading-none">
            {loading ? '—' : stats.tunggu}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Naik otomatis jika jadwal batal</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">No. Izin Berikutnya</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            <span className="text-zinc-300 font-normal">#</span>
            {String(nextNoUrut).padStart(3, '0')}
          </p>
          <p className="text-xs font-mono text-zinc-500 truncate mt-2">
            {generateAutoNomorBooking(nextNoUrut, '2027-01-08')}
          </p>
        </div>
      </section>

      {/* Tabel Jadwal & Antrian */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari pemohon, fasilitas, tanggal..."
                className="w-full h-10 pl-10 pr-3.5 text-sm bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
              />
            </div>

            <div className="relative">
              <select
                value={facilityFilter}
                onChange={(e) => setFacilityFilter(e.target.value)}
                aria-label="Filter Fasilitas"
                className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Fasilitas</option>
                {FASILITAS_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter Status Booking"
                className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Status</option>
                <option value="Disetujui">Disetujui</option>
                <option value="Daftar Tunggu">Daftar Tunggu</option>
                <option value="Selesai">Selesai</option>
                <option value="Dibatalkan">Dibatalkan</option>
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <span className="text-xs text-zinc-500">
            Jika slot Disetujui dibatalkan, Antrian #1 otomatis naik menjadi Disetujui.
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50/80 border-b border-zinc-200/80 text-xs font-semibold text-zinc-500">
                <th className="py-3.5 px-4 whitespace-nowrap">Jadwal Pemakaian</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Fasilitas &amp; No. Izin</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Pemohon &amp; Unit PJ</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Keperluan</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Status / Antrian</th>
                <th className="py-3.5 px-4 whitespace-nowrap text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-sm text-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-400">
                    Memuat jadwal booking fasilitas...
                  </td>
                </tr>
              ) : filteredList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-zinc-500 space-y-2">
                    <p className="font-semibold text-zinc-800">Belum ada jadwal booking fasilitas</p>
                    <p className="text-sm text-zinc-500">
                      Klik &ldquo;Ajukan Booking&rdquo; untuk menjadwalkan lapangan, aula, atau lab.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => (
                  <tr key={item.id} className="hover:bg-zinc-50/80 transition-colors align-top">
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <p className="font-semibold text-zinc-900 inline-flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                        {formatTanggalIndo(item.tgl_pemakaian)}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-500 mt-0.5">
                        {item.jam_mulai} – {item.jam_selesai} WIB
                      </p>
                      <p className="text-[10px] text-zinc-400 mt-0.5">
                        Diajukan {formatTanggalIndo(item.tgl_pengajuan)}
                      </p>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <p className="font-semibold text-zinc-900">{item.fasilitas}</p>
                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 hover:text-[#CD0B20] transition-colors"
                      >
                        <span>{item.nomor_surat}</span>
                        {copiedId === item.id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3 text-zinc-300" />
                        )}
                      </button>
                    </td>

                    <td className="py-2.5 px-3 max-w-[190px]">
                      <p className="font-medium text-zinc-900 leading-snug">{item.pemohon}</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">{item.unit_pj}</p>
                    </td>

                    <td className="py-2.5 px-3 text-zinc-600 max-w-[230px] leading-snug">
                      {item.keperluan}
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">{renderStatusBadge(item)}</td>

                    <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                      {canCrud ? (
                        <div className="inline-flex items-center justify-end gap-1">
                          {item.status_booking === 'Disetujui' && (
                            <>
                              <button
                                type="button"
                                onClick={() => onUpdateBookingStatus(item, 'Selesai')}
                                title="Tandai Selesai"
                                className="px-2 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
                              >
                                Selesai
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateBookingStatus(item, 'Dibatalkan')}
                                title="Batalkan jadwal (otomatis naikkan Daftar Tunggu)"
                                className="px-2 py-1 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 transition-colors"
                              >
                                Batalkan
                              </button>
                            </>
                          )}

                          {item.status_booking === 'Daftar Tunggu' && (
                            <button
                              type="button"
                              onClick={() => onUpdateBookingStatus(item, 'Dibatalkan')}
                              title="Batalkan antrian"
                              className="p-1.5 rounded-md text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 transition-colors"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onDeleteBooking(item)}
                            title="Hapus booking"
                            aria-label={`Hapus booking ${item.nomor_surat}`}
                            className="w-7 h-7 rounded-md text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-zinc-400">Hanya Lihat</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Ajukan Booking Fasilitas */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Ajukan Booking Fasilitas"
          onClick={() => !isSubmitting && setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-zinc-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950">
                  Ajukan Booking Fasilitas
                </h2>
                <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                  No. Izin Otomatis: {generateAutoNomorBooking(nextNoUrut, form.tgl_pemakaian)}
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#CD0B20]">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Pilih Fasilitas <span className="text-[#CD0B20]">*</span>
                </label>
                <select
                  value={form.fasilitas}
                  onChange={(e) => setForm((p) => ({ ...p, fasilitas: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                >
                  {FASILITAS_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Tanggal Pakai <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="date"
                    value={form.tgl_pemakaian}
                    onChange={(e) => setForm((p) => ({ ...p, tgl_pemakaian: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Jam Mulai <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="time"
                    value={form.jam_mulai}
                    onChange={(e) => setForm((p) => ({ ...p, jam_mulai: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Jam Selesai <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="time"
                    value={form.jam_selesai}
                    onChange={(e) => setForm((p) => ({ ...p, jam_selesai: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              {/* Indikator Live Cek Bentrok & Antrian */}
              {liveConflict ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Slot Bentrok — Otomatis Masuk Daftar Tunggu (Antrian #
                      {liveConflict.nextQueuePosition})
                    </p>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      Sudah dibooking oleh <strong>{liveConflict.existing.pemohon}</strong> (
                      {liveConflict.existing.jam_mulai}–{liveConflict.existing.jam_selesai} WIB).
                      Jika jadwal utama dibatalkan, antrian Anda otomatis naik menjadi Disetujui.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Slot <strong>{formatTanggalIndo(form.tgl_pemakaian)}</strong> ({form.jam_mulai}–
                    {form.jam_selesai}) tersedia — langsung <strong>Disetujui &amp; Terkunci</strong>.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Nama Pemohon / Organisasi <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.pemohon}
                    onChange={(e) => setForm((p) => ({ ...p, pemohon: e.target.value }))}
                    placeholder="Contoh: OSIS / Ekskul Futsal"
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Unit Penanggung Jawab
                  </label>
                  <select
                    value={form.unit_pj}
                    onChange={(e) => setForm((p) => ({ ...p, unit_pj: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Keperluan / Nama Kegiatan <span className="text-[#CD0B20]">*</span>
                </label>
                <textarea
                  rows={2}
                  value={form.keperluan}
                  onChange={(e) => setForm((p) => ({ ...p, keperluan: e.target.value }))}
                  placeholder="Tuliskan nama kegiatan atau keperluan peminjaman..."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none resize-none"
                />
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>
                      {liveConflict ? 'Masuk Daftar Tunggu' : 'Kunci Jadwal & Simpan'}
                    </span>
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
