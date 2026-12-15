import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  FileText,
  Loader2,
  MapPin,
  Paperclip,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ensureUniqueSequentialSurat,
  generateAutoNomorSurat,
  generateAutoNomorSuratMasuk,
  KEPALA_TU_CONFIG,
  SIFAT_SURAT_OPTIONS,
  STATUS_KELUAR_OPTIONS,
  STATUS_MASUK_OPTIONS,
  UNIT_OPTIONS,
  WAKA_PEJABAT_CONFIG,
} from '../firebase';
import { MAX_SERVER_UPLOAD_BYTES, uploadAttachmentFile } from '../services/apiClient';
import { buildDynamicPohOptions } from '../seeds/pegawaiDirectory';
import PenandatanganFieldset, { createDefaultPenandatangan } from './PenandatanganFieldset';
import DaftarPetugasEditor, {
  buildInitialPetugasFromRecord,
  normalizeDaftarPetugas,
} from './DaftarPetugasEditor';
import {
  formatPersonName,
  formatTimeText,
  formatTitleCase,
  normalizeWhitespaceAndPunctuation,
} from '../utils/letterAutoFormat';
import { formatHariTanggalRentang, getHariIndonesia } from '../utils/exportAndPrint';

const getTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const TIME_PRESET_OPTIONS = Array.from({ length: 33 }, (_, i) => {
  const totalMinutes = 6 * 60 + i * 30;
  const h = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const m = String(totalMinutes % 60).padStart(2, '0');
  return `${h}:${m}`;
});

function isSampaiSelesaiValue(val) {
  return /^s\.?d\.?\s*selesai$|^selesai$/i.test(String(val || '').trim());
}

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
  if (!start) return '';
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

function formatTanggalPanjang(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '—';
  const [year, month, day] = isoDate.split('-');
  const bulan = [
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
  return `${Number(day)} ${bulan[Number(month) - 1] || month} ${year}`;
}

function buildWakaDirectoryOptions(pegawaiList = []) {
  return buildDynamicPohOptions(pegawaiList);
}

function buildDitujukanUtamaLabel({ role, wakaUnits, wakaOptions = [] }) {
  if (role !== 'waka') {
    return 'Kepala Sekolah (Aris Puji Santoso, S.Kom., M.M)';
  }
  const cleanUnits = Array.isArray(wakaUnits) ? wakaUnits.filter(Boolean) : [];
  const isAll = cleanUnits.length === 0 || cleanUnits.includes('ALL');
  if (isAll) {
    return 'Semua Waka (Wakil Kepala Sekolah)';
  }
  const matched = cleanUnits
    .map((u) => wakaOptions.find((w) => w.unit === u))
    .filter(Boolean);
  if (matched.length === 1) {
    return `${matched[0].jabatan} · ${matched[0].nama}`;
  }
  if (matched.length > 1) {
    return matched.map((m) => `${m.nama} (${m.jabatan})`).join(', ');
  }
  return cleanUnits.join(', ');
}

function resolveStatusMasukFromRoute(role) {
  return role === 'waka' ? 'Diteruskan ke Waka' : 'Diteruskan ke Kepsek';
}


export default function SuratModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  suggestedNoUrut,
  existingList = [],
  pegawaiList = [],
  isSubmitting,
  mode = 'keluar', // 'keluar' | 'masuk'
  defaultMasukCategory = 'kepsek', // 'kepsek' | 'siswa-alumni' | 'mahasiswa'
  defaultUnit = UNIT_OPTIONS[0],
}) {
  const isEditMode = Boolean(initialData);
  const isMasuk = mode === 'masuk';

  const buildAutoNomor = (noUrut, unit, tgl) => {
    const resolved = ensureUniqueSequentialSurat({
      mode: isMasuk ? 'masuk' : 'keluar',
      unit,
      tglSurat: tgl,
      desiredNoUrut: noUrut,
      desiredNomorSurat: isMasuk
        ? generateAutoNomorSuratMasuk(noUrut, unit, tgl)
        : generateAutoNomorSurat(noUrut, unit, tgl),
      existingList,
      excludeId: initialData?.id || null,
    });
    return resolved.nomor_surat;
  };

  const statusOptions = isMasuk ? STATUS_MASUK_OPTIONS : STATUS_KELUAR_OPTIONS;
  const defaultStatus = statusOptions[0];
  const fileInputRef = useRef(null);
  const wakaOptions = buildWakaDirectoryOptions(pegawaiList);

  const [isManualNumber, setIsManualNumber] = useState(false);
  const [fileProcessing, setFileProcessing] = useState(false);
  const [fileError, setFileError] = useState('');
  const [formData, setFormData] = useState({
    no_urut: '',
    tgl_surat: getTodayString(),
    tgl_surat_masuk: getTodayString(),
    unit_pengirim: UNIT_OPTIONS[0],
    nomor_surat: '',
    pihak_terkait: '', // ditujukan_kepada (keluar) | asal_surat (masuk)
    kategori_surat_masuk: 'kepsek', // 'kepsek' | 'siswa-alumni' | 'mahasiswa'
    tujuan_disposisi_role: 'kepsek', // 'kepsek' | 'waka'
    tujuan_waka_units: ['ALL'],
    ditujukan_kepada_utama: 'Kepala Sekolah (Aris Puji Santoso, S.Kom., M.M)',
    kategori_rekap: 'Surat Tugas',
    lampiran: '-',
    perihal: '',
    sifat_surat: 'Biasa',
    status_surat: defaultStatus,
    berkas_nama: null,
    berkas_tipe: null,
    berkas_url: null,
    ...createDefaultPenandatangan(),
    judul_surat: 'SURAT TUGAS',
    tgl_kegiatan: getTodayString(),
    tgl_kegiatan_selesai: '',
    jam_mulai: '08:00',
    jam_selesai: '12:00',
    jam_sampai_selesai: false,
    waktu_kegiatan: '',
    tempat_kegiatan: '',
    daftar_petugas: [],
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;

    const resolvedDefaultUnit = UNIT_OPTIONS.includes(defaultUnit)
      ? defaultUnit
      : UNIT_OPTIONS[0];
    const resolvedStatusOpts = isMasuk ? STATUS_MASUK_OPTIONS : STATUS_KELUAR_OPTIONS;

    if (initialData) {
      const existingUnit = UNIT_OPTIONS.includes(initialData.unit_pengirim)
        ? initialData.unit_pengirim
        : resolvedDefaultUnit;
      const existingDate = initialData.tgl_surat || getTodayString();
      const existingTglMasuk =
        initialData.tgl_surat_masuk || initialData.tgl_terima || existingDate;
      const existingUrut = String(initialData.no_urut ?? '');
      const existingNomor =
        initialData.nomor_surat ||
        buildAutoNomor(existingUrut || '001', existingUnit, existingDate);
      const existingSifat = SIFAT_SURAT_OPTIONS.includes(initialData.sifat_surat)
        ? initialData.sifat_surat
        : 'Biasa';
      const existingStatus = resolvedStatusOpts.includes(initialData.status_surat)
        ? initialData.status_surat
        : resolvedStatusOpts[0];

      const inferredRole =
        initialData.tujuan_disposisi_role === 'waka' ||
        initialData.tujuan_disposisi_role === 'poh' ||
        existingStatus === 'Diteruskan ke Waka' ||
        existingStatus === 'Diteruskan ke POH KS'
          ? 'waka'
          : 'kepsek';

      const pohMatchedWaka = initialData.tujuan_poh_nip
        ? wakaOptions.find(
            (w) =>
              String(w.nip).toLowerCase() ===
              String(initialData.tujuan_poh_nip).trim().toLowerCase()
          )
        : null;

      const inferredWakaUnits =
        Array.isArray(initialData.tujuan_waka_units) && initialData.tujuan_waka_units.length > 0
          ? initialData.tujuan_waka_units
          : pohMatchedWaka
          ? [pohMatchedWaka.unit]
          : ['ALL'];

      setIsManualNumber(true);
      setFormData({
        no_urut: existingUrut,
        tgl_surat: existingDate,
        tgl_surat_masuk: existingTglMasuk,
        unit_pengirim: existingUnit,
        nomor_surat: existingNomor,
        pihak_terkait: isMasuk
          ? initialData.asal_surat || ''
          : initialData.ditujukan_kepada || '',
        kategori_surat_masuk: initialData.kategori_surat_masuk || 'kepsek',
        tujuan_disposisi_role: inferredRole,
        tujuan_waka_units: inferredWakaUnits,
        ditujukan_kepada_utama:
          initialData.ditujukan_kepada_utama ||
          buildDitujukanUtamaLabel({
            role: inferredRole,
            wakaUnits: inferredWakaUnits,
            wakaOptions,
          }),
        kategori_rekap:
          initialData.kategori_rekap || (isMasuk ? 'Surat Masuk' : 'Surat Keluar'),
        lampiran: initialData.lampiran || '-',
        perihal: initialData.perihal || '',
        sifat_surat: existingSifat,
        status_surat: existingStatus,
        berkas_nama: initialData.berkas_nama || null,
        berkas_tipe: initialData.berkas_tipe || null,
        berkas_url: initialData.berkas_url || null,
        ...createDefaultPenandatangan(initialData),
        judul_surat:
          initialData.judul_surat ||
          (initialData.kategori_rekap &&
          initialData.kategori_rekap !== 'Surat Keluar' &&
          initialData.kategori_rekap !== 'Surat Keluar Lainnya'
            ? String(initialData.kategori_rekap).toUpperCase()
            : 'SURAT TUGAS'),
        tgl_kegiatan: initialData.tgl_kegiatan || initialData.tgl_pelaksanaan || existingDate,
        tgl_kegiatan_selesai: initialData.tgl_kegiatan_selesai || '',
        jam_mulai: parseWaktuFields(initialData).jamMulai,
        jam_selesai: parseWaktuFields(initialData).jamSelesai,
        jam_sampai_selesai: parseWaktuFields(initialData).sampaiSelesai,
        waktu_kegiatan: initialData.waktu_kegiatan || '',
        tempat_kegiatan: initialData.tempat_kegiatan || initialData.tempat || '',
        daftar_petugas: buildInitialPetugasFromRecord(initialData),
      });
    } else {
      const today = getTodayString();
      const uniquePair = ensureUniqueSequentialSurat({
        mode: isMasuk ? 'masuk' : 'keluar',
        unit: resolvedDefaultUnit,
        tglSurat: today,
        desiredNoUrut: suggestedNoUrut || '001',
        desiredNomorSurat: '',
        existingList,
      });

      const initKategori = isMasuk
        ? defaultMasukCategory === 'siswa-alumni' || defaultMasukCategory === 'mahasiswa'
          ? defaultMasukCategory
          : 'kepsek'
        : 'kepsek';
      const resolvedInitUnit =
        isMasuk && initKategori === 'siswa-alumni'
          ? 'Kesiswaan/SIS'
          : isMasuk && initKategori === 'mahasiswa'
          ? 'Humas/HUM'
          : resolvedDefaultUnit;

      setIsManualNumber(false);
      setFormData({
        no_urut: uniquePair.no_urut,
        tgl_surat: today,
        tgl_surat_masuk: today,
        unit_pengirim: resolvedInitUnit,
        nomor_surat: uniquePair.nomor_surat,
        pihak_terkait: '',
        kategori_surat_masuk: initKategori,
        tujuan_disposisi_role: 'kepsek',
        tujuan_waka_units: ['ALL'],
        ditujukan_kepada_utama: 'Kepala Sekolah (Aris Puji Santoso, S.Kom., M.M)',
        kategori_rekap: isMasuk ? 'Surat Masuk' : 'Surat Tugas',
        lampiran: '-',
        perihal: '',
        sifat_surat: 'Biasa',
        status_surat:
          isMasuk && resolvedStatusOpts.includes('Diteruskan ke Kepsek')
            ? 'Diteruskan ke Kepsek'
            : resolvedStatusOpts[0],
        berkas_nama: null,
        berkas_tipe: null,
        berkas_url: null,
        ...createDefaultPenandatangan(),
        judul_surat: 'SURAT TUGAS',
        tgl_kegiatan: today,
        tgl_kegiatan_selesai: '',
        jam_mulai: '08:00',
        jam_selesai: '12:00',
        jam_sampai_selesai: false,
        waktu_kegiatan: '',
        tempat_kegiatan: '',
        daftar_petugas: [],
      });
    }
    setErrors({});
    setFileError('');
    setFileProcessing(false);
  }, [isOpen, initialData, suggestedNoUrut, isMasuk, defaultUnit]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const validate = () => {
    const nextErrors = {};
    const noUrut = formData.no_urut.trim();
    const tglSurat = formData.tgl_surat.trim();
    const tglSuratMasuk = formData.tgl_surat_masuk.trim();
    const nomorSurat = formData.nomor_surat.trim();
    const pihak = formData.pihak_terkait.trim();
    const perihal = formData.perihal.trim();

    if (!noUrut) {
      nextErrors.no_urut = 'No. Urut wajib diisi.';
    } else if (!/^[A-Za-z0-9.-]+$/.test(noUrut) || noUrut.length > 20) {
      nextErrors.no_urut = 'Hanya huruf, angka, titik, atau strip (maks. 20 karakter).';
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(tglSurat)) {
      nextErrors.tgl_surat = 'Format tanggal harus YYYY-MM-DD.';
    }

    if (isMasuk && !/^\d{4}-\d{2}-\d{2}$/.test(tglSuratMasuk)) {
      nextErrors.tgl_surat_masuk = 'Format tanggal surat masuk harus YYYY-MM-DD.';
    }

    if (nomorSurat.length < 3 || nomorSurat.length > 120) {
      nextErrors.nomor_surat = 'Nomor surat wajib diisi (3–120 karakter).';
    }

    if (isMasuk && (pihak.length < 2 || pihak.length > 150)) {
      nextErrors.pihak_terkait = 'Asal surat wajib diisi (2–150 karakter).';
    }

    if (perihal.length < 3 || perihal.length > 500) {
      nextErrors.perihal = 'Perihal / Nama Kegiatan wajib diisi (3–500 karakter).';
    }

    if (!isMasuk) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(formData.tgl_kegiatan || '').trim())) {
        nextErrors.tgl_kegiatan = 'Tanggal kegiatan wajib dipilih.';
      }
      const normMulai = normalizeTimeInput(formData.jam_mulai);
      const normSelesai = normalizeTimeInput(formData.jam_selesai);
      if (!normMulai) {
        nextErrors.jam_mulai = 'Jam mulai wajib diisi (format HH:MM, mis. 08:00).';
      }
      if (!formData.jam_sampai_selesai) {
        if (!normSelesai) {
          nextErrors.jam_selesai = 'Jam selesai wajib diisi (format HH:MM) atau centang s.d. Selesai.';
        } else if (normMulai && normSelesai < normMulai) {
          nextErrors.jam_selesai = 'Jam selesai tidak boleh lebih awal dari jam mulai.';
        }
      }
    }

    return nextErrors;
  };

  const handleChange = (field, value) => {
    if (field === 'nomor_surat') {
      setIsManualNumber(true);
    }
    setFormData((prev) => {
      const next = { ...prev, [field]: value };

      if (!isManualNumber && field === 'tgl_surat') {
        next.nomor_surat = buildAutoNomor(
          next.no_urut,
          next.unit_pengirim,
          next.tgl_surat
        );
      }
      return next;
    });

    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleToggleManualMode = () => {
    if (isManualNumber) {
      const nextUrut = isEditMode
        ? formData.no_urut || suggestedNoUrut || '001'
        : suggestedNoUrut || '001';
      const autoNomor = buildAutoNomor(
        nextUrut,
        formData.unit_pengirim,
        formData.tgl_surat
      );
      setFormData((prev) => ({
        ...prev,
        no_urut: nextUrut,
        nomor_surat: autoNomor,
      }));
      setErrors((prev) => ({ ...prev, no_urut: undefined, nomor_surat: undefined }));
      setIsManualNumber(false);
    } else {
      setIsManualNumber(true);
    }
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileError('');

    const lowerName = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
    const isImg =
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      file.type === 'image/webp' ||
      /\.(jpe?g|png|webp)$/i.test(lowerName);
    const isDoc =
      file.type === 'application/msword' ||
      file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      /\.(docx?)$/i.test(lowerName);

    if (!isPdf && !isImg && !isDoc) {
      setFileError('Format berkas harus PDF, gambar (JPG, PNG, WEBP), atau dokumen Word (DOC/DOCX).');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_SERVER_UPLOAD_BYTES) {
      setFileError('Ukuran berkas maksimal 10 MB.');
      event.target.value = '';
      return;
    }

    setFileProcessing(true);
    try {
      const uploaded = await uploadAttachmentFile(file);
      setFormData((prev) => ({
        ...prev,
        berkas_nama: uploaded.name || file.name.slice(0, 175),
        berkas_tipe: uploaded.type || file.type || 'application/octet-stream',
        berkas_url: uploaded.url,
        lampiran: prev.lampiran.trim() === '-' || !prev.lampiran.trim() ? '1 Berkas Scan' : prev.lampiran,
      }));
    } catch (err) {
      setFileError(err?.message || 'Gagal mengunggah berkas lampiran ke server.');
    } finally {
      setFileProcessing(false);
      event.target.value = '';
    }
  };

  const handleRemoveFile = () => {
    setFileError('');
    setFormData((prev) => ({
      ...prev,
      berkas_nama: null,
      berkas_tipe: null,
      berkas_url: null,
    }));
  };

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    if (fileProcessing) return;
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const uniquePair = ensureUniqueSequentialSurat({
      mode: isMasuk ? 'masuk' : 'keluar',
      unit: formData.unit_pengirim,
      tglSurat: formData.tgl_surat.trim(),
      desiredNoUrut: formData.no_urut.trim(),
      desiredNomorSurat: formData.nomor_surat.trim(),
      existingList,
      excludeId: initialData?.id || null,
    });

    const basePayload = {
      no_urut: uniquePair.no_urut,
      tgl_surat: formData.tgl_surat.trim(),
      tgl_surat_masuk: formData.tgl_surat_masuk.trim(),
      tgl_terima: formData.tgl_surat_masuk.trim(),
      unit_pengirim: formData.unit_pengirim || UNIT_OPTIONS[0],
      nomor_surat: uniquePair.nomor_surat,
      lampiran: formData.berkas_nama ? '1 Berkas Scan' : '-',
      perihal: formatTitleCase(formData.perihal),
      sifat_surat: SIFAT_SURAT_OPTIONS.includes(formData.sifat_surat)
        ? formData.sifat_surat
        : 'Biasa',
      status_surat: statusOptions.includes(formData.status_surat)
        ? formData.status_surat
        : defaultStatus,
      berkas_nama: formData.berkas_nama || null,
      berkas_tipe: formData.berkas_tipe || null,
      berkas_url: formData.berkas_url || null,
    };

    if (isMasuk) {
      const isPermintaanEntry =
        formData.kategori_surat_masuk === 'siswa-alumni' ||
        formData.kategori_surat_masuk === 'mahasiswa';

      if (isPermintaanEntry) {
        const keepStatus =
          isEditMode && formData.status_surat ? formData.status_surat : 'Diterima';
        await onSubmit({
          ...basePayload,
          status_surat:
            keepStatus === 'Diteruskan ke Kepsek' ||
            keepStatus === 'Diteruskan ke Waka' ||
            keepStatus === 'Diteruskan ke POH KS'
              ? 'Diterima'
              : keepStatus,
          asal_surat: formatTitleCase(formData.pihak_terkait),
          kategori_surat_masuk: formData.kategori_surat_masuk,
          ditujukan_kepada_utama: 'Petugas Administrasi / Tata Usaha',
          tujuan_disposisi_role: 'admin_tu',
          tujuan_poh_nip: '',
          tujuan_poh_nama: '',
          tujuan_poh_jabatan: '',
          tujuan_waka_units: [],
          tujuan_waka_nama: '',
          kategori_rekap: 'Surat Masuk',
        });
        return;
      }

      const roleRoute = formData.tujuan_disposisi_role === 'waka' ? 'waka' : 'kepsek';
      const keepFinalStatus =
        isEditMode &&
        (formData.status_surat === 'Didisposisi' || formData.status_surat === 'Selesai');
      const finalStatusMasuk = keepFinalStatus
        ? formData.status_surat
        : resolveStatusMasukFromRoute(roleRoute);

      const resolvedUnits =
        roleRoute === 'waka'
          ? formData.tujuan_waka_units?.length > 0
            ? formData.tujuan_waka_units
            : ['ALL']
          : [];
      const resolvedWakaNames =
        roleRoute === 'waka'
          ? resolvedUnits.includes('ALL')
            ? 'Semua Waka'
            : resolvedUnits
                .map((u) => wakaOptions.find((w) => w.unit === u)?.nama)
                .filter(Boolean)
                .join(', ')
          : '';

      await onSubmit({
        ...basePayload,
        status_surat: finalStatusMasuk,
        asal_surat: formatTitleCase(formData.pihak_terkait),
        kategori_surat_masuk: formData.kategori_surat_masuk || 'kepsek',
        ditujukan_kepada_utama:
          formData.ditujukan_kepada_utama ||
          buildDitujukanUtamaLabel({
            role: roleRoute,
            wakaUnits: resolvedUnits,
            wakaOptions,
          }),
        tujuan_disposisi_role: roleRoute,
        tujuan_poh_nip: '',
        tujuan_poh_nama: '',
        tujuan_poh_jabatan: '',
        tujuan_waka_units: resolvedUnits,
        tujuan_waka_nama: resolvedWakaNames,
        kategori_rekap: 'Surat Masuk',
      });
    } else {
      const cleanPetugas = normalizeDaftarPetugas(formData.daftar_petugas);
      const cleanTempat = formatTitleCase(formData.tempat_kegiatan);
      const normMulai = normalizeTimeInput(formData.jam_mulai) || '08:00';
      const normSelesai = normalizeTimeInput(formData.jam_selesai) || '12:00';
      const waktuFormatted = buildWaktuLabel(
        normMulai,
        normSelesai,
        formData.jam_sampai_selesai
      );
      const resolvedTglKegiatan = formData.tgl_kegiatan || formData.tgl_surat.trim();
      const resolvedTglSelesai =
        formData.tgl_kegiatan_selesai &&
        formData.tgl_kegiatan_selesai >= resolvedTglKegiatan
          ? formData.tgl_kegiatan_selesai
          : '';
      const resolvedTglTtd =
        formData.tgl_penandatanganan || formData.tgl_surat.trim() || resolvedTglKegiatan;
      const fallbackDitujukan =
        cleanTempat ||
        (initialData?.ditujukan_kepada ? formatTitleCase(initialData.ditujukan_kepada) : '') ||
        '-';
      await onSubmit({
        ...basePayload,
        status_surat: isEditMode ? formData.status_surat || 'Disetujui' : 'Disetujui',
        tgl_surat: resolvedTglTtd,
        tgl_kegiatan: resolvedTglKegiatan,
        tgl_kegiatan_selesai: resolvedTglSelesai,
        tgl_pelaksanaan: resolvedTglKegiatan,
        tgl_penandatanganan: resolvedTglTtd,
        jam_mulai: normMulai,
        jam_selesai: formData.jam_sampai_selesai ? 'selesai' : normSelesai,
        waktu_kegiatan:
          waktuFormatted ||
          (formData.waktu_kegiatan ? formatTimeText(formData.waktu_kegiatan) : ''),
        ditujukan_kepada: fallbackDitujukan,
        kategori_rekap: formData.kategori_rekap || 'Surat Tugas',
        judul_surat:
          normalizeWhitespaceAndPunctuation(formData.judul_surat).toUpperCase() || 'SURAT TUGAS',
        penandatangan_tipe: formData.penandatangan_tipe || 'ks',
        jabatan_penandatangan: formatTitleCase(formData.jabatan_penandatangan),
        nama_penandatangan: formatPersonName(formData.nama_penandatangan),
        nip_penandatangan: String(formData.nip_penandatangan || '').trim(),
        ...(cleanTempat ? { tempat_kegiatan: cleanTempat, tempat: cleanTempat } : {}),
        ...(cleanPetugas.length > 0 ? { daftar_petugas: cleanPetugas } : {}),
      });
    }
  };

  const isPermintaanMasuk =
    isMasuk &&
    (formData.kategori_surat_masuk === 'siswa-alumni' ||
      formData.kategori_surat_masuk === 'mahasiswa' ||
      defaultMasukCategory === 'siswa-alumni' ||
      defaultMasukCategory === 'mahasiswa');

  const masukKategoriLabel =
    formData.kategori_surat_masuk === 'siswa-alumni'
      ? 'Siswa & Alumni'
      : formData.kategori_surat_masuk === 'mahasiswa'
      ? 'Mahasiswa'
      : 'Surat ke Kepsek';

  const pihakLabel = isMasuk
    ? formData.kategori_surat_masuk === 'siswa-alumni'
      ? 'Nama Siswa / Alumni & Kelas'
      : formData.kategori_surat_masuk === 'mahasiswa'
      ? 'Nama Mahasiswa & Kampus / Prodi'
      : 'Asal Surat'
    : 'Ditujukan Kepada';
  const modalTitle = isEditMode
    ? isPermintaanMasuk
      ? 'Edit Permintaan Surat'
      : isMasuk
      ? 'Edit Surat Masuk'
      : 'Edit Agenda Keluar'
    : isPermintaanMasuk
    ? 'Catat Permintaan Surat'
    : isMasuk
    ? 'Buat Surat Masuk'
    : 'Catat Agenda Keluar';

  // Tampilan Buat / Edit Surat Keluar untuk Petugas Administrasi: bersih & selaras dengan formulir pengajuan karyawan
  if (!isMasuk) {
    const waktuPreviewKeluar = formData.jam_mulai
      ? buildWaktuLabel(
          normalizeTimeInput(formData.jam_mulai) || formData.jam_mulai,
          normalizeTimeInput(formData.jam_selesai) || formData.jam_selesai,
          formData.jam_sampai_selesai
        )
      : '08:00 - 12:00 WIB';

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-[2px] p-3 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="surat-modal-title"
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
      >
        <div
          className="w-full max-w-3xl bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="h-1 w-full bg-[#CD0B20] shrink-0" aria-hidden="true" />

          {/* Header Bersih seperti Form Karyawan */}
          <div className="px-5 sm:px-6 py-4 border-b border-zinc-200/80 flex items-center justify-between gap-4 shrink-0">
            <div className="min-w-0">
              <h2
                id="surat-modal-title"
                className="font-display text-lg font-bold tracking-tight text-zinc-950"
              >
                {isEditMode ? 'Edit Surat Keluar' : 'Buat Surat Keluar'}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Isi perihal, jadwal kegiatan, tempat, daftar pegawai, dan penandatangan — langsung tersimpan dengan nomor resmi.
              </p>
            </div>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              aria-label="Tutup formulir"
              className="w-9 h-9 rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 flex items-center justify-center transition-colors disabled:opacity-50 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form
            onSubmit={handleFormSubmit}
            noValidate
            className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5"
          >
            <datalist id="sm-time-presets">
              {TIME_PRESET_OPTIONS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>

            {/* Strip Nomor Resmi & Kategori Surat (Ringkas di Atas) */}
            <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-zinc-200 font-mono text-xs font-bold text-zinc-900 tabular-nums">
                    No. {formData.no_urut || '001'}
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      isManualNumber ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {isManualNumber ? 'Penomoran Manual' : 'Nomor Otomatis'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <label
                    htmlFor="field-nomor-surat"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    Nomor Surat Resmi <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    id="field-nomor-surat"
                    type="text"
                    maxLength={120}
                    value={formData.nomor_surat}
                    onChange={(e) => handleChange('nomor_surat', e.target.value)}
                    placeholder="SMKTEL.001/UM/DOY/KS.00/12/2026"
                    className={`w-full h-10 px-3 text-sm font-mono rounded-lg border outline-none transition-all ${
                      errors.nomor_surat
                        ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                        : 'bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900'
                    }`}
                  />
                  {errors.nomor_surat && (
                    <p className="mt-1 text-xs text-[#CD0B20]">{errors.nomor_surat}</p>
                  )}
                </div>

                <div className="sm:col-span-5">
                  <label
                    htmlFor="field-kategori-rekap"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    Kategori Surat
                  </label>
                  <select
                    id="field-kategori-rekap"
                    value={formData.kategori_rekap}
                    onChange={(e) => handleChange('kategori_rekap', e.target.value)}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 bg-white text-zinc-900 outline-none transition-all cursor-pointer"
                  >
                    <option value="Surat Tugas">Surat Tugas (Guru/Karyawan &amp; SPPD)</option>
                    <option value="Surat Pengantar Lomba/Kegiatan Siswa">Surat Pengantar Lomba/Kegiatan Siswa</option>
                    <option value="Surat Siswa Aktif">Surat Siswa Aktif</option>
                    <option value="Surat Pengganti Kartu Pelajar">Surat Pengganti Kartu Pelajar</option>
                    <option value="Surat Tidak Ada UN / SKHUN">Surat Tidak Ada UN / SKHUN</option>
                    <option value="Surat SKKB Tel-U">Surat SKKB Tel-U</option>
                    <option value="Surat SKKB UTBK">Surat SKKB UTBK</option>
                    <option value="Surat Mahasiswa Observasi">Surat Mahasiswa Observasi</option>
                    <option value="Mahasiswa Penelitian">Mahasiswa Penelitian</option>
                    <option value="Surat Keluar Lainnya">Surat Keluar Lainnya</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Baris 1: Perihal / Nama Kegiatan (Persis Form Karyawan) */}
            <div>
              <label
                htmlFor="field-perihal"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Perihal / Nama Kegiatan <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="field-perihal"
                type="text"
                maxLength={500}
                value={formData.perihal}
                onChange={(e) => handleChange('perihal', e.target.value)}
                onBlur={() =>
                  formData.perihal.trim() &&
                  handleChange('perihal', formatTitleCase(formData.perihal))
                }
                placeholder="Contoh: Surat Tugas Pendampingan LKS Tingkat Provinsi Jawa Tengah"
                className={`w-full h-10 px-3.5 text-sm rounded-lg border outline-none transition-all ${
                  errors.perihal
                    ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                    : 'bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900'
                }`}
              />
              {errors.perihal && (
                <p className="mt-1 text-xs text-[#CD0B20]">{errors.perihal}</p>
              )}
            </div>

            {/* Baris 2: Hari & Tanggal Kegiatan (Mulai + Selesai Opsional), Jam Mulai & Jam Selesai */}
            <div className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                <div>
                  <div className="h-5 flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="field-tgl-kegiatan"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      Tanggal Mulai <span className="text-[#CD0B20]">*</span>
                    </label>
                    {getHariIndonesia(formData.tgl_kegiatan) && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-red-50 border border-red-100 text-[11px] font-bold text-[#CD0B20]">
                        Hari {getHariIndonesia(formData.tgl_kegiatan)}
                      </span>
                    )}
                  </div>
                  <input
                    id="field-tgl-kegiatan"
                    type="date"
                    value={formData.tgl_kegiatan}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setFormData((prev) => {
                        const next = {
                          ...prev,
                          tgl_kegiatan: nextDate,
                          tgl_kegiatan_selesai:
                            prev.tgl_kegiatan_selesai && prev.tgl_kegiatan_selesai < nextDate
                              ? ''
                              : prev.tgl_kegiatan_selesai,
                          tgl_surat: prev.tgl_penandatanganan ? prev.tgl_surat : nextDate,
                        };
                        if (!isManualNumber && nextDate) {
                          next.nomor_surat = buildAutoNomor(
                            next.no_urut,
                            next.unit_pengirim,
                            nextDate
                          );
                        }
                        return next;
                      });
                      if (errors.tgl_kegiatan) {
                        setErrors((prev) => ({ ...prev, tgl_kegiatan: undefined }));
                      }
                    }}
                    className={`w-full h-10 px-3.5 text-sm font-mono tabular-nums rounded-lg border outline-none transition-all ${
                      errors.tgl_kegiatan
                        ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                        : 'bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900'
                    }`}
                  />
                  {errors.tgl_kegiatan && (
                    <p className="mt-1 text-xs text-[#CD0B20]">{errors.tgl_kegiatan}</p>
                  )}
                </div>

                <div>
                  <div className="h-5 flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="field-tgl-kegiatan-selesai"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      Sampai Tanggal <span className="font-normal text-zinc-400">(Opsional · &gt;1 hari)</span>
                    </label>
                    {formData.tgl_kegiatan_selesai && getHariIndonesia(formData.tgl_kegiatan_selesai) ? (
                      <button
                        type="button"
                        onClick={() => handleChange('tgl_kegiatan_selesai', '')}
                        title="Kosongkan untuk kegiatan 1 hari"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-100 text-[11px] font-bold text-[#CD0B20] hover:bg-red-100 cursor-pointer"
                      >
                        <span>Hari {getHariIndonesia(formData.tgl_kegiatan_selesai)}</span>
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="text-[11px] text-zinc-400">1 hari</span>
                    )}
                  </div>
                  <input
                    id="field-tgl-kegiatan-selesai"
                    type="date"
                    min={formData.tgl_kegiatan || undefined}
                    value={formData.tgl_kegiatan_selesai}
                    onChange={(e) => handleChange('tgl_kegiatan_selesai', e.target.value)}
                    className="w-full h-10 px-3.5 text-sm font-mono tabular-nums rounded-lg border bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                <div>
                  <div className="h-5 flex items-center mb-1.5">
                    <label
                      htmlFor="field-jam-mulai"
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
                      id="field-jam-mulai"
                      type="text"
                      inputMode="numeric"
                      list="sm-time-presets"
                      maxLength={8}
                      value={formData.jam_mulai}
                      onChange={(e) => {
                        handleChange('jam_mulai', e.target.value);
                        if (errors.jam_selesai) {
                          setErrors((p) => ({ ...p, jam_selesai: undefined }));
                        }
                      }}
                      onBlur={() => {
                        const norm = normalizeTimeInput(formData.jam_mulai);
                        if (norm) handleChange('jam_mulai', norm);
                      }}
                      placeholder="08:00"
                      className={`w-full h-10 pl-9 pr-3 text-sm font-mono tabular-nums rounded-lg border outline-none transition-all ${
                        errors.jam_mulai
                          ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                          : 'bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900'
                      }`}
                    />
                  </div>
                  {errors.jam_mulai && (
                    <p className="mt-1 text-xs text-[#CD0B20]">{errors.jam_mulai}</p>
                  )}
                </div>

                <div>
                  <div className="h-5 flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="field-jam-selesai"
                      className="text-xs font-semibold text-zinc-700"
                    >
                      Jam Selesai {!formData.jam_sampai_selesai && <span className="text-[#CD0B20]">*</span>}
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={formData.jam_sampai_selesai}
                        onChange={(e) => {
                          handleChange('jam_sampai_selesai', e.target.checked);
                          if (errors.jam_selesai) {
                            setErrors((p) => ({ ...p, jam_selesai: undefined }));
                          }
                        }}
                        className="w-3.5 h-3.5 accent-[#CD0B20] rounded cursor-pointer"
                      />
                      <span className={formData.jam_sampai_selesai ? 'text-[#CD0B20]' : 'text-zinc-600'}>
                        s.d. Selesai
                      </span>
                    </label>
                  </div>
                  {formData.jam_sampai_selesai ? (
                    <button
                      type="button"
                      onClick={() => handleChange('jam_sampai_selesai', false)}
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
                        id="field-jam-selesai"
                        type="text"
                        inputMode="numeric"
                        list="sm-time-presets"
                        maxLength={8}
                        value={formData.jam_selesai}
                        onChange={(e) => handleChange('jam_selesai', e.target.value)}
                        onBlur={() => {
                          const norm = normalizeTimeInput(formData.jam_selesai);
                          if (norm) handleChange('jam_selesai', norm);
                        }}
                        placeholder="12:00"
                        className={`w-full h-10 pl-9 pr-3 text-sm font-mono tabular-nums rounded-lg border outline-none transition-all ${
                          errors.jam_selesai
                            ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                            : 'bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900'
                        }`}
                      />
                    </div>
                  )}
                  {errors.jam_selesai && (
                    <p className="mt-1 text-xs text-[#CD0B20]">{errors.jam_selesai}</p>
                  )}
                </div>
              </div>

              {formData.tgl_kegiatan && (
                <p className="text-[11px] text-zinc-600 bg-white border border-zinc-200/80 rounded-lg px-3 py-1.5 flex flex-wrap items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#CD0B20] shrink-0" aria-hidden="true" />
                  <span className="text-zinc-500">Tercetak di surat:</span>
                  <strong className="font-semibold text-zinc-900">
                    {formatHariTanggalRentang(formData.tgl_kegiatan, formData.tgl_kegiatan_selesai)}
                  </strong>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-zinc-700">
                    {formData.jam_sampai_selesai
                      ? `${formData.jam_mulai || '08:00'} WIB s.d. Selesai`
                      : `${formData.jam_mulai || '08:00'} – ${formData.jam_selesai || '12:00'} WIB`}
                  </span>
                </p>
              )}
            </div>

            {/* Baris 3: Tempat & Judul Surat (Persis Form Karyawan) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label
                  htmlFor="field-tempat-kegiatan"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Tempat
                </label>
                <div className="relative">
                  <MapPin
                    className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="field-tempat-kegiatan"
                    type="text"
                    maxLength={200}
                    value={formData.tempat_kegiatan}
                    onChange={(e) => handleChange('tempat_kegiatan', e.target.value)}
                    onBlur={() =>
                      formData.tempat_kegiatan.trim() &&
                      handleChange('tempat_kegiatan', formatTitleCase(formData.tempat_kegiatan))
                    }
                    placeholder="Contoh: Aula SMK Telkom Purwokerto / Dinas Pendidikan Kab. Banyumas"
                    className="w-full h-10 pl-9 pr-3.5 text-sm rounded-lg border bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900 outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="field-judul-surat"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Judul Surat (Bisa Diganti)
                </label>
                <input
                  id="field-judul-surat"
                  type="text"
                  maxLength={120}
                  value={formData.judul_surat}
                  onChange={(e) => handleChange('judul_surat', e.target.value)}
                  onBlur={() =>
                    formData.judul_surat.trim() &&
                    handleChange(
                      'judul_surat',
                      normalizeWhitespaceAndPunctuation(formData.judul_surat).toUpperCase()
                    )
                  }
                  placeholder="SURAT TUGAS"
                  className="w-full h-10 px-3.5 text-sm font-semibold uppercase tracking-wide rounded-lg border bg-white border-zinc-200 focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 text-zinc-900 outline-none transition-all"
                />
              </div>
            </div>

            {/* Baris 4: Daftar Pegawai yang Ditugaskan (Persis Form Karyawan) */}
            <DaftarPetugasEditor
              value={formData.daftar_petugas}
              onChange={(nextList) =>
                setFormData((prev) => ({
                  ...prev,
                  daftar_petugas: nextList,
                }))
              }
              pegawaiList={pegawaiList}
              lockFirstRow={false}
              max={10}
              label="Daftar Pegawai yang Ditugaskan (Bisa Ajak Rekan, Maks. 10 Orang)"
            />

            {/* Baris 5: Penandatangan Surat (TTD) */}
            <PenandatanganFieldset
              value={{
                penandatangan_tipe: formData.penandatangan_tipe,
                jabatan_penandatangan: formData.jabatan_penandatangan,
                nama_penandatangan: formData.nama_penandatangan,
                nip_penandatangan: formData.nip_penandatangan,
                tanggal_surat: formData.tgl_penandatanganan || formData.tgl_surat,
              }}
              onChange={(nextSig) =>
                setFormData((prev) => ({
                  ...prev,
                  penandatangan_tipe: nextSig.penandatangan_tipe,
                  jabatan_penandatangan: nextSig.jabatan_penandatangan,
                  nama_penandatangan: nextSig.nama_penandatangan,
                  nip_penandatangan: nextSig.nip_penandatangan,
                  tgl_penandatanganan: nextSig.tanggal_surat || prev.tgl_surat,
                  tgl_surat: nextSig.tanggal_surat || prev.tgl_surat,
                }))
              }
              pegawaiList={pegawaiList}
              compact
            />

            {/* Baris 6: Lampiran Berkas Pendukung (Persis Form Karyawan) */}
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
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,application/pdf,image/*"
                onChange={handleFileChange}
                className="sr-only"
              />

              {fileProcessing ? (
                <div className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-center gap-2 text-xs text-zinc-600">
                  <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
                  <span>Mengunggah berkas lampiran...</span>
                </div>
              ) : formData.berkas_url ? (
                <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <Paperclip className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 truncate">
                        {formData.berkas_nama || 'Lampiran Surat'}
                      </p>
                      <p className="text-[11px] text-emerald-700">Lampiran siap disimpan</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2.5 py-1 text-[11px] font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
                    >
                      Ganti
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveFile}
                      aria-label="Hapus lampiran"
                      className="w-7 h-7 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-4 py-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/60 hover:border-[#CD0B20] hover:bg-red-50/20 transition-colors flex items-center justify-center gap-2 text-xs font-medium text-zinc-600"
                >
                  <Upload className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                  <span>Unggah Lampiran (Undangan / Surat Tugas / Brosur / Foto)</span>
                </button>
              )}

              {fileError && <p className="text-xs text-[#CD0B20]">{fileError}</p>}
            </div>

            {/* Footer Aksi */}
            <div className="pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-500 font-mono tabular-nums">
                Waktu: <strong className="text-zinc-800">{waktuPreviewKeluar}</strong>
              </p>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="px-4 py-2.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-sm transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>{isEditMode ? 'Simpan Perubahan' : 'Simpan Surat Keluar'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="surat-modal-title"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-[920px] bg-white rounded-2xl shadow-[0_24px_80px_-12px_rgba(0,0,0,0.4)] overflow-hidden max-h-[92vh] flex flex-col lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* PANEL KIRI: SLIP REGISTRASI SURAT LIVE */}
        <aside className="lg:w-[330px] shrink-0 bg-[#18181B] text-white p-6 sm:p-7 flex flex-col justify-between gap-6 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-[#CD0B20]" aria-hidden="true" />

          <div className="space-y-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400">
                {isMasuk ? 'Slip Agenda Masuk' : 'Slip Agenda Keluar'}
              </span>
              <span
                className={`text-[11px] font-medium ${
                  isManualNumber ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {isManualNumber ? 'Penomoran Manual' : 'Nomor Otomatis'}
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-[11px] text-zinc-500 mb-0.5">No. Urut</p>
                <p className="font-display text-4xl font-extrabold tracking-tight text-white tabular-nums">
                  {formData.no_urut || '001'}
                </p>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-1.5">
                <p className="text-[11px] text-zinc-500">Nomor Surat</p>
                <p className="font-mono text-[13px] leading-relaxed font-medium text-white break-all">
                  {formData.nomor_surat || '—'}
                </p>
              </div>
            </div>

            <div className="hidden lg:block pt-5 border-t border-white/10 space-y-3.5 text-xs">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-zinc-500 shrink-0">Tanggal Surat</span>
                <span className="text-zinc-200 font-medium text-right">
                  {formatTanggalPanjang(formData.tgl_surat)}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <span className="text-zinc-500 shrink-0">Tanggal Surat Masuk</span>
                <span className="text-zinc-200 font-medium text-right">
                  {formatTanggalPanjang(formData.tgl_surat_masuk)}
                </span>
              </div>

              {isMasuk && (
                <>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-zinc-500 shrink-0">Kategori</span>
                    <span className="text-zinc-100 font-semibold text-right">
                      {masukKategoriLabel}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-zinc-500 shrink-0">Tujuan ACC</span>
                    <span className="text-emerald-400 font-semibold text-right">
                      {isPermintaanMasuk
                        ? 'Langsung Petugas Administrasi TU'
                        : formData.ditujukan_kepada_utama || 'Kepala Sekolah & Petugas Administrasi'}
                    </span>
                  </div>
                  {!isPermintaanMasuk && (
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-zinc-500 shrink-0">Alur Kirim</span>
                      <span className="text-zinc-200 font-medium text-right">
                        {formData.status_surat}
                      </span>
                    </div>
                  )}
                </>
              )}

              <div className="flex items-baseline justify-between gap-3">
                <span className="text-zinc-500 shrink-0">Sifat Surat</span>
                <span className="text-zinc-200 font-medium text-right truncate">
                  {formData.sifat_surat}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <span className="text-zinc-500 shrink-0">Scan Berkas</span>
                <span
                  className={`font-medium text-right truncate ${
                    formData.berkas_url ? 'text-emerald-400' : 'text-zinc-500'
                  }`}
                >
                  {formData.berkas_nama ? formData.berkas_nama : 'Belum dilampirkan'}
                </span>
              </div>

              {isMasuk && (
                <div className="pt-2 space-y-1">
                  <p className="text-zinc-500">{pihakLabel}</p>
                  <p className="text-zinc-200 font-medium leading-snug line-clamp-2">
                    {formData.pihak_terkait.trim() || (
                      <span className="text-zinc-600 font-normal">Belum diisi</span>
                    )}
                  </p>
                </div>
              )}

              <div className="space-y-1">
                <p className="text-zinc-500">Perihal</p>
                <p className="text-zinc-300 leading-relaxed line-clamp-3">
                  {formData.perihal.trim() || (
                    <span className="text-zinc-600">Belum diisi</span>
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleToggleManualMode}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white transition-colors"
            >
              {isManualNumber ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                  <span>Reset ke Otomatis</span>
                </>
              ) : (
                <>
                  <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                  <span>Ubah Nomor Manual</span>
                </>
              )}
            </button>

            <span className="text-[11px] text-zinc-500 hidden sm:inline">Tata Usaha</span>
          </div>
        </aside>

        {/* PANEL KANAN: FORMULIR INPUT */}
        <div className="flex-1 flex flex-col min-w-0 bg-white overflow-hidden">
          <div className="px-6 sm:px-7 py-5 border-b border-zinc-100 flex items-center justify-between gap-4 shrink-0">
            <div>
              <h2
                id="surat-modal-title"
                className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-900"
              >
                {modalTitle}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {isMasuk
                  ? 'Lengkapi tanggal surat, tanggal surat masuk, nomor surat, asal surat, dan perihal.'
                  : 'Lengkapi tanggal surat, nomor surat, perihal, dan rincian surat keluar.'}
              </p>
            </div>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              aria-label="Tutup formulir"
              className="w-9 h-9 rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 flex items-center justify-center transition-colors disabled:opacity-50 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form
            onSubmit={handleFormSubmit}
            noValidate
            className="flex-1 overflow-y-auto px-6 sm:px-7 py-6 space-y-5"
          >
            {/* Input No. Urut Manual (terbuka bila mode manual / edit) */}
            {isManualNumber && (
              <div className="pb-4 border-b border-zinc-100">
                <div className="max-w-[200px]">
                  <label
                    htmlFor="field-no-urut"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    No. Urut <span className="text-[#CD0B20]">*</span>
                  </label>
                  <input
                    id="field-no-urut"
                    type="text"
                    maxLength={20}
                    value={formData.no_urut}
                    onChange={(e) => handleChange('no_urut', e.target.value)}
                    placeholder="001"
                    className={`w-full px-3.5 py-2.5 text-sm font-mono font-semibold tabular-nums rounded-xl border transition-all outline-none ${
                      errors.no_urut
                        ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                        : 'bg-white border-zinc-200 focus:border-[#CD0B20] text-zinc-900'
                    }`}
                  />
                  {errors.no_urut && (
                    <p className="mt-1 text-xs text-[#CD0B20]">{errors.no_urut}</p>
                  )}
                </div>
              </div>
            )}

            {/* Pilihan Kategori Permintaan Surat (Siswa & Alumni / Mahasiswa) */}
            {isPermintaanMasuk && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-zinc-700">
                  Kategori Pemohon <span className="text-[#CD0B20]">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'siswa-alumni', label: 'Siswa & Alumni', hint: 'Surat Keterangan, SKKB Tel-U & UTBK' },
                    { id: 'mahasiswa', label: 'Mahasiswa', hint: 'Observasi, Penelitian, Magang' },
                  ].map((opt) => {
                    const active = formData.kategori_surat_masuk === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          handleChange('kategori_surat_masuk', opt.id);
                          handleChange(
                            'unit_pengirim',
                            opt.id === 'siswa-alumni' ? 'Kesiswaan/SIS' : 'Humas/HUM'
                          );
                        }}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                            : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                        }`}
                      >
                        <p className="text-xs font-bold leading-tight">{opt.label}</p>
                        <p className="text-[10px] opacity-75 mt-0.5 truncate">{opt.hint}</p>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-zinc-400 mr-1">Isi cepat perihal:</span>
                  {(formData.kategori_surat_masuk === 'mahasiswa'
                    ? [
                        'Surat Mahasiswa Observasi',
                        'Mahasiswa Penelitian',
                      ]
                    : [
                        'Surat Keterangan Siswa Aktif',
                        'Surat Pengganti Kartu Pelajar',
                        'Surat Keterangan Tidak Ada UN / SKHUN',
                        'Surat SKKB Tel-U',
                        'Surat SKKB UTBK',
                      ]
                  ).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleChange('perihal', preset)}
                      className="px-2.5 py-1 text-[11px] font-medium rounded-lg border border-zinc-200 bg-zinc-50 hover:border-[#CD0B20] hover:text-[#CD0B20] text-zinc-700 transition-colors"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Tanggal Surat & Tanggal Surat Masuk */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="field-tgl-surat"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Tanggal Surat <span className="text-[#CD0B20]">*</span>
                </label>
                <div className="relative">
                  <Calendar
                    className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="field-tgl-surat"
                    type="date"
                    value={formData.tgl_surat}
                    onChange={(e) => handleChange('tgl_surat', e.target.value)}
                    className={`w-full pl-10 pr-3.5 py-2.5 text-sm font-mono tabular-nums rounded-xl border transition-all outline-none ${
                      errors.tgl_surat
                        ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                        : 'bg-white border-zinc-200 focus:border-[#CD0B20] text-zinc-900'
                    }`}
                  />
                </div>
                {errors.tgl_surat && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{errors.tgl_surat}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="field-tgl-surat-masuk"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Tanggal Surat Masuk <span className="text-[#CD0B20]">*</span>
                </label>
                <div className="relative">
                  <Calendar
                    className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="field-tgl-surat-masuk"
                    type="date"
                    value={formData.tgl_surat_masuk}
                    onChange={(e) => handleChange('tgl_surat_masuk', e.target.value)}
                    className={`w-full pl-10 pr-3.5 py-2.5 text-sm font-mono tabular-nums rounded-xl border transition-all outline-none ${
                      errors.tgl_surat_masuk
                        ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                        : 'bg-white border-zinc-200 focus:border-[#CD0B20] text-zinc-900'
                    }`}
                  />
                </div>
                {errors.tgl_surat_masuk && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{errors.tgl_surat_masuk}</p>
                )}
              </div>
            </div>

            {/* Nomor Surat (menggantikan Lampiran) & Sifat Surat */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="field-nomor-surat"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Nomor Surat <span className="text-[#CD0B20]">*</span>
                </label>
                <input
                  id="field-nomor-surat"
                  type="text"
                  maxLength={120}
                  value={formData.nomor_surat}
                  onChange={(e) => handleChange('nomor_surat', e.target.value)}
                  placeholder={
                    isMasuk
                      ? 'Contoh: 421.5/108/DISDIK/2026'
                      : 'SMKTEL.001/UM/DOY/KS.00/12/2026'
                  }
                  className={`w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border transition-all outline-none ${
                    errors.nomor_surat
                      ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                      : 'bg-white border-zinc-200 focus:border-[#CD0B20] text-zinc-900'
                  }`}
                />
                {errors.nomor_surat && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{errors.nomor_surat}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="field-sifat-surat"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Sifat Surat
                </label>
                <select
                  id="field-sifat-surat"
                  value={formData.sifat_surat}
                  onChange={(e) => handleChange('sifat_surat', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 focus:border-[#CD0B20] bg-white text-zinc-900 outline-none transition-all cursor-pointer"
                >
                  {SIFAT_SURAT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tujuan Surat Masuk: Kepala Sekolah atau Waka (khusus Surat Masuk Dinas; Permintaan Surat langsung di-ACC Petugas Administrasi) */}
            {isMasuk && isPermintaanMasuk ? (
              <div className="px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-600">
                <strong className="text-zinc-900">ACC Langsung Petugas Administrasi:</strong> Permintaan surat ini tidak memerlukan ACC Kepala Sekolah atau Waka dan langsung diproses oleh Tata Usaha.
              </div>
            ) : isMasuk ? (
              <div className="p-3.5 rounded-xl bg-red-50/60 border border-red-200/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-[#CD0B20]">
                    Tujuan Surat Masuk <span className="text-[#CD0B20]">*</span>
                  </label>
                  <span className="text-[11px] font-medium text-zinc-500">
                    Bisa langsung ACC &amp; Disposisi
                  </span>
                </div>

                {/* 2 Pilihan Sederhana: Kepala Sekolah vs Waka */}
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'kepsek',
                      title: 'Kepala Sekolah',
                      desc: 'Aris Puji Santoso, S.Kom., M.M',
                    },
                    {
                      id: 'waka',
                      title: 'Waka / Kepala TU',
                      desc: 'Pilih nama Waka atau Bu Lani',
                    },
                  ].map((opt) => {
                    const active = formData.tujuan_disposisi_role === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setFormData((prev) => {
                            const nextLabel = buildDitujukanUtamaLabel({
                              role: opt.id,
                              wakaUnits: prev.tujuan_waka_units,
                              wakaOptions,
                            });
                            const keepFinal =
                              isEditMode &&
                              (prev.status_surat === 'Didisposisi' ||
                                prev.status_surat === 'Selesai');
                            return {
                              ...prev,
                              tujuan_disposisi_role: opt.id,
                              ditujukan_kepada_utama: nextLabel,
                              status_surat: keepFinal
                                ? prev.status_surat
                                : resolveStatusMasukFromRoute(opt.id),
                            };
                          });
                        }}
                        className={`px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-white border-[#CD0B20] ring-2 ring-[#CD0B20]/20 text-zinc-950'
                            : 'bg-white/75 border-red-200/70 text-zinc-700 hover:bg-white'
                        }`}
                      >
                        <p className="text-xs font-bold leading-tight text-zinc-950">
                          {opt.title}
                        </p>
                        <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Daftar Nama Waka & Bu Lani (Kepala TU) ketika memilih Waka */}
                {formData.tujuan_disposisi_role === 'waka' && (
                  <div className="space-y-2 pt-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-zinc-700">
                        Pilih Nama Waka / Kepala TU:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            tujuan_waka_units: ['ALL'],
                            ditujukan_kepada_utama: buildDitujukanUtamaLabel({
                              role: 'waka',
                              wakaUnits: ['ALL'],
                              wakaOptions,
                            }),
                          }));
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                          formData.tujuan_waka_units.includes('ALL') ||
                          formData.tujuan_waka_units.length === 0
                            ? 'bg-[#CD0B20] text-white border-[#CD0B20]'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:border-[#CD0B20]'
                        }`}
                      >
                        Semua Waka
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {wakaOptions.map((waka) => {
                        const isAll =
                          formData.tujuan_waka_units.includes('ALL') ||
                          formData.tujuan_waka_units.length === 0;
                        const active = !isAll && formData.tujuan_waka_units.includes(waka.unit);
                        return (
                          <button
                            key={waka.nip || waka.unit}
                            type="button"
                            onClick={() => {
                              setFormData((prev) => {
                                const withoutAll = (prev.tujuan_waka_units || []).filter(
                                  (u) => u !== 'ALL'
                                );
                                const nextUnits = withoutAll.includes(waka.unit)
                                  ? withoutAll.filter((u) => u !== waka.unit)
                                  : [...withoutAll, waka.unit];
                                const normalized = nextUnits.length > 0 ? nextUnits : ['ALL'];
                                return {
                                  ...prev,
                                  tujuan_waka_units: normalized,
                                  ditujukan_kepada_utama: buildDitujukanUtamaLabel({
                                    role: 'waka',
                                    wakaUnits: normalized,
                                    wakaOptions,
                                  }),
                                };
                              });
                            }}
                            className={`px-3 py-2 rounded-xl border text-left transition-all ${
                              active
                                ? 'bg-white border-[#CD0B20] ring-1 ring-[#CD0B20]/30 text-zinc-950'
                                : isAll
                                ? 'bg-white/90 border-red-200/80 text-zinc-800 hover:border-[#CD0B20]'
                                : 'bg-white/75 border-zinc-200 text-zinc-700 hover:border-[#CD0B20]'
                            }`}
                          >
                            <p className="text-xs font-bold text-zinc-900 leading-snug truncate">
                              {waka.nama}
                            </p>
                            <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                              {waka.jabatan}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  Dikirim ke:{' '}
                  <strong className="text-zinc-900">
                    {formData.ditujukan_kepada_utama}
                  </strong>
                </p>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="field-kategori-rekap"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Kategori Rekapitulasi Surat Keluar
                </label>
                <select
                  id="field-kategori-rekap"
                  value={formData.kategori_rekap}
                  onChange={(e) => handleChange('kategori_rekap', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 focus:border-[#CD0B20] bg-white text-zinc-900 outline-none transition-all cursor-pointer"
                >
                  <option value="Surat Tugas">Surat Tugas (Penugasan Guru/Karyawan &amp; SPPD)</option>
                  <option value="Surat Pengantar Lomba/Kegiatan Siswa">Surat Pengantar Lomba/Kegiatan Siswa</option>
                  <option value="Surat Siswa Aktif">Surat Siswa Aktif</option>
                  <option value="Surat Pengganti Kartu Pelajar">Surat Pengganti Kartu Pelajar</option>
                  <option value="Surat Tidak Ada UN / SKHUN">Surat Tidak Ada UN / SKHUN</option>
                  <option value="Surat SKKB Tel-U">Surat SKKB Tel-U</option>
                  <option value="Surat SKKB UTBK">Surat SKKB UTBK</option>
                  <option value="Surat Mahasiswa Observasi">Surat Mahasiswa Observasi</option>
                  <option value="Mahasiswa Penelitian">Mahasiswa Penelitian</option>
                  <option value="Surat Keluar Lainnya">Surat Keluar Lainnya</option>
                </select>
              </div>
            )}

            {/* Asal Surat (khusus Agenda Masuk; pada Surat Keluar manual kolom Ditujukan Kepada dihilangkan) */}
            {isMasuk && (
              <div>
                <label
                  htmlFor="field-pihak-terkait"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  {pihakLabel} <span className="text-[#CD0B20]">*</span>
                </label>
                <input
                  id="field-pihak-terkait"
                  type="text"
                  maxLength={150}
                  value={formData.pihak_terkait}
                  onChange={(e) => handleChange('pihak_terkait', e.target.value)}
                  onBlur={() =>
                    formData.pihak_terkait.trim() &&
                    handleChange('pihak_terkait', formatTitleCase(formData.pihak_terkait))
                  }
                  placeholder={
                    formData.kategori_surat_masuk === 'siswa-alumni'
                      ? 'Contoh: Alicha Asty Asrida · Kelas X PPLG 1'
                      : formData.kategori_surat_masuk === 'mahasiswa'
                      ? 'Contoh: Rizky Pratama · Telkom University · S1 Informatika'
                      : 'Contoh: Dinas Pendidikan Provinsi Jawa Tengah'
                  }
                  className={`w-full px-3.5 py-2.5 text-sm rounded-xl border transition-all outline-none ${
                    errors.pihak_terkait
                      ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                      : 'bg-white border-zinc-200 focus:border-[#CD0B20] text-zinc-900'
                  }`}
                />
                {errors.pihak_terkait && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{errors.pihak_terkait}</p>
                )}
              </div>
            )}

            {/* Perihal */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="field-perihal"
                  className="text-xs font-semibold text-zinc-700"
                >
                  Perihal <span className="text-[#CD0B20]">*</span>
                </label>
                <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                  {formData.perihal.length}/500
                </span>
              </div>
              <textarea
                id="field-perihal"
                rows={3}
                maxLength={500}
                value={formData.perihal}
                onChange={(e) => handleChange('perihal', e.target.value)}
                onBlur={() =>
                  formData.perihal.trim() &&
                  handleChange('perihal', formatTitleCase(formData.perihal))
                }
                placeholder={
                  isMasuk
                    ? 'Tuliskan ringkasan isi surat masuk, mis. Undangan koordinasi LKS'
                    : 'Tuliskan inti keperluan surat, mis. Dispensasi tugas dan pendampingan lomba LKS'
                }
                className={`w-full px-3.5 py-2.5 text-sm rounded-xl border transition-all outline-none resize-none ${
                  errors.perihal
                    ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                    : 'bg-white border-zinc-200 focus:border-[#CD0B20] text-zinc-900'
                }`}
              />
              {errors.perihal && (
                <p className="mt-1 text-xs text-[#CD0B20]">{errors.perihal}</p>
              )}
            </div>

            {/* Detail Judul Surat, Penandatangan (KS / Waka / POH KS) & Daftar Pegawai Maks. 10 Orang (Semua Surat Keluar) */}
            {!isMasuk && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="field-judul-surat"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    Judul Surat di Template Cetak (Bisa Diganti)
                  </label>
                  <input
                    id="field-judul-surat"
                    type="text"
                    maxLength={120}
                    value={formData.judul_surat}
                    onChange={(e) => handleChange('judul_surat', e.target.value)}
                    onBlur={() =>
                      formData.judul_surat.trim() &&
                      handleChange(
                        'judul_surat',
                        normalizeWhitespaceAndPunctuation(formData.judul_surat).toUpperCase()
                      )
                    }
                    placeholder="Contoh: SURAT TUGAS / SURAT REKOMENDASI / SURAT PENGANTAR LOMBA/KEGIATAN SISWA"
                    className="w-full h-10 px-3.5 text-sm font-semibold uppercase tracking-wide rounded-xl border border-zinc-200 focus:border-[#CD0B20] bg-white text-zinc-900 outline-none"
                  />
                </div>

                <DaftarPetugasEditor
                  value={formData.daftar_petugas}
                  onChange={(nextList) =>
                    setFormData((prev) => ({
                      ...prev,
                      daftar_petugas: nextList,
                    }))
                  }
                  pegawaiList={pegawaiList}
                  lockFirstRow={false}
                  max={10}
                  compact
                  label="Daftar Pegawai / Penerima Tugas (Maks. 10 Orang)"
                />

                <div className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-3">
                  <p className="text-xs font-semibold text-zinc-800">
                    Rincian Pelaksanaan Kegiatan (Opsional untuk Cetak Resmi)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label
                          htmlFor="field-waktu-kegiatan"
                          className="block text-[11px] font-semibold text-zinc-600"
                        >
                          Waktu Kegiatan
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const currentStr = String(formData.waktu_kegiatan || '').trim();
                            const timeMatch = currentStr.match(/(\d{1,2}[:.]\d{2})/);
                            const startJam = timeMatch ? timeMatch[1].replace('.', ':') : '08:00';
                            handleChange('waktu_kegiatan', `${startJam} WIB s.d. Selesai`);
                          }}
                          className="text-[11px] font-semibold text-[#CD0B20] hover:underline whitespace-nowrap"
                        >
                          Set s.d. Selesai
                        </button>
                      </div>
                      <input
                        id="field-waktu-kegiatan"
                        type="text"
                        value={formData.waktu_kegiatan}
                        onChange={(e) => handleChange('waktu_kegiatan', e.target.value)}
                        onBlur={() =>
                          formData.waktu_kegiatan.trim() &&
                          handleChange('waktu_kegiatan', formatTimeText(formData.waktu_kegiatan))
                        }
                        placeholder="Contoh: 08:00 WIB s.d. Selesai atau 08:00 - 12:00 WIB"
                        className="w-full h-9 px-3 text-xs rounded-lg border border-zinc-200 focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="field-tempat-kegiatan"
                        className="block text-[11px] font-semibold text-zinc-600 mb-1"
                      >
                        Tempat Kegiatan
                      </label>
                      <input
                        id="field-tempat-kegiatan"
                        type="text"
                        value={formData.tempat_kegiatan}
                        onChange={(e) => handleChange('tempat_kegiatan', e.target.value)}
                        onBlur={() =>
                          formData.tempat_kegiatan.trim() &&
                          handleChange('tempat_kegiatan', formatTitleCase(formData.tempat_kegiatan))
                        }
                        placeholder="Contoh: Ruang D.1.2 SMK Telkom Purwokerto"
                        className="w-full h-9 px-3 text-xs rounded-lg border border-zinc-200 focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>
                </div>

                <PenandatanganFieldset
                  value={{
                    penandatangan_tipe: formData.penandatangan_tipe,
                    jabatan_penandatangan: formData.jabatan_penandatangan,
                    nama_penandatangan: formData.nama_penandatangan,
                    nip_penandatangan: formData.nip_penandatangan,
                    tanggal_surat: formData.tgl_penandatanganan || formData.tgl_surat,
                  }}
                  onChange={(nextSig) =>
                    setFormData((prev) => ({
                      ...prev,
                      penandatangan_tipe: nextSig.penandatangan_tipe,
                      jabatan_penandatangan: nextSig.jabatan_penandatangan,
                      nama_penandatangan: nextSig.nama_penandatangan,
                      nip_penandatangan: nextSig.nip_penandatangan,
                      tgl_penandatanganan: nextSig.tanggal_surat || prev.tgl_surat,
                      tgl_surat: nextSig.tanggal_surat || prev.tgl_surat,
                    }))
                  }
                  pegawaiList={pegawaiList}
                  compact
                />
              </div>
            )}

            {/* Upload Scan / Berkas Surat (PDF atau Foto) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-700 inline-flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                  <span>Lampiran Scan / Berkas Surat (Opsional)</span>
                </label>
                <span className="text-[11px] text-zinc-400">PDF (maks. 600 KB) atau Foto JPG/PNG</span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />

              {formData.berkas_url ? (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 truncate">
                        {formData.berkas_nama || 'Scan Surat'}
                      </p>
                      <p className="text-[11px] text-emerald-700">
                        Siap disimpan ·{' '}
                        {String(formData.berkas_tipe || '').includes('pdf') ? 'Dokumen PDF' : 'Gambar Terkompresi'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2.5 py-1 text-[11px] font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors"
                    >
                      Ganti
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveFile}
                      aria-label="Hapus lampiran scan"
                      className="w-7 h-7 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={fileProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-4 py-3 rounded-xl border border-dashed border-zinc-300 bg-[#FAFAFB] hover:border-[#CD0B20] hover:bg-red-50/30 transition-colors flex items-center justify-center gap-2 text-xs font-medium text-zinc-600 disabled:opacity-60"
                >
                  {fileProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" aria-hidden="true" />
                      <span>Memproses berkas scan...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                      <span>Pilih File Scan Surat (PDF / Foto)</span>
                    </>
                  )}
                </button>
              )}

              {fileError && <p className="text-xs text-[#CD0B20]">{fileError}</p>}
            </div>

            {/* Footer Action Bar */}
            <div className="pt-4 border-t border-zinc-100 flex items-center justify-between gap-4">
              <span className="hidden sm:inline text-[11px] text-zinc-400">
                Tekan <kbd className="font-mono px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600">Esc</kbd> untuk menutup
              </span>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="px-4 py-2.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-sm transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>
                      {isEditMode
                        ? 'Simpan Perubahan'
                        : isMasuk
                        ? 'Simpan Agenda Masuk'
                        : 'Simpan Agenda Keluar'}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
