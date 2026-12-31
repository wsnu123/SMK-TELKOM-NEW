import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  GraduationCap,
  Home,
  Loader2,
  LogIn,
  PlayCircle,
  Printer,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  DEMO_STORAGE_KEYS,
  FASILITAS_OPTIONS,
  generateAutoNomorSuratTamu,
  generateGuestTicketCode,
  JENIS_LAYANAN_TAMU_OPTIONS,
  UNIT_OPTIONS,
} from '../firebase';
import DynamicLayananForm from '../components/DynamicLayananForm';
import heroExecutiveBgImg from '../assets/images/telkom_hero_executive_red_1796653532446.jpg';
import {
  getResiCategoryFromCode,
  isValidResiCode,
  normalizeResiCode,
} from '../utils/notificationBadges';
import { getSchemasByKategori } from '../seeds/layananSuratSchemas';
import {
  fetchPublicSchedule,
  submitPublicTicket,
  trackPublicTicketStatus,
} from '../services/apiClient';

const PrintPreviewModal = lazy(() => import('../components/PrintPreviewModal'));
const TutorialVideoModal = lazy(() => import('../components/TutorialVideoModal'));

function timesOverlap(startA, endA, startB, endB) {
  if (!startA || !endA || !startB || !endB) return false;
  return startA < endB && startB < endA;
}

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

function readLocalTickets() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEYS.PERMOHONAN_TAMU);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalTicket(entry) {
  try {
    const current = readLocalTickets();
    const filtered = current.filter((item) => item.kode_tiket !== entry.kode_tiket);
    localStorage.setItem(
      DEMO_STORAGE_KEYS.PERMOHONAN_TAMU,
      JSON.stringify([entry, ...filtered])
    );
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi browser
  }
}

function readLocalPublicSchedule() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEYS.BOOKING_FASILITAS);
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    return list
      .filter((b) => b.status_booking === 'Disetujui' || b.status_booking === 'Daftar Tunggu')
      .map((b) => ({
        id: b.id,
        fasilitas: b.fasilitas,
        tgl_pemakaian: b.tgl_pemakaian,
        jam_mulai: b.jam_mulai,
        jam_selesai: b.jam_selesai,
        kegiatan_singkat: String(b.keperluan || 'Kegiatan Terjadwal').slice(0, 120),
        status_booking: b.status_booking,
      }));
  } catch {
    return [];
  }
}

function getStatusBadgeMeta(status) {
  switch (status) {
    case 'Disetujui':
      return {
        label: 'Disetujui',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        Icon: CheckCircle2,
      };
    case 'Diproses':
      return {
        label: 'Sedang Diproses',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
        Icon: Clock,
      };
    case 'Ditolak':
      return {
        label: 'Ditolak',
        className: 'bg-red-50 text-[#CD0B20] border-red-200',
        Icon: XCircle,
      };
    default:
      return {
        label: 'Diajukan',
        className: 'bg-sky-50 text-sky-700 border-sky-200',
        Icon: Send,
      };
  }
}

export default function PublicPortal({
  initialTab = 'siswa-alumni',
  onBackToLobby,
  onGoToLogin,
  onGoToDashboard,
}) {
  const { user } = useAuth();
  const resolvedInitialTab =
    initialTab === 'lacak-tiket' || initialTab === 'mahasiswa'
      ? initialTab
      : 'siswa-alumni';

  const [activeTab, setActiveTab] = useState(resolvedInitialTab); // 'siswa-alumni' | 'mahasiswa' | 'lacak-tiket'
  const [tamuSubTab, setTamuSubTab] = useState('surat');

  useEffect(() => {
    setActiveTab(resolvedInitialTab);
  }, [resolvedInitialTab]);

  // Form Kirim Surat / Permohonan Tamu (Nomor Surat Pengantar otomatis & berurutan anti-bentrok)
  const [isManualSuratNomor, setIsManualSuratNomor] = useState(false);
  const [suratForm, setSuratForm] = useState(() => ({
    jenis_layanan: '',
    nama_pengirim: '',
    instansi: '',
    kontak: '',
    unit_tujuan: 'Humas/HUM',
    nomor_surat_tamu: generateAutoNomorSuratTamu({
      unitTujuan: 'Humas/HUM',
      kategori: 'tamu',
      kodeRingkas: 'INST',
      existingList: readLocalTickets(),
    }),
    perihal: '',
  }));
  const [suratSubmitting, setSuratSubmitting] = useState(false);
  const [suratError, setSuratError] = useState('');
  const [submittedReceipt, setSubmittedReceipt] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Jadwal Publik & Form Booking Fasilitas Tamu (Nomor Surat Permohonan otomatis & berurutan)
  const [isManualBookingNomor, setIsManualBookingNomor] = useState(false);
  const [publicSchedule, setPublicSchedule] = useState([]);
  const [loadingSchedule, setLoadingSchedule] = useState(true);
  const [scheduleFacilityFilter, setScheduleFacilityFilter] = useState('ALL');
  const [bookingForm, setBookingForm] = useState(() => ({
    fasilitas: FASILITAS_OPTIONS[1], // Aula Serbaguna default untuk tamu eksternal
    tgl_pemakaian: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    jam_mulai: '08:30',
    jam_selesai: '11:30',
    nama_pengirim: '',
    instansi: '',
    kontak: '',
    unit_tujuan: 'Sarpras/SAR',
    nomor_surat_tamu: generateAutoNomorSuratTamu({
      unitTujuan: 'Sarpras/SAR',
      kategori: 'booking',
      kodeRingkas: 'BOOK',
      existingList: readLocalTickets(),
    }),
    perihal: '',
  }));
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');

  // Lacak Tiket Publik (mendukung TAMU-... & GURU-... dengan live Firestore onSnapshot)
  const [ticketQuery, setTicketQuery] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');
  const [trackedTicket, setTrackedTicket] = useState(null);
  const [copiedTrackedCode, setCopiedTrackedCode] = useState(false);
  const [recentCodes, setRecentCodes] = useState([]);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [printPreview, setPrintPreview] = useState({
    open: false,
    title: '',
    subtitle: '',
    html: '',
    suratContext: null,
  });
  const unsubscribeTrackRef = useRef(null);

  useEffect(() => {
    return () => {
      if (typeof unsubscribeTrackRef.current === 'function') {
        unsubscribeTrackRef.current();
        unsubscribeTrackRef.current = null;
      }
    };
  }, []);

  // Muat daftar kode resi terbaru di browser (baik TAMU maupun GURU) untuk kemudahan pelacakan
  useEffect(() => {
    const locals = readLocalTickets();
    setRecentCodes(locals.slice(0, 4).map((t) => t.kode_tiket));
  }, [submittedReceipt]);

  // Muat jadwal publik dari server bersama (/api/public/schedule), fallback lokal jika offline
  const loadPublicSchedule = useCallback(async () => {
    setLoadingSchedule(true);
    try {
      let serverRows = [];
      try {
        serverRows = await fetchPublicSchedule();
      } catch (err) {
        console.warn('Gagal membaca jadwal publik server, memakai jadwal lokal:', err);
      }

      const merged = serverRows.length > 0 ? serverRows : readLocalPublicSchedule();
      merged.sort((a, b) => {
        const d = String(a.tgl_pemakaian || '').localeCompare(String(b.tgl_pemakaian || ''));
        if (d !== 0) return d;
        return String(a.jam_mulai || '').localeCompare(String(b.jam_mulai || ''));
      });
      setPublicSchedule(merged);
    } finally {
      setLoadingSchedule(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'tamu') {
      loadPublicSchedule();
    }
  }, [activeTab, loadPublicSchedule]);

  const filteredSchedule = useMemo(() => {
    if (scheduleFacilityFilter === 'ALL') return publicSchedule;
    return publicSchedule.filter((s) => s.fasilitas === scheduleFacilityFilter);
  }, [publicSchedule, scheduleFacilityFilter]);

  // Deteksi bentrok live pada form booking fasilitas tamu
  const bookingConflictSlot = useMemo(() => {
    if (!bookingForm.fasilitas || !bookingForm.tgl_pemakaian) return null;
    if (!bookingForm.jam_mulai || !bookingForm.jam_selesai) return null;
    return (
      publicSchedule.find(
        (slot) =>
          slot.status_booking === 'Disetujui' &&
          slot.fasilitas === bookingForm.fasilitas &&
          slot.tgl_pemakaian === bookingForm.tgl_pemakaian &&
          timesOverlap(
            bookingForm.jam_mulai,
            bookingForm.jam_selesai,
            slot.jam_mulai,
            slot.jam_selesai
          )
      ) || null
    );
  }, [
    publicSchedule,
    bookingForm.fasilitas,
    bookingForm.tgl_pemakaian,
    bookingForm.jam_mulai,
    bookingForm.jam_selesai,
  ]);

  // Helper submit atomik ke permohonan_tamu + status_tiket_publik (+ local mirror) dengan proteksi anti-bentrok
  const submitGuestTicket = async ({
    kategori_pemohon = 'tamu',
    kode_formulir = null,
    jenis_layanan,
    nama_pengirim,
    instansi,
    kontak,
    unit_tujuan,
    nomor_surat_tamu,
    perihal,
    detail_isian = null,
    berkas_nama = null,
    berkas_tipe = null,
    berkas_url = null,
    fasilitas = null,
    tgl_pemakaian = null,
    jam_mulai = null,
    jam_selesai = null,
    verifikasi_kelulusan = null,
  }) => {
    const existingLocalTickets = readLocalTickets();
    const kodeTiket = generateGuestTicketCode(existingLocalTickets);
    const usedNomorSet = new Set(
      existingLocalTickets
        .flatMap((t) => [t.nomor_surat_tamu, t.nomor_registrasi])
        .filter(Boolean)
        .map((v) => String(v).trim().toUpperCase())
    );

    let resolvedNomor = nomor_surat_tamu?.trim() || '';
    if (!resolvedNomor || usedNomorSet.has(resolvedNomor.toUpperCase())) {
      resolvedNomor = generateAutoNomorSuratTamu({
        unitTujuan: unit_tujuan || 'Humas/HUM',
        kategori: fasilitas ? 'booking' : kategori_pemohon,
        kodeRingkas: fasilitas ? 'BOOK' : 'INST',
        existingList: existingLocalTickets,
      });
    }
    const cleanNomor = resolvedNomor.slice(0, 120);
    const cleanPerihal = perihal.trim();
    const perihalSingkat = cleanPerihal.slice(0, 155);

    const privatePayload = {
      kode_tiket: kodeTiket,
      kategori_pemohon,
      kode_formulir: kode_formulir || null,
      jenis_layanan,
      nama_pengirim: nama_pengirim.trim(),
      instansi: instansi.trim(),
      kontak: kontak.trim(),
      unit_tujuan,
      nomor_surat_tamu: cleanNomor,
      perihal: cleanPerihal,
      detail_isian: detail_isian || null,
      berkas_nama: berkas_nama || null,
      berkas_tipe: berkas_tipe || null,
      berkas_url: berkas_url || null,
      fasilitas: fasilitas || null,
      tgl_pemakaian: tgl_pemakaian || null,
      jam_mulai: jam_mulai || null,
      jam_selesai: jam_selesai || null,
      status_tiket: 'Diajukan',
      catatan_admin: null,
      nomor_registrasi: cleanNomor,
      ...(verifikasi_kelulusan ? { verifikasi_kelulusan } : {}),
    };

    let syncedToServer = false;
    let syncErrorMessage = '';
    let savedEntry = {
      id: kodeTiket,
      ...privatePayload,
      created_at: new Date().toISOString(),
    };

    try {
      const serverTicket = await submitPublicTicket(privatePayload);
      if (serverTicket) {
        savedEntry = serverTicket;
        syncedToServer = true;
      }
    } catch (err) {
      syncErrorMessage = err?.message || 'Koneksi ke server terputus. Silakan coba kirim ulang.';
      console.warn('Gagal mengirim ke server publik, menyimpan salinan lokal:', err);
    }

    saveLocalTicket(savedEntry);

    return { ...savedEntry, syncedToCloud: syncedToServer, syncErrorMessage };
  };

  const handleDynamicFormSubmit = async (payload) => {
    const receipt = await submitGuestTicket(payload);
    setSubmittedReceipt(receipt);
  };

  const handleSuratSubmit = async (e) => {
    e.preventDefault();
    setSuratError('');

    const cleanJenis = suratForm.jenis_layanan.trim();
    if (cleanJenis.length < 3 || cleanJenis.length > 100) {
      setSuratError('Jenis layanan wajib diisi (3–100 karakter).');
      return;
    }
    if (suratForm.nama_pengirim.trim().length < 2) {
      setSuratError('Nama pengirim wajib diisi (minimal 2 karakter).');
      return;
    }
    if (suratForm.instansi.trim().length < 2) {
      setSuratError('Asal instansi / lembaga / perusahaan wajib diisi.');
      return;
    }
    if (suratForm.kontak.trim().length < 5) {
      setSuratError('Nomor WhatsApp atau email aktif wajib diisi (minimal 5 karakter).');
      return;
    }
    if (suratForm.perihal.trim().length < 5) {
      setSuratError('Perihal / uraian surat wajib diisi (minimal 5 karakter).');
      return;
    }

    setSuratSubmitting(true);
    try {
      const receipt = await submitGuestTicket({
        ...suratForm,
        jenis_layanan: cleanJenis,
      });
      setSubmittedReceipt(receipt);
      setIsManualSuratNomor(false);
      setSuratForm({
        jenis_layanan: '',
        nama_pengirim: '',
        instansi: '',
        kontak: '',
        unit_tujuan: 'Humas/HUM',
        nomor_surat_tamu: generateAutoNomorSuratTamu({
          unitTujuan: 'Humas/HUM',
          kategori: 'tamu',
          kodeRingkas: 'INST',
          existingList: readLocalTickets(),
        }),
        perihal: '',
      });
    } catch (err) {
      console.error('Gagal mengirim permohonan tamu:', err);
      setSuratError('Terjadi kendala saat mengirim permohonan. Silakan coba lagi.');
    } finally {
      setSuratSubmitting(false);
    }
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setBookingError('');

    if (bookingForm.nama_pengirim.trim().length < 2) {
      setBookingError('Nama penanggung jawab wajib diisi.');
      return;
    }
    if (bookingForm.instansi.trim().length < 2) {
      setBookingError('Asal instansi / komunitas / lembaga wajib diisi.');
      return;
    }
    if (bookingForm.kontak.trim().length < 5) {
      setBookingError('Nomor WhatsApp atau email aktif wajib diisi.');
      return;
    }
    if (!bookingForm.tgl_pemakaian || !bookingForm.jam_mulai || !bookingForm.jam_selesai) {
      setBookingError('Tanggal dan jam pemakaian fasilitas wajib dipilih.');
      return;
    }
    if (bookingForm.jam_selesai <= bookingForm.jam_mulai) {
      setBookingError('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }
    if (bookingForm.perihal.trim().length < 5) {
      setBookingError('Uraian kegiatan / keperluan peminjaman wajib diisi.');
      return;
    }

    setBookingSubmitting(true);
    try {
      const receipt = await submitGuestTicket({
        ...bookingForm,
        jenis_layanan: 'Permohonan Peminjaman Fasilitas',
      });
      setSubmittedReceipt(receipt);
      setIsManualBookingNomor(false);
      setBookingForm((prev) => ({
        ...prev,
        nama_pengirim: '',
        instansi: '',
        kontak: '',
        nomor_surat_tamu: generateAutoNomorSuratTamu({
          unitTujuan: prev.unit_tujuan || 'Sarpras/SAR',
          kategori: 'booking',
          kodeRingkas: 'BOOK',
          existingList: readLocalTickets(),
        }),
        perihal: '',
      }));
    } catch (err) {
      console.error('Gagal mengirim pengajuan booking tamu:', err);
      setBookingError('Terjadi kendala saat mengirim pengajuan booking. Silakan coba lagi.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const getKategoriBadgeLabel = (ticket) => {
    const cat = ticket?.kategori_pemohon || getResiCategoryFromCode(ticket?.kode_tiket);
    switch (cat) {
      case 'guru':
        return 'Guru & Pegawai';
      case 'siswa-alumni':
        return 'Siswa & Alumni';
      case 'mahasiswa':
        return 'Mahasiswa';
      default:
        return 'Tamu / Instansi';
    }
  };

  const handlePrintResi = async (ticketObj) => {
    if (!ticketObj) return;
    const { buildBuktiResiPrintHtml, generateQrSvg } = await import('../utils/exportAndPrint');
    const qrPayload = `SMK-TELKOM-PWT|RESI:${ticketObj.kode_tiket}|STATUS:${ticketObj.status_tiket || 'Diajukan'}|NO:${ticketObj.nomor_registrasi || '-'}`;
    const qrSvg = await generateQrSvg(qrPayload, 92);
    const html = buildBuktiResiPrintHtml({ ticket: ticketObj, qrSvg });
    setPrintPreview({
      open: true,
      title: `Bukti Resi Pelacakan — ${ticketObj.kode_tiket}`,
      subtitle: 'Dilengkapi Kop Sekolah SMK Telkom Purwokerto & QR Code Verifikasi',
      html,
      suratContext: null,
    });
  };

  const isKartuSyaratLengkap = (record) => {
    const v = record?.verifikasi_kelulusan;
    if (!v || typeof v !== 'object') return false;
    return Boolean(v.administrasi?.done && v.perpustakaan?.done && v.tracer_study?.done);
  };

  const handlePrintKartuIjazah = async (ticketOrDraft) => {
    if (!ticketOrDraft || !isKartuSyaratLengkap(ticketOrDraft)) return;
    const { buildSuratResmiPrintHtml } = await import('../utils/exportAndPrint');
    const contextSurat = {
      ...ticketOrDraft,
      jenis_template: 'kartu_syarat_ijazah',
      nomor_surat: ticketOrDraft.nomor_registrasi || ticketOrDraft.kode_tiket || 'Kartu-Syarat-Ijazah',
    };
    const html = buildSuratResmiPrintHtml({
      surat: contextSurat,
      mode: 'kartu_syarat_ijazah',
    });
    setPrintPreview({
      open: true,
      title: `Kartu Syarat Pengambilan Dokumen Kelulusan${contextSurat.nama || contextSurat.nama_pengirim ? ` — ${contextSurat.nama || contextSurat.nama_pengirim}` : ''}`,
      subtitle: 'Administrasi · Perpustakaan (Bebas Perpustakaan) · Tracer Study — Siap Cetak / Unduh Word',
      html,
      suratContext: { surat: contextSurat, mode: 'kartu_syarat_ijazah', qrSvg: '' },
    });
  };

  const handleLookupTicket = async (codeOverride) => {
    const rawCode = typeof codeOverride === 'string' ? codeOverride : ticketQuery;
    const normalized = normalizeResiCode(rawCode);

    if (typeof unsubscribeTrackRef.current === 'function') {
      unsubscribeTrackRef.current();
      unsubscribeTrackRef.current = null;
    }

    setTrackingError('');
    setTrackedTicket(null);

    if (!normalized || normalized.length < 4) {
      setTrackingError(
        'Masukkan kode resi (TAMU-... / GURU-...) atau nomor surat (contoh: 046/INST-SIS/SMKTEL/XII/2026).'
      );
      return;
    }

    setTicketQuery(normalized);
    setTrackingLoading(true);

    const findLocalTicket = () => {
      const locals = readLocalTickets();
      const localMatch = locals.find((t) => {
        const candidates = [t.kode_tiket, t.nomor_registrasi, t.nomor_surat_tamu];
        return candidates.some((c) => normalizeResiCode(c) === normalized);
      });
      if (!localMatch) return null;
      return {
        kode_tiket: localMatch.kode_tiket,
        kategori_pemohon:
          localMatch.kategori_pemohon || getResiCategoryFromCode(localMatch.kode_tiket) || 'tamu',
        jenis_layanan: localMatch.jenis_layanan,
        instansi: localMatch.instansi,
        unit_tujuan: localMatch.unit_tujuan,
        perihal_singkat: String(localMatch.perihal_singkat || localMatch.perihal || '').slice(0, 155),
        fasilitas: localMatch.fasilitas || null,
        tgl_pemakaian: localMatch.tgl_pemakaian || null,
        jam_mulai: localMatch.jam_mulai || null,
        jam_selesai: localMatch.jam_selesai || null,
        status_tiket: localMatch.status_tiket || 'Diajukan',
        catatan_admin: localMatch.catatan_admin || null,
        nomor_registrasi: localMatch.nomor_registrasi || localMatch.nomor_surat_tamu || null,
        created_at: localMatch.created_at,
      };
    };

    try {
      let found = null;
      try {
        found = await trackPublicTicketStatus(normalized);
      } catch (err) {
        console.warn('Lookup server gagal, mengecek data lokal:', err);
      }

      if (!found) {
        found = findLocalTicket();
      }

      if (!found) {
        setTrackingError(
          `Kode resi atau nomor surat "${normalized}" tidak ditemukan. Periksa kembali penulisan atau pastikan surat sudah dikirim.`
        );
      } else {
        setTrackedTicket(found);
      }
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleCopyTicket = async (code) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Abaikan
    }
  };

  const handleCopyTrackedCode = async (code) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
      setCopiedTrackedCode(true);
      window.setTimeout(() => setCopiedTrackedCode(false), 2000);
    } catch {
      // Abaikan
    }
  };

  const handleTrackSubmitted = () => {
    if (!submittedReceipt?.kode_tiket) return;
    const code = submittedReceipt.kode_tiket;
    setSubmittedReceipt(null);
    setActiveTab('lacak-tiket');
    handleLookupTicket(code);
  };

  const renderReceiptBanner = () => {
    if (!submittedReceipt) return null;
    const isSynced = submittedReceipt.syncedToCloud !== false;
    return (
      <div
        className={`bg-white rounded-2xl border-2 shadow-sm overflow-hidden ${
          isSynced ? 'border-emerald-200' : 'border-amber-300'
        }`}
      >
        <div
          className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
            isSynced
              ? 'bg-emerald-50/90 border-emerald-200/80'
              : 'bg-amber-50 border-amber-200/90'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 ${
                isSynced ? 'bg-emerald-600' : 'bg-amber-600'
              }`}
            >
              {isSynced ? (
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-zinc-900">
                {isSynced
                  ? 'Permohonan Berhasil Dikirim'
                  : 'Gagal Mengirim ke Server Tata Usaha'}
              </h3>
              <p className="text-xs text-zinc-700">
                {isSynced
                  ? 'Simpan kode tiket berikut untuk memantau status verifikasi dari Tata Usaha.'
                  : submittedReceipt.syncErrorMessage ||
                    'Data baru tersimpan sementara di browser ini dan BELUM masuk ke server Tata Usaha. Silakan cek koneksi lalu ajukan ulang.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSubmittedReceipt(null)}
            className="text-xs font-semibold text-zinc-600 hover:text-zinc-900 px-3 py-1.5 rounded-lg hover:bg-white/80 transition-colors"
          >
            Buat Pengajuan Baru
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="rounded-xl bg-[#FAFAFB] border border-zinc-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Kode Tiket Pelacakan Resmi
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-[#CD0B20] tracking-tight mt-1">
                {submittedReceipt.kode_tiket}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyTicket(submittedReceipt.kode_tiket)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Kode</span>
                  </>
                )}
              </button>
              {submittedReceipt.kode_formulir === 'kartu-syarat-ijazah' &&
                isKartuSyaratLengkap(submittedReceipt) && (
                <button
                  type="button"
                  onClick={() => handlePrintKartuIjazah(submittedReceipt)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#CD0B20] bg-red-50 border border-red-200 hover:bg-red-100/80 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                  <span>Cetak Kartu Syarat Ijazah</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handlePrintResi(submittedReceipt)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                <span>Cetak Bukti Resi (QR)</span>
              </button>
              <button
                type="button"
                onClick={handleTrackSubmitted}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors whitespace-nowrap"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lacak Status Resi</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-100">
              <p className="text-zinc-500">Jenis Layanan</p>
              <p className="font-semibold text-zinc-900 mt-0.5">{submittedReceipt.jenis_layanan}</p>
            </div>
            <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-100">
              <p className="text-zinc-500">Instansi / Pengirim</p>
              <p className="font-semibold text-zinc-900 mt-0.5 truncate">
                {submittedReceipt.instansi}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-100">
              <p className="text-zinc-500">Unit Tujuan</p>
              <p className="font-semibold text-zinc-900 mt-0.5">
                {String(submittedReceipt.unit_tujuan || '-').split('/')[0]}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-zinc-900 flex flex-col">
      {/* Top Header — Ramping Ala Aplikasi Mobile (h-14) & Desktop (h-16) */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-white/95 backdrop-blur-xl border-b border-zinc-200/85 px-4 sm:px-6 flex items-center">
        <div className="max-w-[1280px] w-full mx-auto flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToLobby}
            aria-label="Kembali ke beranda SMK Telkom Purwokerto"
            className="flex items-center shrink-0"
          >
            <img
              src="/logo-smk-telkom.png"
              alt="Logo SMK Telkom Purwokerto"
              className="h-7 sm:h-9 w-auto object-contain shrink-0"
            />
          </button>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTutorialOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 text-xs sm:text-sm font-semibold text-[#CD0B20] bg-red-50/80 border border-red-200/80 hover:bg-red-100/70 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <PlayCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Panduan</span>
            </button>

            <button
              type="button"
              onClick={onBackToLobby}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 text-xs sm:text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Beranda</span>
            </button>

            <button
              type="button"
              onClick={user ? onGoToDashboard : onGoToLogin}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">{user ? 'Panel' : 'Masuk'}</span>
              <span className="hidden sm:inline">{user ? 'Dashboard Admin' : 'Login Admin'}</span>
            </button>

            <div className="hidden md:block h-5 w-px bg-zinc-200 shrink-0" aria-hidden="true" />

            <img
              src="/logo-nextgen-telkom.png"
              alt="Logo NextGen Telkom"
              className="hidden md:block h-7 w-auto object-contain shrink-0"
            />
          </div>
        </div>
      </header>

      {/* Hero Banner Layanan Publik Terpadu — Senada dengan Arsitektur Kaca Merah Beranda */}
      <section className="relative overflow-hidden bg-[#CD0B20] text-white">
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
          <img
            src={heroExecutiveBgImg}
            alt=""
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-[60%_50%] opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#9E0718]/80 via-[#CD0B20]/58 to-[#8A0514]/82" />
        </div>
        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 pt-4 pb-9 sm:py-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-5">
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2">
                <span className="w-4 h-[2px] rounded-full bg-[#FFE082]" aria-hidden="true" />
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] text-[#FFE082]">
                  Layanan Persuratan · SMK Telkom Purwokerto
                </p>
              </div>
              <h1 className="font-display text-xl sm:text-2xl lg:text-[28px] font-extrabold tracking-tight text-white leading-tight">
                Portal Layanan Surat &amp; Tamu
              </h1>
              <p className="text-xs sm:text-[13px] text-white/85 leading-snug">
                Ajukan surat keterangan siswa, alumni, hingga surat observasi &amp; riset mahasiswa tanpa perlu login.
              </p>
            </div>

            <div className="hidden lg:flex items-center gap-2 text-xs text-red-100/95 bg-black/15 border border-white/15 rounded-xl px-3.5 py-2.5 shrink-0">
              <ShieldCheck className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
              <span>Data pemohon dilindungi &amp; hanya diakses Petugas TU</span>
            </div>
          </div>

          {/* 3 Tab Segmented Control Ringkas */}
          <div
            role="tablist"
            aria-label="Kategori layanan portal publik"
            className="mt-3.5 sm:mt-4 p-1 sm:p-0 rounded-2xl sm:rounded-none bg-black/20 sm:bg-transparent grid grid-cols-3 gap-1 sm:gap-2.5"
          >
            {[
              {
                id: 'siswa-alumni',
                title: 'Siswa & Alumni',
                desc: `${getSchemasByKategori('siswa-alumni').length} layanan surat resmi sekolah`,
                Icon: GraduationCap,
              },
              {
                id: 'mahasiswa',
                title: 'Mahasiswa',
                desc: 'Surat observasi & penelitian mahasiswa',
                Icon: BookOpen,
              },
              {
                id: 'lacak-tiket',
                title: 'Lacak Resi',
                desc: 'Cek progres surat Siswa, Mahasiswa & Guru',
                Icon: Search,
              },
            ].map(({ id, title, desc, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveTab(id);
                    setSubmittedReceipt(null);
                  }}
                  className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2.5 px-2 py-2 sm:px-3.5 sm:py-2.5 rounded-xl text-center sm:text-left transition-all active:scale-[0.98] border cursor-pointer ${
                    isActive
                      ? 'bg-white text-zinc-950 border-white shadow-md'
                      : 'bg-transparent sm:bg-white/10 text-white/90 border-transparent sm:border-white/15 hover:bg-white/12'
                  }`}
                >
                  <div
                    className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive ? 'bg-red-50 text-[#CD0B20]' : 'bg-white/15 text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 w-full">
                    <p className="text-[11px] sm:text-sm font-bold leading-tight truncate">{title}</p>
                    <p
                      className={`hidden sm:block text-xs truncate mt-0.5 ${
                        isActive ? 'text-zinc-500' : 'text-red-100/85'
                      }`}
                    >
                      {desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Content — Sheet Melengkung Rapi di Mobile dengan Ruang Napas Cukup */}
      <main className="relative z-10 -mt-4 sm:mt-0 rounded-t-[24px] sm:rounded-none bg-[#F5F6F8] flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 pt-5 pb-24 sm:py-9">
        {/* ============================================================
            TAB 1 & 2: LAYANAN SISWA & ALUMNI (7 FORM) + MAHASISWA (2 FORM)
           ============================================================ */}
        {(activeTab === 'siswa-alumni' || activeTab === 'mahasiswa') && (
          <div className="space-y-5">
            {submittedReceipt ? (
              renderReceiptBanner()
            ) : (
              <DynamicLayananForm
                key={activeTab}
                kategori={activeTab}
                onSubmitTicket={handleDynamicFormSubmit}
                onPreviewKartuIjazah={handlePrintKartuIjazah}
              />
            )}
          </div>
        )}

        {/* ============================================================
            TAB 3: TAMU / INSTANSI (SURAT DINAS + JADWAL & BOOKING FASILITAS)
           ============================================================ */}
        {activeTab === 'tamu' && (
          <div className="space-y-6">
            {/* Sub-Navigasi Tamu / Instansi */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 bg-white border border-zinc-200 rounded-xl shadow-2xs">
                <button
                  type="button"
                  onClick={() => {
                    setTamuSubTab('surat');
                    setSubmittedReceipt(null);
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    tamuSubTab === 'surat'
                      ? 'bg-[#CD0B20] text-white'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Kirim Surat / Permohonan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTamuSubTab('booking');
                    setSubmittedReceipt(null);
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    tamuSubTab === 'booking'
                      ? 'bg-[#CD0B20] text-white'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  <CalendarDays className="w-4 h-4" aria-hidden="true" />
                  <span>Jadwal &amp; Booking Fasilitas</span>
                </button>
              </div>
            </div>

            {tamuSubTab === 'surat' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-5">
              {submittedReceipt ? (
                renderReceiptBanner()
              ) : (
                <form
                  onSubmit={handleSuratSubmit}
                  noValidate
                  className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden"
                >
                  <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-zinc-950">
                        Formulir Pengiriman Surat / Permohonan Tamu
                      </h2>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Diperuntukkan bagi instansi luar, mitra industri, dinas, atau masyarakat umum.
                      </p>
                    </div>
                  </div>

                  <div className="p-6 space-y-4">
                    {suratError && (
                      <div
                        role="alert"
                        className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-[#CD0B20] flex items-start gap-2"
                      >
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{suratError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="tamu-jenis"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          Jenis Layanan *
                        </label>
                        <input
                          id="tamu-jenis"
                          type="text"
                          list="tamu-jenis-suggestions"
                          maxLength={100}
                          value={suratForm.jenis_layanan}
                          onChange={(e) =>
                            setSuratForm((prev) => ({ ...prev, jenis_layanan: e.target.value }))
                          }
                          placeholder="Ketik sendiri, misal: Surat Dinas, Kunjungan, Kerja Sama..."
                          className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                        />
                        <datalist id="tamu-jenis-suggestions">
                          {JENIS_LAYANAN_TAMU_OPTIONS.map((opt) => (
                            <option key={opt} value={opt} />
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label
                          htmlFor="tamu-unit"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          Unit Tujuan di Sekolah *
                        </label>
                        <select
                          id="tamu-unit"
                          value={suratForm.unit_tujuan}
                          onChange={(e) => {
                            const nextUnit = e.target.value;
                            setSuratForm((prev) => ({
                              ...prev,
                              unit_tujuan: nextUnit,
                              nomor_surat_tamu: isManualSuratNomor
                                ? prev.nomor_surat_tamu
                                : generateAutoNomorSuratTamu({
                                    unitTujuan: nextUnit,
                                    kategori: 'tamu',
                                    kodeRingkas: 'INST',
                                    existingList: readLocalTickets(),
                                  }),
                            }));
                          }}
                          className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                        >
                          {UNIT_OPTIONS.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="tamu-nama"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          Nama Lengkap Pengirim *
                        </label>
                        <input
                          id="tamu-nama"
                          type="text"
                          value={suratForm.nama_pengirim}
                          onChange={(e) =>
                            setSuratForm((prev) => ({ ...prev, nama_pengirim: e.target.value }))
                          }
                          placeholder="Contoh: Drs. Ahmad Fauzi"
                          className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="tamu-instansi"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          Asal Instansi / Perusahaan / Lembaga *
                        </label>
                        <input
                          id="tamu-instansi"
                          type="text"
                          value={suratForm.instansi}
                          onChange={(e) =>
                            setSuratForm((prev) => ({ ...prev, instansi: e.target.value }))
                          }
                          placeholder="Contoh: PT Telkom Indonesia / Dinas Pendidikan"
                          className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="tamu-kontak"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          Nomor WhatsApp / Email Aktif *
                        </label>
                        <input
                          id="tamu-kontak"
                          type="text"
                          value={suratForm.kontak}
                          onChange={(e) =>
                            setSuratForm((prev) => ({ ...prev, kontak: e.target.value }))
                          }
                          placeholder="Contoh: 0812-3456-7890"
                          className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                        />
                        <p className="text-[11px] text-zinc-400 mt-1">
                          Privat — hanya terlihat oleh Admin Tata Usaha.
                        </p>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label
                            htmlFor="tamu-nomor"
                            className="block text-xs font-semibold text-zinc-800"
                          >
                            Nomor Surat Pengantar (Otomatis &amp; Berurutan)
                          </label>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                            {isManualSuratNomor ? 'Mode Manual' : 'Otomatis Urut Anti-Bentrok'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            id="tamu-nomor"
                            type="text"
                            value={suratForm.nomor_surat_tamu}
                            onChange={(e) => {
                              setIsManualSuratNomor(true);
                              setSuratForm((prev) => ({ ...prev, nomor_surat_tamu: e.target.value }));
                            }}
                            placeholder="Contoh: 001/INST-SIS/SMKTEL/XII/2026"
                            className="w-full h-10 px-3 text-sm font-mono font-semibold bg-emerald-50/40 border border-emerald-300 rounded-lg focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none text-zinc-900"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setIsManualSuratNomor(false);
                              setSuratForm((prev) => ({
                                ...prev,
                                nomor_surat_tamu: generateAutoNomorSuratTamu({
                                  unitTujuan: prev.unit_tujuan || 'Humas/HUM',
                                  kategori: 'tamu',
                                  kodeRingkas: 'INST',
                                  existingList: readLocalTickets(),
                                }),
                              }));
                            }}
                            title="Reset ke nomor urut otomatis berikutnya (anti-bentrok)"
                            className="inline-flex items-center gap-1 h-10 px-3 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 rounded-lg transition-colors shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                            <span>Urut Otomatis</span>
                          </button>
                        </div>
                        <p className="text-[11px] text-emerald-700 font-medium mt-1">
                          Nomor terisi otomatis berurutan sesuai unit tujuan dan dijamin tidak bentrok dengan surat lain.
                        </p>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="tamu-perihal"
                        className="block text-xs font-semibold text-zinc-800 mb-1.5"
                      >
                        Perihal / Uraian Permohonan *
                      </label>
                      <textarea
                        id="tamu-perihal"
                        rows={4}
                        value={suratForm.perihal}
                        onChange={(e) =>
                          setSuratForm((prev) => ({ ...prev, perihal: e.target.value }))
                        }
                        placeholder="Jelaskan maksud surat, agenda kunjungan, atau permohonan Anda secara singkat dan jelas..."
                        className="w-full p-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none resize-y"
                      />
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100">
                      <p className="text-xs text-zinc-500">
                        Setelah dikirim, Anda langsung menerima kode tiket{' '}
                        <span className="font-mono font-semibold text-zinc-800">TAMU-...</span>
                      </p>
                      <button
                        type="submit"
                        disabled={suratSubmitting}
                        className="inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
                      >
                        {suratSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            <span>Mengirim...</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" aria-hidden="true" />
                            <span>Kirim Permohonan</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>

            {/* Sidebar Panduan Singkat */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="bg-white rounded-2xl border border-zinc-200/90 p-5 space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-sm font-bold text-zinc-950">
                    Alur Layanan Tamu
                  </h3>
                </div>

                <ol className="space-y-3 text-xs text-zinc-600">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-red-50 text-[#CD0B20] font-bold flex items-center justify-center shrink-0 text-[11px]">
                      1
                    </span>
                    <span>
                      Isi formulir permohonan sesuai unit tujuan di SMK Telkom Purwokerto.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-red-50 text-[#CD0B20] font-bold flex items-center justify-center shrink-0 text-[11px]">
                      2
                    </span>
                    <span>
                      Simpan kode tiket <span className="font-mono font-semibold text-zinc-800">TAMU-...</span> yang muncul otomatis.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-red-50 text-[#CD0B20] font-bold flex items-center justify-center shrink-0 text-[11px]">
                      3
                    </span>
                    <span>
                      Admin Tata Usaha memverifikasi &amp; mencatat ke Agenda Masuk atau Booking Fasilitas resmi.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-red-50 text-[#CD0B20] font-bold flex items-center justify-center shrink-0 text-[11px]">
                      4
                    </span>
                    <span>
                      Pantau status &amp; nomor registrasi resmi kapan saja di tab <strong>Lacak Status Tiket</strong>.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="bg-white rounded-2xl border border-zinc-200/90 p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-zinc-900">
                  <Building2 className="w-4 h-4 text-[#CD0B20]" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold">Jam Layanan Tata Usaha</h3>
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Senin – Jumat, pukul <strong>07.00 – 15.30 WIB</strong>
                  <br />
                  Jl. DI Panjaitan No. 128, Purwokerto Selatan, Banyumas.
                </p>
              </div>
            </aside>
          </div>
            )}

            {/* SUB-TAB 2: JADWAL & BOOKING FASILITAS (TAMU / UMUM) */}
            {tamuSubTab === 'booking' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Kiri: Daftar Jadwal Terisi (Read-only Non-PII) */}
            <section className="lg:col-span-5 bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-zinc-950">
                      Jadwal Fasilitas Terisi
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Periksa slot yang sudah terpakai sebelum mengajukan peminjaman.
                    </p>
                  </div>
                </div>

                <select
                  value={scheduleFacilityFilter}
                  onChange={(e) => setScheduleFacilityFilter(e.target.value)}
                  aria-label="Filter fasilitas jadwal publik"
                  className="w-full h-9 px-3 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                >
                  <option value="ALL">Semua Fasilitas Sekolah</option>
                  {FASILITAS_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="divide-y divide-zinc-100 max-h-[540px] overflow-y-auto">
                {loadingSchedule ? (
                  <div className="p-8 text-center text-xs text-zinc-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
                    <span>Memuat jadwal fasilitas...</span>
                  </div>
                ) : filteredSchedule.length === 0 ? (
                  <div className="p-8 text-center space-y-1.5">
                    <p className="text-sm font-semibold text-zinc-800">Semua Slot Tersedia</p>
                    <p className="text-xs text-zinc-500">
                      Belum ada jadwal pemakaian aktif untuk fasilitas yang dipilih.
                    </p>
                  </div>
                ) : (
                  filteredSchedule.map((slot) => (
                    <div key={slot.id} className="p-4 hover:bg-zinc-50/70 transition-colors space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-zinc-900">{slot.fasilitas}</p>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border whitespace-nowrap ${
                            slot.status_booking === 'Disetujui'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {slot.status_booking}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-zinc-600 font-mono">
                        <span>{formatTanggalIndo(slot.tgl_pemakaian)}</span>
                        <span className="text-zinc-300">·</span>
                        <span>
                          {slot.jam_mulai} – {slot.jam_selesai} WIB
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 line-clamp-2">{slot.kegiatan_singkat}</p>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Kanan: Formulir Pengajuan Booking Fasilitas Tamu */}
            <div className="lg:col-span-7">
              {submittedReceipt ? (
                renderReceiptBanner()
              ) : (
                <form
                  onSubmit={handleBookingSubmit}
                  noValidate
                  className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden"
                >
                  <div className="px-6 py-4 border-b border-zinc-100">
                    <h2 className="font-display text-lg font-bold text-zinc-950">
                      Ajukan Peminjaman Fasilitas (Tamu / Eksternal)
                    </h2>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Pengajuan akan diverifikasi oleh Admin Sarpras &amp; Tata Usaha sebelum jadwal dikonfirmasi.
                    </p>
                  </div>

                  <div className="p-6 space-y-4">
                    {bookingError && (
                      <div
                        role="alert"
                        className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-[#CD0B20] flex items-start gap-2"
                      >
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{bookingError}</span>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="book-fasilitas"
                        className="block text-xs font-semibold text-zinc-800 mb-1.5"
                      >
                        Fasilitas yang Diajukan *
                      </label>
                      <select
                        id="book-fasilitas"
                        value={bookingForm.fasilitas}
                        onChange={(e) =>
                          setBookingForm((prev) => ({ ...prev, fasilitas: e.target.value }))
                        }
                        className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                      >
                        {FASILITAS_OPTIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label
                          htmlFor="book-tgl"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          Tanggal Pemakaian *
                        </label>
                        <input
                          id="book-tgl"
                          type="date"
                          value={bookingForm.tgl_pemakaian}
                          onChange={(e) =>
                            setBookingForm((prev) => ({ ...prev, tgl_pemakaian: e.target.value }))
                          }
                          className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="book-mulai"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          Jam Mulai *
                        </label>
                        <input
                          id="book-mulai"
                          type="time"
                          value={bookingForm.jam_mulai}
                          onChange={(e) =>
                            setBookingForm((prev) => ({ ...prev, jam_mulai: e.target.value }))
                          }
                          className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="book-selesai"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          Jam Selesai *
                        </label>
                        <input
                          id="book-selesai"
                          type="time"
                          value={bookingForm.jam_selesai}
                          onChange={(e) =>
                            setBookingForm((prev) => ({ ...prev, jam_selesai: e.target.value }))
                          }
                          className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                    </div>

                    {/* Indikator Bentrok Real-Time */}
                    {bookingConflictSlot ? (
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                        <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                          <p className="font-semibold">
                            Perhatian: Jadwal bertabrakan dengan slot yang sudah Disetujui (
                            {bookingConflictSlot.jam_mulai}–{bookingConflictSlot.jam_selesai} WIB).
                          </p>
                          <p className="text-amber-800/90 mt-0.5">
                            Anda tetap dapat mengirim pengajuan untuk dipertimbangkan masuk Daftar Tunggu, atau pilih jam/tanggal lain.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center gap-2 text-xs text-emerald-800">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                        <span>
                          Slot waktu yang dipilih saat ini <strong>tersedia</strong> pada jadwal publik.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="book-nama"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          Nama Penanggung Jawab *
                        </label>
                        <input
                          id="book-nama"
                          type="text"
                          value={bookingForm.nama_pengirim}
                          onChange={(e) =>
                            setBookingForm((prev) => ({ ...prev, nama_pengirim: e.target.value }))
                          }
                          placeholder="Nama pemohon / koordinator"
                          className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="book-instansi"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          Instansi / Komunitas / Lembaga *
                        </label>
                        <input
                          id="book-instansi"
                          type="text"
                          value={bookingForm.instansi}
                          onChange={(e) =>
                            setBookingForm((prev) => ({ ...prev, instansi: e.target.value }))
                          }
                          placeholder="Contoh: Komunitas IT Banyumas"
                          className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="book-kontak"
                          className="block text-xs font-semibold text-zinc-800 mb-1.5"
                        >
                          WhatsApp / Email Aktif *
                        </label>
                        <input
                          id="book-kontak"
                          type="text"
                          value={bookingForm.kontak}
                          onChange={(e) =>
                            setBookingForm((prev) => ({ ...prev, kontak: e.target.value }))
                          }
                          placeholder="Contoh: 0812-3456-7890"
                          className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label
                            htmlFor="book-nomor"
                            className="block text-xs font-semibold text-zinc-800"
                          >
                            Nomor Surat Permohonan (Otomatis &amp; Berurutan)
                          </label>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                            {isManualBookingNomor ? 'Mode Manual' : 'Otomatis Urut Anti-Bentrok'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            id="book-nomor"
                            type="text"
                            value={bookingForm.nomor_surat_tamu}
                            onChange={(e) => {
                              setIsManualBookingNomor(true);
                              setBookingForm((prev) => ({
                                ...prev,
                                nomor_surat_tamu: e.target.value,
                              }));
                            }}
                            placeholder="Contoh: 001/BOOK-SAR/SMKTEL/XII/2026"
                            className="w-full h-10 px-3 text-sm font-mono font-semibold bg-emerald-50/40 border border-emerald-300 rounded-lg focus:bg-white focus:border-[#CD0B20] outline-none text-zinc-900"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setIsManualBookingNomor(false);
                              setBookingForm((prev) => ({
                                ...prev,
                                nomor_surat_tamu: generateAutoNomorSuratTamu({
                                  unitTujuan: prev.unit_tujuan || 'Sarpras/SAR',
                                  kategori: 'booking',
                                  kodeRingkas: 'BOOK',
                                  existingList: readLocalTickets(),
                                }),
                              }));
                            }}
                            title="Reset ke nomor urut otomatis berikutnya"
                            className="inline-flex items-center gap-1 h-10 px-3 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 rounded-lg transition-colors shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                            <span>Urut Otomatis</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="book-keperluan"
                        className="block text-xs font-semibold text-zinc-800 mb-1.5"
                      >
                        Keperluan &amp; Estimasi Peserta *
                      </label>
                      <textarea
                        id="book-keperluan"
                        rows={3}
                        value={bookingForm.perihal}
                        onChange={(e) =>
                          setBookingForm((prev) => ({ ...prev, perihal: e.target.value }))
                        }
                        placeholder="Tuliskan nama kegiatan, estimasi jumlah peserta, dan kebutuhan perlengkapan singkat..."
                        className="w-full p-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none resize-y"
                      />
                    </div>

                    <div className="pt-2 border-t border-zinc-100 flex justify-end">
                      <button
                        type="submit"
                        disabled={bookingSubmitting}
                        className="inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
                      >
                        {bookingSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            <span>Mengirim Pengajuan...</span>
                          </>
                        ) : (
                          <>
                            <CalendarDays className="w-4 h-4" aria-hidden="true" />
                            <span>Ajukan Peminjaman Fasilitas</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB 4: LACAK STATUS RESI (GURU & TAMU, REAL-TIME TANPA PII)
           ============================================================ */}
        {activeTab === 'lacak-tiket' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-zinc-950">
                  Lacak Status Surat &amp; Kode Resi
                </h2>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  Masukkan kode resi (<span className="font-mono font-semibold text-zinc-700">TAMU-...</span> /{' '}
                  <span className="font-mono font-semibold text-zinc-700">GURU-...</span>) atau nomor surat
                  (<span className="font-mono font-semibold text-zinc-700">046/INST-SIS/...</span>) untuk memantau progres verifikasi Tata Usaha.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleLookupTicket();
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={ticketQuery}
                    onChange={(e) => setTicketQuery(e.target.value.toUpperCase())}
                    placeholder="Masukkan kode resi (TAMU-... / GURU-...) atau nomor surat..."
                    aria-label="Kode resi atau nomor surat"
                    className="w-full h-11 pl-10 pr-4 text-sm font-mono uppercase bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={trackingLoading}
                  className="inline-flex items-center justify-center gap-2 h-11 px-6 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {trackingLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Mencari...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" aria-hidden="true" />
                      <span>Cek Status</span>
                    </>
                  )}
                </button>
              </form>

              {recentCodes.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-medium text-zinc-500">Coba lacak cepat:</span>
                  {recentCodes.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handleLookupTicket(code)}
                      className="text-[11px] font-mono font-semibold text-zinc-700 hover:text-[#CD0B20] bg-zinc-100 hover:bg-red-50 px-2.5 py-1 rounded-md transition-colors"
                    >
                      {code}
                    </button>
                  ))}
                </div>
              )}

              {trackingError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-[#CD0B20] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{trackingError}</span>
                </div>
              )}
            </div>

            {/* Hasil Pelacakan 4 Tahap + Cetak Bukti Resi QR */}
            {trackedTicket && (
              <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden">
                {(() => {
                  const statusMeta = getStatusBadgeMeta(trackedTicket.status_tiket);
                  const StatusIcon = statusMeta.Icon;
                  const isRejected = trackedTicket.status_tiket === 'Ditolak';
                  const isApproved = trackedTicket.status_tiket === 'Disetujui';
                  const hasNomorResmi = Boolean(trackedTicket.nomor_registrasi);
                  const currentStepIndex = isRejected
                    ? 3
                    : isApproved
                    ? 3
                    : hasNomorResmi
                    ? 2
                    : trackedTicket.status_tiket === 'Diproses'
                    ? 1
                    : 0;
                  const kategoriBadge = getKategoriBadgeLabel(trackedTicket);

                  return (
                    <>
                      <div className="px-6 py-4 bg-[#FAFAFB] border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                              Kode Resi Resmi
                            </p>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 text-white text-[10px] font-semibold">
                              <UserCheck className="w-3 h-3" aria-hidden="true" />
                              {kategoriBadge}
                            </span>
                          </div>
                          <p className="font-mono text-lg sm:text-xl font-bold text-zinc-950">
                            {trackedTicket.kode_tiket}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyTrackedCode(trackedTicket.kode_tiket)}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 transition-colors"
                          >
                            {copiedTrackedCode ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                                <span>Tersalin</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Salin Resi</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handlePrintResi(trackedTicket)}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-zinc-200 bg-white hover:bg-red-50 hover:border-red-200 text-xs font-semibold text-zinc-800 hover:text-[#CD0B20] transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                            <span>Cetak Bukti Resi (QR)</span>
                          </button>

                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold ${statusMeta.className}`}
                          >
                            <StatusIcon className="w-4 h-4" aria-hidden="true" />
                            <span>{statusMeta.label}</span>
                          </span>
                        </div>
                      </div>

                      <div className="p-6 space-y-6">
                        {/* Stepper 4 Tahap Transparan */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {[
                            { num: '1', label: 'Diajukan', desc: 'Tercatat di sistem' },
                            { num: '2', label: 'Diproses TU', desc: 'Verifikasi berkas' },
                            {
                              num: '3',
                              label: 'Nomor Terbit',
                              desc: hasNomorResmi ? 'Nomor resmi terbit' : 'Penomoran agenda',
                            },
                            {
                              num: '4',
                              label: isRejected ? 'Ditolak' : 'Selesai / Disetujui',
                              desc: isRejected ? 'Lihat catatan TU' : 'Siap diambil / sah',
                            },
                          ].map((step, idx) => {
                            const reached = idx <= currentStepIndex;
                            const isRejectedEnd = idx === 3 && isRejected;
                            return (
                              <div
                                key={step.num}
                                className={`p-3 rounded-xl border text-center transition-colors ${
                                  isRejectedEnd
                                    ? 'bg-red-50 border-red-200 text-[#CD0B20]'
                                    : reached
                                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                    : 'bg-zinc-50 border-zinc-200 text-zinc-400'
                                }`}
                              >
                                <p className="text-[10px] font-mono font-bold uppercase tracking-wider opacity-75">
                                  Tahap {step.num}
                                </p>
                                <p className="text-xs font-bold mt-0.5">{step.label}</p>
                                <p className="text-[11px] opacity-80 mt-0.5">{step.desc}</p>
                              </div>
                            );
                          })}
                        </div>

                        {/* Detail Resi (Bebas PII) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-100">
                            <p className="text-zinc-500">Jenis Layanan</p>
                            <p className="font-semibold text-zinc-900 mt-1">
                              {trackedTicket.jenis_layanan}
                            </p>
                          </div>
                          <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-100">
                            <p className="text-zinc-500">Asal Instansi / Pemohon</p>
                            <p className="font-semibold text-zinc-900 mt-1">
                              {trackedTicket.instansi}
                            </p>
                          </div>
                          <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-100">
                            <p className="text-zinc-500">Unit Tujuan</p>
                            <p className="font-semibold text-zinc-900 mt-1">
                              {trackedTicket.unit_tujuan}
                            </p>
                          </div>
                          <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-100">
                            <p className="text-zinc-500">Nomor Registrasi Resmi</p>
                            <p className="font-mono font-semibold text-zinc-900 mt-1">
                              {trackedTicket.nomor_registrasi || 'Menunggu verifikasi Admin TU'}
                            </p>
                          </div>
                        </div>

                        {trackedTicket.fasilitas && (
                          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs space-y-1">
                            <p className="font-bold text-amber-950">
                              Detail Pengajuan Fasilitas: {trackedTicket.fasilitas}
                            </p>
                            <p className="text-amber-900 font-mono">
                              {formatTanggalIndo(trackedTicket.tgl_pemakaian)} ·{' '}
                              {trackedTicket.jam_mulai} – {trackedTicket.jam_selesai} WIB
                            </p>
                          </div>
                        )}

                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-zinc-700">Ringkasan Perihal</p>
                          <p className="text-sm text-zinc-800 bg-zinc-50 border border-zinc-100 rounded-xl p-3.5 leading-relaxed">
                            {trackedTicket.perihal_singkat}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-zinc-700">
                            Catatan / Balasan Admin Tata Usaha
                          </p>
                          <div className="text-sm text-zinc-800 bg-red-50/40 border border-red-100 rounded-xl p-4 leading-relaxed">
                            {trackedTicket.catatan_admin ||
                              'Permohonan Anda telah masuk ke antrean Tata Usaha. Status akan diperbarui otomatis begitu diproses.'}
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-zinc-200 pt-4 pb-28 lg:pb-4 px-4 sm:px-6">
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
          <p>© 2026 Portal Layanan Publik &amp; Pelacakan Resi — SMK Telkom Purwokerto</p>
          <button
            type="button"
            onClick={onBackToLobby}
            className="hidden lg:inline-flex items-center gap-1 font-semibold text-[#CD0B20] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kembali ke Halaman Utama</span>
          </button>
        </div>
      </footer>

      {/* Bottom Navigation Bar Selalu Ada di Mobile — Konsisten dengan Beranda & Dashboard */}
      <nav
        aria-label="Navigasi Cepat Layanan Mobile"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/98 border-t border-zinc-200/90 shadow-[0_-6px_24px_-10px_rgba(15,23,42,0.14)] pb-safe overflow-visible"
      >
        <div className="grid grid-cols-5 h-[62px] max-w-lg mx-auto px-1.5 items-end overflow-visible">
          <button
            type="button"
            onClick={() => {
              setActiveTab('siswa-alumni');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`relative h-full flex flex-col items-center justify-end pb-2 gap-1 cursor-pointer select-none ${
              activeTab === 'siswa-alumni' ? 'text-[#CD0B20]' : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center w-9 h-7 rounded-xl ${
                activeTab === 'siswa-alumni' ? 'bg-red-50' : ''
              }`}
            >
              <GraduationCap className="w-[19px] h-[19px]" aria-hidden="true" />
            </span>
            <span className={`text-[10.5px] leading-none ${activeTab === 'siswa-alumni' ? 'font-bold' : 'font-medium'}`}>
              Siswa
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('mahasiswa');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`relative h-full flex flex-col items-center justify-end pb-2 gap-1 cursor-pointer select-none ${
              activeTab === 'mahasiswa' ? 'text-[#CD0B20]' : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center w-9 h-7 rounded-xl ${
                activeTab === 'mahasiswa' ? 'bg-red-50' : ''
              }`}
            >
              <BookOpen className="w-[19px] h-[19px]" aria-hidden="true" />
            </span>
            <span className={`text-[10.5px] leading-none ${activeTab === 'mahasiswa' ? 'font-bold' : 'font-medium'}`}>
              Mhs
            </span>
          </button>

          <button
            type="button"
            onClick={onBackToLobby}
            aria-label="Kembali ke Beranda"
            className="relative h-full flex flex-col items-center justify-end pb-2 group cursor-pointer select-none"
          >
            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-[52px] h-[52px] rounded-[17px] bg-gradient-to-br from-[#18181B] to-[#09090B] group-hover:from-[#CD0B20] group-hover:to-[#A8091A] border-[3.5px] border-white shadow-[0_8px_18px_-4px_rgba(15,23,42,0.3)] flex items-center justify-center transition-all">
              <Home className="w-5 h-5 text-[#FFE082] group-hover:text-white stroke-[2.2]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-bold text-zinc-900 leading-none">Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('lacak-tiket');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`relative h-full flex flex-col items-center justify-end pb-2 gap-1 cursor-pointer select-none ${
              activeTab === 'lacak-tiket' ? 'text-[#CD0B20]' : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center w-9 h-7 rounded-xl ${
                activeTab === 'lacak-tiket' ? 'bg-red-50' : ''
              }`}
            >
              <Search className="w-[19px] h-[19px]" aria-hidden="true" />
            </span>
            <span className={`text-[10.5px] leading-none ${activeTab === 'lacak-tiket' ? 'font-bold' : 'font-medium'}`}>
              Cek Resi
            </span>
          </button>

          <button
            type="button"
            onClick={user ? onGoToDashboard : onGoToLogin}
            className="relative h-full flex flex-col items-center justify-end pb-2 gap-1 text-zinc-500 hover:text-[#CD0B20] cursor-pointer select-none"
          >
            <span className="inline-flex items-center justify-center w-9 h-7 rounded-xl">
              <LogIn className="w-[19px] h-[19px]" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-medium leading-none">{user ? 'Panel' : 'Masuk'}</span>
          </button>
        </div>
      </nav>

      {printPreview.open && (
        <Suspense fallback={null}>
          <PrintPreviewModal
            open={printPreview.open}
            title={printPreview.title}
            subtitle={printPreview.subtitle}
            html={printPreview.html}
            suratContext={printPreview.suratContext || null}
            onClose={() => setPrintPreview((prev) => ({ ...prev, open: false }))}
          />
        </Suspense>
      )}

      {tutorialOpen && (
        <Suspense fallback={null}>
          <TutorialVideoModal
            open={tutorialOpen}
            onClose={() => setTutorialOpen(false)}
            onStartNow={() => {
              setTutorialOpen(false);
              setActiveTab('lacak-tiket');
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
