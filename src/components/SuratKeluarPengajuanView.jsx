import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  FileCheck2,
  FileText,
  Loader2,
  MapPin,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  ScrollText,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  ensureUniqueSequentialSurat,
  generateAutoNomorSurat,
  UNIT_OPTIONS,
  WAKA_PEJABAT_CONFIG,
} from '../firebase';
import { buildDynamicPohOptions, getDisposisiUnitsForUser } from '../seeds/pegawaiDirectory';
import { MAX_SERVER_UPLOAD_BYTES, uploadAttachmentFile } from '../services/apiClient';
import {
  formatHariTanggalRentang,
  getHariIndonesia,
  resolveJudulSurat,
} from '../utils/exportAndPrint';
import {
  formatDateText,
  formatSentenceCase,
  formatTimeText,
  formatTitleCase,
  normalizeWhitespaceAndPunctuation,
} from '../utils/letterAutoFormat';
import PenandatanganFieldset, { createDefaultPenandatangan } from './PenandatanganFieldset';
import DaftarPesertaEditor, { normalizeDaftarPeserta } from './DaftarPesertaEditor';
import DaftarPetugasEditor, {
  buildInitialPetugasFromRecord,
  normalizeDaftarPetugas,
} from './DaftarPetugasEditor';

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCreatedMillis(item) {
  if (!item?.created_at) return 0;
  if (typeof item.created_at === 'string') return new Date(item.created_at).getTime() || 0;
  if (typeof item.created_at?.toMillis === 'function') return item.created_at.toMillis();
  if (typeof item.created_at?.seconds === 'number') return item.created_at.seconds * 1000;
  return 0;
}

function isSampaiSelesaiValue(val) {
  return /^s\.?d\.?\s*selesai$|^selesai$/i.test(String(val || '').trim());
}

const TIME_PRESET_OPTIONS = Array.from({ length: 33 }, (_, i) => {
  const totalMinutes = 6 * 60 + i * 30;
  const h = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const m = String(totalMinutes % 60).padStart(2, '0');
  return `${h}:${m}`;
});

function normalizeTimeInput(raw) {
  const clean = String(raw || '').trim().replace(/\s*wib$/i, '').trim();
  if (!clean) return '';
  let hStr = '';
  let mStr = '';
  const sepMatch = clean.match(/^(\d{1,2})[:.](\d{1,2})$/);
  if (sepMatch) {
    hStr = sepMatch[1];
    mStr = sepMatch[2];
  } else {
    const digitsMatch = clean.match(/^(\d{3,4})$/);
    if (!digitsMatch) return '';
    const digits = digitsMatch[1].padStart(4, '0');
    hStr = digits.slice(0, 2);
    mStr = digits.slice(2, 4);
  }
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return '';
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function buildWaktuLabel(jamMulai, jamSelesai, sampaiSelesai) {
  const start = String(jamMulai || '').trim();
  if (!start) return '—';
  if (sampaiSelesai || isSampaiSelesaiValue(jamSelesai)) {
    return `${start} WIB s.d. Selesai`;
  }
  const end = String(jamSelesai || '').trim();
  if (!end) return `${start} WIB`;
  return `${start} - ${end} WIB`;
}

function parseWaktuFields(item) {
  const rawWaktu = String(item?.waktu_kegiatan || '').trim();
  const hasSelesaiText =
    isSampaiSelesaiValue(item?.jam_selesai) || /s\.?d\.?\s*selesai/i.test(rawWaktu);
  const timeMatches = rawWaktu.match(/\d{1,2}[:.]\d{2}/g) || [];
  const normalizeClock = (t) => {
    const clean = String(t || '').replace('.', ':').trim();
    const parts = clean.split(':');
    if (parts.length !== 2) return '';
    return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
  };

  const parsedStart =
    (item?.jam_mulai && /^\d{2}:\d{2}$/.test(item.jam_mulai) ? item.jam_mulai : '') ||
    (timeMatches[0] ? normalizeClock(timeMatches[0]) : '') ||
    '08:00';
  const parsedEnd =
    (!hasSelesaiText && item?.jam_selesai && /^\d{2}:\d{2}$/.test(item.jam_selesai)
      ? item.jam_selesai
      : '') ||
    (!hasSelesaiText && timeMatches[1] ? normalizeClock(timeMatches[1]) : '') ||
    '12:00';

  return {
    jamMulai: parsedStart,
    jamSelesai: parsedEnd,
    sampaiSelesai: hasSelesaiText,
  };
}

function formatWaktuKegiatan(item) {
  if (item?.jam_mulai && isSampaiSelesaiValue(item?.jam_selesai)) {
    return `${item.jam_mulai} WIB s.d. Selesai`;
  }
  if (item?.jam_mulai && item?.jam_selesai) {
    return `${item.jam_mulai} - ${item.jam_selesai} WIB`;
  }
  if (item?.waktu_kegiatan && String(item.waktu_kegiatan).trim()) {
    return String(item.waktu_kegiatan)
      .trim()
      .replace(
        /(\d{1,2}[:.]\d{2})\s*(?:WIB\s*)?(?:s\.?d\.?|-|–)\s*(\d{1,2}[:.]\d{2})\s*(?:WIB)?/i,
        '$1 - $2 WIB'
      );
  }
  return '—';
}

function normalizeStatusPengajuan(rawStatus) {
  const s = String(rawStatus || '').trim();
  if (!s || s === 'Draft' || s === 'Menunggu Diproses' || s === 'Menunggu TTD') {
    return 'Menunggu Diproses';
  }
  if (s === 'Disetujui') return 'Disetujui';
  if (s === 'Selesai' || s === 'Terkirim') return 'Selesai';
  if (s === 'Ditolak') return 'Ditolak';
  return s;
}

function getStatusBadgeMeta(rawStatus) {
  const status = normalizeStatusPengajuan(rawStatus);
  switch (status) {
    case 'Disetujui':
      return {
        label: 'Disetujui',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500',
      };
    case 'Selesai':
      return {
        label: 'Selesai',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500',
      };
    case 'Ditolak':
      return {
        label: 'Ditolak',
        className: 'bg-red-50 text-[#CD0B20] border-red-200',
        dotClass: 'bg-[#CD0B20]',
      };
    default:
      return {
        label: 'Menunggu Diproses',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
        dotClass: 'bg-amber-500',
      };
  }
}

const ADMIN_STATUS_OPTIONS = ['Menunggu Diproses', 'Disetujui', 'Selesai', 'Ditolak'];

const PERIHAL_PENGANTAR_OPTIONS = [
  'Surat Pengantar Lomba',
  'Surat Pengantar Kegiatan',
];

function buildTujuanPengajuanLabel(tujuanPengajuan, tujuanWakaUnits = [], wakaList = []) {
  if (tujuanPengajuan !== 'waka_super_admin') return 'Petugas Administrasi';
  const units = Array.isArray(tujuanWakaUnits) ? tujuanWakaUnits.filter(Boolean) : [];
  if (units.length === 0 || units.includes('ALL')) {
    return 'Waka & Petugas Administrasi (Semua Waka)';
  }
  const source = Array.isArray(wakaList) && wakaList.length > 0 ? wakaList : buildDynamicPohOptions();
  const names = units
    .map((u) => source.find((w) => w.unit === u)?.jabatan || u.split('/')[0])
    .filter(Boolean);
  return `Waka & Petugas Administrasi (${names.join(', ')})`;
}

function toggleWakaUnitSelection(currentUnits = [], targetUnit) {
  const withoutAll = (currentUnits || []).filter((u) => u !== 'ALL');
  const next = withoutAll.includes(targetUnit)
    ? withoutAll.filter((u) => u !== targetUnit)
    : [...withoutAll, targetUnit];
  return next.length > 0 ? next : ['ALL'];
}

export default function SuratKeluarPengajuanView({
  user,
  loading = false,
  canManageCrud = false,
  isWaka = false,
  defaultHomeView = 'dashboard',
  suratKeluarList = [],
  pengantarLombaList = [],
  dispenSiswaList = [],
  pegawaiList = [],
  guruList = [],
  siswaList = [],
  siswaIndividuList = [],
  suggestedNoUrutKeluar = '001',
  copiedId = null,
  formatTanggalIndo,
  onNavigate,
  onSubmitPengajuan,
  onProcessPengajuan,
  onCreatePengantarLomba,
  onProcessPengantarLomba,
  onDeletePengantarLomba,
  onPrintPengantarLomba,
  onCreateDispenSiswa,
  onProcessDispenSiswa,
  onDeleteDispenSiswa,
  onPrintDispenSiswa,
  onOpenManualModal,
  onDeleteRequest,
  onCopyNomor,
  onPrintSurat,
  onOpenPrintPreview,
  onPreviewAttachment,
  onShowToast,
}) {
  // Pemilah tab kategori untuk Petugas Administrasi: Surat Tugas vs Surat Pengantar Lomba/Kegiatan Siswa vs Surat Dispen Siswa
  const [adminCategoryTab, setAdminCategoryTab] = useState('surat-tugas');
  // Pemilah tab khusus Waka: Pantauan Pengajuan Karyawan (read-only) vs Pengajuan Saya
  const [wakaViewTab, setWakaViewTab] = useState('pantauan');
  const [detailMonitorTarget, setDetailMonitorTarget] = useState(null);
  const isRegularEmployee = !canManageCrud && !isWaka;
  const [mobileEmployeeTab, setMobileEmployeeTab] = useState('buat'); // 'buat' | 'riwayat'

  // Form Pengajuan (Role Karyawan / Non-Petugas Administrasi)
  const [judulSurat, setJudulSurat] = useState('SURAT TUGAS');
  const [perihal, setPerihal] = useState('');
  const [tglKegiatan, setTglKegiatan] = useState(getTodayIso());
  const [tglKegiatanSelesai, setTglKegiatanSelesai] = useState('');
  const [jamMulai, setJamMulai] = useState('08:00');
  const [jamSelesai, setJamSelesai] = useState('12:00');
  const [jamSampaiSelesai, setJamSampaiSelesai] = useState(false);
  const [tempat, setTempat] = useState('');
  const [tujuanPengajuan, setTujuanPengajuan] = useState('super_admin'); // 'super_admin' | 'waka_super_admin'
  const [tujuanWakaUnits, setTujuanWakaUnits] = useState(['ALL']);
  const [lampiranFile, setLampiranFile] = useState(null); // { name, type, url }
  const [lampiranUploading, setLampiranUploading] = useState(false);
  const [lampiranError, setLampiranError] = useState('');
  const lampiranInputRef = useRef(null);
  const [daftarPetugas, setDaftarPetugas] = useState(() =>
    user?.nama || user?.nip
      ? [{ nama: user?.nama || '', nip: user?.nip || '', keterangan: '' }]
      : []
  );
  const [formErrors, setFormErrors] = useState({});
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  // Modal Edit Pengajuan Sendiri (Role Karyawan)
  const [editOwnTarget, setEditOwnTarget] = useState(null);
  const [editOwnJudulSurat, setEditOwnJudulSurat] = useState('SURAT TUGAS');
  const [editOwnPerihal, setEditOwnPerihal] = useState('');
  const [editOwnTgl, setEditOwnTgl] = useState(getTodayIso());
  const [editOwnTglSelesai, setEditOwnTglSelesai] = useState('');
  const [editOwnJamMulai, setEditOwnJamMulai] = useState('08:00');
  const [editOwnJamSelesai, setEditOwnJamSelesai] = useState('12:00');
  const [editOwnSampaiSelesai, setEditOwnSampaiSelesai] = useState(false);
  const [editOwnTempat, setEditOwnTempat] = useState('');
  const [editOwnTujuanPengajuan, setEditOwnTujuanPengajuan] = useState('super_admin');
  const [editOwnTujuanWakaUnits, setEditOwnTujuanWakaUnits] = useState(['ALL']);
  const [editOwnLampiran, setEditOwnLampiran] = useState(null);
  const [editOwnLampiranUploading, setEditOwnLampiranUploading] = useState(false);
  const [editOwnLampiranError, setEditOwnLampiranError] = useState('');
  const editOwnLampiranInputRef = useRef(null);
  const [editOwnDaftarPetugas, setEditOwnDaftarPetugas] = useState([]);
  const [editOwnError, setEditOwnError] = useState('');
  const [isSavingOwnEdit, setIsSavingOwnEdit] = useState(false);

  // Pastikan baris #1 pada form karyawan selalu tersinkron dengan akun login (auto-fill)
  useEffect(() => {
    if (!user?.nip && !user?.nama) return;
    setDaftarPetugas((prev) => {
      if (!Array.isArray(prev) || prev.length === 0) {
        return [{ nama: user?.nama || '', nip: user?.nip || '', keterangan: '' }];
      }
      const first = prev[0];
      if (first.nama === (user?.nama || '') && first.nip === (user?.nip || '')) {
        return prev;
      }
      return [
        { nama: user?.nama || '', nip: user?.nip || '', keterangan: first.keterangan || '' },
        ...prev.slice(1),
      ];
    });
  }, [user?.nip, user?.nama]);

  // Pencarian & Filter Tabel
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const wakaMonitorOptions = useMemo(() => buildDynamicPohOptions(pegawaiList), [pegawaiList]);

  // Modal Proses / Setujui (Role Petugas Administrasi)
  const [processTarget, setProcessTarget] = useState(null);
  const [processStatus, setProcessStatus] = useState('Disetujui');
  const [processJudulSurat, setProcessJudulSurat] = useState('SURAT TUGAS');
  const [processPerihal, setProcessPerihal] = useState('');
  const [processNomor, setProcessNomor] = useState('');
  const [processTglKegiatan, setProcessTglKegiatan] = useState(getTodayIso());
  const [processTglKegiatanSelesai, setProcessTglKegiatanSelesai] = useState('');
  const [processJamMulai, setProcessJamMulai] = useState('08:00');
  const [processJamSelesai, setProcessJamSelesai] = useState('12:00');
  const [processJamSampaiSelesai, setProcessJamSampaiSelesai] = useState(false);
  const [processTempat, setProcessTempat] = useState('');
  const [processCatatan, setProcessCatatan] = useState('');
  const [processDaftarPetugas, setProcessDaftarPetugas] = useState([]);
  const [processPenandatangan, setProcessPenandatangan] = useState(() =>
    createDefaultPenandatangan()
  );
  const [processError, setProcessError] = useState('');
  const [isSavingProcess, setIsSavingProcess] = useState(false);

  // Pencarian, Filter & Modal ACC Surat Pengantar Lomba/Kegiatan Siswa (Role Petugas Administrasi)
  const [lombaSearchQuery, setLombaSearchQuery] = useState('');
  const [lombaStatusFilter, setLombaStatusFilter] = useState('ALL');
  const [lombaTarget, setLombaTarget] = useState(null);
  const [lombaStatus, setLombaStatus] = useState('Disetujui');
  const [lombaNoUrut, setLombaNoUrut] = useState('');
  const [lombaNomor, setLombaNomor] = useState('');
  const [lombaNote, setLombaNote] = useState('');
  const [lombaSig, setLombaSig] = useState(() => createDefaultPenandatangan());
  const [lombaEdit, setLombaEdit] = useState({
    kota_surat: 'Purwokerto',
    tgl_surat: getTodayIso(),
    perihal: 'Surat Pengantar Lomba',
    penerima_tujuan: '',
    tempat_tujuan: 'di Tempat',
    nama_kegiatan: '',
    tgl_kegiatan_mulai: getTodayIso(),
    tgl_kegiatan_selesai: '',
    tanggal_kegiatan: '',
    jam_mulai: '',
    jam_selesai: '',
    jam_sampai_selesai: false,
    waktu_kegiatan: '',
    lokasi_1: '',
    lokasi_2: '',
    nama_sekolah: 'SMK Telkom Purwokerto',
    tahun_pelajaran: '2026/2027',
    daftar_peserta: [{ nama: '', kelas: '', nis: '' }],
  });
  const [lombaError, setLombaError] = useState('');
  const [savingLomba, setSavingLomba] = useState(false);
  const [deleteLombaTarget, setDeleteLombaTarget] = useState(null);
  const [deletingLomba, setDeletingLomba] = useState(false);

  // Pencarian, Filter & Modal ACC Surat Dispen Siswa (Role Petugas Administrasi)
  const [dispenSearchQuery, setDispenSearchQuery] = useState('');
  const [dispenStatusFilter, setDispenStatusFilter] = useState('ALL');
  const [dispenTarget, setDispenTarget] = useState(null);
  const [dispenStatus, setDispenStatus] = useState('Disetujui');
  const [dispenNoUrut, setDispenNoUrut] = useState('');
  const [dispenNomor, setDispenNomor] = useState('');
  const [dispenKeterangan, setDispenKeterangan] = useState('');
  const [dispenNote, setDispenNote] = useState('');
  const [dispenSig, setDispenSig] = useState(() => createDefaultPenandatangan());
  const [dispenEdit, setDispenEdit] = useState({
    kota_surat: 'Purwokerto',
    tgl_surat: getTodayIso(),
    lampiran: '-',
    perihal: 'Rekomendasi Dispensasi / Izin',
    penerima_tujuan: '',
    tempat_tujuan: 'di Tempat',
    nama_sekolah: 'SMK Telkom Purwokerto',
    nama_kegiatan: '',
    penyelenggara: '',
    tgl_kegiatan_mulai: getTodayIso(),
    tgl_kegiatan_selesai: '',
    tanggal_kegiatan: '',
    jam_mulai: '08:00',
    jam_selesai: '12:00',
    jam_sampai_selesai: true,
    waktu_kegiatan: '08.00 WIB s.d. Selesai',
    tempat_kegiatan: '',
    daftar_peserta: [{ nama: '', kelas: '', nis: '' }],
  });
  const [dispenError, setDispenError] = useState('');
  const [savingDispen, setSavingDispen] = useState(false);
  const [deleteDispenTarget, setDeleteDispenTarget] = useState(null);
  const [deletingDispen, setDeletingDispen] = useState(false);

  const pegawaiByNip = useMemo(() => {
    const map = {};
    (pegawaiList || []).forEach((p) => {
      if (p?.nip) {
        map[String(p.nip).trim().toLowerCase()] = p;
      }
    });
    return map;
  }, [pegawaiList]);

  const isWakaMonitorMode = isWaka && !canManageCrud;
  const isWakaMonitorTab = isWakaMonitorMode && wakaViewTab === 'pantauan';

  const sortSuratKeluarDesc = (list) =>
    [...list].sort((a, b) => {
      const timeDiff = getCreatedMillis(b) - getCreatedMillis(a);
      if (timeDiff !== 0) return timeDiff;
      const dateDiff = String(b.tgl_kegiatan || b.tgl_surat || '').localeCompare(
        String(a.tgl_kegiatan || a.tgl_surat || '')
      );
      if (dateDiff !== 0) return dateDiff;
      return String(b.no_urut || '').localeCompare(String(a.no_urut || ''), undefined, {
        numeric: true,
      });
    });

  // Daftar pengajuan milik akun yang sedang login (atau ikut ditugaskan)
  const myOwnList = useMemo(() => {
    const myNip = String(user?.nip || '').trim().toLowerCase();
    const filtered = suratKeluarList.filter((item) => {
      const ownerCandidates = [
        item.nip_pemohon,
        item.pengaju_nip,
        item.created_by,
        item.created_by_nip,
        item.submitted_by_nip,
        item.nip,
      ];
      const inPetugas =
        Array.isArray(item.daftar_petugas) &&
        item.daftar_petugas.some(
          (p) => String(p?.nip || '').trim().toLowerCase() === myNip
        );
      return (
        Boolean(myNip) &&
        (ownerCandidates.some((c) => String(c || '').trim().toLowerCase() === myNip) || inPetugas)
      );
    });
    return sortSuratKeluarDesc(filtered);
  }, [suratKeluarList, user?.nip]);

  // Daftar pengajuan karyawan yang ditujukan ke Waka & Petugas Administrasi (khusus pantauan Waka - read only)
  const wakaMonitoredList = useMemo(() => {
    if (!isWakaMonitorMode) return [];
    const wakaUnits = getDisposisiUnitsForUser(user);
    const filtered = suratKeluarList.filter((item) => {
      if (String(item.tujuan_pengajuan || '') !== 'waka_super_admin') return false;
      const targetUnits = Array.isArray(item.tujuan_waka_units)
        ? item.tujuan_waka_units.filter(Boolean)
        : [];
      if (targetUnits.length === 0 || targetUnits.includes('ALL')) return true;
      return targetUnits.some((u) => wakaUnits.includes(u));
    });
    return sortSuratKeluarDesc(filtered);
  }, [suratKeluarList, isWakaMonitorMode, user]);

  // Daftar surat keluar aktif sesuai peran & tab
  const scopedList = useMemo(() => {
    if (canManageCrud) return sortSuratKeluarDesc(suratKeluarList);
    if (isWakaMonitorTab) return wakaMonitoredList;
    return myOwnList;
  }, [canManageCrud, isWakaMonitorTab, suratKeluarList, wakaMonitoredList, myOwnList]);

  const metrics = useMemo(() => {
    let menunggu = 0;
    let disetujui = 0;
    let ditolak = 0;
    scopedList.forEach((item) => {
      const st = normalizeStatusPengajuan(item.status_surat);
      if (st === 'Menunggu Diproses') menunggu += 1;
      else if (st === 'Disetujui' || st === 'Selesai') disetujui += 1;
      else if (st === 'Ditolak') ditolak += 1;
    });
    return {
      total: scopedList.length,
      menunggu,
      disetujui,
      ditolak,
    };
  }, [scopedList]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedList.filter((item) => {
      const normStatus = normalizeStatusPengajuan(item.status_surat);
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'DISETUJUI_GROUP') {
          if (normStatus !== 'Disetujui' && normStatus !== 'Selesai') return false;
        } else if (normStatus !== statusFilter) {
          return false;
        }
      }
      if (!q) return true;
      const nipPemohon = String(
        item.nip_pemohon || item.pengaju_nip || item.created_by || ''
      ).toLowerCase();
      const namaPemohon = String(
        item.nama_pemohon || item.pengaju_nama || pegawaiByNip[nipPemohon]?.nama || ''
      ).toLowerCase();
      const rekanText = Array.isArray(item.daftar_petugas)
        ? item.daftar_petugas.map((p) => `${p?.nama || ''} ${p?.nip || ''}`).join(' ').toLowerCase()
        : '';
      const tempatText = String(
        item.tempat || item.tempat_kegiatan || item.ditujukan_kepada || ''
      ).toLowerCase();
      return (
        nipPemohon.includes(q) ||
        namaPemohon.includes(q) ||
        rekanText.includes(q) ||
        String(item.perihal || '').toLowerCase().includes(q) ||
        tempatText.includes(q) ||
        String(item.nomor_surat || '').toLowerCase().includes(q)
      );
    });
  }, [scopedList, searchQuery, statusFilter, pegawaiByNip]);

  // Daftar Surat Pengantar Lomba/Kegiatan Siswa (urut terbaru — khusus Petugas Administrasi pada menu Surat Keluar)
  const sortedLombaList = useMemo(() => {
    return [...(pengantarLombaList || [])].sort((a, b) => {
      const timeDiff = getCreatedMillis(b) - getCreatedMillis(a);
      if (timeDiff !== 0) return timeDiff;
      return String(b.tgl_surat || '').localeCompare(String(a.tgl_surat || ''));
    });
  }, [pengantarLombaList]);

  const lombaMetrics = useMemo(() => {
    let menunggu = 0;
    let disetujui = 0;
    let ditolak = 0;
    sortedLombaList.forEach((item) => {
      const st = item.status_surat || 'Menunggu ACC';
      if (st === 'Menunggu ACC') menunggu += 1;
      else if (st === 'Disetujui' || st === 'Selesai') disetujui += 1;
      else if (st === 'Ditolak') ditolak += 1;
    });
    return {
      total: sortedLombaList.length,
      menunggu,
      disetujui,
      ditolak,
    };
  }, [sortedLombaList]);

  const filteredLombaList = useMemo(() => {
    const q = lombaSearchQuery.trim().toLowerCase();
    return sortedLombaList.filter((item) => {
      const st = item.status_surat || 'Menunggu ACC';
      if (lombaStatusFilter !== 'ALL') {
        if (lombaStatusFilter === 'DISETUJUI_GROUP') {
          if (st !== 'Disetujui' && st !== 'Selesai') return false;
        } else if (st !== lombaStatusFilter) {
          return false;
        }
      }
      if (!q) return true;
      const pesertaText = Array.isArray(item.daftar_peserta)
        ? item.daftar_peserta.map((p) => `${p?.nama || ''} ${p?.kelas || ''} ${p?.nis || ''}`).join(' ')
        : '';
      return (
        String(item.nama_pemohon || '').toLowerCase().includes(q) ||
        String(item.nip_pemohon || '').toLowerCase().includes(q) ||
        String(item.perihal || '').toLowerCase().includes(q) ||
        String(item.nama_kegiatan || '').toLowerCase().includes(q) ||
        String(item.penerima_tujuan || '').toLowerCase().includes(q) ||
        String(item.lokasi_1 || '').toLowerCase().includes(q) ||
        String(item.nomor_surat || '').toLowerCase().includes(q) ||
        pesertaText.toLowerCase().includes(q)
      );
    });
  }, [sortedLombaList, lombaSearchQuery, lombaStatusFilter]);

  // Daftar Surat Dispen Siswa (urut terbaru — khusus Petugas Administrasi pada menu Surat Keluar)
  const sortedDispenList = useMemo(() => {
    return [...(dispenSiswaList || [])].sort((a, b) => {
      const timeDiff = getCreatedMillis(b) - getCreatedMillis(a);
      if (timeDiff !== 0) return timeDiff;
      return String(b.tgl_surat || '').localeCompare(String(a.tgl_surat || ''));
    });
  }, [dispenSiswaList]);

  const dispenMetrics = useMemo(() => {
    let menunggu = 0;
    let disetujui = 0;
    let ditolak = 0;
    sortedDispenList.forEach((item) => {
      const st = item.status_surat || 'Menunggu ACC';
      if (st === 'Menunggu ACC') menunggu += 1;
      else if (st === 'Disetujui' || st === 'Selesai') disetujui += 1;
      else if (st === 'Ditolak') ditolak += 1;
    });
    return {
      total: sortedDispenList.length,
      menunggu,
      disetujui,
      ditolak,
    };
  }, [sortedDispenList]);

  const filteredDispenList = useMemo(() => {
    const q = dispenSearchQuery.trim().toLowerCase();
    return sortedDispenList.filter((item) => {
      const st = item.status_surat || 'Menunggu ACC';
      if (dispenStatusFilter !== 'ALL') {
        if (dispenStatusFilter === 'DISETUJUI_GROUP') {
          if (st !== 'Disetujui' && st !== 'Selesai') return false;
        } else if (st !== dispenStatusFilter) {
          return false;
        }
      }
      if (!q) return true;
      const pesertaText = Array.isArray(item.daftar_peserta)
        ? item.daftar_peserta.map((p) => `${p?.nama || ''} ${p?.kelas || ''} ${p?.nis || ''}`).join(' ')
        : '';
      return (
        String(item.nama_pemohon || '').toLowerCase().includes(q) ||
        String(item.nip_pemohon || '').toLowerCase().includes(q) ||
        String(item.perihal || '').toLowerCase().includes(q) ||
        String(item.penerima_tujuan || '').toLowerCase().includes(q) ||
        String(item.nama_kegiatan || '').toLowerCase().includes(q) ||
        String(item.penyelenggara || '').toLowerCase().includes(q) ||
        String(item.tempat_kegiatan || '').toLowerCase().includes(q) ||
        String(item.keterangan_kegiatan || '').toLowerCase().includes(q) ||
        String(item.nomor_surat || '').toLowerCase().includes(q) ||
        pesertaText.toLowerCase().includes(q)
      );
    });
  }, [sortedDispenList, dispenSearchQuery, dispenStatusFilter]);

  const resolvePemohon = (item) => {
    const firstPetugas =
      Array.isArray(item.daftar_petugas) && item.daftar_petugas.length > 0
        ? item.daftar_petugas[0]
        : null;
    const nip = String(
      item.nip_pemohon || item.pengaju_nip || firstPetugas?.nip || item.created_by || ''
    ).trim();
    const matched = nip ? pegawaiByNip[nip.toLowerCase()] : null;
    const nama =
      item.nama_pemohon ||
      item.pengaju_nama ||
      firstPetugas?.nama ||
      matched?.nama ||
      (item.unit_pengirim ? `Unit ${String(item.unit_pengirim).split('/')[0]}` : 'Karyawan');
    return { nip: nip || '-', nama };
  };

  // ==================== SUBMIT FORM KARYAWAN ====================

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    const nextErrors = {};

    if (perihal.trim().length < 3) {
      nextErrors.perihal = 'Perihal / Nama Kegiatan wajib diisi (minimal 3 karakter).';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tglKegiatan)) {
      nextErrors.tglKegiatan = 'Tanggal kegiatan wajib dipilih.';
    }
    const normMulai = normalizeTimeInput(jamMulai);
    const normSelesai = normalizeTimeInput(jamSelesai);
    if (!normMulai) {
      nextErrors.jamMulai = 'Jam mulai wajib diisi (format HH:MM, mis. 08:00).';
    }
    if (!jamSampaiSelesai) {
      if (!normSelesai) {
        nextErrors.jamSelesai = 'Jam selesai wajib diisi (format HH:MM) atau pilih s.d. Selesai.';
      } else if (normMulai && normSelesai < normMulai) {
        nextErrors.jamSelesai = 'Jam selesai tidak boleh lebih awal dari jam mulai.';
      }
    }
    if (tempat.trim().length < 2) {
      nextErrors.tempat = 'Tempat pelaksanaan kegiatan wajib diisi.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    setFormErrors({});
    setIsSubmittingForm(true);
    try {
      const waktuFormatted = buildWaktuLabel(normMulai, normSelesai, jamSampaiSelesai);
      const cleanPetugas = normalizeDaftarPetugas(daftarPetugas, {
        nama: user?.nama || '',
        nip: user?.nip || '',
        keterangan: '',
      });
      const cleanJudul =
        normalizeWhitespaceAndPunctuation(judulSurat).toUpperCase() || 'SURAT TUGAS';
      const cleanPerihal = formatTitleCase(perihal);
      const cleanTempat = formatTitleCase(tempat);
      const resolvedWakaUnits =
        tujuanPengajuan === 'waka_super_admin'
          ? tujuanWakaUnits.length > 0
            ? tujuanWakaUnits
            : ['ALL']
          : [];
      const resolvedTujuanLabel = buildTujuanPengajuanLabel(tujuanPengajuan, resolvedWakaUnits, wakaMonitorOptions);
      await onSubmitPengajuan({
        nip_pemohon: user?.nip || '',
        nama_pemohon: user?.nama || '',
        unit_pengirim: user?.unit || UNIT_OPTIONS[0],
        judul_surat: cleanJudul,
        perihal: cleanPerihal,
        tgl_kegiatan: tglKegiatan,
        tgl_kegiatan_selesai:
          tglKegiatanSelesai && tglKegiatanSelesai >= tglKegiatan ? tglKegiatanSelesai : '',
        tgl_pelaksanaan: tglKegiatan,
        tgl_surat: tglKegiatan,
        tgl_surat_masuk: getTodayIso(),
        jam_mulai: normMulai,
        jam_selesai: jamSampaiSelesai ? 'selesai' : normSelesai,
        waktu_kegiatan: waktuFormatted,
        tempat: cleanTempat,
        tempat_kegiatan: cleanTempat,
        ditujukan_kepada: cleanTempat,
        tujuan_pengajuan: tujuanPengajuan,
        tujuan_waka_units: resolvedWakaUnits,
        tujuan_waka_label: resolvedTujuanLabel,
        lampiran: lampiranFile?.name ? '1 Berkas Lampiran' : '-',
        berkas_nama: lampiranFile?.name || null,
        berkas_tipe: lampiranFile?.type || null,
        berkas_url: lampiranFile?.url || null,
        keterangan_petugas: cleanPetugas[0]?.keterangan || '-',
        daftar_petugas: cleanPetugas,
        sumber_pengajuan: 'karyawan',
        nomor_surat: '',
        status_surat: 'Menunggu Diproses',
        catatan_admin: '',
        sifat_surat: 'Biasa',
        kategori_rekap: 'Surat Tugas',
      });

      setJudulSurat('SURAT TUGAS');
      setPerihal('');
      setTempat('');
      setTujuanPengajuan('super_admin');
      setTujuanWakaUnits(['ALL']);
      setLampiranFile(null);
      setLampiranError('');
      setDaftarPetugas(
        user?.nama || user?.nip
          ? [{ nama: user?.nama || '', nip: user?.nip || '', keterangan: '' }]
          : []
      );
      setTglKegiatan(getTodayIso());
      setTglKegiatanSelesai('');
      setJamMulai('08:00');
      setJamSelesai('12:00');
      setJamSampaiSelesai(false);
      if (isRegularEmployee) setMobileEmployeeTab('riwayat');
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const handleUploadLampiran = async (event, mode = 'create') => {
    const file = event.target.files?.[0];
    if (!file) return;
    const setErr = mode === 'edit' ? setEditOwnLampiranError : setLampiranError;
    const setBusy = mode === 'edit' ? setEditOwnLampiranUploading : setLampiranUploading;
    const setFile = mode === 'edit' ? setEditOwnLampiran : setLampiranFile;
    setErr('');

    const lower = String(file.name || '').toLowerCase();
    const validType =
      file.type === 'application/pdf' ||
      file.type.startsWith('image/') ||
      file.type === 'application/msword' ||
      file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      /\.(pdf|jpe?g|png|webp|docx?)$/i.test(lower);

    if (!validType) {
      setErr('Format lampiran harus PDF, JPG, PNG, WEBP, DOC, atau DOCX.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_SERVER_UPLOAD_BYTES) {
      setErr('Ukuran lampiran maksimal 10 MB.');
      event.target.value = '';
      return;
    }

    setBusy(true);
    try {
      const uploaded = await uploadAttachmentFile(file);
      setFile({
        name: uploaded.name || file.name.slice(0, 175),
        type: uploaded.type || file.type || 'application/octet-stream',
        url: uploaded.url,
      });
    } catch (err) {
      setErr(err?.message || 'Gagal mengunggah berkas lampiran ke server.');
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };

  // ==================== EDIT PENGAJUAN SENDIRI (KARYAWAN) ====================

  const openEditOwnModal = (item) => {
    const parsedWaktu = parseWaktuFields(item);
    setEditOwnTarget(item);
    setEditOwnJudulSurat(resolveJudulSurat(item));
    setEditOwnPerihal(item.perihal || '');
    setEditOwnTgl(item.tgl_kegiatan || item.tgl_surat || getTodayIso());
    setEditOwnTglSelesai(item.tgl_kegiatan_selesai || '');
    setEditOwnJamMulai(parsedWaktu.jamMulai);
    setEditOwnJamSelesai(parsedWaktu.jamSelesai);
    setEditOwnSampaiSelesai(parsedWaktu.sampaiSelesai);
    setEditOwnTempat(item.tempat || item.tempat_kegiatan || item.ditujukan_kepada || '');
    setEditOwnTujuanPengajuan(
      item.tujuan_pengajuan === 'waka_super_admin' ? 'waka_super_admin' : 'super_admin'
    );
    setEditOwnTujuanWakaUnits(
      Array.isArray(item.tujuan_waka_units) && item.tujuan_waka_units.length > 0
        ? item.tujuan_waka_units
        : ['ALL']
    );
    setEditOwnLampiran(
      item.berkas_nama
        ? {
            name: item.berkas_nama,
            type: item.berkas_tipe || 'application/octet-stream',
            url: item.berkas_url || null,
          }
        : null
    );
    setEditOwnLampiranError('');
    setEditOwnDaftarPetugas(buildInitialPetugasFromRecord(item, pegawaiByNip));
    setEditOwnError('');
  };

  const handleSaveOwnEdit = async (e) => {
    e.preventDefault();
    if (!editOwnTarget) return;
    if (editOwnPerihal.trim().length < 3) {
      setEditOwnError('Perihal / Nama Kegiatan wajib diisi minimal 3 karakter.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(editOwnTgl)) {
      setEditOwnError('Tanggal kegiatan wajib dipilih.');
      return;
    }
    const normOwnMulai = normalizeTimeInput(editOwnJamMulai);
    const normOwnSelesai = normalizeTimeInput(editOwnJamSelesai);
    if (!normOwnMulai) {
      setEditOwnError('Jam mulai wajib diisi (format HH:MM, mis. 08:00).');
      return;
    }
    if (!editOwnSampaiSelesai) {
      if (!normOwnSelesai) {
        setEditOwnError('Jam selesai wajib diisi (format HH:MM) atau centang s.d. Selesai.');
        return;
      }
      if (normOwnSelesai < normOwnMulai) {
        setEditOwnError('Jam selesai tidak boleh lebih awal dari jam mulai.');
        return;
      }
    }
    if (editOwnTempat.trim().length < 2) {
      setEditOwnError('Tempat kegiatan wajib diisi.');
      return;
    }
    const cleanPetugas = normalizeDaftarPetugas(editOwnDaftarPetugas);
    if (cleanPetugas.length === 0) {
      setEditOwnError('Minimal 1 pegawai yang ditugaskan wajib diisi.');
      return;
    }

    setEditOwnError('');
    setIsSavingOwnEdit(true);
    try {
      const waktuFormatted = buildWaktuLabel(
        normOwnMulai,
        normOwnSelesai,
        editOwnSampaiSelesai
      );
      const cleanOwnJudul =
        normalizeWhitespaceAndPunctuation(editOwnJudulSurat).toUpperCase() || 'SURAT TUGAS';
      const cleanOwnPerihal = formatTitleCase(editOwnPerihal);
      const cleanOwnTempat = formatTitleCase(editOwnTempat);
      const resolvedEditWakaUnits =
        editOwnTujuanPengajuan === 'waka_super_admin'
          ? editOwnTujuanWakaUnits.length > 0
            ? editOwnTujuanWakaUnits
            : ['ALL']
          : [];
      const resolvedEditTujuanLabel = buildTujuanPengajuanLabel(
        editOwnTujuanPengajuan,
        resolvedEditWakaUnits,
        wakaMonitorOptions
      );
      const nextOwnStatus =
        editOwnTarget.status_surat === 'Ditolak'
          ? 'Menunggu Diproses'
          : editOwnTarget.status_surat || 'Menunggu Diproses';
      await onProcessPengajuan(editOwnTarget, {
        judul_surat: cleanOwnJudul,
        perihal: cleanOwnPerihal,
        tgl_kegiatan: editOwnTgl,
        tgl_kegiatan_selesai:
          editOwnTglSelesai && editOwnTglSelesai >= editOwnTgl ? editOwnTglSelesai : '',
        tgl_pelaksanaan: editOwnTgl,
        tgl_surat: editOwnTarget.tgl_penandatanganan || editOwnTgl,
        jam_mulai: normOwnMulai,
        jam_selesai: editOwnSampaiSelesai ? 'selesai' : normOwnSelesai,
        waktu_kegiatan: waktuFormatted,
        tempat: cleanOwnTempat,
        tempat_kegiatan: cleanOwnTempat,
        ditujukan_kepada: cleanOwnTempat,
        tujuan_pengajuan: editOwnTujuanPengajuan,
        tujuan_waka_units: resolvedEditWakaUnits,
        tujuan_waka_label: resolvedEditTujuanLabel,
        lampiran: editOwnLampiran?.name ? '1 Berkas Lampiran' : '-',
        berkas_nama: editOwnLampiran?.name || null,
        berkas_tipe: editOwnLampiran?.type || null,
        berkas_url: editOwnLampiran?.url || null,
        keterangan_petugas: cleanPetugas[0]?.keterangan || '-',
        daftar_petugas: cleanPetugas,
        peserta_tambahan: '',
        status_surat: nextOwnStatus,
      });
      setEditOwnTarget(null);
    } catch (err) {
      setEditOwnError(err?.message || 'Gagal menyimpan perubahan jadwal.');
    } finally {
      setIsSavingOwnEdit(false);
    }
  };

  // ==================== PROSES / SETUJUI (PETUGAS ADMINISTRASI) ====================

  const openProcessModal = (item) => {
    const currentNorm = normalizeStatusPengajuan(item.status_surat);
    const defaultNextStatus = currentNorm === 'Menunggu Diproses' ? 'Disetujui' : currentNorm;
    const unitForNomor = UNIT_OPTIONS.includes(item.unit_pengirim)
      ? item.unit_pengirim
      : UNIT_OPTIONS[0];
    const dateForNomor = item.tgl_kegiatan || item.tgl_surat || getTodayIso();
    const combinedOutgoing = [...suratKeluarList, ...pengantarLombaList, ...dispenSiswaList];
    const autoSuggested = ensureUniqueSequentialSurat({
      mode: 'keluar',
      unit: unitForNomor,
      tglSurat: dateForNomor,
      desiredNoUrut: item.no_urut || suggestedNoUrutKeluar,
      desiredNomorSurat: item.nomor_surat || '',
      existingList: combinedOutgoing,
      excludeId: item.id || null,
    }).nomor_surat;
    const parsedWaktu = parseWaktuFields(item);

    setProcessTarget(item);
    setProcessStatus(defaultNextStatus);
    setProcessJudulSurat(resolveJudulSurat(item));
    setProcessPerihal(item.perihal || '');
    setProcessNomor(item.nomor_surat || (defaultNextStatus === 'Ditolak' ? '' : autoSuggested));
    setProcessTglKegiatan(item.tgl_kegiatan || item.tgl_surat || getTodayIso());
    setProcessTglKegiatanSelesai(item.tgl_kegiatan_selesai || '');
    setProcessJamMulai(parsedWaktu.jamMulai);
    setProcessJamSelesai(parsedWaktu.jamSelesai);
    setProcessJamSampaiSelesai(parsedWaktu.sampaiSelesai);
    setProcessTempat(item.tempat || item.tempat_kegiatan || item.ditujukan_kepada || '');
    setProcessCatatan(item.catatan_admin || '');
    setProcessDaftarPetugas(buildInitialPetugasFromRecord(item, pegawaiByNip));
    setProcessPenandatangan(createDefaultPenandatangan(item));
    setProcessError('');
  };

  const handleAutoFillNomor = () => {
    if (!processTarget) return;
    const unitForNomor = UNIT_OPTIONS.includes(processTarget.unit_pengirim)
      ? processTarget.unit_pengirim
      : UNIT_OPTIONS[0];
    const dateForNomor =
      processPenandatangan.tanggal_surat ||
      processTglKegiatan ||
      processTarget.tgl_surat ||
      getTodayIso();
    const combinedOutgoing = [...suratKeluarList, ...pengantarLombaList, ...dispenSiswaList];
    const autoSuggested = ensureUniqueSequentialSurat({
      mode: 'keluar',
      unit: unitForNomor,
      tglSurat: dateForNomor,
      desiredNoUrut: processTarget.no_urut || suggestedNoUrutKeluar,
      desiredNomorSurat: '',
      existingList: combinedOutgoing,
      excludeId: processTarget.id || null,
    }).nomor_surat;
    setProcessNomor(autoSuggested);
    setProcessError('');
  };

  const handleSaveProcess = async (e) => {
    e.preventDefault();
    if (!processTarget) return;
    setProcessError('');

    const needsNomor = processStatus === 'Disetujui' || processStatus === 'Selesai';
    if (needsNomor && processNomor.trim().length < 3) {
      setProcessError('Nomor surat resmi wajib diisi saat menyetujui atau menyelesaikan pengajuan.');
      return;
    }
    const normProcMulai = normalizeTimeInput(processJamMulai);
    const normProcSelesai = normalizeTimeInput(processJamSelesai);
    if (!normProcMulai) {
      setProcessError('Jam mulai kegiatan wajib diisi (format HH:MM, mis. 08:00).');
      return;
    }
    if (!processJamSampaiSelesai) {
      if (!normProcSelesai) {
        setProcessError('Jam selesai kegiatan wajib diisi (format HH:MM) atau pilih s.d. Selesai.');
        return;
      }
      if (normProcSelesai < normProcMulai) {
        setProcessError('Jam selesai tidak boleh lebih awal dari jam mulai.');
        return;
      }
    }

    setIsSavingProcess(true);
    try {
      const cleanPetugas = normalizeDaftarPetugas(processDaftarPetugas);
      const waktuFormatted = buildWaktuLabel(
        normProcMulai,
        normProcSelesai,
        processJamSampaiSelesai
      );
      const resolvedTglSurat =
        processPenandatangan.tanggal_surat ||
        processTarget.tgl_penandatanganan ||
        processTarget.tgl_surat ||
        processTglKegiatan ||
        getTodayIso();

      const cleanProcJudul =
        normalizeWhitespaceAndPunctuation(processJudulSurat).toUpperCase() || 'SURAT TUGAS';
      const cleanProcPerihal = formatTitleCase(processPerihal) || processTarget.perihal || '';
      const cleanProcTempat = formatTitleCase(processTempat) || processTarget.tempat || '';
      const resolvedTglKeg = processTglKegiatan || processTarget.tgl_kegiatan || resolvedTglSurat;
      await onProcessPengajuan(processTarget, {
        status_surat: processStatus,
        judul_surat: cleanProcJudul,
        perihal: cleanProcPerihal,
        nomor_surat: processNomor.trim(),
        tgl_kegiatan: resolvedTglKeg,
        tgl_kegiatan_selesai:
          processTglKegiatanSelesai && processTglKegiatanSelesai >= resolvedTglKeg
            ? processTglKegiatanSelesai
            : '',
        tgl_pelaksanaan: resolvedTglKeg,
        tgl_surat: resolvedTglSurat,
        tgl_penandatanganan: resolvedTglSurat,
        jam_mulai: normProcMulai,
        jam_selesai: processJamSampaiSelesai ? 'selesai' : normProcSelesai,
        waktu_kegiatan: waktuFormatted,
        tempat: cleanProcTempat,
        tempat_kegiatan: cleanProcTempat,
        ditujukan_kepada: cleanProcTempat || processTarget.ditujukan_kepada || '',
        catatan_admin: formatSentenceCase(processCatatan, { multiline: false }),
        keterangan_petugas: cleanPetugas[0]?.keterangan || '-',
        daftar_petugas: cleanPetugas,
        peserta_tambahan: '',
        penandatangan_tipe: processPenandatangan.penandatangan_tipe || 'ks',
        jabatan_penandatangan: String(processPenandatangan.jabatan_penandatangan || '').trim(),
        nama_penandatangan: String(processPenandatangan.nama_penandatangan || '').trim(),
        nip_penandatangan: String(processPenandatangan.nip_penandatangan || '').trim(),
        diproses_oleh: user?.nama || 'Petugas Administrasi',
        diproses_pada: new Date().toISOString(),
      });
      setProcessTarget(null);
    } catch (err) {
      setProcessError(err?.message || 'Gagal memperbarui status pengajuan.');
    } finally {
      setIsSavingProcess(false);
    }
  };

  // ==================== PROSES / ACC PENGANTAR LOMBA (PETUGAS ADMINISTRASI) ====================

  const buildNextLombaPair = (item, tglSuratOverride) => {
    const combinedExisting = [...suratKeluarList, ...pengantarLombaList, ...dispenSiswaList];
    const tgl = tglSuratOverride || item?.tgl_surat || getTodayIso();
    const unit = UNIT_OPTIONS.includes(item?.unit_pengirim) ? item.unit_pengirim : 'Kesiswaan/SIS';
    return ensureUniqueSequentialSurat({
      mode: 'keluar',
      unit,
      tglSurat: tgl,
      desiredNoUrut: item?.no_urut || '',
      desiredNomorSurat: item?.nomor_surat || '',
      existingList: combinedExisting,
      excludeId: item?.id || null,
    });
  };

  const openCreateLombaModal = () => {
    const today = getTodayIso();
    const pair = buildNextLombaPair({ unit_pengirim: 'Kesiswaan/SIS', tgl_surat: today }, today);
    setLombaTarget({
      _isCreate: true,
      perihal: 'Surat Pengantar Lomba',
      nama_pemohon: user?.nama || 'Petugas Administrasi',
      nip_pemohon: user?.nip || '',
      tgl_surat: today,
      kota_surat: 'Purwokerto',
      penerima_tujuan: '',
    });
    setLombaStatus('Disetujui');
    setLombaNoUrut(pair.no_urut);
    setLombaNomor(pair.nomor_surat);
    setLombaNote('');
    setLombaError('');
    setLombaSig(createDefaultPenandatangan({ tgl_penandatanganan: today }));
    setLombaEdit({
      kota_surat: 'Purwokerto',
      tgl_surat: today,
      perihal: 'Surat Pengantar Lomba',
      penerima_tujuan: '',
      tempat_tujuan: 'di Tempat',
      nama_kegiatan: '',
      tgl_kegiatan_mulai: today,
      tgl_kegiatan_selesai: '',
      tanggal_kegiatan: formatHariTanggalRentang(today, ''),
      jam_mulai: '',
      jam_selesai: '',
      jam_sampai_selesai: false,
      waktu_kegiatan: '',
      lokasi_1: '',
      lokasi_2: '',
      nama_sekolah: 'SMK Telkom Purwokerto',
      tahun_pelajaran: '2026/2027',
      daftar_peserta: [{ nama: '', kelas: '', nis: '' }],
    });
  };

  const openLombaModal = (item) => {
    setLombaTarget(item);
    setLombaError('');
    const currentStatus = item.status_surat || 'Menunggu ACC';
    setLombaStatus(currentStatus === 'Menunggu ACC' ? 'Disetujui' : currentStatus);
    if (item.nomor_surat) {
      setLombaNoUrut(item.no_urut || '');
      setLombaNomor(item.nomor_surat || '');
    } else {
      const pair = buildNextLombaPair(item, item.tgl_surat);
      setLombaNoUrut(pair.no_urut);
      setLombaNomor(pair.nomor_surat);
    }
    setLombaNote(item.catatan_admin || '');
    setLombaSig(
      createDefaultPenandatangan({
        ...item,
        tgl_penandatanganan: item.tgl_penandatanganan || item.tgl_surat,
      })
    );
    const pesertaRows =
      Array.isArray(item.daftar_peserta) && item.daftar_peserta.length > 0
        ? item.daftar_peserta.map((p) => ({
            nama: String(p?.nama || ''),
            kelas: String(p?.kelas || ''),
            nis: String(p?.nis || ''),
          }))
        : [{ nama: '', kelas: '', nis: '' }];
    setLombaEdit({
      kota_surat: item.kota_surat || 'Purwokerto',
      tgl_surat: item.tgl_surat || getTodayIso(),
      perihal: PERIHAL_PENGANTAR_OPTIONS.includes(item.perihal)
        ? item.perihal
        : 'Surat Pengantar Lomba',
      penerima_tujuan: item.penerima_tujuan || '',
      tempat_tujuan: 'di Tempat',
      nama_kegiatan: item.nama_kegiatan || '',
      tgl_kegiatan_mulai:
        item.tgl_kegiatan_mulai ||
        (/^\d{4}-\d{2}-\d{2}$/.test(String(item.tanggal_kegiatan || '').trim())
          ? String(item.tanggal_kegiatan).trim()
          : ''),
      tgl_kegiatan_selesai: item.tgl_kegiatan_selesai || '',
      tanggal_kegiatan: item.tanggal_kegiatan || '',
      jam_mulai: item.jam_mulai || '',
      jam_selesai: item.jam_selesai === 'selesai' ? '' : item.jam_selesai || '',
      jam_sampai_selesai: /^selesai$/i.test(String(item.jam_selesai || '').trim()),
      waktu_kegiatan: item.waktu_kegiatan || '',
      lokasi_1: item.lokasi_1 || '',
      lokasi_2: item.lokasi_2 || '',
      nama_sekolah: item.nama_sekolah || 'SMK Telkom Purwokerto',
      tahun_pelajaran: item.tahun_pelajaran || '2026/2027',
      daftar_peserta: pesertaRows,
    });
  };

  const handleAutoNomorLomba = () => {
    if (!lombaTarget) return;
    const pair = buildNextLombaPair(
      { ...lombaTarget, no_urut: '', nomor_surat: '' },
      lombaSig.tanggal_surat || lombaEdit.tgl_surat || lombaTarget.tgl_surat
    );
    setLombaNoUrut(pair.no_urut);
    setLombaNomor(pair.nomor_surat);
  };

  const buildEditedLombaPayload = () => {
    const cleanPeserta = normalizeDaftarPeserta(lombaEdit.daftar_peserta);
    const resolvedPerihal = PERIHAL_PENGANTAR_OPTIONS.includes(lombaEdit.perihal)
      ? lombaEdit.perihal
      : 'Surat Pengantar Lomba';
    const cleanLombaMulai = /^\d{4}-\d{2}-\d{2}$/.test(String(lombaEdit.tgl_kegiatan_mulai || ''))
      ? lombaEdit.tgl_kegiatan_mulai
      : '';
    const cleanLombaSelesai =
      cleanLombaMulai &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(lombaEdit.tgl_kegiatan_selesai || '')) &&
      lombaEdit.tgl_kegiatan_selesai >= cleanLombaMulai
        ? lombaEdit.tgl_kegiatan_selesai
        : '';
    const resolvedLombaTanggal = cleanLombaMulai
      ? formatHariTanggalRentang(cleanLombaMulai, cleanLombaSelesai)
      : formatDateText(lombaEdit.tanggal_kegiatan) || lombaTarget?.tanggal_kegiatan || '';
    const lJm = String(lombaEdit.jam_mulai || '').trim();
    const lJs = String(lombaEdit.jam_selesai || '').trim();
    const resolvedLombaWaktu = lJm
      ? lombaEdit.jam_sampai_selesai
        ? `${lJm.replace(':', '.')} WIB s.d. Selesai`
        : lJs
        ? `${lJm.replace(':', '.')} - ${lJs.replace(':', '.')} WIB`
        : `${lJm.replace(':', '.')} WIB s.d. Selesai`
      : String(lombaEdit.waktu_kegiatan || '').trim();
    return {
      jenis_template: 'pengantar_lomba',
      kota_surat: formatTitleCase(lombaEdit.kota_surat) || 'Purwokerto',
      tgl_surat: lombaEdit.tgl_surat || lombaTarget?.tgl_surat || getTodayIso(),
      perihal: resolvedPerihal,
      penerima_tujuan:
        formatTitleCase(lombaEdit.penerima_tujuan) || lombaTarget?.penerima_tujuan || '',
      tempat_tujuan: 'di Tempat',
      nama_kegiatan:
        formatTitleCase(lombaEdit.nama_kegiatan) || lombaTarget?.nama_kegiatan || '',
      tgl_kegiatan_mulai: cleanLombaMulai,
      tgl_kegiatan_selesai: cleanLombaSelesai,
      tanggal_kegiatan: resolvedLombaTanggal,
      jam_mulai: lJm,
      jam_selesai: lombaEdit.jam_sampai_selesai ? 'selesai' : lJs,
      waktu_kegiatan: resolvedLombaWaktu,
      lokasi_1: formatTitleCase(lombaEdit.lokasi_1) || lombaTarget?.lokasi_1 || '',
      lokasi_2: lombaEdit.lokasi_2?.trim() ? formatTitleCase(lombaEdit.lokasi_2) : '',
      nama_sekolah: formatTitleCase(lombaEdit.nama_sekolah) || 'SMK Telkom Purwokerto',
      tahun_pelajaran: String(lombaEdit.tahun_pelajaran || '').trim() || '2026/2027',
      daftar_peserta: cleanPeserta,
      unit_pengirim: lombaTarget?.unit_pengirim || 'Kesiswaan/SIS',
    };
  };

  const handleSaveLombaAcc = async (e) => {
    e.preventDefault();
    if (!lombaTarget || !canManageCrud) return;
    const editedFields = buildEditedLombaPayload();
    if (lombaTarget._isCreate) {
      if (editedFields.penerima_tujuan.length < 2) {
        setLombaError('Kepada Yth. (Panitia / Instansi Tujuan) wajib diisi.');
        return;
      }
      if (editedFields.nama_kegiatan.length < 3) {
        setLombaError('Nama Kegiatan / Kompetisi wajib diisi.');
        return;
      }
      if (editedFields.tanggal_kegiatan.length < 2) {
        setLombaError('Tanggal Kegiatan wajib diisi.');
        return;
      }
      if (editedFields.lokasi_1.length < 2) {
        setLombaError('Lokasi Kegiatan 1 wajib diisi.');
        return;
      }
      if (editedFields.daftar_peserta.length === 0) {
        setLombaError('Minimal 1 peserta siswa wajib diisi.');
        return;
      }
    }
    setLombaError('');
    setSavingLomba(true);
    try {
      const fullPayload = {
        ...editedFields,
        status_surat: lombaStatus,
        no_urut: lombaNoUrut.trim(),
        nomor_surat: lombaNomor.trim(),
        catatan_admin: formatSentenceCase(lombaNote, { multiline: false }),
        tgl_penandatanganan: lombaSig.tanggal_surat || editedFields.tgl_surat,
        penandatangan_tipe: lombaSig.penandatangan_tipe,
        jabatan_penandatangan: lombaSig.jabatan_penandatangan,
        nama_penandatangan: lombaSig.nama_penandatangan,
        nip_penandatangan: lombaSig.nip_penandatangan,
      };
      if (lombaTarget._isCreate && onCreatePengantarLomba) {
        await onCreatePengantarLomba(fullPayload);
      } else if (onProcessPengantarLomba) {
        await onProcessPengantarLomba(lombaTarget, fullPayload);
      }
      setLombaTarget(null);
    } finally {
      setSavingLomba(false);
    }
  };

  const handleConfirmDeleteLomba = async () => {
    if (!deleteLombaTarget || !onDeletePengantarLomba) return;
    setDeletingLomba(true);
    try {
      await onDeletePengantarLomba(deleteLombaTarget);
      setDeleteLombaTarget(null);
    } finally {
      setDeletingLomba(false);
    }
  };

  const waktuPreview = jamMulai
    ? buildWaktuLabel(jamMulai, jamSelesai, jamSampaiSelesai)
    : 'HH:mm - HH:mm WIB';

  const isAdminLombaTab = canManageCrud && adminCategoryTab === 'pengantar-lomba';
  const isAdminDispenTab = canManageCrud && adminCategoryTab === 'dispen-siswa';

  // ==================== PROSES / ACC SURAT DISPEN SISWA (PETUGAS ADMINISTRASI) ====================

  const buildNextDispenPair = (item, tglSuratOverride) => {
    const combinedExisting = [...suratKeluarList, ...pengantarLombaList, ...dispenSiswaList];
    const tgl = tglSuratOverride || item?.tgl_surat || getTodayIso();
    const unit = UNIT_OPTIONS.includes(item?.unit_pengirim) ? item.unit_pengirim : 'Kesiswaan/SIS';
    return ensureUniqueSequentialSurat({
      mode: 'keluar',
      unit,
      tglSurat: tgl,
      desiredNoUrut: item?.no_urut || '',
      desiredNomorSurat: item?.nomor_surat || '',
      existingList: combinedExisting,
      excludeId: item?.id || null,
    });
  };

  const openCreateDispenModal = () => {
    const today = getTodayIso();
    const pair = buildNextDispenPair({ unit_pengirim: 'Kesiswaan/SIS', tgl_surat: today }, today);
    setDispenTarget({
      _isCreate: true,
      perihal: 'Rekomendasi Dispensasi / Izin',
      nama_pemohon: user?.nama || 'Petugas Administrasi',
      nip_pemohon: user?.nip || '',
      tgl_surat: today,
      kota_surat: 'Purwokerto',
      penerima_tujuan: '',
    });
    setDispenStatus('Disetujui');
    setDispenNoUrut(pair.no_urut);
    setDispenNomor(pair.nomor_surat);
    setDispenKeterangan('');
    setDispenNote('');
    setDispenError('');
    setDispenSig(createDefaultPenandatangan({ tgl_penandatanganan: today }));
    setDispenEdit({
      kota_surat: 'Purwokerto',
      tgl_surat: today,
      lampiran: '-',
      perihal: 'Rekomendasi Dispensasi / Izin',
      penerima_tujuan: '',
      tempat_tujuan: 'di Tempat',
      nama_sekolah: 'SMK Telkom Purwokerto',
      nama_kegiatan: '',
      penyelenggara: '',
      tgl_kegiatan_mulai: today,
      tgl_kegiatan_selesai: '',
      tanggal_kegiatan: formatHariTanggalRentang(today, ''),
      jam_mulai: '08:00',
      jam_selesai: '12:00',
      jam_sampai_selesai: true,
      waktu_kegiatan: '08.00 WIB s.d. Selesai',
      tempat_kegiatan: '',
      daftar_peserta: [{ nama: '', kelas: '', nis: '' }],
    });
  };

  const openDispenModal = (item) => {
    setDispenTarget(item);
    setDispenError('');
    const currentStatus = item.status_surat || 'Menunggu ACC';
    setDispenStatus(currentStatus === 'Menunggu ACC' ? 'Disetujui' : currentStatus);
    if (item.nomor_surat) {
      setDispenNoUrut(item.no_urut || '');
      setDispenNomor(item.nomor_surat || '');
    } else {
      const pair = buildNextDispenPair(item, item.tgl_surat);
      setDispenNoUrut(pair.no_urut);
      setDispenNomor(pair.nomor_surat);
    }
    setDispenKeterangan(
      item.keterangan_kegiatan && item.keterangan_kegiatan !== '-'
        ? item.keterangan_kegiatan
        : item.keterangan_tambahan || ''
    );
    setDispenNote(item.catatan_admin || '');
    setDispenSig(
      createDefaultPenandatangan({
        ...item,
        tgl_penandatanganan: item.tgl_penandatanganan || item.tgl_surat,
      })
    );
    const pesertaRows =
      Array.isArray(item.daftar_peserta) && item.daftar_peserta.length > 0
        ? item.daftar_peserta.map((p) => ({
            nama: String(p?.nama || ''),
            kelas: String(p?.kelas || ''),
            nis: String(p?.nis || ''),
          }))
        : [{ nama: '', kelas: '', nis: '' }];
    const dispenMulai =
      item.tgl_kegiatan_mulai ||
      (/^\d{4}-\d{2}-\d{2}$/.test(String(item.tanggal_kegiatan || '').trim())
        ? String(item.tanggal_kegiatan).trim()
        : '');
    const dispenSelesai = item.tgl_kegiatan_selesai || '';
    const rawDWaktu = String(item.waktu_kegiatan || '').trim();
    const dSdSelesai =
      /^selesai$/i.test(String(item.jam_selesai || '').trim()) ||
      /s\.?d\.?\s*selesai/i.test(rawDWaktu);
    const dTimes = rawDWaktu.match(/\d{1,2}[:.]\d{2}/g) || [];
    setDispenEdit({
      kota_surat: item.kota_surat || 'Purwokerto',
      tgl_surat: item.tgl_surat || getTodayIso(),
      lampiran: item.lampiran || '-',
      perihal: item.perihal || 'Rekomendasi Dispensasi / Izin',
      penerima_tujuan: item.penerima_tujuan || '',
      tempat_tujuan: 'di Tempat',
      nama_sekolah: item.nama_sekolah || 'SMK Telkom Purwokerto',
      nama_kegiatan: item.nama_kegiatan || '',
      penyelenggara: item.penyelenggara || '',
      tgl_kegiatan_mulai: dispenMulai,
      tgl_kegiatan_selesai: dispenSelesai,
      tanggal_kegiatan: dispenMulai
        ? formatHariTanggalRentang(dispenMulai, dispenSelesai)
        : item.tanggal_kegiatan || '',
      jam_mulai: item.jam_mulai || (dTimes[0] ? dTimes[0].replace('.', ':').padStart(5, '0') : '08:00'),
      jam_selesai:
        item.jam_selesai && item.jam_selesai !== 'selesai'
          ? item.jam_selesai
          : dTimes[1]
          ? dTimes[1].replace('.', ':').padStart(5, '0')
          : '12:00',
      jam_sampai_selesai: dSdSelesai,
      waktu_kegiatan: rawDWaktu,
      tempat_kegiatan: item.tempat_kegiatan || '',
      daftar_peserta: pesertaRows,
    });
  };

  const handleAutoNomorDispen = () => {
    if (!dispenTarget) return;
    const pair = buildNextDispenPair(
      { ...dispenTarget, no_urut: '', nomor_surat: '' },
      dispenSig.tanggal_surat || dispenEdit.tgl_surat || dispenTarget.tgl_surat
    );
    setDispenNoUrut(pair.no_urut);
    setDispenNomor(pair.nomor_surat);
  };

  const buildEditedDispenPayload = () => {
    const cleanPeserta = normalizeDaftarPeserta(dispenEdit.daftar_peserta);
    const cleanDispenMulai = /^\d{4}-\d{2}-\d{2}$/.test(String(dispenEdit.tgl_kegiatan_mulai || ''))
      ? dispenEdit.tgl_kegiatan_mulai
      : '';
    const cleanDispenSelesai =
      cleanDispenMulai &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(dispenEdit.tgl_kegiatan_selesai || '')) &&
      dispenEdit.tgl_kegiatan_selesai >= cleanDispenMulai
        ? dispenEdit.tgl_kegiatan_selesai
        : '';
    const resolvedDispenTanggal = cleanDispenMulai
      ? formatHariTanggalRentang(cleanDispenMulai, cleanDispenSelesai)
      : formatDateText(dispenEdit.tanggal_kegiatan) || dispenTarget?.tanggal_kegiatan || '';
    const dJm = String(dispenEdit.jam_mulai || '').trim();
    const dJs = String(dispenEdit.jam_selesai || '').trim();
    const resolvedDispenWaktu = dJm
      ? dispenEdit.jam_sampai_selesai
        ? `${dJm.replace(':', '.')} WIB s.d. Selesai`
        : dJs
        ? `${dJm.replace(':', '.')} - ${dJs.replace(':', '.')} WIB`
        : `${dJm.replace(':', '.')} WIB s.d. Selesai`
      : dispenEdit.waktu_kegiatan?.trim()
      ? formatTimeText(dispenEdit.waktu_kegiatan)
      : '';
    return {
      jenis_template: 'dispen_siswa',
      kota_surat: formatTitleCase(dispenEdit.kota_surat) || 'Purwokerto',
      tgl_surat: dispenEdit.tgl_surat || dispenTarget?.tgl_surat || getTodayIso(),
      lampiran: String(dispenEdit.lampiran || '').trim() || '-',
      perihal:
        formatTitleCase(dispenEdit.perihal) ||
        dispenTarget?.perihal ||
        'Rekomendasi Dispensasi / Izin',
      penerima_tujuan: formatTitleCase(dispenEdit.penerima_tujuan) || '',
      tempat_tujuan: 'di Tempat',
      nama_sekolah: formatTitleCase(dispenEdit.nama_sekolah) || 'SMK Telkom Purwokerto',
      nama_kegiatan:
        formatTitleCase(dispenEdit.nama_kegiatan) || dispenTarget?.nama_kegiatan || '',
      penyelenggara: formatTitleCase(dispenEdit.penyelenggara) || '',
      tgl_kegiatan_mulai: cleanDispenMulai,
      tgl_kegiatan_selesai: cleanDispenSelesai,
      tanggal_kegiatan: resolvedDispenTanggal,
      jam_mulai: dJm,
      jam_selesai: dispenEdit.jam_sampai_selesai ? 'selesai' : dJs,
      waktu_kegiatan: resolvedDispenWaktu,
      tempat_kegiatan: formatTitleCase(dispenEdit.tempat_kegiatan) || '',
      daftar_peserta: cleanPeserta,
      unit_pengirim: dispenTarget?.unit_pengirim || 'Kesiswaan/SIS',
    };
  };

  const handleSaveDispenAcc = async (e) => {
    e.preventDefault();
    if (!dispenTarget || !canManageCrud) return;
    const editedFields = buildEditedDispenPayload();
    if (dispenTarget._isCreate) {
      if (editedFields.penerima_tujuan.length < 2) {
        setDispenError('Kepada Yth. (Guru / Kelas) wajib diisi.');
        return;
      }
      if (editedFields.nama_kegiatan.length < 3) {
        setDispenError('Nama Kegiatan / Lomba wajib diisi.');
        return;
      }
      if (editedFields.tanggal_kegiatan.length < 2) {
        setDispenError('Hari / Tanggal Kegiatan wajib diisi.');
        return;
      }
      if (editedFields.tempat_kegiatan.length < 2) {
        setDispenError('Tempat Kegiatan wajib diisi.');
        return;
      }
      if (editedFields.daftar_peserta.length === 0) {
        setDispenError('Minimal 1 peserta siswa wajib diisi.');
        return;
      }
    }
    setDispenError('');
    setSavingDispen(true);
    try {
      const fullPayload = {
        ...editedFields,
        status_surat: dispenStatus,
        no_urut: dispenNoUrut.trim(),
        nomor_surat: dispenNomor.trim(),
        keterangan_kegiatan: dispenKeterangan.trim()
          ? formatSentenceCase(dispenKeterangan, { multiline: false })
          : '-',
        catatan_admin: formatSentenceCase(dispenNote, { multiline: false }),
        tgl_penandatanganan: dispenSig.tanggal_surat || editedFields.tgl_surat,
        penandatangan_tipe: dispenSig.penandatangan_tipe,
        jabatan_penandatangan: dispenSig.jabatan_penandatangan,
        nama_penandatangan: dispenSig.nama_penandatangan,
        nip_penandatangan: dispenSig.nip_penandatangan,
      };
      if (dispenTarget._isCreate && onCreateDispenSiswa) {
        await onCreateDispenSiswa(fullPayload);
      } else if (onProcessDispenSiswa) {
        await onProcessDispenSiswa(dispenTarget, fullPayload);
      }
      setDispenTarget(null);
    } finally {
      setSavingDispen(false);
    }
  };

  const handleConfirmDeleteDispen = async () => {
    if (!deleteDispenTarget || !onDeleteDispenSiswa) return;
    setDeletingDispen(true);
    try {
      await onDeleteDispenSiswa(deleteDispenTarget);
      setDeleteDispenTarget(null);
    } finally {
      setDeletingDispen(false);
    }
  };

  return (
    <div className={isRegularEmployee ? 'space-y-4 lg:space-y-8' : 'space-y-8'}>
      <datalist id="sk-time-presets">
        {TIME_PRESET_OPTIONS.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      {/* Baris Judul & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div
            className={`${
              isRegularEmployee ? 'hidden lg:flex' : 'flex'
            } items-center gap-1.5 text-xs text-zinc-500`}
          >
            <button
              type="button"
              onClick={() => onNavigate(defaultHomeView)}
              className="hover:text-[#CD0B20] transition-colors"
            >
              {canManageCrud ? 'Ringkasan' : isWaka ? 'Disposisi dari KS' : 'Beranda'}
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">Surat Keluar</span>
          </div>

          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950">
            {canManageCrud ? (
              'Surat Keluar'
            ) : isWakaMonitorMode ? (
              'Surat Keluar & Pantauan Waka'
            ) : (
              <>
                <span className="lg:hidden">Surat Tugas</span>
                <span className="hidden lg:inline">Pengajuan Surat Keluar</span>
              </>
            )}
          </h1>
          <p
            className={`${
              isRegularEmployee ? 'hidden lg:block' : 'block'
            } text-sm text-zinc-500 mt-1`}
          >
            {canManageCrud
              ? 'Kelola pengajuan Surat Tugas, Surat Pengantar Lomba/Kegiatan Siswa, dan Surat Dispen Siswa secara terpilah, terbitkan nomor resmi, dan cetak dokumen.'
              : isWakaMonitorTab
              ? 'Mode Pantau Waka (Lihat Saja): memantau pengajuan surat keluar karyawan beserta lampiran. Pengeditan, penomoran, dan pencetakan hanya oleh Petugas Administrasi.'
              : 'Ajukan surat kegiatan beserta lampiran ke Petugas Administrasi (atau sekalian pantauan Waka). Penerbitan nomor, pengeditan akhir, dan cetak dilakukan oleh Petugas Administrasi.'}
          </p>
        </div>

        {canManageCrud && !isAdminLombaTab && !isAdminDispenTab && onOpenManualModal && (
          <button
            type="button"
            onClick={() => onOpenManualModal('keluar')}
            className="telkom-sheen inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-[#CD0B20] to-[#B5081B] hover:from-[#B5081B] hover:to-[#980616] rounded-full shadow-[0_10px_22px_-8px_rgba(205,11,32,0.52)] hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Buat Surat Tugas</span>
          </button>
        )}

        {canManageCrud && isAdminLombaTab && onCreatePengantarLomba && (
          <button
            type="button"
            onClick={openCreateLombaModal}
            className="telkom-sheen inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-[#CD0B20] to-[#B5081B] hover:from-[#B5081B] hover:to-[#980616] rounded-full shadow-[0_10px_22px_-8px_rgba(205,11,32,0.52)] hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Buat Pengantar Lomba/Kegiatan</span>
          </button>
        )}

        {canManageCrud && isAdminDispenTab && onCreateDispenSiswa && (
          <button
            type="button"
            onClick={openCreateDispenModal}
            className="telkom-sheen inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-[#CD0B20] to-[#B5081B] hover:from-[#B5081B] hover:to-[#980616] rounded-full shadow-[0_10px_22px_-8px_rgba(205,11,32,0.52)] hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Buat Surat Dispen Siswa</span>
          </button>
        )}
      </div>

      {/* Tab Pemilah Khusus Waka: Pantauan Pengajuan Karyawan (Read-Only) vs Pengajuan Saya */}
      {isWakaMonitorMode && (
        <div
          role="tablist"
          aria-label="Pilah tampilan Surat Keluar Waka"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-100 border border-zinc-200/80 rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={wakaViewTab === 'pantauan'}
            onClick={() => setWakaViewTab('pantauan')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${
              wakaViewTab === 'pantauan'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            <Eye
              className={`w-4 h-4 shrink-0 ${
                wakaViewTab === 'pantauan' ? 'text-indigo-600' : 'text-zinc-400'
              }`}
              aria-hidden="true"
            />
            <span>Pantauan Pengajuan Karyawan</span>
            <span className="font-mono text-xs tabular-nums text-zinc-500">
              {wakaMonitoredList.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={wakaViewTab === 'saya'}
            onClick={() => setWakaViewTab('saya')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${
              wakaViewTab === 'saya'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            <Send
              className={`w-4 h-4 shrink-0 ${
                wakaViewTab === 'saya' ? 'text-[#CD0B20]' : 'text-zinc-400'
              }`}
              aria-hidden="true"
            />
            <span>Pengajuan Saya</span>
            <span className="font-mono text-xs tabular-nums text-zinc-500">
              {myOwnList.length}
            </span>
          </button>
        </div>
      )}

      {/* PEMILAH JENIS SURAT KELUAR (KHUSUS PETUGAS ADMINISTRASI: 3 KARTU KATEGORI MENONJOL) */}
      {canManageCrud && (
        <section aria-label="Pilih kategori Surat Keluar" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Pilih Jenis Surat Keluar
            </p>
            <span className="text-xs text-zinc-400">
              Klik kartu untuk berpindah daftar surat
            </span>
          </div>
          <div
            role="tablist"
            aria-label="Pilah jenis Surat Keluar"
            className="grid grid-cols-1 md:grid-cols-3 gap-3.5"
          >
            {[
              {
                id: 'surat-tugas',
                idx: '01',
                title: 'Surat Tugas',
                subtitle: 'Penugasan & kegiatan pegawai',
                count: metrics.total,
                pending: metrics.menunggu,
                pendingLabel: 'menunggu',
                Icon: FileCheck2,
              },
              {
                id: 'pengantar-lomba',
                idx: '02',
                title: 'Surat Pengantar Lomba/Kegiatan Siswa',
                subtitle: 'Pengantar peserta lomba & kegiatan',
                count: lombaMetrics.total,
                pending: lombaMetrics.menunggu,
                pendingLabel: 'menunggu ACC',
                Icon: Trophy,
              },
              {
                id: 'dispen-siswa',
                idx: '03',
                title: 'Surat Dispen Siswa',
                subtitle: 'Izin dispensasi kegiatan siswa',
                count: dispenMetrics.total,
                pending: dispenMetrics.menunggu,
                pendingLabel: 'menunggu ACC',
                Icon: ScrollText,
              },
            ].map((cat) => {
              const isActive = adminCategoryTab === cat.id;
              const CatIcon = cat.Icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setAdminCategoryTab(cat.id)}
                  className={`telkom-interactive-card telkom-sheen group relative overflow-hidden text-left rounded-2xl p-5 border cursor-pointer flex flex-col justify-between gap-4 ${
                    isActive
                      ? 'bg-gradient-to-br from-white/95 via-white/95 to-rose-50/85 backdrop-blur-md text-zinc-950 border-[#CD0B20] ring-1 ring-[#CD0B20]/15 shadow-[0_14px_32px_-16px_rgba(205,11,32,0.34)]'
                      : 'telkom-glass-card text-zinc-900 border-zinc-200/80 shadow-[0_10px_26px_-18px_rgba(15,23,42,0.14)] hover:border-red-200 hover:shadow-[0_16px_32px_-18px_rgba(205,11,32,0.22)]'
                  }`}
                >
                  <svg
                    className={`pointer-events-none absolute -right-5 -top-5 w-24 h-24 text-[#CD0B20] transition-opacity duration-300 ${
                      isActive ? 'opacity-[0.13]' : 'opacity-[0.05] group-hover:opacity-[0.11]'
                    }`}
                    viewBox="0 0 120 120"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle cx="88" cy="32" r="44" stroke="currentColor" strokeWidth="1.75" />
                    <circle cx="88" cy="32" r="26" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
                  </svg>

                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <span
                      className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 transition-all duration-200 ${
                        isActive
                          ? 'bg-gradient-to-br from-[#CD0B20] to-[#B5081B] text-white shadow-[0_8px_18px_-6px_rgba(205,11,32,0.5)]'
                          : 'bg-red-50 text-[#CD0B20] border border-red-100 group-hover:bg-[#CD0B20] group-hover:text-white group-hover:border-[#CD0B20]'
                      }`}
                    >
                      <CatIcon className="w-5 h-5" aria-hidden="true" />
                    </span>

                    <div className="flex items-center gap-2">
                      {cat.pending > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#CD0B20] text-white font-mono text-[10px] font-bold tabular-nums whitespace-nowrap shadow-xs">
                          {cat.pending} {cat.pendingLabel}
                        </span>
                      ) : isActive ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#CD0B20] text-white text-[10px] font-bold tracking-wider uppercase shadow-xs">
                          Aktif
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-zinc-400 group-hover:text-[#CD0B20] transition-colors">
                          Lihat →
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="relative z-10 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-snug text-zinc-950">
                        {cat.title}
                      </p>
                      <p className="text-xs mt-0.5 leading-snug text-zinc-500">
                        {cat.subtitle}
                      </p>
                    </div>
                    <span
                      className={`font-display text-3xl font-extrabold tabular-nums leading-none shrink-0 ${
                        isActive ? 'text-[#CD0B20]' : 'text-zinc-900'
                      }`}
                    >
                      {loading ? '—' : cat.count}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {isAdminLombaTab ? (
        <>
          {/* Pita Metrik Editorial Pengantar Lomba */}
          <section
            aria-label="Ringkasan Surat Pengantar Lomba/Kegiatan Siswa"
            className="telkom-glass-card rounded-2xl border border-zinc-200/80 shadow-[0_12px_30px_-18px_rgba(15,23,42,0.14)] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/75 overflow-hidden"
          >
            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Total Pengantar</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
                {loading ? '—' : lombaMetrics.total}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Pengajuan &amp; terbitan</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Menunggu ACC</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#CD0B20] tabular-nums mt-1 leading-none">
                {loading ? '—' : lombaMetrics.menunggu}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Perlu ACC &amp; nomor surat</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Disetujui / Selesai</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
                {loading ? '—' : lombaMetrics.disetujui}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Siap cetak PDF / Word</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Ditolak / Revisi</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-500 tabular-nums mt-1 leading-none">
                {loading ? '—' : lombaMetrics.ditolak}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Menunggu perbaikan</p>
            </div>
          </section>

          {/* Tabel Pengajuan Surat Pengantar Lomba/Kegiatan Siswa */}
          <section
            aria-label="Tabel Surat Pengantar Lomba/Kegiatan Siswa"
            className="telkom-glass-card border border-zinc-200/80 rounded-2xl shadow-[0_14px_34px_-20px_rgba(15,23,42,0.14)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950">
                  Daftar Surat Pengantar Lomba/Kegiatan Siswa
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Diisi oleh karyawan atau dibuat langsung Petugas Administrasi, lalu diberi nomor resmi dan siap cetak.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:flex-none sm:w-72 min-w-[220px]">
                  <Search
                    className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={lombaSearchQuery}
                    onChange={(e) => setLombaSearchQuery(e.target.value)}
                    placeholder="Cari pengaju, perihal, lomba, peserta..."
                    aria-label="Cari surat pengantar lomba/kegiatan siswa"
                    className="w-full h-9 pl-9 pr-3 text-sm bg-zinc-50/80 border border-zinc-200 rounded-xl focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
                  />
                </div>

                <div className="relative shrink-0">
                  <select
                    value={lombaStatusFilter}
                    onChange={(e) => setLombaStatusFilter(e.target.value)}
                    aria-label="Filter status pengantar lomba/kegiatan siswa"
                    className="appearance-none h-9 pl-3 pr-8 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                  >
                    <option value="ALL">Semua Status</option>
                    <option value="Menunggu ACC">Menunggu ACC</option>
                    <option value="DISETUJUI_GROUP">Disetujui / Selesai</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto lg:overflow-x-visible">
              <table className="w-full lg:table-fixed text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50/90 border-b border-zinc-200/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <th className="py-3 px-4 lg:w-[20%]">Pengaju &amp; Tujuan</th>
                    <th className="py-3 px-4 lg:w-[31%]">Perihal, Kegiatan &amp; Peserta</th>
                    <th className="py-3 px-4 lg:w-[24%]">Tanggal &amp; Nomor Surat</th>
                    <th className="py-3 px-4 lg:w-[10%]">Status</th>
                    <th className="py-3 px-4 lg:w-[15%] text-right">Aksi</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-zinc-100 text-[13px] text-zinc-800">
                  {loading ? (
                    Array.from({ length: 3 }).map((_, idx) => (
                      <tr key={`lomba-skel-${idx}`} className="animate-pulse">
                        <td className="py-3.5 px-3.5"><div className="h-4 w-28 bg-zinc-200 rounded" /></td>
                        <td className="py-3.5 px-3.5"><div className="h-4 w-48 bg-zinc-200 rounded" /></td>
                        <td className="py-3.5 px-3.5"><div className="h-4 w-32 bg-zinc-200 rounded" /></td>
                        <td className="py-3.5 px-3.5"><div className="h-6 w-20 bg-zinc-200 rounded" /></td>
                        <td className="py-3.5 px-3.5"><div className="h-8 w-24 bg-zinc-200 rounded ml-auto" /></td>
                      </tr>
                    ))
                  ) : filteredLombaList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-16 px-6 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 flex items-center justify-center mx-auto mb-3">
                          <Trophy className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <p className="font-display text-base font-bold text-zinc-900">
                          {sortedLombaList.length === 0
                            ? 'Belum Ada Pengajuan Pengantar Lomba/Kegiatan Siswa'
                            : 'Tidak Ada Data yang Sesuai Filter'}
                        </p>
                        <p className="text-sm text-zinc-500 mt-1 max-w-md mx-auto">
                          {sortedLombaList.length === 0
                            ? 'Klik tombol Buat Pengantar Lomba/Kegiatan di kanan atas atau tunggu pengajuan masuk dari karyawan.'
                            : 'Ubah kata kunci pencarian atau pilih "Semua Status" untuk menampilkan seluruh pengajuan.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredLombaList.map((item) => {
                      const status = item.status_surat || 'Menunggu ACC';
                      const isPending = status === 'Menunggu ACC';
                      const isApproved = status === 'Disetujui' || status === 'Selesai';
                      const isRejected = status === 'Ditolak';
                      const pesertaCount = Array.isArray(item.daftar_peserta)
                        ? item.daftar_peserta.length
                        : 0;
                      const hasNomor = Boolean(item.nomor_surat && String(item.nomor_surat).trim());
                      const isCopied = copiedId === item.id;

                      const badgeCls = isApproved
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : isRejected
                        ? 'bg-red-50 text-[#CD0B20] border-red-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200';
                      const dotCls = isApproved
                        ? 'bg-emerald-500'
                        : isRejected
                        ? 'bg-[#CD0B20]'
                        : 'bg-amber-500';

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-zinc-50/80 transition-colors align-top group"
                        >
                          <td className="py-3.5 px-3.5 break-words">
                            <p className="font-semibold text-zinc-900 leading-snug">
                              {item.nama_pemohon || item.created_by || 'Karyawan'}
                            </p>
                            {item.nip_pemohon && (
                              <p className="font-mono text-[11px] text-zinc-500 mt-0.5">
                                NIP {item.nip_pemohon}
                              </p>
                            )}
                            <p className="text-xs text-zinc-500 mt-1 leading-snug">
                              Yth. {item.penerima_tujuan || '-'}
                            </p>
                          </td>

                          <td className="py-3.5 px-3.5 leading-snug break-words">
                            <p className="font-medium text-zinc-900">{item.perihal || '-'}</p>
                            <p className="text-xs text-zinc-600 mt-1">
                              {[item.nama_kegiatan, item.tanggal_kegiatan, item.lokasi_1]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                            <button
                              type="button"
                              onClick={() => openLombaModal(item)}
                              className="mt-1.5 text-[11px] font-semibold text-[#CD0B20] hover:underline"
                            >
                              Lihat {pesertaCount} peserta siswa
                            </button>
                            {item.catatan_admin && (
                              <p className="text-[11px] text-zinc-500 mt-1.5 bg-zinc-50 border border-zinc-200/70 rounded-md px-2 py-1">
                                <span className="font-semibold text-zinc-700">Catatan:</span>{' '}
                                {item.catatan_admin}
                              </p>
                            )}
                          </td>

                          <td className="py-3.5 px-3.5 break-words">
                            <p className="font-mono text-xs font-medium text-zinc-800 tabular-nums">
                              {formatTanggalIndo(item.tgl_surat)}
                            </p>
                            <div className="mt-1.5">
                              {hasNomor ? (
                                <button
                                  type="button"
                                  onClick={() => onCopyNomor?.(item)}
                                  title="Klik untuk menyalin nomor surat"
                                  className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-zinc-800 bg-zinc-100/80 hover:bg-red-50 hover:text-[#CD0B20] border border-zinc-200/70 px-2 py-0.5 rounded-md transition-colors text-left whitespace-nowrap"
                                >
                                  <span>{item.nomor_surat}</span>
                                  {isCopied ? (
                                    <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                  ) : (
                                    <Copy className="w-3 h-3 text-zinc-400 group-hover:text-[#CD0B20] shrink-0" />
                                  )}
                                </button>
                              ) : (
                                <span className="text-[11px] italic text-zinc-400">
                                  Belum bernomor
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-semibold leading-tight whitespace-nowrap ${badgeCls}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotCls}`} aria-hidden="true" />
                              <span>{status}</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openLombaModal(item)}
                                title="Edit rincian surat & proses ACC"
                                className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                                  isPending
                                    ? 'bg-[#CD0B20] text-white hover:bg-[#A8091A]'
                                    : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200'
                                }`}
                              >
                                {isPending ? (
                                  <FileCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                ) : (
                                  <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                )}
                                <span>{isPending ? 'Edit & ACC' : 'Edit'}</span>
                              </button>

                              {onPrintPengantarLomba && (
                                <button
                                  type="button"
                                  onClick={() => onPrintPengantarLomba(item)}
                                  title="Pratinjau & Cetak / Unduh Word"
                                  aria-label={`Cetak ${item.perihal}`}
                                  className="w-7 h-7 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {onDeletePengantarLomba && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteLombaTarget(item)}
                                  title="Hapus pengantar lomba/kegiatan siswa"
                                  aria-label={`Hapus ${item.perihal}`}
                                  className="w-7 h-7 rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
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

            <div className="hidden lg:flex px-5 py-3 bg-zinc-50/70 border-t border-zinc-200/80 flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
              <span className="tabular-nums">
                Menampilkan <strong className="text-zinc-800">{filteredLombaList.length}</strong> dari{' '}
                <strong className="text-zinc-800">{sortedLombaList.length}</strong> surat pengantar lomba/kegiatan siswa
              </span>
              <span className="font-mono text-zinc-500">
                NIP {user?.nip} · {user?.nama}
              </span>
            </div>
          </section>
        </>
      ) : isAdminDispenTab ? (
        <>
          {/* Pita Metrik Editorial Surat Dispen Siswa */}
          <section
            aria-label="Ringkasan Surat Dispen Siswa"
            className="telkom-glass-card rounded-2xl border border-zinc-200/80 shadow-[0_12px_30px_-18px_rgba(15,23,42,0.14)] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/75 overflow-hidden"
          >
            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Total Dispen</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
                {loading ? '—' : dispenMetrics.total}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Pengajuan &amp; terbitan</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Menunggu ACC</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#CD0B20] tabular-nums mt-1 leading-none">
                {loading ? '—' : dispenMetrics.menunggu}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Perlu ACC &amp; nomor surat</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Disetujui / Selesai</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
                {loading ? '—' : dispenMetrics.disetujui}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Siap cetak PDF / Word</p>
            </div>

            <div className="p-4 sm:px-5 sm:py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Ditolak / Revisi</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-500 tabular-nums mt-1 leading-none">
                {loading ? '—' : dispenMetrics.ditolak}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1.5">Menunggu perbaikan</p>
            </div>
          </section>

          {/* Tabel Pengajuan Surat Dispen Siswa */}
          <section
            aria-label="Tabel Surat Dispen Siswa"
            className="telkom-glass-card border border-zinc-200/80 rounded-2xl shadow-[0_14px_34px_-20px_rgba(15,23,42,0.14)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950">
                  Daftar Surat Dispen Siswa
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Diisi oleh karyawan atau dibuat langsung Petugas Administrasi, lalu diberi nomor resmi dan siap cetak.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:flex-none sm:w-72 min-w-[220px]">
                  <Search
                    className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={dispenSearchQuery}
                    onChange={(e) => setDispenSearchQuery(e.target.value)}
                    placeholder="Cari pengaju, perihal, kegiatan, siswa..."
                    aria-label="Cari surat dispen siswa"
                    className="w-full h-9 pl-9 pr-3 text-sm bg-zinc-50/80 border border-zinc-200 rounded-xl focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
                  />
                </div>

                <div className="relative shrink-0">
                  <select
                    value={dispenStatusFilter}
                    onChange={(e) => setDispenStatusFilter(e.target.value)}
                    aria-label="Filter status surat dispen siswa"
                    className="appearance-none h-9 pl-3 pr-8 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
                  >
                    <option value="ALL">Semua Status</option>
                    <option value="Menunggu ACC">Menunggu ACC</option>
                    <option value="DISETUJUI_GROUP">Disetujui / Selesai</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto lg:overflow-x-visible">
              <table className="w-full lg:table-fixed text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50/90 border-b border-zinc-200/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <th className="py-3 px-4 lg:w-[20%]">Pengaju &amp; Tujuan</th>
                    <th className="py-3 px-4 lg:w-[31%]">Perihal, Kegiatan &amp; Siswa</th>
                    <th className="py-3 px-4 lg:w-[24%]">Tanggal &amp; Nomor Surat</th>
                    <th className="py-3 px-4 lg:w-[10%]">Status</th>
                    <th className="py-3 px-4 lg:w-[15%] text-right">Aksi</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-zinc-100 text-[13px] text-zinc-800">
                  {loading ? (
                    Array.from({ length: 3 }).map((_, idx) => (
                      <tr key={`dispen-skel-${idx}`} className="animate-pulse">
                        <td className="py-3.5 px-3.5"><div className="h-4 w-28 bg-zinc-200 rounded" /></td>
                        <td className="py-3.5 px-3.5"><div className="h-4 w-48 bg-zinc-200 rounded" /></td>
                        <td className="py-3.5 px-3.5"><div className="h-4 w-32 bg-zinc-200 rounded" /></td>
                        <td className="py-3.5 px-3.5"><div className="h-6 w-20 bg-zinc-200 rounded" /></td>
                        <td className="py-3.5 px-3.5"><div className="h-8 w-24 bg-zinc-200 rounded ml-auto" /></td>
                      </tr>
                    ))
                  ) : filteredDispenList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-16 px-6 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 ring-1 ring-sky-200/70 flex items-center justify-center mx-auto mb-3">
                          <ScrollText className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <p className="font-display text-base font-bold text-zinc-900">
                          {sortedDispenList.length === 0
                            ? 'Belum Ada Pengajuan Surat Dispen Siswa'
                            : 'Tidak Ada Data yang Sesuai Filter'}
                        </p>
                        <p className="text-sm text-zinc-500 mt-1 max-w-md mx-auto">
                          {sortedDispenList.length === 0
                            ? 'Klik tombol Buat Surat Dispen Siswa di kanan atas atau tunggu pengajuan masuk dari karyawan.'
                            : 'Ubah kata kunci pencarian atau pilih "Semua Status" untuk menampilkan seluruh pengajuan.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredDispenList.map((item) => {
                      const status = item.status_surat || 'Menunggu ACC';
                      const isPending = status === 'Menunggu ACC';
                      const isApproved = status === 'Disetujui' || status === 'Selesai';
                      const isRejected = status === 'Ditolak';
                      const pesertaCount = Array.isArray(item.daftar_peserta)
                        ? item.daftar_peserta.length
                        : 0;
                      const hasNomor = Boolean(item.nomor_surat && String(item.nomor_surat).trim());
                      const isCopied = copiedId === item.id;

                      const badgeCls = isApproved
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : isRejected
                        ? 'bg-red-50 text-[#CD0B20] border-red-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200';
                      const dotCls = isApproved
                        ? 'bg-emerald-500'
                        : isRejected
                        ? 'bg-[#CD0B20]'
                        : 'bg-amber-500';

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-zinc-50/80 transition-colors align-top group"
                        >
                          <td className="py-3.5 px-3.5 break-words">
                            <p className="font-semibold text-zinc-900 leading-snug">
                              {item.nama_pemohon || item.created_by || 'Karyawan'}
                            </p>
                            {item.nip_pemohon && (
                              <p className="font-mono text-[11px] text-zinc-500 mt-0.5">
                                NIP {item.nip_pemohon}
                              </p>
                            )}
                            {item.penerima_tujuan ? (
                              <p className="text-xs text-zinc-500 mt-1 leading-snug">
                                Yth. {item.penerima_tujuan}
                              </p>
                            ) : item.unit_pengirim ? (
                              <p className="text-xs text-zinc-500 mt-1 leading-snug">
                                {item.unit_pengirim}
                              </p>
                            ) : null}
                          </td>

                          <td className="py-3.5 px-3.5 leading-snug break-words">
                            <p className="font-medium text-zinc-900">{item.perihal || '-'}</p>
                            <p className="text-xs text-zinc-600 mt-1">
                              {[
                                item.nama_kegiatan,
                                item.penyelenggara,
                                item.tanggal_kegiatan,
                                item.waktu_kegiatan,
                                item.tempat_kegiatan,
                                item.keterangan_kegiatan && item.keterangan_kegiatan !== '-'
                                  ? item.keterangan_kegiatan
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                            <button
                              type="button"
                              onClick={() => openDispenModal(item)}
                              className="mt-1.5 text-[11px] font-semibold text-[#CD0B20] hover:underline"
                            >
                              Lihat {pesertaCount} siswa dispensasi
                            </button>
                            {item.catatan_admin && (
                              <p className="text-[11px] text-zinc-500 mt-1.5 bg-zinc-50 border border-zinc-200/70 rounded-md px-2 py-1">
                                <span className="font-semibold text-zinc-700">Catatan:</span>{' '}
                                {item.catatan_admin}
                              </p>
                            )}
                          </td>

                          <td className="py-3.5 px-3.5 break-words">
                            <p className="font-mono text-xs font-medium text-zinc-800 tabular-nums">
                              {formatTanggalIndo(item.tgl_surat)}
                            </p>
                            <div className="mt-1.5">
                              {hasNomor ? (
                                <button
                                  type="button"
                                  onClick={() => onCopyNomor?.(item)}
                                  title="Klik untuk menyalin nomor surat"
                                  className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-zinc-800 bg-zinc-100/80 hover:bg-red-50 hover:text-[#CD0B20] border border-zinc-200/70 px-2 py-0.5 rounded-md transition-colors text-left whitespace-nowrap"
                                >
                                  <span>{item.nomor_surat}</span>
                                  {isCopied ? (
                                    <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                  ) : (
                                    <Copy className="w-3 h-3 text-zinc-400 group-hover:text-[#CD0B20] shrink-0" />
                                  )}
                                </button>
                              ) : (
                                <span className="text-[11px] italic text-zinc-400">
                                  Belum bernomor
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-semibold leading-tight whitespace-nowrap ${badgeCls}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotCls}`} aria-hidden="true" />
                              <span>{status}</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openDispenModal(item)}
                                title="Edit rincian surat & proses ACC"
                                className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                                  isPending
                                    ? 'bg-[#CD0B20] text-white hover:bg-[#A8091A]'
                                    : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200'
                                }`}
                              >
                                {isPending ? (
                                  <FileCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                ) : (
                                  <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                )}
                                <span>{isPending ? 'Edit & ACC' : 'Edit'}</span>
                              </button>

                              {onPrintDispenSiswa && (
                                <button
                                  type="button"
                                  onClick={() => onPrintDispenSiswa(item)}
                                  title="Pratinjau & Cetak / Unduh Word"
                                  aria-label={`Cetak ${item.perihal}`}
                                  className="w-7 h-7 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {onDeleteDispenSiswa && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteDispenTarget(item)}
                                  title="Hapus surat dispen siswa"
                                  aria-label={`Hapus ${item.perihal}`}
                                  className="w-7 h-7 rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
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

            <div className="hidden lg:flex px-5 py-3 bg-zinc-50/70 border-t border-zinc-200/80 flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
              <span className="tabular-nums">
                Menampilkan <strong className="text-zinc-800">{filteredDispenList.length}</strong> dari{' '}
                <strong className="text-zinc-800">{sortedDispenList.length}</strong> surat dispen siswa
              </span>
              <span className="font-mono text-zinc-500">
                NIP {user?.nip} · {user?.nama}
              </span>
            </div>
          </section>
        </>
      ) : (
        <>

      {/* Ringkasan Mobile Sederhana & Ramah Lansia (Khusus Karyawan Biasa) */}
      {isRegularEmployee && (
        <div className="lg:hidden space-y-3">
          <section
            aria-label="Ringkasan Surat Saya"
            className="bg-white rounded-2xl border border-zinc-200 grid grid-cols-3 divide-x divide-zinc-200 py-3.5 text-center shadow-xs"
          >
            <div>
              <p className="text-[13px] font-semibold text-zinc-600">Total</p>
              <p className="font-display text-[26px] font-bold text-zinc-950 tabular-nums leading-tight mt-0.5">
                {loading ? '—' : metrics.total}
              </p>
            </div>
            <div>
              <p className="text-[13px] font-semibold text-zinc-600">Diproses</p>
              <p className="font-display text-[26px] font-bold text-[#CD0B20] tabular-nums leading-tight mt-0.5">
                {loading ? '—' : metrics.menunggu}
              </p>
            </div>
            <div>
              <p className="text-[13px] font-semibold text-zinc-600">Selesai</p>
              <p className="font-display text-[26px] font-bold text-emerald-700 tabular-nums leading-tight mt-0.5">
                {loading ? '—' : metrics.disetujui}
              </p>
            </div>
          </section>

          {/* 2 Tab Besar & Jelas: Buat Surat vs Riwayat */}
          <div
            role="tablist"
            aria-label="Pilih tampilan surat"
            className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-zinc-200/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileEmployeeTab === 'buat'}
              onClick={() => setMobileEmployeeTab('buat')}
              className={`h-12 rounded-xl text-[15px] font-bold transition-all cursor-pointer ${
                mobileEmployeeTab === 'buat'
                  ? 'bg-[#CD0B20] text-white shadow-sm'
                  : 'text-zinc-700 hover:text-zinc-950'
              }`}
            >
              Buat Surat
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileEmployeeTab === 'riwayat'}
              onClick={() => setMobileEmployeeTab('riwayat')}
              className={`h-12 rounded-xl text-[15px] font-bold transition-all cursor-pointer ${
                mobileEmployeeTab === 'riwayat'
                  ? 'bg-[#CD0B20] text-white shadow-sm'
                  : 'text-zinc-700 hover:text-zinc-950'
              }`}
            >
              Riwayat ({metrics.total})
            </button>
          </div>
        </div>
      )}

      {/* Pita Metrik Editorial Surat Tugas */}
      <section
        aria-label="Ringkasan Pengajuan Surat Keluar"
        className={`${
          isRegularEmployee ? 'hidden lg:grid' : 'grid'
        } telkom-glass-card rounded-2xl border border-zinc-200/80 shadow-[0_12px_30px_-18px_rgba(15,23,42,0.14)] grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/75 overflow-hidden`}
      >
        <div className="p-4 sm:px-5 sm:py-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">
            {canManageCrud ? 'Total Pengajuan' : 'Pengajuan Saya'}
          </p>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
            {loading ? '—' : metrics.total}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1.5">Tercatat di sistem</p>
        </div>

        <div className="p-4 sm:px-5 sm:py-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Menunggu Diproses</p>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#CD0B20] tabular-nums mt-1 leading-none">
            {loading ? '—' : metrics.menunggu}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1.5">Antrean verifikasi TU</p>
        </div>

        <div className="p-4 sm:px-5 sm:py-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Disetujui / Selesai</p>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tabular-nums mt-1 leading-none">
            {loading ? '—' : metrics.disetujui}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1.5">Nomor surat diterbitkan</p>
        </div>

        <div className="p-4 sm:px-5 sm:py-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500">Ditolak</p>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-500 tabular-nums mt-1 leading-none">
            {loading ? '—' : metrics.ditolak}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1.5">Perlu perbaikan / revisi</p>
        </div>
      </section>

      {/* Info Mode Pantau Khusus Waka */}
      {isWakaMonitorTab && (
        <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/80 px-4 py-3 flex items-start gap-2.5 text-xs text-indigo-950">
          <Eye className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Mode Pantau Waka (Lihat Saja):</strong> Menampilkan pengajuan surat keluar karyawan yang dikirim ke{' '}
            <strong>Waka &amp; Petugas Administrasi</strong>. Anda dapat melihat detail dan berkas lampiran. Pengeditan, penerbitan nomor surat, dan cetak dokumen hanya dapat dilakukan oleh <strong>Petugas Administrasi</strong>.
          </p>
        </div>
      )}

      {/* FORM PENGAJUAN SURAT KELUAR (KHUSUS ROLE KARYAWAN / NON-PETUGAS ADMINISTRASI) */}
      {!canManageCrud && !isWakaMonitorTab && (
        <section
          aria-labelledby="form-pengajuan-sk-heading"
          className={`${
            isRegularEmployee && mobileEmployeeTab !== 'buat' ? 'hidden lg:block' : 'block'
          } bg-white border border-zinc-200/80 rounded-2xl lg:rounded-xl overflow-hidden shadow-xs`}
        >
          <div className="px-4 lg:px-6 py-4 border-b border-zinc-200/80 bg-zinc-50/60 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="form-pengajuan-sk-heading"
                className="font-display text-[17px] lg:text-lg font-bold text-zinc-950"
              >
                <span className="lg:hidden">Isi Data Surat</span>
                <span className="hidden lg:inline">Formulir Pengajuan Surat Kegiatan</span>
              </h2>
              <p className="hidden lg:block text-xs text-zinc-500 mt-0.5">
                Data pengajuan akan otomatis masuk ke dashboard Petugas Administrasi Tata Usaha dengan status{' '}
                <span className="font-semibold text-amber-700">Menunggu Diproses</span>.
              </p>
            </div>
            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-zinc-200 text-xs font-mono text-zinc-600">
              <Clock className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
              <span>{waktuPreview}</span>
            </span>
          </div>

          <form onSubmit={handleSubmitForm} noValidate className="p-4 lg:p-6 space-y-5">
            {/* Identitas Ringkas di Mobile (Tidak Perlu 2 Kotak Input Abu-Abu) */}
            {isRegularEmployee && (
              <div className="lg:hidden rounded-xl bg-zinc-50 border border-zinc-200 px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-zinc-950 truncate">{user?.nama}</p>
                  <p className="text-[13px] font-mono text-zinc-600 mt-0.5">NIP {user?.nip}</p>
                </div>
                <span className="text-xs font-bold text-zinc-600 bg-white border border-zinc-200 px-2.5 py-1 rounded-lg shrink-0">
                  Pemohon
                </span>
              </div>
            )}

            {/* Baris 1: NIP & Nama Karyawan (Auto-fill Read-Only) */}
            <div
              className={`${
                isRegularEmployee ? 'hidden lg:grid' : 'grid'
              } grid-cols-1 sm:grid-cols-2 gap-4`}
            >
              <div>
                <label
                  htmlFor="sk-nip"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  NIP
                </label>
                <input
                  id="sk-nip"
                  type="text"
                  readOnly
                  value={user?.nip || ''}
                  className="w-full h-10 px-3.5 text-sm font-mono font-medium text-zinc-700 bg-zinc-100/80 border border-zinc-200 rounded-lg cursor-not-allowed outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sk-nama"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Nama Karyawan
                </label>
                <input
                  id="sk-nama"
                  type="text"
                  readOnly
                  value={user?.nama || ''}
                  className="w-full h-10 px-3.5 text-sm font-medium text-zinc-700 bg-zinc-100/80 border border-zinc-200 rounded-lg cursor-not-allowed outline-none"
                />
              </div>
            </div>

            {/* Baris 2: Perihal / Nama Kegiatan */}
            <div>
              <label
                htmlFor="sk-perihal"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Perihal / Nama Kegiatan <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="sk-perihal"
                type="text"
                maxLength={250}
                autoCapitalize="words"
                autoCorrect="on"
                spellCheck={true}
                value={perihal}
                onChange={(e) => {
                  setPerihal(e.target.value);
                  if (formErrors.perihal) setFormErrors((p) => ({ ...p, perihal: undefined }));
                }}
                onBlur={() => perihal.trim() && setPerihal(formatTitleCase(perihal))}
                placeholder="Contoh: Surat Tugas Pendampingan LKS Tingkat Provinsi Jawa Tengah"
                className={`w-full h-10 px-3.5 text-sm rounded-lg border outline-none transition-all ${
                  formErrors.perihal
                    ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                    : 'bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900'
                }`}
              />
              {formErrors.perihal && (
                <p className="mt-1 text-xs text-[#CD0B20]">{formErrors.perihal}</p>
              )}
            </div>

            {/* Baris 3: Hari & Tanggal Mulai (+ Selesai Opsional), Jam Mulai & Jam Selesai */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
              <div>
                <div className="h-5 flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="sk-tgl-kegiatan"
                    className="text-xs font-semibold text-zinc-700"
                  >
                    Tanggal Mulai <span className="text-[#CD0B20]">*</span>
                  </label>
                  {getHariIndonesia(tglKegiatan) && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-red-50 border border-red-100 text-[11px] font-bold text-[#CD0B20]">
                      {getHariIndonesia(tglKegiatan)}
                    </span>
                  )}
                </div>
                <input
                  id="sk-tgl-kegiatan"
                  type="date"
                  value={tglKegiatan}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTglKegiatan(val);
                    if (tglKegiatanSelesai && tglKegiatanSelesai < val) {
                      setTglKegiatanSelesai('');
                    }
                    if (formErrors.tglKegiatan) {
                      setFormErrors((p) => ({ ...p, tglKegiatan: undefined }));
                    }
                  }}
                  className={`w-full h-10 px-3.5 text-sm font-mono tabular-nums rounded-lg border outline-none transition-all ${
                    formErrors.tglKegiatan
                      ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                      : 'bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900'
                  }`}
                />
                {formErrors.tglKegiatan && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{formErrors.tglKegiatan}</p>
                )}
              </div>

              <div>
                <div className="h-5 flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="sk-tgl-selesai"
                    className="text-xs font-semibold text-zinc-700"
                  >
                    Sampai Tanggal <span className="font-normal text-zinc-400">(Opsional)</span>
                  </label>
                  {tglKegiatanSelesai && getHariIndonesia(tglKegiatanSelesai) ? (
                    <button
                      type="button"
                      onClick={() => setTglKegiatanSelesai('')}
                      title="Kosongkan jika 1 hari"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-100 text-[11px] font-bold text-[#CD0B20] hover:bg-red-100 cursor-pointer"
                    >
                      <span>{getHariIndonesia(tglKegiatanSelesai)}</span>
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="text-[11px] text-zinc-400">1 hari</span>
                  )}
                </div>
                <input
                  id="sk-tgl-selesai"
                  type="date"
                  min={tglKegiatan || undefined}
                  value={tglKegiatanSelesai}
                  onChange={(e) => setTglKegiatanSelesai(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm font-mono tabular-nums rounded-lg border bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900 outline-none transition-all"
                />
              </div>

              <div>
                <div className="h-5 flex items-center mb-1.5">
                  <label
                    htmlFor="sk-jam-mulai"
                    className="text-xs font-semibold text-zinc-700"
                  >
                    Jam Mulai <span className="text-[#CD0B20]">*</span>
                  </label>
                </div>
                <div className="relative">
                  <Clock
                    className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="sk-jam-mulai"
                    type="text"
                    inputMode="numeric"
                    list="sk-time-presets"
                    maxLength={8}
                    value={jamMulai}
                    onChange={(e) => {
                      setJamMulai(e.target.value);
                      if (formErrors.jamMulai || formErrors.jamSelesai) {
                        setFormErrors((p) => ({
                          ...p,
                          jamMulai: undefined,
                          jamSelesai: undefined,
                        }));
                      }
                    }}
                    onBlur={() => {
                      const norm = normalizeTimeInput(jamMulai);
                      if (norm) setJamMulai(norm);
                    }}
                    placeholder="08:00"
                    className={`w-full h-10 pl-9 pr-3 text-sm font-mono tabular-nums rounded-lg border outline-none transition-all ${
                      formErrors.jamMulai
                        ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                        : 'bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900'
                    }`}
                  />
                </div>
                {formErrors.jamMulai && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{formErrors.jamMulai}</p>
                )}
              </div>

              <div>
                <div className="h-5 flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="sk-jam-selesai"
                    className="text-xs font-semibold text-zinc-700"
                  >
                    Jam Selesai {!jamSampaiSelesai && <span className="text-[#CD0B20]">*</span>}
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={jamSampaiSelesai}
                      onChange={(e) => {
                        setJamSampaiSelesai(e.target.checked);
                        if (formErrors.jamSelesai) {
                          setFormErrors((p) => ({ ...p, jamSelesai: undefined }));
                        }
                      }}
                      className="w-3.5 h-3.5 accent-[#CD0B20] rounded cursor-pointer"
                    />
                    <span className={jamSampaiSelesai ? 'text-[#CD0B20]' : 'text-zinc-600'}>
                      s.d. Selesai
                    </span>
                  </label>
                </div>
                {jamSampaiSelesai ? (
                  <button
                    type="button"
                    onClick={() => setJamSampaiSelesai(false)}
                    title="Klik untuk ganti ke jam spesifik"
                    className="w-full h-10 px-3.5 text-sm font-semibold text-[#CD0B20] bg-red-50/60 border border-red-200 rounded-lg flex items-center justify-between transition-colors hover:bg-red-50"
                  >
                    <span>s.d. Selesai</span>
                    <span className="text-[11px] font-normal text-zinc-500">Ubah jam</span>
                  </button>
                ) : (
                  <div className="relative">
                    <Clock
                      className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="sk-jam-selesai"
                      type="text"
                      inputMode="numeric"
                      list="sk-time-presets"
                      maxLength={8}
                      value={jamSelesai}
                      onChange={(e) => {
                        setJamSelesai(e.target.value);
                        if (formErrors.jamSelesai) {
                          setFormErrors((p) => ({ ...p, jamSelesai: undefined }));
                        }
                      }}
                      onBlur={() => {
                        const norm = normalizeTimeInput(jamSelesai);
                        if (norm) setJamSelesai(norm);
                      }}
                      placeholder="12:00"
                      className={`w-full h-10 pl-9 pr-3 text-sm font-mono tabular-nums rounded-lg border outline-none transition-all ${
                        formErrors.jamSelesai
                          ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                          : 'bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900'
                      }`}
                    />
                  </div>
                )}
                {formErrors.jamSelesai && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{formErrors.jamSelesai}</p>
                )}
              </div>
            </div>

            {/* Baris 4: Tempat & Judul Surat (Bisa Diganti) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label
                  htmlFor="sk-tempat"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Tempat <span className="text-[#CD0B20]">*</span>
                </label>
                <div className="relative">
                  <MapPin
                    className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="sk-tempat"
                    type="text"
                    maxLength={200}
                    autoCapitalize="words"
                    autoCorrect="on"
                    spellCheck={true}
                    value={tempat}
                    onChange={(e) => {
                      setTempat(e.target.value);
                      if (formErrors.tempat) setFormErrors((p) => ({ ...p, tempat: undefined }));
                    }}
                    onBlur={() => tempat.trim() && setTempat(formatTitleCase(tempat))}
                    placeholder="Contoh: Aula SMK Telkom Purwokerto / Dinas Pendidikan Kab. Banyumas"
                    className={`w-full h-10 pl-9 pr-3.5 text-sm rounded-lg border outline-none transition-all ${
                      formErrors.tempat
                        ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                        : 'bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900'
                    }`}
                  />
                </div>
                {formErrors.tempat && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{formErrors.tempat}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="sk-judul-surat"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Judul Surat (Bisa Diganti)
                </label>
                <input
                  id="sk-judul-surat"
                  type="text"
                  maxLength={120}
                  value={judulSurat}
                  onChange={(e) => setJudulSurat(e.target.value)}
                  onBlur={() =>
                    judulSurat.trim() &&
                    setJudulSurat(normalizeWhitespaceAndPunctuation(judulSurat).toUpperCase())
                  }
                  placeholder="SURAT TUGAS"
                  className="w-full h-10 px-3.5 text-sm font-semibold uppercase tracking-wide rounded-lg border bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900 outline-none transition-all"
                />
              </div>
            </div>

            {/* Baris 5: Daftar Pegawai yang Ikut Ditugaskan (Bisa Tambah Rekan Maks. 10 Orang) */}
            <DaftarPetugasEditor
              value={daftarPetugas}
              onChange={setDaftarPetugas}
              pegawaiList={pegawaiList}
              guruList={guruList}
              lockFirstRow={true}
              max={10}
              label="Daftar Pegawai yang Ditugaskan (Bisa Ajak Rekan, Maks. 10 Orang)"
            />

            {/* Baris 6: Pilihan Tujuan Pengajuan (Petugas Administrasi Saja vs Waka & Petugas Administrasi) */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 space-y-3">
              <div>
                <p className="text-[15px] lg:text-xs font-bold lg:font-semibold text-zinc-900 lg:text-zinc-800">
                  Kirim Pengajuan Ke <span className="text-[#CD0B20]">*</span>
                </p>
                <p className="hidden lg:block text-[11px] text-zinc-500 mt-0.5">
                  Pilih apakah pengajuan hanya ke Petugas Administrasi, atau sekalian dapat dipantau (lihat saja) oleh Waka.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTujuanPengajuan('super_admin')}
                  className={`p-3.5 lg:p-3 rounded-xl border-2 lg:border text-left transition-all cursor-pointer ${
                    tujuanPengajuan === 'super_admin'
                      ? 'bg-red-50/80 border-[#CD0B20] ring-1 ring-[#CD0B20]/20'
                      : 'bg-white border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck
                      className={`w-5 h-5 lg:w-4 lg:h-4 shrink-0 ${
                        tujuanPengajuan === 'super_admin' ? 'text-[#CD0B20]' : 'text-zinc-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-[15px] lg:text-xs font-bold text-zinc-950">
                      <span className="lg:hidden">Tata Usaha</span>
                      <span className="hidden lg:inline">Petugas Administrasi Saja</span>
                    </span>
                  </div>
                  <p className="hidden lg:block text-[11px] text-zinc-500 mt-1 leading-snug">
                    Langsung diproses, diberi nomor, dan dicetak oleh Petugas Administrasi Tata Usaha.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setTujuanPengajuan('waka_super_admin')}
                  className={`p-3.5 lg:p-3 rounded-xl border-2 lg:border text-left transition-all cursor-pointer ${
                    tujuanPengajuan === 'waka_super_admin'
                      ? 'bg-indigo-50/80 border-indigo-500 ring-1 ring-indigo-500/20'
                      : 'bg-white border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Eye
                      className={`w-5 h-5 lg:w-4 lg:h-4 shrink-0 ${
                        tujuanPengajuan === 'waka_super_admin' ? 'text-indigo-600' : 'text-zinc-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-[15px] lg:text-xs font-bold text-zinc-950">
                      <span className="lg:hidden">Waka &amp; Tata Usaha</span>
                      <span className="hidden lg:inline">Waka &amp; Petugas Administrasi</span>
                    </span>
                  </div>
                  <p className="hidden lg:block text-[11px] text-zinc-500 mt-1 leading-snug">
                    Diproses &amp; dicetak Petugas Administrasi, sekaligus bisa dipantau (lihat saja) oleh Waka.
                  </p>
                </button>
              </div>

              {tujuanPengajuan === 'waka_super_admin' && (
                <div className="pt-2 border-t border-zinc-200/70 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-700">
                      Pilih Waka yang Memantau:
                    </span>
                    <button
                      type="button"
                      onClick={() => setTujuanWakaUnits(['ALL'])}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                        tujuanWakaUnits.includes('ALL') || tujuanWakaUnits.length === 0
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-zinc-700 border-zinc-200 hover:border-indigo-400'
                      }`}
                    >
                      Semua Waka
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {wakaMonitorOptions.map((waka) => {
                      const isAll = tujuanWakaUnits.includes('ALL') || tujuanWakaUnits.length === 0;
                      const active = !isAll && tujuanWakaUnits.includes(waka.unit);
                      return (
                        <button
                          key={waka.nip}
                          type="button"
                          onClick={() =>
                            setTujuanWakaUnits((prev) => toggleWakaUnitSelection(prev, waka.unit))
                          }
                          className={`px-3 py-2 rounded-lg border text-left transition-all ${
                            active
                              ? 'bg-white border-indigo-500 ring-1 ring-indigo-500/25 text-zinc-950'
                              : isAll
                              ? 'bg-white/90 border-indigo-200/80 text-zinc-800 hover:border-indigo-400'
                              : 'bg-white border-zinc-200 text-zinc-600 hover:border-indigo-400'
                          }`}
                        >
                          <p className="text-xs font-bold text-zinc-900 truncate">{waka.jabatan}</p>
                          <p className="text-[11px] text-zinc-500 truncate">{waka.nama}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Baris 7: Upload Lampiran Berkas Pendukung (Opsional) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-zinc-700">
                  Lampiran Berkas Pendukung (Opsional)
                </label>
                <span className="text-[11px] text-zinc-400">
                  PDF, JPG, PNG, DOC/DOCX · Maks. 10 MB
                </span>
              </div>
              <input
                ref={lampiranInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,application/pdf,image/*"
                onChange={(e) => handleUploadLampiran(e, 'create')}
                className="sr-only"
              />
              {lampiranUploading ? (
                <div className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-center gap-2 text-xs text-zinc-600">
                  <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
                  <span>Mengunggah berkas lampiran...</span>
                </div>
              ) : lampiranFile ? (
                <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <Paperclip className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 truncate">
                        {lampiranFile.name}
                      </p>
                      <p className="text-[11px] text-emerald-700">Lampiran siap dikirim</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {lampiranFile.url && onPreviewAttachment && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewAttachment({
                            url: lampiranFile.url,
                            name: lampiranFile.name,
                            type: lampiranFile.type,
                            subtitle: 'Lampiran Pengajuan Surat Keluar',
                          })
                        }
                        className="px-2.5 py-1 text-[11px] font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
                      >
                        Lihat
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => lampiranInputRef.current?.click()}
                      className="px-2.5 py-1 text-[11px] font-semibold text-zinc-700 bg-white border border-zinc-200 hover:border-[#CD0B20] hover:text-[#CD0B20] rounded-lg"
                    >
                      Ganti
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLampiranFile(null);
                        setLampiranError('');
                      }}
                      className="px-2 py-1 text-[11px] font-semibold text-[#CD0B20] hover:bg-red-50 rounded-lg"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => lampiranInputRef.current?.click()}
                  className="w-full p-4 rounded-xl border-2 border-dashed border-zinc-200 hover:border-[#CD0B20] hover:bg-red-50/25 flex items-center justify-center gap-2.5 text-xs font-semibold text-zinc-700 transition-colors"
                >
                  <Upload className="w-4 h-4 text-[#CD0B20]" aria-hidden="true" />
                  <span>Klik untuk unggah lampiran (undangan, brosur lomba, jadwal, dll.)</span>
                </button>
              )}
              {lampiranError && <p className="text-xs text-[#CD0B20]">{lampiranError}</p>}
            </div>

            <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
              <p className="hidden lg:block text-xs text-zinc-500">
                Nomor surat resmi akan diterbitkan oleh Petugas Administrasi setelah pengajuan disetujui.
              </p>
              <button
                type="submit"
                disabled={isSubmittingForm}
                className="w-full lg:w-auto inline-flex items-center justify-center gap-2 h-13 lg:h-10 px-6 lg:px-5 text-base lg:text-sm font-bold lg:font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl lg:rounded-lg shadow-sm transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {isSubmittingForm ? (
                  <>
                    <Loader2 className="w-5 h-5 lg:w-4 lg:h-4 animate-spin" aria-hidden="true" />
                    <span>Mengirim...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
                    <span>Ajukan Surat</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TABEL DAFTAR PENGAJUAN (PETUGAS ADMINISTRASI) / RIWAYAT PENGAJUAN SAYA (KARYAWAN) */}
      <section
        aria-label={canManageCrud ? 'Tabel Pengajuan Surat Keluar Karyawan' : 'Riwayat Pengajuan Saya'}
        className={`${
          isRegularEmployee && mobileEmployeeTab !== 'riwayat' ? 'hidden lg:block' : 'block'
        } bg-white border border-zinc-200/80 rounded-2xl shadow-[0_1px_3px_rgba(16,24,40,0.05)] overflow-hidden`}
      >
        <div className="px-4 lg:px-5 py-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] lg:text-base font-bold text-zinc-950">
              {canManageCrud
                ? 'Daftar Masuk Pengajuan Surat Keluar'
                : isWakaMonitorTab
                ? 'Pantauan Pengajuan Surat Keluar Karyawan (Lihat Saja)'
                : 'Riwayat Pengajuan Saya'}
            </h2>
            <p
              className={`${
                isRegularEmployee ? 'hidden lg:block' : 'block'
              } text-xs text-zinc-500 mt-0.5`}
            >
              {canManageCrud
                ? 'Diurutkan dari pengajuan terbaru secara real-time dari seluruh akun karyawan.'
                : isWakaMonitorTab
                ? 'Daftar surat keluar karyawan yang ditembuskan ke Waka & Petugas Administrasi. Hanya untuk pemantauan (tidak dapat diedit/dicetak).'
                : 'Menampilkan pengajuan surat keluar milik akun Anda beserta lampiran, nomor surat & status terbaru.'}
            </p>
          </div>

          <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1 sm:flex-none sm:w-68 min-w-0">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  canManageCrud
                    ? 'Cari NIP, nama, kegiatan, tempat...'
                    : 'Cari kegiatan atau nomor surat...'
                }
                className="w-full h-11 lg:h-9 pl-10 lg:pl-9 pr-3 text-[15px] lg:text-sm bg-zinc-50 border border-zinc-200 rounded-xl focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none transition-all"
              />
            </div>

            <div className="relative shrink-0">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter Status Pengajuan"
                className="appearance-none w-full sm:w-auto h-11 lg:h-9 pl-3.5 lg:pl-3 pr-9 lg:pr-8 text-[15px] lg:text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:border-zinc-300 focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="ALL">Semua Status</option>
                <option value="Menunggu Diproses">Menunggu Diproses</option>
                <option value="DISETUJUI_GROUP">Disetujui / Selesai</option>
                <option value="Ditolak">Ditolak</option>
              </select>
              <ChevronDown
                className="w-4 h-4 text-zinc-500 absolute right-3 lg:right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Tampilan Kartu Mobile (< lg) — Bersih, Jelas, Bebas Tabrakan */}
        <div className="lg:hidden divide-y divide-zinc-200/80">
          {loading ? (
            <div className="p-5 space-y-3 animate-pulse">
              <div className="h-24 rounded-xl bg-zinc-100" />
              <div className="h-24 rounded-xl bg-zinc-100" />
            </div>
          ) : filteredList.length === 0 ? (
            <div className="py-12 px-5 text-center">
              <p className="font-display text-base font-bold text-zinc-900">
                {scopedList.length === 0
                  ? canManageCrud
                    ? 'Belum Ada Pengajuan Surat Keluar'
                    : 'Belum Ada Riwayat Surat'
                  : 'Data Tidak Ditemukan'}
              </p>
              <p className="text-sm text-zinc-500 mt-1">
                {scopedList.length === 0
                  ? canManageCrud
                    ? 'Pengajuan surat kegiatan dari karyawan akan otomatis tampil di sini.'
                    : 'Tekan tab Buat Surat untuk membuat pengajuan pertama.'
                  : 'Coba ubah kata pencarian atau pilih Semua Status.'}
              </p>
            </div>
          ) : (
            filteredList.map((item) => {
              const pemohon = resolvePemohon(item);
              const badge = getStatusBadgeMeta(item.status_surat);
              const normStatus = normalizeStatusPengajuan(item.status_surat);
              const isPending = normStatus === 'Menunggu Diproses';
              const hasNomor = Boolean(item.nomor_surat && String(item.nomor_surat).trim());
              const isCopied = copiedId === item.id;
              const tanggalText = formatTanggalIndo(item.tgl_kegiatan || item.tgl_surat);
              const waktuText = formatWaktuKegiatan(item);
              const tempatText =
                item.tempat || item.tempat_kegiatan || item.ditujukan_kepada || '-';
              const petugasListRow = buildInitialPetugasFromRecord(item, pegawaiByNip);
              const extraCount = Math.max(0, petugasListRow.length - 1);

              return (
                <article key={`mob-sk-${item.id}`} className="p-4 space-y-3">
                  {/* Baris 1: Judul Kegiatan + Status Jelas */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-[16px] font-bold text-zinc-950 leading-snug">
                        {item.perihal || '-'}
                      </p>
                      {(canManageCrud || isWakaMonitorTab) && (
                        <p className="text-[13px] text-zinc-600 mt-0.5">
                          {pemohon.nama}{' '}
                          <span className="font-mono text-xs text-zinc-400">· NIP {pemohon.nip}</span>
                        </p>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold leading-none shrink-0 ${badge.className}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${badge.dotClass}`} aria-hidden="true" />
                      <span>{isPending ? 'Diproses' : badge.label}</span>
                    </span>
                  </div>

                  {/* Baris 2: Jadwal & Lokasi Terpisah Rapi (Tidak Pernah Nempel) */}
                  <div className="space-y-1.5 text-[14px] text-zinc-700">
                    <div className="flex items-start gap-2">
                      <Calendar className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="font-medium text-zinc-800 leading-snug">
                        {tanggalText}
                        {waktuText && waktuText !== '—' ? ` · ${waktuText}` : ''}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="leading-snug">{tempatText}</span>
                    </div>
                  </div>

                  {/* Baris 3: Nomor Surat di Baris Sendiri (Mudah Disalin) */}
                  {hasNomor ? (
                    <button
                      type="button"
                      onClick={() => onCopyNomor?.(item)}
                      className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 hover:border-[#CD0B20] active:scale-[0.99] transition-all text-left cursor-pointer"
                    >
                      <span className="font-mono text-[13px] font-bold text-zinc-900 break-all">
                        {item.nomor_surat}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-zinc-600 shrink-0">
                        {isCopied ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                            <span className="text-emerald-700">Disalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                            <span>Salin</span>
                          </>
                        )}
                      </span>
                    </button>
                  ) : (
                    <p className="text-[13px] text-zinc-500 italic">
                      {normStatus === 'Ditolak' ? 'Nomor tidak diterbitkan' : 'Menunggu nomor surat dari TU'}
                    </p>
                  )}

                  {/* Baris Catatan Admin (jika ada) */}
                  {item.catatan_admin && (
                    <p className="text-[13px] text-zinc-700 bg-amber-50/70 border border-amber-200/80 rounded-xl px-3 py-2">
                      <span className="font-bold text-zinc-900">Catatan TU:</span> {item.catatan_admin}
                    </p>
                  )}

                  {/* Baris Bawah: Info Tambahan + Tombol Aksi Sejajar Rapi */}
                  <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {extraCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#CD0B20] bg-red-50 border border-red-200/70 rounded-lg px-2.5 py-1">
                          <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>+{extraCount} rekan</span>
                        </span>
                      )}
                      {item.tujuan_pengajuan === 'waka_super_admin' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700">
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Waka</span>
                        </span>
                      )}
                      {item.berkas_nama && (
                        <button
                          type="button"
                          onClick={() => {
                            if (item.berkas_url && onPreviewAttachment) {
                              onPreviewAttachment({
                                url: item.berkas_url,
                                name: item.berkas_nama,
                                type: item.berkas_tipe || 'application/octet-stream',
                                subtitle: `${pemohon.nama} · ${item.perihal || 'Lampiran'}`,
                              });
                            } else {
                              setDetailMonitorTarget(item);
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#CD0B20] bg-red-50 border border-red-200/70 px-2.5 py-1 rounded-lg cursor-pointer"
                        >
                          <Paperclip className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Lampiran</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 ml-auto shrink-0">
                      {canManageCrud && (
                        <button
                          type="button"
                          onClick={() => openProcessModal(item)}
                          className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-[13.5px] font-bold transition-colors cursor-pointer ${
                            isPending
                              ? 'bg-[#CD0B20] text-white hover:bg-[#A8091A]'
                              : 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200'
                          }`}
                        >
                          {isPending ? (
                            <FileCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>{isPending ? 'Edit & ACC' : 'Edit'}</span>
                        </button>
                      )}
                      {isWakaMonitorTab && (
                        <button
                          type="button"
                          onClick={() => setDetailMonitorTarget(item)}
                          className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-[13.5px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Pantau</span>
                        </button>
                      )}
                      {!canManageCrud && !isWakaMonitorTab && isPending && (
                        <button
                          type="button"
                          onClick={() => openEditOwnModal(item)}
                          className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-[13.5px] font-bold bg-white border border-zinc-300 text-zinc-800 hover:bg-zinc-50 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      )}
                      {!canManageCrud && !isWakaMonitorTab && (
                        <button
                          type="button"
                          onClick={() => setDetailMonitorTarget(item)}
                          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl text-[13.5px] font-bold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" aria-hidden="true" />
                          <span>Detail</span>
                        </button>
                      )}
                      {canManageCrud && hasNomor && onPrintSurat && (
                        <button
                          type="button"
                          onClick={() => onPrintSurat('keluar', item)}
                          className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl text-[13.5px] font-bold text-zinc-800 bg-white border border-zinc-200 hover:border-[#CD0B20] hover:text-[#CD0B20] transition-colors cursor-pointer"
                        >
                          <Printer className="w-4 h-4" aria-hidden="true" />
                          <span>Cetak</span>
                        </button>
                      )}
                      {(canManageCrud || (!isWakaMonitorTab && isPending)) && onDeleteRequest && (
                        <button
                          type="button"
                          onClick={() => onDeleteRequest({ mode: 'keluar', item })}
                          aria-label={`Hapus pengajuan ${item.perihal}`}
                          className="w-10 h-10 rounded-xl text-zinc-500 bg-zinc-100 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="hidden lg:block">
          <table className="w-full table-fixed text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50/90 border-b border-zinc-200/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                {canManageCrud || isWakaMonitorTab ? (
                  <th className="py-3 px-4 lg:w-[17%]">Karyawan</th>
                ) : (
                  <th className="py-3 px-4 lg:w-[6%]">No.</th>
                )}
                <th className={`py-3 px-4 ${canManageCrud || isWakaMonitorTab ? 'lg:w-[31%]' : 'lg:w-[39%]'}`}>
                  Perihal &amp; Tempat
                </th>
                <th className="py-3 px-4 lg:w-[25%]">Jadwal &amp; Nomor Surat</th>
                <th className="py-3 px-4 lg:w-[12%]">Status</th>
                <th className="py-3 px-4 lg:w-[15%] text-right">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-zinc-100 text-[13px] text-zinc-800">
              {loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={`sk-skeleton-${idx}`} className="animate-pulse">
                    <td className="py-3.5 px-3.5"><div className="h-4 w-24 bg-zinc-200 rounded" /></td>
                    <td className="py-3.5 px-3.5"><div className="h-4 w-44 bg-zinc-200 rounded" /></td>
                    <td className="py-3.5 px-3.5"><div className="h-4 w-36 bg-zinc-200 rounded" /></td>
                    <td className="py-3.5 px-3.5"><div className="h-6 w-20 bg-zinc-200 rounded" /></td>
                    <td className="py-3.5 px-3.5"><div className="h-8 w-24 bg-zinc-200 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : filteredList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-14 px-6 text-center">
                    <p className="font-display text-base font-bold text-zinc-900">
                      {scopedList.length === 0
                        ? canManageCrud
                          ? 'Belum Ada Pengajuan Surat Keluar'
                          : 'Belum Ada Riwayat Pengajuan'
                        : 'Tidak Ada Data yang Sesuai Filter'}
                    </p>
                    <p className="text-sm text-zinc-500 mt-1 max-w-md mx-auto">
                      {scopedList.length === 0
                        ? canManageCrud
                          ? 'Pengajuan surat kegiatan yang dikirim karyawan akan langsung muncul di tabel ini secara otomatis.'
                          : 'Isi formulir pengajuan di atas lalu klik "Ajukan Surat" untuk mengajukan surat keluar pertama Anda.'
                        : 'Ubah kata kunci pencarian atau pilih "Semua Status" untuk melihat seluruh pengajuan.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredList.map((item, idx) => {
                  const pemohon = resolvePemohon(item);
                  const badge = getStatusBadgeMeta(item.status_surat);
                  const normStatus = normalizeStatusPengajuan(item.status_surat);
                  const isPending = normStatus === 'Menunggu Diproses';
                  const hasNomor = Boolean(item.nomor_surat && String(item.nomor_surat).trim());
                  const isCopied = copiedId === item.id;
                  const tanggalText = formatTanggalIndo(item.tgl_kegiatan || item.tgl_surat);
                  const waktuText = formatWaktuKegiatan(item);
                  const tempatText =
                    item.tempat || item.tempat_kegiatan || item.ditujukan_kepada || '-';

                  const petugasListRow = buildInitialPetugasFromRecord(item, pegawaiByNip);
                  const extraCount = Math.max(0, petugasListRow.length - 1);

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-zinc-50/80 transition-colors align-top group"
                    >
                      {canManageCrud || isWakaMonitorTab ? (
                        <td className="py-3.5 px-3.5 break-words">
                          <p className="font-semibold text-zinc-900 leading-snug">{pemohon.nama}</p>
                          <p className="font-mono text-[11px] text-zinc-500 mt-0.5">
                            NIP {pemohon.nip}
                          </p>
                          {extraCount > 0 && (
                            <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#CD0B20] bg-red-50 border border-red-200/70 rounded px-1.5 py-0.5">
                              <Users className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>+{extraCount} rekan</span>
                            </p>
                          )}
                        </td>
                      ) : (
                        <td className="py-3.5 px-3.5 font-mono text-xs font-semibold text-zinc-500 tabular-nums whitespace-nowrap">
                          {String(idx + 1).padStart(2, '0')}
                        </td>
                      )}

                      <td className="py-3.5 px-3.5 leading-snug break-words">
                        <p className="font-medium text-zinc-900">{item.perihal || '-'}</p>
                        <p className="mt-1 inline-flex items-start gap-1 text-xs text-zinc-600">
                          <MapPin
                            className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{tempatText}</span>
                        </p>
                        {petugasListRow.length > 1 && (
                          <p className="text-[11px] text-zinc-500 mt-1">
                            <span className="font-semibold text-zinc-700">
                              Tim ({petugasListRow.length}):
                            </span>{' '}
                            {petugasListRow.map((p) => p.nama).filter(Boolean).join(', ')}
                          </p>
                        )}
                        {item.tujuan_pengajuan === 'waka_super_admin' && (
                          <div className="mt-1.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-700">
                              <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>
                                {item.tujuan_waka_label ||
                                  buildTujuanPengajuanLabel(
                                    item.tujuan_pengajuan,
                                    item.tujuan_waka_units
                                  )}
                              </span>
                            </span>
                          </div>
                        )}
                        {item.berkas_nama && (
                          <div className="mt-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (item.berkas_url && onPreviewAttachment) {
                                  onPreviewAttachment({
                                    url: item.berkas_url,
                                    name: item.berkas_nama,
                                    type: item.berkas_tipe || 'application/octet-stream',
                                    subtitle: `${pemohon.nama} · ${item.perihal || 'Lampiran'}`,
                                  });
                                } else {
                                  setDetailMonitorTarget(item);
                                }
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#CD0B20] hover:underline bg-red-50/70 border border-red-200/70 px-2 py-0.5 rounded-md max-w-full"
                            >
                              <Paperclip className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="truncate max-w-[200px]">{item.berkas_nama}</span>
                            </button>
                          </div>
                        )}
                        {item.catatan_admin && (
                          <p className="text-[11px] text-zinc-500 mt-1.5 bg-zinc-50 border border-zinc-200/70 rounded-md px-2 py-1">
                            <span className="font-semibold text-zinc-700">Catatan:</span>{' '}
                            {item.catatan_admin}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5 break-words">
                        <p className="font-mono text-xs font-medium text-zinc-800 tabular-nums">
                          {tanggalText}
                        </p>
                        {waktuText && waktuText !== '—' && (
                          <p className="font-mono text-[11px] text-zinc-500 tabular-nums mt-0.5">
                            {waktuText}
                          </p>
                        )}
                        <div className="mt-1.5">
                          {hasNomor ? (
                            <button
                              type="button"
                              onClick={() => onCopyNomor?.(item)}
                              title="Klik untuk menyalin nomor surat"
                              className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-zinc-900 hover:text-[#CD0B20] transition-colors text-left break-all"
                            >
                              <span>{item.nomor_surat}</span>
                              {isCopied ? (
                                <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                              ) : (
                                <Copy className="w-3 h-3 text-zinc-300 group-hover:text-zinc-500 shrink-0" />
                              )}
                            </button>
                          ) : (
                            <span className="text-[11px] italic text-zinc-400">
                              {normStatus === 'Ditolak' ? 'Tidak diterbitkan' : 'Belum diterbitkan'}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-semibold leading-tight ${badge.className}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${badge.dotClass}`}
                            aria-hidden="true"
                          />
                          <span>{isPending ? 'Menunggu' : badge.label}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {canManageCrud && (
                            <button
                              type="button"
                              onClick={() => openProcessModal(item)}
                              title={isPending ? 'Proses / Setujui pengajuan' : 'Ubah status pengajuan'}
                              className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                                isPending
                                  ? 'bg-[#CD0B20] text-white hover:bg-[#A8091A]'
                                  : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200'
                              }`}
                            >
                              {isPending ? (
                                <FileCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              ) : (
                                <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{isPending ? 'Edit & ACC' : 'Edit'}</span>
                            </button>
                          )}

                          {isWakaMonitorTab && (
                            <button
                              type="button"
                              onClick={() => setDetailMonitorTarget(item)}
                              title="Lihat detail & lampiran (Mode Pantau)"
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Pantau</span>
                            </button>
                          )}

                          {!canManageCrud && !isWakaMonitorTab && (
                            <button
                              type="button"
                              onClick={() => setDetailMonitorTarget(item)}
                              title="Lihat detail pengajuan"
                              className="w-7 h-7 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {!canManageCrud && !isWakaMonitorTab && isPending && (
                            <button
                              type="button"
                              onClick={() => openEditOwnModal(item)}
                              title="Edit pengajuan sebelum diproses Petugas Administrasi"
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold bg-zinc-100 text-zinc-800 hover:bg-zinc-200 transition-colors whitespace-nowrap"
                            >
                              <Pencil className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                          )}

                          {canManageCrud && hasNomor && onPrintSurat && (
                            <button
                              type="button"
                              onClick={() => onPrintSurat('keluar', item)}
                              title="Cetak Surat Keluar Resmi"
                              aria-label={`Cetak surat ${item.nomor_surat}`}
                              className="w-7 h-7 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {(canManageCrud || (!isWakaMonitorTab && isPending)) && onDeleteRequest && (
                            <button
                              type="button"
                              onClick={() => onDeleteRequest({ mode: 'keluar', item })}
                              title={canManageCrud ? 'Hapus pengajuan' : 'Batalkan pengajuan'}
                              aria-label={`Hapus pengajuan ${item.perihal}`}
                              className="w-7 h-7 rounded-lg text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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

        <div className="hidden lg:flex px-5 py-3 bg-zinc-50/70 border-t border-zinc-200/80 flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <span className="tabular-nums">
            Menampilkan <strong className="text-zinc-800">{filteredList.length}</strong> dari{' '}
            <strong className="text-zinc-800">{scopedList.length}</strong> pengajuan surat keluar
          </span>
          <span className="font-mono text-zinc-500">
            NIP {user?.nip} · {user?.nama}
          </span>
        </div>
      </section>
        </>
      )}

      {/* MODAL PROSES / SETUJUI PENGAJUAN (KHUSUS PETUGAS ADMINISTRASI) */}
      {canManageCrud && processTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="proses-sk-modal-title"
          onClick={() => !isSavingProcess && setProcessTarget(null)}
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#CD0B20]">
                  Verifikasi Petugas Administrasi Tata Usaha
                </p>
                <h2
                  id="proses-sk-modal-title"
                  className="font-display text-lg font-bold text-zinc-950"
                >
                  Proses / Setujui Pengajuan Surat
                </h2>
              </div>
              <button
                type="button"
                disabled={isSavingProcess}
                onClick={() => setProcessTarget(null)}
                aria-label="Tutup modal proses"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveProcess}
              noValidate
              className="flex-1 overflow-y-auto p-6 space-y-5"
            >
              {/* Ringkasan Pengajuan Karyawan */}
              <div className="rounded-xl bg-zinc-50 border border-zinc-200/80 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900">
                    <User className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                    <span>{resolvePemohon(processTarget).nama}</span>
                  </span>
                  <span className="font-mono text-zinc-500">
                    NIP {resolvePemohon(processTarget).nip}
                  </span>
                </div>
                <p className="text-sm font-bold text-zinc-950 leading-snug">
                  {processTarget.perihal}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-zinc-200/70 text-zinc-600">
                  <p className="inline-flex items-center gap-1.5 font-mono">
                    <Calendar className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
                    <span>{formatTanggalIndo(processTarget.tgl_kegiatan || processTarget.tgl_surat)}</span>
                  </p>
                  <p className="inline-flex items-center gap-1.5 font-mono">
                    <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
                    <span>{formatWaktuKegiatan(processTarget)}</span>
                  </p>
                  <p className="sm:col-span-2 inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
                    <span>{processTarget.tempat || processTarget.ditujukan_kepada || '-'}</span>
                  </p>
                  <p className="sm:col-span-2 inline-flex items-center gap-1.5 text-[11px] text-zinc-600">
                    <Eye className="w-3.5 h-3.5 text-indigo-500 shrink-0" aria-hidden="true" />
                    <span>
                      Tujuan:{' '}
                      <strong className="text-zinc-900">
                        {processTarget.tujuan_waka_label ||
                          buildTujuanPengajuanLabel(
                            processTarget.tujuan_pengajuan,
                            processTarget.tujuan_waka_units
                          )}
                      </strong>
                    </span>
                  </p>
                  {processTarget.berkas_nama && (
                    <div className="sm:col-span-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          processTarget.berkas_url &&
                          onPreviewAttachment?.({
                            url: processTarget.berkas_url,
                            name: processTarget.berkas_nama,
                            type: processTarget.berkas_tipe || 'application/octet-stream',
                            subtitle: `${resolvePemohon(processTarget).nama} · Lampiran Pengajuan`,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-[#CD0B20] hover:bg-red-50 transition-colors"
                      >
                        <Paperclip className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate max-w-[320px]">
                          Lihat Lampiran: {processTarget.berkas_nama}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {processError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#CD0B20] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{processError}</span>
                </div>
              )}

              {/* Pilih Status Pengajuan */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-zinc-700">
                  Status Pengajuan <span className="text-[#CD0B20]">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {ADMIN_STATUS_OPTIONS.map((opt) => {
                    const selected = processStatus === opt;
                    const isGreen = opt === 'Disetujui' || opt === 'Selesai';
                    const isRed = opt === 'Ditolak';
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setProcessStatus(opt);
                          setProcessError('');
                        }}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                          selected
                            ? isGreen
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-1 ring-emerald-500/30'
                              : isRed
                              ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20] ring-1 ring-[#CD0B20]/30'
                              : 'bg-amber-50 border-amber-500 text-amber-900 ring-1 ring-amber-500/30'
                            : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                        }`}
                      >
                        {isGreen ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : isRed ? (
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Input Nomor Surat Resmi */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="proses-nomor-surat"
                    className="text-xs font-semibold text-zinc-700"
                  >
                    Nomor Surat Resmi{' '}
                    {(processStatus === 'Disetujui' || processStatus === 'Selesai') && (
                      <span className="text-[#CD0B20]">*</span>
                    )}
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoFillNomor}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#CD0B20] hover:underline"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    <span>Isi Nomor Otomatis</span>
                  </button>
                </div>
                <input
                  id="proses-nomor-surat"
                  type="text"
                  maxLength={120}
                  value={processNomor}
                  onChange={(e) => {
                    setProcessNomor(e.target.value);
                    if (processError) setProcessError('');
                  }}
                  placeholder="Contoh: SMKTEL.012/UM/DOY/KS.00/12/2026"
                  className="w-full h-10 px-3.5 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
                <p className="text-[11px] text-zinc-500">
                  Nomor surat yang disimpan akan langsung tampil di tabel &ldquo;Riwayat Pengajuan Saya&rdquo; milik karyawan.
                </p>
              </div>

              {/* Jadwal, Jam & Tempat Kegiatan (Bisa Diedit Petugas Administrasi) */}
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-zinc-800">
                    Tanggal, Jam &amp; Tempat Kegiatan (Bisa Diedit)
                  </p>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={processJamSampaiSelesai}
                      onChange={(e) => {
                        setProcessJamSampaiSelesai(e.target.checked);
                        if (processError) setProcessError('');
                      }}
                      className="w-3.5 h-3.5 accent-[#CD0B20] rounded cursor-pointer"
                    />
                    <span className={processJamSampaiSelesai ? 'text-[#CD0B20]' : 'text-zinc-600'}>
                      s.d. Selesai
                    </span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label
                        htmlFor="proses-tgl-kegiatan"
                        className="text-[11px] font-semibold text-zinc-600"
                      >
                        Tanggal Mulai
                      </label>
                      {getHariIndonesia(processTglKegiatan) && (
                        <span className="text-[10px] font-bold text-[#CD0B20]">
                          {getHariIndonesia(processTglKegiatan)}
                        </span>
                      )}
                    </div>
                    <input
                      id="proses-tgl-kegiatan"
                      type="date"
                      value={processTglKegiatan}
                      onChange={(e) => {
                        const val = e.target.value;
                        setProcessTglKegiatan(val);
                        if (processTglKegiatanSelesai && processTglKegiatanSelesai < val) {
                          setProcessTglKegiatanSelesai('');
                        }
                      }}
                      className="w-full h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label
                        htmlFor="proses-tgl-selesai"
                        className="text-[11px] font-semibold text-zinc-600"
                      >
                        Sampai <span className="font-normal text-zinc-400">(Ops)</span>
                      </label>
                      {processTglKegiatanSelesai && getHariIndonesia(processTglKegiatanSelesai) ? (
                        <button
                          type="button"
                          onClick={() => setProcessTglKegiatanSelesai('')}
                          className="text-[10px] font-bold text-[#CD0B20] hover:underline cursor-pointer"
                        >
                          {getHariIndonesia(processTglKegiatanSelesai)} ×
                        </button>
                      ) : (
                        <span className="text-[10px] text-zinc-400">1 hari</span>
                      )}
                    </div>
                    <input
                      id="proses-tgl-selesai"
                      type="date"
                      min={processTglKegiatan || undefined}
                      value={processTglKegiatanSelesai}
                      onChange={(e) => setProcessTglKegiatanSelesai(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="proses-jam-mulai"
                      className="block text-[11px] font-semibold text-zinc-600 mb-1"
                    >
                      Jam Mulai
                    </label>
                    <input
                      id="proses-jam-mulai"
                      type="text"
                      inputMode="numeric"
                      list="sk-time-presets"
                      maxLength={8}
                      value={processJamMulai}
                      onChange={(e) => {
                        setProcessJamMulai(e.target.value);
                        if (processError) setProcessError('');
                      }}
                      onBlur={() => {
                        const norm = normalizeTimeInput(processJamMulai);
                        if (norm) setProcessJamMulai(norm);
                      }}
                      placeholder="08:00"
                      className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="proses-jam-selesai"
                      className="block text-[11px] font-semibold text-zinc-600 mb-1"
                    >
                      Jam Selesai
                    </label>
                    {processJamSampaiSelesai ? (
                      <button
                        type="button"
                        onClick={() => setProcessJamSampaiSelesai(false)}
                        className="w-full h-9 px-3 text-xs font-semibold text-[#CD0B20] bg-red-50/70 border border-red-200 rounded-lg flex items-center justify-between hover:bg-red-50 transition-colors"
                      >
                        <span>s.d. Selesai</span>
                        <span className="text-[10px] font-normal text-zinc-500">Ubah</span>
                      </button>
                    ) : (
                      <input
                        id="proses-jam-selesai"
                        type="text"
                        inputMode="numeric"
                        list="sk-time-presets"
                        maxLength={8}
                        value={processJamSelesai}
                        onChange={(e) => {
                          setProcessJamSelesai(e.target.value);
                          if (processError) setProcessError('');
                        }}
                        onBlur={() => {
                          const norm = normalizeTimeInput(processJamSelesai);
                          if (norm) setProcessJamSelesai(norm);
                        }}
                        placeholder="12:00"
                        className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="proses-tempat-kegiatan"
                    className="block text-[11px] font-semibold text-zinc-600 mb-1"
                  >
                    Tempat Pelaksanaan
                  </label>
                  <input
                    id="proses-tempat-kegiatan"
                    type="text"
                    maxLength={200}
                    value={processTempat}
                    onChange={(e) => setProcessTempat(e.target.value)}
                    placeholder="Tempat pelaksanaan kegiatan"
                    className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              {/* Perihal / Nama Kegiatan (Bisa Diedit Petugas Administrasi) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="proses-perihal-surat"
                  className="block text-xs font-semibold text-zinc-700"
                >
                  Perihal / Nama Kegiatan (Bisa Diedit)
                </label>
                <input
                  id="proses-perihal-surat"
                  type="text"
                  maxLength={300}
                  value={processPerihal}
                  onChange={(e) => setProcessPerihal(e.target.value)}
                  placeholder="Perihal atau nama kegiatan surat tugas"
                  className="w-full h-10 px-3.5 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
              </div>

              {/* Judul Surat (Bisa Diganti) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="proses-judul-surat"
                  className="block text-xs font-semibold text-zinc-700"
                >
                  Judul Surat pada Dokumen Resmi (Bisa Diganti)
                </label>
                <input
                  id="proses-judul-surat"
                  type="text"
                  maxLength={120}
                  value={processJudulSurat}
                  onChange={(e) => setProcessJudulSurat(e.target.value)}
                  placeholder="Contoh: SURAT TUGAS / SURAT REKOMENDASI / SURAT PENGANTAR"
                  className="w-full h-10 px-3.5 text-sm font-semibold uppercase tracking-wide bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
              </div>

              {/* Daftar Pegawai Ditugaskan (Maks. 10 Orang — Bisa Tambah / Ubah Rekan) */}
              <DaftarPetugasEditor
                value={processDaftarPetugas}
                onChange={setProcessDaftarPetugas}
                pegawaiList={pegawaiList}
                lockFirstRow={false}
                max={10}
                compact
                label="Daftar Pegawai Ditugaskan (Maks. 10 Orang)"
              />

              {/* Pilih Penandatangan Surat (KS / Waka / POH KS + Jabatan, Nama, NIP) */}
              <PenandatanganFieldset
                value={processPenandatangan}
                onChange={setProcessPenandatangan}
                pegawaiList={pegawaiList}
                compact
              />

              {/* Catatan Admin (Opsional) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="proses-catatan"
                  className="block text-xs font-semibold text-zinc-700"
                >
                  Catatan untuk Karyawan (Opsional)
                </label>
                <textarea
                  id="proses-catatan"
                  rows={2}
                  maxLength={300}
                  value={processCatatan}
                  onChange={(e) => setProcessCatatan(e.target.value)}
                  placeholder="Contoh: Surat dapat diambil di ruang Tata Usaha / Alasan penolakan jika ditolak..."
                  className="w-full p-3 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none resize-none"
                />
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSavingProcess}
                  onClick={() => setProcessTarget(null)}
                  className="px-4 py-2.5 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingProcess}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {isSavingProcess ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Keputusan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL EDIT PENGAJUAN SENDIRI (KARYAWAN — TANGGAL, JAM, TEMPAT, JUDUL & DAFTAR PEGAWAI) */}
      {!canManageCrud && editOwnTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-own-sk-title"
          onClick={() => !isSavingOwnEdit && setEditOwnTarget(null)}
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h2 id="edit-own-sk-title" className="font-display text-base font-bold text-zinc-950">
                  Edit Jadwal, Jam &amp; Daftar Pegawai
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {normalizeStatusPengajuan(editOwnTarget.status_surat) === 'Menunggu Diproses'
                    ? 'Perbarui tanggal, jam kegiatan, tempat, judul surat, dan daftar pegawai pengajuan Anda.'
                    : 'Perbarui tanggal, jam kegiatan, tempat, judul surat, dan daftar pegawai (nomor & status surat tetap terjaga).'}
                </p>
              </div>
              <button
                type="button"
                disabled={isSavingOwnEdit}
                onClick={() => setEditOwnTarget(null)}
                aria-label="Tutup modal edit"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOwnEdit} className="p-6 space-y-4 overflow-y-auto">
              {editOwnError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#CD0B20]"
                >
                  {editOwnError}
                </div>
              )}

              <div>
                <label
                  htmlFor="edit-own-perihal"
                  className="block text-xs font-semibold text-zinc-700 mb-1"
                >
                  Perihal / Nama Kegiatan
                </label>
                <input
                  id="edit-own-perihal"
                  type="text"
                  maxLength={250}
                  value={editOwnPerihal}
                  onChange={(e) => setEditOwnPerihal(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                />
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-zinc-800">
                    Tanggal, Jam &amp; Tempat Kegiatan (Bisa Diedit)
                  </p>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={editOwnSampaiSelesai}
                      onChange={(e) => setEditOwnSampaiSelesai(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#CD0B20] rounded cursor-pointer"
                    />
                    <span className={editOwnSampaiSelesai ? 'text-[#CD0B20]' : 'text-zinc-600'}>
                      s.d. Selesai
                    </span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label
                        htmlFor="edit-own-tgl"
                        className="text-[11px] font-semibold text-zinc-600"
                      >
                        Tanggal Mulai
                      </label>
                      {getHariIndonesia(editOwnTgl) && (
                        <span className="text-[10px] font-bold text-[#CD0B20]">
                          {getHariIndonesia(editOwnTgl)}
                        </span>
                      )}
                    </div>
                    <input
                      id="edit-own-tgl"
                      type="date"
                      value={editOwnTgl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditOwnTgl(val);
                        if (editOwnTglSelesai && editOwnTglSelesai < val) {
                          setEditOwnTglSelesai('');
                        }
                      }}
                      className="w-full h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label
                        htmlFor="edit-own-tgl-selesai"
                        className="text-[11px] font-semibold text-zinc-600"
                      >
                        Sampai <span className="font-normal text-zinc-400">(Ops)</span>
                      </label>
                      {editOwnTglSelesai && getHariIndonesia(editOwnTglSelesai) ? (
                        <button
                          type="button"
                          onClick={() => setEditOwnTglSelesai('')}
                          className="text-[10px] font-bold text-[#CD0B20] hover:underline cursor-pointer"
                        >
                          {getHariIndonesia(editOwnTglSelesai)} ×
                        </button>
                      ) : (
                        <span className="text-[10px] text-zinc-400">1 hari</span>
                      )}
                    </div>
                    <input
                      id="edit-own-tgl-selesai"
                      type="date"
                      min={editOwnTgl || undefined}
                      value={editOwnTglSelesai}
                      onChange={(e) => setEditOwnTglSelesai(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs font-mono tabular-nums bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-own-jam-mulai"
                      className="block text-[11px] font-semibold text-zinc-600 mb-1"
                    >
                      Jam Mulai
                    </label>
                    <input
                      id="edit-own-jam-mulai"
                      type="text"
                      inputMode="numeric"
                      list="sk-time-presets"
                      maxLength={8}
                      value={editOwnJamMulai}
                      onChange={(e) => setEditOwnJamMulai(e.target.value)}
                      onBlur={() => {
                        const norm = normalizeTimeInput(editOwnJamMulai);
                        if (norm) setEditOwnJamMulai(norm);
                      }}
                      placeholder="08:00"
                      className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-own-jam-selesai"
                      className="block text-[11px] font-semibold text-zinc-600 mb-1"
                    >
                      Jam Selesai
                    </label>
                    {editOwnSampaiSelesai ? (
                      <button
                        type="button"
                        onClick={() => setEditOwnSampaiSelesai(false)}
                        className="w-full h-9 px-3 text-xs font-semibold text-[#CD0B20] bg-red-50/70 border border-red-200 rounded-lg flex items-center justify-between hover:bg-red-50"
                      >
                        <span>s.d. Selesai</span>
                        <span className="text-[10px] font-normal text-zinc-500">Ubah</span>
                      </button>
                    ) : (
                      <input
                        id="edit-own-jam-selesai"
                        type="text"
                        inputMode="numeric"
                        list="sk-time-presets"
                        maxLength={8}
                        value={editOwnJamSelesai}
                        onChange={(e) => setEditOwnJamSelesai(e.target.value)}
                        onBlur={() => {
                          const norm = normalizeTimeInput(editOwnJamSelesai);
                          if (norm) setEditOwnJamSelesai(norm);
                        }}
                        placeholder="12:00"
                        className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="edit-own-tempat"
                    className="block text-[11px] font-semibold text-zinc-600 mb-1"
                  >
                    Tempat Pelaksanaan
                  </label>
                  <input
                    id="edit-own-tempat"
                    type="text"
                    maxLength={200}
                    value={editOwnTempat}
                    onChange={(e) => setEditOwnTempat(e.target.value)}
                    placeholder="Tempat pelaksanaan kegiatan"
                    className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-own-judul-surat"
                  className="block text-xs font-semibold text-zinc-700"
                >
                  Judul Surat pada Dokumen Resmi (Bisa Diganti)
                </label>
                <input
                  id="edit-own-judul-surat"
                  type="text"
                  maxLength={120}
                  value={editOwnJudulSurat}
                  onChange={(e) => setEditOwnJudulSurat(e.target.value)}
                  placeholder="Contoh: SURAT TUGAS / SURAT REKOMENDASI / SURAT PENGANTAR"
                  className="w-full h-10 px-3.5 text-sm font-semibold uppercase tracking-wide bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
              </div>

              <DaftarPetugasEditor
                value={editOwnDaftarPetugas}
                onChange={setEditOwnDaftarPetugas}
                pegawaiList={pegawaiList}
                lockFirstRow={false}
                max={10}
                compact
                label="Daftar Pegawai Ditugaskan (Maks. 10 Orang)"
              />

              {/* Tujuan Pengajuan di Modal Edit */}
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-zinc-800">Tujuan Pengajuan Surat</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditOwnTujuanPengajuan('super_admin')}
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                      editOwnTujuanPengajuan === 'super_admin'
                        ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                        : 'bg-white border-zinc-200 text-zinc-600'
                    }`}
                  >
                    Petugas Administrasi Saja
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditOwnTujuanPengajuan('waka_super_admin')}
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                      editOwnTujuanPengajuan === 'waka_super_admin'
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                        : 'bg-white border-zinc-200 text-zinc-600'
                    }`}
                  >
                    Waka &amp; Petugas Administrasi
                  </button>
                </div>
                {editOwnTujuanPengajuan === 'waka_super_admin' && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditOwnTujuanWakaUnits(['ALL'])}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                        editOwnTujuanWakaUnits.includes('ALL') || editOwnTujuanWakaUnits.length === 0
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-zinc-700 border-zinc-200'
                      }`}
                    >
                      Semua Waka
                    </button>
                    {wakaMonitorOptions.map((waka) => {
                      const isAll =
                        editOwnTujuanWakaUnits.includes('ALL') || editOwnTujuanWakaUnits.length === 0;
                      const active = !isAll && editOwnTujuanWakaUnits.includes(waka.unit);
                      return (
                        <button
                          key={waka.nip}
                          type="button"
                          onClick={() =>
                            setEditOwnTujuanWakaUnits((prev) =>
                              toggleWakaUnitSelection(prev, waka.unit)
                            )
                          }
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                            active
                              ? 'bg-indigo-50 border-indigo-500 text-indigo-800'
                              : 'bg-white border-zinc-200 text-zinc-600'
                          }`}
                        >
                          {waka.jabatan}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Lampiran di Modal Edit */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">
                  Lampiran Berkas (Opsional)
                </label>
                <input
                  ref={editOwnLampiranInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,application/pdf,image/*"
                  onChange={(e) => handleUploadLampiran(e, 'edit')}
                  className="sr-only"
                />
                {editOwnLampiranUploading ? (
                  <div className="p-3 rounded-lg border border-zinc-200 bg-zinc-50 flex items-center gap-2 text-xs text-zinc-600">
                    <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" />
                    <span>Mengunggah berkas lampiran...</span>
                  </div>
                ) : editOwnLampiran ? (
                  <div className="p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-zinc-900 truncate max-w-[260px]">
                      <Paperclip className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span className="truncate">{editOwnLampiran.name}</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => editOwnLampiranInputRef.current?.click()}
                        className="px-2 py-1 text-[11px] font-semibold bg-white border border-zinc-200 rounded-md hover:border-[#CD0B20]"
                      >
                        Ganti
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditOwnLampiran(null)}
                        className="px-2 py-1 text-[11px] font-semibold text-[#CD0B20] hover:bg-red-50 rounded-md"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => editOwnLampiranInputRef.current?.click()}
                    className="w-full p-3 rounded-lg border border-dashed border-zinc-300 hover:border-[#CD0B20] text-xs font-semibold text-zinc-700 inline-flex items-center justify-center gap-2"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#CD0B20]" />
                    <span>Unggah Lampiran (PDF / JPG / PNG / DOCX)</span>
                  </button>
                )}
                {editOwnLampiranError && (
                  <p className="text-xs text-[#CD0B20]">{editOwnLampiranError}</p>
                )}
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSavingOwnEdit}
                  onClick={() => setEditOwnTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingOwnEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg disabled:opacity-60"
                >
                  {isSavingOwnEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL PANTAUAN (READ-ONLY UNTUK WAKA & DETAIL KARYAWAN) */}
      {detailMonitorTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-monitor-sk-title"
          onClick={() => setDetailMonitorTarget(null)}
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                  {isWakaMonitorTab ? 'Mode Pantau Waka (Lihat Saja)' : 'Rincian Pengajuan Surat Keluar'}
                </p>
                <h2
                  id="detail-monitor-sk-title"
                  className="font-display text-base font-bold text-zinc-950"
                >
                  {detailMonitorTarget.perihal || 'Detail Pengajuan Surat'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailMonitorTarget(null)}
                aria-label="Tutup detail"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[11px] text-zinc-400">Pengaju</p>
                  <p className="font-semibold text-zinc-900">
                    {resolvePemohon(detailMonitorTarget).nama}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-500">
                    NIP {resolvePemohon(detailMonitorTarget).nip}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Status &amp; Nomor Surat</p>
                  <p className="font-semibold text-zinc-900">
                    {normalizeStatusPengajuan(detailMonitorTarget.status_surat)}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-600 break-all">
                    {detailMonitorTarget.nomor_surat || 'Belum diterbitkan'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Tanggal &amp; Waktu</p>
                  <p className="font-medium text-zinc-900">
                    {formatTanggalIndo(detailMonitorTarget.tgl_kegiatan || detailMonitorTarget.tgl_surat)}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-500">
                    {formatWaktuKegiatan(detailMonitorTarget)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Tempat</p>
                  <p className="font-medium text-zinc-900">
                    {detailMonitorTarget.tempat || detailMonitorTarget.ditujukan_kepada || '-'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-[11px] text-zinc-400">Tujuan Pengajuan</p>
                  <p className="font-semibold text-indigo-700">
                    {detailMonitorTarget.tujuan_waka_label ||
                      buildTujuanPengajuanLabel(
                        detailMonitorTarget.tujuan_pengajuan,
                        detailMonitorTarget.tujuan_waka_units
                      )}
                  </p>
                </div>
              </div>

              {buildInitialPetugasFromRecord(detailMonitorTarget, pegawaiByNip).length > 0 && (
                <div className="pt-2 border-t border-zinc-100 space-y-1.5">
                  <p className="text-[11px] font-semibold text-zinc-500">Daftar Pegawai Ditugaskan</p>
                  <div className="space-y-1">
                    {buildInitialPetugasFromRecord(detailMonitorTarget, pegawaiByNip).map((p, i) => (
                      <div
                        key={`mon-petugas-${i}`}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200/70"
                      >
                        <span className="font-medium text-zinc-900">
                          {i + 1}. {p.nama}
                        </span>
                        <span className="font-mono text-[11px] text-zinc-500">
                          {p.nip}
                          {p.keterangan ? ` · ${p.keterangan}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailMonitorTarget.berkas_nama && (
                <div className="p-3 rounded-xl bg-red-50/40 border border-red-200/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Paperclip className="w-4 h-4 text-[#CD0B20] shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-zinc-900 truncate">
                      {detailMonitorTarget.berkas_nama}
                    </span>
                  </div>
                  {detailMonitorTarget.berkas_url && onPreviewAttachment && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewAttachment({
                          url: detailMonitorTarget.berkas_url,
                          name: detailMonitorTarget.berkas_nama,
                          type: detailMonitorTarget.berkas_tipe || 'application/octet-stream',
                          subtitle: `${resolvePemohon(detailMonitorTarget).nama} · Lampiran`,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#CD0B20] hover:bg-[#A8091A] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Lihat Lampiran
                    </button>
                  )}
                </div>
              )}

              {detailMonitorTarget.catatan_admin && (
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                  <p className="text-[11px] font-semibold text-zinc-500">Catatan Petugas Administrasi</p>
                  <p className="text-zinc-800 mt-0.5">{detailMonitorTarget.catatan_admin}</p>
                </div>
              )}

              <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
                <p className="text-[11px] text-zinc-400">
                  Pengeditan &amp; cetak surat hanya dilakukan oleh Petugas Administrasi.
                </p>
                <button
                  type="button"
                  onClick={() => setDetailMonitorTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ACC & PENOMORAN SURAT PENGANTAR LOMBA (KHUSUS PETUGAS ADMINISTRASI) */}
      {canManageCrud && lombaTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sk-lomba-acc-title"
          onClick={() => !savingLomba && setLombaTarget(null)}
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-zinc-200 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-[#CD0B20]">
                  {lombaTarget._isCreate
                    ? 'BUAT SURAT PENGANTAR LOMBA/KEGIATAN SISWA (PETUGAS ADMINISTRASI)'
                    : `EDIT & ACC PENGANTAR LOMBA/KEGIATAN SISWA · ${lombaTarget.nama_pemohon || lombaTarget.created_by}`}
                </p>
                <h2
                  id="sk-lomba-acc-title"
                  className="font-display text-lg font-bold text-zinc-950 mt-0.5 leading-snug"
                >
                  {lombaTarget._isCreate ? 'Formulir Surat Pengantar Baru' : lombaEdit.perihal || lombaTarget.perihal}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {lombaTarget._isCreate
                    ? 'Isi data surat dan daftar peserta siswa — langsung tersimpan dengan nomor resmi.'
                    : `Kepada Yth. ${lombaEdit.penerima_tujuan || lombaTarget.penerima_tujuan} · ${lombaEdit.kota_surat || 'Purwokerto'}, ${formatTanggalIndo(lombaEdit.tgl_surat || lombaTarget.tgl_surat)}`}
                </p>
              </div>
              <button
                type="button"
                disabled={savingLomba}
                onClick={() => setLombaTarget(null)}
                aria-label="Tutup modal ACC Pengantar Lomba/Kegiatan Siswa"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-5">
              <form id="sk-lomba-acc-form" onSubmit={handleSaveLombaAcc} className="space-y-4">
                {lombaError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-[#CD0B20]"
                  >
                    {lombaError}
                  </div>
                )}

                {/* Rincian Isi Surat (Bisa Diedit Penuh oleh Petugas Administrasi) */}
                <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/60 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-zinc-900">
                      {lombaTarget._isCreate
                        ? 'Isi Surat & Daftar Peserta Siswa'
                        : 'Edit Isi Surat & Peserta (Koreksi Isian Guru/Karyawan)'}
                    </p>
                    <span className="text-[11px] text-zinc-500">
                      Semua kolom bisa langsung disesuaikan
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Perihal Surat <span className="text-[#CD0B20]">*</span>
                      </label>
                      <select
                        value={lombaEdit.perihal}
                        onChange={(e) =>
                          setLombaEdit((prev) => ({ ...prev, perihal: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none cursor-pointer"
                      >
                        {PERIHAL_PENGANTAR_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Kepada Yth. (Penerima / Panitia / Instansi) <span className="text-[#CD0B20]">*</span>
                      </label>
                      <input
                        type="text"
                        value={lombaEdit.penerima_tujuan}
                        onChange={(e) =>
                          setLombaEdit((prev) => ({ ...prev, penerima_tujuan: e.target.value }))
                        }
                        placeholder="Nama panitia / instansi tujuan"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Tempat Tujuan
                      </label>
                      <input
                        type="text"
                        readOnly
                        value="di Tempat"
                        aria-readonly="true"
                        className="w-full h-9 px-3 text-xs bg-zinc-100/80 border border-zinc-200 rounded-lg text-zinc-600 cursor-not-allowed outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Nama Kegiatan / Kompetisi
                      </label>
                      <input
                        type="text"
                        value={lombaEdit.nama_kegiatan}
                        onChange={(e) =>
                          setLombaEdit((prev) => ({ ...prev, nama_kegiatan: e.target.value }))
                        }
                        placeholder="Nama kegiatan atau lomba"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 rounded-lg border border-zinc-200/80 bg-zinc-50/60 p-2.5">
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[11px] font-semibold text-zinc-600">
                            Tanggal Mulai
                          </label>
                          {getHariIndonesia(lombaEdit.tgl_kegiatan_mulai) && (
                            <span className="text-[10px] font-bold text-[#CD0B20]">
                              {getHariIndonesia(lombaEdit.tgl_kegiatan_mulai)}
                            </span>
                          )}
                        </div>
                        <input
                          type="date"
                          value={lombaEdit.tgl_kegiatan_mulai || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLombaEdit((prev) => {
                              const nextEnd =
                                prev.tgl_kegiatan_selesai && prev.tgl_kegiatan_selesai < val
                                  ? ''
                                  : prev.tgl_kegiatan_selesai;
                              return {
                                ...prev,
                                tgl_kegiatan_mulai: val,
                                tgl_kegiatan_selesai: nextEnd,
                                tanggal_kegiatan: val
                                  ? formatHariTanggalRentang(val, nextEnd)
                                  : prev.tanggal_kegiatan,
                              };
                            });
                          }}
                          className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[11px] font-semibold text-zinc-600">
                            Sampai <span className="font-normal text-zinc-400">(Ops)</span>
                          </label>
                          {lombaEdit.tgl_kegiatan_selesai &&
                          getHariIndonesia(lombaEdit.tgl_kegiatan_selesai) ? (
                            <button
                              type="button"
                              onClick={() =>
                                setLombaEdit((prev) => ({
                                  ...prev,
                                  tgl_kegiatan_selesai: '',
                                  tanggal_kegiatan: prev.tgl_kegiatan_mulai
                                    ? formatHariTanggalRentang(prev.tgl_kegiatan_mulai, '')
                                    : prev.tanggal_kegiatan,
                                }))
                              }
                              className="text-[10px] font-bold text-[#CD0B20] hover:underline cursor-pointer"
                            >
                              {getHariIndonesia(lombaEdit.tgl_kegiatan_selesai)} ×
                            </button>
                          ) : (
                            <span className="text-[10px] text-zinc-400">1 hari</span>
                          )}
                        </div>
                        <input
                          type="date"
                          min={lombaEdit.tgl_kegiatan_mulai || undefined}
                          value={lombaEdit.tgl_kegiatan_selesai || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLombaEdit((prev) => ({
                              ...prev,
                              tgl_kegiatan_selesai: val,
                              tanggal_kegiatan: prev.tgl_kegiatan_mulai
                                ? formatHariTanggalRentang(prev.tgl_kegiatan_mulai, val)
                                : prev.tanggal_kegiatan,
                            }));
                          }}
                          className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                          Jam Mulai <span className="font-normal text-zinc-400">(Ops)</span>
                        </label>
                        <input
                          type="time"
                          value={lombaEdit.jam_mulai || ''}
                          onChange={(e) =>
                            setLombaEdit((prev) => ({ ...prev, jam_mulai: e.target.value }))
                          }
                          className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[11px] font-semibold text-zinc-600">
                            Jam Selesai
                          </label>
                          <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(lombaEdit.jam_sampai_selesai)}
                              onChange={(e) =>
                                setLombaEdit((prev) => ({
                                  ...prev,
                                  jam_sampai_selesai: e.target.checked,
                                }))
                              }
                              className="w-3 h-3 accent-[#CD0B20]"
                            />
                            <span>s.d. Selesai</span>
                          </label>
                        </div>
                        {lombaEdit.jam_sampai_selesai ? (
                          <button
                            type="button"
                            onClick={() =>
                              setLombaEdit((prev) => ({ ...prev, jam_sampai_selesai: false }))
                            }
                            className="w-full h-9 px-2.5 text-xs font-semibold text-[#CD0B20] bg-red-50 border border-red-200 rounded-lg text-left"
                          >
                            s.d. Selesai
                          </button>
                        ) : (
                          <input
                            type="time"
                            value={lombaEdit.jam_selesai || ''}
                            onChange={(e) =>
                              setLombaEdit((prev) => ({ ...prev, jam_selesai: e.target.value }))
                            }
                            className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                          />
                        )}
                      </div>

                      {(lombaEdit.tgl_kegiatan_mulai || lombaEdit.tanggal_kegiatan) && (
                        <p className="sm:col-span-2 lg:col-span-4 text-[11px] text-zinc-600 bg-white border border-zinc-200/80 rounded-md px-2.5 py-1">
                          Tercetak:{' '}
                          <strong className="text-zinc-900">
                            {lombaEdit.tgl_kegiatan_mulai
                              ? formatHariTanggalRentang(
                                  lombaEdit.tgl_kegiatan_mulai,
                                  lombaEdit.tgl_kegiatan_selesai
                                )
                              : lombaEdit.tanggal_kegiatan}
                          </strong>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Tahun Pelajaran
                      </label>
                      <input
                        type="text"
                        value={lombaEdit.tahun_pelajaran}
                        onChange={(e) =>
                          setLombaEdit((prev) => ({ ...prev, tahun_pelajaran: e.target.value }))
                        }
                        placeholder="2026/2027"
                        className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Lokasi Kegiatan 1
                      </label>
                      <input
                        type="text"
                        value={lombaEdit.lokasi_1}
                        onChange={(e) =>
                          setLombaEdit((prev) => ({ ...prev, lokasi_1: e.target.value }))
                        }
                        placeholder="Lokasi kegiatan utama"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Lokasi Kegiatan 2 (Opsional)
                      </label>
                      <input
                        type="text"
                        value={lombaEdit.lokasi_2}
                        onChange={(e) =>
                          setLombaEdit((prev) => ({ ...prev, lokasi_2: e.target.value }))
                        }
                        placeholder="Kosongkan jika hanya 1 lokasi"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Kota Surat
                      </label>
                      <input
                        type="text"
                        value={lombaEdit.kota_surat}
                        onChange={(e) =>
                          setLombaEdit((prev) => ({ ...prev, kota_surat: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Tanggal Surat
                      </label>
                      <input
                        type="date"
                        value={lombaEdit.tgl_surat}
                        onChange={(e) =>
                          setLombaEdit((prev) => ({ ...prev, tgl_surat: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>

                  <DaftarPesertaEditor
                    value={lombaEdit.daftar_peserta}
                    onChange={(nextRows) =>
                      setLombaEdit((prev) => ({ ...prev, daftar_peserta: nextRows }))
                    }
                    siswaList={siswaList}
                    siswaIndividuList={siswaIndividuList}
                    idPrefix="admin-lomba"
                    label="Daftar Peserta Siswa (Bisa Edit / Tambah / Hapus)"
                    compact
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-800">
                    Keputusan ACC Petugas Administrasi
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {['Menunggu ACC', 'Disetujui', 'Selesai', 'Ditolak'].map((st) => {
                      const selected = lombaStatus === st;
                      const activeCls =
                        st === 'Disetujui' || st === 'Selesai'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-1 ring-emerald-500/30'
                          : st === 'Ditolak'
                          ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20] ring-1 ring-[#CD0B20]/30'
                          : 'bg-amber-50 border-amber-500 text-amber-900 ring-1 ring-amber-500/30';
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setLombaStatus(st)}
                          className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-all text-center whitespace-nowrap ${
                            selected
                              ? activeCls
                              : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                          }`}
                        >
                          {st === 'Disetujui' ? 'Disetujui (ACC)' : st}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="sk-lomba-nomor" className="text-xs font-semibold text-zinc-800">
                      Nomor Surat Resmi
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoNomorLomba}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#CD0B20] hover:underline"
                    >
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      <span>Isi Nomor Otomatis</span>
                    </button>
                  </div>
                  <input
                    id="sk-lomba-nomor"
                    type="text"
                    maxLength={120}
                    value={lombaNomor}
                    onChange={(e) => setLombaNomor(e.target.value)}
                    placeholder="Contoh: SMKTel.015/SIS/DOY/KS-00/12/2026"
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <PenandatanganFieldset
                  value={lombaSig}
                  onChange={setLombaSig}
                  pegawaiList={pegawaiList}
                  compact
                />

                <div className="space-y-1.5">
                  <label htmlFor="sk-lomba-note" className="block text-xs font-semibold text-zinc-800">
                    Catatan Petugas Administrasi untuk Pengaju (Opsional)
                  </label>
                  <textarea
                    id="sk-lomba-note"
                    rows={2}
                    value={lombaNote}
                    onChange={(e) => setLombaNote(e.target.value)}
                    placeholder="Contoh: Surat pengantar lomba/kegiatan siswa telah di-ACC dan diberi nomor resmi."
                    className="w-full p-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none resize-y"
                  />
                </div>
              </form>
            </div>

            <div className="px-6 py-3.5 border-t border-zinc-200/80 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {onPrintPengantarLomba ? (
                <button
                  type="button"
                  onClick={() => {
                    const edited = buildEditedLombaPayload();
                    onPrintPengantarLomba({
                      ...lombaTarget,
                      ...edited,
                      nomor_surat: lombaNomor.trim() || lombaTarget.nomor_surat,
                      tgl_penandatanganan: lombaSig.tanggal_surat || edited.tgl_surat,
                      penandatangan_tipe: lombaSig.penandatangan_tipe,
                      jabatan_penandatangan: lombaSig.jabatan_penandatangan,
                      nama_penandatangan: lombaSig.nama_penandatangan,
                      nip_penandatangan: lombaSig.nip_penandatangan,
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
                  disabled={savingLomba}
                  onClick={() => setLombaTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  form="sk-lomba-acc-form"
                  disabled={savingLomba}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60"
                >
                  {savingLomba && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {lombaTarget._isCreate ? 'Simpan Surat Pengantar' : 'Simpan Keputusan ACC'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS PENGANTAR LOMBA */}
      {canManageCrud && deleteLombaTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sk-delete-lomba-title"
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <h2 id="sk-delete-lomba-title" className="font-display text-base font-bold text-zinc-950">
                  Hapus Pengantar Lomba/Kegiatan Siswa?
                </h2>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Pengajuan <strong className="text-zinc-900">{deleteLombaTarget.perihal}</strong> oleh{' '}
                  <strong className="text-zinc-900">
                    {deleteLombaTarget.nama_pemohon || deleteLombaTarget.created_by}
                  </strong>{' '}
                  akan dihapus permanen.
                </p>
              </div>
              <button
                type="button"
                disabled={deletingLomba}
                onClick={() => setDeleteLombaTarget(null)}
                aria-label="Tutup konfirmasi hapus"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingLomba}
                onClick={() => setDeleteLombaTarget(null)}
                className="px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingLomba}
                onClick={handleConfirmDeleteLomba}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60"
              >
                {deletingLomba && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ACC & PENOMORAN SURAT DISPEN SISWA (KHUSUS PETUGAS ADMINISTRASI) */}
      {canManageCrud && dispenTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sk-dispen-acc-title"
          onClick={() => !savingDispen && setDispenTarget(null)}
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-zinc-200 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-[#CD0B20]">
                  {dispenTarget._isCreate
                    ? 'BUAT SURAT DISPEN SISWA (PETUGAS ADMINISTRASI)'
                    : `EDIT & ACC SURAT DISPEN SISWA · ${dispenTarget.nama_pemohon || dispenTarget.created_by}`}
                </p>
                <h2
                  id="sk-dispen-acc-title"
                  className="font-display text-lg font-bold text-zinc-950 mt-0.5 leading-snug"
                >
                  {dispenTarget._isCreate
                    ? 'Formulir Surat Dispen Siswa Baru'
                    : dispenEdit.perihal || dispenTarget.perihal}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {dispenTarget._isCreate
                    ? 'Isi data surat dispensasi dan daftar peserta siswa — langsung tersimpan dengan nomor resmi.'
                    : `${dispenEdit.penerima_tujuan ? `Kepada Yth. ${dispenEdit.penerima_tujuan} · ` : ''}${dispenEdit.kota_surat || 'Purwokerto'}, ${formatTanggalIndo(dispenEdit.tgl_surat || dispenTarget.tgl_surat)}`}
                </p>
              </div>
              <button
                type="button"
                disabled={savingDispen}
                onClick={() => setDispenTarget(null)}
                aria-label="Tutup modal ACC Surat Dispen Siswa"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-5">
              <form id="sk-dispen-acc-form" onSubmit={handleSaveDispenAcc} className="space-y-4">
                {dispenError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-[#CD0B20]"
                  >
                    {dispenError}
                  </div>
                )}

                {/* Rincian Isi Surat Dispen Siswa (Bisa Diedit Penuh oleh Petugas Administrasi) */}
                <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/60 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-zinc-900">
                      {dispenTarget._isCreate
                        ? 'Isi Surat Dispen & Daftar Peserta Siswa'
                        : 'Edit Isi Surat & Peserta (Koreksi Isian Guru/Karyawan)'}
                    </p>
                    <span className="text-[11px] text-zinc-500">
                      Semua kolom bisa langsung disesuaikan
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Hal / Perihal
                      </label>
                      <input
                        type="text"
                        value={dispenEdit.perihal}
                        onChange={(e) =>
                          setDispenEdit((prev) => ({ ...prev, perihal: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Lampiran
                      </label>
                      <input
                        type="text"
                        value={dispenEdit.lampiran}
                        onChange={(e) =>
                          setDispenEdit((prev) => ({ ...prev, lampiran: e.target.value }))
                        }
                        placeholder="-"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Kepada Yth. (Guru / Kelas) <span className="text-[#CD0B20]">*</span>
                      </label>
                      <input
                        type="text"
                        value={dispenEdit.penerima_tujuan}
                        onChange={(e) =>
                          setDispenEdit((prev) => ({ ...prev, penerima_tujuan: e.target.value }))
                        }
                        placeholder="Contoh: Bapak/Ibu Guru Kelas XI PPLG 1"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Tempat Tujuan
                      </label>
                      <input
                        type="text"
                        readOnly
                        value="di Tempat"
                        aria-readonly="true"
                        className="w-full h-9 px-3 text-xs bg-zinc-100/80 border border-zinc-200 rounded-lg text-zinc-600 cursor-not-allowed outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Nama Kegiatan / Lomba
                      </label>
                      <input
                        type="text"
                        value={dispenEdit.nama_kegiatan}
                        onChange={(e) =>
                          setDispenEdit((prev) => ({ ...prev, nama_kegiatan: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Penyelenggara
                      </label>
                      <input
                        type="text"
                        value={dispenEdit.penyelenggara}
                        onChange={(e) =>
                          setDispenEdit((prev) => ({ ...prev, penyelenggara: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 rounded-lg border border-zinc-200/80 bg-zinc-50/60 p-2.5">
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[11px] font-semibold text-zinc-600">
                            Tanggal Mulai
                          </label>
                          {getHariIndonesia(dispenEdit.tgl_kegiatan_mulai) && (
                            <span className="text-[10px] font-bold text-[#CD0B20]">
                              {getHariIndonesia(dispenEdit.tgl_kegiatan_mulai)}
                            </span>
                          )}
                        </div>
                        <input
                          type="date"
                          value={dispenEdit.tgl_kegiatan_mulai || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDispenEdit((prev) => {
                              const nextEnd =
                                prev.tgl_kegiatan_selesai && prev.tgl_kegiatan_selesai < val
                                  ? ''
                                  : prev.tgl_kegiatan_selesai;
                              return {
                                ...prev,
                                tgl_kegiatan_mulai: val,
                                tgl_kegiatan_selesai: nextEnd,
                                tanggal_kegiatan: val
                                  ? formatHariTanggalRentang(val, nextEnd)
                                  : prev.tanggal_kegiatan,
                              };
                            });
                          }}
                          className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[11px] font-semibold text-zinc-600">
                            Sampai <span className="font-normal text-zinc-400">(Ops)</span>
                          </label>
                          {dispenEdit.tgl_kegiatan_selesai &&
                          getHariIndonesia(dispenEdit.tgl_kegiatan_selesai) ? (
                            <button
                              type="button"
                              onClick={() =>
                                setDispenEdit((prev) => ({
                                  ...prev,
                                  tgl_kegiatan_selesai: '',
                                  tanggal_kegiatan: prev.tgl_kegiatan_mulai
                                    ? formatHariTanggalRentang(prev.tgl_kegiatan_mulai, '')
                                    : prev.tanggal_kegiatan,
                                }))
                              }
                              className="text-[10px] font-bold text-[#CD0B20] hover:underline cursor-pointer"
                            >
                              {getHariIndonesia(dispenEdit.tgl_kegiatan_selesai)} ×
                            </button>
                          ) : (
                            <span className="text-[10px] text-zinc-400">1 hari</span>
                          )}
                        </div>
                        <input
                          type="date"
                          min={dispenEdit.tgl_kegiatan_mulai || undefined}
                          value={dispenEdit.tgl_kegiatan_selesai || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDispenEdit((prev) => ({
                              ...prev,
                              tgl_kegiatan_selesai: val,
                              tanggal_kegiatan: prev.tgl_kegiatan_mulai
                                ? formatHariTanggalRentang(prev.tgl_kegiatan_mulai, val)
                                : prev.tanggal_kegiatan,
                            }));
                          }}
                          className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                          Jam Mulai
                        </label>
                        <input
                          type="time"
                          value={dispenEdit.jam_mulai || '08:00'}
                          onChange={(e) =>
                            setDispenEdit((prev) => ({ ...prev, jam_mulai: e.target.value }))
                          }
                          className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[11px] font-semibold text-zinc-600">
                            Jam Selesai
                          </label>
                          <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(dispenEdit.jam_sampai_selesai)}
                              onChange={(e) =>
                                setDispenEdit((prev) => ({
                                  ...prev,
                                  jam_sampai_selesai: e.target.checked,
                                }))
                              }
                              className="w-3 h-3 accent-[#CD0B20]"
                            />
                            <span>s.d. Selesai</span>
                          </label>
                        </div>
                        {dispenEdit.jam_sampai_selesai ? (
                          <button
                            type="button"
                            onClick={() =>
                              setDispenEdit((prev) => ({ ...prev, jam_sampai_selesai: false }))
                            }
                            className="w-full h-9 px-2.5 text-xs font-semibold text-[#CD0B20] bg-red-50 border border-red-200 rounded-lg text-left"
                          >
                            s.d. Selesai
                          </button>
                        ) : (
                          <input
                            type="time"
                            value={dispenEdit.jam_selesai || '12:00'}
                            onChange={(e) =>
                              setDispenEdit((prev) => ({ ...prev, jam_selesai: e.target.value }))
                            }
                            className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                          />
                        )}
                      </div>

                      {(dispenEdit.tgl_kegiatan_mulai || dispenEdit.tanggal_kegiatan) && (
                        <p className="sm:col-span-2 lg:col-span-4 text-[11px] text-zinc-600 bg-white border border-zinc-200/80 rounded-md px-2.5 py-1">
                          Tercetak:{' '}
                          <strong className="text-zinc-900">
                            {dispenEdit.tgl_kegiatan_mulai
                              ? formatHariTanggalRentang(
                                  dispenEdit.tgl_kegiatan_mulai,
                                  dispenEdit.tgl_kegiatan_selesai
                                )
                              : dispenEdit.tanggal_kegiatan}
                          </strong>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Tempat Kegiatan
                      </label>
                      <input
                        type="text"
                        value={dispenEdit.tempat_kegiatan}
                        onChange={(e) =>
                          setDispenEdit((prev) => ({ ...prev, tempat_kegiatan: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Tanggal Surat
                      </label>
                      <input
                        type="date"
                        value={dispenEdit.tgl_surat}
                        onChange={(e) =>
                          setDispenEdit((prev) => ({ ...prev, tgl_surat: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>

                  <DaftarPesertaEditor
                    value={dispenEdit.daftar_peserta}
                    onChange={(nextRows) =>
                      setDispenEdit((prev) => ({ ...prev, daftar_peserta: nextRows }))
                    }
                    siswaList={siswaList}
                    siswaIndividuList={siswaIndividuList}
                    idPrefix="admin-dispen"
                    label="Daftar Peserta Siswa (Bisa Edit / Tambah / Hapus)"
                    compact
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-800">
                    Keputusan ACC Petugas Administrasi
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {['Menunggu ACC', 'Disetujui', 'Selesai', 'Ditolak'].map((st) => {
                      const selected = dispenStatus === st;
                      const activeCls =
                        st === 'Disetujui' || st === 'Selesai'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-1 ring-emerald-500/30'
                          : st === 'Ditolak'
                          ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20] ring-1 ring-[#CD0B20]/30'
                          : 'bg-amber-50 border-amber-500 text-amber-900 ring-1 ring-amber-500/30';
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setDispenStatus(st)}
                          className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-all text-center whitespace-nowrap ${
                            selected
                              ? activeCls
                              : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                          }`}
                        >
                          {st === 'Disetujui' ? 'Disetujui (ACC)' : st}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="sk-dispen-nomor" className="text-xs font-semibold text-zinc-800">
                      Nomor Surat Resmi
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoNomorDispen}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#CD0B20] hover:underline"
                    >
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      <span>Isi Nomor Otomatis</span>
                    </button>
                  </div>
                  <input
                    id="sk-dispen-nomor"
                    type="text"
                    maxLength={120}
                    value={dispenNomor}
                    onChange={(e) => setDispenNomor(e.target.value)}
                    placeholder="Contoh: SMKTel.016/SIS/DOY/KS-00/12/2026"
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sk-dispen-keterangan" className="block text-xs font-semibold text-zinc-800">
                    Keterangan (Kolom Tabel Waktu Kegiatan — Bisa Diedit)
                  </label>
                  <input
                    id="sk-dispen-keterangan"
                    type="text"
                    maxLength={250}
                    value={dispenKeterangan}
                    onChange={(e) => setDispenKeterangan(e.target.value)}
                    placeholder="Contoh: Latihan intensif / Pembinaan LKS (kosongkan untuk '-')"
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <PenandatanganFieldset
                  value={dispenSig}
                  onChange={setDispenSig}
                  pegawaiList={pegawaiList}
                  compact
                />

                <div className="space-y-1.5">
                  <label htmlFor="sk-dispen-note" className="block text-xs font-semibold text-zinc-800">
                    Catatan Petugas Administrasi untuk Pengaju (Opsional)
                  </label>
                  <textarea
                    id="sk-dispen-note"
                    rows={2}
                    value={dispenNote}
                    onChange={(e) => setDispenNote(e.target.value)}
                    placeholder="Contoh: Surat dispen siswa telah di-ACC dan diberi nomor resmi."
                    className="w-full p-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none resize-y"
                  />
                </div>
              </form>
            </div>

            <div className="px-6 py-3.5 border-t border-zinc-200/80 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {onPrintDispenSiswa ? (
                <button
                  type="button"
                  onClick={() => {
                    const edited = buildEditedDispenPayload();
                    onPrintDispenSiswa({
                      ...dispenTarget,
                      ...edited,
                      nomor_surat: dispenNomor.trim() || dispenTarget.nomor_surat,
                      keterangan_kegiatan:
                        dispenKeterangan.trim() || dispenTarget.keterangan_kegiatan || '-',
                      tgl_penandatanganan: dispenSig.tanggal_surat || edited.tgl_surat,
                      penandatangan_tipe: dispenSig.penandatangan_tipe,
                      jabatan_penandatangan: dispenSig.jabatan_penandatangan,
                      nama_penandatangan: dispenSig.nama_penandatangan,
                      nip_penandatangan: dispenSig.nip_penandatangan,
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
                  disabled={savingDispen}
                  onClick={() => setDispenTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  form="sk-dispen-acc-form"
                  disabled={savingDispen}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60"
                >
                  {savingDispen && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {dispenTarget._isCreate ? 'Simpan Surat Dispen' : 'Simpan Keputusan ACC'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS SURAT DISPEN SISWA */}
      {canManageCrud && deleteDispenTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sk-delete-dispen-title"
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <h2 id="sk-delete-dispen-title" className="font-display text-base font-bold text-zinc-950">
                  Hapus Surat Dispen Siswa?
                </h2>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Pengajuan <strong className="text-zinc-900">{deleteDispenTarget.perihal}</strong> oleh{' '}
                  <strong className="text-zinc-900">
                    {deleteDispenTarget.nama_pemohon || deleteDispenTarget.created_by}
                  </strong>{' '}
                  akan dihapus permanen.
                </p>
              </div>
              <button
                type="button"
                disabled={deletingDispen}
                onClick={() => setDeleteDispenTarget(null)}
                aria-label="Tutup konfirmasi hapus"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingDispen}
                onClick={() => setDeleteDispenTarget(null)}
                className="px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingDispen}
                onClick={handleConfirmDeleteDispen}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60"
              >
                {deletingDispen && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
