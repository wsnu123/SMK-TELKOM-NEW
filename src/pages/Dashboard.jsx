import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowRight,
  Award,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardCheck,
  Cloud,
  Copy,
  Eye,
  FileCheck2,
  FilePlus2,
  GraduationCap,
  HelpCircle,
  Home,
  Inbox,
  KeyRound,
  Layers,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  MessageSquareText,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Search,
  Send,
  SendHorizontal,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ADMIN_EMAIL,
  db,
  DEFAULT_DEMO_PEGAWAI,
  DEMO_STORAGE_KEYS,
  ensureUniqueSequentialSurat,
  formatPejabatPenerimaLabel,
  generateAutoNomorBooking,
  generateAutoNomorSurat,
  generateAutoNomorSuratMasuk,
  generateGuestTicketCode,
  generateResiCode,
  getDisposisiUnitsForUser,
  handleFirestoreError,
  INITIAL_DEMO_BOOKING,
  INITIAL_DEMO_DISPOSISI,
  INITIAL_DEMO_PERMOHONAN_TAMU,
  INITIAL_DEMO_SURAT,
  INITIAL_DEMO_SURAT_MASUK,
  isAuthorizedCrudAdmin,
  isDisposisiReceiver,
  isKepalaTuAccount,
  isSuperAdminEmail,
  isWakaAccount,
  mergeDefaultPegawai,
  OperationType,
  sha256Hex,
  SIFAT_SURAT_OPTIONS,
  STATUS_KELUAR_OPTIONS,
  STATUS_MASUK_OPTIONS,
  UNIT_OPTIONS,
} from '../firebase';
import SuratModal from '../components/SuratModal';
import AttachmentPreviewModal from '../components/AttachmentPreviewModal';
import ChangePasswordModal from '../components/ChangePasswordModal';
import PrintPreviewModal from '../components/PrintPreviewModal';
import ReportExportBar from '../components/ReportExportBar';
import TutorialVideoModal from '../components/TutorialVideoModal';
import BookingFasilitasView, { timesOverlap } from '../components/BookingFasilitasView';
import DisposisiView, { getSifatBadgeClass } from '../components/DisposisiView';
import PermohonanTamuAdminView from '../components/PermohonanTamuAdminView';
import KelolaAdminView from '../components/KelolaAdminView';
import KepalaSekolahDeskView from '../components/KepalaSekolahDeskView';
import StafUnitInboxView from '../components/StafUnitInboxView';
import DataSiswaView from '../components/DataSiswaView';
import DataGuruView from '../components/DataGuruView';
import PengajuanSuratGuruView from '../components/PengajuanSuratGuruView';
import SertifikatGuruTpaView from '../components/SertifikatGuruTpaView';
import RekapitulasiView from '../components/RekapitulasiView';
import { INITIAL_DATA_SISWA } from '../data/dataSiswaSeed';
import { INITIAL_DATA_GURU } from '../data/dataGuruSeed';
import { INITIAL_SERTIFIKAT_GURU } from '../data/sertifikatGuruSeed';
import { computeRoleNotificationBadges } from '../utils/notificationBadges';
import {
  buildBuktiResiPrintHtml,
  buildLembarDisposisiPrintHtml,
  buildSuratResmiPrintHtml,
  generateQrSvg,
} from '../utils/exportAndPrint';

function readDemoList(storageKey, initialFallback) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      localStorage.setItem(storageKey, JSON.stringify(initialFallback));
      return initialFallback;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let changed = false;
    const normalized = parsed.map((item) => {
      if (item && typeof item.nomor_surat === 'string') {
        const fixed = item.nomor_surat
          .replace(/^SNKTel\./i, 'SMKTEL.')
          .replace(/\/SMKTel\//g, '/SMKTEL/');
        if (fixed !== item.nomor_surat) {
          changed = true;
          return { ...item, nomor_surat: fixed };
        }
      }
      return item;
    });
    if (changed) {
      localStorage.setItem(storageKey, JSON.stringify(normalized));
    }
    return normalized;
  } catch {
    return initialFallback;
  }
}

function writeDemoList(storageKey, list) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(list));
    return true;
  } catch (err) {
    console.error(`Gagal menyimpan ${storageKey} ke localStorage:`, err);
    return false;
  }
}

function sortSuratList(items) {
  return [...items].sort((a, b) => {
    const dateCompare = String(b.tgl_surat || '').localeCompare(String(a.tgl_surat || ''));
    if (dateCompare !== 0) return dateCompare;
    return String(b.no_urut || '').localeCompare(String(a.no_urut || ''), undefined, {
      numeric: true,
    });
  });
}

function getCreatedMillis(item) {
  if (!item?.created_at) return 0;
  if (typeof item.created_at === 'string') return new Date(item.created_at).getTime() || 0;
  if (typeof item.created_at?.toMillis === 'function') return item.created_at.toMillis();
  if (typeof item.created_at?.seconds === 'number') return item.created_at.seconds * 1000;
  return 0;
}

function sortBookingList(items) {
  return [...items].sort((a, b) => {
    const dateCompare = String(a.tgl_pemakaian || '').localeCompare(String(b.tgl_pemakaian || ''));
    if (dateCompare !== 0) return dateCompare;
    const timeCompare = String(a.jam_mulai || '').localeCompare(String(b.jam_mulai || ''));
    if (timeCompare !== 0) return timeCompare;
    return getCreatedMillis(a) - getCreatedMillis(b);
  });
}

function sortDisposisiList(items) {
  const rank = { Menunggu: 0, Diproses: 1, Selesai: 2 };
  return [...items].sort((a, b) => {
    const statusDiff = (rank[a.status_disposisi] ?? 1) - (rank[b.status_disposisi] ?? 1);
    if (statusDiff !== 0) return statusDiff;
    return String(a.tenggat_waktu || '').localeCompare(String(b.tenggat_waktu || ''));
  });
}

function getStatusSuratBadgeClass(status) {
  switch (status) {
    case 'Terkirim':
    case 'Selesai':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100';
    case 'Diteruskan ke Kepsek':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100';
    case 'Menunggu TTD':
    case 'Didisposisi':
      return 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100';
    default:
      return 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200/80';
  }
}

function findWaitingListPromotionCandidate(remainingList, freedBooking) {
  if (!freedBooking || freedBooking.status_booking !== 'Disetujui') return null;

  const activeApprovedSameSlot = remainingList.filter(
    (b) =>
      b.status_booking === 'Disetujui' &&
      b.fasilitas === freedBooking.fasilitas &&
      b.tgl_pemakaian === freedBooking.tgl_pemakaian
  );

  const waitingCandidates = remainingList
    .filter(
      (b) =>
        b.status_booking === 'Daftar Tunggu' &&
        b.fasilitas === freedBooking.fasilitas &&
        b.tgl_pemakaian === freedBooking.tgl_pemakaian
    )
    .sort((a, b) => getCreatedMillis(a) - getCreatedMillis(b));

  for (const candidate of waitingCandidates) {
    const stillBlocked = activeApprovedSameSlot.some((ap) =>
      timesOverlap(candidate.jam_mulai, candidate.jam_selesai, ap.jam_mulai, ap.jam_selesai)
    );
    if (!stillBlocked) {
      return candidate;
    }
  }
  return null;
}

function getNextNoUrut(items) {
  let maxNum = 0;
  items.forEach((item) => {
    const numeric = parseInt(String(item.no_urut || '').replace(/\D/g, ''), 10);
    if (!Number.isNaN(numeric) && numeric > maxNum) {
      maxNum = numeric;
    }
  });
  return String(maxNum + 1).padStart(3, '0');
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
  const monthLabel = bulan[Number(month) - 1] || month;
  return `${day} ${monthLabel} ${year}`;
}

function getUserInitials(name) {
  if (!name) return 'TU';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function Dashboard({ onGoToLobby, onGoToPublic }) {
  const {
    user,
    isDemoMode,
    isFirebaseConfigured,
    demoBadgeLabel,
    loginWithGoogle,
    changePassword,
    logout,
  } = useAuth();

  const isKepsek = user?.role === 'Kepala Sekolah';
  const isWaka = isWakaAccount(user);
  const isKepalaTU = isKepalaTuAccount(user);
  const isReceiver = isDisposisiReceiver(user);
  const isStafUnit = user?.role === 'Staf Unit' && !isWaka;
  const isAdminTU = !isKepsek && !isStafUnit && !isWaka;
  const canApproveDisposisi = isKepsek;
  const canManageCrud = !isKepsek && !isStafUnit && !isWaka && isAuthorizedCrudAdmin(user);
  const canManageAdmin = canManageCrud;
  const defaultHomeView = isKepsek
    ? 'meja-kepsek'
    : isWaka
    ? 'disposisi-unit'
    : isStafUnit
    ? 'pengajuan-surat'
    : 'dashboard';

  // 'dashboard' | 'meja-kepsek' | 'pengajuan-surat' | 'sertifikat-guru-tpa' | 'disposisi-unit' | 'agenda-masuk' | 'agenda-keluar' | 'disposisi' | 'booking-fasilitas' | 'permohonan-tamu' | 'data-siswa' | 'data-guru' | 'kelola-admin'
  const [activeView, setActiveView] = useState(defaultHomeView);
  const [dashboardBookTab, setDashboardBookTab] = useState('keluar'); // 'keluar' | 'masuk'
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  useEffect(() => {
    setActiveView(defaultHomeView);
  }, [defaultHomeView, user?.nip]);

  // Data Agenda Keluar, Agenda Masuk, Disposisi, Booking Fasilitas, Layanan Tamu & Kelola Admin
  const [suratKeluarList, setSuratKeluarList] = useState([]);
  const [suratMasukList, setSuratMasukList] = useState([]);
  const [disposisiList, setDisposisiList] = useState([]);
  const [bookingList, setBookingList] = useState([]);
  const [guestTickets, setGuestTickets] = useState([]);
  const [adminList, setAdminList] = useState([]);
  const [dataSiswaList, setDataSiswaList] = useState(() =>
    readDemoList(DEMO_STORAGE_KEYS.DATA_SISWA, INITIAL_DATA_SISWA)
  );
  const [dataGuruList, setDataGuruList] = useState(() =>
    readDemoList(DEMO_STORAGE_KEYS.DATA_GURU, INITIAL_DATA_GURU)
  );
  const [sertifikatList, setSertifikatList] = useState(() =>
    readDemoList(DEMO_STORAGE_KEYS.SERTIFIKAT_GURU, INITIAL_SERTIFIKAT_GURU)
  );
  const [loading, setLoading] = useState(true);

  // Pencarian & Filter
  const [dashboardCategorySearch, setDashboardCategorySearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [sifatFilter, setSifatFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [copiedId, setCopiedId] = useState(null);

  // Pratinjau lampiran scan, cetak dokumen, panduan video & prefill disposisi
  const [previewAttachment, setPreviewAttachment] = useState(null);
  const [disposisiPrefill, setDisposisiPrefill] = useState(null);
  const [printPreview, setPrintPreview] = useState({
    open: false,
    title: '',
    subtitle: '',
    html: '',
  });
  const [tutorialOpen, setTutorialOpen] = useState(false);

  // Modal tambah/edit
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('keluar');
  const [editingSurat, setEditingSurat] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal konfirmasi hapus
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toast notifikasi
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Memuat dan menyinkronkan seluruh koleksi secara real-time (Firestore onSnapshot / fallback demo lokal)
  useEffect(() => {
    setLoading(true);

    if (isDemoMode || !db || !user?.uid) {
      try {
        const localKeluar = readDemoList(DEMO_STORAGE_KEYS.SURAT_KELUAR, INITIAL_DEMO_SURAT);
        const localMasuk = readDemoList(
          DEMO_STORAGE_KEYS.SURAT_MASUK,
          INITIAL_DEMO_SURAT_MASUK
        );
        const rawDisposisi = readDemoList(
          DEMO_STORAGE_KEYS.DISPOSISI,
          INITIAL_DEMO_DISPOSISI
        );
        let disposisiChanged = false;
        const normalizedDisposisi = rawDisposisi.map((d) => {
          const next = { ...d };
          if (next.acc_kepsek === undefined) {
            next.acc_kepsek = true;
            next.acc_kepsek_oleh = next.acc_kepsek_oleh || 'Aris Puji Santoso, S.Kom, M.M';
            next.dari_pimpinan = 'Kepala Sekolah';
            disposisiChanged = true;
          }
          if (!next.pejabat_penerima && next.tujuan_unit) {
            next.pejabat_penerima = formatPejabatPenerimaLabel(next.tujuan_unit);
            disposisiChanged = true;
          }
          if (!Array.isArray(next.ditugaskan_kepada_nips)) {
            next.ditugaskan_kepada_nips = [];
            disposisiChanged = true;
          }
          if (!Array.isArray(next.ditugaskan_kepada_nama)) {
            next.ditugaskan_kepada_nama = [];
            disposisiChanged = true;
          }
          return next;
        });
        const existingDispIds = new Set(normalizedDisposisi.map((d) => d.id));
        if (existingDispIds.has('demo-disp-1') && existingDispIds.has('demo-disp-2')) {
          INITIAL_DEMO_DISPOSISI.forEach((seedItem) => {
            if (!existingDispIds.has(seedItem.id)) {
              normalizedDisposisi.push(seedItem);
              disposisiChanged = true;
            }
          });
        }
        if (disposisiChanged) {
          writeDemoList(DEMO_STORAGE_KEYS.DISPOSISI, normalizedDisposisi);
        }
        const localBooking = readDemoList(
          DEMO_STORAGE_KEYS.BOOKING_FASILITAS,
          INITIAL_DEMO_BOOKING
        );
        const localTamu = readDemoList(
          DEMO_STORAGE_KEYS.PERMOHONAN_TAMU,
          INITIAL_DEMO_PERMOHONAN_TAMU
        );
        const rawPegawai = readDemoList(DEMO_STORAGE_KEYS.PEGAWAI, DEFAULT_DEMO_PEGAWAI);
        const { list: localPegawai, changed: pegawaiChanged } = mergeDefaultPegawai(rawPegawai);
        if (pegawaiChanged) {
          writeDemoList(DEMO_STORAGE_KEYS.PEGAWAI, localPegawai);
        }
        setSuratKeluarList(sortSuratList(localKeluar));
        setSuratMasukList(sortSuratList(localMasuk));
        setDisposisiList(sortDisposisiList(normalizedDisposisi));
        setBookingList(sortBookingList(localBooking));
        setGuestTickets(
          [...localTamu].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a))
        );
        setAdminList(localPegawai);
      } catch (error) {
        console.error('Gagal memuat data lokal:', error);
      } finally {
        setLoading(false);
      }
      return undefined;
    }

    // Mode Firebase Firestore Real-Time (onSnapshot untuk seluruh modul)
    const unsubscribes = [];
    let resolvedCount = 0;
    const markResolved = () => {
      resolvedCount += 1;
      if (resolvedCount >= 4) setLoading(false);
    };

    const subscribeCol = (colName, onData, { adminOnly = false, limitCount = 150 } = {}) => {
      if (adminOnly && !user?.isAdmin) {
        markResolved();
        return;
      }
      const baseRef = collection(db, colName);
      const q =
        adminOnly || user?.isAdmin
          ? query(baseRef, limit(limitCount))
          : query(baseRef, where('ownerUid', '==', user.uid), limit(limitCount));

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const rows = snapshot.docs.map((docSnap) => ({
            id: docSnap.id,
            ...docSnap.data(),
          }));
          onData(rows);
          markResolved();
        },
        (err) => {
          console.warn(`Sinkronisasi real-time ${colName} tertunda:`, err?.message || err);
          markResolved();
        }
      );
      unsubscribes.push(unsub);
    };

    subscribeCol('surat_keluar', (rows) => setSuratKeluarList(sortSuratList(rows)));
    subscribeCol('surat_masuk', (rows) => setSuratMasukList(sortSuratList(rows)));
    subscribeCol('disposisi', (rows) => setDisposisiList(sortDisposisiList(rows)));
    subscribeCol('booking_fasilitas', (rows) => setBookingList(sortBookingList(rows)));
    subscribeCol(
      'permohonan_tamu',
      (rows) => setGuestTickets([...rows].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a))),
      { adminOnly: false }
    );
    subscribeCol(
      'sertifikat_guru',
      (rows) => {
        if (rows.length > 0) {
          setSertifikatList([...rows].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a)));
        }
      },
      { adminOnly: false }
    );
    subscribeCol(
      'data_siswa',
      (rows) => {
        if (rows.length > 0) setDataSiswaList(rows);
      },
      { adminOnly: true }
    );
    subscribeCol(
      'data_guru',
      (rows) => {
        if (rows.length > 0) setDataGuruList(rows);
      },
      { adminOnly: true }
    );
    subscribeCol(
      'admins',
      (cloudAdminRows) => {
        const primaryEmail = (user?.email && isSuperAdminEmail(user.email)) ? user.email : ADMIN_EMAIL;
        const hasPrimary = cloudAdminRows.some((a) =>
          isSuperAdminEmail(a.email || a.id)
        );
        const normalizedAdmins = hasPrimary
          ? cloudAdminRows
          : [
              {
                id: primaryEmail,
                email: primaryEmail,
                nip: '123456',
                nama: user?.nama || 'Super Admin Tata Usaha',
                unit: 'Umum/UM',
                role: 'Super Admin',
                aktif: true,
              },
              ...cloudAdminRows,
            ];
        setAdminList(normalizedAdmins);
      },
      { adminOnly: true }
    );

    const safetyTimer = window.setTimeout(() => setLoading(false), 2500);

    return () => {
      window.clearTimeout(safetyTimer);
      unsubscribes.forEach((fn) => {
        try {
          fn();
        } catch {
          // ignore cleanup error
        }
      });
    };
  }, [isDemoMode, user?.isAdmin, user?.uid, user?.email, user?.nama]);

  // Nomor urut otomatis masing-masing buku agenda
  const suggestedNoUrutKeluar = useMemo(
    () => getNextNoUrut(suratKeluarList),
    [suratKeluarList]
  );
  const suggestedNoUrutMasuk = useMemo(
    () => getNextNoUrut(suratMasukList),
    [suratMasukList]
  );

  // Pratinjau nomor surat otomatis berikutnya
  const nextAutoNomorKeluar = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const previewUnit = unitFilter !== 'ALL' ? unitFilter : UNIT_OPTIONS[0];
    return generateAutoNomorSurat(suggestedNoUrutKeluar, previewUnit, today);
  }, [suggestedNoUrutKeluar, unitFilter]);

  const nextAutoNomorMasuk = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const previewUnit = unitFilter !== 'ALL' ? unitFilter : UNIT_OPTIONS[0];
    return generateAutoNomorSuratMasuk(suggestedNoUrutMasuk, previewUnit, today);
  }, [suggestedNoUrutMasuk, unitFilter]);

  // Statistik global & distribusi unit untuk Agenda Keluar DAN Agenda Masuk
  const stats = useMemo(() => {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthNames = [
      'Januari',
      'Februari',
      'Maret',
      'April',
      'Mei',
      'Juni',
      'Juli',
      'Agustus',
      'September',
      'Oktober',
      'November',
      'Desember',
    ];

    const keluarBulanIni = suratKeluarList.filter((item) =>
      String(item.tgl_surat || '').startsWith(yearMonth)
    ).length;
    const masukBulanIni = suratMasukList.filter((item) =>
      String(item.tgl_surat || '').startsWith(yearMonth)
    ).length;

    const keluarUnitCounts = {};
    const masukUnitCounts = {};
    UNIT_OPTIONS.forEach((u) => {
      keluarUnitCounts[u] = 0;
      masukUnitCounts[u] = 0;
    });
    suratKeluarList.forEach((item) => {
      if (item.unit_pengirim && keluarUnitCounts[item.unit_pengirim] !== undefined) {
        keluarUnitCounts[item.unit_pengirim] += 1;
      }
    });
    suratMasukList.forEach((item) => {
      if (item.unit_pengirim && masukUnitCounts[item.unit_pengirim] !== undefined) {
        masukUnitCounts[item.unit_pengirim] += 1;
      }
    });

    return {
      totalKeluar: suratKeluarList.length,
      totalMasuk: suratMasukList.length,
      totalSemua: suratKeluarList.length + suratMasukList.length,
      keluarBulanIni,
      masukBulanIni,
      totalBulanIni: keluarBulanIni + masukBulanIni,
      currentMonthLabel: `${monthNames[now.getMonth()]} ${now.getFullYear()}`,
      keluarUnitCounts,
      masukUnitCounts,
    };
  }, [suratKeluarList, suratMasukList]);

  // Daftar kategori folder unit pada Dashboard (mengikuti tab Agenda Keluar / Agenda Masuk)
  const dashboardUnitFolders = useMemo(() => {
    const isTabMasuk = dashboardBookTab === 'masuk';
    const countsMap = isTabMasuk ? stats.masukUnitCounts : stats.keluarUnitCounts;
    const totalCount = isTabMasuk ? stats.totalMasuk : stats.totalKeluar;

    const allItems = [
      {
        id: 'ALL',
        name: 'Semua Unit',
        code: 'ALL',
        count: totalCount,
        highlighted: true,
      },
      ...UNIT_OPTIONS.map((unit) => {
        const [name, code] = unit.split('/');
        return {
          id: unit,
          name,
          code,
          count: countsMap[unit] || 0,
          highlighted: false,
        };
      }),
    ];

    const q = dashboardCategorySearch.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (folder) =>
        folder.name.toLowerCase().includes(q) || folder.code.toLowerCase().includes(q)
    );
  }, [
    dashboardBookTab,
    stats.totalKeluar,
    stats.totalMasuk,
    stats.keluarUnitCounts,
    stats.masukUnitCounts,
    dashboardCategorySearch,
  ]);

  const isMasukView = activeView === 'agenda-masuk';
  const activeBookList = isMasukView ? suratMasukList : suratKeluarList;
  const activeStatusOptions = isMasukView ? STATUS_MASUK_OPTIONS : STATUS_KELUAR_OPTIONS;

  const filteredActiveList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeBookList.filter((item) => {
      const matchesUnit = unitFilter === 'ALL' || item.unit_pengirim === unitFilter;
      if (!matchesUnit) return false;
      const itemSifat = item.sifat_surat || 'Biasa';
      const matchesSifat = sifatFilter === 'ALL' || itemSifat === sifatFilter;
      if (!matchesSifat) return false;
      const itemStatus = item.status_surat || (isMasukView ? 'Diterima' : 'Draft');
      const matchesStatus = statusFilter === 'ALL' || itemStatus === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      const pihakText = isMasukView ? item.asal_surat : item.ditujukan_kepada;
      return (
        String(item.nomor_surat || '').toLowerCase().includes(q) ||
        String(item.perihal || '').toLowerCase().includes(q) ||
        String(pihakText || '').toLowerCase().includes(q) ||
        String(item.no_urut || '').toLowerCase().includes(q)
      );
    });
  }, [activeBookList, searchQuery, unitFilter, sifatFilter, statusFilter, isMasukView]);

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    unitFilter !== 'ALL' ||
    sifatFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  // Navigasi terstruktur
  const handleNavigate = (view, nextUnit = 'ALL') => {
    if (view === 'kelola-admin' && !canManageAdmin) {
      showToast(
        'error',
        'Akses Kelola Admin terbatas untuk Super Admin resmi (Bu Sutri, Bu Annisa Rosita, Bu Yuli Opiasari, Bu Sri Mulani).'
      );
      return;
    }
    setActiveView(view);
    setSearchQuery('');
    setUnitFilter(nextUnit);
    setSifatFilter('ALL');
    setStatusFilter('ALL');
    setMobileNavOpen(false);
  };

  const handleOpenBookUnit = (bookView, unit) => {
    setActiveView(bookView);
    setUnitFilter(unit);
    setSearchQuery('');
    setSifatFilter('ALL');
    setStatusFilter('ALL');
    setMobileNavOpen(false);
  };

  const handleOpenAdd = (mode) => {
    if (!canManageCrud) {
      showToast('error', 'Hanya Super Admin resmi yang dapat menambah data agenda.');
      return;
    }
    setModalMode(mode);
    setEditingSurat(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (mode, surat) => {
    if (!canManageCrud) {
      showToast('error', 'Hanya Super Admin resmi yang dapat mengubah data agenda.');
      return;
    }
    setModalMode(mode);
    setEditingSurat(surat);
    setModalOpen(true);
  };

  const handleSelfChangePassword = async (currentPw, newPw) => {
    const res = await changePassword(currentPw, newPw);
    if (res?.success) {
      if (Array.isArray(res.updatedList)) {
        setAdminList(res.updatedList);
      }
      showToast('success', res.message || 'Password akun berhasil diperbarui.');
    }
    return res;
  };

  const handleCopyNomor = async (surat) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(surat.nomor_surat);
      }
      setCopiedId(surat.id);
      showToast('success', `Nomor surat ${surat.nomor_surat} disalin.`);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === surat.id ? null : prev));
      }, 1800);
    } catch {
      showToast('error', 'Gagal menyalin nomor surat.');
    }
  };

  const handleSaveSurat = async (rawPayload) => {
    setIsSubmitting(true);
    const isMasuk = modalMode === 'masuk';
    const colName = isMasuk ? 'surat_masuk' : 'surat_keluar';
    const storageKey = isMasuk
      ? DEMO_STORAGE_KEYS.SURAT_MASUK
      : DEMO_STORAGE_KEYS.SURAT_KELUAR;
    const currentList = isMasuk ? suratMasukList : suratKeluarList;
    const setList = isMasuk ? setSuratMasukList : setSuratKeluarList;
    const labelBuku = isMasuk ? 'agenda masuk' : 'agenda keluar';

    const uniquePair = ensureUniqueSequentialSurat({
      mode: isMasuk ? 'masuk' : 'keluar',
      unit: rawPayload.unit_pengirim,
      tglSurat: rawPayload.tgl_surat,
      desiredNoUrut: rawPayload.no_urut,
      desiredNomorSurat: rawPayload.nomor_surat,
      existingList: currentList,
      excludeId: editingSurat?.id || null,
    });
    const payload = {
      ...rawPayload,
      no_urut: uniquePair.no_urut,
      nomor_surat: uniquePair.nomor_surat,
    };

    try {
      if (isDemoMode || !db) {
        if (editingSurat) {
          const updated = currentList.map((item) =>
            item.id === editingSurat.id
              ? { ...item, ...payload, updated_at: new Date().toISOString() }
              : item
          );
          writeDemoList(storageKey, updated);
          setList(sortSuratList(updated));
          showToast('success', `Data ${labelBuku} berhasil diperbarui.`);
        } else {
          const newEntry = {
            id: `demo-${modalMode}-${Date.now()}`,
            ...payload,
            created_by: user?.nip || '123456',
            created_at: new Date().toISOString(),
          };
          const nextList = [newEntry, ...currentList];
          writeDemoList(storageKey, nextList);
          setList(sortSuratList(nextList));
          setActiveView(isMasuk ? 'agenda-masuk' : 'agenda-keluar');
          showToast(
            'success',
            `${isMasuk ? 'Agenda masuk' : 'Agenda keluar'} ${payload.nomor_surat} berhasil dicatat.`
          );
        }
        setModalOpen(false);
        setEditingSurat(null);
        return;
      }

      if (editingSurat) {
        const docPath = `${colName}/${editingSurat.id}`;
        try {
          await updateDoc(doc(db, colName, editingSurat.id), {
            ...payload,
            updated_at: serverTimestamp(),
          });
        } catch (firestoreError) {
          handleFirestoreError(firestoreError, OperationType.UPDATE, docPath);
        }
        await fetchAllAgendas();
        showToast('success', `Perubahan ${labelBuku} tersimpan di Firestore.`);
      } else {
        try {
          await addDoc(collection(db, colName), {
            ...payload,
            created_by: user?.nip || '123456',
            ownerUid: user.uid,
            created_at: serverTimestamp(),
          });
        } catch (firestoreError) {
          handleFirestoreError(firestoreError, OperationType.CREATE, colName);
        }
        await fetchAllAgendas();
        setActiveView(isMasuk ? 'agenda-masuk' : 'agenda-keluar');
        showToast('success', `Data ${labelBuku} ${payload.nomor_surat} tersimpan ke Firestore.`);
      }

      setModalOpen(false);
      setEditingSurat(null);
    } catch (error) {
      console.error(`Gagal menyimpan ${labelBuku}:`, error);
      showToast('error', `Gagal menyimpan ${labelBuku}. Pastikan data valid dan koneksi aktif.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);

    const isMasuk = deleteTarget.mode === 'masuk';
    const colName = isMasuk ? 'surat_masuk' : 'surat_keluar';
    const storageKey = isMasuk
      ? DEMO_STORAGE_KEYS.SURAT_MASUK
      : DEMO_STORAGE_KEYS.SURAT_KELUAR;
    const currentList = isMasuk ? suratMasukList : suratKeluarList;
    const setList = isMasuk ? setSuratMasukList : setSuratKeluarList;

    try {
      if (isDemoMode || !db) {
        const remaining = currentList.filter((item) => item.id !== deleteTarget.item.id);
        writeDemoList(storageKey, remaining);
        setList(sortSuratList(remaining));
        showToast('success', `Agenda ${deleteTarget.item.nomor_surat} berhasil dihapus.`);
        setDeleteTarget(null);
        return;
      }

      const docPath = `${colName}/${deleteTarget.item.id}`;
      try {
        await deleteDoc(doc(db, colName, deleteTarget.item.id));
      } catch (firestoreError) {
        handleFirestoreError(firestoreError, OperationType.DELETE, docPath);
      }

      setList((prev) => prev.filter((item) => item.id !== deleteTarget.item.id));
      showToast('success', `Agenda ${deleteTarget.item.nomor_surat} dihapus dari Firestore.`);
      setDeleteTarget(null);
    } catch (error) {
      console.error('Gagal menghapus agenda:', error);
      showToast('error', 'Gagal menghapus data agenda.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Ubah status surat cepat 1-klik di tabel Agenda Masuk / Keluar
  const handleQuickCycleStatus = async (mode, surat) => {
    const isMasuk = mode === 'masuk';
    const options = isMasuk ? STATUS_MASUK_OPTIONS : STATUS_KELUAR_OPTIONS;
    const currentStatus = surat.status_surat || options[0];
    const currentIdx = options.indexOf(currentStatus);
    const nextStatus = options[(currentIdx + 1) % options.length];
    const colName = isMasuk ? 'surat_masuk' : 'surat_keluar';
    const storageKey = isMasuk
      ? DEMO_STORAGE_KEYS.SURAT_MASUK
      : DEMO_STORAGE_KEYS.SURAT_KELUAR;
    const currentList = isMasuk ? suratMasukList : suratKeluarList;
    const setList = isMasuk ? setSuratMasukList : setSuratKeluarList;

    try {
      if (isDemoMode || !db) {
        const updated = currentList.map((item) =>
          item.id === surat.id
            ? { ...item, status_surat: nextStatus, updated_at: new Date().toISOString() }
            : item
        );
        writeDemoList(storageKey, updated);
        setList(sortSuratList(updated));
        showToast('success', `Status ${surat.nomor_surat} diubah menjadi "${nextStatus}".`);
        return;
      }

      await updateDoc(doc(db, colName, surat.id), {
        status_surat: nextStatus,
        updated_at: serverTimestamp(),
      });
      setList((prev) =>
        prev.map((item) => (item.id === surat.id ? { ...item, status_surat: nextStatus } : item))
      );
      showToast('success', `Status ${surat.nomor_surat} diperbarui ke "${nextStatus}".`);
    } catch (error) {
      console.error('Gagal memperbarui status surat:', error);
      showToast('error', 'Gagal memperbarui status surat.');
    }
  };

  // Teruskan surat masuk 1-klik dari Admin TU ke Meja Kepala Sekolah
  const handleForwardToKepsek = async (surat) => {
    try {
      if (isDemoMode || !db) {
        const updated = suratMasukList.map((item) =>
          item.id === surat.id
            ? {
                ...item,
                status_surat: 'Diteruskan ke Kepsek',
                updated_at: new Date().toISOString(),
              }
            : item
        );
        writeDemoList(DEMO_STORAGE_KEYS.SURAT_MASUK, updated);
        setSuratMasukList(sortSuratList(updated));
        showToast(
          'success',
          `Surat ${surat.nomor_surat} diteruskan ke Meja Kepala Sekolah.`
        );
        return;
      }

      await updateDoc(doc(db, 'surat_masuk', surat.id), {
        status_surat: 'Diteruskan ke Kepsek',
        updated_at: serverTimestamp(),
      });
      setSuratMasukList((prev) =>
        prev.map((item) =>
          item.id === surat.id ? { ...item, status_surat: 'Diteruskan ke Kepsek' } : item
        )
      );
      showToast(
        'success',
        `Surat ${surat.nomor_surat} diteruskan ke Meja Kepala Sekolah.`
      );
    } catch (error) {
      console.error('Gagal meneruskan surat ke Kepala Sekolah:', error);
      showToast('error', 'Gagal meneruskan surat ke Kepala Sekolah.');
    }
  };

  // Disposisi Eksekutif Multi-Unit dari Meja Kepala Sekolah (Hanya KS yang berwenang ACC)
  const handleSubmitMultiDisposisi = async (surat, payload) => {
    if (!canApproveDisposisi) {
      showToast('error', 'Hanya Kepala Sekolah yang berwenang ACC dan menerbitkan disposisi.');
      return;
    }
    const units = Array.isArray(payload?.tujuan_units) ? payload.tujuan_units : [];
    if (units.length === 0) return;

    try {
      if (isDemoMode || !db) {
        const nowIso = new Date().toISOString();
        const baseTs = Date.now();
        const newEntries = units.map((unit, idx) => ({
          id: `demo-disp-${baseTs}-${idx}`,
          surat_masuk_id: surat.id || null,
          nomor_surat: surat.nomor_surat,
          asal_surat: surat.asal_surat,
          perihal: surat.perihal,
          dari_pimpinan: 'Kepala Sekolah',
          acc_kepsek: true,
          acc_kepsek_oleh: user?.nama || 'Kepala Sekolah',
          tujuan_unit: unit,
          pejabat_penerima: formatPejabatPenerimaLabel(unit),
          instruksi: payload.instruksi,
          sifat_disposisi: payload.sifat_disposisi || 'Penting',
          tenggat_waktu: payload.tenggat_waktu,
          status_disposisi: 'Menunggu',
          ditugaskan_kepada_nips: [],
          ditugaskan_kepada_nama: [],
          catatan_waka: '',
          created_by: user?.nip || '07790022',
          created_at: nowIso,
        }));

        const nextDisp = sortDisposisiList([...newEntries, ...disposisiList]);
        writeDemoList(DEMO_STORAGE_KEYS.DISPOSISI, nextDisp);
        setDisposisiList(nextDisp);

        const updatedMasuk = suratMasukList.map((sm) =>
          sm.id === surat.id
            ? { ...sm, status_surat: 'Didisposisi', updated_at: nowIso }
            : sm
        );
        writeDemoList(DEMO_STORAGE_KEYS.SURAT_MASUK, updatedMasuk);
        setSuratMasukList(sortSuratList(updatedMasuk));

        showToast(
          'success',
          `Disposisi di-ACC & dikirim ke ${units.length} Waka / Kepala TU.`
        );
        return;
      }

      const batch = writeBatch(db);
      units.forEach((unit) => {
        const dispRef = doc(collection(db, 'disposisi'));
        batch.set(dispRef, {
          surat_masuk_id: surat.id || null,
          nomor_surat: surat.nomor_surat,
          asal_surat: surat.asal_surat,
          perihal: surat.perihal,
          dari_pimpinan: 'Kepala Sekolah',
          acc_kepsek: true,
          acc_kepsek_oleh: user?.nama || 'Kepala Sekolah',
          tujuan_unit: unit,
          pejabat_penerima: formatPejabatPenerimaLabel(unit),
          instruksi: payload.instruksi,
          sifat_disposisi: payload.sifat_disposisi || 'Penting',
          tenggat_waktu: payload.tenggat_waktu,
          status_disposisi: 'Menunggu',
          ditugaskan_kepada_nips: [],
          ditugaskan_kepada_nama: [],
          catatan_waka: '',
          created_by: user?.nip || '07790022',
          ownerUid: user.uid,
          created_at: serverTimestamp(),
        });
      });

      if (surat.id) {
        batch.update(doc(db, 'surat_masuk', surat.id), {
          status_surat: 'Didisposisi',
          updated_at: serverTimestamp(),
        });
      }

      await batch.commit();
      await fetchAllAgendas();
      showToast(
        'success',
        `Disposisi di-ACC & dikirim ke ${units.length} Waka / Kepala TU.`
      );
    } catch (error) {
      console.error('Gagal mengirim disposisi multi-unit:', error);
      showToast('error', 'Gagal mengirim disposisi ke unit tujuan.');
      throw error;
    }
  };

  // ==================== CRUD DISPOSISI SURAT MASUK ====================
  const handleCreateDisposisi = async (payload) => {
    if (!canApproveDisposisi) {
      showToast('error', 'Hanya Kepala Sekolah yang berwenang ACC dan menerbitkan disposisi.');
      return;
    }
    try {
      const cleanPayload = {
        ...payload,
        dari_pimpinan: 'Kepala Sekolah',
        acc_kepsek: true,
        acc_kepsek_oleh: user?.nama || 'Kepala Sekolah',
        pejabat_penerima: formatPejabatPenerimaLabel(payload.tujuan_unit),
        ditugaskan_kepada_nips: [],
        ditugaskan_kepada_nama: [],
        catatan_waka: '',
        surat_masuk_id: payload.surat_masuk_id || null,
      };

      if (isDemoMode || !db) {
        const newEntry = {
          id: `demo-disp-${Date.now()}`,
          ...cleanPayload,
          created_by: user?.nip || '07790022',
          created_at: new Date().toISOString(),
        };
        const nextDisp = sortDisposisiList([newEntry, ...disposisiList]);
        writeDemoList(DEMO_STORAGE_KEYS.DISPOSISI, nextDisp);
        setDisposisiList(nextDisp);

        // Otomatis tandai surat masuk terkait sebagai "Didisposisi"
        if (cleanPayload.surat_masuk_id) {
          const updatedMasuk = suratMasukList.map((sm) =>
            sm.id === cleanPayload.surat_masuk_id &&
            (!sm.status_surat ||
              sm.status_surat === 'Diterima' ||
              sm.status_surat === 'Diteruskan ke Kepsek')
              ? { ...sm, status_surat: 'Didisposisi', updated_at: new Date().toISOString() }
              : sm
          );
          writeDemoList(DEMO_STORAGE_KEYS.SURAT_MASUK, updatedMasuk);
          setSuratMasukList(sortSuratList(updatedMasuk));
        }

        showToast(
          'success',
          `Disposisi di-ACC & diteruskan ke ${cleanPayload.pejabat_penerima}.`
        );
        return;
      }

      await addDoc(collection(db, 'disposisi'), {
        ...cleanPayload,
        created_by: user?.nip || '07790022',
        ownerUid: user.uid,
        created_at: serverTimestamp(),
      });

      if (cleanPayload.surat_masuk_id) {
        const linkedSurat = suratMasukList.find((sm) => sm.id === cleanPayload.surat_masuk_id);
        if (
          linkedSurat &&
          (!linkedSurat.status_surat ||
            linkedSurat.status_surat === 'Diterima' ||
            linkedSurat.status_surat === 'Diteruskan ke Kepsek')
        ) {
          try {
            await updateDoc(doc(db, 'surat_masuk', cleanPayload.surat_masuk_id), {
              status_surat: 'Didisposisi',
              updated_at: serverTimestamp(),
            });
          } catch (err) {
            console.warn('Gagal sinkron status surat masuk:', err);
          }
        }
      }

      await fetchAllAgendas();
      showToast('success', `Disposisi surat ${cleanPayload.nomor_surat} di-ACC & tersimpan di Firestore.`);
    } catch (error) {
      console.error('Gagal membuat disposisi:', error);
      showToast('error', 'Gagal menyimpan disposisi surat.');
      throw error;
    }
  };

  // Penunjukan Guru / Karyawan oleh Waka / Kepala TU atas disposisi yang di-ACC KS
  const handleAssignDisposisi = async (item, { ditugaskan_kepada_nips, ditugaskan_kepada_nama, catatan_waka }) => {
    if (!isReceiver) {
      showToast('error', 'Hanya Waka atau Kepala TU penerima disposisi yang dapat menunjuk pelaksana.');
      return;
    }
    const allowedUnits = getDisposisiUnitsForUser(user);
    if (!allowedUnits.includes(item.tujuan_unit)) {
      showToast('error', 'Anda hanya dapat menunjuk pelaksana untuk disposisi unit tanggung jawab Anda.');
      return;
    }

    const cleanNips = Array.isArray(ditugaskan_kepada_nips)
      ? ditugaskan_kepada_nips.map((n) => String(n || '').trim()).filter(Boolean)
      : [];
    const cleanNames = Array.isArray(ditugaskan_kepada_nama)
      ? ditugaskan_kepada_nama.map((n) => String(n || '').trim()).filter(Boolean)
      : [];
    const cleanNote = String(catatan_waka || '').trim();
    const assignerLabel = `${user?.nama || 'Pejabat'}${user?.jabatan ? ` (${user.jabatan})` : ''}`;
    const nextStatus =
      item.status_disposisi === 'Menunggu' && cleanNames.length > 0
        ? 'Diproses'
        : item.status_disposisi;

    try {
      if (isDemoMode || !db) {
        const nowIso = new Date().toISOString();
        const updated = sortDisposisiList(
          disposisiList.map((d) =>
            d.id === item.id
              ? {
                  ...d,
                  ditugaskan_kepada_nips: cleanNips,
                  ditugaskan_kepada_nama: cleanNames,
                  catatan_waka: cleanNote,
                  ditugaskan_oleh: assignerLabel,
                  ditugaskan_at: nowIso,
                  status_disposisi: nextStatus,
                  updated_at: nowIso,
                }
              : d
          )
        );
        writeDemoList(DEMO_STORAGE_KEYS.DISPOSISI, updated);
        setDisposisiList(updated);
        showToast(
          'success',
          `Penugasan disposisi berhasil dikirim ke ${cleanNames.length} guru/karyawan.`
        );
        return;
      }

      await updateDoc(doc(db, 'disposisi', item.id), {
        ditugaskan_kepada_nips: cleanNips,
        ditugaskan_kepada_nama: cleanNames,
        catatan_waka: cleanNote,
        ditugaskan_oleh: assignerLabel,
        ditugaskan_at: serverTimestamp(),
        status_disposisi: nextStatus,
        updated_at: serverTimestamp(),
      });

      setDisposisiList((prev) =>
        sortDisposisiList(
          prev.map((d) =>
            d.id === item.id
              ? {
                  ...d,
                  ditugaskan_kepada_nips: cleanNips,
                  ditugaskan_kepada_nama: cleanNames,
                  catatan_waka: cleanNote,
                  ditugaskan_oleh: assignerLabel,
                  status_disposisi: nextStatus,
                }
              : d
          )
        )
      );
      showToast(
        'success',
        `Penugasan disposisi berhasil dikirim ke ${cleanNames.length} guru/karyawan.`
      );
    } catch (error) {
      console.error('Gagal menyimpan penugasan disposisi:', error);
      showToast('error', 'Gagal menyimpan penunjukan guru/karyawan.');
      throw error;
    }
  };

  const handleUpdateDisposisiStatus = async (item, nextStatus) => {
    try {
      if (isDemoMode || !db) {
        const updated = sortDisposisiList(
          disposisiList.map((d) =>
            d.id === item.id
              ? { ...d, status_disposisi: nextStatus, updated_at: new Date().toISOString() }
              : d
          )
        );
        writeDemoList(DEMO_STORAGE_KEYS.DISPOSISI, updated);
        setDisposisiList(updated);
        showToast('success', `Status disposisi diubah menjadi "${nextStatus}".`);
        return;
      }

      await updateDoc(doc(db, 'disposisi', item.id), {
        status_disposisi: nextStatus,
        updated_at: serverTimestamp(),
      });
      setDisposisiList((prev) =>
        sortDisposisiList(
          prev.map((d) => (d.id === item.id ? { ...d, status_disposisi: nextStatus } : d))
        )
      );
      showToast('success', `Disposisi diperbarui ke "${nextStatus}".`);
    } catch (error) {
      console.error('Gagal memperbarui disposisi:', error);
      showToast('error', 'Gagal memperbarui status disposisi.');
    }
  };

  const handleDeleteDisposisi = async (item) => {
    try {
      if (isDemoMode || !db) {
        const remaining = disposisiList.filter((d) => d.id !== item.id);
        writeDemoList(DEMO_STORAGE_KEYS.DISPOSISI, remaining);
        setDisposisiList(sortDisposisiList(remaining));
        showToast('success', `Disposisi ${item.nomor_surat} berhasil dihapus.`);
        return;
      }

      await deleteDoc(doc(db, 'disposisi', item.id));
      setDisposisiList((prev) => prev.filter((d) => d.id !== item.id));
      showToast('success', `Disposisi ${item.nomor_surat} dihapus dari Firestore.`);
    } catch (error) {
      console.error('Gagal menghapus disposisi:', error);
      showToast('error', 'Gagal menghapus data disposisi.');
    }
  };

  // Sinkronisasi cermin jadwal bebas PII ke koleksi publik `jadwal_publik` saat Admin mengelola booking
  const syncPublicScheduleMirror = useCallback(
    async (bookingId, bookingData) => {
      if (isDemoMode || !db || !user?.isAdmin || !bookingId) return;
      try {
        if (
          bookingData &&
          (bookingData.status_booking === 'Disetujui' ||
            bookingData.status_booking === 'Daftar Tunggu')
        ) {
          await setDoc(doc(db, 'jadwal_publik', bookingId), {
            fasilitas: bookingData.fasilitas,
            tgl_pemakaian: bookingData.tgl_pemakaian,
            jam_mulai: bookingData.jam_mulai,
            jam_selesai: bookingData.jam_selesai,
            kegiatan_singkat: String(bookingData.keperluan || 'Kegiatan Terjadwal').slice(0, 140),
            status_booking: bookingData.status_booking,
            updated_at: serverTimestamp(),
          });
        } else {
          await deleteDoc(doc(db, 'jadwal_publik', bookingId));
        }
      } catch (err) {
        console.warn('Sinkronisasi jadwal publik dilewati:', err);
      }
    },
    [isDemoMode, user?.isAdmin]
  );

  // ==================== CRUD BOOKING FASILITAS & ANTRIAN OTOMATIS ====================
  const handleCreateBooking = async (payload) => {
    try {
      if (isDemoMode || !db) {
        const newEntry = {
          id: `demo-book-${Date.now()}`,
          ...payload,
          created_by: user?.nip || '123456',
          created_at: new Date().toISOString(),
        };
        const nextList = sortBookingList([newEntry, ...bookingList]);
        writeDemoList(DEMO_STORAGE_KEYS.BOOKING_FASILITAS, nextList);
        setBookingList(nextList);
        showToast(
          'success',
          payload.status_booking === 'Daftar Tunggu'
            ? `Slot sudah dipakai — ${payload.pemohon} masuk Daftar Tunggu otomatis.`
            : `Booking ${payload.fasilitas} (${payload.nomor_surat}) langsung Disetujui.`
        );
        return;
      }

      const createdRef = await addDoc(collection(db, 'booking_fasilitas'), {
        ...payload,
        created_by: user?.nip || '123456',
        ownerUid: user.uid,
        created_at: serverTimestamp(),
      });
      await syncPublicScheduleMirror(createdRef.id, payload);
      await fetchAllAgendas();
      showToast(
        'success',
        payload.status_booking === 'Daftar Tunggu'
          ? `Slot terisi — ${payload.pemohon} dicatat ke Daftar Tunggu.`
          : `Booking ${payload.fasilitas} (${payload.nomor_surat}) Disetujui & tersimpan.`
      );
    } catch (error) {
      console.error('Gagal menyimpan booking fasilitas:', error);
      showToast('error', 'Gagal menyimpan pengajuan booking fasilitas.');
      throw error;
    }
  };

  const handleUpdateBookingStatus = async (item, nextStatus) => {
    try {
      const listAfterStatus = bookingList.map((b) =>
        b.id === item.id
          ? { ...b, status_booking: nextStatus, updated_at: new Date().toISOString() }
          : b
      );
      const promoted =
        nextStatus === 'Dibatalkan'
          ? findWaitingListPromotionCandidate(listAfterStatus, item)
          : null;

      if (isDemoMode || !db) {
        const finalList = sortBookingList(
          listAfterStatus.map((b) =>
            promoted && b.id === promoted.id
              ? { ...b, status_booking: 'Disetujui', updated_at: new Date().toISOString() }
              : b
          )
        );
        writeDemoList(DEMO_STORAGE_KEYS.BOOKING_FASILITAS, finalList);
        setBookingList(finalList);
        if (promoted) {
          showToast(
            'success',
            `Booking dibatalkan. Antrian #1 (${promoted.pemohon}) otomatis naik menjadi Disetujui!`
          );
        } else {
          showToast('success', `Status booking ${item.nomor_surat} diubah menjadi "${nextStatus}".`);
        }
        return;
      }

      await updateDoc(doc(db, 'booking_fasilitas', item.id), {
        status_booking: nextStatus,
        updated_at: serverTimestamp(),
      });
      await syncPublicScheduleMirror(item.id, { ...item, status_booking: nextStatus });

      if (promoted) {
        await updateDoc(doc(db, 'booking_fasilitas', promoted.id), {
          status_booking: 'Disetujui',
          updated_at: serverTimestamp(),
        });
        await syncPublicScheduleMirror(promoted.id, { ...promoted, status_booking: 'Disetujui' });
      }

      await fetchAllAgendas();
      if (promoted) {
        showToast(
          'success',
          `Booking dibatalkan. Antrian #1 (${promoted.pemohon}) otomatis dipromosikan ke Disetujui!`
        );
      } else {
        showToast('success', `Status booking ${item.nomor_surat} diperbarui ke "${nextStatus}".`);
      }
    } catch (error) {
      console.error('Gagal memperbarui status booking:', error);
      showToast('error', 'Gagal memperbarui status booking fasilitas.');
    }
  };

  const handleDeleteBooking = async (item) => {
    try {
      const remaining = bookingList.filter((b) => b.id !== item.id);
      const promoted = findWaitingListPromotionCandidate(remaining, item);

      if (isDemoMode || !db) {
        const finalList = sortBookingList(
          remaining.map((b) =>
            promoted && b.id === promoted.id
              ? { ...b, status_booking: 'Disetujui', updated_at: new Date().toISOString() }
              : b
          )
        );
        writeDemoList(DEMO_STORAGE_KEYS.BOOKING_FASILITAS, finalList);
        setBookingList(finalList);
        if (promoted) {
          showToast(
            'success',
            `Booking dihapus. Antrian #1 (${promoted.pemohon}) otomatis naik menjadi Disetujui!`
          );
        } else {
          showToast('success', `Booking ${item.nomor_surat} berhasil dihapus.`);
        }
        return;
      }

      await deleteDoc(doc(db, 'booking_fasilitas', item.id));
      await syncPublicScheduleMirror(item.id, null);
      if (promoted) {
        await updateDoc(doc(db, 'booking_fasilitas', promoted.id), {
          status_booking: 'Disetujui',
          updated_at: serverTimestamp(),
        });
        await syncPublicScheduleMirror(promoted.id, { ...promoted, status_booking: 'Disetujui' });
      }
      await fetchAllAgendas();
      if (promoted) {
        showToast(
          'success',
          `Booking dihapus. Antrian #1 (${promoted.pemohon}) otomatis naik menjadi Disetujui!`
        );
      } else {
        showToast('success', `Booking ${item.nomor_surat} dihapus dari Firestore.`);
      }
    } catch (error) {
      console.error('Gagal menghapus booking:', error);
      showToast('error', 'Gagal menghapus booking fasilitas.');
    }
  };

  // ==================== LAYANAN TAMU / UMUM (ADMIN INBOX) ====================
  const handleUpdateGuestTicket = async (ticket, updates) => {
    const cleanUpdates = {
      status_tiket: updates.status_tiket,
      catatan_admin: updates.catatan_admin ?? null,
      ...(updates.nomor_registrasi !== undefined
        ? { nomor_registrasi: updates.nomor_registrasi }
        : {}),
    };

    try {
      if (isDemoMode || !db) {
        const updated = guestTickets.map((t) =>
          t.kode_tiket === ticket.kode_tiket
            ? { ...t, ...cleanUpdates, updated_at: new Date().toISOString() }
            : t
        );
        writeDemoList(DEMO_STORAGE_KEYS.PERMOHONAN_TAMU, updated);
        setGuestTickets(updated);
        showToast('success', `Status tiket ${ticket.kode_tiket} diperbarui.`);
        return;
      }

      const batch = writeBatch(db);
      const privateRef = doc(db, 'permohonan_tamu', ticket.kode_tiket);
      const publicRef = doc(db, 'status_tiket_publik', ticket.kode_tiket);
      const cloudPatch = { ...cleanUpdates, updated_at: serverTimestamp() };
      batch.update(privateRef, cloudPatch);
      batch.update(publicRef, cloudPatch);
      await batch.commit();

      setGuestTickets((prev) =>
        prev.map((t) =>
          t.kode_tiket === ticket.kode_tiket ? { ...t, ...cleanUpdates } : t
        )
      );
      showToast('success', `Status tiket ${ticket.kode_tiket} tersinkron ke pelacakan publik.`);
    } catch (error) {
      console.error('Gagal memperbarui tiket tamu:', error);
      showToast('error', 'Gagal memperbarui status tiket tamu.');
    }
  };

  const handleConvertGuestToSuratMasuk = async (ticket) => {
    const today = new Date().toISOString().slice(0, 10);
    const rawNextUrut = getNextNoUrut(suratMasukList);
    const desiredNomor =
      ticket.nomor_surat_tamu?.trim() ||
      generateAutoNomorSuratMasuk(rawNextUrut, ticket.unit_tujuan, today);
    const uniquePair = ensureUniqueSequentialSurat({
      mode: 'masuk',
      unit: ticket.unit_tujuan,
      tglSurat: today,
      desiredNoUrut: rawNextUrut,
      desiredNomorSurat: desiredNomor,
      existingList: suratMasukList,
    });
    const nextUrut = uniquePair.no_urut;
    const nomorSurat = uniquePair.nomor_surat;

    const masukPayload = {
      no_urut: nextUrut,
      tgl_surat: today,
      unit_pengirim: ticket.unit_tujuan,
      nomor_surat: nomorSurat,
      asal_surat: `${ticket.instansi} (${ticket.nama_pengirim})`.slice(0, 150),
      ditujukan_kepada_utama: 'Kepala Sekolah & Super Admin',
      kategori_rekap: 'Surat Masuk',
      lampiran: `Tiket ${ticket.kode_tiket}`,
      perihal: ticket.perihal,
      sifat_surat: 'Biasa',
      status_surat: 'Diterima',
    };

    try {
      if (isDemoMode || !db) {
        const newEntry = {
          id: `demo-masuk-${Date.now()}`,
          ...masukPayload,
          created_by: user?.nip || '123456',
          created_at: new Date().toISOString(),
        };
        const nextMasuk = sortSuratList([newEntry, ...suratMasukList]);
        writeDemoList(DEMO_STORAGE_KEYS.SURAT_MASUK, nextMasuk);
        setSuratMasukList(nextMasuk);
      } else {
        await addDoc(collection(db, 'surat_masuk'), {
          ...masukPayload,
          created_by: user?.nip || '123456',
          ownerUid: user.uid,
          created_at: serverTimestamp(),
        });
      }

      await handleUpdateGuestTicket(ticket, {
        status_tiket: 'Disetujui',
        nomor_registrasi: nomorSurat,
        catatan_admin:
          ticket.catatan_admin ||
          `Permohonan telah diverifikasi dan dicatat resmi ke Buku Agenda Masuk (${nomorSurat}).`,
      });
      if (!isDemoMode && db) {
        await fetchAllAgendas();
      }
      showToast('success', `Tiket ${ticket.kode_tiket} dicatat ke Agenda Masuk (${nomorSurat}).`);
    } catch (error) {
      console.error('Gagal mencatat tiket tamu ke Agenda Masuk:', error);
      showToast('error', 'Gagal memindahkan tiket ke Agenda Masuk.');
    }
  };

  const handleConvertGuestToSuratKeluar = async (ticket) => {
    const today = new Date().toISOString().slice(0, 10);
    const rawNextUrut = getNextNoUrut(suratKeluarList);
    const uniquePair = ensureUniqueSequentialSurat({
      mode: 'keluar',
      unit: ticket.unit_tujuan,
      tglSurat: today,
      desiredNoUrut: rawNextUrut,
      desiredNomorSurat: generateAutoNomorSurat(rawNextUrut, ticket.unit_tujuan, today),
      existingList: suratKeluarList,
    });
    const nextUrut = uniquePair.no_urut;
    const nomorSurat = uniquePair.nomor_surat;

    const keluarPayload = {
      no_urut: nextUrut,
      tgl_surat: today,
      unit_pengirim: ticket.unit_tujuan,
      nomor_surat: nomorSurat,
      ditujukan_kepada: `${ticket.nama_pengirim} (${ticket.instansi})`.slice(0, 150),
      lampiran: `Tiket ${ticket.kode_tiket}`,
      perihal: ticket.perihal,
      sifat_surat: 'Biasa',
      status_surat: 'Menunggu TTD',
      berkas_nama: ticket.berkas_nama || null,
      berkas_tipe: ticket.berkas_tipe || null,
      berkas_url: ticket.berkas_url || null,
    };

    try {
      if (isDemoMode || !db) {
        const newEntry = {
          id: `demo-keluar-${Date.now()}`,
          ...keluarPayload,
          created_by: user?.nip || '123456',
          created_at: new Date().toISOString(),
        };
        const nextKeluar = sortSuratList([newEntry, ...suratKeluarList]);
        writeDemoList(DEMO_STORAGE_KEYS.SURAT_KELUAR, nextKeluar);
        setSuratKeluarList(nextKeluar);
      } else {
        await addDoc(collection(db, 'surat_keluar'), {
          ...keluarPayload,
          created_by: user?.nip || '123456',
          ownerUid: user.uid,
          created_at: serverTimestamp(),
        });
      }

      await handleUpdateGuestTicket(ticket, {
        status_tiket: 'Disetujui',
        nomor_registrasi: nomorSurat,
        catatan_admin:
          ticket.catatan_admin ||
          `Surat keterangan telah diterbitkan ke Agenda Keluar resmi dengan nomor ${nomorSurat}. Silakan ambil di Tata Usaha.`,
      });
      if (!isDemoMode && db) {
        await fetchAllAgendas();
      }
      showToast('success', `Tiket ${ticket.kode_tiket} diterbitkan ke Agenda Keluar (${nomorSurat}).`);
    } catch (error) {
      console.error('Gagal menerbitkan tiket ke Agenda Keluar:', error);
      showToast('error', 'Gagal menerbitkan surat ke Agenda Keluar.');
    }
  };

  const handleConvertGuestToBooking = async (ticket) => {
    const today = new Date().toISOString().slice(0, 10);
    const rawNextUrut = getNextNoUrut(bookingList);
    const tglPakai = ticket.tgl_pemakaian || today;
    const jamMulai = ticket.jam_mulai || '08:00';
    const jamSelesai = ticket.jam_selesai || '11:00';
    const uniquePair = ensureUniqueSequentialSurat({
      mode: 'booking',
      unit: ticket.unit_tujuan || 'Sarpras/SAR',
      tglSurat: tglPakai,
      desiredNoUrut: rawNextUrut,
      desiredNomorSurat: generateAutoNomorBooking(rawNextUrut, tglPakai),
      existingList: bookingList,
    });
    const nextUrut = uniquePair.no_urut;
    const nomorIzin = uniquePair.nomor_surat;

    const hasConflict = bookingList.some(
      (b) =>
        b.status_booking === 'Disetujui' &&
        b.fasilitas === ticket.fasilitas &&
        b.tgl_pemakaian === tglPakai &&
        timesOverlap(jamMulai, jamSelesai, b.jam_mulai, b.jam_selesai)
    );
    const resolvedStatus = hasConflict ? 'Daftar Tunggu' : 'Disetujui';

    const bookingPayload = {
      no_urut: nextUrut,
      nomor_surat: nomorIzin,
      fasilitas: ticket.fasilitas,
      tgl_pengajuan: today,
      tgl_pemakaian: tglPakai,
      jam_mulai: jamMulai,
      jam_selesai: jamSelesai,
      pemohon: `${ticket.instansi} — ${ticket.nama_pengirim}`.slice(0, 150),
      unit_pj: ticket.unit_tujuan || 'Sarpras/SAR',
      keperluan: String(ticket.perihal || '').slice(0, 400),
      status_booking: resolvedStatus,
    };

    try {
      await handleCreateBooking(bookingPayload);
      await handleUpdateGuestTicket(ticket, {
        status_tiket: 'Disetujui',
        nomor_registrasi: nomorIzin,
        catatan_admin:
          ticket.catatan_admin ||
          (resolvedStatus === 'Disetujui'
            ? `Pengajuan peminjaman ${ticket.fasilitas} DISETUJUI dengan nomor izin ${nomorIzin}.`
            : `Slot jadwal sedang terisi; pengajuan Anda masuk Daftar Tunggu resmi (${nomorIzin}).`),
      });
    } catch (error) {
      console.error('Gagal mengonversi tiket ke Booking Fasilitas:', error);
      showToast('error', 'Gagal memindahkan tiket ke Booking Fasilitas.');
    }
  };

  const handleDeleteGuestTicket = async (ticket) => {
    try {
      if (isDemoMode || !db) {
        const remaining = guestTickets.filter((t) => t.kode_tiket !== ticket.kode_tiket);
        writeDemoList(DEMO_STORAGE_KEYS.PERMOHONAN_TAMU, remaining);
        setGuestTickets(remaining);
        showToast('success', `Tiket ${ticket.kode_tiket} dihapus.`);
        return;
      }

      const batch = writeBatch(db);
      batch.delete(doc(db, 'permohonan_tamu', ticket.kode_tiket));
      batch.delete(doc(db, 'status_tiket_publik', ticket.kode_tiket));
      await batch.commit();
      setGuestTickets((prev) => prev.filter((t) => t.kode_tiket !== ticket.kode_tiket));
      showToast('success', `Tiket ${ticket.kode_tiket} dihapus dari Firestore.`);
    } catch (error) {
      console.error('Gagal menghapus tiket tamu:', error);
      showToast('error', 'Gagal menghapus tiket tamu.');
    }
  };

  // ==================== KELOLA ADMIN & STAF (RBAC) ====================
  const handleCreateAdmin = async (payload) => {
    if (!canManageAdmin) {
      showToast('error', 'Akses ditolak. Hanya Super Admin resmi yang dapat menambah akun.');
      return;
    }
    if (isDemoMode || !db) {
      const passwordHash = await sha256Hex(payload.password);
      const newAdmin = {
        id: `pegawai-${Date.now()}`,
        nip: payload.nip,
        nama: payload.nama,
        unit: payload.unit,
        email: payload.email || '',
        role: payload.role,
        aktif: payload.aktif !== false,
        passwordHash,
        created_at: new Date().toISOString(),
      };
      const nextList = [...adminList, newAdmin];
      writeDemoList(DEMO_STORAGE_KEYS.PEGAWAI, nextList);
      setAdminList(nextList);
      showToast('success', `Akun admin "${payload.nama}" (NIP ${payload.nip}) berhasil ditambahkan.`);
      return;
    }

    const emailKey = payload.email.toLowerCase();
    await setDoc(doc(db, 'admins', emailKey), {
      email: emailKey,
      nip: payload.nip,
      nama: payload.nama,
      unit: payload.unit,
      role: payload.role,
      aktif: payload.aktif !== false,
      created_by: user?.nip || '123456',
      created_at: serverTimestamp(),
    });
    await fetchAllAgendas();
    showToast('success', `Admin "${payload.nama}" (${emailKey}) aktif di Cloud RBAC.`);
  };

  const handleUpdateAdmin = async (adminItem, payload) => {
    if (!canManageAdmin) {
      showToast('error', 'Akses ditolak. Hanya Super Admin resmi yang dapat mengubah akun.');
      return;
    }
    if (isDemoMode || !db) {
      const nextHash = payload.password ? await sha256Hex(payload.password) : adminItem.passwordHash;
      const updated = adminList.map((a) =>
        a.id === adminItem.id
          ? {
              ...a,
              nama: payload.nama,
              nip: payload.nip,
              email: payload.email || '',
              unit: payload.unit,
              role: payload.role,
              aktif: payload.aktif !== false,
              passwordHash: nextHash,
              updated_at: new Date().toISOString(),
            }
          : a
      );
      writeDemoList(DEMO_STORAGE_KEYS.PEGAWAI, updated);
      setAdminList(updated);
      showToast('success', `Data admin "${payload.nama}" diperbarui.`);
      return;
    }

    const emailKey = String(adminItem.email || adminItem.id).toLowerCase();
    await updateDoc(doc(db, 'admins', emailKey), {
      nip: payload.nip,
      nama: payload.nama,
      unit: payload.unit,
      role: payload.role,
      aktif: payload.aktif !== false,
      updated_at: serverTimestamp(),
    });
    await fetchAllAgendas();
    showToast('success', `Perubahan admin "${payload.nama}" tersimpan.`);
  };

  const handleToggleAdminActive = async (adminItem) => {
    if (!canManageAdmin) {
      showToast('error', 'Akses ditolak. Hanya Super Admin resmi yang dapat mengubah status akun.');
      return;
    }
    const nextAktif = adminItem.aktif === false;
    try {
      await handleUpdateAdmin(adminItem, {
        nama: adminItem.nama,
        nip: adminItem.nip,
        email: adminItem.email || '',
        unit: adminItem.unit,
        role: adminItem.role || 'Admin TU',
        aktif: nextAktif,
        password: '',
      });
    } catch (error) {
      console.error('Gagal mengubah status admin:', error);
      showToast('error', 'Gagal mengubah status aktif akun admin.');
    }
  };

  const handleDeleteAdmin = async (adminItem) => {
    if (!canManageAdmin) {
      showToast('error', 'Akses ditolak. Hanya Super Admin resmi yang dapat menghapus akun.');
      return;
    }
    try {
      if (isDemoMode || !db) {
        const remaining = adminList.filter((a) => a.id !== adminItem.id);
        writeDemoList(DEMO_STORAGE_KEYS.PEGAWAI, remaining);
        setAdminList(remaining);
        showToast('success', `Akun admin "${adminItem.nama}" dihapus.`);
        return;
      }

      const emailKey = String(adminItem.email || adminItem.id).toLowerCase();
      await deleteDoc(doc(db, 'admins', emailKey));
      setAdminList((prev) => prev.filter((a) => a.id !== adminItem.id));
      showToast('success', `Admin "${adminItem.nama}" dicabut dari daftar akses.`);
    } catch (error) {
      console.error('Gagal menghapus akun admin:', error);
      showToast('error', 'Gagal menghapus akun admin.');
    }
  };

  const handleOpenDisposisiFromSurat = (surat) => {
    setDisposisiPrefill(surat);
    setActiveView('disposisi');
    setMobileNavOpen(false);
  };

  const handleUpgradeToCloud = async () => {
    const res = await loginWithGoogle();
    if (!res.success && res.message) {
      showToast('error', res.message);
    } else if (res.success) {
      showToast('success', 'Berhasil terhubung ke database Firebase Firestore.');
    }
  };

  const pendingGuestCount = useMemo(
    () => guestTickets.filter((t) => (t.status_tiket || 'Diajukan') === 'Diajukan').length,
    [guestTickets]
  );

  const pendingKepsekCount = useMemo(
    () => suratMasukList.filter((s) => s.status_surat === 'Diteruskan ke Kepsek').length,
    [suratMasukList]
  );

  const activeUnitDisposisiCount = useMemo(() => {
    if (isReceiver) {
      const units = getDisposisiUnitsForUser(user);
      return disposisiList.filter(
        (d) => units.includes(d.tujuan_unit) && d.status_disposisi !== 'Selesai'
      ).length;
    }
    const myNip = String(user?.nip || '').trim().toLowerCase();
    const myName = String(user?.nama || '').trim().toLowerCase();
    return disposisiList.filter((d) => {
      if (d.status_disposisi === 'Selesai') return false;
      const nips = Array.isArray(d.ditugaskan_kepada_nips) ? d.ditugaskan_kepada_nips : [];
      const names = Array.isArray(d.ditugaskan_kepada_nama) ? d.ditugaskan_kepada_nama : [];
      return (
        (myNip && nips.some((n) => String(n || '').trim().toLowerCase() === myNip)) ||
        (myName && names.some((nm) => String(nm || '').trim().toLowerCase() === myName))
      );
    }).length;
  }, [disposisiList, isReceiver, user]);

  // ==================== HANDLER CETAK SURAT, LEMBAR DISPOSISI & BUKTI RESI (KOP + QR) ====================
  const handleOpenPrintPreview = useCallback(({ title, subtitle, html }) => {
    setPrintPreview({ open: true, title, subtitle, html });
  }, []);

  const handlePrintSurat = useCallback(async (mode, surat) => {
    const payload = `SMKTEL-PWT|${mode === 'masuk' ? 'AGENDA_MASUK' : 'SURAT_KELUAR'}|NO:${surat.nomor_surat || '-'}|UNIT:${surat.unit_pengirim || '-'}|TGL:${surat.tgl_surat || '-'}`;
    const qrSvg = await generateQrSvg(payload, 84);
    const html = buildSuratResmiPrintHtml({ surat, mode, qrSvg });
    setPrintPreview({
      open: true,
      title: `Cetak ${mode === 'masuk' ? 'Lembar Registrasi Masuk' : 'Surat Resmi'} — ${surat.nomor_surat || ''}`,
      subtitle: 'Kop Sekolah SMK Telkom Purwokerto · Nomor Otomatis · TTD Kepala Sekolah & QR Verifikasi',
      html,
    });
  }, []);

  const handlePrintDisposisi = useCallback(async (disposisi) => {
    const payload = `SMKTEL-PWT|DISPOSISI|NO:${disposisi.nomor_surat || '-'}|UNIT:${disposisi.tujuan_unit || '-'}|ACC:${disposisi.acc_kepsek ? 'YA' : 'MENUNGGU'}`;
    const qrSvg = await generateQrSvg(payload, 84);
    const html = buildLembarDisposisiPrintHtml({ disposisi, qrSvg });
    setPrintPreview({
      open: true,
      title: `Cetak Lembar Disposisi — ${disposisi.nomor_surat || ''}`,
      subtitle: 'Kop Sekolah SMK Telkom Purwokerto · Instruksi Pimpinan · TTD & QR Verifikasi',
      html,
    });
  }, []);

  const handlePrintResi = useCallback(async (ticket) => {
    const payload = `SMKTEL-PWT|RESI:${ticket.kode_tiket || '-'}|STATUS:${ticket.status_tiket || 'Diajukan'}`;
    const qrSvg = await generateQrSvg(payload, 84);
    const html = buildBuktiResiPrintHtml({ ticket, qrSvg });
    setPrintPreview({
      open: true,
      title: `Cetak Bukti Resi — ${ticket.kode_tiket || ''}`,
      subtitle: 'Bukti Resi Pelacakan Layanan Surat SMK Telkom Purwokerto dengan QR Verifikasi',
      html,
    });
  }, []);

  // Real-time role-based notification badge counts
  const notifBadges = useMemo(
    () =>
      computeRoleNotificationBadges({
        roleFlags: {
          isSuperAdmin: user?.role === 'Super Admin',
          isAdminTU,
          isKepsek,
          isWaka,
          isKepalaTU,
          isStafUnit,
        },
        userNip: user?.nip || '',
        userUnits: getDisposisiUnitsForUser(user),
        suratMasukList,
        disposisiList,
        permohonanTamuList: guestTickets,
        bookingList,
        sertifikatList,
      }),
    [
      user,
      isAdminTU,
      isKepsek,
      isWaka,
      isKepalaTU,
      isStafUnit,
      suratMasukList,
      disposisiList,
      guestTickets,
      bookingList,
      sertifikatList,
    ]
  );

  // ==================== DATA SISWA & DATA GURU (MASTER SEKOLAH + FIRESTORE SYNC) ====================
  const totalSiswaCount = useMemo(
    () =>
      dataSiswaList.reduce(
        (acc, r) => acc + (Number(r.jumlah_l) || 0) + (Number(r.jumlah_p) || 0),
        0
      ),
    [dataSiswaList]
  );

  const handleCreateRombel = async (payload) => {
    if (!canManageCrud) {
      showToast('error', 'Hanya Super Admin resmi yang dapat menambah data rombel siswa.');
      return;
    }
    const docId = `rombel-${Date.now()}`;
    const newItem = {
      id: docId,
      ...payload,
      jumlah_l: Number(payload.jumlah_l) || 0,
      jumlah_p: Number(payload.jumlah_p) || 0,
      created_at: new Date().toISOString(),
    };
    const nextList = [...dataSiswaList, newItem];
    writeDemoList(DEMO_STORAGE_KEYS.DATA_SISWA, nextList);
    setDataSiswaList(nextList);

    if (!isDemoMode && db && user?.uid) {
      try {
        const { id: _id, ...fsData } = newItem;
        await setDoc(doc(db, 'data_siswa', docId), {
          ...fsData,
          ownerUid: user.uid,
          created_at: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Sinkronisasi tambah rombel ke Firestore dilewati:', err);
      }
    }
    showToast('success', `Rombel ${payload.kelas} berhasil ditambahkan.`);
  };

  const handleUpdateRombel = async (target, payload) => {
    if (!canManageCrud) {
      showToast('error', 'Hanya Super Admin resmi yang dapat mengubah data rombel siswa.');
      return;
    }
    const cleanPayload = {
      ...payload,
      jumlah_l: Number(payload.jumlah_l) || 0,
      jumlah_p: Number(payload.jumlah_p) || 0,
    };
    const nextList = dataSiswaList.map((r) =>
      r.id === target.id ? { ...r, ...cleanPayload, updated_at: new Date().toISOString() } : r
    );
    writeDemoList(DEMO_STORAGE_KEYS.DATA_SISWA, nextList);
    setDataSiswaList(nextList);

    if (!isDemoMode && db && user?.uid) {
      try {
        await updateDoc(doc(db, 'data_siswa', target.id), {
          ...cleanPayload,
          updated_at: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Sinkronisasi ubah rombel ke Firestore dilewati:', err);
      }
    }
    showToast('success', `Data rombel ${payload.kelas} berhasil diperbarui.`);
  };

  const handleDeleteRombel = async (target) => {
    if (!canManageCrud) {
      showToast('error', 'Hanya Super Admin resmi yang dapat menghapus data rombel siswa.');
      return;
    }
    const nextList = dataSiswaList.filter((r) => r.id !== target.id);
    writeDemoList(DEMO_STORAGE_KEYS.DATA_SISWA, nextList);
    setDataSiswaList(nextList);

    if (!isDemoMode && db) {
      try {
        await deleteDoc(doc(db, 'data_siswa', target.id));
      } catch (err) {
        console.warn('Sinkronisasi hapus rombel di Firestore dilewati:', err);
      }
    }
    showToast('success', `Rombel ${target.kelas} telah dihapus.`);
  };

  const handleCreateGuru = async (payload) => {
    if (!canManageCrud) {
      showToast('error', 'Hanya Super Admin resmi yang dapat menambah data guru.');
      return;
    }
    const docId = `guru-${Date.now()}`;
    const newItem = {
      id: docId,
      no: dataGuruList.length + 1,
      ...payload,
      created_at: new Date().toISOString(),
    };
    const nextList = [...dataGuruList, newItem];
    writeDemoList(DEMO_STORAGE_KEYS.DATA_GURU, nextList);
    setDataGuruList(nextList);

    if (!isDemoMode && db && user?.uid) {
      try {
        const { id: _id, ...fsData } = newItem;
        await setDoc(doc(db, 'data_guru', docId), {
          ...fsData,
          ownerUid: user.uid,
          created_at: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Sinkronisasi tambah guru ke Firestore dilewati:', err);
      }
    }
    showToast('success', `Data guru "${payload.nama}" berhasil ditambahkan.`);
  };

  const handleUpdateGuru = async (target, payload) => {
    if (!canManageCrud) {
      showToast('error', 'Hanya Super Admin resmi yang dapat mengubah data guru.');
      return;
    }
    const nextList = dataGuruList.map((g) =>
      g.id === target.id ? { ...g, ...payload, updated_at: new Date().toISOString() } : g
    );
    writeDemoList(DEMO_STORAGE_KEYS.DATA_GURU, nextList);
    setDataGuruList(nextList);

    if (!isDemoMode && db && user?.uid) {
      try {
        await updateDoc(doc(db, 'data_guru', target.id), {
          ...payload,
          updated_at: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Sinkronisasi ubah guru ke Firestore dilewati:', err);
      }
    }
    showToast('success', `Data guru "${payload.nama}" berhasil diperbarui.`);
  };

  const handleDeleteGuru = async (target) => {
    if (!canManageCrud) {
      showToast('error', 'Hanya Super Admin resmi yang dapat menghapus data guru.');
      return;
    }
    const nextList = dataGuruList.filter((g) => g.id !== target.id);
    writeDemoList(DEMO_STORAGE_KEYS.DATA_GURU, nextList);
    setDataGuruList(nextList);

    if (!isDemoMode && db) {
      try {
        await deleteDoc(doc(db, 'data_guru', target.id));
      } catch (err) {
        console.warn('Sinkronisasi hapus guru di Firestore dilewati:', err);
      }
    }
    showToast('success', `Data guru "${target.nama}" telah dihapus.`);
  };

  // ==================== HANDLER PENGAJUAN SURAT INTERNAL GURU (OTOMATIS MASUK DASHBOARD SUPER ADMIN & REKAPITULASI) ====================
  const handleSubmitInternalSurat = async (payload) => {
    const kodeTiket = generateResiCode('GURU', guestTickets);
    const today = new Date().toISOString().slice(0, 10);
    const rawNextUrut = getNextNoUrut(suratKeluarList);
    const unitTujuan = payload.unit_tujuan || 'Umum/UM';
    const isSuratTugasGuru = payload.kode_formulir === 'guru-surat-tugas';
    const kategoriRekap = isSuratTugasGuru
      ? 'Surat Tugas Karyawan SMK Telkom'
      : payload.kategori_rekap || 'Surat Umum';
    const uniquePair = ensureUniqueSequentialSurat({
      mode: 'keluar',
      unit: unitTujuan,
      tglSurat: today,
      desiredNoUrut: rawNextUrut,
      desiredNomorSurat:
        payload.nomor_surat_tamu?.trim() || generateAutoNomorSurat(rawNextUrut, unitTujuan, today),
      existingList: suratKeluarList,
    });
    const nextUrut = uniquePair.no_urut;
    const nomorOtomatisGuru = uniquePair.nomor_surat;

    const newTicket = {
      id: kodeTiket,
      kode_tiket: kodeTiket,
      kategori_pemohon: 'guru',
      kode_formulir: payload.kode_formulir || null,
      kategori_rekap: kategoriRekap,
      jenis_layanan: payload.jenis_layanan,
      nama_pengirim: payload.nama_pengirim || user?.nama || 'Guru SMK Telkom',
      instansi: payload.instansi || `Guru/Pegawai (${user?.nip || '-'}) · SMK Telkom Purwokerto`,
      kontak: payload.kontak || 'Konfirmasi Loket TU',
      unit_tujuan: unitTujuan,
      nomor_surat_tamu: nomorOtomatisGuru,
      perihal: payload.perihal,
      detail_isian: payload.detail_isian || null,
      berkas_nama: payload.berkas_nama || null,
      berkas_tipe: payload.berkas_tipe || null,
      berkas_url: payload.berkas_url || null,
      nama_kegiatan: payload.nama_kegiatan || null,
      tgl_pelaksanaan: payload.tgl_pelaksanaan || null,
      waktu_kegiatan: payload.waktu_kegiatan || null,
      tempat_kegiatan: payload.tempat_kegiatan || null,
      peserta_tambahan: payload.peserta_tambahan || null,
      fasilitas: null,
      tgl_pemakaian: null,
      jam_mulai: null,
      jam_selesai: null,
      status_tiket: 'Diajukan',
      catatan_admin: `Tercatat otomatis di Dashboard Super Admin & Rekapitulasi (${kategoriRekap}) dengan nomor draf ${nomorOtomatisGuru}.`,
      nomor_registrasi: nomorOtomatisGuru,
      submitted_by_nip: user?.nip || '',
      created_at: new Date().toISOString(),
    };

    // Otomatis catat ke Agenda Surat Keluar & Rekapitulasi agar langsung masuk Dashboard Super Admin
    const autoKeluarEntry = {
      no_urut: nextUrut,
      tgl_surat: today,
      unit_pengirim: unitTujuan,
      nomor_surat: nomorOtomatisGuru,
      ditujukan_kepada: `${newTicket.nama_pengirim} (${newTicket.instansi})`.slice(0, 150),
      lampiran: `Resi ${kodeTiket}`,
      perihal: newTicket.perihal,
      sifat_surat: 'Biasa',
      status_surat: 'Menunggu TTD',
      kategori_rekap: kategoriRekap,
      kode_formulir: payload.kode_formulir || null,
      kode_tiket_sumber: kodeTiket,
      nama_pengirim: newTicket.nama_pengirim,
      submitted_by_nip: user?.nip || '',
      detail_isian: payload.detail_isian || null,
      nama_kegiatan: payload.nama_kegiatan || null,
      tgl_pelaksanaan: payload.tgl_pelaksanaan || null,
      waktu_kegiatan: payload.waktu_kegiatan || null,
      tempat_kegiatan: payload.tempat_kegiatan || null,
      peserta_tambahan: payload.peserta_tambahan || null,
      berkas_nama: payload.berkas_nama || null,
      berkas_tipe: payload.berkas_tipe || null,
      berkas_url: payload.berkas_url || null,
      created_by: user?.nip || '123456',
      created_at: new Date().toISOString(),
    };

    try {
      if (!isDemoMode && db) {
        const batch = writeBatch(db);
        const { id: _localId, ...firestorePrivate } = newTicket;
        batch.set(doc(db, 'permohonan_tamu', kodeTiket), {
          ...firestorePrivate,
          ownerUid: user?.uid || null,
          created_at: serverTimestamp(),
        });
        batch.set(doc(db, 'status_tiket_publik', kodeTiket), {
          kode_tiket: kodeTiket,
          kategori_pemohon: 'guru',
          jenis_layanan: newTicket.jenis_layanan,
          instansi: newTicket.instansi,
          unit_tujuan: newTicket.unit_tujuan,
          perihal_singkat: String(newTicket.perihal || '').slice(0, 150),
          fasilitas: null,
          tgl_pemakaian: null,
          jam_mulai: null,
          jam_selesai: null,
          status_tiket: 'Diajukan',
          catatan_admin: newTicket.catatan_admin,
          nomor_registrasi: nomorOtomatisGuru,
          created_at: serverTimestamp(),
        });
        const autoKeluarRef = doc(collection(db, 'surat_keluar'));
        batch.set(autoKeluarRef, {
          ...autoKeluarEntry,
          ownerUid: user?.uid || null,
          created_at: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch (err) {
      console.error('Gagal menyimpan pengajuan surat ke Firestore, menyimpan secara lokal:', err);
    }

    const nextKeluar = sortSuratList([
      { id: `auto-guru-${kodeTiket}`, ...autoKeluarEntry },
      ...suratKeluarList,
    ]);
    writeDemoList(DEMO_STORAGE_KEYS.SURAT_KELUAR, nextKeluar);
    setSuratKeluarList(nextKeluar);

    const nextTickets = [newTicket, ...guestTickets];
    writeDemoList(DEMO_STORAGE_KEYS.PERMOHONAN_TAMU, nextTickets);
    setGuestTickets(nextTickets);
    showToast(
      'success',
      `Pengajuan "${newTicket.jenis_layanan}" otomatis masuk ke Dashboard Super Admin & Rekapitulasi (${nomorOtomatisGuru}) · Resi: ${kodeTiket}`
    );
    return newTicket;
  };

  // ==================== HANDLER SERTIFIKAT GURU & TPA ====================
  const mySertifikatCount = useMemo(() => {
    const myNip = String(user?.nip || '').trim().toLowerCase();
    const myName = String(user?.nama || '').trim().toLowerCase();
    return sertifikatList.filter(
      (s) =>
        (myNip && String(s.nip || '').trim().toLowerCase() === myNip) ||
        (myNip && String(s.created_by_nip || '').trim().toLowerCase() === myNip) ||
        (myName && String(s.nama_pegawai || '').trim().toLowerCase() === myName)
    ).length;
  }, [sertifikatList, user?.nip, user?.nama]);

  const myPendingSuratCount = useMemo(() => {
    const myNip = String(user?.nip || '').trim().toLowerCase();
    const myName = String(user?.nama || '').trim().toLowerCase();
    return guestTickets.filter((t) => {
      const owned =
        (myNip && String(t.submitted_by_nip || '').trim().toLowerCase() === myNip) ||
        (t.kategori_pemohon === 'guru' &&
          myName &&
          String(t.nama_pengirim || '').trim().toLowerCase() === myName);
      const activeStatus =
        (t.status_tiket || 'Diajukan') === 'Diajukan' || t.status_tiket === 'Diproses';
      return owned && activeStatus;
    }).length;
  }, [guestTickets, user?.nip, user?.nama]);

  const handleCreateSertifikat = async (payload) => {
    const docId = `sertif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newItem = {
      id: docId,
      ...payload,
      status_verifikasi: canManageCrud ? 'Terverifikasi' : 'Menunggu Verifikasi',
      catatan_verifikasi: canManageCrud ? 'Diinput langsung oleh Super Admin.' : '',
      created_by_nip: user?.nip || '',
      created_at: new Date().toISOString(),
    };
    const nextList = [newItem, ...sertifikatList];
    const savedLocal = writeDemoList(DEMO_STORAGE_KEYS.SERTIFIKAT_GURU, nextList);
    if (!savedLocal) {
      showToast(
        'error',
        'Penyimpanan browser penuh. Coba unggah berkas sertifikat berukuran lebih kecil.'
      );
      return;
    }
    setSertifikatList(nextList);

    if (!isDemoMode && db && user?.uid) {
      try {
        const { id: _localId, ...firestorePayload } = newItem;
        await setDoc(doc(db, 'sertifikat_guru', docId), {
          ...firestorePayload,
          berkas_url:
            firestorePayload.berkas_url && firestorePayload.berkas_url.length <= 900000
              ? firestorePayload.berkas_url
              : null,
          ownerUid: user.uid,
          created_at: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Sinkronisasi sertifikat ke Firestore dilewati:', err);
      }
    }
    showToast('success', `Sertifikat "${payload.nama_pelatihan}" berhasil disimpan.`);
  };

  const handleUpdateSertifikat = async (id, payload) => {
    const existing = sertifikatList.find((s) => s.id === id);
    if (!existing) return;
    const myNip = String(user?.nip || '').trim().toLowerCase();
    const isOwner =
      myNip &&
      (String(existing.nip || '').trim().toLowerCase() === myNip ||
        String(existing.created_by_nip || '').trim().toLowerCase() === myNip);

    if (!canManageCrud && !(isOwner && existing.status_verifikasi !== 'Terverifikasi')) {
      showToast('error', 'Anda tidak memiliki izin mengubah sertifikat yang sudah terverifikasi.');
      return;
    }

    const updatedStatus = canManageCrud ? existing.status_verifikasi : 'Menunggu Verifikasi';
    const nextList = sertifikatList.map((s) =>
      s.id === id
        ? {
            ...s,
            ...payload,
            status_verifikasi: updatedStatus,
            updated_at: new Date().toISOString(),
          }
        : s
    );
    const savedLocal = writeDemoList(DEMO_STORAGE_KEYS.SERTIFIKAT_GURU, nextList);
    if (!savedLocal) {
      showToast(
        'error',
        'Penyimpanan browser penuh. Coba unggah berkas sertifikat berukuran lebih kecil.'
      );
      return;
    }
    setSertifikatList(nextList);

    if (!isDemoMode && db) {
      try {
        await updateDoc(doc(db, 'sertifikat_guru', id), {
          ...payload,
          berkas_url:
            payload.berkas_url && payload.berkas_url.length <= 900000 ? payload.berkas_url : null,
          status_verifikasi: updatedStatus,
          updated_at: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Sinkronisasi pembaruan sertifikat ke Firestore dilewati:', err);
      }
    }
    showToast('success', `Data sertifikat "${payload.nama_pelatihan}" berhasil diperbarui.`);
  };

  const handleVerifySertifikat = async (id, { status_verifikasi, catatan_verifikasi }) => {
    if (!canManageCrud) {
      showToast('error', 'Hanya Super Admin resmi yang dapat memverifikasi sertifikat.');
      return;
    }
    const nextList = sertifikatList.map((s) =>
      s.id === id
        ? {
            ...s,
            status_verifikasi,
            catatan_verifikasi,
            verified_by: user?.nama || 'Super Admin',
            verified_at: new Date().toISOString(),
          }
        : s
    );
    writeDemoList(DEMO_STORAGE_KEYS.SERTIFIKAT_GURU, nextList);
    setSertifikatList(nextList);

    if (!isDemoMode && db) {
      try {
        await updateDoc(doc(db, 'sertifikat_guru', id), {
          status_verifikasi,
          catatan_verifikasi,
          verified_by: user?.nama || 'Super Admin',
          verified_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Sinkronisasi verifikasi sertifikat ke Firestore dilewati:', err);
      }
    }
    showToast('success', `Status sertifikat diperbarui menjadi "${status_verifikasi}".`);
  };

  const handleDeleteSertifikat = async (target) => {
    const myNip = String(user?.nip || '').trim().toLowerCase();
    const isOwner =
      myNip &&
      (String(target.nip || '').trim().toLowerCase() === myNip ||
        String(target.created_by_nip || '').trim().toLowerCase() === myNip);

    if (!canManageCrud && !(isOwner && target.status_verifikasi !== 'Terverifikasi')) {
      showToast('error', 'Anda tidak memiliki izin menghapus sertifikat ini.');
      return;
    }
    const nextList = sertifikatList.filter((s) => s.id !== target.id);
    writeDemoList(DEMO_STORAGE_KEYS.SERTIFIKAT_GURU, nextList);
    setSertifikatList(nextList);

    if (!isDemoMode && db) {
      try {
        await deleteDoc(doc(db, 'sertifikat_guru', target.id));
      } catch (err) {
        console.warn('Sinkronisasi hapus sertifikat di Firestore dilewati:', err);
      }
    }
    showToast('success', `Sertifikat "${target.nama_pelatihan}" telah dihapus.`);
  };

  const currentBreadcrumbLabel =
    activeView === 'meja-kepsek'
      ? 'Meja Kepala Sekolah'
      : activeView === 'pengajuan-surat'
      ? 'Pengajuan Surat'
      : activeView === 'sertifikat-guru-tpa'
      ? 'Sertifikat Guru & TPA'
      : activeView === 'disposisi-unit'
      ? isKepalaTU
        ? 'Disposisi Kepala TU'
        : isWaka
        ? `Disposisi ${user?.jabatan || 'Waka'}`
        : 'Disposisi & Penugasan Saya'
      : activeView === 'dashboard'
      ? 'Dashboard'
      : activeView === 'agenda-masuk'
      ? 'Agenda Masuk'
      : activeView === 'agenda-keluar'
      ? 'Agenda Keluar'
      : activeView === 'disposisi'
      ? 'Disposisi'
      : activeView === 'booking-fasilitas'
      ? 'Booking Fasilitas'
      : activeView === 'permohonan-tamu'
      ? 'Layanan Tamu'
      : activeView === 'rekapitulasi'
      ? 'Rekapitulasi Persuratan'
      : activeView === 'data-siswa'
      ? 'Data Siswa Per Tingkat'
      : activeView === 'data-guru'
      ? 'Data Guru'
      : 'Kelola Admin';

  // Helper merender pohon filter unit di bawah Agenda Masuk maupun Agenda Keluar
  const renderUnitFilterTree = (bookView, label, countsMap, totalCount) => (
    <div className="mt-1.5 mb-2.5 pl-2">
      <div className="flex items-center justify-between px-2.5 mb-1.5">
        <span className="text-xs font-medium text-zinc-500">{label}</span>
        {unitFilter !== 'ALL' && (
          <button
            type="button"
            onClick={() => handleOpenBookUnit(bookView, 'ALL')}
            className="text-xs font-medium text-[#CD0B20] hover:underline"
          >
            Reset
          </button>
        )}
      </div>

      <ul className="relative ml-3 pl-3.5 border-l border-zinc-200 space-y-0.5">
        <li>
          <button
            type="button"
            onClick={() => handleOpenBookUnit(bookView, 'ALL')}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
              unitFilter === 'ALL'
                ? 'bg-zinc-100 text-zinc-950 font-semibold'
                : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
            }`}
          >
            <span className="truncate">Semua Unit</span>
            <span className="font-mono text-xs tabular-nums text-zinc-500">
              {totalCount}
            </span>
          </button>
        </li>

        {UNIT_OPTIONS.map((unit) => {
          const [name] = unit.split('/');
          const count = countsMap[unit] || 0;
          const isSelected = unitFilter === unit;
          return (
            <li key={`${bookView}-${unit}`}>
              <button
                type="button"
                onClick={() => handleOpenBookUnit(bookView, unit)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-red-50 text-[#CD0B20] font-semibold'
                    : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                }`}
              >
                <span className="truncate">{name}</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isSelected
                      ? 'text-[#CD0B20]'
                      : count > 0
                      ? 'text-zinc-700'
                      : 'text-zinc-300'
                  }`}
                >
                  {count}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  // Helper class konsisten untuk item navigasi sidebar (nyaman dibaca 14px, target sentuh 40px)
  const navItemClass = (isActive, accent = 'red') =>
    `w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap ${
      isActive
        ? accent === 'indigo'
          ? 'bg-indigo-50 text-indigo-700 font-semibold'
          : 'bg-red-50/90 text-[#CD0B20] font-semibold'
        : accent === 'indigo'
        ? 'text-indigo-700/90 hover:bg-indigo-50/60 hover:text-indigo-800 font-medium'
        : 'text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-950 font-medium'
    }`;

  // Helper badge angka notifikasi real-time untuk surat/disposisi belum ditindaklanjuti
  const renderPendingBadge = (pendingCount, fallbackTotal = null, isActive = false) => {
    if (pendingCount > 0) {
      return (
        <span
          title={`${pendingCount} item menunggu tindak lanjut`}
          className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-[#CD0B20] text-white font-mono text-[11px] font-bold tabular-nums shrink-0"
        >
          {pendingCount > 99 ? '99+' : pendingCount}
        </span>
      );
    }
    if (fallbackTotal !== null && fallbackTotal !== undefined) {
      return (
        <span
          className={`font-mono text-xs tabular-nums ${
            isActive ? 'text-[#CD0B20]' : 'text-zinc-400'
          }`}
        >
          {fallbackTotal}
        </span>
      );
    }
    return null;
  };

  // Sidebar Kiri Lega, Bersih & Nyaman di Mata
  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
        {isKepsek ? (
          /* ================= SIDEBAR KHUSUS KEPALA SEKOLAH ================= */
          <div className="space-y-6">
            <section aria-label="Navigasi Kepala Sekolah" className="space-y-1">
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Meja Pimpinan</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('meja-kepsek')}
                  aria-current={activeView === 'meja-kepsek' ? 'page' : undefined}
                  className={navItemClass(activeView === 'meja-kepsek')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Award className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Meja Kepala Sekolah</span>
                  </span>
                  {renderPendingBadge(pendingKepsekCount, 0, activeView === 'meja-kepsek')}
                </button>

                <div>
                  <button
                    type="button"
                    onClick={() =>
                      handleNavigate(
                        'agenda-masuk',
                        activeView === 'agenda-masuk' ? unitFilter : 'ALL'
                      )
                    }
                    aria-current={activeView === 'agenda-masuk' ? 'page' : undefined}
                    className={navItemClass(activeView === 'agenda-masuk')}
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <Inbox className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">Agenda Masuk</span>
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        activeView === 'agenda-masuk' ? 'text-[#CD0B20]' : 'text-zinc-400'
                      }`}
                    >
                      {stats.totalMasuk}
                    </span>
                  </button>

                  {activeView === 'agenda-masuk' &&
                    renderUnitFilterTree(
                      'agenda-masuk',
                      'Filter Unit',
                      stats.masukUnitCounts,
                      stats.totalMasuk
                    )}
                </div>

                <button
                  type="button"
                  onClick={() => handleNavigate('disposisi')}
                  aria-current={activeView === 'disposisi' ? 'page' : undefined}
                  className={navItemClass(activeView === 'disposisi')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <FileCheck2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Pantau Disposisi</span>
                  </span>
                  {renderPendingBadge(
                    notifBadges.activeDisposisiAll,
                    disposisiList.length,
                    activeView === 'disposisi'
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('rekapitulasi')}
                  aria-current={activeView === 'rekapitulasi' ? 'page' : undefined}
                  className={navItemClass(activeView === 'rekapitulasi')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Layers className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Rekapitulasi Surat</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('booking-fasilitas')}
                  aria-current={activeView === 'booking-fasilitas' ? 'page' : undefined}
                  className={navItemClass(activeView === 'booking-fasilitas')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <CalendarDays className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Booking Fasilitas</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'booking-fasilitas' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {bookingList.length}
                  </span>
                </button>
              </nav>
            </section>

            <section aria-label="Data Master Sekolah" className="pt-4 border-t border-zinc-100 space-y-1">
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Data Sekolah</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('data-siswa')}
                  aria-current={activeView === 'data-siswa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-siswa')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <GraduationCap className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Data Siswa</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'data-siswa' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {totalSiswaCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('data-guru')}
                  aria-current={activeView === 'data-guru' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-guru')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <UserCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Data Guru</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'data-guru' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {dataGuruList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('sertifikat-guru-tpa')}
                  aria-current={activeView === 'sertifikat-guru-tpa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'sertifikat-guru-tpa')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Award className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Sertifikat Guru &amp; TPA</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'sertifikat-guru-tpa' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {sertifikatList.length}
                  </span>
                </button>
              </nav>
            </section>
          </div>
        ) : isWaka ? (
          /* ================= SIDEBAR KHUSUS WAKA (PENERIMA DISPOSISI KS) ================= */
          <div className="space-y-6">
            <section aria-label="Navigasi Wakil Kepala Sekolah" className="space-y-1">
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">
                {user?.jabatan || 'Wakil Kepala Sekolah'}
              </p>

              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('disposisi-unit')}
                  aria-current={activeView === 'disposisi-unit' ? 'page' : undefined}
                  className={navItemClass(activeView === 'disposisi-unit')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <ClipboardCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Disposisi dari KS</span>
                  </span>
                  {renderPendingBadge(activeUnitDisposisiCount, 0, activeView === 'disposisi-unit')}
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('pengajuan-surat')}
                  aria-current={activeView === 'pengajuan-surat' ? 'page' : undefined}
                  className={navItemClass(activeView === 'pengajuan-surat')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <FilePlus2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Pengajuan Surat</span>
                  </span>
                  {renderPendingBadge(myPendingSuratCount, 0, activeView === 'pengajuan-surat')}
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('sertifikat-guru-tpa')}
                  aria-current={activeView === 'sertifikat-guru-tpa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'sertifikat-guru-tpa')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Award className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Sertifikat Guru &amp; TPA</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'sertifikat-guru-tpa' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {mySertifikatCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('booking-fasilitas')}
                  aria-current={activeView === 'booking-fasilitas' ? 'page' : undefined}
                  className={navItemClass(activeView === 'booking-fasilitas')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <CalendarDays className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Booking Fasilitas</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'booking-fasilitas' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {bookingList.length}
                  </span>
                </button>
              </nav>
            </section>

            <section aria-label="Data Master Sekolah" className="pt-4 border-t border-zinc-100 space-y-1">
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Data Sekolah</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('data-siswa')}
                  aria-current={activeView === 'data-siswa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-siswa')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <GraduationCap className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Data Siswa</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'data-siswa' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {totalSiswaCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('data-guru')}
                  aria-current={activeView === 'data-guru' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-guru')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <UserCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Data Guru</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'data-guru' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {dataGuruList.length}
                  </span>
                </button>
              </nav>
            </section>
          </div>
        ) : isStafUnit ? (
          /* ================= SIDEBAR KHUSUS GURU & STAF UNIT ================= */
          <div className="space-y-6">
            <section aria-label="Layanan Guru dan TPA" className="space-y-1">
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Layanan Guru &amp; TPA</p>

              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('pengajuan-surat')}
                  aria-current={activeView === 'pengajuan-surat' ? 'page' : undefined}
                  className={navItemClass(activeView === 'pengajuan-surat')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <FilePlus2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Pengajuan Surat</span>
                  </span>
                  {renderPendingBadge(myPendingSuratCount, 0, activeView === 'pengajuan-surat')}
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('sertifikat-guru-tpa')}
                  aria-current={activeView === 'sertifikat-guru-tpa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'sertifikat-guru-tpa')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Award className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Sertifikat Guru &amp; TPA</span>
                  </span>
                  {renderPendingBadge(
                    notifBadges.myRevisionOrPendingSertifikat,
                    mySertifikatCount,
                    activeView === 'sertifikat-guru-tpa'
                  )}
                </button>
              </nav>
            </section>

            <section aria-label="Ruang Kerja Unit" className="pt-4 border-t border-zinc-100 space-y-1">
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Ruang Kerja Unit</p>

              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('disposisi-unit')}
                  aria-current={activeView === 'disposisi-unit' ? 'page' : undefined}
                  className={navItemClass(activeView === 'disposisi-unit')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <ClipboardCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Disposisi Unit Saya</span>
                  </span>
                  {renderPendingBadge(activeUnitDisposisiCount, 0, activeView === 'disposisi-unit')}
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('rekapitulasi')}
                  aria-current={activeView === 'rekapitulasi' ? 'page' : undefined}
                  className={navItemClass(activeView === 'rekapitulasi')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Layers className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Rekapitulasi Surat</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('booking-fasilitas')}
                  aria-current={activeView === 'booking-fasilitas' ? 'page' : undefined}
                  className={navItemClass(activeView === 'booking-fasilitas')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <CalendarDays className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Booking Fasilitas</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'booking-fasilitas' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {bookingList.length}
                  </span>
                </button>
              </nav>
            </section>
          </div>
        ) : (
          /* ================= SIDEBAR ADMIN TU / SUPER ADMIN ================= */
          <div className="space-y-6">
            <section aria-label="Navigasi Persuratan" className="space-y-1">
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Persuratan</p>

              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('dashboard')}
                  aria-current={activeView === 'dashboard' ? 'page' : undefined}
                  className={navItemClass(activeView === 'dashboard')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <LayoutGrid className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Dashboard</span>
                  </span>
                </button>

                <div>
                  <button
                    type="button"
                    onClick={() =>
                      handleNavigate(
                        'agenda-masuk',
                        activeView === 'agenda-masuk' ? unitFilter : 'ALL'
                      )
                    }
                    aria-current={activeView === 'agenda-masuk' ? 'page' : undefined}
                    className={navItemClass(activeView === 'agenda-masuk')}
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <Inbox className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">Agenda Masuk</span>
                    </span>
                    {renderPendingBadge(
                      notifBadges.pendingSuratMasukAdmin,
                      stats.totalMasuk,
                      activeView === 'agenda-masuk'
                    )}
                  </button>

                  {activeView === 'agenda-masuk' &&
                    renderUnitFilterTree(
                      'agenda-masuk',
                      'Filter Unit',
                      stats.masukUnitCounts,
                      stats.totalMasuk
                    )}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() =>
                      handleNavigate(
                        'agenda-keluar',
                        activeView === 'agenda-keluar' ? unitFilter : 'ALL'
                      )
                    }
                    aria-current={activeView === 'agenda-keluar' ? 'page' : undefined}
                    className={navItemClass(activeView === 'agenda-keluar')}
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <Send className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">Agenda Keluar</span>
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        activeView === 'agenda-keluar' ? 'text-[#CD0B20]' : 'text-zinc-400'
                      }`}
                    >
                      {stats.totalKeluar}
                    </span>
                  </button>

                  {activeView === 'agenda-keluar' &&
                    renderUnitFilterTree(
                      'agenda-keluar',
                      'Filter Unit',
                      stats.keluarUnitCounts,
                      stats.totalKeluar
                    )}
                </div>

                <button
                  type="button"
                  onClick={() => handleNavigate('disposisi')}
                  aria-current={activeView === 'disposisi' ? 'page' : undefined}
                  className={navItemClass(activeView === 'disposisi')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <FileCheck2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Disposisi</span>
                  </span>
                  {renderPendingBadge(
                    notifBadges.activeDisposisiAll,
                    disposisiList.length,
                    activeView === 'disposisi'
                  )}
                </button>

                {isKepalaTU && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('disposisi-unit')}
                    aria-current={activeView === 'disposisi-unit' ? 'page' : undefined}
                    className={navItemClass(activeView === 'disposisi-unit', 'indigo')}
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <ClipboardCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">Disposisi Kepala TU</span>
                    </span>
                    {renderPendingBadge(
                      activeUnitDisposisiCount,
                      0,
                      activeView === 'disposisi-unit'
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleNavigate('booking-fasilitas')}
                  aria-current={activeView === 'booking-fasilitas' ? 'page' : undefined}
                  className={navItemClass(activeView === 'booking-fasilitas')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <CalendarDays className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Booking Fasilitas</span>
                  </span>
                  {renderPendingBadge(
                    notifBadges.waitingBookings,
                    bookingList.length,
                    activeView === 'booking-fasilitas'
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('permohonan-tamu')}
                  aria-current={activeView === 'permohonan-tamu' ? 'page' : undefined}
                  className={navItemClass(activeView === 'permohonan-tamu')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <MessageSquareText className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Layanan Tamu &amp; Guru</span>
                  </span>
                  {renderPendingBadge(
                    pendingGuestCount,
                    guestTickets.length,
                    activeView === 'permohonan-tamu'
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('rekapitulasi')}
                  aria-current={activeView === 'rekapitulasi' ? 'page' : undefined}
                  className={navItemClass(activeView === 'rekapitulasi')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Layers className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Rekapitulasi (4 Kategori)</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'rekapitulasi' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    4
                  </span>
                </button>
              </nav>
            </section>

            <section aria-label="Data Master Sekolah" className="pt-4 border-t border-zinc-100 space-y-1">
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Data Sekolah</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('data-siswa')}
                  aria-current={activeView === 'data-siswa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-siswa')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <GraduationCap className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Data Siswa</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'data-siswa' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {totalSiswaCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('data-guru')}
                  aria-current={activeView === 'data-guru' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-guru')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <UserCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Data Guru</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeView === 'data-guru' ? 'text-[#CD0B20]' : 'text-zinc-400'
                    }`}
                  >
                    {dataGuruList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('sertifikat-guru-tpa')}
                  aria-current={activeView === 'sertifikat-guru-tpa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'sertifikat-guru-tpa')}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Award className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Sertifikat Guru &amp; TPA</span>
                  </span>
                  {renderPendingBadge(
                    notifBadges.pendingSertifikatAll,
                    sertifikatList.length,
                    activeView === 'sertifikat-guru-tpa'
                  )}
                </button>

                {canManageAdmin && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('kelola-admin')}
                    aria-current={activeView === 'kelola-admin' ? 'page' : undefined}
                    className={navItemClass(activeView === 'kelola-admin')}
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <ShieldCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">Kelola Admin</span>
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        activeView === 'kelola-admin' ? 'text-[#CD0B20]' : 'text-zinc-400'
                      }`}
                    >
                      {adminList.length}
                    </span>
                  </button>
                )}
              </nav>
            </section>
          </div>
        )}
      </div>

      {/* Bagian Bawah Sidebar: Bersih & Fokus pada Aksi Akun */}
      <div className="p-3.5 border-t border-zinc-200/80 bg-zinc-50/60 space-y-1.5">
        {isDemoMode && isFirebaseConfigured && canManageAdmin && (
          <button
            type="button"
            onClick={handleUpgradeToCloud}
            className="w-full flex items-center gap-2.5 px-3.5 h-10 text-[13px] font-medium text-zinc-700 hover:text-[#CD0B20] hover:bg-white rounded-xl transition-colors whitespace-nowrap"
          >
            <Cloud className="w-4 h-4 text-[#CD0B20] shrink-0" aria-hidden="true" />
            <span>Sinkronisasi Cloud</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            setChangePasswordOpen(true);
          }}
          className="w-full flex items-center gap-2.5 px-3.5 h-10 text-[13px] font-medium text-zinc-700 hover:text-zinc-950 hover:bg-white rounded-xl transition-colors whitespace-nowrap"
        >
          <KeyRound className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
          <span>Ubah Password</span>
        </button>

        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3.5 h-10 text-[13px] font-medium text-zinc-700 hover:text-[#CD0B20] hover:bg-red-50/70 rounded-xl transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-zinc-900 flex flex-col">
      {/* TOP HEADER BERSIH & LAPANG */}
      <header className="sticky top-0 z-40 h-16 bg-white border-b border-zinc-200/80">
        <div className="h-full px-5 sm:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka navigasi persuratan"
              className="lg:hidden w-10 h-10 rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50 inline-flex items-center justify-center shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleNavigate(defaultHomeView)}
              aria-label="Dashboard Administrasi Persuratan SMK Telkom Purwokerto"
              className="flex items-center shrink-0"
            >
              <img
                src="/logo-smk-telkom.png"
                alt="Logo SMK Telkom Purwokerto"
                className="h-9 w-auto object-contain shrink-0"
              />
            </button>

            <div className="hidden md:block h-5 w-px bg-zinc-200 shrink-0" aria-hidden="true" />

            <p className="hidden md:block text-sm font-semibold text-zinc-900 truncate whitespace-nowrap">
              {currentBreadcrumbLabel}
            </p>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {notifBadges.totalActionRequired > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (isKepsek) handleNavigate('meja-kepsek');
                  else if (isWaka || isStafUnit) handleNavigate('disposisi-unit');
                  else if (pendingGuestCount > 0) handleNavigate('permohonan-tamu');
                  else handleNavigate('disposisi');
                }}
                title={`${notifBadges.totalActionRequired} tindak lanjut tertunda`}
                className="inline-flex items-center gap-2 h-10 px-3 text-xs sm:text-sm font-semibold text-[#CD0B20] bg-red-50 hover:bg-red-100 border border-red-200/80 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">Tindak Lanjut</span>
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#CD0B20] text-white font-mono text-[11px] font-bold tabular-nums">
                  {notifBadges.totalActionRequired}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setTutorialOpen(true)}
              title="Buka Panduan Interaktif & Skrip Video"
              className="hidden sm:inline-flex items-center gap-2 h-10 px-3.5 text-sm font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Panduan</span>
            </button>

            <button
              type="button"
              onClick={onGoToLobby}
              title="Kembali ke Halaman Utama"
              className="hidden sm:inline-flex items-center gap-2 h-10 px-3.5 text-sm font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Beranda</span>
            </button>

            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-full border text-xs font-bold flex items-center justify-center shrink-0 ${
                  isKepsek
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : isWaka
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : isStafUnit
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-red-50 text-[#CD0B20] border-red-200/80'
                }`}
                aria-hidden="true"
              >
                {getUserInitials(user?.nama)}
              </div>
              <div className="hidden sm:block text-left leading-snug">
                <p className="text-sm font-semibold text-zinc-900 whitespace-nowrap">
                  {user?.nama}
                </p>
                <p className="text-xs text-zinc-500 whitespace-nowrap">
                  {user?.jabatan || user?.role || 'Admin TU'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* BODY WORKSPACE: SIDEBAR LEGA 264px + KONTEN PROPORSIONAL */}
      <div className="flex-1 flex min-h-0">
        {/* Sidebar Desktop 264px */}
        <aside
          aria-label="Navigasi Utama Persuratan"
          className="hidden lg:block w-[264px] shrink-0 bg-white border-r border-zinc-200/80 sticky top-16 h-[calc(100vh-4rem)]"
        >
          {renderSidebarContent()}
        </aside>

        {/* Drawer Sidebar Mobile */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-[280px] max-w-[85vw] bg-white h-full shadow-2xl flex flex-col">
              <div className="h-16 px-5 border-b border-zinc-200 flex items-center justify-between gap-2">
                <img
                  src="/logo-smk-telkom.png"
                  alt="Logo SMK Telkom Purwokerto"
                  className="h-8 w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Tutup navigasi"
                  className="w-9 h-9 rounded-xl text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 min-h-0">{renderSidebarContent()}</div>
            </aside>
          </div>
        )}

        {/* Kolom Konten + Footer Minimalis */}
        <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[calc(100vh-4rem)]">
          <main className="w-full max-w-[1320px] mx-auto px-5 sm:px-8 py-6 sm:py-8">
            {activeView === 'meja-kepsek' ? (
              /* ====================================================================
                 VIEW EKSEKUTIF: MEJA KEPALA SEKOLAH (DISPOSISI MULTI-UNIT)
                 ==================================================================== */
              <KepalaSekolahDeskView
                user={user}
                suratMasukList={suratMasukList}
                disposisiList={disposisiList}
                loading={loading}
                onSubmitMultiDisposisi={handleSubmitMultiDisposisi}
                onPreviewAttachment={setPreviewAttachment}
                onPrintDisposisi={handlePrintDisposisi}
              />
            ) : activeView === 'pengajuan-surat' ? (
              /* ====================================================================
                 VIEW GURU: PENGAJUAN SURAT INTERNAL & RIWAYAT
                 ==================================================================== */
              <PengajuanSuratGuruView
                user={user}
                guruList={dataGuruList}
                tickets={guestTickets}
                onSubmitTicket={handleSubmitInternalSurat}
                onPreviewAttachment={setPreviewAttachment}
                onPrintResi={handlePrintResi}
                onOpenPublicPortal={onGoToPublic}
                onOpenSertifikat={() => handleNavigate('sertifikat-guru-tpa')}
              />
            ) : activeView === 'sertifikat-guru-tpa' ? (
              /* ====================================================================
                 VIEW BERSAMA: PENGELOLAAN SERTIFIKAT PELATIHAN GURU & TPA
                 ==================================================================== */
              <SertifikatGuruTpaView
                user={user}
                sertifikatList={sertifikatList}
                guruList={dataGuruList}
                canCrud={canManageCrud}
                isStafUnit={isStafUnit || isWaka}
                onCreateSertifikat={handleCreateSertifikat}
                onUpdateSertifikat={handleUpdateSertifikat}
                onVerifySertifikat={handleVerifySertifikat}
                onDeleteSertifikat={handleDeleteSertifikat}
                onPreviewAttachment={setPreviewAttachment}
                showToast={showToast}
              />
            ) : activeView === 'disposisi-unit' ? (
              /* ====================================================================
                 VIEW WAKA / KEPALA TU & STAF UNIT: PENERIMAAN DISPOSISI & PENUGASAN
                 ==================================================================== */
              <StafUnitInboxView
                user={user}
                disposisiList={disposisiList}
                suratMasukList={suratMasukList}
                guruList={dataGuruList}
                pegawaiList={adminList}
                loading={loading}
                onUpdateDisposisiStatus={handleUpdateDisposisiStatus}
                onAssignDisposisi={handleAssignDisposisi}
                onPreviewAttachment={setPreviewAttachment}
                onPrintDisposisi={handlePrintDisposisi}
              />
            ) : activeView === 'dashboard' ? (
              /* ====================================================================
                 VIEW 1: DASHBOARD UTAMA — LAPANG, TENANG & NYAMAN DI MATA
                 ==================================================================== */
              (() => {
                const isTabMasuk = dashboardBookTab === 'masuk';
                const recentLetters = (isTabMasuk ? suratMasukList : suratKeluarList).slice(0, 5);
                const activeDisposisiCount = disposisiList.filter(
                  (d) => d.status_disposisi !== 'Selesai'
                ).length;
                const approvedBookingCount = bookingList.filter(
                  (b) => b.status_booking === 'Disetujui'
                ).length;
                const unitRows = dashboardUnitFolders.filter((f) => f.id !== 'ALL');
                const maxUnitCount = Math.max(1, ...unitRows.map((u) => u.count));

                const getQuietStatusTextClass = (st) => {
                  if (st === 'Terkirim' || st === 'Selesai') return 'text-emerald-700';
                  if (st === 'Diteruskan ke Kepsek') return 'text-indigo-700';
                  if (st === 'Menunggu TTD' || st === 'Didisposisi') return 'text-amber-700';
                  return 'text-zinc-500';
                };

                return (
                  <div className="space-y-7">
                    {/* Baris Judul & Aksi Utama */}
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div>
                        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
                          Halo, {user?.nama}
                        </h1>
                        <p className="text-sm text-zinc-500 mt-1">
                          {user?.jabatan || user?.role || 'Admin TU'} <span aria-hidden="true">·</span>{' '}
                          Unit {user?.unit || 'Umum/UM'} <span aria-hidden="true">·</span>{' '}
                          {stats.currentMonthLabel}
                        </p>
                      </div>

                      {canManageCrud && (
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenAdd('masuk')}
                            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 rounded-xl transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Agenda Masuk</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenAdd('keluar')}
                            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Agenda Keluar</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Strip KPI 4 Kolom Terpadu (Satu Permukaan Bersih, Tanpa Kartu Bertumpuk) */}
                    <section
                      aria-label="Ringkasan Persuratan"
                      className="bg-white rounded-2xl border border-zinc-200/90 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenBookUnit('agenda-masuk', 'ALL')}
                        className="group p-6 text-left hover:bg-zinc-50/70 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-zinc-500">Agenda Masuk</span>
                          <ArrowRight
                            className="w-4 h-4 text-zinc-300 group-hover:text-[#CD0B20] group-hover:translate-x-0.5 transition-all"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
                          {loading ? '—' : stats.totalMasuk}
                        </p>
                        <p className="text-xs text-zinc-500 mt-2 tabular-nums">
                          {stats.masukBulanIni} surat tercatat bulan ini
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenBookUnit('agenda-keluar', 'ALL')}
                        className="group p-6 text-left hover:bg-zinc-50/70 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-zinc-500">Agenda Keluar</span>
                          <ArrowRight
                            className="w-4 h-4 text-zinc-300 group-hover:text-[#CD0B20] group-hover:translate-x-0.5 transition-all"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
                          {loading ? '—' : stats.totalKeluar}
                        </p>
                        <p className="text-xs text-zinc-500 mt-2 tabular-nums">
                          {stats.keluarBulanIni} surat tercatat bulan ini
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavigate('disposisi')}
                        className="group p-6 text-left hover:bg-zinc-50/70 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-zinc-500">Disposisi Aktif</span>
                          <ArrowRight
                            className="w-4 h-4 text-zinc-300 group-hover:text-[#CD0B20] group-hover:translate-x-0.5 transition-all"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
                          {loading ? '—' : activeDisposisiCount}
                        </p>
                        <p className="text-xs text-zinc-500 mt-2 tabular-nums">
                          dari {disposisiList.length} total lembar disposisi
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavigate('permohonan-tamu')}
                        className="group p-6 text-left hover:bg-zinc-50/70 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-zinc-500">Layanan Tamu</span>
                          <ArrowRight
                            className="w-4 h-4 text-zinc-300 group-hover:text-[#CD0B20] group-hover:translate-x-0.5 transition-all"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
                          {loading ? '—' : pendingGuestCount}
                        </p>
                        <p className="text-xs text-zinc-500 mt-2 tabular-nums">
                          menunggu · {approvedBookingCount} booking disetujui
                        </p>
                      </button>
                    </section>

                    {/* Grid Utama 2 Kolom Seimbang: Aktivitas Terbaru & Distribusi Unit */}
                    <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                      {/* Kolom Kiri (7 col): Daftar Surat Terbaru */}
                      <div className="xl:col-span-7 bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
                        <div className="px-6 py-4 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3.5">
                            <h2 className="font-display text-base font-bold text-zinc-950">
                              Aktivitas Surat Terbaru
                            </h2>

                            <div
                              role="tablist"
                              aria-label="Pilih buku surat terbaru"
                              className="inline-flex items-center p-1 bg-zinc-100 rounded-lg"
                            >
                              <button
                                type="button"
                                role="tab"
                                aria-selected={dashboardBookTab === 'keluar'}
                                onClick={() => setDashboardBookTab('keluar')}
                                className={`px-3 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                                  dashboardBookTab === 'keluar'
                                    ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                                    : 'text-zinc-600 hover:text-zinc-900 font-medium'
                                }`}
                              >
                                Keluar
                              </button>
                              <button
                                type="button"
                                role="tab"
                                aria-selected={dashboardBookTab === 'masuk'}
                                onClick={() => setDashboardBookTab('masuk')}
                                className={`px-3 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                                  dashboardBookTab === 'masuk'
                                    ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                                    : 'text-zinc-600 hover:text-zinc-900 font-medium'
                                }`}
                              >
                                Masuk
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              handleOpenBookUnit(
                                isTabMasuk ? 'agenda-masuk' : 'agenda-keluar',
                                'ALL'
                              )
                            }
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#CD0B20] hover:text-[#A8091A] transition-colors whitespace-nowrap"
                          >
                            <span>Lihat semua</span>
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>

                        {recentLetters.length === 0 ? (
                          <div className="px-6 py-12 text-center space-y-2">
                            <p className="text-sm font-semibold text-zinc-800">
                              Belum ada {isTabMasuk ? 'agenda masuk' : 'agenda keluar'} tercatat
                            </p>
                            <p className="text-xs text-zinc-500">
                              Catat surat pertama Anda menggunakan tombol di kanan atas.
                            </p>
                          </div>
                        ) : (
                          <ul className="divide-y divide-zinc-100">
                            {recentLetters.map((item) => {
                              const pihak = isTabMasuk ? item.asal_surat : item.ditujukan_kepada;
                              const status =
                                item.status_surat || (isTabMasuk ? 'Diterima' : 'Draft');
                              const unitLabel = String(item.unit_pengirim || '').split('/')[0];

                              return (
                                <li key={item.id}>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOpenBookUnit(
                                        isTabMasuk ? 'agenda-masuk' : 'agenda-keluar',
                                        'ALL'
                                      )
                                    }
                                    className="w-full px-6 py-4 text-left hover:bg-zinc-50/80 transition-colors flex items-start justify-between gap-4"
                                  >
                                    <div className="min-w-0 space-y-1">
                                      <p className="text-sm font-semibold text-zinc-900 leading-snug line-clamp-1">
                                        {item.perihal}
                                      </p>
                                      <p className="text-xs text-zinc-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                        <span className="font-mono text-zinc-700">
                                          {item.nomor_surat}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span className="truncate max-w-[220px]">
                                          {pihak || unitLabel}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono tabular-nums text-zinc-400">
                                          {formatTanggalIndo(item.tgl_surat)}
                                        </span>
                                      </p>
                                    </div>
                                    <span
                                      className={`text-xs font-semibold whitespace-nowrap shrink-0 pt-0.5 ${getQuietStatusTextClass(
                                        status
                                      )}`}
                                    >
                                      {status}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}

                        <div className="px-6 py-3.5 bg-zinc-50/70 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                          <span>Nomor otomatis berikutnya</span>
                          <span className="font-mono font-semibold text-zinc-800">
                            {isTabMasuk ? nextAutoNomorMasuk : nextAutoNomorKeluar}
                          </span>
                        </div>
                      </div>

                      {/* Kolom Kanan (5 col): Distribusi Unit & Akses Cepat */}
                      <div className="xl:col-span-5 space-y-6">
                        <div className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
                          <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between gap-3">
                            <h2 className="font-display text-base font-bold text-zinc-950 whitespace-nowrap">
                              Per Unit Kerja
                            </h2>
                            <div className="relative w-44">
                              <Search
                                className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                              />
                              <input
                                type="search"
                                value={dashboardCategorySearch}
                                onChange={(e) => setDashboardCategorySearch(e.target.value)}
                                placeholder="Cari unit..."
                                aria-label="Cari unit kerja"
                                className="w-full h-9 pl-9 pr-3 text-sm bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
                              />
                            </div>
                          </div>

                          {unitRows.length === 0 ? (
                            <div className="px-6 py-8 text-center text-sm text-zinc-500">
                              Unit tidak ditemukan untuk &ldquo;{dashboardCategorySearch}&rdquo;.
                            </div>
                          ) : (
                            <ul className="divide-y divide-zinc-100">
                              {unitRows.map((folder) => {
                                const targetView = isTabMasuk ? 'agenda-masuk' : 'agenda-keluar';
                                const pct = Math.round((folder.count / maxUnitCount) * 100);
                                return (
                                  <li key={folder.id}>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenBookUnit(targetView, folder.id)}
                                      className="group w-full px-6 py-3 flex items-center justify-between gap-4 hover:bg-zinc-50/80 transition-colors text-left"
                                    >
                                      <div className="min-w-0 flex items-baseline gap-2">
                                        <span className="text-sm font-medium text-zinc-800 group-hover:text-zinc-950 truncate">
                                          {folder.name}
                                        </span>
                                        <span className="font-mono text-xs text-zinc-400 shrink-0">
                                          {folder.code}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-3 shrink-0">
                                        <div
                                          className="w-20 h-1.5 rounded-full bg-zinc-100 overflow-hidden hidden sm:block"
                                          aria-hidden="true"
                                        >
                                          <div
                                            className="h-full rounded-full bg-[#CD0B20]/80 transition-all"
                                            style={{ width: `${folder.count > 0 ? Math.max(pct, 10) : 0}%` }}
                                          />
                                        </div>
                                        <span className="font-mono text-sm font-semibold text-zinc-900 tabular-nums w-7 text-right">
                                          {folder.count}
                                        </span>
                                      </div>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>

                        {/* Layanan Operasional Ringkas */}
                        <div className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
                          <div className="px-6 py-4 border-b border-zinc-100">
                            <h2 className="font-display text-base font-bold text-zinc-950">
                              Layanan Lainnya
                            </h2>
                          </div>
                          <div className="divide-y divide-zinc-100">
                            {isKepalaTU && (
                              <button
                                type="button"
                                onClick={() => handleNavigate('disposisi-unit')}
                                className="group w-full px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-indigo-50/40 transition-colors text-left"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-indigo-700">
                                    Disposisi Kepala TU
                                  </p>
                                  <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                                    {activeUnitDisposisiCount} disposisi aktif dari Kepala Sekolah
                                  </p>
                                </div>
                                <ArrowRight className="w-4 h-4 text-indigo-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleNavigate('booking-fasilitas')}
                              className="group w-full px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/80 transition-colors text-left"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-zinc-900">
                                  Booking Fasilitas
                                </p>
                                <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                                  {approvedBookingCount} disetujui ·{' '}
                                  {bookingList.filter((b) => b.status_booking === 'Daftar Tunggu').length}{' '}
                                  daftar tunggu
                                </p>
                              </div>
                              <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#CD0B20] group-hover:translate-x-0.5 transition-all shrink-0" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleNavigate('rekapitulasi')}
                              className="group w-full px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-red-50/40 transition-colors text-left"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#CD0B20]">
                                  Rekapitulasi Persuratan (4 Kategori)
                                </p>
                                <p className="text-xs text-zinc-500 mt-0.5">
                                  Surat Masuk, Keluar, Surat Tugas Karyawan &amp; Surat Umum
                                </p>
                              </div>
                              <ArrowRight className="w-4 h-4 text-[#CD0B20] group-hover:translate-x-0.5 transition-all shrink-0" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleNavigate('sertifikat-guru-tpa')}
                              className="group w-full px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/80 transition-colors text-left"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-zinc-900">
                                  Sertifikat Guru &amp; TPA
                                </p>
                                <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                                  {sertifikatList.length} sertifikat terarsip
                                </p>
                              </div>
                              <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#CD0B20] group-hover:translate-x-0.5 transition-all shrink-0" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </section>
                  </div>
                );
              })()
            ) : activeView === 'rekapitulasi' ? (
              /* ====================================================================
                 VIEW REKAPITULASI PERSURATAN (4 KATEGORI RESMI)
                 ==================================================================== */
              <RekapitulasiView
                suratMasukList={suratMasukList}
                suratKeluarList={suratKeluarList}
                guestTickets={guestTickets}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                onOpenPrintPreview={handleOpenPrintPreview}
                showToast={showToast}
              />
            ) : activeView === 'disposisi' ? (
              /* ====================================================================
                 VIEW 4: DISPOSISI SURAT MASUK
                 ==================================================================== */
              <DisposisiView
                user={user}
                disposisiList={disposisiList}
                suratMasukList={suratMasukList}
                loading={loading}
                prefillSurat={disposisiPrefill}
                onClearPrefill={() => setDisposisiPrefill(null)}
                onCreateDisposisi={handleCreateDisposisi}
                onUpdateDisposisiStatus={handleUpdateDisposisiStatus}
                onDeleteDisposisi={handleDeleteDisposisi}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                onOpenMyDisposisi={() => handleNavigate('disposisi-unit')}
                onPrintDisposisi={handlePrintDisposisi}
                onOpenPrintPreview={handleOpenPrintPreview}
                showToast={showToast}
                canCrud={canManageCrud}
                canApproveDisposisi={canApproveDisposisi}
              />
            ) : activeView === 'booking-fasilitas' ? (
              /* ====================================================================
                 VIEW 5: BOOKING FASILITAS & ANTRIAN JADWAL
                 ==================================================================== */
              <BookingFasilitasView
                bookingList={bookingList}
                loading={loading}
                onCreateBooking={handleCreateBooking}
                onUpdateBookingStatus={handleUpdateBookingStatus}
                onDeleteBooking={handleDeleteBooking}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                showToast={showToast}
                canCrud={canManageCrud}
              />
            ) : activeView === 'permohonan-tamu' ? (
              /* ====================================================================
                 VIEW 6: KOTAK MASUK LAYANAN TAMU / UMUM
                 ==================================================================== */
              <PermohonanTamuAdminView
                tickets={guestTickets}
                loading={loading}
                onUpdateTicket={handleUpdateGuestTicket}
                onConvertToSuratMasuk={handleConvertGuestToSuratMasuk}
                onConvertToSuratKeluar={handleConvertGuestToSuratKeluar}
                onConvertToBooking={handleConvertGuestToBooking}
                onDeleteTicket={handleDeleteGuestTicket}
                onPreviewAttachment={setPreviewAttachment}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                onOpenPublicPortal={onGoToPublic}
                canCrud={canManageCrud}
              />
            ) : activeView === 'data-siswa' ? (
              /* ====================================================================
                 VIEW 6B: DATA SISWA & ROMBONGAN BELAJAR (TP 2026/2027)
                 ==================================================================== */
              <DataSiswaView
                siswaList={dataSiswaList}
                onCreateRombel={handleCreateRombel}
                onUpdateRombel={handleUpdateRombel}
                onDeleteRombel={handleDeleteRombel}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                canCrud={canManageCrud}
                showToast={showToast}
              />
            ) : activeView === 'data-guru' ? (
              /* ====================================================================
                 VIEW 6C: DATA GURU & TENAGA PENDIDIK
                 ==================================================================== */
              <DataGuruView
                guruList={dataGuruList}
                onCreateGuru={handleCreateGuru}
                onUpdateGuru={handleUpdateGuru}
                onDeleteGuru={handleDeleteGuru}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                canCrud={canManageCrud}
                showToast={showToast}
              />
            ) : activeView === 'kelola-admin' ? (
              /* ====================================================================
                 VIEW 7: KELOLA ADMIN & STAF TATA USAHA (KHUSUS SUPER ADMIN RESMI)
                 ==================================================================== */
              canManageAdmin ? (
                <KelolaAdminView
                  admins={adminList}
                  loading={loading}
                  isDemoMode={isDemoMode}
                  currentUser={user}
                  onCreateAdmin={handleCreateAdmin}
                  onUpdateAdmin={handleUpdateAdmin}
                  onToggleActive={handleToggleAdminActive}
                  onDeleteAdmin={handleDeleteAdmin}
                  onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                />
              ) : (
                <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center max-w-lg mx-auto my-8 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-[#CD0B20] mx-auto flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h2 className="font-display text-lg font-bold text-zinc-950">
                    Akses Kelola Admin Terbatas
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-500 leading-relaxed">
                    Menu Kelola Admin &amp; pengaturan CRUD hanya dapat diakses oleh Super Admin resmi
                    yang ditunjuk (Bu Sutri Aniroh, Bu Annisa Nur Rosita, Bu Yuli Opiasari, dan Bu Sri Mulani Widayati).
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNavigate(defaultHomeView)}
                    className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors"
                  >
                    Kembali ke Beranda
                  </button>
                </div>
              )
            ) : (
              /* ====================================================================
                 VIEW 2 & 3: AGENDA MASUK & AGENDA KELUAR — LEGA & MUDAH DIBACA
                 ==================================================================== */
              <div className="space-y-7">
                {/* Baris Judul & Aksi Utama */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                      <button
                        type="button"
                        onClick={() => handleNavigate(defaultHomeView)}
                        className="hover:text-[#CD0B20] transition-colors"
                      >
                        {isKepsek ? 'Meja Kepala Sekolah' : 'Dashboard'}
                      </button>
                      <span aria-hidden="true">/</span>
                      <span className="text-zinc-800 font-medium">
                        {isMasukView ? 'Agenda Masuk' : 'Agenda Keluar'}
                      </span>
                      {unitFilter !== 'ALL' && (
                        <>
                          <span aria-hidden="true">/</span>
                          <span className="text-[#CD0B20] font-medium">{unitFilter}</span>
                        </>
                      )}
                    </div>

                    <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
                      {isMasukView ? 'Agenda Surat Masuk' : 'Agenda Surat Keluar'}
                    </h1>
                    <p className="text-sm text-zinc-500 mt-1">
                      {isMasukView
                        ? 'Registrasi naskah dinas masuk, teruskan ke Kepala Sekolah, export laporan, dan cetak lembar resmi.'
                        : 'Buku agenda keluar dengan penomoran otomatis SMK Telkom Purwokerto, export laporan, dan cetak surat resmi.'}
                    </p>
                  </div>

                  {canManageCrud && (
                    <button
                      type="button"
                      onClick={() => handleOpenAdd(isMasukView ? 'masuk' : 'keluar')}
                      className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
                    >
                      <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {isMasukView ? 'Tambah Agenda Masuk' : 'Tambah Agenda Keluar'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Strip Ringkasan 4 Kolom Identik Dashboard */}
                <section
                  aria-label="Ringkasan Agenda"
                  className="bg-white border border-zinc-200/90 rounded-2xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden"
                >
                  <div className="p-6">
                    <p className="text-sm font-medium text-zinc-500">
                      {isMasukView ? 'Total Agenda Masuk' : 'Total Agenda Keluar'}
                    </p>
                    <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
                      {loading ? '—' : activeBookList.length}
                    </p>
                    <p className="text-xs text-zinc-500 mt-2">Arsip tercatat di sistem</p>
                  </div>

                  <div className="p-6">
                    <p className="text-sm font-medium text-zinc-500">Bulan Ini</p>
                    <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
                      {loading
                        ? '—'
                        : isMasukView
                        ? stats.masukBulanIni
                        : stats.keluarBulanIni}
                    </p>
                    <p className="text-xs text-zinc-500 mt-2 truncate">{stats.currentMonthLabel}</p>
                  </div>

                  <div className="p-6">
                    <p className="text-sm font-medium text-zinc-500">No. Urut Berikutnya</p>
                    <p className="font-mono text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
                      <span className="text-zinc-400 font-normal mr-0.5">#</span>
                      {loading
                        ? '—'
                        : isMasukView
                        ? suggestedNoUrutMasuk
                        : suggestedNoUrutKeluar}
                    </p>
                    <p
                      className="font-mono text-xs text-zinc-500 truncate mt-2"
                      title={isMasukView ? nextAutoNomorMasuk : nextAutoNomorKeluar}
                    >
                      {isMasukView ? nextAutoNomorMasuk : nextAutoNomorKeluar}
                    </p>
                  </div>

                  <div className="p-6">
                    <p className="text-sm font-medium text-zinc-500">
                      {isMasukView ? 'Unit Penerima' : 'Unit Pengirim'}
                    </p>
                    <p className="font-display text-2xl sm:text-[26px] font-bold text-zinc-950 truncate mt-2 leading-tight">
                      {unitFilter === 'ALL' ? 'Semua Unit' : unitFilter.split('/')[0]}
                    </p>
                    <p className="text-xs text-zinc-500 tabular-nums mt-2">
                      {filteredActiveList.length} dari {activeBookList.length} surat ditampilkan
                    </p>
                  </div>
                </section>

                {/* Bar Export Laporan PDF & Excel (CSV) per Bulan / Unit */}
                <ReportExportBar
                  type={isMasukView ? 'masuk' : 'keluar'}
                  records={activeBookList}
                  dateField="tgl_surat"
                  unitField="unit_pengirim"
                  onOpenPrintPreview={handleOpenPrintPreview}
                  onToast={(msg, t) => showToast(t || 'success', msg)}
                />

                {/* Panel Tabel Data Nyaman Dibaca */}
                <section
                  aria-label={isMasukView ? 'Tabel Agenda Masuk' : 'Tabel Agenda Keluar'}
                  className="bg-white border border-zinc-200/90 rounded-2xl overflow-hidden"
                >
                  {/* Toolbar Pencarian & Filter */}
                  <div className="p-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
                      <div className="relative flex-1 min-w-[220px] max-w-sm">
                        <Search
                          className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={
                            isMasukView
                              ? 'Cari nomor, asal surat, atau perihal...'
                              : 'Cari nomor, tujuan, atau perihal...'
                          }
                          aria-label={isMasukView ? 'Cari agenda masuk' : 'Cari agenda keluar'}
                          className="w-full h-10 pl-10 pr-3.5 text-sm bg-zinc-50/70 border border-zinc-200 rounded-xl focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
                        />
                      </div>

                      <div className="relative shrink-0">
                        <select
                          value={unitFilter}
                          onChange={(e) => setUnitFilter(e.target.value)}
                          aria-label={
                            isMasukView ? 'Filter Unit Penerima' : 'Filter Unit Pengirim'
                          }
                          className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none transition-all cursor-pointer"
                        >
                          <option value="ALL">Semua Unit</option>
                          {UNIT_OPTIONS.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="relative shrink-0">
                        <select
                          value={sifatFilter}
                          onChange={(e) => setSifatFilter(e.target.value)}
                          aria-label="Filter Sifat Surat"
                          className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none transition-all cursor-pointer"
                        >
                          <option value="ALL">Semua Sifat</option>
                          {SIFAT_SURAT_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="relative shrink-0">
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          aria-label="Filter Status Surat"
                          className="appearance-none h-10 pl-3.5 pr-9 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none transition-all cursor-pointer"
                        >
                          <option value="ALL">Semua Status</option>
                          {activeStatusOptions.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    {hasActiveFilter && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setUnitFilter('ALL');
                          setSifatFilter('ALL');
                          setStatusFilter('ALL');
                        }}
                        className="text-sm font-semibold text-[#CD0B20] hover:text-[#A8091A] whitespace-nowrap"
                      >
                        Reset filter
                      </button>
                    )}
                  </div>

                  {/* Tabel Data Lega */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-50/80 border-b border-zinc-200/80 text-xs font-semibold text-zinc-500">
                          <th className="py-3.5 px-4 whitespace-nowrap">No.</th>
                          <th className="py-3.5 px-4 whitespace-nowrap">Tanggal</th>
                          <th className="py-3.5 px-4 whitespace-nowrap">Nomor &amp; Unit</th>
                          <th className="py-3.5 px-4 whitespace-nowrap">
                            {isMasukView ? 'Asal Surat' : 'Tujuan'}
                          </th>
                          <th className="py-3.5 px-4 whitespace-nowrap">Perihal</th>
                          <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                          <th className="py-3.5 px-4 whitespace-nowrap text-right">Aksi</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-zinc-100 text-sm text-zinc-800">
                        {loading ? (
                          Array.from({ length: 4 }).map((_, idx) => (
                            <tr key={`skeleton-${idx}`} className="animate-pulse">
                              <td className="py-4 px-4"><div className="h-4 w-10 bg-zinc-200 rounded" /></td>
                              <td className="py-4 px-4"><div className="h-4 w-24 bg-zinc-200 rounded" /></td>
                              <td className="py-4 px-4"><div className="h-4 w-44 bg-zinc-200 rounded" /></td>
                              <td className="py-4 px-4"><div className="h-4 w-36 bg-zinc-200 rounded" /></td>
                              <td className="py-4 px-4"><div className="h-4 w-52 bg-zinc-200 rounded" /></td>
                              <td className="py-4 px-4"><div className="h-6 w-20 bg-zinc-200 rounded" /></td>
                              <td className="py-4 px-4"><div className="h-7 w-16 bg-zinc-200 rounded ml-auto" /></td>
                            </tr>
                          ))
                        ) : filteredActiveList.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-14 px-6">
                              <div className="max-w-md mx-auto text-center space-y-4">
                                <div className="space-y-1.5">
                                  <p className="font-display text-lg font-bold text-zinc-900">
                                    {activeBookList.length === 0
                                      ? isMasukView
                                        ? 'Buku Agenda Masuk Masih Kosong'
                                        : 'Buku Agenda Keluar Masih Kosong'
                                      : 'Tidak Ada Agenda yang Sesuai Filter'}
                                  </p>
                                  <p className="text-sm text-zinc-500 leading-relaxed">
                                    {activeBookList.length === 0
                                      ? isMasukView
                                        ? 'Catat surat masuk pertama lengkap dengan asal surat dan unit penerima.'
                                        : 'Catat surat keluar pertama Anda—nomor urut & nomor surat dibuat otomatis.'
                                      : 'Ubah kata kunci pencarian atau reset filter untuk menampilkan data.'}
                                  </p>
                                </div>

                                <div>
                                  {activeBookList.length === 0 ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleOpenAdd(isMasukView ? 'masuk' : 'keluar')
                                      }
                                      className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors"
                                    >
                                      <Plus className="w-4 h-4" aria-hidden="true" />
                                      <span>
                                        {isMasukView
                                          ? 'Catat Agenda Masuk Pertama'
                                          : 'Catat Agenda Keluar Pertama'}
                                      </span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSearchQuery('');
                                        setUnitFilter('ALL');
                                        setSifatFilter('ALL');
                                        setStatusFilter('ALL');
                                      }}
                                      className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
                                    >
                                      Reset Pencarian &amp; Filter
                                    </button>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          filteredActiveList.map((surat) => {
                            const isCopied = copiedId === surat.id;
                            const [unitName] = String(surat.unit_pengirim || '-').split('/');
                            const pihakText = isMasukView
                              ? surat.asal_surat
                              : surat.ditujukan_kepada;
                            const sifat = surat.sifat_surat || 'Biasa';
                            const status =
                              surat.status_surat || (isMasukView ? 'Diterima' : 'Draft');

                            return (
                              <tr
                                key={surat.id}
                                className="hover:bg-zinc-50/80 transition-colors align-top group"
                              >
                                <td className="py-4 px-4 font-mono text-sm font-semibold text-zinc-900 tabular-nums whitespace-nowrap">
                                  #{surat.no_urut}
                                </td>
                                <td className="py-4 px-4 font-mono text-xs text-zinc-500 tabular-nums whitespace-nowrap pt-4.5">
                                  {formatTanggalIndo(surat.tgl_surat)}
                                </td>
                                <td className="py-4 px-4">
                                  <div className="space-y-1">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyNomor(surat)}
                                      title="Klik untuk menyalin nomor surat"
                                      className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-zinc-900 hover:text-[#CD0B20] transition-colors whitespace-nowrap"
                                    >
                                      <span>{surat.nomor_surat}</span>
                                      {isCopied ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5 text-zinc-300 group-hover:text-zinc-500 shrink-0" />
                                      )}
                                    </button>
                                    <p className="text-xs text-zinc-500 flex items-center gap-1.5 whitespace-nowrap">
                                      <span>{unitName}</span>
                                      <span aria-hidden="true">·</span>
                                      <span
                                        className={
                                          sifat === 'Segera' || sifat === 'Rahasia'
                                            ? 'text-[#CD0B20] font-semibold'
                                            : sifat === 'Penting'
                                            ? 'text-amber-700 font-medium'
                                            : 'text-zinc-400'
                                        }
                                      >
                                        {sifat}
                                      </span>
                                    </p>
                                  </div>
                                </td>
                                <td className="py-4 px-4 text-sm text-zinc-800 max-w-[220px] leading-snug">
                                  <p className="font-medium text-zinc-900">{pihakText || '-'}</p>
                                  {isMasukView && (
                                    <p className="text-[11px] font-semibold text-[#CD0B20] mt-1">
                                      Ditujukan: {surat.ditujukan_kepada_utama || 'Kepala Sekolah & Super Admin'}
                                    </p>
                                  )}
                                </td>
                                <td className="py-4 px-4 text-sm text-zinc-700 max-w-[280px] leading-snug">
                                  <p>{surat.perihal}</p>
                                  {(surat.lampiran && surat.lampiran !== '-') || surat.berkas_url ? (
                                    <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs">
                                      {surat.lampiran && surat.lampiran !== '-' && (
                                        <span className="text-zinc-400">
                                          Lamp: {surat.lampiran}
                                        </span>
                                      )}
                                      {surat.berkas_url && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPreviewAttachment({
                                              url: surat.berkas_url,
                                              name: surat.berkas_nama || 'Scan Surat',
                                              type: surat.berkas_tipe || '',
                                              nomorSurat: surat.nomor_surat,
                                            })
                                          }
                                          className="inline-flex items-center gap-1 font-semibold text-[#CD0B20] hover:underline"
                                        >
                                          <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>Lihat Scan</span>
                                        </button>
                                      )}
                                    </div>
                                  ) : null}
                                </td>
                                <td className="py-4 px-4 whitespace-nowrap">
                                  {canManageCrud ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleQuickCycleStatus(
                                          isMasukView ? 'masuk' : 'keluar',
                                          surat
                                        )
                                      }
                                      title="Klik untuk memperbarui status surat"
                                      className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${getStatusSuratBadgeClass(
                                        status
                                      )}`}
                                    >
                                      {status}
                                    </button>
                                  ) : (
                                    <span className="text-xs font-semibold text-zinc-700">
                                      {status}
                                    </span>
                                  )}
                                </td>
                                <td className="py-4 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                                    {isMasukView && canManageCrud && status === 'Diterima' && (
                                      <button
                                        type="button"
                                        onClick={() => handleForwardToKepsek(surat)}
                                        title="Teruskan ke Kepala Sekolah untuk didisposisikan"
                                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-colors whitespace-nowrap shrink-0"
                                      >
                                        <SendHorizontal className="w-3.5 h-3.5 shrink-0" />
                                        <span>Ke Kepsek</span>
                                      </button>
                                    )}
                                    {isMasukView && isKepsek && status === 'Diteruskan ke Kepsek' && (
                                      <button
                                        type="button"
                                        onClick={() => handleNavigate('meja-kepsek')}
                                        title="Buka di Meja Kepala Sekolah untuk beri disposisi"
                                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold bg-red-50 text-[#CD0B20] border border-red-200 hover:bg-[#CD0B20] hover:text-white transition-colors whitespace-nowrap shrink-0"
                                      >
                                        <Award className="w-3.5 h-3.5 shrink-0" />
                                        <span>Beri Arahan</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handlePrintSurat(isMasukView ? 'masuk' : 'keluar', surat)
                                      }
                                      aria-label={`Cetak surat ${surat.nomor_surat}`}
                                      title="Cetak Surat Siap Print (Kop Sekolah, TTD & QR)"
                                      className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors shrink-0"
                                    >
                                      <Printer className="w-4 h-4" />
                                    </button>
                                    {surat.berkas_url && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPreviewAttachment({
                                            url: surat.berkas_url,
                                            name: surat.berkas_nama || 'Scan Surat',
                                            type: surat.berkas_tipe || '',
                                            nomorSurat: surat.nomor_surat,
                                          })
                                        }
                                        aria-label={`Lihat scan ${surat.nomor_surat}`}
                                        title="Pratinjau Scan Berkas"
                                        className="w-8 h-8 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors shrink-0"
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                    )}
                                    {isMasukView && canApproveDisposisi && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenDisposisiFromSurat(surat)}
                                        aria-label={`ACC & Disposisi surat ${surat.nomor_surat}`}
                                        title="ACC & Buat Disposisi (Kepala Sekolah)"
                                        className="w-8 h-8 rounded-lg text-zinc-500 hover:text-amber-700 hover:bg-amber-50 inline-flex items-center justify-center transition-colors shrink-0"
                                      >
                                        <FileCheck2 className="w-4 h-4" />
                                      </button>
                                    )}
                                    {canManageCrud && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleOpenEdit(isMasukView ? 'masuk' : 'keluar', surat)
                                          }
                                          aria-label={`Edit agenda ${surat.nomor_surat}`}
                                          title="Edit Agenda"
                                          className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors shrink-0"
                                        >
                                          <Pencil className="w-4 h-4" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setDeleteTarget({
                                              mode: isMasukView ? 'masuk' : 'keluar',
                                              item: surat,
                                            })
                                          }
                                          aria-label={`Hapus agenda ${surat.nomor_surat}`}
                                          title="Hapus Agenda"
                                          className="w-8 h-8 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors shrink-0"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Baris Ringkasan Bawah Tabel */}
                  <div className="px-5 py-3 bg-zinc-50/70 border-t border-zinc-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                    <span className="tabular-nums">
                      Menampilkan <strong className="text-zinc-800">{filteredActiveList.length}</strong> dari{' '}
                      <strong className="text-zinc-800">{activeBookList.length}</strong>{' '}
                      {isMasukView ? 'agenda masuk' : 'agenda keluar'}
                    </span>
                    <span className="font-mono text-zinc-500">
                      NIP {user?.nip} · {user?.unit}
                    </span>
                  </div>
                </section>
              </div>
            )}
          </main>

          {/* FOOTER MINIMALIS & TENANG */}
          <footer className="border-t border-zinc-200/70 px-5 sm:px-8 py-4">
            <div className="max-w-[1320px] mx-auto pr-14 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span>© 2026 SMK Telkom Purwokerto · Tata Usaha Persuratan</span>
              <span>Jl. DI Panjaitan No. 128, Purwokerto</span>
            </div>
          </footer>
        </div>
      </div>

      {/* Modal Tambah / Edit (Agenda Keluar & Agenda Masuk) */}
      <SuratModal
        isOpen={modalOpen}
        onClose={() => {
          if (!isSubmitting) {
            setModalOpen(false);
            setEditingSurat(null);
          }
        }}
        onSubmit={handleSaveSurat}
        initialData={editingSurat}
        suggestedNoUrut={
          modalMode === 'masuk' ? suggestedNoUrutMasuk : suggestedNoUrutKeluar
        }
        existingList={modalMode === 'masuk' ? suratMasukList : suratKeluarList}
        isSubmitting={isSubmitting}
        mode={modalMode}
        defaultUnit={unitFilter !== 'ALL' ? unitFilter : UNIT_OPTIONS[0]}
      />

      {/* Modal Pratinjau Scan / Lampiran Berkas Surat */}
      <AttachmentPreviewModal
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          onClick={() => {
            if (!isDeleting) setDeleteTarget(null);
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1 w-full bg-[#CD0B20]" aria-hidden="true" />
            <div className="p-6 space-y-5">
              <div className="space-y-2">
                <h3
                  id="delete-modal-title"
                  className="font-display text-base font-bold text-zinc-900"
                >
                  Hapus {deleteTarget.mode === 'masuk' ? 'Agenda Masuk' : 'Agenda Keluar'}?
                </h3>
                <p className="text-sm text-zinc-600 leading-relaxed">
                  Anda akan menghapus data bernomor{' '}
                  <span className="font-mono font-semibold text-zinc-900">
                    {deleteTarget.item.nomor_surat}
                  </span>
                  . Tindakan ini bersifat permanen dan tidak dapat dibatalkan.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Menghapus...</span>
                    </>
                  ) : (
                    <span>Ya, Hapus</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ubah Password (Tersedia untuk Admin, Kepala Sekolah, dan Staf Unit) */}
      <ChangePasswordModal
        isOpen={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        user={user}
        onChangePassword={handleSelfChangePassword}
      />

      {/* Modal Pratinjau Cetak Resmi (Surat, Lembar Disposisi, Laporan PDF, Bukti Resi) */}
      <PrintPreviewModal
        open={printPreview.open}
        title={printPreview.title}
        subtitle={printPreview.subtitle}
        html={printPreview.html}
        onClose={() => setPrintPreview((prev) => ({ ...prev, open: false }))}
      />

      {/* Modal Panduan Interaktif & Skrip Video */}
      <TutorialVideoModal
        isOpen={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
      />

      {/* Notifikasi Toast (Posisi kiri bawah agar tidak bertabrakan dengan Asisten AI) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] bg-white text-zinc-900 rounded-xl border border-zinc-200 shadow-lg px-4 py-3.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                toast.type === 'success' ? 'bg-emerald-500' : 'bg-[#CD0B20]'
              }`}
              aria-hidden="true"
            />
            <p className="text-sm leading-snug text-zinc-800 font-medium">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="text-zinc-400 hover:text-zinc-700 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
