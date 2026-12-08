import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  Link2,
  Loader2,
  Paperclip,
  RotateCcw,
  Send,
  Settings2,
  Upload,
  X,
} from 'lucide-react';
import { getSchemasByKategori } from '../data/layananSuratSchemas';
import { generateAutoNomorSuratTamu } from '../firebase';
import { downloadTemplateSuratDoc } from '../utils/exportAndPrint';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_INLINE_DATAURL_LENGTH = 850000; // Aman di bawah batas Firestore 900.000 char
const TEMPLATE_STORAGE_KEY = 'smktelkom_template_surat_v1';

function readStoredTemplates() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStoredTemplates(map) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn('Gagal menyimpan slot template surat ke localStorage:', err);
  }
}

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        resolve(compressed);
      };
      img.onerror = () => reject(new Error('Gagal memproses gambar.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal membaca gambar.'));
    reader.readAsDataURL(file);
  });
}

export default function DynamicLayananForm({
  kategori,
  onSubmitTicket,
  defaultValues = null,
}) {
  const schemas = useMemo(() => getSchemasByKategori(kategori), [kategori]);
  const [selectedSchemaId, setSelectedSchemaId] = useState(null);
  const [values, setValues] = useState({});
  const [autoNomorSurat, setAutoNomorSurat] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null); // { name, type, size, dataUrl }
  const [templateLinkSubmission, setTemplateLinkSubmission] = useState('');
  const [fileError, setFileError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Slot Upload / Link File Template per jenis surat (karena file template dari guru menyusul)
  const [customTemplates, setCustomTemplates] = useState(() => readStoredTemplates());
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [draftTemplateUrl, setDraftTemplateUrl] = useState('');
  const [templateNotice, setTemplateNotice] = useState('');

  useEffect(() => {
    setCustomTemplates(readStoredTemplates());
  }, []);

  const selectedSchema = useMemo(
    () => schemas.find((s) => s.id === selectedSchemaId) || null,
    [schemas, selectedSchemaId]
  );

  const handleSelectSchema = (schema) => {
    setSelectedSchemaId(schema.id);
    if (defaultValues && schema.kategori === 'guru') {
      const prefilled = {};
      schema.fields.forEach((f) => {
        if (defaultValues[f.name]) {
          prefilled[f.name] = defaultValues[f.name];
        }
      });
      if (!prefilled.waktu_kegiatan && schema.id === 'guru-surat-tugas') {
        prefilled.waktu_kegiatan = 'Pukul 08.00 WIB s.d selesai';
      }
      setValues(prefilled);
    } else {
      setValues({});
    }
    setAutoNomorSurat(
      generateAutoNomorSuratTamu({
        unitTujuan: schema.unit_tujuan || 'Umum/UM',
        kategori: schema.id === 'guru-surat-tugas' ? 'guru-surat-tugas' : schema.kategori,
        kodeRingkas: schema.kodeRingkas || 'INST',
      })
    );
    setUploadedFile(null);
    setTemplateLinkSubmission('');
    setFileError('');
    setFormError('');
    setTemplateNotice('');
  };

  const handleBackToGrid = () => {
    setSelectedSchemaId(null);
    setValues({});
    setAutoNomorSurat('');
    setUploadedFile(null);
    setTemplateLinkSubmission('');
    setFileError('');
    setFormError('');
    setEditingTemplateId(null);
    setTemplateNotice('');
  };

  const handleFieldChange = (name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (formError) setFormError('');
  };

  const handleDownloadTemplate = (schema, e) => {
    if (e) e.stopPropagation();
    const custom = customTemplates[schema.id] || null;
    downloadTemplateSuratDoc(schema, custom);
    setTemplateNotice(
      custom?.fileName
        ? `Mengunduh file template tersimpan: ${custom.fileName}`
        : `Template resmi "${schema.title}" (.doc) berhasil diunduh untuk dicek terlebih dahulu.`
    );
  };

  const handleSaveCustomTemplateLink = (schemaId) => {
    const cleanUrl = String(draftTemplateUrl || '').trim();
    const current = customTemplates[schemaId] || {};
    const nextMap = {
      ...customTemplates,
      [schemaId]: {
        ...current,
        linkUrl: cleanUrl || null,
        updatedAt: new Date().toISOString(),
      },
    };
    setCustomTemplates(nextMap);
    writeStoredTemplates(nextMap);
    setEditingTemplateId(null);
    setTemplateNotice('Slot link template surat berhasil disimpan.');
  };

  const handleUploadCustomTemplateFile = async (schemaId, event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setTemplateNotice('Ukuran file template maksimal 2 MB (atau gunakan slot link Google Drive/Docs).');
      event.target.value = '';
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const current = customTemplates[schemaId] || {};
      const nextMap = {
        ...customTemplates,
        [schemaId]: {
          ...current,
          fileName: file.name.slice(0, 120),
          fileType: file.type || 'application/octet-stream',
          fileDataUrl: dataUrl.length <= MAX_INLINE_DATAURL_LENGTH ? dataUrl : null,
          updatedAt: new Date().toISOString(),
        },
      };
      setCustomTemplates(nextMap);
      writeStoredTemplates(nextMap);
      setTemplateNotice(`File template "${file.name}" berhasil dipasang pada jenis surat ini.`);
    } catch {
      setTemplateNotice('Gagal membaca file template.');
    } finally {
      event.target.value = '';
    }
  };

  const handleClearCustomTemplate = (schemaId) => {
    const nextMap = { ...customTemplates };
    delete nextMap[schemaId];
    setCustomTemplates(nextMap);
    writeStoredTemplates(nextMap);
    setDraftTemplateUrl('');
    setTemplateNotice('Slot template dikembalikan ke template standar SMK Telkom Purwokerto.');
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    setFileError('');
    if (!file) return;

    if (file.size > MAX_UPLOAD_BYTES) {
      setFileError('Ukuran berkas melebihi batas maksimal 10 MB.');
      event.target.value = '';
      return;
    }

    try {
      let dataUrl = null;
      if (file.type.startsWith('image/')) {
        const rawUrl = await readFileAsDataUrl(file);
        if (rawUrl.length <= MAX_INLINE_DATAURL_LENGTH) {
          dataUrl = rawUrl;
        } else {
          const compressed = await compressImageToDataUrl(file);
          if (compressed.length <= MAX_INLINE_DATAURL_LENGTH) {
            dataUrl = compressed;
          }
        }
      } else {
        const rawUrl = await readFileAsDataUrl(file);
        if (rawUrl.length <= MAX_INLINE_DATAURL_LENGTH) {
          dataUrl = rawUrl;
        }
      }

      setUploadedFile({
        name: file.name.slice(0, 180),
        type: (file.type || 'application/octet-stream').slice(0, 80),
        size: file.size,
        dataUrl,
      });
      if (formError) setFormError('');
    } catch (err) {
      console.error('Gagal membaca berkas unggahan:', err);
      setFileError('Gagal membaca berkas. Pastikan file tidak rusak dan coba lagi.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSchema) return;
    setFormError('');

    // Validasi setiap field wajib sesuai skema
    for (const field of selectedSchema.fields) {
      if (field.type === 'file') {
        if (field.required && !uploadedFile) {
          setFormError(`Kolom "${field.label}" wajib diunggah.`);
          return;
        }
      } else if (field.required) {
        const val = String(values[field.name] || '').trim();
        if (!val) {
          setFormError(`Kolom "${field.label}" wajib diisi.`);
          return;
        }
      }
    }

    const nama = String(values.nama || '').trim();
    if (nama.length < 2) {
      setFormError('Nama lengkap minimal 2 karakter.');
      return;
    }

    // Susun detail isian terstruktur berurutan
    const detailItems = selectedSchema.fields
      .map((field) => {
        if (field.type === 'file') {
          return uploadedFile
            ? {
                label: field.label,
                value: `${uploadedFile.name} (${formatBytes(uploadedFile.size)})`,
              }
            : null;
        }
        const val = String(values[field.name] || '').trim();
        if (!val) return null;
        return { label: field.label, value: val };
      })
      .filter(Boolean);

    if (templateLinkSubmission.trim()) {
      detailItems.push({
        label: 'Link File Template / Draft Surat',
        value: templateLinkSubmission.trim(),
      });
    }

    // Tentukan instansi / identitas ringkas & kontak
    let instansiLabel = 'SMK Telkom Purwokerto';
    if (selectedSchema.kategori === 'guru') {
      const unitInfo = String(values.jabatan_unit || values.instansi_tujuan || '').trim();
      const nipInfo = String(values.nip || '').trim();
      instansiLabel = unitInfo
        ? `Guru/Pegawai (${nipInfo || '-'}) · ${unitInfo}`
        : `Guru/Pegawai (${nipInfo || '-'}) · SMK Telkom Purwokerto`;
    } else if (selectedSchema.kategori === 'mahasiswa') {
      instansiLabel = String(values.lembaga || values.universitas || 'Perguruan Tinggi').trim();
    } else if (selectedSchema.id === 'surat-alumni') {
      instansiLabel = `Alumni SMK Telkom (${String(values.tahun_lulus || '-').trim()})`;
    } else if (values.kelas) {
      instansiLabel = `Siswa ${String(values.kelas).trim()} · SMK Telkom`;
    } else if (values.tahun_lulus) {
      instansiLabel = `Siswa / Alumni (${String(values.tahun_lulus).trim()}) · SMK Telkom`;
    }

    const rawKontak = String(values.no_hp || '').trim();
    const kontakSafe = rawKontak.length >= 5 ? rawKontak.slice(0, 60) : 'Konfirmasi Loket TU';

    // Ringkasan perihal untuk pratinjau cepat
    const summaryParts = [selectedSchema.title, `a.n. ${nama}`];
    if (values.nip) summaryParts.push(`NIP ${String(values.nip).trim()}`);
    if (values.nama_kegiatan) summaryParts.push(String(values.nama_kegiatan).trim());
    if (values.jenis_izin) summaryParts.push(String(values.jenis_izin).trim());
    if (values.ditujukan_kepada) summaryParts.push(`Kepada: ${String(values.ditujukan_kepada).trim()}`);
    if (values.kelas) summaryParts.push(`Kelas ${String(values.kelas).trim()}`);
    if (values.nis_nisn) summaryParts.push(`NIS/NISN ${String(values.nis_nisn).trim()}`);
    else if (values.nis) summaryParts.push(`NIS ${String(values.nis).trim()}`);
    if (values.nim) summaryParts.push(`NIM ${String(values.nim).trim()}`);
    if (values.keperluan) summaryParts.push(`Keperluan: ${String(values.keperluan).trim()}`);
    if (values.surat_diminta) summaryParts.push(String(values.surat_diminta).trim());
    if (values.permintaan_surat) summaryParts.push(String(values.permintaan_surat).trim());

    const perihal = summaryParts.join(' · ').slice(0, 495);

    const finalAutoNomor =
      String(autoNomorSurat || '').trim() ||
      generateAutoNomorSuratTamu({
        unitTujuan: selectedSchema.unit_tujuan || 'Umum/UM',
        kategori:
          selectedSchema.id === 'guru-surat-tugas' ? 'guru-surat-tugas' : selectedSchema.kategori,
        kodeRingkas: selectedSchema.kodeRingkas || 'INST',
      });

    setSubmitting(true);
    try {
      await onSubmitTicket({
        kategori_pemohon: selectedSchema.kategori,
        kode_formulir: selectedSchema.id,
        kategori_rekap:
          selectedSchema.id === 'guru-surat-tugas'
            ? 'Surat Tugas Karyawan SMK Telkom'
            : 'Surat Umum',
        jenis_layanan: selectedSchema.title.slice(0, 100),
        nama_pengirim: nama.slice(0, 100),
        instansi: instansiLabel.slice(0, 150),
        kontak: kontakSafe,
        unit_tujuan: selectedSchema.unit_tujuan,
        nomor_surat_tamu: finalAutoNomor.slice(0, 120),
        perihal,
        detail_isian: JSON.stringify(detailItems).slice(0, 5950),
        berkas_nama: uploadedFile?.name || null,
        berkas_tipe: uploadedFile?.type || null,
        berkas_url: uploadedFile?.dataUrl || null,
        nama_kegiatan: values.nama_kegiatan ? String(values.nama_kegiatan).trim() : null,
        tgl_pelaksanaan: values.tgl_pelaksanaan ? String(values.tgl_pelaksanaan).trim() : null,
        waktu_kegiatan: values.waktu_kegiatan ? String(values.waktu_kegiatan).trim() : null,
        tempat_kegiatan: values.penyelenggara ? String(values.penyelenggara).trim() : null,
        peserta_tambahan: values.peserta_tambahan ? String(values.peserta_tambahan).trim() : null,
      });
      setSelectedSchemaId(null);
      setValues({});
      setAutoNomorSurat('');
      setUploadedFile(null);
      setTemplateLinkSubmission('');
    } catch (err) {
      console.error('Gagal mengirim formulir layanan:', err);
      setFormError('Terjadi kendala saat mengirim permohonan. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  // ==================== TAMPILAN 1: PILIH KARTU JENIS SURAT ====================
  if (!selectedSchema) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-950">
              {kategori === 'guru'
                ? 'Pilih Jenis Surat Guru & Pegawai'
                : kategori === 'siswa-alumni'
                ? 'Pilih Jenis Surat Siswa & Alumni'
                : 'Pilih Layanan Surat Mahasiswa'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
              Anda dapat mengunduh &amp; mengecek template resmi (.DOC) terlebih dahulu pada setiap jenis surat, atau langsung mengisi formulir.
            </p>
          </div>
          <span className="text-xs font-mono text-zinc-400">
            {schemas.length} formulir &amp; template tersedia
          </span>
        </div>

        {templateNotice && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-2">
            <span className="font-medium">{templateNotice}</span>
            <button
              type="button"
              onClick={() => setTemplateNotice('')}
              className="text-emerald-700 hover:text-emerald-950"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {schemas.map((schema) => {
            const customMeta = customTemplates[schema.id] || null;
            const isManagingThis = editingTemplateId === schema.id;

            return (
              <div
                key={schema.id}
                className="group bg-white rounded-2xl border border-zinc-200/90 hover:border-[#CD0B20] hover:shadow-md p-5 flex flex-col justify-between gap-4 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-red-50 text-[#CD0B20] font-mono text-xs font-bold group-hover:bg-[#CD0B20] group-hover:text-white transition-colors">
                      {schema.kodeRingkas}
                    </span>
                    <span className="text-[11px] font-medium text-zinc-500 bg-zinc-100 px-2.5 py-1 rounded-md">
                      Unit {schema.unit_tujuan.split('/')[0]}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-[15px] font-bold text-zinc-950 group-hover:text-[#CD0B20] transition-colors leading-snug">
                      {schema.title}
                    </h3>
                    <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">
                      {schema.shortDesc}
                    </p>
                  </div>

                  {/* Baris Unduh Template & Slot Upload/Link File Template */}
                  <div className="pt-2 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => handleDownloadTemplate(schema, e)}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-semibold bg-zinc-100 hover:bg-zinc-900 hover:text-white text-zinc-800 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>Download Template (.DOC)</span>
                      </button>

                      {customMeta?.linkUrl && (
                        <a
                          href={customMeta.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span>Buka Link Template</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isManagingThis) {
                            setEditingTemplateId(null);
                          } else {
                            setEditingTemplateId(schema.id);
                            setDraftTemplateUrl(customMeta?.linkUrl || '');
                          }
                        }}
                        title="Atur slot file atau link template khusus untuk jenis surat ini"
                        className="inline-flex items-center gap-1 h-8 px-2 rounded-lg text-[11px] font-medium text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
                      >
                        <Settings2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Slot File/Link</span>
                      </button>
                    </div>

                    {(customMeta?.fileName || customMeta?.linkUrl) && (
                      <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          Template terpasang: {customMeta.fileName || customMeta.linkUrl}
                        </span>
                      </p>
                    )}

                    {isManagingThis && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2.5 text-xs"
                      >
                        <p className="font-semibold text-zinc-800">
                          Slot Upload / Link File Template ({schema.kodeRingkas})
                        </p>
                        <div className="space-y-1.5">
                          <label className="block text-[11px] text-zinc-500">
                            1. Tempel Link File Template (Google Drive / Docs / OneDrive):
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="url"
                              value={draftTemplateUrl}
                              onChange={(e) => setDraftTemplateUrl(e.target.value)}
                              placeholder="https://drive.google.com/..."
                              className="flex-1 h-8 px-2.5 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveCustomTemplateLink(schema.id)}
                              className="h-8 px-2.5 text-[11px] font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg shrink-0"
                            >
                              Simpan Link
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-1 border-t border-zinc-200/80">
                          <label className="block text-[11px] text-zinc-500">
                            2. Atau Unggah File Master Template (.DOC / .DOCX / .PDF):
                          </label>
                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-zinc-300 bg-white hover:border-[#CD0B20] text-[11px] font-semibold text-zinc-700 cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-[#CD0B20]" />
                              <span>Pilih File Template</span>
                              <input
                                type="file"
                                accept=".doc,.docx,.pdf,.rtf"
                                onChange={(e) => handleUploadCustomTemplateFile(schema.id, e)}
                                className="sr-only"
                              />
                            </label>
                            {(customMeta?.fileName || customMeta?.linkUrl) && (
                              <button
                                type="button"
                                onClick={() => handleClearCustomTemplate(schema.id)}
                                className="text-[11px] font-semibold text-[#CD0B20] hover:underline"
                              >
                                Reset Default
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectSchema(schema)}
                  className="pt-3 border-t border-zinc-100 flex items-center justify-between text-xs font-semibold text-[#CD0B20] w-full text-left"
                >
                  <span>Isi Formulir Pengajuan</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const currentCustomTemplate = customTemplates[selectedSchema.id] || null;

  // ==================== TAMPILAN 2: FORMULIR DINAMIS TERPILIH ====================
  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden"
    >
      {/* Header Formulir */}
      <div className="px-6 py-4 border-b border-zinc-200 bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <button
            type="button"
            onClick={handleBackToGrid}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-[#CD0B20] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kembali pilih jenis surat</span>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#CD0B20] bg-red-50 border border-red-200 px-2 py-0.5 rounded-md">
              Form {selectedSchema.kodeRingkas}
            </span>
            <h2 className="font-display text-lg font-bold text-zinc-950">
              {selectedSchema.title}
            </h2>
          </div>
          <p className="text-xs text-zinc-500">{selectedSchema.shortDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={(e) => handleDownloadTemplate(selectedSchema, e)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white transition-colors"
          >
            <FileDown className="w-3.5 h-3.5 shrink-0" />
            <span>Download Template Surat (.DOC)</span>
          </button>

          {currentCustomTemplate?.linkUrl && (
            <a
              href={currentCustomTemplate.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>Buka Link Template</span>
            </a>
          )}

          <span className="text-xs font-medium text-zinc-600 bg-white border border-zinc-200 px-3 py-1.5 rounded-lg whitespace-nowrap">
            Unit Tujuan: <strong className="text-zinc-900">{selectedSchema.unit_tujuan}</strong>
          </span>
        </div>
      </div>

      {/* Banner Download Template & Slot Upload/Link File Template */}
      <div className="px-6 py-3.5 bg-zinc-50/90 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 text-zinc-700">
          <FileText className="w-4 h-4 text-[#CD0B20] shrink-0" />
          <span>
            Unduh <strong>Template Resmi ({selectedSchema.kodeRingkas})</strong> untuk dicek terlebih dahulu. Jika file template resmi terbaru sudah tersedia, Anda juga dapat mengunggah atau menautkan link file di bawah.
          </span>
        </div>
        <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-zinc-300 bg-white hover:border-[#CD0B20] text-[11px] font-semibold text-zinc-700 cursor-pointer shrink-0">
          <Upload className="w-3.5 h-3.5 text-[#CD0B20]" />
          <span>
            {currentCustomTemplate?.fileName
              ? `Ganti Master Template (${currentCustomTemplate.fileName})`
              : 'Pasang File Master Template (Menyusul)'}
          </span>
          <input
            type="file"
            accept=".doc,.docx,.pdf,.rtf"
            onChange={(e) => handleUploadCustomTemplateFile(selectedSchema.id, e)}
            className="sr-only"
          />
        </label>
      </div>

      {/* Isi Field Dinamis */}
      <div className="p-6 space-y-5">
        {templateNotice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-2">
            <span>{templateNotice}</span>
            <button type="button" onClick={() => setTemplateNotice('')}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-[#CD0B20] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Baris Penomoran Surat Otomatis Berurutan & Anti-Bentrok */}
          <div className="sm:col-span-2 p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <label
                  htmlFor={`dyn-${selectedSchema.id}-auto-nomor`}
                  className="text-xs font-bold text-zinc-900"
                >
                  Nomor Surat / Nomor Registrasi Otomatis (Berurutan &amp; Anti-Bentrok)
                </label>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                  Otomatis Urut
                </span>
              </div>
              <p className="text-[11px] text-emerald-800">
                Nomor surat dihitung berurutan dari arsip terakhir agar tidak pernah bentrok dengan surat lain.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                id={`dyn-${selectedSchema.id}-auto-nomor`}
                type="text"
                value={autoNomorSurat}
                onChange={(e) => setAutoNomorSurat(e.target.value)}
                className="w-full sm:w-72 h-9 px-3 text-xs font-mono font-bold bg-white border border-emerald-300 rounded-lg focus:border-[#CD0B20] outline-none text-zinc-900"
              />
              <button
                type="button"
                onClick={() =>
                  setAutoNomorSurat(
                    generateAutoNomorSuratTamu({
                      unitTujuan: selectedSchema.unit_tujuan || 'Umum/UM',
                      kategori:
                        selectedSchema.id === 'guru-surat-tugas'
                          ? 'guru-surat-tugas'
                          : selectedSchema.kategori,
                      kodeRingkas: selectedSchema.kodeRingkas || 'INST',
                    })
                  )
                }
                title="Generate ulang nomor urut berikutnya"
                className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-semibold text-zinc-700 bg-white hover:bg-zinc-100 border border-emerald-300 rounded-lg transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
                <span>Urutkan</span>
              </button>
            </div>
          </div>

          {selectedSchema.fields.map((field) => {
            const inputId = `dyn-${selectedSchema.id}-${field.name}`;
            const colClass = field.fullWidth ? 'sm:col-span-2' : '';

            if (field.type === 'radio') {
              return (
                <fieldset key={field.name} className={`${colClass} space-y-2`}>
                  <legend className="text-xs font-semibold text-zinc-800">
                    {field.label}{' '}
                    {field.required && <span className="text-[#CD0B20]">*</span>}
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {field.options.map((option) => {
                      const isChecked = values[field.name] === option;
                      return (
                        <label
                          key={option}
                          className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs sm:text-[13px] cursor-pointer transition-all ${
                            isChecked
                              ? 'bg-red-50/70 border-[#CD0B20] text-zinc-950 font-semibold ring-1 ring-[#CD0B20]/20'
                              : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={inputId}
                            value={option}
                            checked={isChecked}
                            onChange={() => handleFieldChange(field.name, option)}
                            className="mt-0.5 accent-[#CD0B20] shrink-0"
                          />
                          <span className="leading-snug">{option}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              );
            }

            if (field.type === 'textarea') {
              return (
                <div key={field.name} className={colClass}>
                  <label
                    htmlFor={inputId}
                    className="block text-xs font-semibold text-zinc-800 mb-1.5"
                  >
                    {field.label}{' '}
                    {field.required && <span className="text-[#CD0B20]">*</span>}
                  </label>
                  <textarea
                    id={inputId}
                    rows={3}
                    value={values[field.name] || ''}
                    onChange={(e) => handleFieldChange(field.name, e.target.value)}
                    placeholder={field.placeholder || ''}
                    className="w-full p-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none resize-y"
                  />
                  {field.helper && (
                    <p className="text-[11px] text-zinc-400 mt-1">{field.helper}</p>
                  )}
                </div>
              );
            }

            if (field.type === 'file') {
              return (
                <div key={field.name} className={colClass}>
                  <label
                    htmlFor={inputId}
                    className="block text-xs font-semibold text-zinc-800 mb-1.5"
                  >
                    {field.label}{' '}
                    {field.required && <span className="text-[#CD0B20]">*</span>}
                  </label>

                  {uploadedFile ? (
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Paperclip className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-zinc-900 truncate">
                            {uploadedFile.name}
                          </p>
                          <p className="text-[11px] text-emerald-700 font-mono">
                            {formatBytes(uploadedFile.size)} · Siap dikirim
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUploadedFile(null)}
                        aria-label="Hapus file"
                        className="w-8 h-8 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-white inline-flex items-center justify-center shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label
                      htmlFor={inputId}
                      className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed border-zinc-300 hover:border-[#CD0B20] hover:bg-red-50/30 cursor-pointer transition-colors text-center"
                    >
                      <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-600 flex items-center justify-center">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-semibold text-zinc-800">
                          Klik untuk unggah dokumen / file template yang sudah diisi
                        </p>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          {field.helper || 'PDF, DOC/DOCX, JPG, PNG — Maksimal 10 MB'}
                        </p>
                      </div>
                      <input
                        id={inputId}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                    </label>
                  )}

                  {fileError && (
                    <p className="text-xs text-[#CD0B20] mt-1.5 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fileError}</span>
                    </p>
                  )}
                </div>
              );
            }

            return (
              <div key={field.name} className={colClass}>
                <label
                  htmlFor={inputId}
                  className="block text-xs font-semibold text-zinc-800 mb-1.5"
                >
                  {field.label}{' '}
                  {field.required && <span className="text-[#CD0B20]">*</span>}
                </label>
                <input
                  id={inputId}
                  type={field.type || 'text'}
                  value={values[field.name] || ''}
                  onChange={(e) => handleFieldChange(field.name, e.target.value)}
                  placeholder={field.placeholder || ''}
                  className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
                {field.helper && (
                  <p className="text-[11px] text-zinc-400 mt-1">{field.helper}</p>
                )}
              </div>
            );
          })}

          {/* Slot Tambahan: Link File Template / Dokumen Pendukung (Menyusul / Opsional) */}
          <div className="sm:col-span-2 pt-2 border-t border-zinc-100">
            <label
              htmlFor={`dyn-${selectedSchema.id}-link-template`}
              className="block text-xs font-semibold text-zinc-800 mb-1.5 inline-flex items-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5 text-[#CD0B20]" />
              <span>Slot Link File Template / Draf Surat (Google Drive / Docs — Opsional)</span>
            </label>
            <input
              id={`dyn-${selectedSchema.id}-link-template`}
              type="url"
              value={templateLinkSubmission}
              onChange={(e) => setTemplateLinkSubmission(e.target.value)}
              placeholder="Contoh: https://docs.google.com/document/d/... (isi jika melampirkan link file template)"
              className="w-full h-10 px-3 text-sm bg-zinc-50/70 border border-zinc-300 rounded-lg focus:bg-white focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
            />
            <p className="text-[11px] text-zinc-400 mt-1">
              Gunakan slot ini apabila file template surat yang sudah diisi disimpan di Google Drive/Docs atau menyusul.
            </p>
          </div>
        </div>

        {/* Footer Submit */}
        <div className="pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>
              Tanda <strong className="text-[#CD0B20]">*</strong> wajib diisi. Pengajuan guru otomatis masuk ke Dashboard Super Admin &amp; Rekapitulasi.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBackToGrid}
              className="h-10 px-4 text-xs sm:text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Mengirim...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Kirim Permohonan Surat</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
