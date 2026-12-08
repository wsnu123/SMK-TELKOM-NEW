import { useMemo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Inbox,
  Loader2,
  MessageSquare,
  Paperclip,
  Phone,
  Search,
  Send,
  Trash2,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { STATUS_TIKET_TAMU_OPTIONS } from '../firebase';
import { KATEGORI_PEMOHON_META, parseDetailIsian } from '../data/layananSuratSchemas';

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

function getStatusClass(status) {
  switch (status) {
    case 'Disetujui':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Diproses':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Ditolak':
      return 'bg-red-50 text-[#CD0B20] border-red-200';
    default:
      return 'bg-sky-50 text-sky-700 border-sky-200';
  }
}

export default function PermohonanTamuAdminView({
  tickets = [],
  loading = false,
  onUpdateTicket,
  onConvertToSuratMasuk,
  onConvertToSuratKeluar,
  onConvertToBooking,
  onDeleteTicket,
  onPreviewAttachment,
  onNavigateDashboard,
  onOpenPublicPortal,
  canCrud = true,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [expandedDetailIds, setExpandedDetailIds] = useState({});
  const [copiedTicketId, setCopiedTicketId] = useState(null);

  const [replyTarget, setReplyTarget] = useState(null);
  const [replyStatus, setReplyStatus] = useState('Diproses');
  const [replyNote, setReplyNote] = useState('');
  const [savingReply, setSavingReply] = useState(false);
  const [busyTicketId, setBusyTicketId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const summary = useMemo(() => {
    const diajukan = tickets.filter((t) => (t.status_tiket || 'Diajukan') === 'Diajukan').length;
    const diproses = tickets.filter((t) => t.status_tiket === 'Diproses').length;
    const disetujui = tickets.filter((t) => t.status_tiket === 'Disetujui').length;
    const guru = tickets.filter((t) => t.kategori_pemohon === 'guru').length;
    const siswaAlumni = tickets.filter((t) => t.kategori_pemohon === 'siswa-alumni').length;
    const mahasiswa = tickets.filter((t) => t.kategori_pemohon === 'mahasiswa').length;
    const tamu = tickets.filter(
      (t) => !t.kategori_pemohon || t.kategori_pemohon === 'tamu'
    ).length;
    return {
      total: tickets.length,
      diajukan,
      diproses,
      disetujui,
      guru,
      siswaAlumni,
      mahasiswa,
      tamu,
    };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      const st = t.status_tiket || 'Diajukan';
      const kat = t.kategori_pemohon || 'tamu';
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && kat !== categoryFilter) return false;
      if (!q) return true;
      return (
        String(t.kode_tiket || '').toLowerCase().includes(q) ||
        String(t.nama_pengirim || '').toLowerCase().includes(q) ||
        String(t.instansi || '').toLowerCase().includes(q) ||
        String(t.perihal || '').toLowerCase().includes(q) ||
        String(t.jenis_layanan || '').toLowerCase().includes(q) ||
        String(t.detail_isian || '').toLowerCase().includes(q)
      );
    });
  }, [tickets, searchQuery, statusFilter, categoryFilter]);

  const toggleDetail = (id) => {
    setExpandedDetailIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyFormData = async (ticket, detailItems) => {
    const lines = [
      `=== ${ticket.jenis_layanan} ===`,
      `Kode Tiket: ${ticket.kode_tiket}`,
      ...detailItems.map((item) => `${item.label}: ${item.value}`),
    ];
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(lines.join('\n'));
      }
      setCopiedTicketId(ticket.id);
      window.setTimeout(() => setCopiedTicketId(null), 2000);
    } catch {
      // Abaikan
    }
  };

  const openReplyModal = (ticket) => {
    setReplyTarget(ticket);
    setReplyStatus(ticket.status_tiket || 'Diproses');
    setReplyNote(ticket.catatan_admin || '');
  };

  const handleSaveReply = async (e) => {
    e.preventDefault();
    if (!replyTarget) return;
    setSavingReply(true);
    try {
      await onUpdateTicket(replyTarget, {
        status_tiket: replyStatus,
        catatan_admin: replyNote.trim() || null,
      });
      setReplyTarget(null);
    } finally {
      setSavingReply(false);
    }
  };

  const handleConvertMasuk = async (ticket) => {
    setBusyTicketId(ticket.id);
    try {
      await onConvertToSuratMasuk(ticket);
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleConvertKeluar = async (ticket) => {
    if (!onConvertToSuratKeluar) return;
    setBusyTicketId(ticket.id);
    try {
      await onConvertToSuratKeluar(ticket);
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleConvertBooking = async (ticket) => {
    setBusyTicketId(ticket.id);
    try {
      await onConvertToBooking(ticket);
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleDelete = async (ticket) => {
    setBusyTicketId(ticket.id);
    try {
      await onDeleteTicket(ticket);
      setConfirmDeleteId(null);
    } finally {
      setBusyTicketId(null);
    }
  };

  return (
    <div className="space-y-7">
      {/* Header & Breadcrumb */}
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
            <span className="text-zinc-800 font-medium">Layanan Publik &amp; Tamu</span>
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 leading-tight">
            Layanan Surat Publik, Siswa, Mahasiswa &amp; Tamu
          </h1>
          <p className="text-sm text-zinc-500">
            Kotak masuk permohonan layanan daring untuk diverifikasi, dibalas, dan diterbitkan ke buku agenda resmi.
          </p>
        </div>

        {onOpenPublicPortal && (
          <button
            type="button"
            onClick={onOpenPublicPortal}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-semibold text-zinc-800 bg-white border border-zinc-200 hover:border-[#CD0B20] hover:text-[#CD0B20] rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Lihat Portal Layanan</span>
          </button>
        )}
      </div>

      {/* Ringkasan 4 Kolom */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden">
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Total Permohonan</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {loading ? '—' : summary.total}
          </p>
          <p className="text-xs text-zinc-500 mt-2 tabular-nums">
            Guru {summary.guru} · Siswa {summary.siswaAlumni} · Tamu {summary.tamu}
          </p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Baru Diajukan</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-sky-700 tabular-nums mt-2 leading-none">
            {loading ? '—' : summary.diajukan}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Menunggu tindak lanjut TU</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Sedang Diproses</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-amber-700 tabular-nums mt-2 leading-none">
            {loading ? '—' : summary.diproses}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Dalam proses verifikasi berkas</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Disetujui / Terdaftar</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-emerald-700 tabular-nums mt-2 leading-none">
            {loading ? '—' : summary.disetujui}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Nomor registrasi telah terbit</p>
        </div>
      </section>

      {/* Toolbar Kategori, Pencarian & Filter */}
      <div className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/80 flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: 'Semua Kategori', count: summary.total },
            { id: 'guru', label: 'Guru & Pegawai', count: summary.guru },
            { id: 'siswa-alumni', label: 'Siswa & Alumni', count: summary.siswaAlumni },
            { id: 'mahasiswa', label: 'Mahasiswa', count: summary.mahasiswa },
            { id: 'tamu', label: 'Tamu / Instansi', count: summary.tamu },
          ].map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#CD0B20] text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80 hover:text-zinc-900'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-red-100' : 'text-zinc-400'
                  }`}
                >
                  {cat.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode resi, nama, NIS/NIM, jenis surat..."
                aria-label="Cari permohonan layanan"
                className="w-full h-10 pl-10 pr-3.5 text-sm bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status tiket"
              className="h-10 px-3.5 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none cursor-pointer"
            >
              <option value="ALL">Semua Status</option>
              {STATUS_TIKET_TAMU_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs text-zinc-500 font-mono tabular-nums">
            {filteredTickets.length} tiket ditampilkan
          </span>
        </div>

        {/* Daftar Tiket */}
        {loading ? (
          <div className="p-12 text-center text-sm text-zinc-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
            <span>Memuat kotak masuk layanan...</span>
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="font-display text-base font-bold text-zinc-900">
              Belum Ada Permohonan pada Kategori Ini
            </p>
            <p className="text-sm text-zinc-500 max-w-md mx-auto">
              Permohonan surat guru, siswa, alumni, mahasiswa, maupun tamu yang dikirim melalui Portal Layanan akan muncul otomatis di sini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {filteredTickets.map((ticket) => {
              const isBusy = busyTicketId === ticket.id;
              const isFacilityRequest =
                ticket.jenis_layanan === 'Permohonan Peminjaman Fasilitas' &&
                Boolean(ticket.fasilitas);
              const isRegistered = Boolean(ticket.nomor_registrasi);
              const katKey = ticket.kategori_pemohon || 'tamu';
              const katMeta = KATEGORI_PEMOHON_META[katKey] || KATEGORI_PEMOHON_META.tamu;
              const isOutgoingLetterForm = katKey === 'siswa-alumni' || katKey === 'mahasiswa';
              const detailItems = parseDetailIsian(ticket.detail_isian);
              const isDetailExpanded =
                expandedDetailIds[ticket.id] !== undefined
                  ? expandedDetailIds[ticket.id]
                  : detailItems.length > 0 && (ticket.status_tiket || 'Diajukan') === 'Diajukan';

              return (
                <article
                  key={ticket.id}
                  className="p-4 sm:p-5 hover:bg-zinc-50/50 transition-colors space-y-3"
                >
                  {/* Baris Atas: Kode Tiket, Kategori, Jenis, Status */}
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#CD0B20] bg-red-50 border border-red-200/80 px-2 py-0.5 rounded-md">
                          {ticket.kode_tiket}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${katMeta.badgeClass}`}
                        >
                          {katMeta.label}
                        </span>
                        <span className="text-xs font-bold text-zinc-900">
                          {ticket.jenis_layanan}
                        </span>
                        <span className="text-[11px] text-zinc-400">·</span>
                        <span className="text-[11px] font-medium text-zinc-600">
                          Unit: {ticket.unit_tujuan}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
                        <span className="inline-flex items-center gap-1 font-medium text-zinc-900">
                          <User className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                          {ticket.nama_pengirim}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                          {ticket.instansi}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-700">
                          <Phone className="w-3 h-3 text-zinc-400" aria-hidden="true" />
                          {ticket.kontak}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold whitespace-nowrap ${getStatusClass(
                        ticket.status_tiket
                      )}`}
                    >
                      {ticket.status_tiket === 'Disetujui' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : ticket.status_tiket === 'Ditolak' ? (
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : ticket.status_tiket === 'Diproses' ? (
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{ticket.status_tiket || 'Diajukan'}</span>
                    </span>
                  </div>

                  {/* Ringkasan Perihal */}
                  <p className="text-xs sm:text-[13px] text-zinc-800 leading-relaxed bg-zinc-50 border border-zinc-100 rounded-lg p-3">
                    {ticket.perihal}
                    {ticket.nomor_surat_tamu && (
                      <span className="block mt-1.5 text-[11px] font-mono text-zinc-500">
                        No. Surat Pengantar Tamu: {ticket.nomor_surat_tamu}
                      </span>
                    )}
                  </p>

                  {/* Rincian Isian Formulir (untuk 8 Layanan Surat Siswa/Alumni/Mahasiswa) */}
                  {detailItems.length > 0 && (
                    <div className="rounded-xl border border-zinc-200/90 bg-white overflow-hidden">
                      <div className="px-3.5 py-2 bg-[#FAFAFB] border-b border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleDetail(ticket.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800 hover:text-[#CD0B20] transition-colors"
                        >
                          {isDetailExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                          <span>Rincian Data Isian ({detailItems.length} kolom)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyFormData(ticket, detailItems)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 hover:text-[#CD0B20] px-2 py-1 rounded-md hover:bg-red-50 transition-colors"
                        >
                          {copiedTicketId === ticket.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span className="text-emerald-700">Data Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Salin Semua Data</span>
                            </>
                          )}
                        </button>
                      </div>

                      {isDetailExpanded && (
                        <dl className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
                          {detailItems.map((field, idx) => (
                            <div key={`${ticket.id}-fld-${idx}`} className="min-w-0">
                              <dt className="text-[11px] text-zinc-400 font-medium">
                                {field.label}
                              </dt>
                              <dd className="text-zinc-900 font-medium break-words mt-0.5">
                                {field.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>
                  )}

                  {/* Lampiran Dokumen Unggahan (khusus Pengambilan Surat Mahasiswa dll.) */}
                  {ticket.berkas_nama && (
                    <div className="inline-flex flex-wrap items-center gap-2.5 text-xs bg-zinc-50 border border-zinc-200 px-3 py-2 rounded-lg">
                      <Paperclip className="w-3.5 h-3.5 text-[#CD0B20] shrink-0" />
                      <span className="font-medium text-zinc-800">{ticket.berkas_nama}</span>
                      {ticket.berkas_url && onPreviewAttachment && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewAttachment({
                              url: ticket.berkas_url,
                              name: ticket.berkas_nama,
                              type: ticket.berkas_tipe || '',
                              nomorSurat: ticket.kode_tiket,
                            })
                          }
                          className="inline-flex items-center gap-1 font-semibold text-[#CD0B20] hover:underline"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat Dokumen</span>
                        </button>
                      )}
                    </div>
                  )}

                  {isFacilityRequest && (
                    <div className="inline-flex flex-wrap items-center gap-2 text-xs bg-amber-50 border border-amber-200/80 text-amber-900 px-3 py-1.5 rounded-lg">
                      <CalendarDays className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                      <span className="font-semibold">{ticket.fasilitas}</span>
                      <span>·</span>
                      <span className="font-mono">
                        {formatTanggalIndo(ticket.tgl_pemakaian)} ({ticket.jam_mulai}–{ticket.jam_selesai} WIB)
                      </span>
                    </div>
                  )}

                  {(ticket.nomor_registrasi || ticket.catatan_admin) && (
                    <div className="text-xs bg-emerald-50/50 border border-emerald-200/70 rounded-lg px-3 py-2 space-y-1">
                      {ticket.nomor_registrasi && (
                        <p className="font-mono font-semibold text-emerald-800">
                          Terdaftar Resmi: {ticket.nomor_registrasi}
                        </p>
                      )}
                      {ticket.catatan_admin && (
                        <p className="text-zinc-700">
                          <span className="font-semibold">Balasan Admin:</span> {ticket.catatan_admin}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Baris Aksi Admin (Khusus Super Admin) */}
                  {canCrud && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openReplyModal(ticket)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 hover:border-zinc-900 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Update Status &amp; Balas</span>
                        </button>

                        {!isRegistered && isOutgoingLetterForm && onConvertToSuratKeluar && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConvertKeluar(ticket)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Send className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Terbitkan ke Agenda Keluar</span>
                          </button>
                        )}

                        {!isRegistered && !isFacilityRequest && !isOutgoingLetterForm && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConvertMasuk(ticket)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Inbox className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Catat ke Agenda Masuk</span>
                          </button>
                        )}

                        {!isRegistered && isFacilityRequest && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConvertBooking(ticket)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Masukkan ke Booking Fasilitas</span>
                          </button>
                        )}
                      </div>

                      {confirmDeleteId === ticket.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] text-zinc-500">Hapus tiket?</span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(ticket)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-md"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 text-[11px] font-medium text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-md"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(ticket.id)}
                          aria-label={`Hapus tiket ${ticket.kode_tiket}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Update Status & Catatan Balasan Admin */}
      {replyTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reply-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
              <div>
                <h2 id="reply-modal-title" className="font-display text-base font-bold text-zinc-950">
                  Proses &amp; Balas Tiket Permohonan
                </h2>
                <p className="font-mono text-xs text-[#CD0B20] font-semibold">
                  {replyTarget.kode_tiket} · {replyTarget.nama_pengirim}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                aria-label="Tutup modal balasan"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveReply} className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="reply-status"
                  className="block text-xs font-semibold text-zinc-800 mb-1.5"
                >
                  Status Progres Tiket
                </label>
                <select
                  id="reply-status"
                  value={replyStatus}
                  onChange={(e) => setReplyStatus(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                >
                  {STATUS_TIKET_TAMU_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="reply-note"
                  className="block text-xs font-semibold text-zinc-800 mb-1.5"
                >
                  Catatan Balasan untuk Pemohon (Tampil di Pelacakan Publik)
                </label>
                <textarea
                  id="reply-note"
                  rows={4}
                  value={replyNote}
                  onChange={(e) => setReplyNote(e.target.value)}
                  placeholder="Contoh: Surat keterangan sudah selesai dicetak dan ditandatangani. Silakan ambil di ruang Tata Usaha mulai pukul 08.00 WIB."
                  className="w-full p-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none resize-y"
                />
                <p className="text-[11px] text-zinc-400 mt-1">
                  Jangan cantumkan nomor pribadi staf yang sensitif karena catatan ini tampil pada hasil lacak kode tiket.
                </p>
              </div>

              <div className="pt-2 border-t border-zinc-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingReply}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60"
                >
                  {savingReply && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
