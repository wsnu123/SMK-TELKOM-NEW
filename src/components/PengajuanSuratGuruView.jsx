import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  History,
  Paperclip,
  Printer,
  Search,
  Send,
} from 'lucide-react';
import DynamicLayananForm from './DynamicLayananForm';
import {
  getSchemasByKategori,
  KATEGORI_PEMOHON_META,
  parseDetailIsian,
} from '../seeds/layananSuratSchemas';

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

function getQuietStatusTextClass(status) {
  switch (status) {
    case 'Disetujui':
      return 'text-emerald-700';
    case 'Diproses':
      return 'text-amber-700';
    case 'Ditolak':
      return 'text-[#CD0B20]';
    default:
      return 'text-zinc-600';
  }
}

export default function PengajuanSuratGuruView({
  user,
  guruList = [],
  pegawaiList = [],
  siswaList = [],
  siswaIndividuList = [],
  tickets = [],
  onSubmitTicket,
  onPreviewAttachment,
  onOpenSertifikat,
  onPrintResi,
  onPrintTicket = null,
  onOpenPublicPortal,
}) {
  const [activeTab, setActiveTab] = useState('ajukan'); // 'ajukan' | 'riwayat'
  const [formCategory, setFormCategory] = useState('guru'); // 'guru' | 'siswa-alumni' | 'mahasiswa'
  const [lastSubmitted, setLastSubmitted] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedIds, setExpandedIds] = useState({});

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
    <div className="space-y-4 lg:space-y-9">
      {/* Header Tenang & Lega */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 leading-tight">
            <span className="lg:hidden">Surat Lainnya</span>
            <span className="hidden lg:inline">Pengajuan Surat</span>
          </h1>
          <p className="hidden lg:block text-sm text-zinc-500 max-w-2xl">
            Ajukan surat tugas, keterangan aktif mengajar, izin/cuti, atau surat kegiatan.{' '}
            <span className="font-mono text-zinc-600">NIP {user?.nip}</span>
          </p>
        </div>

        <div className="hidden lg:flex flex-wrap items-center gap-3 shrink-0">
          {onOpenPublicPortal && (
            <button
              type="button"
              onClick={onOpenPublicPortal}
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 hover:border-zinc-400 hover:text-zinc-950 rounded-lg transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 text-zinc-400" aria-hidden="true" />
              <span>Lacak Resi</span>
            </button>
          )}
          {onOpenSertifikat && (
            <button
              type="button"
              onClick={onOpenSertifikat}
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-medium text-zinc-800 bg-white border border-zinc-300 hover:border-[#CD0B20] hover:text-[#CD0B20] rounded-lg transition-colors whitespace-nowrap"
            >
              <Award className="w-4 h-4 text-[#CD0B20]" aria-hidden="true" />
              <span>Setor Sertifikat</span>
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan Mobile Sederhana (Ramah Lansia) */}
      <section
        aria-label="Ringkasan Surat Lainnya"
        className="lg:hidden bg-white rounded-2xl border border-zinc-200 grid grid-cols-3 divide-x divide-zinc-200 py-3.5 text-center shadow-xs"
      >
        <div>
          <p className="text-[13px] font-semibold text-zinc-600">Total</p>
          <p className="font-display text-[26px] font-bold text-zinc-950 tabular-nums leading-tight mt-0.5">
            {stats.total}
          </p>
        </div>
        <div>
          <p className="text-[13px] font-semibold text-zinc-600">Diproses</p>
          <p className="font-display text-[26px] font-bold text-[#CD0B20] tabular-nums leading-tight mt-0.5">
            {stats.menunggu}
          </p>
        </div>
        <div>
          <p className="text-[13px] font-semibold text-zinc-600">Selesai</p>
          <p className="font-display text-[26px] font-bold text-emerald-700 tabular-nums leading-tight mt-0.5">
            {stats.disetujui}
          </p>
        </div>
      </section>

      {/* Ringkasan Angka Terbuka Desktop */}
      <section
        aria-label="Ringkasan Pengajuan Surat"
        className="hidden lg:grid border-y border-zinc-200/90 py-6 grid-cols-1 sm:grid-cols-3 gap-x-8 gap-y-6 sm:divide-x sm:divide-zinc-200/80"
      >
        <div>
          <p className="text-sm text-zinc-500">Total Pengajuan</p>
          <p className="font-display text-3xl sm:text-4xl font-semibold text-zinc-950 tabular-nums mt-2 leading-none">
            {stats.total}
          </p>
          <p className="text-xs text-zinc-500 mt-2.5">Terhubung kode resi pelacakan</p>
        </div>
        <div className="sm:pl-8">
          <p className="text-sm text-zinc-500">Diproses Tata Usaha</p>
          <p className="font-display text-3xl sm:text-4xl font-semibold text-amber-700 tabular-nums mt-2 leading-none">
            {stats.menunggu}
          </p>
          <p className="text-xs text-zinc-500 mt-2.5">Menunggu verifikasi &amp; penomoran</p>
        </div>
        <div className="sm:pl-8">
          <p className="text-sm text-zinc-500">Disetujui / Terbit</p>
          <p className="font-display text-3xl sm:text-4xl font-semibold text-emerald-700 tabular-nums mt-2 leading-none">
            {stats.disetujui}
          </p>
          <p className="text-xs text-zinc-500 mt-2.5">Siap diambil di ruang TU</p>
        </div>
      </section>

      {/* Banner Konfirmasi Pengajuan Berhasil */}
      {lastSubmitted && (
        <section
          role="status"
          className="bg-white border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-950">
                Pengajuan berhasil dikirim ke Tata Usaha
              </p>
              <p className="text-xs sm:text-sm text-zinc-600">
                {lastSubmitted.jenis_layanan} · Resi:{' '}
                <strong className="font-mono text-zinc-950">{lastSubmitted.kode_tiket}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopyCode(lastSubmitted.kode_tiket)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:border-zinc-400 rounded-lg transition-colors whitespace-nowrap"
            >
              {copiedCode === lastSubmitted.kode_tiket ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Disalin</span>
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
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-zinc-800 bg-white border border-zinc-300 hover:border-zinc-400 rounded-lg transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cetak Resi</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveTab('riwayat');
                setLastSubmitted(null);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lihat Riwayat</span>
            </button>
          </div>
        </section>
      )}

      {/* Navigasi Tab Besar di Mobile & Garis Bawah di Desktop */}
      <div className="lg:hidden grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-zinc-200/80" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ajukan'}
          onClick={() => setActiveTab('ajukan')}
          className={`h-12 rounded-xl text-[15px] font-bold transition-all cursor-pointer ${
            activeTab === 'ajukan' ? 'bg-[#CD0B20] text-white shadow-sm' : 'text-zinc-700'
          }`}
        >
          Buat Baru
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'riwayat'}
          onClick={() => setActiveTab('riwayat')}
          className={`h-12 rounded-xl text-[15px] font-bold transition-all cursor-pointer ${
            activeTab === 'riwayat' ? 'bg-[#CD0B20] text-white shadow-sm' : 'text-zinc-700'
          }`}
        >
          Riwayat ({stats.total})
        </button>
      </div>

      <div className="hidden lg:flex border-b border-zinc-200/90 flex-wrap items-center justify-between gap-4">
        <div role="tablist" aria-label="Menu Pengajuan Surat" className="flex items-center gap-7">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ajukan'}
            onClick={() => setActiveTab('ajukan')}
            className={`pb-3 text-sm border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'ajukan'
                ? 'border-[#CD0B20] text-zinc-950 font-semibold'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Ajukan Surat Baru
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'riwayat'}
            onClick={() => setActiveTab('riwayat')}
            className={`pb-3 text-sm border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
              activeTab === 'riwayat'
                ? 'border-[#CD0B20] text-zinc-950 font-semibold'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <span>Riwayat Saya</span>
            <span className="font-mono text-xs tabular-nums text-zinc-400">{stats.total}</span>
          </button>
        </div>

        {activeTab === 'ajukan' && (
          <div className="flex items-center gap-5 pb-2.5 text-xs">
            {[
              { id: 'guru', label: `Guru & Pegawai (${getSchemasByKategori('guru').length})` },
              { id: 'siswa-alumni', label: `Siswa & Alumni (${getSchemasByKategori('siswa-alumni').length})` },
              { id: 'mahasiswa', label: `Mahasiswa (${getSchemasByKategori('mahasiswa').length})` },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFormCategory(cat.id)}
                className={`transition-colors whitespace-nowrap ${
                  formCategory === cat.id
                    ? 'text-[#CD0B20] font-semibold'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Pemilah Kategori Surat di Mobile (Guru / Siswa / Mahasiswa) */}
      {activeTab === 'ajukan' && (
        <div className="lg:hidden grid grid-cols-3 gap-2">
          {[
            { id: 'guru', label: 'Guru' },
            { id: 'siswa-alumni', label: 'Siswa' },
            { id: 'mahasiswa', label: 'Mahasiswa' },
          ].map((cat) => (
            <button
              key={`mob-cat-${cat.id}`}
              type="button"
              onClick={() => setFormCategory(cat.id)}
              className={`h-11 rounded-xl border text-[14px] font-bold transition-all cursor-pointer ${
                formCategory === cat.id
                  ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                  : 'bg-white border-zinc-200 text-zinc-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {/* Konten Tab */}
      {activeTab === 'ajukan' ? (
        <DynamicLayananForm
          key={formCategory}
          kategori={formCategory}
          defaultValues={guruDefaultValues}
          guruList={guruList}
          pegawaiList={pegawaiList}
          siswaList={siswaList}
          siswaIndividuList={siswaIndividuList}
          onSubmitTicket={handleFormSubmit}
          onPreviewKartuIjazah={onPrintTicket}
        />
      ) : (
        <section className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search
                  className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode resi, jenis surat, atau perihal..."
                  className="w-full h-9 pl-9 pr-3 text-sm bg-zinc-50/70 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#CD0B20] outline-none"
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

            <span className="text-xs font-mono tabular-nums text-zinc-400">
              {filteredMyTickets.length} pengajuan
            </span>
          </div>

          {filteredMyTickets.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-3">
              <FileText className="w-6 h-6 text-zinc-300 mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-zinc-900">
                  Belum ada riwayat pengajuan
                </p>
                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                  Pengajuan surat tugas, keterangan aktif, atau izin/cuti yang Anda kirim akan tercatat di sini beserta status verifikasi TU.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('ajukan')}
                className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ajukan Surat Sekarang</span>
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
                  <article
                    key={ticket.id}
                    className="px-6 py-5 space-y-3 hover:bg-zinc-50/50 transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                          <span className="font-mono font-semibold text-zinc-900">
                            {ticket.kode_tiket}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{katMeta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ticket.unit_tujuan}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-zinc-400">
                            {formatWaktuSingkat(ticket.created_at)}
                          </span>
                        </div>
                        <h3 className="text-[15px] font-semibold text-zinc-950">
                          {ticket.jenis_layanan}
                        </h3>
                        <p className="text-sm text-zinc-600 leading-relaxed">{ticket.perihal}</p>
                      </div>

                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${getQuietStatusTextClass(
                          status
                        )}`}
                      >
                        {status}
                      </span>
                    </div>

                    {(ticket.nomor_registrasi || ticket.catatan_admin) && (
                      <div className="border-l-2 border-zinc-200 pl-3.5 text-xs space-y-1 text-zinc-600">
                        {ticket.nomor_registrasi && (
                          <p>
                            Nomor Surat:{' '}
                            <strong className="font-mono text-zinc-950">
                              {ticket.nomor_registrasi}
                            </strong>
                          </p>
                        )}
                        {ticket.catatan_admin && (
                          <p>
                            Catatan TU: <span className="text-zinc-800">{ticket.catatan_admin}</span>
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(ticket.kode_tiket)}
                        className="inline-flex items-center gap-1.5 font-medium text-zinc-600 hover:text-zinc-950 transition-colors"
                      >
                        {copiedCode === ticket.kode_tiket ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span>Disalin</span>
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
                          className="inline-flex items-center gap-1.5 font-medium text-zinc-600 hover:text-[#CD0B20] transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cetak Resi</span>
                        </button>
                      )}

                      {detailItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(ticket.id)}
                          className="inline-flex items-center gap-1 font-medium text-zinc-600 hover:text-zinc-950 transition-colors"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {isExpanded ? 'Tutup Rincian' : `Rincian (${detailItems.length})`}
                          </span>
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
                          className="inline-flex items-center gap-1.5 font-medium text-[#CD0B20] hover:underline disabled:text-zinc-400 disabled:no-underline"
                        >
                          {ticket.berkas_url ? (
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span className="truncate max-w-[200px]">{ticket.berkas_nama}</span>
                        </button>
                      )}
                    </div>

                    {isExpanded && detailItems.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-zinc-100">
                        {detailItems.map((item, idx) => (
                          <div key={`${ticket.id}-det-${idx}`} className="text-xs">
                            <p className="text-zinc-400">{item.label}</p>
                            <p className="text-zinc-900 font-medium break-words mt-0.5">
                              {item.value}
                            </p>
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
