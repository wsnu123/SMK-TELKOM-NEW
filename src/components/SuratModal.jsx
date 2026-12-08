import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  FileText,
  Loader2,
  Paperclip,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ensureUniqueSequentialSurat,
  generateAutoNomorSurat,
  generateAutoNomorSuratMasuk,
  SIFAT_SURAT_OPTIONS,
  STATUS_KELUAR_OPTIONS,
  STATUS_MASUK_OPTIONS,
  UNIT_OPTIONS,
} from '../firebase';

const getTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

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

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(file);
  });
}

function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1200;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung kompresi gambar.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/jpeg', 0.76);
        if (dataUrl.length > 820000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.56);
        }
        if (dataUrl.length > 880000) {
          reject(new Error('Ukuran foto terlalu besar setelah dikompres. Gunakan foto lebih kecil.'));
          return;
        }
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Berkas gambar tidak dapat dibaca.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });
}

export default function SuratModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  suggestedNoUrut,
  existingList = [],
  isSubmitting,
  mode = 'keluar', // 'keluar' | 'masuk'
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

  const [isManualNumber, setIsManualNumber] = useState(false);
  const [fileProcessing, setFileProcessing] = useState(false);
  const [fileError, setFileError] = useState('');
  const [formData, setFormData] = useState({
    no_urut: '',
    tgl_surat: getTodayString(),
    unit_pengirim: UNIT_OPTIONS[0],
    nomor_surat: '',
    pihak_terkait: '', // ditujukan_kepada (keluar) | asal_surat (masuk)
    ditujukan_kepada_utama: 'Kepala Sekolah & Super Admin',
    kategori_rekap: 'Surat Keluar',
    lampiran: '-',
    perihal: '',
    sifat_surat: 'Biasa',
    status_surat: defaultStatus,
    berkas_nama: null,
    berkas_tipe: null,
    berkas_url: null,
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

      setIsManualNumber(true);
      setFormData({
        no_urut: existingUrut,
        tgl_surat: existingDate,
        unit_pengirim: existingUnit,
        nomor_surat: existingNomor,
        pihak_terkait: isMasuk
          ? initialData.asal_surat || ''
          : initialData.ditujukan_kepada || '',
        ditujukan_kepada_utama:
          initialData.ditujukan_kepada_utama || 'Kepala Sekolah & Super Admin',
        kategori_rekap:
          initialData.kategori_rekap || (isMasuk ? 'Surat Masuk' : 'Surat Keluar'),
        lampiran: initialData.lampiran || '-',
        perihal: initialData.perihal || '',
        sifat_surat: existingSifat,
        status_surat: existingStatus,
        berkas_nama: initialData.berkas_nama || null,
        berkas_tipe: initialData.berkas_tipe || null,
        berkas_url: initialData.berkas_url || null,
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

      setIsManualNumber(false);
      setFormData({
        no_urut: uniquePair.no_urut,
        tgl_surat: today,
        unit_pengirim: resolvedDefaultUnit,
        nomor_surat: uniquePair.nomor_surat,
        pihak_terkait: '',
        ditujukan_kepada_utama: 'Kepala Sekolah & Super Admin',
        kategori_rekap: isMasuk ? 'Surat Masuk' : 'Surat Keluar',
        lampiran: '-',
        perihal: '',
        sifat_surat: 'Biasa',
        status_surat: resolvedStatusOpts[0],
        berkas_nama: null,
        berkas_tipe: null,
        berkas_url: null,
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
    const nomorSurat = formData.nomor_surat.trim();
    const pihak = formData.pihak_terkait.trim();
    const lampiran = formData.lampiran.trim() || '-';
    const perihal = formData.perihal.trim();

    if (!noUrut) {
      nextErrors.no_urut = 'No. Urut wajib diisi.';
    } else if (!/^[A-Za-z0-9.-]+$/.test(noUrut) || noUrut.length > 20) {
      nextErrors.no_urut = 'Hanya huruf, angka, titik, atau strip (maks. 20 karakter).';
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(tglSurat)) {
      nextErrors.tgl_surat = 'Format tanggal harus YYYY-MM-DD.';
    }

    if (!UNIT_OPTIONS.includes(formData.unit_pengirim)) {
      nextErrors.unit_pengirim = isMasuk
        ? 'Pilih unit penerima yang valid.'
        : 'Pilih unit pengirim yang valid.';
    }

    if (nomorSurat.length < 3 || nomorSurat.length > 120) {
      nextErrors.nomor_surat = 'Nomor surat wajib diisi (3–120 karakter).';
    }

    if (pihak.length < 2 || pihak.length > 150) {
      nextErrors.pihak_terkait = isMasuk
        ? 'Asal surat wajib diisi (2–150 karakter).'
        : 'Tujuan surat wajib diisi (2–150 karakter).';
    }

    if (lampiran.length > 100) {
      nextErrors.lampiran = 'Lampiran maksimal 100 karakter.';
    }

    if (perihal.length < 3 || perihal.length > 500) {
      nextErrors.perihal = 'Perihal wajib diisi (3–500 karakter).';
    }

    return nextErrors;
  };

  const handleChange = (field, value) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };

      if (!isManualNumber && (field === 'unit_pengirim' || field === 'tgl_surat')) {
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

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImg = file.type.startsWith('image/');

    if (!isPdf && !isImg) {
      setFileError('Format berkas harus PDF atau gambar (JPG, PNG, WEBP).');
      event.target.value = '';
      return;
    }

    setFileProcessing(true);
    try {
      let dataUrl = '';
      let mimeType = file.type || (isPdf ? 'application/pdf' : 'image/jpeg');

      if (isPdf) {
        if (file.size > 600 * 1024) {
          setFileError('Ukuran file PDF maksimal 600 KB agar dapat tersimpan di database.');
          event.target.value = '';
          return;
        }
        dataUrl = await readFileAsDataUrl(file);
        if (dataUrl.length > 880000) {
          setFileError('File PDF terlalu besar untuk disimpan. Kompres PDF di bawah 600 KB.');
          event.target.value = '';
          return;
        }
      } else {
        dataUrl = await compressImageToDataUrl(file);
        mimeType = 'image/jpeg';
      }

      const safeName = file.name.slice(0, 175);
      setFormData((prev) => ({
        ...prev,
        berkas_nama: safeName,
        berkas_tipe: mimeType,
        berkas_url: dataUrl,
        lampiran: prev.lampiran.trim() === '-' || !prev.lampiran.trim() ? '1 Berkas Scan' : prev.lampiran,
      }));
    } catch (err) {
      setFileError(err?.message || 'Gagal memproses berkas lampiran.');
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
      unit_pengirim: formData.unit_pengirim,
      nomor_surat: uniquePair.nomor_surat,
      lampiran: formData.lampiran.trim() || '-',
      perihal: formData.perihal.trim(),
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
      await onSubmit({
        ...basePayload,
        asal_surat: formData.pihak_terkait.trim(),
        ditujukan_kepada_utama:
          formData.ditujukan_kepada_utama || 'Kepala Sekolah & Super Admin',
        kategori_rekap: 'Surat Masuk',
      });
    } else {
      await onSubmit({
        ...basePayload,
        ditujukan_kepada: formData.pihak_terkait.trim(),
        kategori_rekap: formData.kategori_rekap || 'Surat Keluar',
      });
    }
  };

  const [selectedUnitName, selectedUnitCode] = (formData.unit_pengirim || 'Umum/UM').split('/');
  const pihakLabel = isMasuk ? 'Asal Surat' : 'Ditujukan Kepada';
  const unitLabel = isMasuk ? 'Unit Disposisi / Penerima' : 'Unit Pengirim';
  const modalTitle = isEditMode
    ? isMasuk
      ? 'Edit Agenda Masuk'
      : 'Edit Agenda Keluar'
    : isMasuk
    ? 'Catat Agenda Masuk'
    : 'Catat Agenda Keluar';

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
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-[11px] text-zinc-500 mb-0.5">No. Urut</p>
                  <p className="font-display text-4xl font-extrabold tracking-tight text-white tabular-nums">
                    {formData.no_urut || '001'}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md bg-white/10 text-white tracking-wider">
                  {selectedUnitCode}
                </span>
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
                <span className="text-zinc-500 shrink-0">Tanggal</span>
                <span className="text-zinc-200 font-medium text-right">
                  {formatTanggalPanjang(formData.tgl_surat)}
                </span>
              </div>

              {isMasuk && (
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-zinc-500 shrink-0">Tujuan Utama</span>
                  <span className="text-emerald-400 font-semibold text-right">
                    {formData.ditujukan_kepada_utama || 'Kepala Sekolah & Super Admin'}
                  </span>
                </div>
              )}

              <div className="flex items-baseline justify-between gap-3">
                <span className="text-zinc-500 shrink-0">{unitLabel}</span>
                <span className="text-zinc-200 font-medium text-right">
                  {selectedUnitName}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <span className="text-zinc-500 shrink-0">Sifat / Status</span>
                <span className="text-zinc-200 font-medium text-right truncate">
                  {formData.sifat_surat} · {formData.status_surat}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <span className="text-zinc-500 shrink-0">Lampiran</span>
                <span className="text-zinc-200 font-medium text-right truncate">
                  {formData.lampiran.trim() || '-'}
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

              <div className="pt-2 space-y-1">
                <p className="text-zinc-500">{pihakLabel}</p>
                <p className="text-zinc-200 font-medium leading-snug line-clamp-2">
                  {formData.pihak_terkait.trim() || (
                    <span className="text-zinc-600 font-normal">Belum diisi</span>
                  )}
                </p>
              </div>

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
                  ? 'Lengkapi asal surat, unit penerima, dan perihal surat masuk.'
                  : 'Pilih unit pengirim dan lengkapi detail surat—penomoran terhitung otomatis.'}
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
            {/* Input Nomor Manual (otomatis terbuka bila mode manual / edit) */}
            {isManualNumber && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pb-5 border-b border-zinc-100">
                <div className="sm:col-span-4">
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

                <div className="sm:col-span-8">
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
                        : 'SMKTEL.001/SIS/DOY/KS.00/12/2026'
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
              </div>
            )}

            {/* Pemilih Unit Kerja (7 Unit Resmi) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-700">
                  {unitLabel} <span className="text-[#CD0B20]">*</span>
                </label>
                <span className="text-[11px] text-zinc-400">
                  Pilih unit terkait surat
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label={`Pilih ${unitLabel}`}
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                {UNIT_OPTIONS.map((unit) => {
                  const [name, code] = unit.split('/');
                  const isSelected = formData.unit_pengirim === unit;
                  return (
                    <button
                      key={unit}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleChange('unit_pengirim', unit)}
                      className={`px-3 py-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-red-50 text-[#CD0B20] border-red-200 font-semibold'
                          : 'bg-[#F7F7F8] text-zinc-700 border-transparent hover:bg-zinc-200/70'
                      }`}
                    >
                      <span className="text-xs truncate">{name}</span>
                      <span
                        className={`font-mono text-[10px] font-semibold shrink-0 ${
                          isSelected ? 'text-[#CD0B20]' : 'text-zinc-400'
                        }`}
                      >
                        {code}
                      </span>
                    </button>
                  );
                })}
              </div>
              {errors.unit_pengirim && (
                <p className="text-xs text-[#CD0B20]">{errors.unit_pengirim}</p>
              )}
            </div>

            {/* Tanggal Surat & Lampiran */}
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
                  htmlFor="field-lampiran"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Lampiran
                </label>
                <input
                  id="field-lampiran"
                  type="text"
                  maxLength={100}
                  value={formData.lampiran}
                  onChange={(e) => handleChange('lampiran', e.target.value)}
                  placeholder="- atau 1 Berkas"
                  className={`w-full px-3.5 py-2.5 text-sm rounded-xl border transition-all outline-none ${
                    errors.lampiran
                      ? 'bg-red-50/40 border-[#CD0B20] text-zinc-900'
                      : 'bg-white border-zinc-200 focus:border-[#CD0B20] text-zinc-900'
                  }`}
                />
                {errors.lampiran && (
                  <p className="mt-1 text-xs text-[#CD0B20]">{errors.lampiran}</p>
                )}
              </div>
            </div>

            {/* Sifat Surat & Status Surat */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

              <div>
                <label
                  htmlFor="field-status-surat"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Status Surat
                </label>
                <select
                  id="field-status-surat"
                  value={formData.status_surat}
                  onChange={(e) => handleChange('status_surat', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 focus:border-[#CD0B20] bg-white text-zinc-900 outline-none transition-all cursor-pointer"
                >
                  {statusOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tujuan Utama Surat Masuk (Wajib Jelas Ditujukan kepada Kepala Sekolah & Super Admin) */}
            {isMasuk ? (
              <div className="p-3.5 rounded-xl bg-red-50/60 border border-red-200/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="field-ditujukan-utama"
                    className="block text-xs font-bold text-[#CD0B20]"
                  >
                    Tujuan Surat Masuk (Penerima Utama) <span className="text-[#CD0B20]">*</span>
                  </label>
                  <span className="text-[11px] font-semibold text-[#CD0B20] bg-white px-2 py-0.5 rounded-md border border-red-200">
                    Alur Resmi Pimpinan
                  </span>
                </div>
                <select
                  id="field-ditujukan-utama"
                  value={formData.ditujukan_kepada_utama}
                  onChange={(e) => handleChange('ditujukan_kepada_utama', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl border border-red-200 focus:border-[#CD0B20] bg-white text-zinc-900 outline-none transition-all cursor-pointer"
                >
                  <option value="Kepala Sekolah & Super Admin">
                    Kepala Sekolah &amp; Super Admin (Aris Puji Santoso, S.Kom., M.M &amp; Admin TU)
                  </option>
                  <option value="Kepala Sekolah SMK Telkom Purwokerto & Super Admin">
                    Kepala Sekolah SMK Telkom Purwokerto &amp; Super Admin
                  </option>
                  <option value="Super Admin & Kepala Tata Usaha">
                    Super Admin &amp; Kepala Tata Usaha (Diteruskan ke Kepala Sekolah)
                  </option>
                </select>
                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  Seluruh surat masuk secara otomatis ditujukan kepada <strong>Kepala Sekolah</strong> dan <strong>Super Admin</strong> untuk verifikasi serta disposisi ke unit kerja.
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
                  <option value="Surat Keluar">Surat Keluar (Dinas / Instansi)</option>
                  <option value="Surat Tugas Karyawan SMK Telkom">
                    Surat Tugas Karyawan SMK Telkom (Format Tabel Petugas &amp; SPPD)
                  </option>
                  <option value="Surat Umum">
                    Surat Umum (Surat Keterangan / Rekomendasi / Undangan / Izin)
                  </option>
                </select>
              </div>
            )}

            {/* Asal Surat (Agenda Masuk) / Ditujukan Kepada (Agenda Keluar) */}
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
                placeholder={
                  isMasuk
                    ? 'Contoh: Dinas Pendidikan Provinsi Jawa Tengah'
                    : 'Contoh: Kepala SMP Telkom Purwokerto'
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
