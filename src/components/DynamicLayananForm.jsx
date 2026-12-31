import { Fragment, useEffect, useMemo, useState } from 'react';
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
  Printer,
  RotateCcw,
  Send,
  Settings2,
  Upload,
  X,
} from 'lucide-react';
import { getSchemasByKategori } from '../seeds/layananSuratSchemas';
import { generateAutoNomorSuratTamu } from '../firebase';
import { buildPegawaiDirectory, buildStudentDirectory, formatStudentNisNisn } from '../utils/directoryAutoFill';
import { autoFormatFieldByName } from '../utils/letterAutoFormat';
import { MAX_SERVER_UPLOAD_BYTES, uploadAttachmentFile } from '../services/apiClient';
import KartuSyaratIjazahPortal from './KartuSyaratIjazahPortal';

const MAX_UPLOAD_BYTES = MAX_SERVER_UPLOAD_BYTES; // 10 MB
const TEMPLATE_STORAGE_KEY = 'smktelkom_template_surat_v1';

const KARTU_IJAZAH_SECTION_META = {
  administrasi: {
    step: '1',
    title: 'Administrasi',
    badge: 'Verifikasi Administrasi',
    desc: 'Syarat penyelesaian administrasi sekolah (Tanggal, Petugas, TTD & Stempel).',
  },
  perpustakaan: {
    step: '2',
    title: 'Perpustakaan',
    badge: 'Bebas Perpustakaan',
    desc: 'Syarat bebas tanggungan peminjaman buku perpustakaan (Tanggal, Petugas, TTD & Stempel).',
  },
  tracer_study: {
    step: '3',
    title: 'Tracer Study',
    badge: 'Mengisi Link',
    desc: 'Syarat pengisian link Tracer Study alumni / lulusan (Tanggal, Petugas, TTD & Stempel).',
  },
};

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

export default function DynamicLayananForm({
  kategori,
  onSubmitTicket,
  onPreviewKartuIjazah = null,
  defaultValues = null,
  guruList = [],
  pegawaiList = [],
  siswaList = [],
  siswaIndividuList = [],
}) {
  const schemas = useMemo(() => getSchemasByKategori(kategori), [kategori]);
  const [quickKelasFilter, setQuickKelasFilter] = useState('');
  const { allStudents, kelasOptions, findStudentByName, findStudentByNisOrNisn } = useMemo(
    () => buildStudentDirectory(siswaIndividuList, siswaList),
    [siswaIndividuList, siswaList]
  );
  const {
    options: pegawaiOptions,
    findPegawaiByNip,
    findPegawaiByName,
  } = useMemo(() => buildPegawaiDirectory(pegawaiList, guruList), [pegawaiList, guruList]);
  const quickFilteredStudents = useMemo(() => {
    const base = quickKelasFilter
      ? allStudents.filter((s) => s.kelas === quickKelasFilter)
      : allStudents;
    return [...base].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }, [allStudents, quickKelasFilter]);

  const applyMatchedStudent = (prev, student) => {
    if (!student) return prev;
    const next = { ...prev, nama: student.nama };
    const idCode = formatStudentNisNisn(student);
    if (idCode) next.nis_nisn = idCode;
    if (student.nis || idCode) next.nis = student.nis || idCode;
    if (student.kelas) {
      next.kelas = student.kelas;
      next.kelas_program = student.program_keahlian
        ? `${student.kelas} / ${student.program_keahlian}`
        : student.kelas;
      next.tingkat_kelas = student.kelas;
    }
    if (student.program_keahlian) next.program_keahlian = student.program_keahlian;
    if (student.no_hp && !String(prev.no_hp || '').trim()) next.no_hp = student.no_hp;
    return next;
  };

  const applyMatchedPegawai = (prev, pegawai) => {
    if (!pegawai) return prev;
    const next = { ...prev, nama: pegawai.nama };
    if (pegawai.nip) next.nip = pegawai.nip;
    if ((pegawai.jabatan || pegawai.unit) && !String(prev.jabatan_unit || '').trim()) {
      next.jabatan_unit = [pegawai.jabatan, pegawai.unit].filter(Boolean).join(' · ');
    }
    if (pegawai.no_hp && !String(prev.no_hp || '').trim()) next.no_hp = pegawai.no_hp;
    return next;
  };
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
    const prefilled = {};
    schema.fields.forEach((f) => {
      if (f.defaultValue !== undefined && f.defaultValue !== null && String(f.defaultValue).trim()) {
        prefilled[f.name] = String(f.defaultValue);
      }
      if (defaultValues && schema.kategori === 'guru' && defaultValues[f.name]) {
        prefilled[f.name] = defaultValues[f.name];
      }
    });
    if (schema.id === 'guru-surat-tugas' && !prefilled.waktu_kegiatan) {
      prefilled.waktu_kegiatan = 'Pukul 08.00 WIB s.d selesai';
    }
    setValues(prefilled);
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
    setValues((prev) => {
      const base = { ...prev, [name]: value };
      const kat = selectedSchema?.kategori || kategori;
      if (kat === 'siswa-alumni') {
        if (name === 'nama') {
          const matched = findStudentByName(value);
          if (matched) return applyMatchedStudent(base, matched);
        } else if (name === 'nis_nisn' || name === 'nis') {
          const matched = findStudentByNisOrNisn(value);
          if (matched) return applyMatchedStudent(base, matched);
        }
      } else if (kat === 'guru') {
        if (name === 'nama') {
          const matched = findPegawaiByName(value);
          if (matched) return applyMatchedPegawai(base, matched);
        } else if (name === 'nip') {
          const matched = findPegawaiByNip(value);
          if (matched) return applyMatchedPegawai(base, matched);
        }
      }
      return base;
    });
    if (formError) setFormError('');
  };

  const handleFieldBlur = (field) => {
    setValues((prev) => {
      const current = prev[field.name];
      if (current === undefined || current === null || !String(current).trim()) return prev;
      const kat = selectedSchema?.kategori || kategori;
      if (kat === 'siswa-alumni') {
        if (field.name === 'nama') {
          const matched = findStudentByName(current);
          if (matched) return applyMatchedStudent(prev, matched);
        } else if (field.name === 'nis_nisn' || field.name === 'nis') {
          const matched = findStudentByNisOrNisn(current);
          if (matched) return applyMatchedStudent(prev, matched);
        }
      } else if (kat === 'guru') {
        if (field.name === 'nama') {
          const matched = findPegawaiByName(current);
          if (matched) return applyMatchedPegawai(prev, matched);
        } else if (field.name === 'nip') {
          const matched = findPegawaiByNip(current);
          if (matched) return applyMatchedPegawai(prev, matched);
        }
      }
      const formatted = autoFormatFieldByName(field.name, current, field.type);
      if (formatted === current) return prev;
      return { ...prev, [field.name]: formatted };
    });
  };

  const handleDownloadTemplate = async (schema, e) => {
    if (e) e.stopPropagation();
    const custom = customTemplates[schema.id] || null;
    const { downloadTemplateSuratDoc } = await import('../utils/exportAndPrint');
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
      const uploaded = await uploadAttachmentFile(file);
      const current = customTemplates[schemaId] || {};
      const nextMap = {
        ...customTemplates,
        [schemaId]: {
          ...current,
          fileName: uploaded.name || file.name.slice(0, 120),
          fileType: uploaded.type || file.type || 'application/octet-stream',
          fileDataUrl: uploaded.url,
          updatedAt: new Date().toISOString(),
        },
      };
      setCustomTemplates(nextMap);
      writeStoredTemplates(nextMap);
      setTemplateNotice(`File template "${file.name}" berhasil diunggah ke server untuk jenis surat ini.`);
    } catch (err) {
      setTemplateNotice(err?.message || 'Gagal mengunggah file template.');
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

  const handleFileChange = async (event, field = null) => {
    const file = event.target.files?.[0];
    setFileError('');
    if (!file) return;

    if (field?.imageOnly) {
      const lower = String(file.name || '').toLowerCase();
      const isImg =
        String(file.type || '').startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(lower);
      if (!isImg) {
        setFileError('Kolom ini khusus pas foto. Unggah gambar JPG, JPEG, PNG, atau WEBP.');
        event.target.value = '';
        return;
      }
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setFileError('Ukuran berkas melebihi batas maksimal 10 MB.');
      event.target.value = '';
      return;
    }

    try {
      const uploaded = await uploadAttachmentFile(file);
      setUploadedFile({
        name: uploaded.name || file.name.slice(0, 180),
        type: (uploaded.type || file.type || 'application/octet-stream').slice(0, 80),
        size: uploaded.size || file.size,
        dataUrl: uploaded.url,
      });
      if (formError) setFormError('');
    } catch (err) {
      console.error('Gagal mengunggah berkas:', err);
      setFileError(err?.message || 'Gagal mengunggah berkas ke server. Pastikan format PDF/JPG/PNG/DOCX.');
    } finally {
      event.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSchema) return;
    setFormError('');

    // Auto-rapikan seluruh isian teks sebelum validasi & simpan
    const cleanValues = { ...values };
    for (const field of selectedSchema.fields) {
      if (field.type !== 'file' && cleanValues[field.name] !== undefined) {
        cleanValues[field.name] = autoFormatFieldByName(
          field.name,
          cleanValues[field.name],
          field.type
        );
      }
    }
    setValues(cleanValues);

    // Validasi setiap field wajib sesuai skema
    for (const field of selectedSchema.fields) {
      if (field.type === 'file') {
        if (field.required && !uploadedFile) {
          setFormError(`Kolom "${field.label}" wajib diunggah.`);
          return;
        }
      } else if (field.required) {
        const val = String(cleanValues[field.name] || '').trim();
        if (!val) {
          setFormError(`Kolom "${field.label}" wajib diisi.`);
          return;
        }
      }
    }

    const nama = String(cleanValues.nama || '').trim();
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
        const val = String(cleanValues[field.name] || '').trim();
        if (!val) return null;
        return { key: field.name, label: field.label, value: val };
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
      const unitInfo = String(cleanValues.jabatan_unit || cleanValues.instansi_tujuan || '').trim();
      const nipInfo = String(cleanValues.nip || '').trim();
      instansiLabel = unitInfo
        ? `Guru/Pegawai (${nipInfo || '-'}) · ${unitInfo}`
        : `Guru/Pegawai (${nipInfo || '-'}) · SMK Telkom Purwokerto`;
    } else if (selectedSchema.kategori === 'mahasiswa') {
      instansiLabel = String(cleanValues.lembaga || cleanValues.universitas || 'Perguruan Tinggi').trim();
    } else if (cleanValues.kelas) {
      instansiLabel = `Siswa ${String(cleanValues.kelas).trim()} · SMK Telkom`;
    } else if (cleanValues.kelas_program) {
      instansiLabel = `Siswa ${String(cleanValues.kelas_program).trim()} · SMK Telkom`;
    } else if (cleanValues.tahun_ajaran) {
      instansiLabel = `Lulusan TA ${String(cleanValues.tahun_ajaran).trim()} · SMK Telkom`;
    } else if (cleanValues.tahun_pelajaran) {
      instansiLabel = `Siswa / Lulusan TP ${String(cleanValues.tahun_pelajaran).trim()} · SMK Telkom`;
    } else if (cleanValues.tahun_lulus) {
      instansiLabel = `Siswa / Alumni (${String(cleanValues.tahun_lulus).trim()}) · SMK Telkom`;
    }

    const rawKontak = String(cleanValues.no_hp || '').trim();
    const kontakSafe = rawKontak.length >= 5 ? rawKontak.slice(0, 60) : 'Konfirmasi Loket TU';

    // Ringkasan perihal untuk pratinjau cepat
    const summaryParts = [selectedSchema.title, `a.n. ${nama}`];
    if (cleanValues.nip) summaryParts.push(`NIP ${String(cleanValues.nip).trim()}`);
    if (cleanValues.nama_kegiatan) summaryParts.push(String(cleanValues.nama_kegiatan).trim());
    if (cleanValues.jenis_izin) summaryParts.push(String(cleanValues.jenis_izin).trim());
    if (cleanValues.ditujukan_kepada) summaryParts.push(`Kepada: ${String(cleanValues.ditujukan_kepada).trim()}`);
    if (cleanValues.kelas) summaryParts.push(`Kelas ${String(cleanValues.kelas).trim()}`);
    if (cleanValues.nis_nisn) summaryParts.push(`NIS/NISN ${String(cleanValues.nis_nisn).trim()}`);
    else if (cleanValues.nis) summaryParts.push(`NIS ${String(cleanValues.nis).trim()}`);
    if (cleanValues.nim) summaryParts.push(`NIM ${String(cleanValues.nim).trim()}`);
    if (cleanValues.nim_semester) summaryParts.push(`NIM/Smt ${String(cleanValues.nim_semester).trim()}`);
    if (cleanValues.fakultas_prodi) summaryParts.push(String(cleanValues.fakultas_prodi).trim());
    if (cleanValues.hari_tanggal) summaryParts.push(String(cleanValues.hari_tanggal).trim());
    if (cleanValues.narasumber) summaryParts.push(`Narasumber: ${String(cleanValues.narasumber).trim()}`);
    if (cleanValues.keperluan) summaryParts.push(`Keperluan: ${String(cleanValues.keperluan).trim()}`);
    if (cleanValues.surat_diminta) summaryParts.push(String(cleanValues.surat_diminta).trim());
    if (cleanValues.permintaan_surat) summaryParts.push(String(cleanValues.permintaan_surat).trim());
    if (cleanValues.judul_penelitian) summaryParts.push(`Judul: ${String(cleanValues.judul_penelitian).trim()}`);
    if (cleanValues.jadwal_penelitian) summaryParts.push(`Jadwal: ${String(cleanValues.jadwal_penelitian).trim()}`);
    if (selectedSchema.id === 'kartu-syarat-ijazah') {
      const doneList = [];
      if (String(cleanValues.status_administrasi || '').toLowerCase().startsWith('sudah')) {
        doneList.push('Administrasi ✓');
      }
      if (String(cleanValues.status_perpustakaan || '').toLowerCase().startsWith('sudah')) {
        doneList.push('Perpustakaan ✓');
      }
      if (String(cleanValues.status_tracer_study || '').toLowerCase().startsWith('sudah')) {
        doneList.push('Tracer Study ✓');
      }
      summaryParts.push(
        doneList.length > 0
          ? `Syarat: ${doneList.join(', ')}`
          : 'Syarat: Administrasi, Perpustakaan, Tracer Study'
      );
    }

    const perihal = summaryParts.join(' · ').slice(0, 495);

    const verifikasiKelulusan =
      selectedSchema.id === 'kartu-syarat-ijazah'
        ? {
            administrasi: {
              done: String(cleanValues.status_administrasi || '').toLowerCase().startsWith('sudah'),
              status: String(cleanValues.status_administrasi || '').trim(),
              tanggal: String(cleanValues.tanggal_administrasi || '').trim(),
              petugas: String(cleanValues.petugas_administrasi || '').trim(),
            },
            perpustakaan: {
              done: String(cleanValues.status_perpustakaan || '').toLowerCase().startsWith('sudah'),
              status: String(cleanValues.status_perpustakaan || '').trim(),
              tanggal: String(cleanValues.tanggal_perpustakaan || '').trim(),
              petugas: String(cleanValues.petugas_perpustakaan || '').trim(),
            },
            tracer_study: {
              done: String(cleanValues.status_tracer_study || '').toLowerCase().startsWith('sudah'),
              status: String(cleanValues.status_tracer_study || '').trim(),
              link: String(cleanValues.link_tracer_study || '').trim(),
              tanggal: String(cleanValues.tanggal_tracer_study || '').trim(),
              petugas: String(cleanValues.petugas_tracer_study || '').trim(),
            },
          }
        : undefined;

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
        detail_isian: (() => {
          let serialized = JSON.stringify(detailItems);
          if (serialized.length <= 5950) return serialized;
          const trimmed = detailItems.map((it) => ({
            ...it,
            value: typeof it.value === 'string' && it.value.length > 350 ? `${it.value.slice(0, 347)}...` : it.value,
          }));
          while (trimmed.length > 1 && JSON.stringify(trimmed).length > 5950) {
            trimmed.pop();
          }
          serialized = JSON.stringify(trimmed);
          return serialized.length <= 5950 ? serialized : '[]';
        })(),
        berkas_nama: uploadedFile?.name || null,
        berkas_tipe: uploadedFile?.type || null,
        berkas_url: uploadedFile?.dataUrl || null,
        nama_kegiatan: cleanValues.nama_kegiatan ? String(cleanValues.nama_kegiatan).trim() : null,
        tgl_pelaksanaan: cleanValues.tgl_pelaksanaan ? String(cleanValues.tgl_pelaksanaan).trim() : null,
        waktu_kegiatan: cleanValues.waktu_kegiatan ? String(cleanValues.waktu_kegiatan).trim() : null,
        tempat_kegiatan: cleanValues.penyelenggara ? String(cleanValues.penyelenggara).trim() : null,
        peserta_tambahan: cleanValues.peserta_tambahan ? String(cleanValues.peserta_tambahan).trim() : null,
        ...(verifikasiKelulusan ? { verifikasi_kelulusan: verifikasiKelulusan } : {}),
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
              Klik langsung salah satu layanan di bawah untuk membuka formulir pengajuan.
            </p>
          </div>
          <span className="text-xs font-mono text-zinc-400">
            {schemas.length} layanan tersedia
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {schemas.map((schema) => (
            <button
              key={schema.id}
              type="button"
              onClick={() => handleSelectSchema(schema)}
              className="group w-full text-left cursor-pointer bg-white rounded-2xl border border-zinc-200/95 shadow-[0_2px_10px_-6px_rgba(15,23,42,0.08)] hover:border-[#CD0B20] hover:bg-red-50/20 hover:shadow-[0_12px_26px_-14px_rgba(205,11,32,0.28)] hover:-translate-y-0.5 active:scale-[0.99] p-5 flex flex-col justify-between gap-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CD0B20]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-[#CD0B20] bg-red-50 border border-red-200/80 px-2.5 py-0.5 rounded-lg">
                    {schema.kodeRingkas}
                  </span>
                  <span className="text-[11px] font-medium text-zinc-500 bg-zinc-100/90 px-2.5 py-0.5 rounded-lg">
                    Unit {schema.unit_tujuan.split('/')[0]}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-[15.5px] font-bold text-zinc-950 group-hover:text-[#CD0B20] transition-colors leading-snug">
                    {schema.title}
                  </h3>
                  <p className="text-xs text-zinc-600 mt-1.5 leading-relaxed">
                    {schema.shortDesc}
                  </p>
                  {Array.isArray(schema.highlights) && schema.highlights.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                      {schema.highlights.map((tag) => (
                        <span
                          key={`${schema.id}-hl-${tag}`}
                          className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50/90 border border-red-200/80 text-[10.5px] font-semibold text-[#CD0B20]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between text-xs font-bold text-[#CD0B20] w-full">
                <span>
                  {schema.id === 'kartu-syarat-ijazah'
                    ? 'Login Nama & NISN · Cek Tagihan & Link'
                    : 'Isi Formulir Pengajuan'}
                </span>
                <span className="w-7 h-7 rounded-full bg-red-50 group-hover:bg-[#CD0B20] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const currentCustomTemplate = customTemplates[selectedSchema.id] || null;

  // ==================== TAMPILAN KHUSUS: KARTU SYARAT PENGAMBILAN IJAZAH (LOGIN NAMA + NISN, TANPA NOMOR URUT) ====================
  if (selectedSchema.id === 'kartu-syarat-ijazah') {
    return (
      <KartuSyaratIjazahPortal
        onBack={handleBackToGrid}
        onPreviewKartuIjazah={onPreviewKartuIjazah}
        onSubmitTicket={onSubmitTicket}
        siswaIndividuList={siswaIndividuList}
      />
    );
  }

  // ==================== TAMPILAN 2: FORMULIR DINAMIS TERPILIH ====================
  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden"
    >
      {/* Header Formulir — 2 Tingkat Rapi dengan Tombol Kembali Besar & Mudah Ditekan */}
      <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-zinc-200/90 bg-gradient-to-b from-[#FAFAFB] to-white space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleBackToGrid}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-zinc-300/95 shadow-2xs text-xs sm:text-sm font-bold text-zinc-800 hover:border-[#CD0B20] hover:text-[#CD0B20] hover:bg-red-50/50 active:scale-[0.98] transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Kembali ke Daftar Surat</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {selectedSchema.id === 'kartu-syarat-ijazah' && onPreviewKartuIjazah && (
              <button
                type="button"
                onClick={() =>
                  onPreviewKartuIjazah({
                    kode_formulir: 'kartu-syarat-ijazah',
                    jenis_layanan: selectedSchema.title,
                    nama_pengirim: values.nama || '',
                    ...values,
                  })
                }
                className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs sm:text-sm font-bold text-[#CD0B20] bg-red-50 hover:bg-red-100/80 border border-red-200 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Pratinjau &amp; Cetak Kartu</span>
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs font-medium text-zinc-600 bg-zinc-100/80 border border-zinc-200/90 rounded-xl whitespace-nowrap">
              Unit Tujuan: <strong className="text-zinc-950 font-bold">{selectedSchema.unit_tujuan}</strong>
            </span>
          </div>
        </div>

        <div className="pt-1 border-t border-zinc-100 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs font-bold text-[#CD0B20] bg-red-50 border border-red-200/90 px-2.5 py-1 rounded-lg">
              Form {selectedSchema.kodeRingkas}
            </span>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-zinc-950 tracking-tight">
              {selectedSchema.title}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
            {selectedSchema.shortDesc}
          </p>
        </div>
      </div>

      {/* Isi Field Dinamis */}
      <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
          {/* Penomoran Surat Otomatis — hanya ditampilkan untuk mode Guru/Internal agar formulir Siswa & Tamu tetap bersih dan tidak membingungkan */}
          {selectedSchema.kategori === 'guru' && (
            <div className="sm:col-span-2 p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor={`dyn-${selectedSchema.id}-auto-nomor`}
                    className="text-xs font-bold text-zinc-900"
                  >
                    Nomor Surat Otomatis
                  </label>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                    Otomatis Urut
                  </span>
                </div>
                <p className="text-[11px] text-emerald-800">
                  Nomor dihitung berurutan dari arsip terakhir agar tidak bentrok.
                </p>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto sm:shrink-0">
                <input
                  id={`dyn-${selectedSchema.id}-auto-nomor`}
                  type="text"
                  value={autoNomorSurat}
                  onChange={(e) => setAutoNomorSurat(e.target.value)}
                  className="w-full sm:w-64 h-9 px-3 text-xs font-mono font-bold bg-white border border-emerald-300 rounded-lg focus:border-[#CD0B20] outline-none text-zinc-900"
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
          )}

          {/* Isi Cepat dari Data Siswa (1 Baris Rapi, Tanpa Input Ganda yang Membingungkan) */}
          {selectedSchema.kategori === 'siswa-alumni' && allStudents.length > 0 && (
            <div className="sm:col-span-2 p-4 rounded-xl bg-zinc-50/90 border border-zinc-200/90 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-xs font-bold text-zinc-900">
                  Isi Otomatis dari Data Siswa <span className="font-normal text-zinc-500">(Opsional)</span>
                </p>
                <span className="text-[11px] text-zinc-500">
                  Pilih nama siswa atau langsung ketik manual di bawah
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-4">
                  <select
                    value={quickKelasFilter}
                    onChange={(e) => setQuickKelasFilter(e.target.value)}
                    aria-label="Filter kelas siswa"
                    className="w-full h-10 px-3 text-xs font-medium bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none cursor-pointer"
                  >
                    <option value="">Semua Kelas ({kelasOptions.length})</option>
                    {kelasOptions.map((kls) => (
                      <option key={`dyn-kf-${kls}`} value={kls}>
                        {kls}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-8">
                  <select
                    value=""
                    onChange={(e) => {
                      const picked = allStudents.find((s) => s.id === e.target.value);
                      if (picked) setValues((prev) => applyMatchedStudent(prev, picked));
                    }}
                    aria-label="Pilih siswa untuk auto-isi formulir"
                    className="w-full h-10 px-3 text-xs bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none cursor-pointer"
                  >
                    <option value="">
                      Pilih nama siswa ({quickFilteredStudents.length} terdaftar)...
                    </option>
                    {quickFilteredStudents.map((s) => (
                      <option key={`dyn-sq-${s.id}`} value={s.id}>
                        {s.nama} — {s.kelas} (NIS {formatStudentNisNisn(s) || '-'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Pilih Cepat Guru / Pegawai (Auto Nama & NIP) */}
          {selectedSchema.kategori === 'guru' && pegawaiOptions.length > 0 && (
            <div className="sm:col-span-2 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
              <p className="text-xs font-bold text-zinc-900">
                Pilih Cepat Guru / Pegawai (Auto Nama &amp; NIP)
              </p>
              <select
                value=""
                onChange={(e) => {
                  const picked = pegawaiOptions.find((p) => (p.nip || p.nama) === e.target.value);
                  if (picked) setValues((prev) => applyMatchedPegawai(prev, picked));
                }}
                aria-label="Pilih guru untuk auto-isi nama dan NIP"
                className="w-full h-10 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none cursor-pointer"
              >
                <option value="">+ Pilih guru / pegawai (auto Nama &amp; NIP)...</option>
                {pegawaiOptions.map((p) => (
                  <option key={`dyn-gq-${p.nip || p.nama}`} value={p.nip || p.nama}>
                    {p.nama} {p.nip ? `— NIP ${p.nip}` : ''}
                  </option>
                ))}
              </select>
              <datalist id={`dyn-${selectedSchema.id}-guru-nama`}>
                {pegawaiOptions.map((p) => (
                  <option key={`dyn-gn-${p.nip || p.nama}`} value={p.nama}>
                    {p.nip ? `NIP ${p.nip}` : ''}
                  </option>
                ))}
              </datalist>
              <datalist id={`dyn-${selectedSchema.id}-guru-nip`}>
                {pegawaiOptions
                  .filter((p) => p.nip)
                  .map((p) => (
                    <option key={`dyn-gi-${p.nip}`} value={p.nip}>
                      {p.nama}
                    </option>
                  ))}
              </datalist>
            </div>
          )}

          {selectedSchema.fields.map((field, idx) => {
            const inputId = `dyn-${selectedSchema.id}-${field.name}`;
            const colClass = field.fullWidth ? 'sm:col-span-2' : '';
            const prevSection = idx > 0 ? selectedSchema.fields[idx - 1]?.section : null;
            const sectionMeta =
              field.section && field.section !== prevSection
                ? KARTU_IJAZAH_SECTION_META[field.section] || null
                : null;
            const sectionHeaderEl = sectionMeta ? (
              <div
                key={`sec-${selectedSchema.id}-${field.section}`}
                className="sm:col-span-2 mt-2 pt-4 border-t border-zinc-200/80 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-[#CD0B20] text-white text-xs font-bold inline-flex items-center justify-center shrink-0">
                    {sectionMeta.step}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-zinc-950 leading-tight">
                      {sectionMeta.title}
                    </h3>
                    <p className="text-[11px] text-zinc-500 mt-0.5">{sectionMeta.desc}</p>
                  </div>
                </div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-[11px] font-semibold text-[#CD0B20] whitespace-nowrap">
                  {sectionMeta.badge}
                </span>
              </div>
            ) : null;

            if (field.type === 'radio') {
              return (
                <Fragment key={field.name}>
                  {sectionHeaderEl}
                  <fieldset className={`${colClass} space-y-2`}>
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
                </Fragment>
              );
            }

            if (field.type === 'textarea') {
              return (
                <Fragment key={field.name}>
                  {sectionHeaderEl}
                  <div className={colClass}>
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
                      autoCapitalize="sentences"
                      autoCorrect="on"
                      spellCheck={true}
                      value={values[field.name] || ''}
                      onChange={(e) => handleFieldChange(field.name, e.target.value)}
                      onBlur={() => handleFieldBlur(field)}
                      placeholder={field.placeholder || ''}
                      className="w-full p-3.5 text-sm bg-zinc-50/40 focus:bg-white border border-zinc-200/95 rounded-xl focus:border-[#CD0B20] focus:ring-4 focus:ring-red-500/10 outline-none resize-y transition-all"
                    />
                    {field.helper && (
                      <p className="text-[11px] text-zinc-400 mt-1">{field.helper}</p>
                    )}
                  </div>
                </Fragment>
              );
            }

            if (field.type === 'file') {
              return (
                <Fragment key={field.name}>
                  {sectionHeaderEl}
                  <div className={colClass}>
                    <label
                      htmlFor={inputId}
                      className="block text-xs font-semibold text-zinc-800 mb-1.5"
                    >
                      {field.label}{' '}
                      {field.required && <span className="text-[#CD0B20]">*</span>}
                    </label>

                    {uploadedFile ? (
                      <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {field.imageOnly && uploadedFile.dataUrl ? (
                            <img
                              src={uploadedFile.dataUrl}
                              alt="Pratinjau Pas Foto 4x6"
                              className="w-12 h-16 rounded-lg object-cover border border-emerald-300 bg-white shrink-0 shadow-2xs"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <Paperclip className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-900 truncate">
                              {uploadedFile.name}
                            </p>
                            <p className="text-[11px] text-emerald-700 font-mono">
                              {formatBytes(uploadedFile.size)} ·{' '}
                              {field.imageOnly ? 'Pas foto 4x6 siap dicetak di surat' : 'Siap dikirim'}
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
                            {field.imageOnly
                              ? 'Klik untuk unggah Pas Foto 4x6 (JPG / PNG / WEBP)'
                              : 'Klik untuk unggah dokumen / file template yang sudah diisi'}
                          </p>
                          <p className="text-[11px] text-zinc-500 mt-0.5">
                            {field.helper || 'PDF, DOC/DOCX, JPG, PNG — Maksimal 10 MB'}
                          </p>
                        </div>
                        <input
                          id={inputId}
                          type="file"
                          accept={field.accept || '.pdf,.jpg,.jpeg,.png,.doc,.docx'}
                          onChange={(e) => handleFileChange(e, field)}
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
                </Fragment>
              );
            }

            return (
              <Fragment key={field.name}>
                {sectionHeaderEl}
                <div className={colClass}>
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
                    autoCapitalize={
                      field.type === 'text' || !field.type
                        ? ['nip', 'nis', 'nis_nisn', 'no_hp', 'npsn', 'link_tracer_study'].includes(
                            field.name
                          )
                          ? 'none'
                          : 'words'
                        : undefined
                    }
                    autoCorrect={
                      ['nip', 'nis', 'nis_nisn', 'no_hp', 'npsn', 'link_tracer_study'].includes(
                        field.name
                      )
                        ? 'off'
                        : 'on'
                    }
                    spellCheck={
                      !['nip', 'nis', 'nis_nisn', 'no_hp', 'npsn', 'link_tracer_study'].includes(
                        field.name
                      )
                    }
                    value={values[field.name] || ''}
                    onChange={(e) => handleFieldChange(field.name, e.target.value)}
                    onBlur={() => handleFieldBlur(field)}
                    placeholder={field.placeholder || ''}
                    className="w-full h-11 px-3.5 text-sm bg-zinc-50/40 focus:bg-white border border-zinc-200/95 rounded-xl focus:border-[#CD0B20] focus:ring-4 focus:ring-red-500/10 outline-none transition-all"
                  />
                  {field.helper && (
                    <p className="text-[11px] text-zinc-400 mt-1">{field.helper}</p>
                  )}
                </div>
              </Fragment>
            );
          })}

          {/* Slot Tambahan: Link File Template / Dokumen Pendukung (khusus pengajuan internal guru) */}
          {selectedSchema.kategori === 'guru' && (
            <div className="sm:col-span-2 pt-2 border-t border-zinc-100">
              <label
                htmlFor={`dyn-${selectedSchema.id}-link-template`}
                className="block text-xs font-semibold text-zinc-800 mb-1.5 inline-flex items-center gap-1.5"
              >
                <Link2 className="w-3.5 h-3.5 text-[#CD0B20]" />
                <span>Link File Draf / Dokumen Pendukung (Google Drive / Docs — Opsional)</span>
              </label>
              <input
                id={`dyn-${selectedSchema.id}-link-template`}
                type="url"
                value={templateLinkSubmission}
                onChange={(e) => setTemplateLinkSubmission(e.target.value)}
                placeholder="Contoh: https://docs.google.com/document/d/..."
                className="w-full h-11 px-3.5 text-sm bg-zinc-50/40 focus:bg-white border border-zinc-200/95 rounded-xl focus:border-[#CD0B20] focus:ring-4 focus:ring-red-500/10 outline-none transition-all"
              />
            </div>
          )}
        </div>

        {/* Footer Submit */}
        <div className="pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>
              Tanda <strong className="text-[#CD0B20]">*</strong> wajib diisi. Pengajuan otomatis masuk ke Dashboard Petugas Administrasi &amp; Rekapitulasi.
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleBackToGrid}
              className="h-11 sm:h-10 px-4 text-xs sm:text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 h-11 sm:h-10 px-5 text-xs sm:text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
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
