import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  FileCheck2,
  FileSearch,
  FileText,
  GraduationCap,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  ensureUniqueSequentialSurat,
  generateAutoNomorSurat,
  getDefaultForwardLabelForSurat,
  isPendingSuratMasukStatus,
  KEPALA_TU_CONFIG,
  STATUS_TIKET_TAMU_OPTIONS,
  UNIT_OPTIONS,
  WAKA_PEJABAT_CONFIG,
} from '../firebase';
import { KATEGORI_PEMOHON_META, LAYANAN_SURAT_SCHEMAS, parseDetailIsian } from '../seeds/layananSuratSchemas';
import { buildDynamicPohOptions } from '../seeds/pegawaiDirectory';
import { buildStudentDirectory, formatStudentNisNisn } from '../utils/directoryAutoFill';
import { extractKartuSyaratIjazahData } from '../utils/exportAndPrint';
import PenandatanganFieldset, { createDefaultPenandatangan } from './PenandatanganFieldset';
import KelolaSyaratKelulusanPanel from './KelolaSyaratKelulusanPanel';

const BULAN_SHORT = [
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

function formatTanggalRingkas(isoString) {
  if (!isoString) return '';
  const match = String(isoString).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(isoString);
  const [, year, month, day] = match;
  return `${day} ${BULAN_SHORT[Number(month) - 1] || month} ${year}`;
}

function getUnifiedStatusStyle(status) {
  switch (status) {
    case 'Diteruskan ke Kepsek':
      return {
        wrap: 'bg-red-50 text-[#CD0B20] border-red-200/80',
        label: 'Ke Kepsek',
      };
    case 'Diteruskan ke POH KS':
      return {
        wrap: 'bg-amber-50 text-amber-800 border-amber-200/80',
        label: 'Ke POH KS',
      };
    case 'Diteruskan ke Waka':
      return {
        wrap: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
        label: 'Ke Waka',
      };
    case 'Didisposisi':
      return {
        wrap: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        label: 'Didisposisi',
      };
    case 'Disetujui':
      return {
        wrap: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        label: 'Disetujui',
      };
    case 'Selesai':
      return {
        wrap: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        label: 'Selesai',
      };
    case 'Diproses':
      return {
        wrap: 'bg-amber-50 text-amber-800 border-amber-200/80',
        label: 'Diproses',
      };
    case 'Ditolak':
      return {
        wrap: 'bg-red-50 text-[#CD0B20] border-red-200/80',
        label: 'Ditolak',
      };
    case 'Menunggu ACC':
      return {
        wrap: 'bg-amber-50 text-amber-800 border-amber-200/80',
        label: 'Menunggu ACC',
      };
    case 'Diterima':
      return {
        wrap: 'bg-sky-50 text-sky-700 border-sky-200/80',
        label: 'Diterima',
      };
    default:
      return {
        wrap: 'bg-sky-50 text-sky-700 border-sky-200/80',
        label: status || 'Diajukan',
      };
  }
}

const PERMINTAAN_LAYANAN_FILTERS = [
  {
    id: 'surat-siswa-aktif',
    label: 'Surat Keterangan Siswa Aktif',
    group: 'Siswa & Alumni',
    Icon: GraduationCap,
  },
  {
    id: 'pengganti-kartu-pelajar',
    label: 'Surat Pengganti Kartu Pelajar',
    group: 'Siswa & Alumni',
    Icon: CreditCard,
  },
  {
    id: 'tidak-ada-un',
    label: 'Surat Keterangan Tidak Ada UN / SKHUN',
    group: 'Siswa & Alumni',
    Icon: FileCheck2,
  },
  {
    id: 'surat-skkb-telu',
    label: 'Surat SKKB Tel-U',
    group: 'Siswa & Alumni',
    Icon: ShieldCheck,
  },
  {
    id: 'surat-skkb-utbk',
    label: 'Surat SKKB UTBK',
    group: 'Siswa & Alumni',
    Icon: Award,
  },
  {
    id: 'surat-skkb-alumni',
    label: 'Surat SKKB Alumni',
    group: 'Siswa & Alumni',
    Icon: ShieldCheck,
  },
  {
    id: 'kartu-syarat-ijazah',
    label: 'Kartu Syarat Pengambilan Ijazah Kelulusan',
    group: 'Siswa & Alumni',
    Icon: ClipboardCheck,
  },
  {
    id: 'permintaan-surat-mahasiswa',
    label: 'Surat Mahasiswa Observasi',
    group: 'Mahasiswa',
    Icon: BookOpen,
  },
  {
    id: 'mahasiswa-penelitian',
    label: 'Mahasiswa Penelitian',
    group: 'Mahasiswa',
    Icon: FileSearch,
  },
];

function resolvePermintaanLayananId(item) {
  const raw = item?.raw || {};
  const kode = String(raw.kode_formulir || raw.kode_layanan || '').trim().toLowerCase();
  const text = `${item?.title || ''} ${item?.subtitle || ''} ${raw.jenis_layanan || ''} ${raw.perihal || ''}`.toLowerCase();

  if (kode === 'surat-siswa-aktif' || text.includes('siswa aktif')) {
    return 'surat-siswa-aktif';
  }
  if (kode === 'pengganti-kartu-pelajar' || text.includes('kartu pelajar')) {
    return 'pengganti-kartu-pelajar';
  }
  if (
    kode === 'tidak-ada-un' ||
    text.includes('tidak ada un') ||
    text.includes('skhun') ||
    text.includes('ujian nasional')
  ) {
    return 'tidak-ada-un';
  }
  if (
    kode === 'kartu-syarat-ijazah' ||
    text.includes('kartu syarat') ||
    text.includes('pengambilan ijazah') ||
    text.includes('pengambilan ijasah') ||
    text.includes('dokumen kelulusan') ||
    text.includes('tracer study')
  ) {
    return 'kartu-syarat-ijazah';
  }
  if (
    kode === 'surat-skkb-alumni' ||
    ((text.includes('skkb') || text.includes('kelakuan baik')) && text.includes('alumni'))
  ) {
    return 'surat-skkb-alumni';
  }
  if (
    kode === 'surat-skkb-utbk' ||
    ((text.includes('skkb') || text.includes('kelakuan baik')) &&
      (text.includes('utbk') || text.includes('snbt')))
  ) {
    return 'surat-skkb-utbk';
  }
  if (
    kode === 'surat-skkb-telu' ||
    kode === 'surat-skkb' ||
    text.includes('skkb') ||
    text.includes('kelakuan baik') ||
    text.includes('berkelakuan baik')
  ) {
    return 'surat-skkb-telu';
  }
  if (
    kode === 'mahasiswa-penelitian' ||
    text.includes('mahasiswa penelitian') ||
    (text.includes('penelitian') && !text.includes('observasi'))
  ) {
    return 'mahasiswa-penelitian';
  }
  if (
    kode === 'permintaan-surat-mahasiswa' ||
    item?.category === 'mahasiswa' ||
    text.includes('mahasiswa') ||
    text.includes('observasi')
  ) {
    return 'permintaan-surat-mahasiswa';
  }
  return 'lainnya';
}

export default function PermohonanTamuAdminView({
  section = 'permintaan', // 'surat-masuk' | 'permintaan'
  tickets = [],
  suratMasukList = [],
  existingNomorList = [],
  pegawaiList = [],
  siswaIndividuList = [],
  syaratKelulusanList = [],
  currentUser = null,
  onSaveSyaratKelulusan = null,
  onDeleteSyaratKelulusan = null,
  onBulkUploadSyaratKelulusan = null,
  loading = false,
  onUpdateTicket,
  onDeleteTicket,
  onPrintTicket,
  onOpenAddSuratMasuk,
  onEditSuratMasuk,
  onForwardToKepsek,
  onForwardTicketToKepsek,
  onPrintSuratMasuk,
  onDeleteSuratMasuk,
  onPreviewAttachment,
  onNavigateDashboard,
  onOpenPublicPortal,
  canCrud = true,
  embedded = false,
}) {
  const isSuratMasukMode = section === 'surat-masuk';
  const [permintaanSubView, setPermintaanSubView] = useState('antrean'); // 'antrean' | 'kelulusan'
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [layananFilter, setLayananFilter] = useState('ALL');
  const [copiedId, setCopiedId] = useState(null);
  const [copiedDetail, setCopiedDetail] = useState(false);

  const [replyTarget, setReplyTarget] = useState(null);
  const [replyStatus, setReplyStatus] = useState('Diproses');
  const [replyNomor, setReplyNomor] = useState('');
  const [replyNote, setReplyNote] = useState('');
  const [replySig, setReplySig] = useState(() => createDefaultPenandatangan());
  const [replyKartuVerif, setReplyKartuVerif] = useState(null);
  const [editDataMode, setEditDataMode] = useState(false);
  const [editNamaPengirim, setEditNamaPengirim] = useState('');
  const [editInstansi, setEditInstansi] = useState('');
  const [editKontak, setEditKontak] = useState('');
  const [editUnitTujuan, setEditUnitTujuan] = useState(UNIT_OPTIONS[0]);
  const [editPerihal, setEditPerihal] = useState('');
  const [editDetailItems, setEditDetailItems] = useState([]);
  const [editStudentSearch, setEditStudentSearch] = useState('');
  const [forwardToKepsekChecked, setForwardToKepsekChecked] = useState(false);
  const [forwardTargetRole, setForwardTargetRole] = useState('kepsek');
  const [forwardWakaUnit, setForwardWakaUnit] = useState('ALL');
  const [savingReply, setSavingReply] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { allStudents: studentDirectory } = useMemo(
    () => buildStudentDirectory(siswaIndividuList, []),
    [siswaIndividuList]
  );

  const matchedEditStudents = useMemo(() => {
    const q = editStudentSearch.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    return (studentDirectory || [])
      .filter(
        (s) =>
          String(s.nama || '').toLowerCase().includes(q) ||
          String(s.nis || '').toLowerCase().includes(q) ||
          String(s.nisn || '').toLowerCase().includes(q) ||
          String(s.kelas || '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [editStudentSearch, studentDirectory]);

  // Pisahkan data sesuai menu:
  // - 'surat-masuk': khusus Surat Masuk dinas/instansi (ke Kepala Sekolah)
  // - 'permintaan': khusus Permintaan Surat Siswa & Alumni serta Mahasiswa
  const unifiedItems = useMemo(() => {
    const isPermintaanCategory = (kat) => kat === 'siswa-alumni' || kat === 'mahasiswa';

    const mappedSurat = suratMasukList
      .filter((s) => {
        const isPermintaan = isPermintaanCategory(s.kategori_surat_masuk);
        return isSuratMasukMode ? !isPermintaan : isPermintaan;
      })
      .map((s) => {
        const katKey =
          s.kategori_surat_masuk === 'siswa-alumni' || s.kategori_surat_masuk === 'mahasiswa'
            ? s.kategori_surat_masuk
            : 'kepsek';
        const katLabel =
          katKey === 'siswa-alumni'
            ? 'Siswa & Alumni'
            : katKey === 'mahasiswa'
            ? 'Mahasiswa'
            : 'Surat ke Kepsek';

        return {
          kind: 'surat',
          key: `surat-${s.id}`,
          id: s.id,
          raw: s,
          sortDate: s.created_at || `${s.tgl_surat_masuk || s.tgl_surat || '2026-01-01'}T12:00:00Z`,
          category: katKey,
          categoryLabel: katLabel,
          senderName: s.asal_surat || 'Instansi Pengirim',
          senderSub: s.ditujukan_kepada_utama || 'Kepala Sekolah & Petugas Administrasi',
          contact: s.sifat_surat && s.sifat_surat !== 'Biasa' ? `Sifat: ${s.sifat_surat}` : '',
          title: s.perihal || 'Surat Masuk Dinas',
          subtitle: s.lampiran && s.lampiran !== '-' ? `Lampiran: ${s.lampiran}` : '',
          code: s.nomor_surat || `#${s.no_urut || '-'}`,
          unit: s.unit_pengirim || 'Umum/UM',
          dateLabel: formatTanggalRingkas(s.tgl_surat_masuk || s.tgl_surat),
          status: s.status_surat || 'Diteruskan ke Kepsek',
          berkas_nama: s.berkas_nama || null,
          berkas_tipe: s.berkas_tipe || '',
          berkas_url: s.berkas_url || null,
          catatan_admin: null,
          officialNomor: null,
          detailCount: 0,
        };
      });

    const mappedTickets = isSuratMasukMode
      ? []
      : tickets
          .filter((t) => t.kategori_pemohon === 'siswa-alumni' || t.kategori_pemohon === 'mahasiswa')
          .map((t) => {
            const katKey = t.kategori_pemohon;
            const katMeta = KATEGORI_PEMOHON_META[katKey] || KATEGORI_PEMOHON_META['siswa-alumni'];
            const hasOfficialNomor =
              t.nomor_registrasi &&
              (t.status_tiket === 'Disetujui' || t.nomor_registrasi !== t.nomor_surat_tamu);

            return {
              kind: 'ticket',
              key: `ticket-${t.id}`,
              id: t.id,
              raw: t,
              sortDate: t.created_at || '2026-01-01T00:00:00Z',
              category: katKey,
              categoryLabel: katMeta.label,
              senderName: t.nama_pengirim || 'Pemohon',
              senderSub: t.instansi || '',
              contact: t.kontak || '',
              title: t.jenis_layanan || 'Permohonan Layanan',
              subtitle: t.perihal || '',
              code: t.kode_tiket || t.id,
              unit: t.unit_tujuan || 'Umum/UM',
              dateLabel: formatTanggalRingkas(t.created_at),
              status: t.status_tiket || 'Diajukan',
              berkas_nama: t.berkas_nama || null,
              berkas_tipe: t.berkas_tipe || '',
              berkas_url: t.berkas_url || null,
              catatan_admin: t.catatan_admin || null,
              officialNomor: hasOfficialNomor ? t.nomor_registrasi : null,
              detailCount: parseDetailIsian(t.detail_isian).length,
              sudahDikirimKepsek: Boolean(t.dikirim_ke_kepsek),
            };
          });

    return [...mappedSurat, ...mappedTickets].sort((a, b) =>
      String(b.sortDate || '').localeCompare(String(a.sortDate || ''))
    );
  }, [isSuratMasukMode, suratMasukList, tickets]);

  const summary = useMemo(() => {
    const keKepsek = unifiedItems.filter((item) =>
      isPendingSuratMasukStatus(item.status)
    ).length;
    const menungguProses = unifiedItems.filter(
      (item) =>
        item.status === 'Diajukan' ||
        item.status === 'Diproses' ||
        item.status === 'Diterima'
    ).length;
    const selesaiDisetujui = unifiedItems.filter(
      (item) =>
        item.status === 'Disetujui' ||
        item.status === 'Didisposisi' ||
        item.status === 'Selesai'
    ).length;
    const ditolak = unifiedItems.filter((item) => item.status === 'Ditolak').length;
    const siswaAlumni = unifiedItems.filter((item) => item.category === 'siswa-alumni').length;
    const mahasiswa = unifiedItems.filter((item) => item.category === 'mahasiswa').length;

    return {
      total: unifiedItems.length,
      keKepsek,
      menungguProses,
      selesaiDisetujui,
      ditolak,
      siswaAlumni,
      mahasiswa,
    };
  }, [unifiedItems]);

  const layananStats = useMemo(() => {
    const counts = { ALL: unifiedItems.length };
    const pending = { ALL: 0 };
    for (const opt of PERMINTAAN_LAYANAN_FILTERS) {
      if (opt.id !== 'ALL') {
        counts[opt.id] = 0;
        pending[opt.id] = 0;
      }
    }
    unifiedItems.forEach((item) => {
      const lid = resolvePermintaanLayananId(item);
      const isPending =
        item.status === 'Diajukan' || item.status === 'Diproses' || item.status === 'Diterima';
      if (isPending) pending.ALL += 1;
      if (counts[lid] !== undefined) {
        counts[lid] += 1;
        if (isPending) pending[lid] += 1;
      }
    });
    return { counts, pending };
  }, [unifiedItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedItems.filter((item) => {
      if (!isSuratMasukMode && layananFilter !== 'ALL') {
        if (resolvePermintaanLayananId(item) !== layananFilter) return false;
      }
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(item.code || '').toLowerCase().includes(q) ||
        String(item.senderName || '').toLowerCase().includes(q) ||
        String(item.senderSub || '').toLowerCase().includes(q) ||
        String(item.title || '').toLowerCase().includes(q) ||
        String(item.subtitle || '').toLowerCase().includes(q) ||
        String(item.unit || '').toLowerCase().includes(q)
      );
    });
  }, [unifiedItems, isSuratMasukMode, searchQuery, statusFilter, layananFilter]);

  const handleCopyCode = async (key, text) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text || '');
      }
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Abaikan
    }
  };

  const handleCopyFormData = async (ticket, detailItems) => {
    const lines = [
      `${ticket.jenis_layanan} (${ticket.kode_tiket})`,
      `Pemohon: ${ticket.nama_pengirim} — ${ticket.instansi}`,
      `Kontak: ${ticket.kontak}`,
      ...detailItems.map((item) => `${item.label}: ${item.value}`),
    ];
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(lines.join('\n'));
      }
      setCopiedDetail(true);
      window.setTimeout(() => setCopiedDetail(false), 1800);
    } catch {
      // Abaikan
    }
  };

  const buildAutoNomorForTicket = (ticket) => {
    if (!ticket) return '';
    const today =
      ticket.tgl_penandatanganan ||
      new Date().toISOString().slice(0, 10);
    const unit = UNIT_OPTIONS.includes(ticket.unit_tujuan)
      ? ticket.unit_tujuan
      : UNIT_OPTIONS[0];
    const ticketRecords = (tickets || [])
      .filter((t) => t && t.nomor_registrasi)
      .map((t) => {
        const reg = String(t.nomor_registrasi || '').trim();
        const seqMatch = reg.match(/SMKTEL\.(\d+)/i);
        return {
          id: t.id || t.kode_tiket,
          no_urut: seqMatch ? seqMatch[1] : '',
          nomor_surat: reg,
        };
      });
    const combinedExisting = [...(existingNomorList || []), ...ticketRecords];
    const uniquePair = ensureUniqueSequentialSurat({
      mode: 'keluar',
      unit,
      tglSurat: today,
      desiredNoUrut: '',
      desiredNomorSurat: '',
      existingList: combinedExisting,
      excludeId: ticket.id || ticket.kode_tiket || null,
    });
    return uniquePair.nomor_surat || generateAutoNomorSurat('001', unit, today);
  };

  const isKartuIjazahTicket = (ticket) => {
    if (!ticket) return false;
    const kode = String(ticket.kode_formulir || ticket.kode_layanan || '').trim().toLowerCase();
    const txt = `${ticket.jenis_layanan || ''} ${ticket.perihal || ''}`.toLowerCase();
    return (
      kode === 'kartu-syarat-ijazah' ||
      txt.includes('kartu syarat') ||
      txt.includes('pengambilan ijazah') ||
      txt.includes('pengambilan ijasah') ||
      txt.includes('dokumen kelulusan') ||
      txt.includes('tracer study')
    );
  };

  const KARTU_MANAGED_DETAIL_KEYS = useMemo(
    () =>
      new Set([
        'status_administrasi',
        'tanggal_administrasi',
        'petugas_administrasi',
        'status_perpustakaan',
        'tanggal_perpustakaan',
        'petugas_perpustakaan',
        'status_tracer_study',
        'link_tracer_study',
        'tanggal_tracer_study',
        'petugas_tracer_study',
      ]),
    []
  );

  const KARTU_MANAGED_DETAIL_LABELS = useMemo(
    () =>
      new Set([
        'status administrasi',
        'tanggal verifikasi administrasi (opsional)',
        'tanggal verifikasi administrasi',
        'petugas administrasi (opsional)',
        'petugas administrasi',
        'status bebas perpustakaan',
        'tanggal bebas perpustakaan (opsional)',
        'tanggal bebas perpustakaan',
        'petugas perpustakaan (opsional)',
        'petugas perpustakaan',
        'status pengisian link tracer study',
        'link / bukti pengisian tracer study (opsional)',
        'link / bukti pengisian tracer study',
        'tanggal verifikasi tracer study (opsional)',
        'tanggal verifikasi tracer study',
        'petugas tracer study (opsional)',
        'petugas tracer study',
      ]),
    []
  );

  const buildEditableDetailItemsForTicket = (ticket) => {
    const existing = parseDetailIsian(ticket?.detail_isian).map((it, idx) => ({
      key: String(it?.key || `field_${idx}`).trim(),
      label: String(it?.label || it?.key || `Kolom ${idx + 1}`).trim(),
      value: String(it?.value ?? ''),
      type: 'text',
      fromExisting: true,
    }));

    const isKartu = isKartuIjazahTicket(ticket);
    const layananId = resolvePermintaanLayananId({
      raw: ticket,
      title: ticket?.jenis_layanan,
      subtitle: ticket?.perihal,
      category: ticket?.kategori_pemohon,
    });
    const schema = LAYANAN_SURAT_SCHEMAS.find(
      (s) =>
        s.id === String(ticket?.kode_formulir || '').trim().toLowerCase() ||
        s.id === layananId
    );

    const filteredExisting = isKartu
      ? existing.filter(
          (it) =>
            !KARTU_MANAGED_DETAIL_KEYS.has(String(it.key || '').toLowerCase()) &&
            !KARTU_MANAGED_DETAIL_LABELS.has(String(it.label || '').toLowerCase())
        )
      : existing;

    if (!schema) {
      return filteredExisting;
    }

    const usedIndexes = new Set();
    const merged = [];

    for (const f of schema.fields || []) {
      if (f.type === 'file') continue;
      if (isKartu && KARTU_MANAGED_DETAIL_KEYS.has(String(f.name || '').toLowerCase())) continue;

      const matchIdx = filteredExisting.findIndex((it, idx) => {
        if (usedIndexes.has(idx)) return false;
        const k = String(it.key || '').toLowerCase();
        const l = String(it.label || '').toLowerCase();
        return (
          k === String(f.name || '').toLowerCase() ||
          l === String(f.label || '').toLowerCase()
        );
      });

      if (matchIdx !== -1) {
        usedIndexes.add(matchIdx);
        merged.push({
          key: f.name,
          label: f.label || filteredExisting[matchIdx].label,
          value: filteredExisting[matchIdx].value,
          type: f.type || 'text',
          placeholder: f.placeholder || '',
          fullWidth: Boolean(f.fullWidth),
          fromExisting: true,
        });
      } else {
        const directFallback =
          f.name === 'nama'
            ? ticket?.nama_pengirim || ''
            : f.name === 'no_hp'
            ? ticket?.kontak || ''
            : ticket?.[f.name] || '';
        merged.push({
          key: f.name,
          label: f.label,
          value: String(directFallback || ''),
          type: f.type || 'text',
          placeholder: f.placeholder || '',
          fullWidth: Boolean(f.fullWidth),
          fromExisting: false,
        });
      }
    }

    filteredExisting.forEach((it, idx) => {
      if (!usedIndexes.has(idx)) {
        merged.push(it);
      }
    });

    return merged;
  };

  const openReplyModal = (ticket, options = {}) => {
    setCopiedDetail(false);
    setReplyTarget(ticket);
    setEditDataMode(Boolean(options.startEditing));
    setEditStudentSearch('');
    setEditNamaPengirim(ticket.nama_pengirim || '');
    setEditInstansi(ticket.instansi || '');
    setEditKontak(ticket.kontak || '');
    setEditUnitTujuan(
      UNIT_OPTIONS.includes(ticket.unit_tujuan) ? ticket.unit_tujuan : UNIT_OPTIONS[0]
    );
    setEditPerihal(ticket.perihal || '');
    setEditDetailItems(buildEditableDetailItemsForTicket(ticket));
    setReplyStatus(
      ticket.status_tiket === 'Diajukan' ? 'Disetujui' : ticket.status_tiket || 'Diproses'
    );
    const existingSavedNomor =
      ticket.nomor_registrasi && ticket.nomor_registrasi !== ticket.nomor_surat_tamu
        ? String(ticket.nomor_registrasi).trim()
        : '';
    setReplyNomor(existingSavedNomor || buildAutoNomorForTicket(ticket));
    setReplyNote(ticket.catatan_admin || '');
    setReplySig(
      createDefaultPenandatangan({
        ...ticket,
        tgl_penandatanganan:
          ticket.tgl_penandatanganan ||
          (ticket.created_at ? String(ticket.created_at).slice(0, 10) : ''),
      })
    );
    if (isKartuIjazahTicket(ticket)) {
      const parsed = extractKartuSyaratIjazahData(ticket);
      setReplyKartuVerif({
        administrasi: {
          done: parsed.administrasi.done,
          tanggal: parsed.administrasi.tanggalIso || parsed.administrasi.tanggal || '',
          petugas: parsed.administrasi.petugas || '',
        },
        perpustakaan: {
          done: parsed.perpustakaan.done,
          tanggal: parsed.perpustakaan.tanggalIso || parsed.perpustakaan.tanggal || '',
          petugas: parsed.perpustakaan.petugas || '',
        },
        tracer_study: {
          done: parsed.tracer_study.done,
          tanggal: parsed.tracer_study.tanggalIso || parsed.tracer_study.tanggal || '',
          petugas: parsed.tracer_study.petugas || '',
          link: parsed.tracer_study.link || '',
        },
      });
    } else {
      setReplyKartuVerif(null);
    }
    setForwardToKepsekChecked(false);
    setForwardTargetRole('kepsek');
    setForwardWakaUnit('ALL');
  };

  const handleEditDetailChange = (index, nextValue) => {
    setEditDetailItems((prev) => {
      const target = prev[index];
      if (!target) return prev;
      const oldVal = String(target.value || '').trim();
      const newVal = String(nextValue ?? '');
      const keyLower = String(target.key || '').toLowerCase();

      if (keyLower === 'nama') {
        setEditNamaPengirim(newVal);
      } else if (keyLower === 'no_hp') {
        setEditKontak(newVal);
      }

      if (
        oldVal &&
        oldVal.length >= 3 &&
        newVal.trim() &&
        ['nama', 'nis', 'nisn', 'nis_nisn', 'kelas', 'kelas_program', 'nim_semester'].includes(keyLower)
      ) {
        setEditPerihal((prevPerihal) =>
          prevPerihal && prevPerihal.includes(oldVal)
            ? prevPerihal.replace(oldVal, newVal.trim())
            : prevPerihal
        );
      }

      return prev.map((it, idx) => (idx === index ? { ...it, value: newVal } : it));
    });
  };

  const handleApplyStudentFromInduk = (student) => {
    if (!student) return;
    const idCode = formatStudentNisNisn(student);
    const kelasProgram = student.kelas
      ? student.program_keahlian
        ? `${student.kelas} / ${student.program_keahlian}`
        : student.kelas
      : '';
    const prevNama = String(editNamaPengirim || '').trim();
    const nextNama = String(student.nama || '').trim();

    if (nextNama) {
      setEditNamaPengirim(nextNama);
      if (prevNama && prevNama.length >= 3) {
        setEditPerihal((prevP) =>
          prevP && prevP.includes(prevNama) ? prevP.replace(prevNama, nextNama) : prevP
        );
      }
    }
    if (student.kelas) {
      setEditInstansi((prevInst) =>
        /^siswa\b/i.test(String(prevInst || '').trim())
          ? `Siswa ${student.kelas} · SMK Telkom Purwokerto`
          : prevInst
      );
    }

    setEditDetailItems((prev) =>
      prev.map((it) => {
        const k = String(it.key || '').toLowerCase();
        const oldVal = String(it.value || '').trim();
        let nextVal = it.value;
        if (k === 'nama' && nextNama) nextVal = nextNama;
        else if (k === 'nis_nisn' && idCode) nextVal = idCode;
        else if (k === 'nis' && (student.nis || idCode)) nextVal = student.nis || idCode;
        else if (k === 'nisn' && student.nisn) nextVal = student.nisn;
        else if (k === 'kelas' && student.kelas) nextVal = student.kelas;
        else if (k === 'kelas_program' && kelasProgram) nextVal = kelasProgram;
        else if (k === 'tingkat_kelas' && student.kelas) nextVal = student.kelas;
        else if (k === 'program_keahlian' && student.program_keahlian) nextVal = student.program_keahlian;
        else if (k === 'kompetensi_keahlian' && student.kompetensi_keahlian) nextVal = student.kompetensi_keahlian;
        else if (k === 'jurusan' && (student.jurusan || student.kompetensi_keahlian)) {
          nextVal = student.jurusan || student.kompetensi_keahlian;
        } else if (k === 'tempat_tanggal_lahir' && student.tempat_tanggal_lahir) {
          nextVal = student.tempat_tanggal_lahir;
        } else if (k === 'nama_orang_tua' && student.nama_orang_tua) {
          nextVal = student.nama_orang_tua;
        } else if (k === 'alamat' && student.alamat) {
          nextVal = student.alamat;
        }

        if (
          oldVal &&
          oldVal.length >= 3 &&
          nextVal &&
          nextVal !== oldVal &&
          ['nis', 'nisn', 'nis_nisn', 'kelas', 'kelas_program'].includes(k)
        ) {
          setEditPerihal((prevP) =>
            prevP && prevP.includes(oldVal) ? prevP.replace(oldVal, String(nextVal).trim()) : prevP
          );
        }
        return { ...it, value: nextVal };
      })
    );
    setEditStudentSearch('');
  };

  const serializeDetailItemsSafely = (items) => {
    const clean = (items || [])
      .map((it) => ({
        key: String(it?.key || '').trim(),
        label: String(it?.label || '').trim(),
        value: String(it?.value ?? '').trim(),
      }))
      .filter((it) => it.label && it.value);
    let serialized = JSON.stringify(clean);
    if (serialized.length <= 5950) return serialized;
    const trimmed = clean.map((it) => ({
      ...it,
      value: it.value.length > 350 ? `${it.value.slice(0, 347)}...` : it.value,
    }));
    while (trimmed.length > 1 && JSON.stringify(trimmed).length > 5950) {
      trimmed.shift();
    }
    serialized = JSON.stringify(trimmed);
    return serialized.length <= 5950 ? serialized : '[]';
  };

  const buildEditedTicketPayloadFields = () => {
    if (!replyTarget) return {};
    const cleanDetails = editDetailItems
      .map((it) => ({
        key: String(it.key || '').trim(),
        label: String(it.label || '').trim(),
        value: String(it.value ?? '').trim(),
      }))
      .filter((it) => it.label && it.value);

    const byKey = {};
    cleanDetails.forEach((it) => {
      if (it.key) byKey[it.key.toLowerCase()] = it.value;
    });

    const extraTopFields = {};
    Object.entries(byKey).forEach(([k, val]) => {
      if (k in replyTarget && !['id', 'kode_tiket', 'created_at', 'status_tiket'].includes(k)) {
        extraTopFields[k] = val;
      }
    });

    const nisNisnRaw = byKey.nis_nisn || '';
    const nisParts = nisNisnRaw
      ? nisNisnRaw.split('/').map((s) => s.trim()).filter(Boolean)
      : [];
    const resolvedNis = byKey.nis || nisParts[0] || undefined;
    const resolvedNisn = byKey.nisn || nisParts[1] || undefined;
    const resolvedKelas = byKey.kelas || (byKey.kelas_program ? byKey.kelas_program.split('/')[0].trim() : undefined);

    return {
      nama_pengirim: editNamaPengirim.trim() || replyTarget.nama_pengirim || '',
      instansi: editInstansi.trim(),
      kontak: editKontak.trim(),
      unit_tujuan: editUnitTujuan || replyTarget.unit_tujuan || UNIT_OPTIONS[0],
      perihal: editPerihal.trim(),
      ...(resolvedNis !== undefined && ('nis' in replyTarget || isKartuIjazahTicket(replyTarget))
        ? { nis: resolvedNis }
        : {}),
      ...(resolvedNisn !== undefined && ('nisn' in replyTarget || isKartuIjazahTicket(replyTarget))
        ? { nisn: resolvedNisn }
        : {}),
      ...(resolvedKelas !== undefined && ('kelas' in replyTarget || isKartuIjazahTicket(replyTarget))
        ? { kelas: resolvedKelas }
        : {}),
      detail_isian: serializeDetailItemsSafely(cleanDetails),
      ...(Object.keys(extraTopFields).length > 0 ? { extra_top_fields: extraTopFields } : {}),
    };
  };

  const handleAutoNomorTiket = () => {
    if (!replyTarget) return;
    setReplyNomor(
      buildAutoNomorForTicket({
        ...replyTarget,
        unit_tujuan: editUnitTujuan || replyTarget.unit_tujuan,
      })
    );
  };

  const buildReplyKartuPayloadFields = () => {
    if (!replyTarget || !replyKartuVerif || !isKartuIjazahTicket(replyTarget)) {
      return {};
    }
    const verifikasiKelulusan = {
      administrasi: {
        done: Boolean(replyKartuVerif.administrasi?.done),
        status: replyKartuVerif.administrasi?.done
          ? 'Sudah Lunas / Terverifikasi Administrasi'
          : 'Belum Diverifikasi (Menunggu Loket Administrasi)',
        tanggal: String(replyKartuVerif.administrasi?.tanggal || '').trim(),
        petugas: String(replyKartuVerif.administrasi?.petugas || '').trim(),
      },
      perpustakaan: {
        done: Boolean(replyKartuVerif.perpustakaan?.done),
        status: replyKartuVerif.perpustakaan?.done
          ? 'Sudah Bebas Perpustakaan'
          : 'Belum Diverifikasi (Menunggu Bebas Perpustakaan)',
        tanggal: String(replyKartuVerif.perpustakaan?.tanggal || '').trim(),
        petugas: String(replyKartuVerif.perpustakaan?.petugas || '').trim(),
      },
      tracer_study: {
        done: Boolean(replyKartuVerif.tracer_study?.done),
        status: replyKartuVerif.tracer_study?.done
          ? 'Sudah Mengisi Link Tracer Study'
          : 'Belum Mengisi Link Tracer Study',
        link: String(replyKartuVerif.tracer_study?.link || '').trim(),
        tanggal: String(replyKartuVerif.tracer_study?.tanggal || '').trim(),
        petugas: String(replyKartuVerif.tracer_study?.petugas || '').trim(),
      },
    };

    const existingItems = editDetailItems.length > 0
      ? editDetailItems
          .map((it) => ({
            key: String(it.key || '').trim(),
            label: String(it.label || '').trim(),
            value: String(it.value ?? '').trim(),
          }))
          .filter((it) => it.label && it.value)
      : parseDetailIsian(replyTarget.detail_isian);
    const baseItems = existingItems.filter(
      (it) =>
        !KARTU_MANAGED_DETAIL_KEYS.has(String(it?.key || '').trim().toLowerCase()) &&
        !KARTU_MANAGED_DETAIL_LABELS.has(String(it?.label || '').trim().toLowerCase())
    );
    const updatedSyaratItems = [
      { key: 'status_administrasi', label: 'Status Administrasi', value: verifikasiKelulusan.administrasi.status },
      ...(verifikasiKelulusan.administrasi.tanggal
        ? [{ key: 'tanggal_administrasi', label: 'Tanggal Verifikasi Administrasi', value: verifikasiKelulusan.administrasi.tanggal }]
        : []),
      ...(verifikasiKelulusan.administrasi.petugas
        ? [{ key: 'petugas_administrasi', label: 'Petugas Administrasi', value: verifikasiKelulusan.administrasi.petugas }]
        : []),
      { key: 'status_perpustakaan', label: 'Status Bebas Perpustakaan', value: verifikasiKelulusan.perpustakaan.status },
      ...(verifikasiKelulusan.perpustakaan.tanggal
        ? [{ key: 'tanggal_perpustakaan', label: 'Tanggal Bebas Perpustakaan', value: verifikasiKelulusan.perpustakaan.tanggal }]
        : []),
      ...(verifikasiKelulusan.perpustakaan.petugas
        ? [{ key: 'petugas_perpustakaan', label: 'Petugas Perpustakaan', value: verifikasiKelulusan.perpustakaan.petugas }]
        : []),
      { key: 'status_tracer_study', label: 'Status Pengisian Link Tracer Study', value: verifikasiKelulusan.tracer_study.status },
      ...(verifikasiKelulusan.tracer_study.link
        ? [{ key: 'link_tracer_study', label: 'Link / Bukti Pengisian Tracer Study', value: verifikasiKelulusan.tracer_study.link }]
        : []),
      ...(verifikasiKelulusan.tracer_study.tanggal
        ? [{ key: 'tanggal_tracer_study', label: 'Tanggal Verifikasi Tracer Study', value: verifikasiKelulusan.tracer_study.tanggal }]
        : []),
      ...(verifikasiKelulusan.tracer_study.petugas
        ? [{ key: 'petugas_tracer_study', label: 'Petugas Tracer Study', value: verifikasiKelulusan.tracer_study.petugas }]
        : []),
    ];

    return {
      verifikasi_kelulusan: verifikasiKelulusan,
      detail_isian: (() => {
        const combined = [...baseItems, ...updatedSyaratItems];
        let serialized = JSON.stringify(combined);
        if (serialized.length <= 5950) return serialized;
        const trimmed = combined.map((it) => ({
          ...it,
          value: typeof it.value === 'string' && it.value.length > 350 ? `${it.value.slice(0, 347)}...` : it.value,
        }));
        while (trimmed.length > 1 && JSON.stringify(trimmed).length > 5950) {
          trimmed.shift();
        }
        serialized = JSON.stringify(trimmed);
        return serialized.length <= 5950 ? serialized : '[]';
      })(),
    };
  };

  const handleSaveReply = async (e) => {
    e.preventDefault();
    if (!replyTarget || !canCrud) return;
    setSavingReply(true);
    try {
      const editedTicketFields = buildEditedTicketPayloadFields();
      const kartuPayloadFields = buildReplyKartuPayloadFields();
      const payload = {
        ...editedTicketFields,
        status_tiket: replyStatus,
        nomor_registrasi: isKartuIjazahTicket(replyTarget) ? null : replyNomor.trim() || null,
        catatan_admin: replyNote.trim() || null,
        ...(!isSuratMasukMode && !isKartuIjazahTicket(replyTarget)
          ? {
              tgl_penandatanganan: replySig.tanggal_surat || undefined,
              penandatangan_tipe: replySig.penandatangan_tipe,
              jabatan_penandatangan: replySig.jabatan_penandatangan,
              nama_penandatangan: replySig.nama_penandatangan,
              nip_penandatangan: replySig.nip_penandatangan,
            }
          : {}),
        ...kartuPayloadFields,
        tujuan_disposisi_role: forwardTargetRole,
        tujuan_waka_units: forwardTargetRole === 'waka' ? [forwardWakaUnit || 'ALL'] : [],
      };
      if (forwardToKepsekChecked && onForwardTicketToKepsek) {
        await onForwardTicketToKepsek(replyTarget, payload);
      } else {
        await onUpdateTicket(replyTarget, payload);
      }
      setReplyTarget(null);
    } finally {
      setSavingReply(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'surat' && onDeleteSuratMasuk) {
        await onDeleteSuratMasuk(deleteTarget.raw);
      } else if (deleteTarget.kind === 'ticket' && onDeleteTicket) {
        await onDeleteTicket(deleteTarget.raw);
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const activeLayananMeta =
    PERMINTAAN_LAYANAN_FILTERS.find((opt) => opt.id === layananFilter) || null;

  const statusFilterOptions = isSuratMasukMode
    ? [
        'Diteruskan ke Kepsek',
        'Diteruskan ke POH KS',
        'Diteruskan ke Waka',
        'Diterima',
        'Didisposisi',
        'Selesai',
      ]
    : ['Diajukan', 'Diproses', 'Disetujui', 'Selesai', 'Ditolak'];

  const pageTitle = isSuratMasukMode ? 'Surat Masuk' : 'Permintaan Surat';
  const pageSubtitle = isSuratMasukMode
    ? 'Catat surat masuk dinas untuk dikirim ke Kepala Sekolah, POH, atau Waka dan pantau status disposisinya.'
    : 'Kelola & ACC langsung permintaan surat Siswa & Alumni serta Mahasiswa oleh Petugas Administrasi tanpa perlu ACC Kepala Sekolah / Waka.';
  const tableTitle = isSuratMasukMode ? 'Daftar Surat Masuk' : 'Daftar Permintaan Surat';
  const tableSubtitle = isSuratMasukMode
    ? 'Surat masuk dapat dikirim ke Kepala Sekolah, POH Kepala Sekolah, maupun Waka untuk ACC & disposisi.'
    : 'Seluruh permintaan surat Siswa & Alumni serta Mahasiswa di-ACC langsung oleh Petugas Administrasi Tata Usaha.';

  return (
    <div className={embedded ? 'space-y-6' : 'space-y-8'}>
      {/* Header */}
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
              <button
                type="button"
                onClick={onNavigateDashboard}
                className="hover:text-[#CD0B20] transition-colors"
              >
                Ringkasan
              </button>
              <span aria-hidden="true">/</span>
              <span className="text-zinc-800 font-medium">{pageTitle}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 leading-tight">
              {pageTitle}
            </h1>
            <p className="text-sm text-zinc-500">{pageSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
            {!isSuratMasukMode && onOpenPublicPortal && (
              <button
                type="button"
                onClick={onOpenPublicPortal}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 text-xs sm:text-sm font-semibold text-zinc-800 bg-white border border-zinc-200/90 hover:border-red-200 hover:text-[#CD0B20] hover:bg-rose-50/40 rounded-full shadow-2xs transition-all whitespace-nowrap cursor-pointer"
              >
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Portal Layanan</span>
              </button>
            )}

            {canCrud && onOpenAddSuratMasuk && (
              <button
                type="button"
                onClick={onOpenAddSuratMasuk}
                className="telkom-sheen inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-[#CD0B20] to-[#B5081B] hover:from-[#B5081B] hover:to-[#980616] rounded-full shadow-[0_10px_22px_-8px_rgba(205,11,32,0.52)] hover:-translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isSuratMasukMode ? 'Buat Surat Masuk' : 'Catat Permintaan'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Pita Metrik Editorial — Bercahaya + Elevasi Halus */}
      <section
        aria-label={`Ringkasan ${pageTitle}`}
        className="telkom-glass-card rounded-2xl border border-zinc-200/80 shadow-[0_12px_30px_-18px_rgba(15,23,42,0.14)] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/75 overflow-hidden"
      >
        {isSuratMasukMode ? (
          <>
            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Total Surat Masuk</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
                {loading ? '—' : summary.total}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Agenda surat dinas</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Di Meja Pimpinan</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#CD0B20] tabular-nums mt-1 leading-none">
                {loading ? '—' : summary.keKepsek}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Menunggu ACC KS / POH / Waka</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Belum Diteruskan</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
                {loading ? '—' : summary.menungguProses}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Perlu verifikasi TU</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Didisposisi / Selesai</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
                {loading ? '—' : summary.selesaiDisetujui}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Sudah ditindaklanjuti</p>
            </div>
          </>
        ) : (
          <>
            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Total Permintaan</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
                {loading ? '—' : summary.total}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5 tabular-nums">
                Siswa &amp; Alumni {summary.siswaAlumni} · Mahasiswa {summary.mahasiswa}
              </p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Menunggu / Diproses</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#CD0B20] tabular-nums mt-1 leading-none">
                {loading ? '—' : summary.menungguProses}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Perlu verifikasi TU</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Disetujui / Selesai</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
                {loading ? '—' : summary.selesaiDisetujui}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Siap diambil / selesai</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Ditolak</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-500 tabular-nums mt-1 leading-none">
                {loading ? '—' : summary.ditolak}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Perlu revisi pemohon</p>
            </div>
          </>
        )}
      </section>

      {/* Pemilah Sub-Tampilan Permintaan Surat vs Kelola Tagihan & Link Tracer Study */}
      {!isSuratMasukMode && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 bg-white border border-zinc-200/90 rounded-xl shadow-2xs">
            <button
              type="button"
              onClick={() => setPermintaanSubView('antrean')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                permintaanSubView === 'antrean'
                  ? 'bg-[#CD0B20] text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Antrean Permintaan Surat</span>
            </button>
            <button
              type="button"
              onClick={() => setPermintaanSubView('kelulusan')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                permintaanSubView === 'kelulusan'
                  ? 'bg-[#CD0B20] text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              <span>Kelola Tagihan &amp; Link Tracer Study</span>
            </button>
          </div>
        </div>
      )}

      {!isSuratMasukMode && permintaanSubView === 'kelulusan' ? (
        <KelolaSyaratKelulusanPanel
          syaratKelulusanList={syaratKelulusanList}
          siswaIndividuList={siswaIndividuList}
          pegawaiList={pegawaiList}
          currentUser={currentUser}
          canCrud={canCrud}
          onSaveSyaratRecord={onSaveSyaratKelulusan}
          onDeleteSyaratRecord={onDeleteSyaratKelulusan}
          onBulkUploadSyaratRecords={onBulkUploadSyaratKelulusan}
          onPreviewAttachment={onPreviewAttachment}
          onPrintKartu={onPrintTicket}
        />
      ) : (
      /* Tabel Utama — Bersih, 5 Kolom, Elevasi Halus */
      <section className="telkom-glass-card rounded-2xl border border-zinc-200/80 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Header Tabel */}
        <div className="px-5 py-4 border-b border-zinc-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950">{tableTitle}</h2>
            <p className="text-xs text-zinc-500 mt-0.5">{tableSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-none sm:w-72 min-w-[200px]">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isSuratMasukMode
                    ? 'Cari nomor, asal surat, perihal...'
                    : 'Cari resi, nama siswa/mahasiswa, perihal...'
                }
                aria-label={`Cari ${pageTitle.toLowerCase()}`}
                className="w-full h-9 pl-9 pr-3 text-sm bg-zinc-50/80 border border-zinc-200 rounded-xl focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label={`Filter status ${pageTitle.toLowerCase()}`}
              className="h-9 px-3 text-sm font-medium text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
            >
              <option value="ALL">Semua Status</option>
              {statusFilterOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Pemilah Jenis Permintaan Surat — Grid 4x2 Rapi & Proporsional */}
        {!isSuratMasukMode && (
          <div className="px-5 py-4 border-b border-zinc-200/80 bg-zinc-50/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Pilah Berdasarkan Jenis Layanan Surat
              </p>
              <div className="flex items-center gap-3 text-xs">
                {layananFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setLayananFilter('ALL')}
                    className="font-semibold text-[#CD0B20] hover:underline"
                  >
                    Tampilkan semua
                  </button>
                )}
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white border border-zinc-200/80 text-[11px] font-semibold text-zinc-600 font-mono tabular-nums">
                  {filteredItems.length} data ditampilkan
                </span>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Filter jenis layanan permintaan surat"
              className="flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-2 xl:grid-cols-4 gap-2.5 pb-1 sm:pb-0"
            >
              {PERMINTAAN_LAYANAN_FILTERS.map((opt) => {
                const active = layananFilter === opt.id;
                const Icon = opt.Icon;
                const count = layananStats.counts[opt.id] ?? 0;
                const pendingCount = layananStats.pending[opt.id] ?? 0;
                const isMahasiswa = opt.group === 'Mahasiswa';

                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLayananFilter((prev) => (prev === opt.id ? 'ALL' : opt.id))}
                    className={`group shrink-0 w-[225px] sm:w-auto rounded-xl border px-3.5 py-3 text-left transition-all duration-200 flex items-start justify-between gap-2.5 min-h-[64px] cursor-pointer ${
                      opt.wide ? 'sm:col-span-2 xl:col-span-2' : ''
                    } ${
                      active
                        ? 'bg-gradient-to-br from-white via-white to-rose-50/80 text-zinc-950 border-[#CD0B20] ring-1 ring-[#CD0B20]/15 shadow-[0_10px_22px_-12px_rgba(205,11,32,0.35)]'
                        : 'bg-white border-zinc-200/80 shadow-2xs hover:border-red-200 hover:shadow-[0_10px_20px_-14px_rgba(205,11,32,0.2)]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                          active
                            ? 'bg-gradient-to-br from-[#CD0B20] to-[#B5081B] text-white shadow-xs'
                            : 'bg-red-50/80 text-[#CD0B20] border border-red-100/80 group-hover:bg-[#CD0B20] group-hover:text-white group-hover:border-[#CD0B20]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold leading-snug text-zinc-900">
                          {opt.label}
                        </p>
                        <p className="text-[11px] mt-0.5 truncate text-zinc-500">
                          {opt.group}
                          {pendingCount > 0 ? (
                            <span className="text-[#CD0B20] font-semibold">
                              {' · '}
                              {pendingCount} baru
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-full shrink-0 mt-0.5 ${
                        active
                          ? 'bg-[#CD0B20] text-white'
                          : count > 0
                          ? 'bg-zinc-100 text-zinc-900'
                          : 'text-zinc-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Isi Daftar */}
        {loading ? (
          <div className="p-12 text-center text-sm text-zinc-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
            <span>Memuat {pageTitle.toLowerCase()}...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="font-display text-base font-bold text-zinc-900">
              {isSuratMasukMode
                ? 'Belum Ada Surat Masuk'
                : activeLayananMeta
                ? `Belum Ada Data untuk "${activeLayananMeta.label}"`
                : 'Belum Ada Permintaan Surat'}
            </p>
            <p className="text-sm text-zinc-500 max-w-md mx-auto">
              {isSuratMasukMode ? (
                <>
                  Klik <strong className="text-zinc-700">Buat Surat Masuk</strong> di kanan atas untuk mencatat surat dinas dan mengirimkannya ke Kepala Sekolah, POH, atau Waka.
                </>
              ) : layananFilter !== 'ALL' ? (
                <>
                  Permintaan untuk layanan ini yang diajukan lewat Portal Layanan atau tombol{' '}
                  <strong className="text-zinc-700">Catat Permintaan</strong> akan otomatis tampil di sini.
                </>
              ) : (
                <>
                  Permintaan surat dari Siswa &amp; Alumni atau Mahasiswa lewat Portal Layanan akan tampil di sini, atau klik <strong className="text-zinc-700">Catat Permintaan</strong>.
                </>
              )}
            </p>
            {!isSuratMasukMode && layananFilter !== 'ALL' && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setLayananFilter('ALL')}
                  className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                >
                  Tampilkan Semua Permintaan
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Tabel Desktop — 5 Kolom Proporsional, Zero Horizontal Scroll */}
            <div className="hidden lg:block">
              <table className="w-full table-fixed text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 bg-zinc-50/90">
                    <th className="py-3 pl-5 pr-3 w-[22%]">
                      {isSuratMasukMode ? 'Pengirim / Instansi' : 'Pemohon'}
                    </th>
                    <th className="py-3 px-3 w-[31%]">
                      {isSuratMasukMode ? 'Perihal & Keterangan' : 'Jenis Layanan & Perihal'}
                    </th>
                    <th className="py-3 px-3 w-[21%]">
                      {isSuratMasukMode ? 'Nomor & Unit' : 'Nomor / Resi & Unit'}
                    </th>
                    <th className="py-3 px-3 w-[10%]">Status</th>
                    <th className="py-3 pl-3 pr-5 w-[16%] text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {filteredItems.map((item) => {
                    const statusStyle = getUnifiedStatusStyle(item.status);
                    const isSurat = item.kind === 'surat';

                    return (
                      <tr
                        key={item.key}
                        className="hover:bg-zinc-50/70 transition-colors align-top"
                      >
                        {/* Kolom 1: Pengirim / Pemohon */}
                        <td className="py-4 pl-5 pr-3">
                          <p className="font-semibold text-zinc-950 leading-snug break-words">
                            {item.senderName}
                          </p>
                          {item.senderSub && (
                            <p className="text-xs text-zinc-500 mt-0.5 leading-snug break-words">
                              {item.senderSub}
                            </p>
                          )}
                          <p className="text-[11px] text-zinc-400 mt-1 break-words">
                            <span
                              className={`font-medium ${
                                isSurat ? 'text-[#CD0B20]' : 'text-zinc-600'
                              }`}
                            >
                              {item.categoryLabel}
                            </span>
                            {item.contact ? (
                              <>
                                {' · '}
                                <span className="font-mono">{item.contact}</span>
                              </>
                            ) : null}
                          </p>
                        </td>

                        {/* Kolom 2: Perihal & Keterangan */}
                        <td className="py-4 px-3">
                          <p className="font-semibold text-zinc-900 leading-snug break-words">
                            {item.title}
                          </p>
                          {item.subtitle && (
                            <p className="text-xs text-zinc-600 mt-1 leading-relaxed line-clamp-2 break-words">
                              {item.subtitle}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px]">
                            {item.catatan_admin && (
                              <span className="text-emerald-700 truncate max-w-full">
                                Balasan: {item.catatan_admin}
                              </span>
                            )}
                            {item.berkas_nama && item.berkas_url && onPreviewAttachment && (
                              <button
                                type="button"
                                onClick={() =>
                                  onPreviewAttachment({
                                    url: item.berkas_url,
                                    name: item.berkas_nama,
                                    type: item.berkas_tipe || '',
                                    nomorSurat: item.code,
                                  })
                                }
                                className="inline-flex items-center gap-1 font-semibold text-[#CD0B20] hover:underline whitespace-nowrap"
                              >
                                <Paperclip className="w-3 h-3" aria-hidden="true" />
                                <span>Lampiran</span>
                              </button>
                            )}
                            {!isSurat && item.detailCount > 0 && (
                              <button
                                type="button"
                                onClick={() => openReplyModal(item.raw)}
                                className="font-medium text-zinc-500 hover:text-zinc-900 underline decoration-zinc-300 underline-offset-2 whitespace-nowrap"
                              >
                                {item.detailCount} rincian isian
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Kolom 3: Nomor / Resi & Unit */}
                        <td className="py-4 px-3">
                          <div className="inline-flex items-center gap-1.5 max-w-full">
                            <span
                              className="font-mono text-xs font-semibold text-zinc-900 truncate"
                              title={item.code}
                            >
                              {item.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(item.key, item.code)}
                              title="Salin nomor / resi"
                              aria-label={`Salin ${item.code}`}
                              className="text-zinc-400 hover:text-zinc-800 transition-colors shrink-0"
                            >
                              {copiedId === item.key ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <p className="text-xs text-zinc-500 mt-1 truncate">
                            {item.unit}
                            {item.dateLabel ? ` · ${item.dateLabel}` : ''}
                          </p>
                          {item.officialNomor && (
                            <p
                              className="font-mono text-[11px] text-emerald-700 mt-1 truncate"
                              title={item.officialNomor}
                            >
                              No: {item.officialNomor}
                            </p>
                          )}
                        </td>

                        {/* Kolom 4: Status */}
                        <td className="py-4 px-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap ${statusStyle.wrap}`}
                          >
                            {statusStyle.label}
                          </span>
                        </td>

                        {/* Kolom 5: Aksi */}
                        <td className="py-4 pl-3 pr-5 text-right">
                          {canCrud ? (
                            isSurat ? (
                              <div className="inline-flex items-center justify-end gap-1">
                                {item.status === 'Diterima' && onForwardToKepsek ? (
                                  <button
                                    type="button"
                                    onClick={() => onForwardToKepsek(item.raw)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors whitespace-nowrap"
                                  >
                                    <Send className="w-3 h-3" aria-hidden="true" />
                                    <span>{getDefaultForwardLabelForSurat(item.raw)}</span>
                                  </button>
                                ) : (
                                  onEditSuratMasuk && (
                                    <button
                                      type="button"
                                      onClick={() => onEditSuratMasuk(item.raw)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                                    >
                                      <Pencil className="w-3 h-3" aria-hidden="true" />
                                      <span>Edit</span>
                                    </button>
                                  )
                                )}

                                {onPrintSuratMasuk && (
                                  <button
                                    type="button"
                                    onClick={() => onPrintSuratMasuk(item.raw)}
                                    title="Cetak lembar surat masuk"
                                    aria-label={`Cetak ${item.code}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors shrink-0"
                                  >
                                    <Printer className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  title="Hapus surat masuk"
                                  aria-label={`Hapus ${item.code}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 transition-colors shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openReplyModal(item.raw)}
                                  className={`inline-flex items-center justify-center px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                                    item.status === 'Diajukan' || item.status === 'Diproses'
                                      ? 'text-white bg-[#CD0B20] hover:bg-[#A8091A] shadow-2xs'
                                      : 'text-zinc-800 bg-zinc-100 hover:bg-zinc-200'
                                  }`}
                                >
                                  {item.status === 'Diajukan' || item.status === 'Diproses'
                                    ? 'Proses / ACC'
                                    : 'Kelola'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openReplyModal(item.raw, { startEditing: true })}
                                  title="Edit Data Pemohon (NIS, Nama, Kelas, dll.)"
                                  aria-label={`Edit data permohonan ${item.code}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 transition-colors shrink-0"
                                >
                                  <Pencil className="w-4 h-4" aria-hidden="true" />
                                </button>
                                {!isSuratMasukMode && onPrintTicket && (
                                  <button
                                    type="button"
                                    onClick={() => onPrintTicket(item.raw)}
                                    title="Pratinjau & Cetak / Unduh Word"
                                    aria-label={`Cetak surat ${item.code}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors shrink-0"
                                  >
                                    <Printer className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  title="Hapus permohonan"
                                  aria-label={`Hapus tiket ${item.code}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 transition-colors shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            )
                          ) : (
                            !isSurat && (
                              <button
                                type="button"
                                onClick={() => openReplyModal(item.raw)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Detail</span>
                              </button>
                            )
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tampilan Mobile / Tablet (< lg) */}
            <div className="lg:hidden divide-y divide-zinc-100">
              {filteredItems.map((item) => {
                const statusStyle = getUnifiedStatusStyle(item.status);
                const isSurat = item.kind === 'surat';

                return (
                  <div key={item.key} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-zinc-950 leading-snug">
                          {item.senderName}
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          <span className={isSurat ? 'font-semibold text-[#CD0B20]' : ''}>
                            {item.categoryLabel}
                          </span>
                          {item.senderSub ? ` · ${item.senderSub}` : ''}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap shrink-0 ${statusStyle.wrap}`}
                      >
                        {statusStyle.label}
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-zinc-900">{item.title}</p>
                      {item.subtitle && (
                        <p className="text-xs text-zinc-600 mt-0.5 line-clamp-2">{item.subtitle}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="font-mono text-[11px] text-zinc-500 truncate">
                        {item.code} · {item.unit}
                      </span>

                      {canCrud && (
                        <div className="inline-flex items-center gap-1.5 shrink-0">
                          {isSurat ? (
                            item.status === 'Diterima' && onForwardToKepsek ? (
                              <button
                                type="button"
                                onClick={() => onForwardToKepsek(item.raw)}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors whitespace-nowrap"
                              >
                                {getDefaultForwardLabelForSurat(item.raw)}
                              </button>
                            ) : (
                              onEditSuratMasuk && (
                                <button
                                  type="button"
                                  onClick={() => onEditSuratMasuk(item.raw)}
                                  className="px-3 py-1.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                                >
                                  Edit
                                </button>
                              )
                            )
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => openReplyModal(item.raw, { startEditing: true })}
                                title="Edit Data Pemohon (NIS, Nama, Kelas, dll.)"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openReplyModal(item.raw)}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors whitespace-nowrap"
                              >
                                {item.status === 'Diajukan' || item.status === 'Diproses'
                                  ? 'Proses / ACC'
                                  : 'Kelola'}
                              </button>
                              {!isSuratMasukMode && onPrintTicket && (
                                <button
                                  type="button"
                                  onClick={() => onPrintTicket(item.raw)}
                                  aria-label={`Cetak surat ${item.code}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
                                >
                                  <Printer className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Hapus ${item.code}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer Ringkas Tabel */}
            <div className="px-5 py-3 border-t border-zinc-100 bg-zinc-50/40 flex items-center justify-between text-xs text-zinc-500">
              <span>
                Menampilkan <strong className="text-zinc-800">{filteredItems.length}</strong> dari{' '}
                <strong className="text-zinc-800">{unifiedItems.length}</strong>{' '}
                {isSuratMasukMode ? 'surat masuk' : 'permintaan surat'}
              </span>
              <span className="hidden sm:inline text-zinc-400">
                {isSuratMasukMode
                  ? 'Terhubung langsung ke Meja Kepala Sekolah, Waka & Lacak Resi Tamu'
                  : 'Diproses & di-ACC langsung oleh Petugas Administrasi · Terhubung ke Lacak Resi'}
              </span>
            </div>
          </>
        )}
      </section>
      )}

      {/* Modal Detail Lengkap & Ubah Status (untuk Tiket Layanan Tamu) */}
      {replyTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reply-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Header Modal */}
            <div className="px-6 py-4 border-b border-zinc-200 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-[#CD0B20]">
                  {replyTarget.kode_tiket}
                </p>
                <h2
                  id="reply-modal-title"
                  className="font-display text-lg font-bold text-zinc-950 mt-0.5 leading-snug"
                >
                  {replyTarget.jenis_layanan}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {editNamaPengirim || replyTarget.nama_pengirim}
                  {editInstansi ? ` · ${editInstansi}` : ''}
                  {editKontak ? ` · ${editKontak}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                aria-label="Tutup modal"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Konten Scrollable Modal */}
            <div className="overflow-y-auto p-6 space-y-5">
              {/* Ringkasan Isi Surat & Rincian Data Isian (Bisa Diedit Langsung oleh Admin) */}
              <div className="space-y-3 pb-5 border-b border-zinc-200/80">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                  <span>
                    Unit Tujuan:{' '}
                    <strong className="text-zinc-800">{editUnitTujuan || replyTarget.unit_tujuan || 'Umum/UM'}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    {replyTarget.nomor_surat_tamu && (
                      <span className="font-mono text-[11px] text-zinc-500">
                        No. Pengantar: {replyTarget.nomor_surat_tamu}
                      </span>
                    )}
                    {canCrud && (
                      <button
                        type="button"
                        onClick={() => setEditDataMode((prev) => !prev)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          editDataMode
                            ? 'bg-[#CD0B20] text-white border-[#CD0B20]'
                            : 'bg-red-50/70 text-[#CD0B20] border-red-200 hover:bg-red-100/70'
                        }`}
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                        <span>{editDataMode ? 'Selesai Edit Data' : 'Edit Data Pemohon'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {!editDataMode && editPerihal && (
                  <p className="text-sm text-zinc-800 leading-relaxed bg-zinc-50 rounded-lg px-3.5 py-2.5 border border-zinc-100">
                    {editPerihal}
                  </p>
                )}

                {replyTarget.fasilitas && (
                  <div className="inline-flex flex-wrap items-center gap-2 text-xs bg-amber-50 border border-amber-200/80 text-amber-900 px-3 py-1.5 rounded-lg">
                    <CalendarDays className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                    <span className="font-semibold">{replyTarget.fasilitas}</span>
                    <span>·</span>
                    <span className="font-mono">
                      {formatTanggalRingkas(replyTarget.tgl_pemakaian)} ({replyTarget.jam_mulai}–
                      {replyTarget.jam_selesai} WIB)
                    </span>
                  </div>
                )}

                {replyTarget.berkas_nama && (
                  <div className="flex items-center justify-between gap-2 text-xs bg-zinc-50 border border-zinc-200/80 px-3 py-2 rounded-lg">
                    <span className="inline-flex items-center gap-2 text-zinc-800 font-medium truncate">
                      <Paperclip className="w-3.5 h-3.5 text-[#CD0B20] shrink-0" aria-hidden="true" />
                      <span className="truncate">{replyTarget.berkas_nama}</span>
                    </span>
                    {replyTarget.berkas_url && onPreviewAttachment && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewAttachment({
                            url: replyTarget.berkas_url,
                            name: replyTarget.berkas_nama,
                            type: replyTarget.berkas_tipe || '',
                            nomorSurat: replyTarget.kode_tiket,
                          })
                        }
                        className="inline-flex items-center gap-1 font-semibold text-[#CD0B20] hover:underline whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Lihat Dokumen</span>
                      </button>
                    )}
                  </div>
                )}

                {canCrud && editDataMode ? (
                  <div className="space-y-3.5 rounded-xl bg-red-50/35 border border-red-200/80 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-zinc-950">
                          Edit Data Pemohon &amp; Isian Surat
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Koreksi NIS/NISN, Nama, Kelas, TTL, atau kolom lain jika pemohon salah mengisi. Otomatis masuk ke hasil cetak &amp; Word.
                        </p>
                      </div>
                    </div>

                    {/* Cari & Sinkron Cepat dari Data Induk Siswa (untuk Siswa & Alumni) */}
                    {replyTarget.kategori_pemohon !== 'mahasiswa' && studentDirectory.length > 0 && (
                      <div className="space-y-1.5 bg-white border border-zinc-200 rounded-lg p-2.5">
                        <label
                          htmlFor="admin-sync-student-search"
                          className="block text-[11px] font-semibold text-zinc-700"
                        >
                          Sinkron Cepat dari Data Induk Siswa (Opsional — Cari Nama / NIS / NISN)
                        </label>
                        <div className="relative">
                          <Search
                            className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            id="admin-sync-student-search"
                            type="text"
                            value={editStudentSearch}
                            onChange={(e) => setEditStudentSearch(e.target.value)}
                            placeholder="Ketik minimal 2 huruf nama atau angka NIS/NISN siswa..."
                            className="w-full h-8.5 pl-8 pr-3 text-xs bg-zinc-50 border border-zinc-200 rounded-md focus:bg-white focus:border-[#CD0B20] outline-none"
                          />
                        </div>
                        {matchedEditStudents.length > 0 && (
                          <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-md bg-white max-h-40 overflow-y-auto">
                            {matchedEditStudents.map((s) => (
                              <button
                                key={`sync-st-${s.id || s.nis || s.nama}`}
                                type="button"
                                onClick={() => handleApplyStudentFromInduk(s)}
                                className="w-full px-2.5 py-1.5 text-left hover:bg-red-50/70 transition-colors flex items-center justify-between gap-2 text-xs cursor-pointer"
                              >
                                <span className="font-semibold text-zinc-900 truncate">
                                  {s.nama}
                                </span>
                                <span className="font-mono text-[10.5px] text-zinc-500 shrink-0">
                                  {s.kelas || '-'} · {formatStudentNisNisn(s) || '-'}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Identitas Ringkas Pemohon */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Nama Pemohon
                        </label>
                        <input
                          type="text"
                          value={editNamaPengirim}
                          onChange={(e) => {
                            const nextNama = e.target.value;
                            const prevNama = String(editNamaPengirim || '').trim();
                            setEditNamaPengirim(nextNama);
                            setEditDetailItems((prev) =>
                              prev.map((it) =>
                                String(it.key || '').toLowerCase() === 'nama'
                                  ? { ...it, value: nextNama }
                                  : it
                              )
                            );
                            if (prevNama && prevNama.length >= 3 && nextNama.trim()) {
                              setEditPerihal((prevP) =>
                                prevP && prevP.includes(prevNama)
                                  ? prevP.replace(prevNama, nextNama.trim())
                                  : prevP
                              );
                            }
                          }}
                          className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Kontak / No. WhatsApp
                        </label>
                        <input
                          type="text"
                          value={editKontak}
                          onChange={(e) => {
                            const nextKontak = e.target.value;
                            setEditKontak(nextKontak);
                            setEditDetailItems((prev) =>
                              prev.map((it) =>
                                String(it.key || '').toLowerCase() === 'no_hp'
                                  ? { ...it, value: nextKontak }
                                  : it
                              )
                            );
                          }}
                          className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Instansi / Kelas / Keterangan
                        </label>
                        <input
                          type="text"
                          value={editInstansi}
                          onChange={(e) => setEditInstansi(e.target.value)}
                          className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                          Unit Tujuan
                        </label>
                        <select
                          value={editUnitTujuan}
                          onChange={(e) => setEditUnitTujuan(e.target.value)}
                          className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        >
                          {UNIT_OPTIONS.map((u) => (
                            <option key={`edit-u-${u}`} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Semua Kolom Isian Formulir Surat */}
                    {editDetailItems.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-red-200/60">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#CD0B20]">
                          Rincian Kolom Surat ({editDetailItems.length} kolom)
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {editDetailItems.map((field, idx) => {
                            const isLong =
                              field.type === 'textarea' ||
                              field.fullWidth ||
                              String(field.key || '').toLowerCase() === 'alamat' ||
                              String(field.value || '').length > 70;
                            return (
                              <div
                                key={`edit-detail-${field.key || idx}-${idx}`}
                                className={isLong ? 'sm:col-span-2' : ''}
                              >
                                <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                                  {field.label}
                                </label>
                                {field.type === 'textarea' ? (
                                  <textarea
                                    rows={2}
                                    value={field.value}
                                    onChange={(e) => handleEditDetailChange(idx, e.target.value)}
                                    placeholder={field.placeholder || `Isi ${field.label}`}
                                    className="w-full px-2.5 py-2 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none resize-y"
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    value={field.value}
                                    onChange={(e) => handleEditDetailChange(idx, e.target.value)}
                                    placeholder={field.placeholder || `Isi ${field.label}`}
                                    className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Perihal / Ringkasan Surat */}
                    <div className="pt-2 border-t border-red-200/60">
                      <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                        Perihal / Ringkasan Permohonan
                      </label>
                      <textarea
                        rows={2}
                        value={editPerihal}
                        onChange={(e) => setEditPerihal(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none resize-y"
                      />
                    </div>
                  </div>
                ) : (
                  editDetailItems.filter((f) => String(f.value || '').trim()).length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-zinc-700">
                          Rincian Data Pemohon (
                          {editDetailItems.filter((f) => String(f.value || '').trim()).length} kolom)
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyFormData(
                              {
                                ...replyTarget,
                                nama_pengirim: editNamaPengirim || replyTarget.nama_pengirim,
                                instansi: editInstansi,
                                kontak: editKontak,
                              },
                              editDetailItems.filter((f) => String(f.value || '').trim())
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 hover:text-[#CD0B20] transition-colors"
                        >
                          {copiedDetail ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span className="text-emerald-700">Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Salin Data</span>
                            </>
                          )}
                        </button>
                      </div>
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs bg-zinc-50/70 border border-zinc-100 rounded-lg p-3.5">
                        {editDetailItems
                          .filter((f) => String(f.value || '').trim())
                          .map((field, idx) => (
                            <div key={`detail-${idx}`} className="min-w-0">
                              <dt className="text-[11px] text-zinc-400">{field.label}</dt>
                              <dd className="text-zinc-900 font-medium break-words mt-0.5">
                                {field.value}
                              </dd>
                            </div>
                          ))}
                      </dl>
                    </div>
                  )
                )}
              </div>

              {/* Form Keputusan Petugas Administrasi */}
              {canCrud ? (
                <form id="reply-ticket-form" onSubmit={handleSaveReply} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-800">
                      Status Permohonan
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {STATUS_TIKET_TAMU_OPTIONS.map((st) => {
                        const selected = replyStatus === st;
                        const activeStyle =
                          st === 'Disetujui'
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-1 ring-emerald-500/30'
                            : st === 'Ditolak'
                            ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20] ring-1 ring-[#CD0B20]/30'
                            : st === 'Diproses'
                            ? 'bg-amber-50 border-amber-500 text-amber-900 ring-1 ring-amber-500/30'
                            : 'bg-sky-50 border-sky-500 text-sky-800 ring-1 ring-sky-500/30';
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setReplyStatus(st)}
                            className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-all text-center whitespace-nowrap ${
                              selected
                                ? activeStyle
                                : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                            }`}
                          >
                            {st === 'Disetujui' ? 'Disetujui / ACC' : st}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!isKartuIjazahTicket(replyTarget) && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="reply-nomor" className="text-xs font-semibold text-zinc-800">
                          Nomor Registrasi Resmi (Otomatis Urut · Bisa Diedit)
                        </label>
                        <button
                          type="button"
                          onClick={handleAutoNomorTiket}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#CD0B20] hover:underline"
                        >
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          <span>Urutkan Ulang</span>
                        </button>
                      </div>
                      <input
                        id="reply-nomor"
                        type="text"
                        maxLength={120}
                        value={replyNomor}
                        onChange={(e) => setReplyNomor(e.target.value)}
                        placeholder="Contoh: SMKTEL.015/KUR/DOY/KR.00/12/2026"
                        className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  )}

                  {!isSuratMasukMode && isKartuIjazahTicket(replyTarget) && replyKartuVerif && (
                    <div className="space-y-3 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-zinc-900">
                          Verifikasi 3 Syarat Pengambilan Ijazah Kelulusan
                        </p>
                        <span className="text-[11px] font-mono text-zinc-500">
                          {[
                            replyKartuVerif.administrasi?.done,
                            replyKartuVerif.perpustakaan?.done,
                            replyKartuVerif.tracer_study?.done,
                          ].filter(Boolean).length}
                          /3 selesai
                        </span>
                      </div>

                      <datalist id="reply-kartu-petugas-list">
                        {(pegawaiList || [])
                          .filter((p) => p?.nama)
                          .map((p, idx) => (
                            <option key={`kp-${p.nip || idx}`} value={p.nama} />
                          ))}
                      </datalist>

                      {[
                        {
                          key: 'administrasi',
                          label: '1. Administrasi',
                          badge: 'Lunas / Terverifikasi',
                        },
                        {
                          key: 'perpustakaan',
                          label: '2. Perpustakaan',
                          badge: 'Bebas Perpustakaan',
                        },
                        {
                          key: 'tracer_study',
                          label: '3. Tracer Study',
                          badge: 'Mengisi Link',
                        },
                      ].map((sec) => {
                        const secState = replyKartuVerif[sec.key] || {
                          done: false,
                          tanggal: '',
                          petugas: '',
                          link: '',
                        };
                        const updateSec = (patch) =>
                          setReplyKartuVerif((prev) => ({
                            ...prev,
                            [sec.key]: {
                              ...(prev?.[sec.key] || {}),
                              ...patch,
                            },
                          }));
                        return (
                          <div
                            key={sec.key}
                            className={`p-3 rounded-lg border space-y-2 transition-colors ${
                              secState.done
                                ? 'bg-emerald-50/60 border-emerald-200'
                                : 'bg-white border-zinc-200'
                            }`}
                          >
                            <label className="flex items-center justify-between gap-2 cursor-pointer">
                              <span className="inline-flex items-center gap-2 text-xs font-bold text-zinc-900">
                                <input
                                  type="checkbox"
                                  checked={Boolean(secState.done)}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    updateSec({
                                      done: checked,
                                      tanggal:
                                        checked && !secState.tanggal
                                          ? new Date().toISOString().slice(0, 10)
                                          : secState.tanggal,
                                    });
                                  }}
                                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                                />
                                <span>{sec.label}</span>
                              </span>
                              <span
                                className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full border ${
                                  secState.done
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                                }`}
                              >
                                {secState.done ? `✓ ${sec.badge}` : 'Belum'}
                              </span>
                            </label>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10.5px] font-semibold text-zinc-500 mb-1">
                                  Tanggal
                                </label>
                                <input
                                  type="date"
                                  value={
                                    /^\d{4}-\d{2}-\d{2}$/.test(secState.tanggal || '')
                                      ? secState.tanggal
                                      : ''
                                  }
                                  onChange={(e) => updateSec({ tanggal: e.target.value })}
                                  className="w-full h-8 px-2.5 text-xs bg-white border border-zinc-300 rounded-md focus:border-[#CD0B20] outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[10.5px] font-semibold text-zinc-500 mb-1">
                                  Petugas
                                </label>
                                <input
                                  type="text"
                                  list="reply-kartu-petugas-list"
                                  value={secState.petugas || ''}
                                  onChange={(e) => updateSec({ petugas: e.target.value })}
                                  placeholder="Nama petugas..."
                                  className="w-full h-8 px-2.5 text-xs bg-white border border-zinc-300 rounded-md focus:border-[#CD0B20] outline-none"
                                />
                              </div>
                            </div>

                            {sec.key === 'tracer_study' && (
                              <div>
                                <label className="block text-[10.5px] font-semibold text-zinc-500 mb-1">
                                  Link / Bukti Tracer Study
                                </label>
                                <input
                                  type="text"
                                  value={secState.link || ''}
                                  onChange={(e) => updateSec({ link: e.target.value })}
                                  placeholder="Link atau catatan bukti pengisian Tracer Study"
                                  className="w-full h-8 px-2.5 text-xs bg-white border border-zinc-300 rounded-md focus:border-[#CD0B20] outline-none"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!isSuratMasukMode && !isKartuIjazahTicket(replyTarget) && (
                    <PenandatanganFieldset
                      value={replySig}
                      onChange={setReplySig}
                      pegawaiList={pegawaiList}
                      compact
                    />
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="reply-note" className="block text-xs font-semibold text-zinc-800">
                      Catatan Balasan untuk Pemohon (Tampil di Lacak Resi)
                    </label>
                    <textarea
                      id="reply-note"
                      rows={3}
                      value={replyNote}
                      onChange={(e) => setReplyNote(e.target.value)}
                      placeholder="Contoh: Permohonan disetujui. Surat sudah selesai dicetak dan dapat diambil di ruang Tata Usaha."
                      className="w-full p-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none resize-y"
                    />
                  </div>

                  {isSuratMasukMode && onForwardTicketToKepsek && (
                    <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/80 space-y-2.5">
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={forwardToKepsekChecked}
                          onChange={(e) => setForwardToKepsekChecked(e.target.checked)}
                          className="mt-0.5 w-4 h-4 accent-[#CD0B20] rounded cursor-pointer"
                        />
                        <span className="text-xs text-zinc-700 leading-relaxed">
                          <strong className="text-zinc-950 block">
                            Teruskan ke Meja Pimpinan (ACC &amp; Disposisi)
                          </strong>
                          Kirim ke Kepala Sekolah atau Waka untuk segera diberi arahan/disposisi.
                        </span>
                      </label>

                      {forwardToKepsekChecked && (
                        <div className="pl-6 space-y-2">
                          <select
                            value={forwardTargetRole}
                            onChange={(e) => setForwardTargetRole(e.target.value)}
                            aria-label="Pilih tujuan pimpinan"
                            className="w-full h-9 px-2.5 text-xs font-semibold bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                          >
                            <option value="kepsek">Kepala Sekolah (Aris Puji Santoso, S.Kom., M.M)</option>
                            <option value="waka">Waka (Wakil Kepala Sekolah)</option>
                          </select>

                          {forwardTargetRole === 'waka' && (
                            <select
                              value={forwardWakaUnit}
                              onChange={(e) => setForwardWakaUnit(e.target.value)}
                              aria-label="Pilih nama Waka penerima"
                              className="w-full h-9 px-2.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                            >
                              <option value="ALL">Semua Waka &amp; Kepala TU ({buildDynamicPohOptions(pegawaiList).length} Pejabat)</option>
                              {buildDynamicPohOptions(pegawaiList).map((w) => (
                                <option key={w.nip} value={w.unit}>
                                  {w.nama} — {w.jabatan}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </form>
              ) : (
                replyTarget.catatan_admin && (
                  <div className="text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-3.5 text-zinc-700">
                    <span className="font-semibold text-zinc-900">Catatan Admin:</span>{' '}
                    {replyTarget.catatan_admin}
                  </div>
                )
              )}
            </div>

            {/* Footer Modal */}
            <div className="px-6 py-3.5 border-t border-zinc-200/80 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {!isSuratMasukMode && onPrintTicket ? (
                <button
                  type="button"
                  onClick={() => {
                    const editedFields = buildEditedTicketPayloadFields();
                    const { extra_top_fields: extraTop = {}, ...restEdited } = editedFields;
                    onPrintTicket({
                      ...replyTarget,
                      ...extraTop,
                      ...restEdited,
                      ...buildReplyKartuPayloadFields(),
                      nomor_registrasi: replyNomor.trim() || replyTarget.nomor_registrasi,
                      tgl_penandatanganan: replySig.tanggal_surat || replyTarget.tgl_penandatanganan,
                      penandatangan_tipe: replySig.penandatangan_tipe,
                      jabatan_penandatangan: replySig.jabatan_penandatangan,
                      nama_penandatangan: replySig.nama_penandatangan,
                      nip_penandatangan: replySig.nip_penandatangan,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pratinjau / Word</span>
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg transition-colors"
              >
                {canCrud ? 'Batal' : 'Tutup'}
              </button>
              {canCrud && (
                <button
                  type="submit"
                  form="reply-ticket-form"
                  disabled={savingReply}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60"
                >
                  {savingReply && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {forwardToKepsekChecked
                      ? 'Simpan & Kirim Pimpinan'
                      : isSuratMasukMode
                      ? 'Simpan & Kirim ke Resi'
                      : editDataMode
                      ? 'Simpan Perubahan & ACC'
                      : 'Simpan Keputusan ACC'}
                  </span>
                </button>
              )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {canCrud && deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-ticket-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="space-y-1.5">
              <h2 id="delete-ticket-title" className="font-display text-base font-bold text-zinc-950">
                {isSuratMasukMode ? 'Hapus Surat Masuk?' : 'Hapus Permintaan Surat?'}
              </h2>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Data <strong className="font-mono text-zinc-900">{deleteTarget.code}</strong> dari{' '}
                <strong className="text-zinc-900">{deleteTarget.senderName}</strong> akan dihapus permanen.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
