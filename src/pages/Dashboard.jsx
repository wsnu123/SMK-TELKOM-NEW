import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Home, Inbox, Loader2, LogOut, Menu, MessageSquareText, Play, Plus, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ensureUniqueSequentialSurat,
  formatPejabatPenerimaLabel,
  generateAutoNomorBooking,
  generateAutoNomorSurat,
  generateAutoNomorSuratMasuk,
  generateResiCode,
  getDefaultForwardStatusForSurat,
  getDisposisiUnitsForUser,
  isAuthorizedCrudAdmin,
  isDisposisiReceiver,
  isKepalaTuAccount,
  isPustakawanAccount,
  isWakaAccount,
  STATUS_KELUAR_OPTIONS,
  STATUS_MASUK_OPTIONS,
  UNIT_OPTIONS,
} from '../firebase';
import {
  bootstrapServerData,
  bulkUpsertSyaratKelulusan,
  createCollectionItem,
  deleteCollectionItem,
  fetchCollection,
  replaceCollectionItems,
  subscribeServerSyncEvents,
  updateCollectionItem,
} from '../services/apiClient';
import DashboardSidebar from '../components/DashboardSidebar';
import DashboardOverview from '../components/DashboardOverview';
import MobileBottomNav from '../components/MobileBottomNav';
import { timesOverlap } from '../components/BookingFasilitasView';
import { computeRoleNotificationBadges } from '../utils/notificationBadges';
import {
  buildBuktiResiPrintHtml,
  buildLembarDisposisiPrintHtml,
  buildSuratResmiPrintHtml,
  generateQrSvg,
} from '../utils/exportAndPrint';
import { buildPerjanjianKerjaPrintHtml } from '../utils/perjanjianKerjaPrint';

const SuratKeluarPengajuanView = lazy(() => import('../components/SuratKeluarPengajuanView'));
const PermohonanTamuAdminView = lazy(() => import('../components/PermohonanTamuAdminView'));
const SuratModal = lazy(() => import('../components/SuratModal'));
const AgendaSuratView = lazy(() => import('../components/AgendaSuratView'));
const AttachmentPreviewModal = lazy(() => import('../components/AttachmentPreviewModal'));
const ChangePasswordModal = lazy(() => import('../components/ChangePasswordModal'));
const PrintPreviewModal = lazy(() => import('../components/PrintPreviewModal'));
const TutorialVideoModal = lazy(() => import('../components/TutorialVideoModal'));
const DisposisiView = lazy(() => import('../components/DisposisiView'));
const KelolaAdminView = lazy(() => import('../components/KelolaAdminView'));
const KepalaSekolahDeskView = lazy(() => import('../components/KepalaSekolahDeskView'));
const StafUnitInboxView = lazy(() => import('../components/StafUnitInboxView'));
const DataSiswaView = lazy(() => import('../components/DataSiswaView'));
const DataGuruView = lazy(() => import('../components/DataGuruView'));
const PengajuanSuratGuruView = lazy(() => import('../components/PengajuanSuratGuruView'));
const PengantarLombaView = lazy(() => import('../components/PengantarLombaView'));
const DispenSiswaView = lazy(() => import('../components/DispenSiswaView'));
const SertifikatGuruTpaView = lazy(() => import('../components/SertifikatGuruTpaView'));
const RekapitulasiView = lazy(() => import('../components/RekapitulasiView'));
const KelolaSyaratKelulusanPanel = lazy(() => import('../components/KelolaSyaratKelulusanPanel'));
const PerjanjianKerjaView = lazy(() => import('../components/PerjanjianKerjaView'));

const SWR_DYNAMIC_KEYS = [
  'surat_keluar',
  'surat_masuk',
  'disposisi',
  'booking_fasilitas',
  'permohonan_tamu',
  'pengantar_lomba',
  'dispen_siswa',
  'sertifikat_guru',
  'rekap_arsip',
  'syarat_kelulusan',
  'perjanjian_kerja',
  'data_siswa',
  'data_guru',
  'pegawai',
];

function listFingerprint(list) {
  if (!Array.isArray(list)) return '';
  const len = list.length;
  if (len === 0) return '0';
  let acc = `${len}`;
  for (let i = 0; i < len; i += 1) {
    const r = list[i];
    if (!r) continue;
    acc += `|${r.id ?? r.kode_tiket ?? i}:${r.updated_at ?? r.created_at ?? ''}:${r.status_surat ?? r.status ?? r.nip ?? ''}:${r.aktif ?? ''}`;
  }
  return acc;
}

function updateListIfChanged(setter, nextList) {
  setter((prev) => {
    if (prev === nextList) return prev;
    if (Array.isArray(prev) && Array.isArray(nextList) && prev.length === nextList.length) {
      if (listFingerprint(prev) === listFingerprint(nextList)) {
        return prev;
      }
    }
    return nextList;
  });
}

function DashboardViewFallback() {
  return (
    <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-zinc-500">
      <Loader2 className="w-6 h-6 animate-spin text-[#CD0B20]" aria-hidden="true" />
      <p className="text-xs font-medium">Memuat tampilan...</p>
    </div>
  );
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
    const dateCompare = String(a.tgl_pemakaian || a.tgl_booking || '').localeCompare(
      String(b.tgl_pemakaian || b.tgl_booking || '')
    );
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
    case 'Diteruskan ke POH KS':
    case 'Diteruskan ke Waka':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100';
    case 'Menunggu TTD':
    case 'Didisposisi':
      return 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100';
    default:
      return 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200/80';
  }
}

function findWaitingListPromotionCandidate(remainingList, freedBooking) {
  const freedStatus = freedBooking?.status_booking || freedBooking?.status;
  const freedDate = freedBooking?.tgl_pemakaian || freedBooking?.tgl_booking;
  if (!freedBooking || freedStatus !== 'Disetujui') return null;

  const activeApprovedSameSlot = remainingList.filter(
    (b) =>
      (b.status_booking || b.status) === 'Disetujui' &&
      b.fasilitas === freedBooking.fasilitas &&
      (b.tgl_pemakaian || b.tgl_booking) === freedDate
  );

  const waitingCandidates = remainingList
    .filter(
      (b) =>
        (b.status_booking || b.status) === 'Daftar Tunggu' &&
        b.fasilitas === freedBooking.fasilitas &&
        (b.tgl_pemakaian || b.tgl_booking) === freedDate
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
  return `${day} ${bulan[Number(month) - 1] || month} ${year}`;
}

function getUserInitials(name) {
  if (!name) return 'TU';
  const cleaned = String(name)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-zA-Z\s]/g, ' ')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/**
 * @param {{
 *   urlView?: string | null;
 *   onUrlViewChange?: (nextView: string, opts?: { replace?: boolean }) => void;
 *   onGoToLobby?: () => void;
 *   onGoToPublic?: () => void;
 * }} props
 */
export default function Dashboard({
  urlView = null,
  onUrlViewChange,
  onGoToLobby,
  onGoToPublic,
}) {
  const { user, changePassword, logout } = useAuth();

  const isKepsek = user?.role === 'Kepala Sekolah';
  const isWaka = isWakaAccount(user);
  const isKepalaTU = isKepalaTuAccount(user);
  const isPustakawan = isPustakawanAccount(user);
  const isReceiver = isDisposisiReceiver(user);
  const isStafUnit = user?.role === 'Staf Unit' && !isWaka && !isPustakawan;
  const isAdminTU = !isKepsek && !isStafUnit && !isWaka && !isPustakawan;
  const canApproveDisposisi = isKepsek || isWaka || isKepalaTU;
  const canManageCrud =
    !isKepsek && !isStafUnit && !isWaka && !isPustakawan && isAuthorizedCrudAdmin(user);
  const canManagePerpustakaan = canManageCrud || isPustakawan;
  const canCreateSurat = canManageCrud || isStafUnit || isWaka || isPustakawan;
  const canEditSurat = (surat) =>
    canManageCrud || (Boolean(user?.nip) && surat?.created_by === user.nip);
  const canManageAdmin = canManageCrud;

  const defaultHomeView = isKepsek
    ? 'meja-kepsek'
    : isPustakawan
    ? 'tagihan-perpustakaan'
    : isWaka
    ? 'disposisi-unit'
    : isStafUnit
    ? 'agenda-keluar'
    : 'dashboard';

  const KEPSEK_ALLOWED_VIEWS = useMemo(
    () => ['meja-kepsek', 'disposisi', 'data-siswa', 'data-guru'],
    []
  );

  const sanitizeViewForRole = useCallback(
    (candidate) => {
      if (!candidate) return defaultHomeView;
      if (candidate === 'booking-fasilitas') return defaultHomeView;
      if (candidate === 'kelola-admin' && !canManageAdmin) return defaultHomeView;
      if (candidate === 'meja-kepsek' && !isKepsek) return defaultHomeView;
      if (candidate === 'tagihan-perpustakaan' && !isPustakawan) return defaultHomeView;
      if (candidate === 'kelola-tagihan' && !canManageCrud) return defaultHomeView;
      if (candidate === 'perjanjian-kerja' && !canManageCrud) return defaultHomeView;
      if (candidate === 'disposisi' && !isKepsek && !isWaka) {
        return isKepalaTU ? 'disposisi-unit' : defaultHomeView;
      }
      if (candidate === 'disposisi-unit' && !isWaka && !isKepalaTU && !isStafUnit) {
        return defaultHomeView;
      }
      if (candidate === 'permohonan-tamu') return canManageCrud ? 'permintaan-surat' : defaultHomeView;
      if (candidate === 'permintaan-surat' && !canManageCrud) return defaultHomeView;
      if (isKepsek && !KEPSEK_ALLOWED_VIEWS.includes(candidate)) return 'meja-kepsek';
      if (
        isPustakawan &&
        (candidate === 'agenda-masuk' || candidate === 'rekapitulasi' || candidate === 'dashboard')
      ) {
        return 'tagihan-perpustakaan';
      }
      if (isStafUnit && (candidate === 'agenda-masuk' || candidate === 'rekapitulasi')) return 'agenda-keluar';
      return candidate;
    },
    [
      defaultHomeView,
      canManageAdmin,
      canManageCrud,
      isKepsek,
      isPustakawan,
      isWaka,
      isKepalaTU,
      isStafUnit,
      KEPSEK_ALLOWED_VIEWS,
    ]
  );

  const resolvedInitialView = sanitizeViewForRole(urlView);

  const [activeView, setActiveView] = useState(resolvedInitialView);
  const [suratMasukTab, setSuratMasukTab] = useState('tamu');
  const [dashboardBookTab, setDashboardBookTab] = useState('keluar');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  // Sinkronkan perubahan URL (tombol Back/Forward browser) ke activeView
  useEffect(() => {
    if (urlView === 'permohonan-tamu' && canManageCrud) {
      setSuratMasukTab('tamu');
    }
    const nextView = sanitizeViewForRole(urlView);
    setActiveView(nextView);
    if ((!urlView || nextView !== urlView) && onUrlViewChange) {
      onUrlViewChange(nextView, { replace: true });
    }
  }, [urlView, canManageCrud, sanitizeViewForRole, onUrlViewChange]);

  // Koleksi data bersama (tersinkron lintas perangkat melalui server REST + SSE)
  const [suratKeluarList, setSuratKeluarList] = useState([]);
  const [suratMasukList, setSuratMasukList] = useState([]);
  const [disposisiList, setDisposisiList] = useState([]);
  const [bookingList, setBookingList] = useState([]);
  const [guestTickets, setGuestTickets] = useState([]);
  const [adminList, setAdminList] = useState([]);
  const [dataSiswaList, setDataSiswaList] = useState([]);
  const [dataSiswaIndividuList, setDataSiswaIndividuList] = useState([]);
  const [dataGuruList, setDataGuruList] = useState([]);
  const [sertifikatList, setSertifikatList] = useState([]);
  const [pengantarLombaList, setPengantarLombaList] = useState([]);
  const [dispenSiswaList, setDispenSiswaList] = useState([]);
  const [rekapArsipList, setRekapArsipList] = useState([]);
  const [syaratKelulusanList, setSyaratKelulusanList] = useState([]);
  const [perjanjianKerjaList, setPerjanjianKerjaList] = useState([]);
  const [rekapLoaded, setRekapLoaded] = useState(false);
  const [loading, setLoading] = useState(true);

  // Pencarian & Filter
  const [dashboardCategorySearch, setDashboardCategorySearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [sifatFilter, setSifatFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [copiedId, setCopiedId] = useState(null);

  // Modal & Pratinjau
  const [previewAttachment, setPreviewAttachment] = useState(null);
  const [disposisiPrefill, setDisposisiPrefill] = useState(null);
  const [printPreview, setPrintPreview] = useState({
    open: false,
    title: '',
    subtitle: '',
    html: '',
  });
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('keluar');
  const [modalMasukCategory, setModalMasukCategory] = useState('kepsek');
  const [editingSurat, setEditingSurat] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const lastDynamicSyncRef = useRef(0);
  const lastDirectorySyncRef = useRef(0);
  const syncInFlightRef = useRef(false);
  const mutationEpochRef = useRef(0);
  const pendingDeletesRef = useRef(new Map());
  const [storageWarning, setStorageWarning] = useState(null);

  const markPendingDelete = useCallback((colName, targetId) => {
    mutationEpochRef.current += 1;
    lastDynamicSyncRef.current = Date.now();
    const idStr = String(targetId || '').trim();
    if (!colName || !idStr) return;
    let colMap = pendingDeletesRef.current.get(colName);
    if (!colMap) {
      colMap = new Map();
      pendingDeletesRef.current.set(colName, colMap);
    }
    colMap.set(idStr, Date.now() + 20000);
  }, []);

  const clearPendingDelete = useCallback((colName, targetId) => {
    const colMap = pendingDeletesRef.current.get(colName);
    if (!colMap) return;
    colMap.delete(String(targetId || '').trim());
  }, []);

  const filterOutPendingDeletes = useCallback((colName, rows) => {
    const colMap = pendingDeletesRef.current.get(colName);
    if (!colMap || colMap.size === 0) return rows;
    const now = Date.now();
    for (const [key, expiresAt] of colMap.entries()) {
      if (expiresAt <= now) colMap.delete(key);
    }
    if (colMap.size === 0) return rows;
    return rows.filter((item) => {
      const id = String(item?.id || '').trim();
      const rekapId = String(item?.rekap_id || '').trim();
      const kodeTiket = String(item?.kode_tiket || '').trim();
      return !colMap.has(id) && (!rekapId || !colMap.has(rekapId)) && (!kodeTiket || !colMap.has(kodeTiket));
    });
  }, []);

  const applyCollectionRows = useCallback(
    (colName, rows) => {
      const rawRows = Array.isArray(rows) ? rows : [];
      const safeRows = filterOutPendingDeletes(colName, rawRows);
      switch (colName) {
        case 'surat_keluar':
          updateListIfChanged(setSuratKeluarList, sortSuratList(safeRows));
          break;
        case 'surat_masuk':
          updateListIfChanged(setSuratMasukList, sortSuratList(safeRows));
          break;
        case 'disposisi':
          updateListIfChanged(setDisposisiList, sortDisposisiList(safeRows));
          break;
        case 'booking_fasilitas':
          updateListIfChanged(setBookingList, sortBookingList(safeRows));
          break;
        case 'permohonan_tamu':
          updateListIfChanged(
            setGuestTickets,
            [...safeRows].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a))
          );
          break;
        case 'sertifikat_guru':
          updateListIfChanged(
            setSertifikatList,
            [...safeRows].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a))
          );
          break;
        case 'pengantar_lomba':
          updateListIfChanged(
            setPengantarLombaList,
            [...safeRows].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a))
          );
          break;
        case 'dispen_siswa':
          updateListIfChanged(
            setDispenSiswaList,
            [...safeRows].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a))
          );
          break;
        case 'data_siswa':
          updateListIfChanged(setDataSiswaList, safeRows);
          break;
        case 'data_siswa_individu':
          updateListIfChanged(setDataSiswaIndividuList, safeRows);
          break;
        case 'data_guru':
          updateListIfChanged(setDataGuruList, safeRows);
          break;
        case 'pegawai':
          updateListIfChanged(setAdminList, safeRows);
          break;
        case 'rekap_arsip':
          updateListIfChanged(setRekapArsipList, safeRows);
          setRekapLoaded(true);
          break;
        case 'syarat_kelulusan':
          updateListIfChanged(setSyaratKelulusanList, safeRows);
          try {
            window.localStorage.setItem('smktelkom_syarat_kelulusan_v1', JSON.stringify(safeRows));
          } catch {
            // ignore storage errors
          }
          break;
        case 'perjanjian_kerja':
          updateListIfChanged(setPerjanjianKerjaList, safeRows);
          break;
        default:
          break;
      }
    },
    [filterOutPendingDeletes]
  );

  const persistSwrCache = useCallback(
    (collectionsObj) => {
      if (!user?.nip || typeof window === 'undefined' || !collectionsObj) return;
      try {
        const key = `smktel_dash_swr_v3_${String(user.nip).toLowerCase()}`;
        let prev = {};
        try {
          const raw = window.sessionStorage.getItem(key);
          if (raw) prev = JSON.parse(raw) || {};
        } catch {
          prev = {};
        }
        const next = { ...prev };
        for (const col of SWR_DYNAMIC_KEYS) {
          if (Array.isArray(collectionsObj[col])) {
            next[col] = filterOutPendingDeletes(col, collectionsObj[col]);
          }
        }
        window.sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Abaikan jika sessionStorage penuh / diblokir browser
      }
    },
    [user?.nip, filterOutPendingDeletes]
  );

  // Sinkronisasi data live dari server (ringan & terpilah agar navigasi selalu instan tanpa jeda)
  const syncLiveServerData = useCallback(
    async ({ silent = true, scope = 'dynamic', fresh = false } = {}) => {
      if (syncInFlightRef.current && silent) return;
      syncInFlightRef.current = true;
      const startEpoch = mutationEpochRef.current;
      try {
        const data = await bootstrapServerData({ scope, fresh });
        if (data?.storageStatus) {
          setStorageWarning(
            data.storageStatus.persistent === false
              ? data.storageStatus.degradedReason ||
                  'Penyimpanan cloud sedang bermasalah. Perubahan data belum bisa disimpan permanen.'
              : null
          );
        }
        if (!data?.collections) return;
        // Jika ada mutasi (hapus/tambah/edit) saat request bootstrap masih berjalan, jadwalkan resync singkat alih-alih membuang seluruh data
        if (mutationEpochRef.current !== startEpoch) {
          window.setTimeout(() => {
            if (!syncInFlightRef.current) {
              syncLiveServerData({ silent: true, scope, fresh: false });
            }
          }, 800);
          return;
        }
        Object.entries(data.collections).forEach(([col, rows]) => {
          applyCollectionRows(col, rows);
        });
        const now = Date.now();
        if (scope === 'all' || scope === 'dynamic') lastDynamicSyncRef.current = now;
        if (scope === 'all' || scope === 'directory') lastDirectorySyncRef.current = now;
      } catch (err) {
        if (!silent) {
          console.error('Gagal memuat data server:', err);
          showToast('error', 'Gagal menyinkronkan data dari server.');
        }
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [applyCollectionRows, persistSwrCache, showToast]
  );

  // Muat seluruh koleksi dari server + hidrasi instan 0ms dari cache sesi + polling ringan
  useEffect(() => {
    let active = true;

    // Bersihkan cache SWR versi lama & sisa localStorage demo agar data dummy lama tidak pernah muncul kembali
    if (typeof window !== 'undefined') {
      try {
        for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
          const k = window.sessionStorage.key(i);
          if (k && (k.startsWith('smktel_dash_swr_v1_') || k.startsWith('smktel_dash_swr_v2_'))) {
            window.sessionStorage.removeItem(k);
          }
        }
        [
          'smktelkom_surat_keluar_v1',
          'smktelkom_surat_masuk_v1',
          'smktelkom_disposisi_v1',
          'smktelkom_booking_fasilitas_v1',
          'smktelkom_permohonan_tamu_v1',
          'smktelkom_sertifikat_guru_v1',
        ].forEach((legacyKey) => window.localStorage.removeItem(legacyKey));
      } catch {
        // Abaikan jika akses storage dibatasi browser
      }
    }

    // Hidrasi instan 0ms dari sessionStorage v3 agar perpindahan / refresh terasa tanpa jeda
    let hydratedFromCache = false;
    if (user?.nip && typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem(
          `smktel_dash_swr_v3_${String(user.nip).toLowerCase()}`
        );
        if (raw) {
          const cached = JSON.parse(raw);
          if (cached && typeof cached === 'object') {
            Object.entries(cached).forEach(([col, rows]) => {
              if (Array.isArray(rows)) applyCollectionRows(col, rows);
            });
            hydratedFromCache = true;
          }
        }
      } catch {
        // Abaikan cache korup
      }
    }

    setLoading(!hydratedFromCache);

    const runThrottledDynamicSync = async (force = false) => {
      if (!active) return;
      const now = Date.now();
      if (!force && now - lastDynamicSyncRef.current < 15000) return;
      await syncLiveServerData({ silent: true, scope: 'dynamic', fresh: false });
    };

    (async () => {
      try {
        if (hydratedFromCache) {
          // Cache sudah tampil 0ms -> tarik data dinamis kilat dahulu, direktori di latar belakang
          await syncLiveServerData({ silent: true, scope: 'dynamic', fresh: true });
          if (active) {
            syncLiveServerData({ silent: true, scope: 'directory', fresh: false });
          }
        } else {
          await syncLiveServerData({ silent: false, scope: 'all', fresh: false });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    // Prefetch modul sidebar saat browser idle agar klik menu pindah instan < 0.05 detik
    const prefetchViews = () => {
      import('../components/AgendaSuratView');
      import('../components/RekapitulasiView');
      import('../components/KelolaSyaratKelulusanPanel');
      import('../components/PerjanjianKerjaView');
      import('../components/DataGuruView');
      import('../components/DataSiswaView');
      import('../components/KelolaAdminView');
      import('../components/DisposisiView');
      import('../components/SuratModal');
      import('../components/PrintPreviewModal');
    };
    let idleTimerId = null;
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      idleTimerId = window.requestIdleCallback(prefetchViews, { timeout: 1500 });
    } else if (typeof window !== 'undefined') {
      idleTimerId = window.setTimeout(prefetchViews, 400);
    }

    const unsubscribeSse = subscribeServerSyncEvents(async ({ collection: col }) => {
      if (!active || !col) return;
      try {
        const rows = await fetchCollection(col);
        if (active) applyCollectionRows(col, rows);
      } catch {
        // Abaikan jika refresh SSE sementara gagal
      }
    });

    const handleFocus = () => {
      runThrottledDynamicSync(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runThrottledDynamicSync(false);
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        runThrottledDynamicSync(false);
      }
    }, 90000);

    return () => {
      active = false;
      if (idleTimerId !== null && typeof window !== 'undefined') {
        if ('cancelIdleCallback' in window) {
          window.cancelIdleCallback(idleTimerId);
        } else {
          window.clearTimeout(idleTimerId);
        }
      }
      unsubscribeSse();
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(pollTimer);
    };
  }, [user?.nip, applyCollectionRows, syncLiveServerData]);

  // Sinkronisasi ringan saat berpindah menu (tidak mengunduh ulang 1.000+ siswa di setiap klik)
  useEffect(() => {
    if (!user?.nip) return undefined;
    const now = Date.now();
    const isDirectoryView =
      activeView === 'data-siswa' || activeView === 'data-guru' || activeView === 'kelola-admin';
    if (isDirectoryView) {
      if (now - lastDirectorySyncRef.current >= 15000) {
        syncLiveServerData({ silent: true, scope: 'directory', fresh: false });
      }
      return undefined;
    }
    if (now - lastDynamicSyncRef.current >= 12000) {
      syncLiveServerData({ silent: true, scope: 'dynamic', fresh: false });
    }
    return undefined;
  }, [activeView, user?.nip, syncLiveServerData]);

  // Sinkronisasi otomatis sessionStorage SWR (debounced 250ms agar main-thread tetap 60fps & mencakup direktori)
  useEffect(() => {
    if (loading || !user?.nip) return undefined;
    const timer = window.setTimeout(() => {
      persistSwrCache({
        surat_masuk: suratMasukList,
        surat_keluar: suratKeluarList,
        pengantar_lomba: pengantarLombaList,
        dispen_siswa: dispenSiswaList,
        permohonan_tamu: guestTickets,
        sertifikat_guru: sertifikatList,
        disposisi: disposisiList,
        booking_fasilitas: bookingList,
        rekap_arsip: rekapArsipList,
        syarat_kelulusan: syaratKelulusanList,
        perjanjian_kerja: perjanjianKerjaList,
        data_siswa: dataSiswaList,
        data_guru: dataGuruList,
        pegawai: adminList,
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    loading,
    user?.nip,
    persistSwrCache,
    suratMasukList,
    suratKeluarList,
    pengantarLombaList,
    dispenSiswaList,
    guestTickets,
    sertifikatList,
    disposisiList,
    bookingList,
    rekapArsipList,
    syaratKelulusanList,
    perjanjianKerjaList,
    dataSiswaList,
    dataGuruList,
    adminList,
  ]);

  const handleDeleteRekapArsip = useCallback(
    async (item) => {
      if (!canManageCrud) return;
      const targetId = String(item?.id || item?.rekap_id || '');
      if (!targetId) return;
      const snapshot = rekapArsipList;
      // Optimistic 0ms UI update + tombstone guard
      markPendingDelete('rekap_arsip', targetId);
      setRekapArsipList((prev) =>
        prev.filter((r) => String(r.id || r.rekap_id || '') !== targetId)
      );
      try {
        await deleteCollectionItem('rekap_arsip', targetId);
        showToast(
          'success',
          `Arsip "${item.perihal_rekap || item.nomor_resmi || 'dokumen'}" berhasil dihapus dari Rekapitulasi.`
        );
      } catch (error) {
        console.error('Gagal menghapus data rekapitulasi:', error);
        clearPendingDelete('rekap_arsip', targetId);
        setRekapArsipList(snapshot);
        showToast('error', error?.message || 'Gagal menghapus data dari Rekapitulasi.');
        throw error;
      }
    },
    [canManageCrud, rekapArsipList, showToast, markPendingDelete, clearPendingDelete]
  );

  // Nomor urut & pratinjau otomatis (gabungkan seluruh koleksi surat keluar agar nomor tidak pernah bentrok)
  const suggestedNoUrutKeluar = useMemo(
    () => getNextNoUrut([...suratKeluarList, ...pengantarLombaList, ...dispenSiswaList]),
    [suratKeluarList, pengantarLombaList, dispenSiswaList]
  );
  const suggestedNoUrutMasuk = useMemo(() => getNextNoUrut(suratMasukList), [suratMasukList]);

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

  // Statistik global & distribusi per unit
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

    const allKeluarCombined = [...suratKeluarList, ...pengantarLombaList, ...dispenSiswaList];
    const keluarBulanIni = allKeluarCombined.filter((item) =>
      String(item.tgl_surat || '').startsWith(yearMonth)
    ).length;
    const pureSuratMasukList = suratMasukList.filter(
      (s) => s.kategori_surat_masuk !== 'siswa-alumni' && s.kategori_surat_masuk !== 'mahasiswa'
    );
    const masukBulanIni = pureSuratMasukList.filter((item) =>
      String(item.tgl_surat_masuk || item.tgl_surat || '').startsWith(yearMonth)
    ).length;

    const keluarUnitCounts = {};
    const masukUnitCounts = {};
    UNIT_OPTIONS.forEach((u) => {
      keluarUnitCounts[u] = 0;
      masukUnitCounts[u] = 0;
    });
    allKeluarCombined.forEach((item) => {
      const unit = item.unit_pengirim || 'Kesiswaan/SIS';
      if (keluarUnitCounts[unit] !== undefined) {
        keluarUnitCounts[unit] += 1;
      }
    });
    pureSuratMasukList.forEach((item) => {
      if (item.unit_pengirim && masukUnitCounts[item.unit_pengirim] !== undefined) {
        masukUnitCounts[item.unit_pengirim] += 1;
      }
    });

    const totalMasuk = pureSuratMasukList.length;

    return {
      totalKeluar: allKeluarCombined.length,
      totalMasuk,
      totalSemua: allKeluarCombined.length + totalMasuk,
      keluarBulanIni,
      masukBulanIni,
      totalBulanIni: keluarBulanIni + masukBulanIni,
      currentMonthLabel: `${monthNames[now.getMonth()]} ${now.getFullYear()}`,
      keluarUnitCounts,
      masukUnitCounts,
    };
  }, [suratKeluarList, pengantarLombaList, dispenSiswaList, suratMasukList]);

  const dashboardUnitFolders = useMemo(() => {
    const isTabMasuk = dashboardBookTab === 'masuk';
    const countsMap = isTabMasuk ? stats.masukUnitCounts : stats.keluarUnitCounts;
    const totalCount = isTabMasuk ? stats.totalMasuk : stats.totalKeluar;

    const allItems = [
      { id: 'ALL', name: 'Semua Unit', code: 'ALL', count: totalCount, highlighted: true },
      ...UNIT_OPTIONS.map((unit) => {
        const [name, code = ''] = String(unit || '').split('/');
        return { id: unit, name: name || unit, code: code || name || '', count: countsMap[unit] || 0, highlighted: false };
      }),
    ];

    const q = dashboardCategorySearch.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (folder) =>
        String(folder.name || '').toLowerCase().includes(q) ||
        String(folder.code || '').toLowerCase().includes(q)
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
      if (unitFilter !== 'ALL' && item.unit_pengirim !== unitFilter) return false;
      const itemSifat = item.sifat_surat || 'Biasa';
      if (sifatFilter !== 'ALL' && itemSifat !== sifatFilter) return false;
      const itemStatus = item.status_surat || (isMasukView ? 'Diterima' : 'Draft');
      if (statusFilter !== 'ALL' && itemStatus !== statusFilter) return false;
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

  const pendingGuestCount = useMemo(
    () => guestTickets.filter((t) => (t.status_tiket || 'Diajukan') === 'Diajukan').length,
    [guestTickets]
  );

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

  const notifBadges = useMemo(
    () =>
      computeRoleNotificationBadges({
        roleFlags: {
          isSuperAdmin: user?.role === 'Petugas Administrasi',
          isAdminTU,
          isKepsek,
          isWaka,
          isKepalaTU,
          isStafUnit,
        },
        userNip: user?.nip || '',
        userUnits: getDisposisiUnitsForUser(user),
        suratMasukList,
        suratKeluarList,
        disposisiList,
        permohonanTamuList: guestTickets,
        bookingList,
        sertifikatList,
        pengantarLombaList,
        dispenSiswaList,
      }),
    [
      user,
      isAdminTU,
      isKepsek,
      isWaka,
      isKepalaTU,
      isStafUnit,
      suratMasukList,
      suratKeluarList,
      disposisiList,
      guestTickets,
      bookingList,
      sertifikatList,
      pengantarLombaList,
      dispenSiswaList,
    ]
  );

  // ==================== NAVIGASI DENGAN URL NYATA ====================

  const navigateToView = useCallback(
    (view) => {
      setActiveView(view);
      if (onUrlViewChange) {
        onUrlViewChange(view);
      }
    },
    [onUrlViewChange]
  );

  const handleNavigate = (view, nextUnit = 'ALL') => {
    if (view === 'kelola-admin' && !canManageAdmin) {
      showToast(
        'error',
        'Akses Kelola Admin terbatas untuk Petugas Administrasi resmi.'
      );
      return;
    }
    if (view === 'permohonan-tamu' || view === 'permintaan-surat') {
      if (!canManageCrud) {
        navigateToView(defaultHomeView);
        return;
      }
      navigateToView('permintaan-surat');
      setSearchQuery('');
      setUnitFilter('ALL');
      setSifatFilter('ALL');
      setStatusFilter('ALL');
      setMobileNavOpen(false);
      return;
    }
    if (view === 'meja-kepsek' && !isKepsek) {
      navigateToView(defaultHomeView);
      setMobileNavOpen(false);
      return;
    }
    if (view === 'disposisi' && !isKepsek && !isWaka) {
      navigateToView(isKepalaTU ? 'disposisi-unit' : defaultHomeView);
      setMobileNavOpen(false);
      return;
    }
    if (view === 'disposisi-unit' && !isWaka && !isKepalaTU && !isStafUnit) {
      navigateToView(defaultHomeView);
      setMobileNavOpen(false);
      return;
    }
    if (view === 'booking-fasilitas') {
      navigateToView(defaultHomeView);
      setMobileNavOpen(false);
      return;
    }
    if (isKepsek && !KEPSEK_ALLOWED_VIEWS.includes(view)) {
      showToast(
        'error',
        'Akses Kepala Sekolah difokuskan khusus untuk Meja Disposisi dan Data Induk.'
      );
      navigateToView('meja-kepsek');
      return;
    }
    if (isStafUnit && view === 'agenda-masuk') {
      navigateToView('agenda-keluar');
      return;
    }
    navigateToView(view);
    setSearchQuery('');
    setUnitFilter(nextUnit);
    setSifatFilter('ALL');
    setStatusFilter('ALL');
    setMobileNavOpen(false);
  };

  const handleOpenBookUnit = (bookView, unit) => {
    navigateToView(bookView);
    setUnitFilter(unit);
    setSearchQuery('');
    setSifatFilter('ALL');
    setStatusFilter('ALL');
    setMobileNavOpen(false);
  };

  const handleOpenAdd = (mode, defaultMasukCat = 'kepsek') => {
    if (!canCreateSurat || (isStafUnit && mode === 'masuk')) {
      showToast('error', 'Akun ini hanya memiliki akses lihat untuk agenda surat.');
      return;
    }
    setModalMode(mode);
    setModalMasukCategory(mode === 'masuk' ? defaultMasukCat : 'kepsek');
    setEditingSurat(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (mode, surat) => {
    if (!canEditSurat(surat)) {
      showToast('error', 'Anda hanya dapat mengubah agenda surat yang Anda catat sendiri.');
      return;
    }
    setModalMode(mode);
    setModalMasukCategory(mode === 'masuk' ? surat?.kategori_surat_masuk || 'kepsek' : 'kepsek');
    setEditingSurat(surat);
    setModalOpen(true);
  };

  const handleSelfChangePassword = async (currentPw, newPw) => {
    const res = await changePassword(currentPw, newPw);
    if (res?.success) {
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

  // ==================== CRUD SURAT MASUK & SURAT KELUAR ====================

  const handleSaveSurat = async (rawPayload) => {
    setIsSubmitting(true);
    const isMasuk = modalMode === 'masuk';
    const colName = isMasuk ? 'surat_masuk' : 'surat_keluar';
    const currentList = isMasuk ? suratMasukList : suratKeluarList;
    const setList = isMasuk ? setSuratMasukList : setSuratKeluarList;
    const labelBuku = isMasuk ? 'surat masuk' : 'surat keluar';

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
      if (editingSurat) {
        const saved = await updateCollectionItem(colName, editingSurat.id, payload);
        if (saved) {
          setList((prev) => sortSuratList(prev.map((item) => (item.id === saved.id ? saved : item))));
        }
        showToast('success', `Data ${labelBuku} berhasil diperbarui.`);
      } else {
        const saved = await createCollectionItem(colName, {
          ...payload,
          created_by: user?.nip || '123456',
        });
        if (saved) {
          setList((prev) => sortSuratList([saved, ...prev.filter((i) => i.id !== saved.id)]));
        }
        const isPermintaanEntry =
          isMasuk &&
          (payload.kategori_surat_masuk === 'siswa-alumni' ||
            payload.kategori_surat_masuk === 'mahasiswa');
        navigateToView(
          isPermintaanEntry ? 'permintaan-surat' : isMasuk ? 'agenda-masuk' : 'agenda-keluar'
        );
        showToast(
          'success',
          isPermintaanEntry
            ? `Permintaan surat ${payload.nomor_surat} berhasil dicatat.`
            : isMasuk && payload.status_surat === 'Diteruskan ke Kepsek'
            ? `Surat masuk ${payload.nomor_surat} berhasil dibuat & langsung dikirim ke Meja Kepala Sekolah.`
            : isMasuk && payload.status_surat === 'Diteruskan ke POH KS'
            ? `Surat masuk ${payload.nomor_surat} berhasil dibuat & dikirim ke POH Kepala Sekolah.`
            : isMasuk && payload.status_surat === 'Diteruskan ke Waka'
            ? `Surat masuk ${payload.nomor_surat} berhasil dibuat & dikirim ke menu ACC Waka.`
            : `${isMasuk ? 'Surat masuk' : 'Surat keluar'} ${payload.nomor_surat} berhasil dicatat.`
        );
      }
      setModalOpen(false);
      setEditingSurat(null);
    } catch (error) {
      console.error(`Gagal menyimpan ${labelBuku}:`, error);
      showToast('error', error?.message || `Gagal menyimpan ${labelBuku}.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    const target = deleteTarget;
    const isMasuk = target.mode === 'masuk';
    const colName = isMasuk ? 'surat_masuk' : 'surat_keluar';
    const setList = isMasuk ? setSuratMasukList : setSuratKeluarList;
    const snapshot = isMasuk ? suratMasukList : suratKeluarList;
    const targetId = String(target.item.id);

    // Optimistic 0ms: tutup modal & hapus dari layar seketika + kunci tombstone agar sync tidak memunculkan lagi
    setDeleteTarget(null);
    markPendingDelete(colName, targetId);
    setList((prev) => prev.filter((item) => String(item.id) !== targetId));

    try {
      await deleteCollectionItem(colName, targetId);
      showToast(
        'success',
        `Agenda ${target.item.nomor_surat || target.item.perihal || ''} berhasil dihapus permanen.`
      );
    } catch (error) {
      console.error('Gagal menghapus agenda:', error);
      clearPendingDelete(colName, targetId);
      setList(snapshot);
      showToast('error', error?.message || 'Gagal menghapus data agenda.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSubmitPengajuanSuratKeluar = async (payload) => {
    try {
      const saved = await createCollectionItem('surat_keluar', {
        ...payload,
        created_by: user?.nip || '',
      });
      if (saved) {
        setSuratKeluarList((prev) => sortSuratList([saved, ...prev.filter((i) => i.id !== saved.id)]));
      }
      showToast(
        'success',
        'Pengajuan surat keluar berhasil dikirim dengan status Menunggu Diproses.'
      );
      return saved;
    } catch (error) {
      console.error('Gagal mengajukan surat keluar:', error);
      showToast('error', error?.message || 'Gagal mengirim pengajuan surat keluar.');
      throw error;
    }
  };

  const handleProcessPengajuanSuratKeluar = async (item, updates) => {
    try {
      const saved = await updateCollectionItem('surat_keluar', item.id, updates);
      if (saved) {
        setSuratKeluarList((prev) =>
          sortSuratList(prev.map((row) => (row.id === saved.id ? saved : row)))
        );
      }
      showToast(
        'success',
        updates.status_surat && updates.status_surat !== item.status_surat
          ? `Pengajuan "${updates.perihal || item.perihal}" diperbarui menjadi ${updates.status_surat}.`
          : `Perubahan jadwal & rincian pengajuan "${updates.perihal || item.perihal}" berhasil disimpan.`
      );
      return saved;
    } catch (error) {
      console.error('Gagal memproses pengajuan surat keluar:', error);
      showToast('error', error?.message || 'Gagal memperbarui status pengajuan.');
      throw error;
    }
  };

  const handleQuickCycleStatus = async (mode, surat) => {
    const isMasuk = mode === 'masuk';
    const options = isMasuk ? STATUS_MASUK_OPTIONS : STATUS_KELUAR_OPTIONS;
    const currentStatus = surat.status_surat || options[0];
    const nextStatus = options[(options.indexOf(currentStatus) + 1) % options.length];
    const colName = isMasuk ? 'surat_masuk' : 'surat_keluar';
    const setList = isMasuk ? setSuratMasukList : setSuratKeluarList;

    try {
      const saved = await updateCollectionItem(colName, surat.id, { status_surat: nextStatus });
      if (saved) {
        setList((prev) => sortSuratList(prev.map((item) => (item.id === saved.id ? saved : item))));
      }
      showToast('success', `Status ${surat.nomor_surat} diubah menjadi "${nextStatus}".`);
    } catch (error) {
      console.error('Gagal memperbarui status surat:', error);
      showToast('error', error?.message || 'Gagal memperbarui status surat.');
    }
  };

  const handleForwardToKepsek = async (surat) => {
    const nextStatus = getDefaultForwardStatusForSurat(surat);
    const destLabel =
      nextStatus === 'Diteruskan ke POH KS'
        ? surat?.tujuan_poh_nama
          ? `POH Kepala Sekolah (${surat.tujuan_poh_nama})`
          : 'POH Kepala Sekolah'
        : nextStatus === 'Diteruskan ke Waka'
        ? 'Menu ACC Waka'
        : 'Meja Kepala Sekolah';
    try {
      const saved = await updateCollectionItem('surat_masuk', surat.id, {
        status_surat: nextStatus,
      });
      if (saved) {
        setSuratMasukList((prev) =>
          sortSuratList(prev.map((item) => (item.id === saved.id ? saved : item)))
        );
      }
      showToast('success', `Surat ${surat.nomor_surat} diteruskan ke ${destLabel}.`);
    } catch (error) {
      console.error('Gagal meneruskan surat ke pimpinan:', error);
      showToast('error', error?.message || 'Gagal meneruskan surat ke pimpinan.');
    }
  };

  // ==================== CRUD DISPOSISI ====================

  const resolveApproverCapacity = () => {
    return isKepsek ? 'Kepala Sekolah' : 'POH Kepala Sekolah';
  };

  const handleSubmitMultiDisposisi = async (surat, payload) => {
    if (!canApproveDisposisi) {
      showToast(
        'error',
        'Hanya Kepala Sekolah, POH KS, atau Waka/Kepala TU yang berwenang ACC dan menerbitkan disposisi.'
      );
      return;
    }
    const units = Array.isArray(payload?.tujuan_units) ? payload.tujuan_units : [];
    if (units.length === 0) return;

    const dariPimpinan = resolveApproverCapacity(payload?.dari_pimpinan);
    const approverNama = user?.nama || dariPimpinan;
    const approverNip = user?.nip || '';

    try {
      const nowIso = new Date().toISOString();
      const createdEntries = [];
      for (const unit of units) {
        const saved = await createCollectionItem('disposisi', {
          surat_masuk_id: surat.id || null,
          nomor_surat: surat.nomor_surat,
          asal_surat: surat.asal_surat,
          perihal: surat.perihal,
          dari_pimpinan: dariPimpinan,
          acc_kepsek: true,
          acc_kepsek_oleh: approverNama,
          acc_kepsek_nip: approverNip,
          tujuan_unit: unit,
          pejabat_penerima: formatPejabatPenerimaLabel(unit),
          instruksi: payload.instruksi,
          sifat_disposisi: payload.sifat_disposisi || 'Penting',
          tenggat_waktu: payload.tenggat_waktu,
          status_disposisi: 'Menunggu',
          ditugaskan_kepada_nips: [],
          ditugaskan_kepada_nama: [],
          catatan_waka: '',
          berkas_nama: surat.berkas_nama || null,
          berkas_tipe: surat.berkas_tipe || null,
          berkas_url: surat.berkas_url || null,
          created_by: approverNip || '07790022',
          created_at: nowIso,
        });
        if (saved) createdEntries.push(saved);
      }

      setDisposisiList((prev) => sortDisposisiList([...createdEntries, ...prev]));

      if (surat.id) {
        const updatedSurat = await updateCollectionItem('surat_masuk', surat.id, {
          status_surat: 'Didisposisi',
        });
        if (updatedSurat) {
          setSuratMasukList((prev) =>
            sortSuratList(prev.map((sm) => (sm.id === updatedSurat.id ? updatedSurat : sm)))
          );
        }
      }

      showToast(
        'success',
        `Disposisi di-ACC (${dariPimpinan}) & dikirim ke ${units.length} Waka / Kepala TU.`
      );
    } catch (error) {
      console.error('Gagal membuat multi-disposisi:', error);
      showToast('error', error?.message || 'Gagal menerbitkan disposisi multi-unit.');
      throw error;
    }
  };

  const handleCreateDisposisi = async (payload) => {
    if (!canApproveDisposisi) {
      showToast(
        'error',
        'Hanya Kepala Sekolah, POH KS, atau Waka/Kepala TU yang berwenang ACC dan menerbitkan disposisi.'
      );
      return;
    }
    const dariPimpinan = resolveApproverCapacity(payload?.dari_pimpinan);
    const approverNama = user?.nama || dariPimpinan;
    const approverNip = user?.nip || '';

    try {
      const cleanPayload = {
        ...payload,
        dari_pimpinan: dariPimpinan,
        acc_kepsek: true,
        acc_kepsek_oleh: approverNama,
        acc_kepsek_nip: approverNip,
        pejabat_penerima: formatPejabatPenerimaLabel(payload.tujuan_unit),
        ditugaskan_kepada_nips: [],
        ditugaskan_kepada_nama: [],
        catatan_waka: '',
        surat_masuk_id: payload.surat_masuk_id || null,
        created_by: approverNip || '07790022',
      };

      const saved = await createCollectionItem('disposisi', cleanPayload);
      if (saved) {
        setDisposisiList((prev) => sortDisposisiList([saved, ...prev]));
      }

      if (cleanPayload.surat_masuk_id) {
        const updatedSurat = await updateCollectionItem('surat_masuk', cleanPayload.surat_masuk_id, {
          status_surat: 'Didisposisi',
        });
        if (updatedSurat) {
          setSuratMasukList((prev) =>
            sortSuratList(prev.map((sm) => (sm.id === updatedSurat.id ? updatedSurat : sm)))
          );
        }
      }

      showToast(
        'success',
        `Disposisi di-ACC (${dariPimpinan}) & diteruskan ke ${cleanPayload.pejabat_penerima}.`
      );
    } catch (error) {
      console.error('Gagal membuat disposisi:', error);
      showToast('error', error?.message || 'Gagal menyimpan disposisi surat.');
      throw error;
    }
  };

  const handleAssignDisposisi = async (
    item,
    { ditugaskan_kepada_nips, ditugaskan_kepada_nama, catatan_waka }
  ) => {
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
      const saved = await updateCollectionItem('disposisi', item.id, {
        ditugaskan_kepada_nips: cleanNips,
        ditugaskan_kepada_nama: cleanNames,
        catatan_waka: cleanNote,
        ditugaskan_oleh: assignerLabel,
        ditugaskan_at: new Date().toISOString(),
        status_disposisi: nextStatus,
      });
      if (saved) {
        setDisposisiList((prev) =>
          sortDisposisiList(prev.map((d) => (d.id === saved.id ? saved : d)))
        );
      }
      showToast(
        'success',
        `Penugasan disposisi berhasil dikirim ke ${cleanNames.length} guru/karyawan.`
      );
    } catch (error) {
      console.error('Gagal menyimpan penugasan disposisi:', error);
      showToast('error', error?.message || 'Gagal menyimpan penunjukan guru/karyawan.');
      throw error;
    }
  };

  const handleUpdateDisposisiStatus = async (item, nextStatus) => {
    try {
      const saved = await updateCollectionItem('disposisi', item.id, {
        status_disposisi: nextStatus,
      });
      if (saved) {
        setDisposisiList((prev) =>
          sortDisposisiList(prev.map((d) => (d.id === saved.id ? saved : d)))
        );
      }
      showToast('success', `Status disposisi diubah menjadi "${nextStatus}".`);
    } catch (error) {
      console.error('Gagal memperbarui disposisi:', error);
      showToast('error', error?.message || 'Gagal memperbarui status disposisi.');
    }
  };

  const handleDeleteDisposisi = async (item) => {
    const snapshot = disposisiList;
    const targetId = String(item.id);
    markPendingDelete('disposisi', targetId);
    setDisposisiList((prev) => prev.filter((d) => String(d.id) !== targetId));
    try {
      await deleteCollectionItem('disposisi', targetId);
      showToast('success', `Disposisi ${item.nomor_surat} berhasil dihapus permanen.`);
    } catch (error) {
      console.error('Gagal menghapus disposisi:', error);
      clearPendingDelete('disposisi', targetId);
      setDisposisiList(snapshot);
      showToast('error', error?.message || 'Gagal menghapus data disposisi.');
    }
  };

  // ==================== CRUD BOOKING FASILITAS ====================

  const handleCreateBooking = async (payload) => {
    try {
      const saved = await createCollectionItem('booking_fasilitas', {
        ...payload,
        created_by: user?.nip || '123456',
      });
      if (saved) {
        setBookingList((prev) => sortBookingList([saved, ...prev]));
      }
      showToast(
        'success',
        payload.status_booking === 'Menunggu Verifikasi'
          ? `Pengajuan booking ${payload.fasilitas} dikirim dan menunggu ACC Petugas Administrasi.`
          : payload.status_booking === 'Daftar Tunggu'
          ? `Slot sudah dipakai — ${payload.pemohon} masuk Daftar Tunggu otomatis.`
          : `Booking ${payload.fasilitas} (${payload.nomor_surat}) langsung Disetujui.`
      );
    } catch (error) {
      console.error('Gagal menyimpan booking fasilitas:', error);
      showToast('error', error?.message || 'Gagal menyimpan pengajuan booking fasilitas.');
      throw error;
    }
  };

  const syncBookingDecisionToGuestTicket = async (bookingItem, nextStatus, catatanAdmin, nomorIzin) => {
    const tiketKode = String(bookingItem?.tiket_kode || '').trim();
    const linkedTicket = guestTickets.find((t) => {
      if (tiketKode && (t.kode_tiket === tiketKode || t.id === tiketKode)) return true;
      if (
        bookingItem?.nomor_surat &&
        bookingItem.nomor_surat !== '-' &&
        (t.nomor_registrasi === bookingItem.nomor_surat || t.kode_tiket === bookingItem.nomor_surat)
      ) {
        return true;
      }
      return false;
    });
    if (!linkedTicket) return;

    const mappedTicketStatus =
      nextStatus === 'Disetujui' || nextStatus === 'Selesai'
        ? 'Disetujui'
        : nextStatus === 'Ditolak' || nextStatus === 'Dibatalkan'
        ? 'Ditolak'
        : 'Diproses';

    const resolvedNomor = nomorIzin || bookingItem.nomor_surat || linkedTicket.nomor_registrasi || null;
    const defaultNote =
      nextStatus === 'Disetujui'
        ? `Pengajuan booking ${bookingItem.fasilitas} DISETUJUI (ACC)${resolvedNomor ? ` dengan nomor izin ${resolvedNomor}` : ''}.`
        : nextStatus === 'Ditolak'
        ? `Pengajuan booking ${bookingItem.fasilitas} DITOLAK oleh Petugas Administrasi.`
        : nextStatus === 'Dibatalkan'
        ? `Jadwal booking ${bookingItem.fasilitas} dibatalkan oleh Petugas Administrasi.`
        : nextStatus === 'Daftar Tunggu'
        ? `Slot jadwal penuh; pengajuan ${bookingItem.fasilitas} masuk Daftar Tunggu.`
        : `Kegiatan booking ${bookingItem.fasilitas} telah selesai dilaksanakan.`;

    const savedTicket = await updateCollectionItem(
      'permohonan_tamu',
      linkedTicket.id || linkedTicket.kode_tiket,
      {
        status_tiket: mappedTicketStatus,
        catatan_admin: catatanAdmin ?? defaultNote,
        ...(resolvedNomor ? { nomor_registrasi: resolvedNomor } : {}),
      }
    );
    if (savedTicket) {
      setGuestTickets((prev) =>
        prev.map((t) => (t.kode_tiket === linkedTicket.kode_tiket ? savedTicket : t))
      );
    }
  };

  const handleUpdateBookingStatus = async (item, nextStatus, catatanAdmin = undefined) => {
    if (!canManageCrud) return;
    try {
      const tglPakai = item.tgl_pemakaian || item.tgl_booking || new Date().toISOString().slice(0, 10);
      const needsPermitNumber =
        nextStatus === 'Disetujui' &&
        (!item.nomor_surat || item.nomor_surat === '-' || String(item.nomor_surat).startsWith('TAMU-'));
      let resolvedNoUrut = item.no_urut;
      let resolvedNomor = item.nomor_surat;
      if (needsPermitNumber) {
        const rawNextUrut = getNextNoUrut(bookingList);
        const uniquePair = ensureUniqueSequentialSurat({
          mode: 'booking',
          unit: item.unit_pj || item.unit_peminjam || 'Sarpras/SAR',
          tglSurat: tglPakai,
          desiredNoUrut: rawNextUrut,
          desiredNomorSurat: generateAutoNomorBooking(rawNextUrut, tglPakai),
          existingList: bookingList,
        });
        resolvedNoUrut = uniquePair.no_urut;
        resolvedNomor = uniquePair.nomor_surat;
      }

      const nowIso = new Date().toISOString();
      const listAfterStatus = bookingList.map((b) =>
        b.id === item.id
          ? {
              ...b,
              no_urut: resolvedNoUrut ?? b.no_urut,
              nomor_surat: resolvedNomor ?? b.nomor_surat,
              tgl_pemakaian: tglPakai,
              pemohon: b.pemohon || b.peminjam || b.penanggung_jawab || '-',
              unit_pj: b.unit_pj || b.unit_peminjam || b.unit_pengaju || 'Sarpras/SAR',
              status_booking: nextStatus,
              catatan_admin: catatanAdmin !== undefined ? catatanAdmin : b.catatan_admin ?? null,
              updated_at: nowIso,
            }
          : b
      );
      const promoted =
        nextStatus === 'Dibatalkan' || nextStatus === 'Ditolak'
          ? findWaitingListPromotionCandidate(listAfterStatus, item)
          : null;

      const finalList = sortBookingList(
        listAfterStatus.map((b) =>
          promoted && b.id === promoted.id
            ? { ...b, status_booking: 'Disetujui', updated_at: nowIso }
            : b
        )
      );

      await replaceCollectionItems('booking_fasilitas', finalList);
      setBookingList(finalList);

      // Sinkronkan keputusan Petugas Administrasi kembali ke kode resi Lacak Resi (jika dari Portal Layanan Tamu)
      await syncBookingDecisionToGuestTicket(item, nextStatus, catatanAdmin, resolvedNomor);
      if (promoted) {
        await syncBookingDecisionToGuestTicket(promoted, 'Disetujui', undefined, promoted.nomor_surat);
      }

      const labelRef = resolvedNomor && resolvedNomor !== '-' ? resolvedNomor : item.fasilitas;
      if (promoted) {
        showToast(
          'success',
          `Booking diperbarui (${nextStatus}). Antrian #1 (${promoted.pemohon || promoted.peminjam}) otomatis naik menjadi Disetujui!`
        );
      } else {
        showToast('success', `Status booking ${labelRef} diubah menjadi "${nextStatus}".`);
      }
    } catch (error) {
      console.error('Gagal memperbarui status booking:', error);
      showToast('error', error?.message || 'Gagal memperbarui status booking fasilitas.');
    }
  };

  const handleDeleteBooking = async (item) => {
    if (!canManageCrud) return;
    const snapshot = bookingList;
    const targetId = String(item.id);
    markPendingDelete('booking_fasilitas', targetId);
    try {
      const remaining = bookingList.filter((b) => String(b.id) !== targetId);
      const promoted = findWaitingListPromotionCandidate(remaining, item);
      const finalList = sortBookingList(
        remaining.map((b) =>
          promoted && b.id === promoted.id
            ? { ...b, status_booking: 'Disetujui', updated_at: new Date().toISOString() }
            : b
        )
      );

      setBookingList(finalList);
      await replaceCollectionItems('booking_fasilitas', finalList);

      if (promoted) {
        await syncBookingDecisionToGuestTicket(promoted, 'Disetujui', undefined, promoted.nomor_surat);
        showToast(
          'success',
          `Booking dihapus. Antrian #1 (${promoted.pemohon || promoted.peminjam}) otomatis naik menjadi Disetujui!`
        );
      } else {
        showToast('success', `Booking ${item.nomor_surat || item.fasilitas} berhasil dihapus permanen.`);
      }
    } catch (error) {
      console.error('Gagal menghapus booking:', error);
      clearPendingDelete('booking_fasilitas', targetId);
      setBookingList(snapshot);
      showToast('error', error?.message || 'Gagal menghapus booking fasilitas.');
    }
  };

  // ==================== LAYANAN TAMU & PENGAJUAN INTERNAL ====================

  const handleUpdateGuestTicket = async (ticket, updates) => {
    const cleanUpdates = {
      status_tiket: updates.status_tiket,
      catatan_admin: updates.catatan_admin ?? null,
      ...(updates.nama_pengirim !== undefined
        ? { nama_pengirim: updates.nama_pengirim }
        : {}),
      ...(updates.instansi !== undefined
        ? { instansi: updates.instansi }
        : {}),
      ...(updates.kontak !== undefined
        ? { kontak: updates.kontak }
        : {}),
      ...(updates.perihal !== undefined
        ? { perihal: updates.perihal }
        : {}),
      ...(updates.unit_tujuan !== undefined
        ? { unit_tujuan: updates.unit_tujuan }
        : {}),
      ...(updates.nomor_surat_tamu !== undefined
        ? { nomor_surat_tamu: updates.nomor_surat_tamu }
        : {}),
      ...(updates.nis !== undefined ? { nis: updates.nis } : {}),
      ...(updates.nisn !== undefined ? { nisn: updates.nisn } : {}),
      ...(updates.kelas !== undefined ? { kelas: updates.kelas } : {}),
      ...(updates.nomor_registrasi !== undefined
        ? { nomor_registrasi: updates.nomor_registrasi }
        : {}),
      ...(updates.tgl_penandatanganan !== undefined
        ? { tgl_penandatanganan: updates.tgl_penandatanganan }
        : {}),
      ...(updates.penandatangan_tipe !== undefined
        ? { penandatangan_tipe: updates.penandatangan_tipe }
        : {}),
      ...(updates.jabatan_penandatangan !== undefined
        ? { jabatan_penandatangan: updates.jabatan_penandatangan }
        : {}),
      ...(updates.nama_penandatangan !== undefined
        ? { nama_penandatangan: updates.nama_penandatangan }
        : {}),
      ...(updates.nip_penandatangan !== undefined
        ? { nip_penandatangan: updates.nip_penandatangan }
        : {}),
      ...(updates.detail_isian !== undefined
        ? { detail_isian: updates.detail_isian }
        : {}),
      ...(updates.verifikasi_kelulusan !== undefined
        ? { verifikasi_kelulusan: updates.verifikasi_kelulusan }
        : {}),
      ...(updates.extra_top_fields && typeof updates.extra_top_fields === 'object'
        ? updates.extra_top_fields
        : {}),
    };

    try {
      const saved = await updateCollectionItem(
        'permohonan_tamu',
        ticket.id || ticket.kode_tiket,
        cleanUpdates
      );
      if (saved) {
        setGuestTickets((prev) =>
          prev.map((t) => (t.kode_tiket === ticket.kode_tiket ? saved : t))
        );
      }

      // Jika tiket Kartu Syarat Pengambilan Ijazah diperbarui, sinkronkan juga ke syarat_kelulusan
      if (
        updates.verifikasi_kelulusan &&
        (String(ticket.kode_formulir || '').toLowerCase() === 'kartu-syarat-ijazah' ||
          String(ticket.jenis_layanan || '').toLowerCase().includes('kartu syarat'))
      ) {
        const v = updates.verifikasi_kelulusan;
        const parsedDetails = (() => {
          try {
            const raw = updates.detail_isian || ticket.detail_isian;
            return Array.isArray(raw) ? raw : JSON.parse(raw || '[]');
          } catch {
            return [];
          }
        })();
        const findField = (k) =>
          String(
            parsedDetails.find((it) => String(it?.key || '').toLowerCase() === k)?.value || ''
          ).trim();
        const nisVal = findField('nis') || String(ticket.nis || '').trim();
        const nisnVal = findField('nisn') || String(ticket.nisn || '').trim();
        const kelasVal = findField('kelas') || String(ticket.kelas || '').trim();
        const cleanIdKey = String(nisVal || nisnVal || ticket.nama_pengirim || '')
          .replace(/[^0-9a-zA-Z]/g, '')
          .toLowerCase();
        if (cleanIdKey) {
          const existingRec = syaratKelulusanList.find(
            (r) =>
              String(r.id) === `kelulusan-${cleanIdKey}` ||
              (nisVal && String(r.nis || '').trim() === nisVal) ||
              (nisnVal && String(r.nisn || '').trim() === nisnVal)
          );
          const syncRecord = {
            ...(existingRec || {}),
            id: existingRec?.id || `kelulusan-${cleanIdKey}`,
            record_type: 'student',
            nama: updates.nama_pengirim || existingRec?.nama || ticket.nama_pengirim || '',
            kelas: kelasVal || existingRec?.kelas || '',
            nis: nisVal || existingRec?.nis || '',
            nisn: nisnVal || existingRec?.nisn || '',
            administrasi_status: v.administrasi?.done
              ? 'lunas'
              : existingRec?.administrasi_status === 'ada_tagihan'
              ? 'ada_tagihan'
              : 'belum_verifikasi',
            tanggal_administrasi: v.administrasi?.tanggal || existingRec?.tanggal_administrasi || '',
            petugas_administrasi: v.administrasi?.petugas || existingRec?.petugas_administrasi || '',
            perpustakaan_status: v.perpustakaan?.done
              ? 'bebas'
              : existingRec?.perpustakaan_status === 'ada_tagihan'
              ? 'ada_tagihan'
              : 'belum_verifikasi',
            tanggal_perpustakaan: v.perpustakaan?.tanggal || existingRec?.tanggal_perpustakaan || '',
            petugas_perpustakaan: v.perpustakaan?.petugas || existingRec?.petugas_perpustakaan || '',
            tracer_study_status: v.tracer_study?.done
              ? 'selesai'
              : existingRec?.tracer_study_status || 'belum',
            tanggal_tracer_study: v.tracer_study?.tanggal || existingRec?.tanggal_tracer_study || '',
            petugas_tracer_study: v.tracer_study?.petugas || existingRec?.petugas_tracer_study || '',
            updated_at: new Date().toISOString(),
          };
          handleSaveSyaratKelulusan(syncRecord, { silent: true }).catch(() => {});
        }
      }

      // Jika tiket tamu ini memiliki jadwal terkait di Booking Fasilitas, sinkronkan statusnya juga
      const linkedBooking = bookingList.find(
        (b) =>
          b.tiket_kode === ticket.kode_tiket ||
          b.id === `booking-tamu-${ticket.kode_tiket}`
      );
      if (linkedBooking && !updates._skipBookingSync) {
        const mappedBookingStatus =
          updates.status_tiket === 'Disetujui'
            ? 'Disetujui'
            : updates.status_tiket === 'Ditolak'
            ? 'Ditolak'
            : 'Menunggu Verifikasi';
        const nextBookingList = sortBookingList(
          bookingList.map((b) =>
            b.id === linkedBooking.id
              ? {
                  ...b,
                  status_booking: mappedBookingStatus,
                  catatan_admin: cleanUpdates.catatan_admin,
                  ...(cleanUpdates.nomor_registrasi
                    ? { nomor_surat: cleanUpdates.nomor_registrasi }
                    : {}),
                  updated_at: new Date().toISOString(),
                }
              : b
          )
        );
        await replaceCollectionItems('booking_fasilitas', nextBookingList);
        setBookingList(nextBookingList);
      }

      showToast('success', `Status tiket ${ticket.kode_tiket} diperbarui dan tersinkron.`);
    } catch (error) {
      console.error('Gagal memperbarui tiket tamu:', error);
      showToast('error', error?.message || 'Gagal memperbarui status tiket tamu.');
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

    try {
      const savedMasuk = await createCollectionItem('surat_masuk', {
        no_urut: uniquePair.no_urut,
        tgl_surat: today,
        unit_pengirim: ticket.unit_tujuan,
        nomor_surat: uniquePair.nomor_surat,
        asal_surat: `${ticket.instansi} (${ticket.nama_pengirim})`.slice(0, 150),
        ditujukan_kepada_utama: 'Kepala Sekolah & Petugas Administrasi',
        kategori_rekap: 'Surat Masuk',
        lampiran: `Tiket ${ticket.kode_tiket}`,
        perihal: ticket.perihal,
        sifat_surat: 'Biasa',
        status_surat: 'Diterima',
        berkas_nama: ticket.berkas_nama || null,
        berkas_tipe: ticket.berkas_tipe || null,
        berkas_url: ticket.berkas_url || null,
        created_by: user?.nip || '123456',
      });
      if (savedMasuk) {
        setSuratMasukList((prev) => sortSuratList([savedMasuk, ...prev]));
      }

      await handleUpdateGuestTicket(ticket, {
        status_tiket: 'Disetujui',
        nomor_registrasi: uniquePair.nomor_surat,
        catatan_admin:
          ticket.catatan_admin ||
          `Permohonan telah diverifikasi dan dicatat resmi ke Buku Agenda Masuk (${uniquePair.nomor_surat}).`,
      });
      showToast(
        'success',
        `Tiket ${ticket.kode_tiket} dicatat ke Agenda Masuk (${uniquePair.nomor_surat}).`
      );
    } catch (error) {
      console.error('Gagal mencatat tiket tamu ke Agenda Masuk:', error);
      showToast('error', error?.message || 'Gagal memindahkan tiket ke Agenda Masuk.');
    }
  };

  const handleForwardTicketToKepsek = async (ticket, updates) => {
    const today = new Date().toISOString().slice(0, 10);
    const rawNextUrut = getNextNoUrut(suratMasukList);
    const desiredNomor =
      updates?.nomor_registrasi?.trim() ||
      ticket.nomor_surat_tamu?.trim() ||
      generateAutoNomorSuratMasuk(rawNextUrut, ticket.unit_tujuan || UNIT_OPTIONS[0], today);
    const uniquePair = ensureUniqueSequentialSurat({
      mode: 'masuk',
      unit: ticket.unit_tujuan || UNIT_OPTIONS[0],
      tglSurat: today,
      desiredNoUrut: rawNextUrut,
      desiredNomorSurat: desiredNomor,
      existingList: suratMasukList,
    });

    const targetRole = updates?.tujuan_disposisi_role === 'waka' ? 'waka' : 'kepsek';
    const wakaUnits =
      targetRole === 'waka' && Array.isArray(updates?.tujuan_waka_units) && updates.tujuan_waka_units.length > 0
        ? updates.tujuan_waka_units
        : targetRole === 'waka'
        ? ['ALL']
        : [];
    const nextStatus = targetRole === 'waka' ? 'Diteruskan ke Waka' : 'Diteruskan ke Kepsek';
    const wakaSingleLabel =
      wakaUnits.length === 1 && wakaUnits[0] !== 'ALL'
        ? formatPejabatPenerimaLabel(wakaUnits[0])
        : 'Semua Waka (Wakil Kepala Sekolah)';
    const penerimaUtama =
      targetRole === 'waka'
        ? wakaSingleLabel
        : 'Kepala Sekolah (Aris Puji Santoso, S.Kom., M.M)';
    const destLabel = targetRole === 'waka' ? wakaSingleLabel : 'Meja Kepala Sekolah';

    try {
      const savedMasuk = await createCollectionItem('surat_masuk', {
        no_urut: uniquePair.no_urut,
        tgl_surat: today,
        tgl_surat_masuk: today,
        unit_pengirim: ticket.unit_tujuan || UNIT_OPTIONS[0],
        nomor_surat: uniquePair.nomor_surat,
        asal_surat: `${ticket.instansi || 'Tamu'} (${ticket.nama_pengirim})`.slice(0, 150),
        ditujukan_kepada_utama: penerimaUtama,
        tujuan_disposisi_role: targetRole,
        tujuan_waka_units: wakaUnits,
        kategori_rekap: 'Surat Masuk',
        lampiran: `Resi ${ticket.kode_tiket}`,
        perihal: `${ticket.jenis_layanan} — ${ticket.perihal || ''}`.trim().slice(0, 240),
        sifat_surat: 'Penting',
        status_surat: nextStatus,
        berkas_nama: ticket.berkas_nama || null,
        berkas_tipe: ticket.berkas_tipe || null,
        berkas_url: ticket.berkas_url || null,
        created_by: user?.nip || '123456',
      });
      if (savedMasuk) {
        setSuratMasukList((prev) => sortSuratList([savedMasuk, ...prev]));
      }

      await handleUpdateGuestTicket(ticket, {
        status_tiket: updates?.status_tiket || 'Diproses',
        nomor_registrasi: updates?.nomor_registrasi || uniquePair.nomor_surat,
        catatan_admin:
          updates?.catatan_admin ||
          `Surat diteruskan oleh Tata Usaha ke ${destLabel} untuk arahan/disposisi (${uniquePair.nomor_surat}).`,
      });
      showToast(
        'success',
        `Surat ${ticket.kode_tiket} berhasil dikirim ke ${destLabel} (${uniquePair.nomor_surat}).`
      );
    } catch (error) {
      console.error('Gagal meneruskan tiket ke meja pimpinan:', error);
      showToast('error', error?.message || 'Gagal meneruskan surat ke pimpinan.');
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

    try {
      const savedKeluar = await createCollectionItem('surat_keluar', {
        no_urut: uniquePair.no_urut,
        tgl_surat: today,
        unit_pengirim: ticket.unit_tujuan,
        nomor_surat: uniquePair.nomor_surat,
        ditujukan_kepada: `${ticket.nama_pengirim} (${ticket.instansi})`.slice(0, 150),
        lampiran: `Tiket ${ticket.kode_tiket}`,
        perihal: ticket.perihal,
        sifat_surat: 'Biasa',
        status_surat: 'Menunggu TTD',
        berkas_nama: ticket.berkas_nama || null,
        berkas_tipe: ticket.berkas_tipe || null,
        berkas_url: ticket.berkas_url || null,
        created_by: user?.nip || '123456',
      });
      if (savedKeluar) {
        setSuratKeluarList((prev) => sortSuratList([savedKeluar, ...prev]));
      }

      await handleUpdateGuestTicket(ticket, {
        status_tiket: 'Disetujui',
        nomor_registrasi: uniquePair.nomor_surat,
        catatan_admin:
          ticket.catatan_admin ||
          `Surat keterangan telah diterbitkan ke Agenda Keluar resmi dengan nomor ${uniquePair.nomor_surat}.`,
      });
      showToast(
        'success',
        `Tiket ${ticket.kode_tiket} diterbitkan ke Agenda Keluar (${uniquePair.nomor_surat}).`
      );
    } catch (error) {
      console.error('Gagal menerbitkan tiket ke Agenda Keluar:', error);
      showToast('error', error?.message || 'Gagal menerbitkan surat ke Agenda Keluar.');
    }
  };

  const handleConvertGuestToBooking = async (ticket) => {
    const today = new Date().toISOString().slice(0, 10);
    const rawNextUrut = getNextNoUrut(bookingList);
    const tglPakai = ticket.tgl_pemakaian || today;
    const jamMulai = ticket.jam_mulai || '08:00';
    const jamSelesai = ticket.jam_selesai || '11:00';
    const existingLinked = bookingList.find(
      (b) => b.tiket_kode === ticket.kode_tiket || b.id === `booking-tamu-${ticket.kode_tiket}`
    );
    const uniquePair = ensureUniqueSequentialSurat({
      mode: 'booking',
      unit: ticket.unit_tujuan || 'Sarpras/SAR',
      tglSurat: tglPakai,
      desiredNoUrut: rawNextUrut,
      desiredNomorSurat: generateAutoNomorBooking(rawNextUrut, tglPakai),
      existingList: bookingList,
    });

    const hasConflict = bookingList.some(
      (b) =>
        (!existingLinked || b.id !== existingLinked.id) &&
        (b.status_booking || b.status) === 'Disetujui' &&
        b.fasilitas === ticket.fasilitas &&
        (b.tgl_pemakaian || b.tgl_booking) === tglPakai &&
        timesOverlap(jamMulai, jamSelesai, b.jam_mulai, b.jam_selesai)
    );
    const resolvedStatus = hasConflict ? 'Daftar Tunggu' : 'Disetujui';

    try {
      if (existingLinked) {
        const nextBookingList = sortBookingList(
          bookingList.map((b) =>
            b.id === existingLinked.id
              ? {
                  ...b,
                  no_urut: uniquePair.no_urut,
                  nomor_surat: uniquePair.nomor_surat,
                  tgl_pemakaian: tglPakai,
                  pemohon: `${ticket.instansi} — ${ticket.nama_pengirim}`.slice(0, 150),
                  unit_pj: ticket.unit_tujuan || 'Sarpras/SAR',
                  status_booking: resolvedStatus,
                  updated_at: new Date().toISOString(),
                }
              : b
          )
        );
        await replaceCollectionItems('booking_fasilitas', nextBookingList);
        setBookingList(nextBookingList);
      } else {
        await handleCreateBooking({
          no_urut: uniquePair.no_urut,
          nomor_surat: uniquePair.nomor_surat,
          tiket_kode: ticket.kode_tiket,
          fasilitas: ticket.fasilitas,
          tgl_pengajuan: today,
          tgl_pemakaian: tglPakai,
          jam_mulai: jamMulai,
          jam_selesai: jamSelesai,
          pemohon: `${ticket.instansi} — ${ticket.nama_pengirim}`.slice(0, 150),
          unit_pj: ticket.unit_tujuan || 'Sarpras/SAR',
          keperluan: String(ticket.perihal || '').slice(0, 400),
          status_booking: resolvedStatus,
          sumber: 'Portal Tamu',
        });
      }

      await handleUpdateGuestTicket(ticket, {
        status_tiket: resolvedStatus === 'Disetujui' ? 'Disetujui' : 'Diproses',
        nomor_registrasi: uniquePair.nomor_surat,
        catatan_admin:
          ticket.catatan_admin ||
          (resolvedStatus === 'Disetujui'
            ? `Pengajuan peminjaman ${ticket.fasilitas} DISETUJUI dengan nomor izin ${uniquePair.nomor_surat}.`
            : `Slot jadwal sedang terisi; pengajuan Anda masuk Daftar Tunggu resmi (${uniquePair.nomor_surat}).`),
        _skipBookingSync: true,
      });
    } catch (error) {
      console.error('Gagal mengonversi tiket ke Booking Fasilitas:', error);
      showToast('error', error?.message || 'Gagal memindahkan tiket ke Booking Fasilitas.');
    }
  };

  const handleSaveSyaratKelulusan = async (record, { silent = false } = {}) => {
    if ((!canManageCrud && !isPustakawan) || !record?.id) return null;
    try {
      const exists = syaratKelulusanList.some((r) => String(r.id) === String(record.id));
      let saved = null;
      if (exists) {
        try {
          saved = await updateCollectionItem('syarat_kelulusan', record.id, record);
        } catch (err) {
          if (err?.status === 404) {
            saved = await createCollectionItem('syarat_kelulusan', record);
          } else {
            throw err;
          }
        }
      } else {
        saved = await createCollectionItem('syarat_kelulusan', record);
      }
      const finalRec = saved || record;
      mutationEpochRef.current += 1;
      lastDynamicSyncRef.current = Date.now();
      setSyaratKelulusanList((prev) => {
        const idx = prev.findIndex((r) => String(r.id) === String(finalRec.id));
        const next =
          idx >= 0
            ? prev.map((r, i) => (i === idx ? finalRec : r))
            : [finalRec, ...prev];
        try {
          window.localStorage.setItem('smktelkom_syarat_kelulusan_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (!silent) {
        showToast(
          'success',
          finalRec.id === 'settings-tracer-study'
            ? 'Link Tracer Study resmi sekolah berhasil disimpan & langsung aktif untuk siswa.'
            : finalRec.record_type === 'file_tagihan'
            ? `Berkas tagihan "${finalRec.judul || finalRec.file_name || ''}" berhasil diunggah.`
            : isPustakawan
            ? `Status tagihan buku perpustakaan ${finalRec.nama || ''} berhasil disimpan.`
            : `Status tagihan & syarat kelulusan ${finalRec.nama || ''} berhasil disimpan.`
        );
      }
      return finalRec;
    } catch (error) {
      console.error('Gagal menyimpan syarat kelulusan:', error);
      if (!silent) {
        showToast('error', error?.message || 'Gagal menyimpan data syarat kelulusan.');
      }
      throw error;
    }
  };

  const handleDeleteSyaratKelulusan = async (record) => {
    if ((!canManageCrud && !isPustakawan) || !record?.id) return false;
    const targetId = String(record.id);
    const snapshot = syaratKelulusanList;
    markPendingDelete('syarat_kelulusan', targetId);
    setSyaratKelulusanList((prev) => {
      const next = prev.filter((r) => String(r.id) !== targetId);
      try {
        window.localStorage.setItem('smktelkom_syarat_kelulusan_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    try {
      await deleteCollectionItem('syarat_kelulusan', targetId);
      mutationEpochRef.current += 1;
      lastDynamicSyncRef.current = Date.now();
      showToast('success', `Berkas "${record.judul || record.file_name || record.nama || ''}" berhasil dihapus.`);
      return true;
    } catch (error) {
      clearPendingDelete('syarat_kelulusan', targetId);
      setSyaratKelulusanList(snapshot);
      showToast('error', error?.message || 'Gagal menghapus data tagihan.');
      return false;
    }
  };

  const handleBulkSaveSyaratKelulusan = async (records, scope = 'all') => {
    if ((!canManageCrud && !isPustakawan) || !Array.isArray(records) || records.length === 0) {
      return null;
    }
    try {
      const effectiveScope = isPustakawan ? 'perpustakaan' : scope;
      const result = await bulkUpsertSyaratKelulusan(records, effectiveScope);
      const nextItems = Array.isArray(result?.items) ? result.items : null;
      if (nextItems) {
        mutationEpochRef.current += 1;
        lastDynamicSyncRef.current = Date.now();
        setSyaratKelulusanList(nextItems);
        try {
          window.localStorage.setItem('smktelkom_syarat_kelulusan_v1', JSON.stringify(nextItems));
        } catch {
          // ignore
        }
      }
      const updated = Number(result?.updatedCount || 0);
      const created = Number(result?.createdCount || 0);
      showToast(
        'success',
        `Upload tagihan berhasil disimpan (${updated} diperbarui, ${created} data baru).`
      );
      return result;
    } catch (error) {
      console.error('Gagal mengunggah data tagihan secara massal:', error);
      showToast('error', error?.message || 'Gagal mengunggah data tagihan.');
      throw error;
    }
  };

  const handleCreatePerjanjianKerja = async (payload) => {
    if (!canManageCrud) return null;
    try {
      const saved = await createCollectionItem('perjanjian_kerja', {
        ...payload,
        created_by: user?.nip || '',
      });
      if (saved) {
        mutationEpochRef.current += 1;
        lastDynamicSyncRef.current = Date.now();
        setPerjanjianKerjaList((prev) => [
          saved,
          ...prev.filter((item) => String(item.id) !== String(saved.id)),
        ]);
      }
      showToast('success', `Perjanjian Kerja "${payload.nama}" berhasil disimpan.`);
      return saved;
    } catch (error) {
      console.error('Gagal membuat Perjanjian Kerja:', error);
      showToast('error', error?.message || 'Gagal menyimpan Perjanjian Kerja.');
      throw error;
    }
  };

  const handleUpdatePerjanjianKerja = async (id, payload) => {
    if (!canManageCrud || !id) return null;
    try {
      const saved = await updateCollectionItem('perjanjian_kerja', id, payload);
      if (saved) {
        mutationEpochRef.current += 1;
        lastDynamicSyncRef.current = Date.now();
        setPerjanjianKerjaList((prev) =>
          prev.map((item) => (String(item.id) === String(id) ? saved : item))
        );
      }
      showToast('success', `Perjanjian Kerja "${payload.nama}" berhasil diperbarui.`);
      return saved;
    } catch (error) {
      console.error('Gagal memperbarui Perjanjian Kerja:', error);
      showToast('error', error?.message || 'Gagal memperbarui Perjanjian Kerja.');
      throw error;
    }
  };

  const handleDeletePerjanjianKerja = async (item) => {
    if (!canManageCrud || !item?.id) return;
    const targetId = String(item.id);
    const snapshot = perjanjianKerjaList;
    markPendingDelete('perjanjian_kerja', targetId);
    setPerjanjianKerjaList((prev) => prev.filter((r) => String(r.id) !== targetId));
    try {
      await deleteCollectionItem('perjanjian_kerja', targetId);
      mutationEpochRef.current += 1;
      lastDynamicSyncRef.current = Date.now();
      showToast('success', `Perjanjian Kerja "${item.nama || ''}" berhasil dihapus permanen.`);
    } catch (error) {
      clearPendingDelete('perjanjian_kerja', targetId);
      setPerjanjianKerjaList(snapshot);
      showToast('error', error?.message || 'Gagal menghapus Perjanjian Kerja.');
    }
  };

  const handlePrintPerjanjianKerja = useCallback((record) => {
    const html = buildPerjanjianKerjaPrintHtml(record);
    const jenisLabel =
      record?.jenis_kontrak === 'paruh_waktu'
        ? 'Tenaga Pendidik Paruh Waktu (17 Pasal + Pertelaan)'
        : 'Tenaga Profesional Full Time (10 Pasal + Pertelaan)';
    setPrintPreview({
      open: true,
      title: `Perjanjian Kerja — ${record?.nama || ''}`,
      subtitle: `${jenisLabel} · ${record?.nomor_surat || 'SMK Telkom Purwokerto'} · Atur Kop Surat & Kertas`,
      html,
      suratContext: { surat: record, mode: 'perjanjian_kerja' },
    });
  }, []);

  const handleCreateGuestLog = async (payload) => {
    if (!canManageCrud) return null;
    try {
      const kodeTiket = generateResiCode('TAMU', guestTickets);
      const saved = await createCollectionItem('permohonan_tamu', {
        id: kodeTiket,
        kode_tiket: kodeTiket,
        kategori_pemohon: payload.kategori_pemohon || 'tamu',
        jenis_layanan: 'Buku Tamu',
        is_buku_tamu: true,
        nama_pengirim: String(payload.nama_pengirim || '').trim(),
        kontak: String(payload.kontak || '').trim(),
        instansi: String(payload.instansi || '').trim() || 'Tamu Umum',
        unit_tujuan: payload.unit_tujuan || 'Umum/UM',
        perihal: String(payload.perihal || '').trim(),
        status_tiket: payload.status_tiket || 'Selesai',
        catatan_admin: null,
        nomor_registrasi: null,
        created_by: user?.nip || '',
      });
      if (saved) {
        mutationEpochRef.current += 1;
        lastDynamicSyncRef.current = Date.now();
        setGuestTickets((prev) => [saved, ...prev.filter((t) => String(t.id) !== String(saved.id))]);
      }
      showToast('success', `Data tamu "${payload.nama_pengirim}" berhasil dicatat permanen.`);
      return saved;
    } catch (error) {
      console.error('Gagal mencatat ringkasan tamu:', error);
      showToast('error', error?.message || 'Gagal mencatat data tamu.');
      throw error;
    }
  };

  const handleDeleteGuestTicket = async (ticket) => {
    const snapshot = guestTickets;
    const targetId = String(ticket.id || ticket.kode_tiket);
    markPendingDelete('permohonan_tamu', targetId);
    if (ticket.kode_tiket) markPendingDelete('permohonan_tamu', String(ticket.kode_tiket));
    setGuestTickets((prev) =>
      prev.filter(
        (t) => String(t.id || '') !== targetId && String(t.kode_tiket || '') !== String(ticket.kode_tiket || '')
      )
    );
    try {
      await deleteCollectionItem('permohonan_tamu', targetId);
      showToast('success', `Tiket ${ticket.kode_tiket} berhasil dihapus permanen.`);
    } catch (error) {
      console.error('Gagal menghapus tiket tamu:', error);
      clearPendingDelete('permohonan_tamu', targetId);
      if (ticket.kode_tiket) clearPendingDelete('permohonan_tamu', String(ticket.kode_tiket));
      setGuestTickets(snapshot);
      showToast('error', error?.message || 'Gagal menghapus tiket tamu.');
    }
  };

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
    const nomorOtomatisGuru = uniquePair.nomor_surat;

    const newTicketPayload = {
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
      catatan_admin: `Tercatat otomatis di Dashboard Tata Usaha & Rekapitulasi (${kategoriRekap}) dengan nomor draf ${nomorOtomatisGuru}.`,
      nomor_registrasi: nomorOtomatisGuru,
      submitted_by_nip: user?.nip || '',
    };

    const autoKeluarPayload = {
      id: `auto-guru-${kodeTiket}`,
      no_urut: uniquePair.no_urut,
      tgl_surat: today,
      unit_pengirim: unitTujuan,
      nomor_surat: nomorOtomatisGuru,
      ditujukan_kepada: `${newTicketPayload.nama_pengirim} (${newTicketPayload.instansi})`.slice(0, 150),
      lampiran: `Resi ${kodeTiket}`,
      perihal: newTicketPayload.perihal,
      sifat_surat: 'Biasa',
      status_surat: 'Menunggu TTD',
      kategori_rekap: kategoriRekap,
      kode_formulir: payload.kode_formulir || null,
      kode_tiket_sumber: kodeTiket,
      nama_pengirim: newTicketPayload.nama_pengirim,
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
    };

    // Simpan berurutan agar tidak terjadi race condition pada penulisan rekap_arsip di Cloud DB
    const savedTicket = await createCollectionItem('permohonan_tamu', newTicketPayload);
    const savedKeluar = await createCollectionItem('surat_keluar', autoKeluarPayload);

    if (savedKeluar) {
      setSuratKeluarList((prev) => sortSuratList([savedKeluar, ...prev]));
    }
    if (savedTicket) {
      setGuestTickets((prev) => [savedTicket, ...prev]);
    }

    const issuedNomor = savedKeluar?.nomor_surat || (canManageCrud ? nomorOtomatisGuru : 'Menunggu Penomoran TU');
    showToast(
      'success',
      `Pengajuan "${newTicketPayload.jenis_layanan}" tersimpan & masuk ke Agenda Keluar (${issuedNomor}) · Resi: ${kodeTiket}`
    );
    return savedTicket || newTicketPayload;
  };

  // ==================== KELOLA ADMIN & STAF (RBAC SERVER-SIDE) ====================

  const handleCreateAdmin = async (payload) => {
    if (!canManageAdmin) {
      showToast('error', 'Akses ditolak. Hanya Petugas Administrasi resmi yang dapat menambah akun.');
      return;
    }
    try {
      const saved = await createCollectionItem('pegawai', {
        nip: payload.nip,
        nama: payload.nama,
        unit: payload.unit,
        email: payload.email || '',
        role: payload.role,
        aktif: payload.aktif !== false,
        password: payload.password,
      });
      if (saved) {
        setAdminList((prev) => [saved, ...prev]);
      }
      showToast('success', `Akun "${payload.nama}" (NIP ${payload.nip}) berhasil ditambahkan.`);
    } catch (error) {
      console.error('Gagal menambah akun:', error);
      showToast('error', error?.message || 'Gagal menambah akun pegawai.');
      throw error;
    }
  };

  const handleUpdateAdmin = async (adminItem, payload) => {
    if (!canManageAdmin) {
      showToast('error', 'Akses ditolak. Hanya Petugas Administrasi resmi yang dapat mengubah akun.');
      return;
    }
    const prevNip = String(adminItem?.nip || '').trim();
    const nextNip = String(payload?.nip || '').trim();
    const nipChanged = Boolean(nextNip && prevNip.toLowerCase() !== nextNip.toLowerCase());
    const hasCustomPwd = Boolean(String(payload?.password || '').trim());
    try {
      const saved = await updateCollectionItem('pegawai', adminItem.id, {
        nama: payload.nama,
        nip: payload.nip,
        email: payload.email || '',
        unit: payload.unit,
        role: payload.role,
        aktif: payload.aktif !== false,
        password: payload.password || '',
      });
      if (saved) {
        setAdminList((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
      }
      if (nipChanged) {
        setDataGuruList((prev) =>
          prev.map((g) =>
            String(g.nip || '').trim().toLowerCase() === prevNip.toLowerCase()
              ? { ...g, nip: nextNip }
              : g
          )
        );
      }
      const syncMsg = hasCustomPwd
        ? `Akun & password baru "${payload.nama}" berhasil disimpan.`
        : nipChanged
          ? `NIP "${payload.nama}" diubah ke ${nextNip} — username & password login otomatis ikut diperbarui.`
          : `Data akun "${payload.nama}" diperbarui.`;
      showToast('success', syncMsg);
    } catch (error) {
      console.error('Gagal memperbarui akun:', error);
      showToast('error', error?.message || 'Gagal memperbarui akun pegawai.');
      throw error;
    }
  };

  const handleToggleAdminActive = async (adminItem) => {
    if (!canManageAdmin) return;
    await handleUpdateAdmin(adminItem, {
      nama: adminItem.nama,
      nip: adminItem.nip,
      email: adminItem.email || '',
      unit: adminItem.unit,
      role: adminItem.role || 'Admin TU',
      aktif: adminItem.aktif === false,
      password: '',
    });
  };

  const handleDeleteAdmin = async (adminItem) => {
    if (!canManageAdmin) {
      showToast('error', 'Akses ditolak. Hanya Petugas Administrasi resmi yang dapat menghapus akun.');
      return;
    }
    try {
      await deleteCollectionItem('pegawai', adminItem.id);
      setAdminList((prev) => prev.filter((a) => a.id !== adminItem.id));
      showToast('success', `Akun "${adminItem.nama}" dihapus.`);
    } catch (error) {
      console.error('Gagal menghapus akun admin:', error);
      showToast('error', error?.message || 'Gagal menghapus akun admin.');
    }
  };

  // ==================== DATA SISWA, DATA GURU & SERTIFIKAT ====================

  const handleCreateRombel = async (payload) => {
    try {
      const saved = await createCollectionItem('data_siswa', {
        ...payload,
        jumlah_l: Number(payload.jumlah_l) || 0,
        jumlah_p: Number(payload.jumlah_p) || 0,
      });
      if (saved) setDataSiswaList((prev) => [...prev, saved]);
      showToast('success', `Rombel ${payload.nama_rombel || payload.kelas} berhasil ditambahkan.`);
    } catch (error) {
      showToast('error', error?.message || 'Gagal menambah rombel siswa.');
    }
  };

  const handleUpdateRombel = async (target, payload) => {
    const targetId = typeof target === 'string' ? target : target?.id;
    try {
      const saved = await updateCollectionItem('data_siswa', targetId, {
        ...payload,
        jumlah_l: Number(payload.jumlah_l) || 0,
        jumlah_p: Number(payload.jumlah_p) || 0,
      });
      if (saved) setDataSiswaList((prev) => prev.map((r) => (r.id === saved.id ? saved : r)));
      showToast('success', `Data rombel ${payload.nama_rombel || payload.kelas} berhasil diperbarui.`);
    } catch (error) {
      showToast('error', error?.message || 'Gagal mengubah rombel siswa.');
    }
  };

  const handleDeleteRombel = async (target) => {
    try {
      await deleteCollectionItem('data_siswa', target.id);
      setDataSiswaList((prev) => prev.filter((r) => r.id !== target.id));
      showToast('success', `Rombel ${target.nama_rombel || target.kelas} telah dihapus.`);
    } catch (error) {
      showToast('error', error?.message || 'Gagal menghapus rombel siswa.');
    }
  };

  const handleCreateSiswaIndividu = async (payload) => {
    try {
      const saved = await createCollectionItem('data_siswa_individu', payload);
      if (saved) setDataSiswaIndividuList((prev) => [saved, ...prev]);
      showToast('success', `Siswa "${payload.nama}" (${payload.kelas}) berhasil ditambahkan & disinkronkan.`);
    } catch (error) {
      showToast('error', error?.message || 'Gagal menambah data siswa.');
    }
  };

  const handleUpdateSiswaIndividu = async (target, payload) => {
    try {
      const saved = await updateCollectionItem('data_siswa_individu', target.id, payload);
      if (saved) {
        setDataSiswaIndividuList((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      }
      showToast('success', `Data siswa "${payload.nama}" berhasil diperbarui & disinkronkan.`);
    } catch (error) {
      showToast('error', error?.message || 'Gagal memperbarui data siswa.');
    }
  };

  const handleDeleteSiswaIndividu = async (target) => {
    try {
      await deleteCollectionItem('data_siswa_individu', target.id);
      setDataSiswaIndividuList((prev) => prev.filter((s) => s.id !== target.id));
      showToast('success', `Data siswa "${target.nama}" telah dihapus.`);
    } catch (error) {
      showToast('error', error?.message || 'Gagal menghapus data siswa.');
    }
  };

  const handleBulkSyncSiswaIndividu = async (updatedList, metaOrCount) => {
    try {
      const isMeta = metaOrCount && typeof metaOrCount === 'object';
      const nextRombels = isMeta && Array.isArray(metaOrCount.nextRombels) ? metaOrCount.nextRombels : null;
      const summaryLabel = isMeta
        ? metaOrCount.summaryLabel
        : `${metaOrCount} NIS siswa berhasil diperbarui`;

      const tasks = [replaceCollectionItems('data_siswa_individu', updatedList)];
      if (nextRombels && nextRombels.length > 0) {
        tasks.push(replaceCollectionItems('data_siswa', nextRombels));
      }
      await Promise.all(tasks);

      setDataSiswaIndividuList(updatedList);
      if (nextRombels && nextRombels.length > 0) {
        setDataSiswaList(nextRombels);
      }
      showToast('success', `${summaryLabel} dan langsung tersinkron ke semua akun.`);
    } catch (error) {
      showToast('error', error?.message || 'Gagal mengunggah data siswa ke server.');
      throw error;
    }
  };

  const handleCreateGuru = async (payload) => {
    mutationEpochRef.current += 1;
    try {
      const saved = await createCollectionItem('data_guru', {
        no: dataGuruList.length + 1,
        ...payload,
      });
      if (saved) setDataGuruList((prev) => [...prev, saved]);
      if (payload?.nip && payload.nip.trim() !== '-') {
        fetchCollection('pegawai')
          .then((rows) => {
            if (Array.isArray(rows)) setAdminList(rows);
          })
          .catch(() => {});
      }
      showToast(
        'success',
        payload?.nip && payload.nip.trim() !== '-'
          ? `Data guru "${payload.nama}" & akun login (NIP ${payload.nip.trim()}) berhasil ditambahkan.`
          : `Data guru "${payload.nama}" berhasil ditambahkan.`
      );
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal menambah data guru.');
      throw error;
    }
  };

  const handleUpdateGuru = async (target, payload) => {
    mutationEpochRef.current += 1;
    const prevNip = String(target?.nip || '').trim();
    const nextNip = String(payload?.nip || '').trim();
    const nipChanged = Boolean(nextNip && nextNip !== '-' && prevNip.toLowerCase() !== nextNip.toLowerCase());
    const hasCustomPwd = Boolean(String(payload?.login_password || '').trim());
    try {
      const saved = await updateCollectionItem('data_guru', target.id, payload);
      if (saved) setDataGuruList((prev) => prev.map((g) => (g.id === saved.id ? saved : g)));
      if (nipChanged || hasCustomPwd) {
        fetchCollection('pegawai')
          .then((rows) => {
            if (Array.isArray(rows)) setAdminList(rows);
          })
          .catch(() => {});
      }
      const msg = hasCustomPwd
        ? `Data & password login guru "${payload.nama}" berhasil diperbarui.`
        : nipChanged
          ? `NIP guru "${payload.nama}" diubah ke ${nextNip} — username & password login otomatis ikut diperbarui.`
          : `Data guru "${payload.nama}" berhasil diperbarui.`;
      showToast('success', msg);
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal mengubah data guru.');
      throw error;
    }
  };

  const handleDeleteGuru = async (target) => {
    mutationEpochRef.current += 1;
    try {
      await deleteCollectionItem('data_guru', target.id);
      setDataGuruList((prev) => prev.filter((g) => g.id !== target.id));
      showToast('success', `Data guru "${target.nama}" telah dihapus.`);
    } catch (error) {
      showToast('error', error?.message || 'Gagal menghapus data guru.');
      throw error;
    }
  };

  const handleCreateSertifikat = async (payload) => {
    mutationEpochRef.current += 1;
    try {
      const saved = await createCollectionItem('sertifikat_guru', {
        ...payload,
        status_verifikasi: canManageCrud ? 'Terverifikasi' : 'Menunggu Verifikasi',
        catatan_verifikasi: canManageCrud ? 'Diinput langsung oleh Petugas Administrasi.' : '',
        created_by_nip: user?.nip || '',
      });
      if (saved) setSertifikatList((prev) => [saved, ...prev]);
      showToast('success', `Sertifikat "${payload.nama_pelatihan}" berhasil disimpan.`);
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal menyimpan sertifikat.');
      throw error;
    }
  };

  const handleUpdateSertifikat = async (id, payload) => {
    const existing = sertifikatList.find((s) => s.id === id);
    if (!existing) return;
    mutationEpochRef.current += 1;
    const updatedStatus = canManageCrud ? existing.status_verifikasi : 'Menunggu Verifikasi';
    try {
      const saved = await updateCollectionItem('sertifikat_guru', id, {
        ...payload,
        status_verifikasi: updatedStatus,
      });
      if (saved) setSertifikatList((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      showToast('success', `Data sertifikat "${payload.nama_pelatihan}" berhasil diperbarui.`);
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal memperbarui sertifikat.');
      throw error;
    }
  };

  const handleVerifySertifikat = async (id, { status_verifikasi, catatan_verifikasi }) => {
    if (!canManageCrud) {
      showToast('error', 'Hanya Petugas Administrasi yang berwenang memverifikasi sertifikat.');
      return;
    }
    mutationEpochRef.current += 1;
    try {
      const saved = await updateCollectionItem('sertifikat_guru', id, {
        status_verifikasi,
        catatan_verifikasi,
        verified_by: user?.nama || 'Petugas Administrasi',
        verified_at: new Date().toISOString(),
      });
      if (saved) setSertifikatList((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      showToast('success', `Status sertifikat diperbarui menjadi "${status_verifikasi}".`);
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal memverifikasi sertifikat.');
      throw error;
    }
  };

  const handleDeleteSertifikat = async (target) => {
    const snapshot = sertifikatList;
    const targetId = String(target.id);
    markPendingDelete('sertifikat_guru', targetId);
    setSertifikatList((prev) => prev.filter((s) => String(s.id) !== targetId));
    try {
      await deleteCollectionItem('sertifikat_guru', targetId);
      showToast('success', `Sertifikat "${target.nama_pelatihan}" telah dihapus permanen.`);
    } catch (error) {
      clearPendingDelete('sertifikat_guru', targetId);
      setSertifikatList(snapshot);
      showToast('error', error?.message || 'Gagal menghapus sertifikat.');
    }
  };

  // ==================== PENGANTAR LOMBA (KARYAWAN -> ACC PETUGAS ADMINISTRASI) ====================

  const handleCreatePengantarLomba = async (payload) => {
    try {
      const isDirectAdmin = canManageCrud;
      const saved = await createCollectionItem('pengantar_lomba', {
        ...payload,
        nip_pemohon: payload.nip_pemohon || user?.nip || '',
        nama_pemohon: payload.nama_pemohon || user?.nama || '',
        status_surat: isDirectAdmin ? payload.status_surat || 'Disetujui' : 'Menunggu ACC',
        nomor_surat: isDirectAdmin ? payload.nomor_surat || '' : '',
        no_urut: isDirectAdmin ? payload.no_urut || '' : '',
        ...(isDirectAdmin
          ? {
              diproses_oleh: user?.nama || 'Petugas Administrasi',
              diproses_pada: new Date().toISOString(),
            }
          : {}),
        created_by: user?.nip || '',
      });
      if (saved) {
        setPengantarLombaList((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
      }
      showToast(
        'success',
        isDirectAdmin
          ? `Surat Pengantar Lomba/Kegiatan Siswa berhasil dibuat (${saved?.nomor_surat || saved?.status_surat || 'Disetujui'}).`
          : 'Pengajuan Surat Pengantar Lomba/Kegiatan Siswa berhasil dikirim dan menunggu ACC Petugas Administrasi.'
      );
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal mengirim pengajuan pengantar lomba/kegiatan siswa.');
      throw error;
    }
  };

  const handleUpdatePengantarLomba = async (item, payload) => {
    try {
      const saved = await updateCollectionItem('pengantar_lomba', item.id, payload);
      if (saved) {
        setPengantarLombaList((prev) => prev.map((row) => (row.id === saved.id ? saved : row)));
      }
      showToast('success', 'Data Surat Pengantar Lomba/Kegiatan Siswa berhasil diperbarui.');
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal memperbarui pengantar lomba/kegiatan siswa.');
      throw error;
    }
  };

  const handleProcessPengantarLomba = async (item, updates) => {
    try {
      const saved = await updateCollectionItem('pengantar_lomba', item.id, {
        ...updates,
        diproses_oleh: user?.nama || 'Petugas Administrasi',
        diproses_pada: new Date().toISOString(),
      });
      if (saved) {
        setPengantarLombaList((prev) => prev.map((row) => (row.id === saved.id ? saved : row)));
      }
      showToast(
        'success',
        `Pengantar Lomba/Kegiatan Siswa "${item.perihal}" diperbarui menjadi "${updates.status_surat}".`
      );
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal memproses ACC Pengantar Lomba/Kegiatan Siswa.');
      throw error;
    }
  };

  const handleDeletePengantarLomba = async (target) => {
    const snapshot = pengantarLombaList;
    const targetId = String(target.id);
    markPendingDelete('pengantar_lomba', targetId);
    setPengantarLombaList((prev) => prev.filter((item) => String(item.id) !== targetId));
    try {
      await deleteCollectionItem('pengantar_lomba', targetId);
      showToast('success', `Pengajuan Pengantar Lomba/Kegiatan Siswa "${target.perihal}" telah dihapus permanen.`);
    } catch (error) {
      clearPendingDelete('pengantar_lomba', targetId);
      setPengantarLombaList(snapshot);
      showToast('error', error?.message || 'Gagal menghapus pengantar lomba/kegiatan siswa.');
    }
  };

  const handlePrintPengantarLomba = useCallback(async (item) => {
    const contextSurat = { ...item, jenis_template: 'pengantar_lomba' };
    const payload = `SMKTEL-PWT|PENGANTAR_LOMBA|NO:${item.nomor_surat || '-'}|KEGIATAN:${item.nama_kegiatan || '-'}|TGL:${item.tgl_surat || '-'}`;
    const qrSvg = await generateQrSvg(payload, 84);
    const html = buildSuratResmiPrintHtml({
      surat: contextSurat,
      mode: 'pengantar_lomba',
      qrSvg,
    });
    setPrintPreview({
      open: true,
      title: `Surat Pengantar Lomba/Kegiatan Siswa — ${item.nomor_surat || item.perihal || ''}`,
      subtitle: 'Template Resmi Surat Pengantar Lomba/Kegiatan Siswa · Atur Jarak Kop Fisik & Penandatangan',
      html,
      suratContext: { surat: contextSurat, mode: 'pengantar_lomba', qrSvg },
    });
  }, []);

  // ==================== SURAT DISPEN SISWA (KARYAWAN -> ACC PETUGAS ADMINISTRASI) ====================

  const handleCreateDispenSiswa = async (payload) => {
    try {
      const isDirectAdmin = canManageCrud;
      const saved = await createCollectionItem('dispen_siswa', {
        ...payload,
        nip_pemohon: payload.nip_pemohon || user?.nip || '',
        nama_pemohon: payload.nama_pemohon || user?.nama || '',
        status_surat: isDirectAdmin ? payload.status_surat || 'Disetujui' : 'Menunggu ACC',
        nomor_surat: isDirectAdmin ? payload.nomor_surat || '' : '',
        no_urut: isDirectAdmin ? payload.no_urut || '' : '',
        ...(isDirectAdmin
          ? {
              diproses_oleh: user?.nama || 'Petugas Administrasi',
              diproses_pada: new Date().toISOString(),
            }
          : {}),
        created_by: user?.nip || '',
      });
      if (saved) {
        setDispenSiswaList((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
      }
      showToast(
        'success',
        isDirectAdmin
          ? `Surat Dispen Siswa berhasil dibuat (${saved?.nomor_surat || saved?.status_surat || 'Disetujui'}).`
          : 'Pengajuan Surat Dispen Siswa berhasil dikirim dan menunggu ACC Petugas Administrasi.'
      );
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal mengirim pengajuan surat dispen siswa.');
      throw error;
    }
  };

  const handleUpdateDispenSiswa = async (item, payload) => {
    try {
      const saved = await updateCollectionItem('dispen_siswa', item.id, payload);
      if (saved) {
        setDispenSiswaList((prev) => prev.map((row) => (row.id === saved.id ? saved : row)));
      }
      showToast('success', 'Data Surat Dispen Siswa berhasil diperbarui.');
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal memperbarui surat dispen siswa.');
      throw error;
    }
  };

  const handleProcessDispenSiswa = async (item, updates) => {
    try {
      const saved = await updateCollectionItem('dispen_siswa', item.id, {
        ...updates,
        diproses_oleh: user?.nama || 'Petugas Administrasi',
        diproses_pada: new Date().toISOString(),
      });
      if (saved) {
        setDispenSiswaList((prev) => prev.map((row) => (row.id === saved.id ? saved : row)));
      }
      showToast(
        'success',
        `Surat Dispen Siswa "${item.perihal}" diperbarui menjadi "${updates.status_surat}".`
      );
      return saved;
    } catch (error) {
      showToast('error', error?.message || 'Gagal memproses ACC Surat Dispen Siswa.');
      throw error;
    }
  };

  const handleDeleteDispenSiswa = async (target) => {
    const snapshot = dispenSiswaList;
    const targetId = String(target.id);
    markPendingDelete('dispen_siswa', targetId);
    setDispenSiswaList((prev) => prev.filter((item) => String(item.id) !== targetId));
    try {
      await deleteCollectionItem('dispen_siswa', targetId);
      showToast('success', `Pengajuan Surat Dispen Siswa "${target.perihal}" telah dihapus permanen.`);
    } catch (error) {
      clearPendingDelete('dispen_siswa', targetId);
      setDispenSiswaList(snapshot);
      showToast('error', error?.message || 'Gagal menghapus surat dispen siswa.');
    }
  };

  const handlePrintDispenSiswa = useCallback(async (item) => {
    const contextSurat = { ...item, jenis_template: 'dispen_siswa' };
    const payload = `SMKTEL-PWT|DISPEN_SISWA|NO:${item.nomor_surat || '-'}|KEGIATAN:${item.nama_kegiatan || '-'}|TGL:${item.tgl_surat || '-'}`;
    const qrSvg = await generateQrSvg(payload, 84);
    const html = buildSuratResmiPrintHtml({
      surat: contextSurat,
      mode: 'dispen_siswa',
      qrSvg,
    });
    setPrintPreview({
      open: true,
      title: `Surat Dispen Siswa — ${item.nomor_surat || item.perihal || ''}`,
      subtitle: 'Template Resmi Surat Dispen Siswa · Atur Jarak Kop Fisik & Penandatangan',
      html,
      suratContext: { surat: contextSurat, mode: 'dispen_siswa', qrSvg },
    });
  }, []);

  // ==================== CETAK & DISPOSISI PREFILL ====================

  const handleOpenDisposisiFromSurat = (surat) => {
    if (!isKepsek && !isWaka && isKepalaTU) {
      navigateToView('disposisi-unit');
      setMobileNavOpen(false);
      return;
    }
    setDisposisiPrefill(surat);
    navigateToView('disposisi');
    setMobileNavOpen(false);
  };

  const handleOpenPrintPreview = useCallback(({ title, subtitle, html, suratContext = null }) => {
    setPrintPreview({ open: true, title, subtitle, html, suratContext });
  }, []);

  const handlePrintSurat = useCallback(async (mode, surat) => {
    const payload = `SMKTEL-PWT|${mode === 'masuk' ? 'AGENDA_MASUK' : 'SURAT_KELUAR'}|NO:${surat.nomor_surat || '-'}|UNIT:${surat.unit_pengirim || '-'}|TGL:${surat.tgl_surat || '-'}`;
    const qrSvg = await generateQrSvg(payload, 84);
    const html = buildSuratResmiPrintHtml({ surat, mode, qrSvg });
    setPrintPreview({
      open: true,
      title: `Cetak ${mode === 'masuk' ? 'Lembar Registrasi Masuk' : 'Surat Resmi'} — ${surat.nomor_surat || ''}`,
      subtitle:
        mode === 'masuk'
          ? 'Lembar Registrasi Agenda Surat Masuk SMK Telkom Purwokerto'
          : 'Format Resmi SMK Telkom Purwokerto · Pilih Penandatangan (KS / Waka / POH KS)',
      html,
      suratContext: { surat, mode, qrSvg },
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

  const handlePrintPermintaanTicket = useCallback(async (ticket) => {
    const kode = String(ticket?.kode_formulir || ticket?.kode_layanan || '').trim().toLowerCase();
    const layananText = `${ticket?.jenis_layanan || ''} ${ticket?.perihal || ''}`.toLowerCase();
    const isSiswaAktif =
      kode === 'surat-siswa-aktif' ||
      layananText.includes('siswa aktif');
    const isPenggantiKartuPelajar =
      kode === 'pengganti-kartu-pelajar' ||
      layananText.includes('kartu pelajar');
    const isTidakAdaUn =
      kode === 'tidak-ada-un' ||
      layananText.includes('tidak ada un') ||
      layananText.includes('skhun');
    const isKartuSyaratIjazah =
      kode === 'kartu-syarat-ijazah' ||
      layananText.includes('kartu syarat') ||
      layananText.includes('pengambilan ijazah') ||
      layananText.includes('pengambilan ijasah') ||
      layananText.includes('dokumen kelulusan') ||
      layananText.includes('tracer study');
    const isSkkbAlumni =
      kode === 'surat-skkb-alumni' ||
      layananText.includes('skkb alumni') ||
      ((layananText.includes('skkb') || layananText.includes('kelakuan baik')) &&
        layananText.includes('alumni'));
    const isSkkbUtbk =
      !isSkkbAlumni &&
      (kode === 'surat-skkb-utbk' ||
        layananText.includes('skkb utbk') ||
        (layananText.includes('skkb') && layananText.includes('utbk')));
    const isSkkbTelu =
      !isSkkbAlumni &&
      !isSkkbUtbk &&
      (kode === 'surat-skkb-telu' ||
        layananText.includes('skkb tel-u') ||
        layananText.includes('skkb telu') ||
        (layananText.includes('skkb') && layananText.includes('tel')));
    const isMahasiswaPenelitian =
      kode === 'mahasiswa-penelitian' ||
      layananText.includes('mahasiswa penelitian') ||
      (layananText.includes('penelitian') && !layananText.includes('observasi'));
    const isMahasiswaObservasi =
      !isMahasiswaPenelitian &&
      (kode === 'permintaan-surat-mahasiswa' ||
        layananText.includes('observasi') ||
        ticket?.kategori_pemohon === 'mahasiswa');

    if (isKartuSyaratIjazah) {
      const contextSurat = {
        ...ticket,
        jenis_template: 'kartu_syarat_ijazah',
        nomor_surat: ticket.nomor_registrasi || ticket.nomor_surat || ticket.kode_tiket || '',
      };
      const payload = `SMKTEL-PWT|KARTU_SYARAT_IJAZAH|NO:${contextSurat.nomor_surat || ticket.kode_tiket || '-'}|NAMA:${ticket.nama_pengirim || '-'}`;
      const qrSvg = await generateQrSvg(payload, 84);
      const html = buildSuratResmiPrintHtml({
        surat: contextSurat,
        mode: 'kartu_syarat_ijazah',
        qrSvg,
      });
      setPrintPreview({
        open: true,
        title: `Kartu Syarat Pengambilan Dokumen Kelulusan — ${ticket.nama_pengirim || ticket.nama || ''}`,
        subtitle: 'Administrasi · Perpustakaan (Bebas Perpustakaan) · Tracer Study — Atur Blanko / Cetak / Unduh Word',
        html,
        suratContext: { surat: contextSurat, mode: 'kartu_syarat_ijazah', qrSvg },
      });
      return;
    }

    if (isSiswaAktif) {
      const contextSurat = {
        ...ticket,
        jenis_template: 'siswa_aktif',
        nomor_surat: ticket.nomor_registrasi || ticket.nomor_surat || '',
      };
      const payload = `SMKTEL-PWT|SISWA_AKTIF|NO:${contextSurat.nomor_surat || ticket.kode_tiket || '-'}|NAMA:${ticket.nama_pengirim || '-'}`;
      const qrSvg = await generateQrSvg(payload, 84);
      const html = buildSuratResmiPrintHtml({
        surat: contextSurat,
        mode: 'siswa_aktif',
        qrSvg,
      });
      setPrintPreview({
        open: true,
        title: `Surat Keterangan Siswa Aktif — ${contextSurat.nomor_surat || ticket.nama_pengirim || ''}`,
        subtitle: 'Template Resmi Surat Keterangan Siswa Aktif · Atur Jarak Kop Fisik & Penandatangan',
        html,
        suratContext: { surat: contextSurat, mode: 'siswa_aktif', qrSvg },
      });
      return;
    }

    if (isPenggantiKartuPelajar) {
      const contextSurat = {
        ...ticket,
        jenis_template: 'pengganti_kartu_pelajar',
        nomor_surat: ticket.nomor_registrasi || ticket.nomor_surat || '',
      };
      const payload = `SMKTEL-PWT|PENGGANTI_KARTU_PELAJAR|NO:${contextSurat.nomor_surat || ticket.kode_tiket || '-'}|NAMA:${ticket.nama_pengirim || '-'}`;
      const qrSvg = await generateQrSvg(payload, 84);
      const html = buildSuratResmiPrintHtml({
        surat: contextSurat,
        mode: 'pengganti_kartu_pelajar',
        qrSvg,
      });
      setPrintPreview({
        open: true,
        title: `Surat Pengganti Kartu Pelajar — ${contextSurat.nomor_surat || ticket.nama_pengirim || ''}`,
        subtitle: 'Template Resmi Surat Pengganti Kartu Pelajar · Atur Jarak Kop Fisik & Penandatangan',
        html,
        suratContext: { surat: contextSurat, mode: 'pengganti_kartu_pelajar', qrSvg },
      });
      return;
    }

    if (isSkkbAlumni) {
      const contextSurat = {
        ...ticket,
        jenis_template: 'skkb_alumni',
        nomor_surat: ticket.nomor_registrasi || ticket.nomor_surat || '',
      };
      const payload = `SMKTEL-PWT|SKKB_ALUMNI|NO:${contextSurat.nomor_surat || ticket.kode_tiket || '-'}|NAMA:${ticket.nama_pengirim || '-'}`;
      const qrSvg = await generateQrSvg(payload, 84);
      const html = buildSuratResmiPrintHtml({
        surat: contextSurat,
        mode: 'skkb_alumni',
        qrSvg,
      });
      setPrintPreview({
        open: true,
        title: `Surat SKKB Alumni — ${contextSurat.nomor_surat || ticket.nama_pengirim || ''}`,
        subtitle: 'Template Resmi Surat SKKB Alumni · Atur Jarak Kop Fisik & Penandatangan',
        html,
        suratContext: { surat: contextSurat, mode: 'skkb_alumni', qrSvg },
      });
      return;
    }

    if (isSkkbTelu) {
      const contextSurat = {
        ...ticket,
        jenis_template: 'skkb_telu',
        nomor_surat: ticket.nomor_registrasi || ticket.nomor_surat || '',
      };
      const payload = `SMKTEL-PWT|SKKB_TELU|NO:${contextSurat.nomor_surat || ticket.kode_tiket || '-'}|NAMA:${ticket.nama_pengirim || '-'}`;
      const qrSvg = await generateQrSvg(payload, 84);
      const html = buildSuratResmiPrintHtml({
        surat: contextSurat,
        mode: 'skkb_telu',
        qrSvg,
      });
      setPrintPreview({
        open: true,
        title: `Surat SKKB Tel-U — ${contextSurat.nomor_surat || ticket.nama_pengirim || ''}`,
        subtitle: 'Template Resmi Surat SKKB Tel-U (Lulusan) · Atur Jarak Kop Fisik & Penandatangan',
        html,
        suratContext: { surat: contextSurat, mode: 'skkb_telu', qrSvg },
      });
      return;
    }

    if (isSkkbUtbk) {
      const contextSurat = {
        ...ticket,
        jenis_template: 'skkb_utbk',
        nomor_surat: ticket.nomor_registrasi || ticket.nomor_surat || '',
      };
      const payload = `SMKTEL-PWT|SKKB_UTBK|NO:${contextSurat.nomor_surat || ticket.kode_tiket || '-'}|NAMA:${ticket.nama_pengirim || '-'}`;
      const qrSvg = await generateQrSvg(payload, 84);
      const html = buildSuratResmiPrintHtml({
        surat: contextSurat,
        mode: 'skkb_utbk',
        qrSvg,
      });
      setPrintPreview({
        open: true,
        title: `Surat SKKB UTBK — ${contextSurat.nomor_surat || ticket.nama_pengirim || ''}`,
        subtitle: 'Template Resmi Surat SKKB UTBK (Siswa Aktif + Kotak Pas Foto 4x6) · Atur Jarak Kop Fisik & Penandatangan',
        html,
        suratContext: { surat: contextSurat, mode: 'skkb_utbk', qrSvg },
      });
      return;
    }

    if (isTidakAdaUn) {
      const contextSurat = {
        ...ticket,
        jenis_template: 'tidak_ada_un',
        nomor_surat: ticket.nomor_registrasi || ticket.nomor_surat || '',
      };
      const payload = `SMKTEL-PWT|TIDAK_ADA_UN|NO:${contextSurat.nomor_surat || ticket.kode_tiket || '-'}|NAMA:${ticket.nama_pengirim || '-'}`;
      const qrSvg = await generateQrSvg(payload, 84);
      const html = buildSuratResmiPrintHtml({
        surat: contextSurat,
        mode: 'tidak_ada_un',
        qrSvg,
      });
      setPrintPreview({
        open: true,
        title: `Surat Keterangan Tidak Ada UN / SKHUN — ${contextSurat.nomor_surat || ticket.nama_pengirim || ''}`,
        subtitle: 'Template Resmi Surat Keterangan Tidak Ada UN / SKHUN · Atur Jarak Kop Fisik & Penandatangan',
        html,
        suratContext: { surat: contextSurat, mode: 'tidak_ada_un', qrSvg },
      });
      return;
    }

    if (isMahasiswaPenelitian) {
      const contextSurat = {
        ...ticket,
        jenis_template: 'mahasiswa_penelitian',
        nomor_surat: ticket.nomor_registrasi || ticket.nomor_surat || '',
      };
      const payload = `SMKTEL-PWT|MAHASISWA_PENELITIAN|NO:${contextSurat.nomor_surat || ticket.kode_tiket || '-'}|NAMA:${ticket.nama_pengirim || '-'}`;
      const qrSvg = await generateQrSvg(payload, 84);
      const html = buildSuratResmiPrintHtml({
        surat: contextSurat,
        mode: 'mahasiswa_penelitian',
        qrSvg,
      });
      setPrintPreview({
        open: true,
        title: `Surat Keterangan Mahasiswa Penelitian — ${contextSurat.nomor_surat || ticket.nama_pengirim || ''}`,
        subtitle: 'Template Resmi Mahasiswa Penelitian / Riset Individu · Atur Jarak Kop Fisik & Penandatangan',
        html,
        suratContext: { surat: contextSurat, mode: 'mahasiswa_penelitian', qrSvg },
      });
      return;
    }

    if (isMahasiswaObservasi) {
      const contextSurat = {
        ...ticket,
        jenis_template: 'mahasiswa_observasi',
        nomor_surat: ticket.nomor_registrasi || ticket.nomor_surat || '',
      };
      const payload = `SMKTEL-PWT|MAHASISWA_OBSERVASI|NO:${contextSurat.nomor_surat || ticket.kode_tiket || '-'}|NAMA:${ticket.nama_pengirim || '-'}`;
      const qrSvg = await generateQrSvg(payload, 84);
      const html = buildSuratResmiPrintHtml({
        surat: contextSurat,
        mode: 'mahasiswa_observasi',
        qrSvg,
      });
      setPrintPreview({
        open: true,
        title: `Surat Keterangan Mahasiswa Observasi — ${contextSurat.nomor_surat || ticket.nama_pengirim || ''}`,
        subtitle: 'Template Resmi Surat Mahasiswa Observasi · Atur Jarak Kop Fisik & Penandatangan',
        html,
        suratContext: { surat: contextSurat, mode: 'mahasiswa_observasi', qrSvg },
      });
      return;
    }

    const payload = `SMKTEL-PWT|RESI:${ticket.kode_tiket || '-'}|STATUS:${ticket.status_tiket || 'Diajukan'}`;
    const qrSvg = await generateQrSvg(payload, 84);
    const html = buildBuktiResiPrintHtml({ ticket, qrSvg });
    setPrintPreview({
      open: true,
      title: `Pratinjau Permintaan Surat — ${ticket.kode_tiket || ''}`,
      subtitle: `${ticket.jenis_layanan || 'Permintaan Surat'} · SMK Telkom Purwokerto`,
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

  const tagihanPerpusPendingCount = useMemo(
    () =>
      (syaratKelulusanList || []).filter(
        (r) =>
          r &&
          r.id !== 'settings-tracer-study' &&
          r.record_type !== 'config' &&
          r.record_type !== 'file_tagihan' &&
          r.perpustakaan_status === 'ada_tagihan'
      ).length,
    [syaratKelulusanList]
  );

  const kelolaTagihanPendingCount = useMemo(
    () =>
      (syaratKelulusanList || []).filter(
        (r) =>
          r &&
          r.id !== 'settings-tracer-study' &&
          r.record_type !== 'config' &&
          r.record_type !== 'file_tagihan' &&
          (r.administrasi_status === 'ada_tagihan' ||
            r.perpustakaan_status === 'ada_tagihan' ||
            r.tracer_study_status === 'menunggu_verifikasi')
      ).length,
    [syaratKelulusanList]
  );

  // Label breadcrumb header atas
  const currentBreadcrumbLabel =
    activeView === 'meja-kepsek'
      ? 'Meja Kepala Sekolah'
      : activeView === 'tagihan-perpustakaan'
      ? 'Tagihan Buku Perpus'
      : activeView === 'kelola-tagihan'
      ? 'Kelola Tagihan & Link Tracer Study'
      : activeView === 'perjanjian-kerja'
      ? 'Perjanjian Kerja'
      : activeView === 'pengajuan-surat'
      ? 'Pengajuan Surat'
      : activeView === 'pengantar-lomba'
      ? 'Pengantar Lomba/Kegiatan Siswa'
      : activeView === 'dispen-siswa'
      ? 'Surat Dispen Siswa'
      : activeView === 'sertifikat-guru-tpa'
      ? 'Sertifikat Guru & TPA'
      : activeView === 'disposisi-unit'
      ? isReceiver
        ? `ACC & Disposisi (${user?.jabatan || user?.unit})`
        : 'Tugas & Disposisi'
      : activeView === 'dashboard'
      ? 'Ringkasan'
      : activeView === 'agenda-masuk'
      ? 'Surat Masuk'
      : activeView === 'agenda-keluar'
      ? 'Surat Keluar'
      : activeView === 'disposisi'
      ? 'Disposisi'
      : activeView === 'permintaan-surat' || activeView === 'permohonan-tamu'
      ? 'Permintaan Surat'
      : activeView === 'rekapitulasi'
      ? 'Rekapitulasi'
      : activeView === 'data-siswa'
      ? 'Data Siswa'
      : activeView === 'data-guru'
      ? 'Data Guru'
      : 'Kelola Admin';

  return (
    <div className="min-h-screen bg-[#F6F7FA] text-zinc-900 flex relative">
      {/* Sidebar Desktop + Drawer Mobile */}
      <DashboardSidebar
        user={user}
        activeView={activeView}
        unitFilter={unitFilter}
        defaultHomeView={defaultHomeView}
        isKepsek={isKepsek}
        isWaka={isWaka}
        isKepalaTU={isKepalaTU}
        isPustakawan={isPustakawan}
        isStafUnit={isStafUnit}
        canManageAdmin={canManageAdmin}
        tagihanPerpusCount={tagihanPerpusPendingCount}
        kelolaTagihanCount={kelolaTagihanPendingCount}
        suratMasukCount={stats.totalMasuk}
        suratKeluarCount={stats.totalKeluar}
        unitCountsMasuk={stats.masukUnitCounts}
        unitCountsKeluar={stats.keluarUnitCounts}
        notifBadges={notifBadges}
        myPendingSuratCount={myPendingSuratCount}
        mobileNavOpen={mobileNavOpen}
        onCloseMobileNav={() => setMobileNavOpen(false)}
        onNavigate={handleNavigate}
        onOpenBookUnit={handleOpenBookUnit}
        onOpenTutorial={() => setTutorialOpen(true)}
        onGoToLobby={onGoToLobby}
        onOpenChangePassword={() => setChangePasswordOpen(true)}
        onLogout={logout}
      />

      {/* Area Utama Kanan dengan Latar Sketsa Arsitektur Gedung SMK Telkom + Efek Cahaya Halus */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen relative overflow-x-clip">
        {/* Lapisan Latar Belakang Artistik: Grid Arsitektur + Pendaran Cahaya + Sketsa Gedung SMK Telkom */}
        <div
          className="fixed inset-y-0 right-0 left-0 lg:left-[260px] pointer-events-none select-none z-0 overflow-hidden"
          aria-hidden="true"
        >
          {/* Grid koordinat arsitektur super tipis */}
          <div className="absolute inset-0 telkom-blueprint-grid opacity-80" />

          {/* Dua pendaran cahaya merah-mawar lembut yang bernapas perlahan */}
          <div
            className="animate-orb-slow absolute -top-28 -right-24 w-[460px] h-[460px] rounded-full blur-3xl opacity-[0.14]"
            style={{
              background: 'radial-gradient(circle, rgba(205,11,32,0.55) 0%, rgba(251,113,133,0.18) 50%, transparent 72%)',
            }}
          />
          <div
            className="animate-orb-slow-alt absolute top-1/3 -left-28 w-[380px] h-[380px] rounded-full blur-3xl opacity-[0.09]"
            style={{
              background: 'radial-gradient(circle, rgba(205,11,32,0.45) 0%, rgba(253,224,71,0.12) 55%, transparent 72%)',
            }}
          />

          {/* Sketsa Arsitektur Gedung & Gerbang SMK Telkom Purwokerto */}
          <div
            className="absolute inset-x-0 bottom-0 h-[56vh] min-h-[340px] max-h-[540px] flex items-end justify-center"
            style={{
              WebkitMaskImage:
                'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.88) 58%, rgba(0,0,0,0) 100%)',
              maskImage:
                'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.88) 58%, rgba(0,0,0,0) 100%)',
            }}
          >
            <img
              src="/assets/telkom-building-sketch.jpg"
              alt=""
              className="w-full max-w-[1380px] h-full object-cover object-bottom mix-blend-multiply opacity-[0.19]"
            />
          </div>
        </div>

        {/* Topbar Full-Width Rapi — Mode Aplikasi Mobile (h-14/h-15 ramah lansia) & Desktop (h-16) */}
        <header
          className={`sticky top-0 z-30 ${
            isStafUnit ? 'h-15 lg:h-16' : 'h-14 lg:h-16'
          } bg-white/95 backdrop-blur-xl border-b border-zinc-200/80 shadow-[0_6px_24px_-18px_rgba(15,23,42,0.14)]`}
        >
          <div className="h-full w-full px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2.5 sm:gap-6">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              {isStafUnit ? (
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Buka menu utama"
                  className="lg:hidden inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#CD0B20] text-white text-[14px] font-bold shadow-xs active:scale-95 shrink-0 transition-transform cursor-pointer"
                >
                  <Menu className="w-4.5 h-4.5" aria-hidden="true" />
                  <span>Menu</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Buka navigasi persuratan"
                  className="lg:hidden w-9 h-9 rounded-xl border border-zinc-200/90 bg-white text-zinc-700 hover:border-red-200 hover:text-[#CD0B20] hover:bg-red-50/50 active:scale-95 inline-flex items-center justify-center shrink-0 transition-all cursor-pointer"
                >
                  <Menu className="w-4.5 h-4.5" aria-hidden="true" />
                </button>
              )}

              <img
                src="/logo-smk-telkom.png"
                alt="SMK Telkom Purwokerto"
                className="hidden sm:block lg:hidden h-7 w-auto object-contain shrink-0"
              />

              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`${
                    isStafUnit ? 'hidden lg:inline-block' : 'inline-block'
                  } w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-gradient-to-tr from-[#CD0B20] to-rose-400 animate-beacon-red shrink-0`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex items-center gap-2.5">
                  <p
                    className={`font-display ${
                      isStafUnit ? 'text-[16px] lg:text-base' : 'text-[15px] sm:text-base'
                    } font-bold text-zinc-950 tracking-tight truncate whitespace-nowrap`}
                  >
                    {isStafUnit
                      ? activeView === 'agenda-keluar'
                        ? 'Surat Tugas'
                        : activeView === 'pengantar-lomba'
                        ? 'Pengantar Lomba'
                        : activeView === 'dispen-siswa'
                        ? 'Dispen Siswa'
                        : activeView === 'disposisi-unit'
                        ? 'Tugas Masuk'
                        : activeView === 'pengajuan-surat'
                        ? 'Surat Lainnya'
                        : activeView === 'sertifikat-guru-tpa'
                        ? 'Sertifikat'
                        : currentBreadcrumbLabel
                      : currentBreadcrumbLabel}
                  </p>
                  <span className="hidden xl:inline-flex items-center px-2.5 py-0.5 rounded-full bg-red-50/90 border border-red-100 text-[11px] font-semibold text-[#CD0B20] whitespace-nowrap">
                    Tata Usaha Digital
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Tombol cepat Panduan khusus mobile non-karyawan (karyawan sudah punya tombol Panduan besar di Menu) */}
              {!isStafUnit && (
                <button
                  type="button"
                  onClick={() => setTutorialOpen(true)}
                  aria-label="Buka panduan aplikasi"
                  className="md:hidden w-8.5 h-8.5 rounded-full bg-red-50 border border-red-100 text-[#CD0B20] active:scale-95 inline-flex items-center justify-center transition-all cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                </button>
              )}

              <nav className="hidden md:flex items-center gap-1.5 text-[13px] font-semibold text-zinc-600">
                <button
                  type="button"
                  onClick={() => setTutorialOpen(true)}
                  className="group inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100/80 hover:bg-red-50 text-zinc-700 hover:text-[#CD0B20] border border-transparent hover:border-red-100 transition-all whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current text-[#CD0B20] transition-transform group-hover:scale-110" aria-hidden="true" />
                  <span>Panduan</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToLobby}
                  className="group inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full hover:bg-zinc-100/90 text-zinc-600 hover:text-zinc-950 transition-all whitespace-nowrap cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[#CD0B20] transition-colors" aria-hidden="true" />
                  <span>Beranda</span>
                </button>
              </nav>

              <div className="hidden md:block h-5 w-px bg-zinc-200/90" aria-hidden="true" />

              <button
                type="button"
                onClick={logout}
                aria-label="Keluar dari akun"
                title="Keluar (Logout)"
                className="lg:hidden inline-flex items-center gap-1 h-8.5 px-2.5 rounded-xl bg-red-50 border border-red-200/90 text-[#CD0B20] text-[11.5px] font-bold active:scale-95 transition-transform cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Keluar</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label={`Akun ${user?.nama || 'Pengguna'}`}
                className="flex items-center gap-2.5 pl-0.5 lg:pointer-events-none active:scale-95 transition-transform cursor-pointer"
              >
                <div className="text-right leading-tight hidden sm:block">
                  <p className="text-[13px] font-bold text-zinc-950 tracking-tight whitespace-nowrap">
                    {user?.nama}
                  </p>
                  <p className="text-[11px] font-medium text-zinc-500 mt-0.5 whitespace-nowrap">
                    {user?.jabatan || user?.role || 'Petugas Administrasi'}
                  </p>
                </div>
                <div
                  className="telkom-sheen w-8.5 h-8.5 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-[#CD0B20] via-[#D81128] to-[#9E0718] text-white text-xs font-bold tracking-wider flex items-center justify-center shrink-0 ring-2 ring-red-100 shadow-[0_6px_16px_-6px_rgba(205,11,32,0.55)] transition-transform duration-200 hover:scale-105"
                  aria-hidden="true"
                >
                  {getUserInitials(user?.nama)}
                </div>
              </button>
            </div>
          </div>
        </header>

        <div className="relative flex-1 flex flex-col justify-between pb-28 lg:pb-0">
          <main
            className={`w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 ${
              isStafUnit ? 'karyawan-senior-ui' : ''
            }`}
          >
            {storageWarning && (
              <div
                role="alert"
                className="mb-5 rounded-2xl border border-amber-300 bg-amber-50/95 px-4 py-3.5 text-amber-950 shadow-sm flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs sm:text-sm leading-relaxed">
                  <p className="font-bold text-amber-950">
                    Peringatan Penyimpanan Cloud (Database Belum Aktif / Limit Habis)
                  </p>
                  <p className="text-amber-900/90 mt-0.5">{storageWarning}</p>
                </div>
              </div>
            )}
            <div key={activeView} className="animate-view-enter">
            <Suspense fallback={<DashboardViewFallback />}>
            {activeView === 'meja-kepsek' ? (
              <KepalaSekolahDeskView
                user={user}
                suratMasukList={suratMasukList}
                disposisiList={disposisiList}
                loading={loading}
                onSubmitMultiDisposisi={handleSubmitMultiDisposisi}
                onPreviewAttachment={setPreviewAttachment}
                onPrintDisposisi={handlePrintDisposisi}
              />
            ) : activeView === 'tagihan-perpustakaan' && isPustakawan ? (
              <KelolaSyaratKelulusanPanel
                mode="perpustakaan"
                currentUser={user}
                syaratKelulusanList={syaratKelulusanList}
                siswaIndividuList={dataSiswaIndividuList}
                pegawaiList={adminList}
                canCrud={canManagePerpustakaan}
                onSaveSyaratRecord={handleSaveSyaratKelulusan}
                onDeleteSyaratRecord={handleDeleteSyaratKelulusan}
                onBulkUploadSyaratRecords={handleBulkSaveSyaratKelulusan}
                onPreviewAttachment={setPreviewAttachment}
                onPrintKartu={handlePrintPermintaanTicket}
              />
            ) : activeView === 'kelola-tagihan' && canManageCrud ? (
              <KelolaSyaratKelulusanPanel
                mode="full"
                currentUser={user}
                syaratKelulusanList={syaratKelulusanList}
                siswaIndividuList={dataSiswaIndividuList}
                pegawaiList={adminList}
                canCrud={canManageCrud}
                onSaveSyaratRecord={handleSaveSyaratKelulusan}
                onDeleteSyaratRecord={handleDeleteSyaratKelulusan}
                onBulkUploadSyaratRecords={handleBulkSaveSyaratKelulusan}
                onPreviewAttachment={setPreviewAttachment}
                onPrintKartu={handlePrintPermintaanTicket}
              />
            ) : activeView === 'perjanjian-kerja' && canManageCrud ? (
              <PerjanjianKerjaView
                perjanjianList={perjanjianKerjaList}
                guruList={dataGuruList}
                loading={loading}
                canCrud={canManageCrud}
                onCreatePerjanjian={handleCreatePerjanjianKerja}
                onUpdatePerjanjian={handleUpdatePerjanjianKerja}
                onDeletePerjanjian={handleDeletePerjanjianKerja}
                onPrintPerjanjian={handlePrintPerjanjianKerja}
              />
            ) : activeView === 'pengajuan-surat' ? (
              <PengajuanSuratGuruView
                user={user}
                guruList={dataGuruList}
                pegawaiList={adminList}
                siswaList={dataSiswaList}
                siswaIndividuList={dataSiswaIndividuList}
                tickets={guestTickets}
                onSubmitTicket={handleSubmitInternalSurat}
                onPreviewAttachment={setPreviewAttachment}
                onPrintResi={handlePrintResi}
                onPrintTicket={handlePrintPermintaanTicket}
                onOpenPublicPortal={onGoToPublic}
                onOpenSertifikat={() => handleNavigate('sertifikat-guru-tpa')}
              />
            ) : activeView === 'pengantar-lomba' ? (
              <PengantarLombaView
                user={user}
                pengantarLombaList={pengantarLombaList}
                siswaList={dataSiswaList}
                siswaIndividuList={dataSiswaIndividuList}
                loading={loading}
                onCreatePengantarLomba={handleCreatePengantarLomba}
                onUpdatePengantarLomba={handleUpdatePengantarLomba}
                onDeletePengantarLomba={handleDeletePengantarLomba}
                onPrintPengantarLomba={handlePrintPengantarLomba}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                showToast={showToast}
              />
            ) : activeView === 'dispen-siswa' ? (
              <DispenSiswaView
                user={user}
                dispenSiswaList={dispenSiswaList}
                siswaList={dataSiswaList}
                siswaIndividuList={dataSiswaIndividuList}
                loading={loading}
                onCreateDispenSiswa={handleCreateDispenSiswa}
                onUpdateDispenSiswa={handleUpdateDispenSiswa}
                onDeleteDispenSiswa={handleDeleteDispenSiswa}
                onPrintDispenSiswa={handlePrintDispenSiswa}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                showToast={showToast}
              />
            ) : activeView === 'sertifikat-guru-tpa' ? (
              <SertifikatGuruTpaView
                user={user}
                sertifikatList={sertifikatList}
                guruList={dataGuruList}
                canCrud={canManageCrud}
                isStafUnit={isStafUnit || isWaka || isPustakawan}
                onCreateSertifikat={handleCreateSertifikat}
                onUpdateSertifikat={handleUpdateSertifikat}
                onVerifySertifikat={handleVerifySertifikat}
                onDeleteSertifikat={handleDeleteSertifikat}
                onPreviewAttachment={setPreviewAttachment}
                showToast={showToast}
              />
            ) : activeView === 'disposisi-unit' ? (
              <StafUnitInboxView
                user={user}
                disposisiList={disposisiList}
                suratMasukList={suratMasukList}
                guruList={dataGuruList}
                pegawaiList={adminList}
                loading={loading}
                onSubmitMultiDisposisi={handleSubmitMultiDisposisi}
                onUpdateDisposisiStatus={handleUpdateDisposisiStatus}
                onAssignDisposisi={handleAssignDisposisi}
                onPreviewAttachment={setPreviewAttachment}
                onPrintDisposisi={handlePrintDisposisi}
              />
            ) : activeView === 'dashboard' ? (
              <DashboardOverview
                user={user}
                loading={loading}
                stats={stats}
                canManageCrud={canManageCrud}
                notifBadges={notifBadges}
                dashboardBookTab={dashboardBookTab}
                setDashboardBookTab={setDashboardBookTab}
                suratMasukList={suratMasukList}
                suratKeluarList={suratKeluarList}
                pengantarLombaList={pengantarLombaList}
                dispenSiswaList={dispenSiswaList}
                guestTickets={guestTickets}
                sertifikatList={sertifikatList}
                rekapArsipList={rekapArsipList}
                dataSiswaList={dataSiswaList}
                dataSiswaIndividuList={dataSiswaIndividuList}
                dataGuruList={dataGuruList}
                dashboardUnitFolders={dashboardUnitFolders}
                dashboardCategorySearch={dashboardCategorySearch}
                setDashboardCategorySearch={setDashboardCategorySearch}
                nextAutoNomorMasuk={nextAutoNomorMasuk}
                nextAutoNomorKeluar={nextAutoNomorKeluar}
                formatTanggalIndo={formatTanggalIndo}
                onOpenAdd={handleOpenAdd}
                onNavigate={handleNavigate}
                onOpenBookUnit={handleOpenBookUnit}
                onCreateGuestLog={handleCreateGuestLog}
                onDeleteGuestTicket={handleDeleteGuestTicket}
              />
            ) : activeView === 'rekapitulasi' ? (
              <RekapitulasiView
                rekapArsipList={rekapLoaded ? rekapArsipList : null}
                suratMasukList={suratMasukList}
                suratKeluarList={suratKeluarList}
                pengantarLombaList={pengantarLombaList}
                dispenSiswaList={dispenSiswaList}
                guestTickets={guestTickets}
                canCrud={canManageCrud}
                onDeleteRekap={handleDeleteRekapArsip}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                onOpenPrintPreview={handleOpenPrintPreview}
                onPrintTicket={handlePrintPermintaanTicket}
                onPrintPengantarLomba={handlePrintPengantarLomba}
                onPrintDispenSiswa={handlePrintDispenSiswa}
                showToast={showToast}
              />
            ) : activeView === 'disposisi' ? (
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
            ) : activeView === 'data-siswa' ? (
              <DataSiswaView
                siswaList={dataSiswaList}
                siswaIndividuList={dataSiswaIndividuList}
                onCreateSiswa={handleCreateSiswaIndividu}
                onUpdateSiswa={handleUpdateSiswaIndividu}
                onDeleteSiswa={handleDeleteSiswaIndividu}
                onBulkSyncSiswa={handleBulkSyncSiswaIndividu}
                onCreateRombel={handleCreateRombel}
                onUpdateRombel={handleUpdateRombel}
                onDeleteRombel={handleDeleteRombel}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                canCrud={canManageCrud}
                showToast={showToast}
              />
            ) : activeView === 'data-guru' ? (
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
              canManageAdmin ? (
                <KelolaAdminView
                  admins={adminList}
                  loading={loading}
                  isDemoMode={true}
                  currentUser={user}
                  onCreateAdmin={handleCreateAdmin}
                  onUpdateAdmin={handleUpdateAdmin}
                  onToggleActive={handleToggleAdminActive}
                  onDeleteAdmin={handleDeleteAdmin}
                  onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                />
              ) : (
                <div className="bg-white rounded-xl border border-zinc-200 p-8 text-center max-w-lg mx-auto my-8 space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 text-[#CD0B20] mx-auto flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h2 className="font-display text-lg font-bold text-zinc-950">
                    Akses Kelola Admin Terbatas
                  </h2>
                  <p className="text-sm text-zinc-500 leading-relaxed">
                    Menu Kelola Admin hanya dapat diakses oleh Petugas Administrasi resmi yang ditunjuk.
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
            ) : activeView === 'agenda-keluar' ? (
              <SuratKeluarPengajuanView
                user={user}
                loading={loading}
                canManageCrud={canManageCrud}
                isWaka={isWaka}
                defaultHomeView={defaultHomeView}
                suratKeluarList={suratKeluarList}
                pengantarLombaList={pengantarLombaList}
                dispenSiswaList={dispenSiswaList}
                pegawaiList={adminList}
                guruList={dataGuruList}
                siswaList={dataSiswaList}
                siswaIndividuList={dataSiswaIndividuList}
                suggestedNoUrutKeluar={suggestedNoUrutKeluar}
                copiedId={copiedId}
                formatTanggalIndo={formatTanggalIndo}
                onNavigate={handleNavigate}
                onSubmitPengajuan={handleSubmitPengajuanSuratKeluar}
                onProcessPengajuan={handleProcessPengajuanSuratKeluar}
                onCreatePengantarLomba={handleCreatePengantarLomba}
                onProcessPengantarLomba={handleProcessPengantarLomba}
                onDeletePengantarLomba={handleDeletePengantarLomba}
                onPrintPengantarLomba={handlePrintPengantarLomba}
                onCreateDispenSiswa={handleCreateDispenSiswa}
                onProcessDispenSiswa={handleProcessDispenSiswa}
                onDeleteDispenSiswa={handleDeleteDispenSiswa}
                onPrintDispenSiswa={handlePrintDispenSiswa}
                onOpenManualModal={handleOpenAdd}
                onDeleteRequest={setDeleteTarget}
                onCopyNomor={handleCopyNomor}
                onPrintSurat={handlePrintSurat}
                onOpenPrintPreview={handleOpenPrintPreview}
                onPreviewAttachment={setPreviewAttachment}
                onShowToast={showToast}
              />
            ) : activeView === 'permintaan-surat' && canManageCrud ? (
              <PermohonanTamuAdminView
                key="permintaan-surat-view"
                section="permintaan"
                tickets={guestTickets}
                suratMasukList={suratMasukList}
                existingNomorList={[...suratKeluarList, ...pengantarLombaList, ...dispenSiswaList]}
                pegawaiList={adminList}
                siswaIndividuList={dataSiswaIndividuList}
                syaratKelulusanList={syaratKelulusanList}
                currentUser={user}
                onSaveSyaratKelulusan={handleSaveSyaratKelulusan}
                onDeleteSyaratKelulusan={handleDeleteSyaratKelulusan}
                onBulkUploadSyaratKelulusan={handleBulkSaveSyaratKelulusan}
                loading={loading}
                onUpdateTicket={handleUpdateGuestTicket}
                onDeleteTicket={handleDeleteGuestTicket}
                onPrintTicket={handlePrintPermintaanTicket}
                onOpenAddSuratMasuk={() => handleOpenAdd('masuk', 'siswa-alumni')}
                onEditSuratMasuk={(surat) => handleOpenEdit('masuk', surat)}
                onPrintSuratMasuk={(surat) => handlePrintSurat('masuk', surat)}
                onDeleteSuratMasuk={async (surat) => {
                  const snapshot = suratMasukList;
                  const targetId = String(surat.id);
                  markPendingDelete('surat_masuk', targetId);
                  setSuratMasukList((prev) => prev.filter((item) => String(item.id) !== targetId));
                  try {
                    await deleteCollectionItem('surat_masuk', targetId);
                    showToast('success', `Permintaan surat ${surat.nomor_surat || ''} berhasil dihapus permanen.`);
                  } catch (error) {
                    clearPendingDelete('surat_masuk', targetId);
                    setSuratMasukList(snapshot);
                    showToast('error', error?.message || 'Gagal menghapus permintaan surat.');
                  }
                }}
                onPreviewAttachment={setPreviewAttachment}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                onOpenPublicPortal={onGoToPublic}
                canCrud={canManageCrud}
              />
            ) : isMasukView && canManageCrud ? (
              <PermohonanTamuAdminView
                key="surat-masuk-view"
                section="surat-masuk"
                tickets={guestTickets}
                suratMasukList={suratMasukList}
                pegawaiList={adminList}
                existingNomorList={[...suratKeluarList, ...pengantarLombaList, ...dispenSiswaList]}
                loading={loading}
                onUpdateTicket={handleUpdateGuestTicket}
                onDeleteTicket={handleDeleteGuestTicket}
                onOpenAddSuratMasuk={() => handleOpenAdd('masuk', 'kepsek')}
                onEditSuratMasuk={(surat) => handleOpenEdit('masuk', surat)}
                onForwardToKepsek={handleForwardToKepsek}
                onForwardTicketToKepsek={handleForwardTicketToKepsek}
                onPrintSuratMasuk={(surat) => handlePrintSurat('masuk', surat)}
                onDeleteSuratMasuk={async (surat) => {
                  const snapshot = suratMasukList;
                  const targetId = String(surat.id);
                  markPendingDelete('surat_masuk', targetId);
                  setSuratMasukList((prev) => prev.filter((item) => String(item.id) !== targetId));
                  try {
                    await deleteCollectionItem('surat_masuk', targetId);
                    showToast('success', `Surat masuk ${surat.nomor_surat || ''} berhasil dihapus permanen.`);
                  } catch (error) {
                    clearPendingDelete('surat_masuk', targetId);
                    setSuratMasukList(snapshot);
                    showToast('error', error?.message || 'Gagal menghapus surat masuk.');
                  }
                }}
                onPreviewAttachment={setPreviewAttachment}
                onNavigateDashboard={() => handleNavigate(defaultHomeView)}
                onOpenPublicPortal={onGoToPublic}
                canCrud={canManageCrud}
              />
            ) : (
              <AgendaSuratView
                user={user}
                isMasukView={isMasukView}
                isKepsek={isKepsek}
                isWaka={isWaka}
                isStafUnit={isStafUnit}
                defaultHomeView={defaultHomeView}
                canCreateSurat={canCreateSurat}
                canManageCrud={canManageCrud}
                canApproveDisposisi={canApproveDisposisi}
                canEditSurat={canEditSurat}
                loading={loading}
                stats={stats}
                activeBookList={activeBookList}
                filteredActiveList={filteredActiveList}
                suggestedNoUrutMasuk={suggestedNoUrutMasuk}
                suggestedNoUrutKeluar={suggestedNoUrutKeluar}
                nextAutoNomorMasuk={nextAutoNomorMasuk}
                nextAutoNomorKeluar={nextAutoNomorKeluar}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                unitFilter={unitFilter}
                setUnitFilter={setUnitFilter}
                sifatFilter={sifatFilter}
                setSifatFilter={setSifatFilter}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                activeStatusOptions={activeStatusOptions}
                hasActiveFilter={hasActiveFilter}
                copiedId={copiedId}
                formatTanggalIndo={formatTanggalIndo}
                getStatusSuratBadgeClass={getStatusSuratBadgeClass}
                onNavigate={handleNavigate}
                onOpenAdd={handleOpenAdd}
                onOpenEdit={handleOpenEdit}
                onDeleteRequest={setDeleteTarget}
                onCopyNomor={handleCopyNomor}
                onQuickCycleStatus={handleQuickCycleStatus}
                onForwardToKepsek={handleForwardToKepsek}
                onPrintSurat={handlePrintSurat}
                onPreviewAttachment={setPreviewAttachment}
                onOpenDisposisiFromSurat={handleOpenDisposisiFromSurat}
                onOpenPrintPreview={handleOpenPrintPreview}
                onShowToast={showToast}
              />
            )}
            </Suspense>
            </div>
          </main>

          <footer className="hidden lg:block border-t border-zinc-200/70 bg-white/65 backdrop-blur-md px-5 sm:px-8 lg:px-10 py-4">
            <div className="max-w-[1440px] mx-auto pr-14 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
              <span>© 2026 SMK Telkom Purwokerto · Tata Usaha Persuratan</span>
              <span>Jl. DI Panjaitan No. 128, Purwokerto</span>
            </div>
          </footer>
        </div>
      </div>

      {/* Modal Tambah / Edit Agenda */}
      {modalOpen && (
        <Suspense fallback={null}>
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
            suggestedNoUrut={modalMode === 'masuk' ? suggestedNoUrutMasuk : suggestedNoUrutKeluar}
            existingList={modalMode === 'masuk' ? suratMasukList : suratKeluarList}
            pegawaiList={adminList}
            isSubmitting={isSubmitting}
            mode={modalMode}
            defaultMasukCategory={modalMasukCategory}
            defaultUnit={unitFilter !== 'ALL' ? unitFilter : UNIT_OPTIONS[0]}
          />
        </Suspense>
      )}

      {/* Modal Pratinjau Scan / Lampiran */}
      {previewAttachment && (
        <Suspense fallback={null}>
          <AttachmentPreviewModal
            attachment={previewAttachment}
            onClose={() => setPreviewAttachment(null)}
          />
        </Suspense>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !isDeleting) setDeleteTarget(null);
          }}
          onClick={() => {
            if (!isDeleting) setDeleteTarget(null);
          }}
        >
          <div
            className="animate-card-reveal w-full max-w-md bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1 w-full bg-[#CD0B20]" aria-hidden="true" />
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2 min-w-0">
                  <h3 id="delete-modal-title" className="font-display text-base font-bold text-zinc-900">
                    Hapus {deleteTarget.mode === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}?
                  </h3>
                  <p className="text-sm text-zinc-600 leading-relaxed">
                    Anda akan menghapus data bernomor{' '}
                    <span className="font-mono font-semibold text-zinc-900">
                      {deleteTarget.item.nomor_surat || deleteTarget.item.perihal || 'tanpa nomor'}
                    </span>
                    . Tindakan ini bersifat permanen dan tidak dapat dibatalkan.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  aria-label="Tutup konfirmasi hapus"
                  className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  autoFocus
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="telkom-sheen inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-[#CD0B20] to-[#B5081B] hover:from-[#B5081B] hover:to-[#980616] rounded-xl shadow-[0_8px_18px_-6px_rgba(205,11,32,0.5)] transition-all disabled:opacity-60 cursor-pointer"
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

      {/* Modal Ubah Password */}
      {changePasswordOpen && (
        <Suspense fallback={null}>
          <ChangePasswordModal
            isOpen={changePasswordOpen}
            onClose={() => setChangePasswordOpen(false)}
            user={user}
            onChangePassword={handleSelfChangePassword}
          />
        </Suspense>
      )}

      {/* Modal Pratinjau Cetak Resmi */}
      {printPreview.open && (
        <Suspense fallback={null}>
          <PrintPreviewModal
            open={printPreview.open}
            title={printPreview.title}
            subtitle={printPreview.subtitle}
            html={printPreview.html}
            suratContext={printPreview.suratContext || null}
            pegawaiList={adminList}
            onClose={() => setPrintPreview((prev) => ({ ...prev, open: false, suratContext: null }))}
          />
        </Suspense>
      )}

      {/* Modal Panduan */}
      {tutorialOpen && (
        <Suspense fallback={null}>
          <TutorialVideoModal
            open={tutorialOpen}
            onClose={() => setTutorialOpen(false)}
          />
        </Suspense>
      )}

      {/* Navigasi Bawah Khusus Aplikasi Mobile (iOS/Android Style + Tombol Tengah Beranda Menonjol) */}
      <MobileBottomNav
        activeView={activeView}
        isKepsek={isKepsek}
        isWaka={isWaka}
        isPustakawan={isPustakawan}
        isStafUnit={isStafUnit}
        tagihanPerpusCount={tagihanPerpusPendingCount}
        notifBadges={notifBadges}
        myPendingSuratCount={myPendingSuratCount}
        mobileNavOpen={mobileNavOpen}
        onNavigate={handleNavigate}
        onGoToLobby={onGoToLobby}
        onOpenMoreMenu={() => setMobileNavOpen(true)}
      />

      {/* Toast Notifikasi — Mengambang Rapi di Atas Bottom Nav pada Mobile */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-3 right-3 sm:left-5 sm:right-auto lg:bottom-5 z-[70] sm:max-w-sm bg-white/98 backdrop-blur-md text-zinc-900 rounded-2xl border border-zinc-200 shadow-[0_16px_40px_-10px_rgba(15,23,42,0.28)] px-4 py-3.5 flex items-center justify-between gap-3"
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
