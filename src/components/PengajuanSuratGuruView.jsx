import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  History,
  Paperclip,
  PlusCircle,
  Printer,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import DynamicLayananForm from './DynamicLayananForm';
import { KATEGORI_PEMOHON_META, parseDetailIsian } from '../data/layananSuratSchemas';

function formatWaktuSingkat(value) {
  if (!value) return '-';
  let dateObj = null;
  if (typeof value === 'string') {
    dateObj = new Date(value);
  } else if (typeof value?.toDate === 'function') {
    dateObj = value.toDate();
  } else if (typeof value?.seconds === 'number') {
    dateObj = new Date(value.seconds * 1000);
  }
  if (!dateObj || Number.isNaN(dateObj.getTime())) return '-';
  return dateObj.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusBadgeClass(status) {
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

export default function PengajuanSuratGuruView({
  user,
  guruList = [],
  tickets = [],
  onSubmitTicket,
  onPreviewAttachment,
  onOpenSertifikat,
  onPrintResi,
  onOpenPublicPortal,
}) {
  const [activeTab, setActiveTab] = useState('ajukan'); // 'ajukan' | 'riwayat'
  const [formCategory, setFormCategory] = useState('guru'); // 'guru' | 'siswa-alumni' | 'mahasiswa'
  const [lastSubmitted, setLastSubmitted] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedIds, setExpandedIds] = useState({});

  // Cocokkan profil guru dari Data Induk Guru agar No HP & Jabatan terisi otomatis
  const matchedGuruProfile = useMemo(() => {
    const nipKey = String(user?.nip || '').trim().toLowerCase();
    const namaKey = String(user?.nama || '').trim().toLowerCase();
    return (
      guruList.find((g) => nipKey && String(g.nip || '').trim().toLowerCase() === nipKey) ||
      guruList.find((g) => namaKey && String(g.nama || '').trim().toLowerCase() === namaKey) ||
      null
    );
  }, [guruList, user?.nip, user?.nama]);

  const guruDefaultValues = useMemo(
    () => ({
      nama: user?.nama || '',
      nip: user?.nip || '',
      jabatan_unit: matchedGuruProfile?.profesi
        ? `${matchedGuruProfile.profesi} · ${user?.unit || 'Kurikulum/KUR'}`
        : user?.unit || '',
      no_hp: matchedGuruProfile?.no_hp || '',
    }),
    [user?.nama, user?.nip, user?.unit, matchedGuruProfile]
  );

  // Filter riwayat milik akun guru yang sedang login
  const myTickets = useMemo(() => {
    const myNip = String(user?.nip || '').trim().toLowerCase();
    const myName = String(user?.nama || '').trim().toLowerCase();
    return tickets.filter((t) => {
      if (t.submitted_by_nip && String(t.submitted_by_nip).trim().toLowerCase() === myNip) {
        return true;
      }
      if (
        t.kategori_pemohon === 'guru' &&
        String(t.nama_pengirim || '').trim().toLowerCase() === myName
      ) {
        return true;
      }
      return false;
    });
  }, [tickets, user?.nip, user?.nama]);

  const stats = useMemo(() => {
    const menunggu = myTickets.filter(
      (t) => (t.status_tiket || 'Diajukan') === 'Diajukan' || t.status_tiket === 'Diproses'
    ).length;
    const disetujui = myTickets.filter((t) => t.status_tiket === 'Disetujui').length;
    return {
      total: myTickets.length,
      menunggu,
      disetujui,
    };
  }, [myTickets]);

  const filteredMyTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return myTickets.filter((t) => {
      const st = t.status_tiket || 'Diajukan';
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        String(t.kode_tiket || '').toLowerCase().includes(q) ||
        String(t.jenis_layanan || '').toLowerCase().includes(q) ||
        String(t.perihal || '').toLowerCase().includes(q) ||
        String(t.nomor_registrasi || '').toLowerCase().includes(q)
      );
    });
  }, [myTickets, searchQuery, statusFilter]);

  const handleFormSubmit = async (payload) => {
    const created = await onSubmitTicket(payload);
    if (created) {
      setLastSubmitted(created);
    }
  };

  const handleCopyCode = async (code) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Abaikan jika clipboard tidak tersedia
    }
  };

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-7">
      {/* Header & Ringkasan Layanan Guru */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-medium text-zinc-500">
            Portal Internal Guru &amp; Pegawai · <span className="font-mono text-zinc-800">NIP {user?.nip}</span>
          </p>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 leading-tight">
            Pengajuan Surat &amp; Layanan Administrasi
          </h1>
          <p className="text-sm text-zinc-500 max-w-2xl">
            Ajukan surat tugas, surat keterangan aktif mengajar, izin/cuti, atau surat kegiatan. Setiap pengajuan otomatis mendapat Kode Resi yang bisa dilacak langsung di Portal Publik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenPublicPortal && (
            <button
              type="button"
              onClick={onOpenPublicPortal}
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 hover:border-[#CD0B20] hover:text-[#CD0B20] rounded-xl transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
              <span>Lacak di Portal Publik</span>
            </button>
          )}
          {onOpenSertifikat && (
            <button
              type="button"
              onClick={onOpenSertifikat}
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200/90 rounded-xl transition-colors whitespace-nowrap"
            >
              <Award className="w-4 h-4 text-[#CD0B20]" aria-hidden="true" />
              <span>Setor Sertifikat Guru &amp; TPA</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip 3 Kolom */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden">
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Total Pengajuan Saya</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {stats.total}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Terhubung kode resi pelacakan</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Sedang Diproses TU</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-amber-700 tabular-nums mt-2 leading-none">
            {stats.menunggu}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Menunggu verifikasi &amp; penomoran</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Disetujui / Terbit</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-emerald-700 tabular-nums mt-2 leading-none">
            {stats.disetujui}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Surat siap diambil di TU</p>
        </div>
      </section>

      {/* Banner Konfirmasi Pengajuan Berhasil */}
      {lastSubmitted && (
        <section
          role="status"
          className="bg-emerald-50/85 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-emerald-950">
                Pengajuan Surat Berhasil Dikirim ke Tata Usaha
              </p>
              <p className="text-xs sm:text-sm text-emerald-800">
                {lastSubmitted.jenis_layanan} · Kode Resi Pelacakan:{' '}
                <strong className="font-mono bg-white px-2 py-0.5 rounded border border-emerald-200 text-emerald-950">
                  {lastSubmitted.kode_tiket}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopyCode(lastSubmitted.kode_tiket)}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 hover:bg-emerald-50 rounded-xl transition-colors whitespace-nowrap"
            >
              {copiedCode === lastSubmitted.kode_tiket ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Resi Disalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Salin Resi</span>
                </>
              )}
            </button>
            {onPrintResi && (
              <button
                type="button"
                onClick={() => onPrintResi(lastSubmitted)}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs font-semibold text-zinc-800 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cetak Bukti Resi (QR)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveTab('riwayat');
                setLastSubmitted(null);
              }}
              className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lihat Riwayat</span>
            </button>
          </div>
        </section>
      )}

      {/* Navigasi Tab Utama */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-zinc-200/75 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('ajukan')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeTab === 'ajukan'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ajukan Surat Baru</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('riwayat')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              activeTab === 'riwayat'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Riwayat Pengajuan Saya</span>
            <span className="font-mono text-[11px] tabular-nums text-zinc-500">
              ({stats.total})
            </span>
          </button>
        </div>

        {activeTab === 'ajukan' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'guru', label: 'Surat Guru & Pegawai (5)' },
              { id: 'siswa-alumni', label: 'Bantu Siswa & Alumni (6)' },
              { id: 'mahasiswa', label: 'Surat Mahasiswa (2)' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFormCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  formCategory === cat.id
                    ? 'bg-[#CD0B20] text-white'
                    : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:border-zinc-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Konten Tab */}
      {activeTab === 'ajukan' ? (
        <DynamicLayananForm
          key={formCategory}
          kategori={formCategory}
          defaultValues={guruDefaultValues}
          onSubmitTicket={handleFormSubmit}
        />
      ) : (
        <section className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search
                  className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode tiket, jenis surat, atau perihal..."
                  className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter status pengajuan"
                className="h-9 px-3 text-xs font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Status</option>
                <option value="Diajukan">Diajukan</option>
                <option value="Diproses">Diproses</option>
                <option value="Disetujui">Disetujui</option>
                <option value="Ditolak">Ditolak</option>
              </select>
            </div>

            <span className="text-[11px] font-mono tabular-nums text-zinc-400">
              {filteredMyTickets.length} pengajuan
            </span>
          </div>

          {filteredMyTickets.length === 0 ? (
            <div className="p-12 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto">
                <FileText className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="font-display text-base font-bold text-zinc-900">
                Belum Ada Riwayat Pengajuan Surat
              </p>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                Seluruh pengajuan surat tugas, keterangan aktif, izin/cuti, atau surat kegiatan
                yang Anda kirim akan muncul di sini lengkap dengan status dari Tata Usaha.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('ajukan')}
                className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors mt-1"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Buat Pengajuan Pertama</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {filteredMyTickets.map((ticket) => {
                const status = ticket.status_tiket || 'Diajukan';
                const detailItems = parseDetailIsian(ticket.detail_isian);
                const isExpanded = Boolean(expandedIds[ticket.id]);
                const katMeta =
                  KATEGORI_PEMOHON_META[ticket.kategori_pemohon] || KATEGORI_PEMOHON_META.guru;

                return (
                  <article key={ticket.id} className="p-4 sm:p-5 space-y-3 hover:bg-zinc-50/60 transition-colors">
                    <div className="flex flex-wrap items-start justify-between gap-2.5">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-zinc-900">
                            {ticket.kode_tiket}
                          </span>
                          <span className="text-zinc-300" aria-hidden="true">·</span>
                          <span className="text-zinc-500">{katMeta.label}</span>
                          <span className="text-zinc-300" aria-hidden="true">·</span>
                          <span className="text-zinc-500">Unit {ticket.unit_tujuan}</span>
                          <span className="text-zinc-300" aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] text-zinc-400">
                            {formatWaktuSingkat(ticket.created_at)}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-zinc-950">{ticket.jenis_layanan}</h3>
                        <p className="text-xs text-zinc-600 leading-relaxed">{ticket.perihal}</p>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border whitespace-nowrap ${getStatusBadgeClass(
                          status
                        )}`}
                      >
                        {status === 'Disetujui' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : status === 'Ditolak' ? (
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{status}</span>
                      </span>
                    </div>

                    {(ticket.nomor_registrasi || ticket.catatan_admin) && (
                      <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-3 text-xs space-y-1">
                        {ticket.nomor_registrasi && (
                          <p className="text-zinc-800">
                            Nomor Surat / Registrasi:{' '}
                            <strong className="font-mono text-[#CD0B20]">
                              {ticket.nomor_registrasi}
                            </strong>
                          </p>
                        )}
                        {ticket.catatan_admin && (
                          <p className="text-zinc-600">
                            Catatan Tata Usaha: <span className="text-zinc-900">{ticket.catatan_admin}</span>
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(ticket.kode_tiket)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors"
                      >
                        {copiedCode === ticket.kode_tiket ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span>Resi Disalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Salin Resi</span>
                          </>
                        )}
                      </button>

                      {onPrintResi && (
                        <button
                          type="button"
                          onClick={() => onPrintResi(ticket)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:border-[#CD0B20] hover:text-[#CD0B20] rounded-lg transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cetak Bukti Resi</span>
                        </button>
                      )}

                      {detailItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(ticket.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{isExpanded ? 'Sembunyikan Rincian' : `Lihat Rincian (${detailItems.length})`}</span>
                        </button>
                      )}

                      {ticket.berkas_nama && (
                        <button
                          type="button"
                          onClick={() => {
                            if (ticket.berkas_url && onPreviewAttachment) {
                              onPreviewAttachment({
                                name: ticket.berkas_nama,
                                type: ticket.berkas_tipe || 'application/octet-stream',
                                dataUrl: ticket.berkas_url,
                                subtitle: `${ticket.jenis_layanan} · ${ticket.kode_tiket}`,
                              });
                            }
                          }}
                          disabled={!ticket.berkas_url}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors disabled:opacity-60"
                        >
                          {ticket.berkas_url ? (
                            <Eye className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                          ) : (
                            <Paperclip className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                          )}
                          <span className="truncate max-w-[200px]">{ticket.berkas_nama}</span>
                        </button>
                      )}
                    </div>

                    {isExpanded && detailItems.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-zinc-100">
                        {detailItems.map((item, idx) => (
                          <div key={`${ticket.id}-det-${idx}`} className="text-xs">
                            <p className="text-[11px] text-zinc-400">{item.label}</p>
                            <p className="text-zinc-900 font-medium break-words">{item.value}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
