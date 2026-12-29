import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { INITIAL_SISWA_INDIVIDU } from '../seeds/siswaIndividuSeed';
import { compareKelasNames } from '../utils/directoryAutoFill';
import {
  downloadTagihanTemplateCsv,
  parseTagihanUploadText,
} from '../utils/tagihanImportParser';
import {
  extractTagihanFromMedia,
  uploadAttachmentFile,
} from '../services/apiClient';

const ALL_TAGIHAN_ACCEPT =
  '.png,.jpg,.jpeg,.webp,.pdf,.xls,.xlsx,.doc,.docx,.csv,.tsv,.txt,image/png,image/jpeg,image/webp,application/pdf';

function formatFileSizeShort(bytes) {
  const n = Number(bytes || 0);
  if (!n || Number.isNaN(n)) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function isImageFileMeta(name = '', mime = '') {
  const m = String(mime || '').toLowerCase();
  const n = String(name || '').toLowerCase();
  return m.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(n);
}

function isPdfFileMeta(name = '', mime = '') {
  const m = String(mime || '').toLowerCase();
  const n = String(name || '').toLowerCase();
  return m === 'application/pdf' || /\.pdf$/i.test(n);
}

function isTextTableFileMeta(name = '') {
  return /\.(csv|tsv|txt)$/i.test(String(name || '').toLowerCase());
}

function fileToBase64Pure(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

function normalizeIdKey(raw) {
  return String(raw || '')
    .trim()
    .replace(/[^0-9a-zA-Z]/g, '')
    .toLowerCase();
}

function getTracerConfigRecord(list) {
  const found = (list || []).find(
    (r) => String(r?.id || '') === 'settings-tracer-study' || r?.record_type === 'config'
  );
  return {
    id: 'settings-tracer-study',
    record_type: 'config',
    tracer_study_url: String(found?.tracer_study_url || '').trim(),
    tracer_study_label:
      String(found?.tracer_study_label || '').trim() ||
      'Formulir Tracer Study Lulusan SMK Telkom Purwokerto',
    tracer_study_catatan:
      String(found?.tracer_study_catatan || '').trim() ||
      'Wajib mengisi link Tracer Study sebelum pengambilan ijazah / dokumen kelulusan di Tata Usaha.',
    tahun_lulus_aktif: String(found?.tahun_lulus_aktif || '2026').trim(),
  };
}

export default function KelolaSyaratKelulusanPanel({
  syaratKelulusanList = [],
  siswaIndividuList = [],
  pegawaiList = [],
  canCrud = true,
  mode = 'full', // 'full' | 'perpustakaan'
  currentUser = null,
  onSaveSyaratRecord,
  onDeleteSyaratRecord = null,
  onBulkUploadSyaratRecords = null,
  onPreviewAttachment = null,
  onPrintKartu = null,
}) {
  const isPerpusOnly = mode === 'perpustakaan';
  const defaultPetugasName =
    String(currentUser?.nama || '').trim() ||
    (isPerpusOnly ? 'Nugrahani Puspita Sari, S.IPust' : '');

  const tracerConfig = useMemo(
    () => getTracerConfigRecord(syaratKelulusanList),
    [syaratKelulusanList]
  );

  const [tracerUrl, setTracerUrl] = useState(tracerConfig.tracer_study_url);
  const [tracerCatatan, setTracerCatatan] = useState(tracerConfig.tracer_study_catatan);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSavedNotice, setConfigSavedNotice] = useState(false);

  useEffect(() => {
    setTracerUrl(tracerConfig.tracer_study_url);
    setTracerCatatan(tracerConfig.tracer_study_catatan);
  }, [tracerConfig.tracer_study_url, tracerConfig.tracer_study_catatan]);

  const [searchQuery, setSearchQuery] = useState('');
  const [kelasFilter, setKelasFilter] = useState('XII_ONLY');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [pageSize, setPageSize] = useState(30);

  // Modal edit / tambah siswa-alumni
  const [editingRow, setEditingRow] = useState(null);
  const [savingRow, setSavingRow] = useState(false);
  const [editRowError, setEditRowError] = useState('');

  // Modal upload data tagihan (Tab 1: Semua Format PNG/JPG/PDF/Excel/Word/CSV, Tab 2: Import Tabel Massal)
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadModalTab, setUploadModalTab] = useState('berkas'); // 'berkas' | 'tabel'
  const [uploadScope, setUploadScope] = useState(isPerpusOnly ? 'perpustakaan' : 'administrasi');
  const [uploadRawText, setUploadRawText] = useState('');
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadingBatch, setUploadingBatch] = useState(false);
  const [uploadErrorMsg, setUploadErrorMsg] = useState('');
  const [uploadSuccessBanner, setUploadSuccessBanner] = useState('');
  const fileInputRef = useRef(null);

  // State khusus Tab Upload File / Foto (PNG, JPG, PDF, Excel, Word, CSV)
  const [pickedFile, setPickedFile] = useState(null);
  const [pickedPreviewUrl, setPickedPreviewUrl] = useState('');
  const [pickedTitle, setPickedTitle] = useState('');
  const [pickedNotes, setPickedNotes] = useState('');
  const [uploadingDocFile, setUploadingDocFile] = useState(false);
  const [extractingAi, setExtractingAi] = useState(false);
  const [deletingFileId, setDeletingFileId] = useState(null);
  const [uploadingRowAttach, setUploadingRowAttach] = useState(''); // '' | 'admin' | 'perpus'
  const docFileInputRef = useRef(null);

  useEffect(() => {
    if (!pickedFile || !isImageFileMeta(pickedFile.name, pickedFile.type)) {
      setPickedPreviewUrl('');
      return undefined;
    }
    const objUrl = URL.createObjectURL(pickedFile);
    setPickedPreviewUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [pickedFile]);

  const uploadedTagihanFiles = useMemo(() => {
    return (syaratKelulusanList || [])
      .filter((r) => {
        if (!r || r.record_type !== 'file_tagihan') return false;
        if (isPerpusOnly && String(r.kategori || '') !== 'perpustakaan') return false;
        return Boolean(r.file_url);
      })
      .sort((a, b) =>
        String(b.uploaded_at || b.updated_at || '').localeCompare(
          String(a.uploaded_at || a.updated_at || '')
        )
      );
  }, [syaratKelulusanList, isPerpusOnly]);

  useEffect(() => {
    if (isPerpusOnly) {
      setUploadScope('perpustakaan');
    }
  }, [isPerpusOnly]);

  const mergedStudents = useMemo(() => {
    const baseStudents =
      Array.isArray(siswaIndividuList) && siswaIndividuList.length > 0
        ? siswaIndividuList
        : INITIAL_SISWA_INDIVIDU;

    const syaratByNis = new Map();
    const syaratByNisn = new Map();
    const syaratById = new Map();
    const customRecords = [];

    for (const r of syaratKelulusanList || []) {
      if (
        !r ||
        r.id === 'settings-tracer-study' ||
        r.record_type === 'config' ||
        r.record_type === 'file_tagihan'
      ) {
        continue;
      }
      if (r.id) syaratById.set(String(r.id), r);
      const kNis = normalizeIdKey(r.nis);
      const kNisn = normalizeIdKey(r.nisn);
      if (kNis) syaratByNis.set(kNis, r);
      if (kNisn) syaratByNisn.set(kNisn, r);
      customRecords.push(r);
    }

    const usedSyaratIds = new Set();
    const rows = baseStudents.map((s) => {
      const kNis = normalizeIdKey(s.nis);
      const kNisn = normalizeIdKey(s.nisn);
      const matched =
        (kNisn && syaratByNisn.get(kNisn)) ||
        (kNis && syaratByNis.get(kNis)) ||
        syaratById.get(`kelulusan-${kNis || kNisn}`) ||
        null;
      if (matched?.id) usedSyaratIds.add(String(matched.id));

      return {
        id: String(matched?.id || `kelulusan-${kNis || kNisn || s.id}`),
        siswa_id: s.id,
        nama: String(matched?.nama || s.nama || '').trim(),
        kelas: String(matched?.kelas || s.kelas || '').trim(),
        tingkat: String(s.tingkat || '').trim(),
        nis: String(matched?.nis || s.nis || '').trim(),
        nisn: String(matched?.nisn || s.nisn || '').trim(),
        program_keahlian: String(matched?.program_keahlian || s.program_keahlian || '').trim(),
        no_hp: String(matched?.no_hp || s.no_hp || '').trim(),
        administrasi_status: String(matched?.administrasi_status || 'belum_verifikasi'),
        tagihan_administrasi_nominal: String(matched?.tagihan_administrasi_nominal || ''),
        tagihan_administrasi_rincian: String(matched?.tagihan_administrasi_rincian || ''),
        tanggal_administrasi: String(matched?.tanggal_administrasi || ''),
        petugas_administrasi: String(matched?.petugas_administrasi || ''),
        lampiran_administrasi_url: String(matched?.lampiran_administrasi_url || ''),
        lampiran_administrasi_nama: String(matched?.lampiran_administrasi_nama || ''),
        perpustakaan_status: String(matched?.perpustakaan_status || 'belum_verifikasi'),
        tagihan_perpustakaan_rincian: String(matched?.tagihan_perpustakaan_rincian || ''),
        tanggal_perpustakaan: String(matched?.tanggal_perpustakaan || ''),
        petugas_perpustakaan: String(matched?.petugas_perpustakaan || ''),
        lampiran_perpustakaan_url: String(matched?.lampiran_perpustakaan_url || ''),
        lampiran_perpustakaan_nama: String(matched?.lampiran_perpustakaan_nama || ''),
        tracer_study_status: String(matched?.tracer_study_status || 'belum'),
        tracer_study_link_override: String(matched?.tracer_study_link_override || ''),
        tracer_study_bukti_catatan: String(matched?.tracer_study_bukti_catatan || ''),
        tracer_study_bukti_url: String(matched?.tracer_study_bukti_url || ''),
        tracer_study_bukti_nama: String(matched?.tracer_study_bukti_nama || ''),
        tanggal_tracer_study: String(matched?.tanggal_tracer_study || ''),
        petugas_tracer_study: String(matched?.petugas_tracer_study || ''),
        hasCustomRecord: Boolean(matched),
      };
    });

    // Tambahkan data alumni / siswa manual yang belum ada di data_siswa_individu
    for (const r of customRecords) {
      if (r.id && usedSyaratIds.has(String(r.id))) continue;
      rows.unshift({
        id: String(r.id),
        siswa_id: null,
        nama: String(r.nama || '').trim(),
        kelas: String(r.kelas || 'Alumni').trim(),
        tingkat: 'ALUMNI',
        nis: String(r.nis || '').trim(),
        nisn: String(r.nisn || '').trim(),
        program_keahlian: String(r.program_keahlian || '').trim(),
        no_hp: String(r.no_hp || '').trim(),
        administrasi_status: String(r.administrasi_status || 'belum_verifikasi'),
        tagihan_administrasi_nominal: String(r.tagihan_administrasi_nominal || ''),
        tagihan_administrasi_rincian: String(r.tagihan_administrasi_rincian || ''),
        tanggal_administrasi: String(r.tanggal_administrasi || ''),
        petugas_administrasi: String(r.petugas_administrasi || ''),
        lampiran_administrasi_url: String(r.lampiran_administrasi_url || ''),
        lampiran_administrasi_nama: String(r.lampiran_administrasi_nama || ''),
        perpustakaan_status: String(r.perpustakaan_status || 'belum_verifikasi'),
        tagihan_perpustakaan_rincian: String(r.tagihan_perpustakaan_rincian || ''),
        tanggal_perpustakaan: String(r.tanggal_perpustakaan || ''),
        petugas_perpustakaan: String(r.petugas_perpustakaan || ''),
        lampiran_perpustakaan_url: String(r.lampiran_perpustakaan_url || ''),
        lampiran_perpustakaan_nama: String(r.lampiran_perpustakaan_nama || ''),
        tracer_study_status: String(r.tracer_study_status || 'belum'),
        tracer_study_link_override: String(r.tracer_study_link_override || ''),
        tracer_study_bukti_catatan: String(r.tracer_study_bukti_catatan || ''),
        tracer_study_bukti_url: String(r.tracer_study_bukti_url || ''),
        tracer_study_bukti_nama: String(r.tracer_study_bukti_nama || ''),
        tanggal_tracer_study: String(r.tanggal_tracer_study || ''),
        petugas_tracer_study: String(r.petugas_tracer_study || ''),
        hasCustomRecord: true,
      });
    }

    return rows;
  }, [siswaIndividuList, syaratKelulusanList]);

  const kelasOptions = useMemo(() => {
    const set = new Set();
    for (const r of mergedStudents) {
      if (r.kelas) set.add(r.kelas);
    }
    return Array.from(set).sort(compareKelasNames);
  }, [mergedStudents]);

  const summary = useMemo(() => {
    let adaTagihan = 0;
    let adaTagihanPerpus = 0;
    let bebasPerpus = 0;
    let belumVerifPerpus = 0;
    let siapAmbil = 0;
    let menungguTracer = 0;
    for (const r of mergedStudents) {
      if (r.administrasi_status === 'ada_tagihan' || r.perpustakaan_status === 'ada_tagihan') {
        adaTagihan += 1;
      }
      if (r.perpustakaan_status === 'ada_tagihan') {
        adaTagihanPerpus += 1;
      } else if (r.perpustakaan_status === 'bebas') {
        bebasPerpus += 1;
      } else {
        belumVerifPerpus += 1;
      }
      if (
        r.administrasi_status === 'lunas' &&
        r.perpustakaan_status === 'bebas' &&
        r.tracer_study_status === 'selesai'
      ) {
        siapAmbil += 1;
      }
      if (r.tracer_study_status === 'menunggu_verifikasi') {
        menungguTracer += 1;
      }
    }
    return {
      adaTagihan,
      adaTagihanPerpus,
      bebasPerpus,
      belumVerifPerpus,
      siapAmbil,
      menungguTracer,
    };
  }, [mergedStudents]);

  const uploadPreview = useMemo(() => {
    if (!uploadRawText.trim()) return null;
    return parseTagihanUploadText(uploadRawText, {
      scope: isPerpusOnly ? 'perpustakaan' : uploadScope,
      existingStudents: mergedStudents,
      defaultPetugas: defaultPetugasName,
    });
  }, [uploadRawText, isPerpusOnly, uploadScope, mergedStudents, defaultPetugasName]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedStudents.filter((r) => {
      if (kelasFilter === 'XII_ONLY') {
        const kUp = r.kelas.toUpperCase();
        const isXiiOrAlumni =
          r.tingkat === 'XII' ||
          r.tingkat === 'ALUMNI' ||
          kUp.startsWith('XII') ||
          kUp.includes('ALUMNI') ||
          r.hasCustomRecord;
        if (!isXiiOrAlumni) return false;
      } else if (kelasFilter !== 'ALL' && r.kelas !== kelasFilter) {
        return false;
      }

      if (statusFilter === 'ADA_TAGIHAN') {
        if (r.administrasi_status !== 'ada_tagihan' && r.perpustakaan_status !== 'ada_tagihan') {
          return false;
        }
      } else if (statusFilter === 'ADA_TAGIHAN_PERPUS') {
        if (r.perpustakaan_status !== 'ada_tagihan') return false;
      } else if (statusFilter === 'BEBAS_PERPUS') {
        if (r.perpustakaan_status !== 'bebas') return false;
      } else if (statusFilter === 'BELUM_VERIF_PERPUS') {
        if (r.perpustakaan_status === 'ada_tagihan' || r.perpustakaan_status === 'bebas') {
          return false;
        }
      } else if (statusFilter === 'MENUNGGU_TRACER') {
        if (r.tracer_study_status !== 'menunggu_verifikasi') return false;
      } else if (statusFilter === 'SIAP_IJAZAH') {
        if (
          !(
            r.administrasi_status === 'lunas' &&
            r.perpustakaan_status === 'bebas' &&
            r.tracer_study_status === 'selesai'
          )
        ) {
          return false;
        }
      }

      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        r.nis.toLowerCase().includes(q) ||
        r.nisn.toLowerCase().includes(q) ||
        r.kelas.toLowerCase().includes(q)
      );
    });
  }, [mergedStudents, kelasFilter, statusFilter, searchQuery]);

  const handleSaveTracerConfig = async (e) => {
    e.preventDefault();
    if (!canCrud || !onSaveSyaratRecord) return;
    setSavingConfig(true);
    setConfigSavedNotice(false);
    try {
      const saved = await onSaveSyaratRecord({
        ...tracerConfig,
        id: 'settings-tracer-study',
        record_type: 'config',
        tracer_study_url: tracerUrl.trim(),
        tracer_study_catatan: tracerCatatan.trim(),
        updated_at: new Date().toISOString(),
      });
      if (saved) {
        setConfigSavedNotice(true);
        window.setTimeout(() => setConfigSavedNotice(false), 3000);
      }
    } catch {
      // Toast error sudah ditampilkan oleh Dashboard
    } finally {
      setSavingConfig(false);
    }
  };

  const openEditModal = (row) => {
    setEditRowError('');
    setEditingRow({
      ...row,
      petugas_perpustakaan:
        row.petugas_perpustakaan || (isPerpusOnly ? defaultPetugasName : ''),
      isNew: false,
    });
  };

  const openAddManualModal = () => {
    setEditRowError('');
    setEditingRow({
      id: `kelulusan-manual-${Date.now()}`,
      isNew: true,
      nama: '',
      kelas: 'Alumni 2026',
      nis: '',
      nisn: '',
      program_keahlian: '',
      no_hp: '',
      administrasi_status: 'belum_verifikasi',
      tagihan_administrasi_nominal: '',
      tagihan_administrasi_rincian: '',
      tanggal_administrasi: '',
      petugas_administrasi: '',
      lampiran_administrasi_url: '',
      lampiran_administrasi_nama: '',
      perpustakaan_status: 'belum_verifikasi',
      tagihan_perpustakaan_rincian: '',
      tanggal_perpustakaan: '',
      petugas_perpustakaan: isPerpusOnly ? defaultPetugasName : '',
      lampiran_perpustakaan_url: '',
      lampiran_perpustakaan_nama: '',
      tracer_study_status: 'belum',
      tracer_study_link_override: '',
      tracer_study_bukti_catatan: '',
      tanggal_tracer_study: '',
      petugas_tracer_study: '',
    });
  };

  const openUploadModal = () => {
    setUploadModalTab('berkas');
    setUploadScope(isPerpusOnly ? 'perpustakaan' : 'administrasi');
    setUploadRawText('');
    setUploadFileName('');
    setPickedFile(null);
    setPickedTitle('');
    setPickedNotes('');
    setUploadErrorMsg('');
    setUploadModalOpen(true);
  };

  const handlePickAnyFile = (file) => {
    if (!file) return;
    setUploadErrorMsg('');
    setPickedFile(file);
    const baseTitle = String(file.name || '').replace(/\.[^.]+$/, '');
    setPickedTitle((prev) => prev || baseTitle);
  };

  const handleUploadDocFileSubmit = async () => {
    if (!canCrud || !onSaveSyaratRecord || !pickedFile) return;
    setUploadingDocFile(true);
    setUploadErrorMsg('');
    try {
      const uploaded = await uploadAttachmentFile(pickedFile);
      const kategori = isPerpusOnly ? 'perpustakaan' : uploadScope;
      await onSaveSyaratRecord({
        id: `file-tagihan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        record_type: 'file_tagihan',
        kategori,
        judul: pickedTitle.trim() || pickedFile.name || 'Dokumen Tagihan',
        keterangan: pickedNotes.trim(),
        file_url: uploaded.url,
        file_name: uploaded.name || pickedFile.name,
        file_type: uploaded.type || pickedFile.type || '',
        file_size: uploaded.size || pickedFile.size || 0,
        uploaded_by: defaultPetugasName || 'Petugas',
        uploaded_by_nip: String(currentUser?.nip || ''),
        uploaded_at: new Date().toISOString(),
      });
      setUploadSuccessBanner(
        `Berkas "${pickedTitle.trim() || pickedFile.name}" berhasil diunggah dan tersimpan.`
      );
      window.setTimeout(() => setUploadSuccessBanner(''), 6000);
      setUploadModalOpen(false);
      setPickedFile(null);
      setPickedTitle('');
      setPickedNotes('');
    } catch (err) {
      setUploadErrorMsg(err?.message || 'Gagal mengunggah berkas tagihan.');
    } finally {
      setUploadingDocFile(false);
    }
  };

  const handleScanFileWithAi = async () => {
    if (!pickedFile) return;
    if (isTextTableFileMeta(pickedFile.name)) {
      try {
        const text = await pickedFile.text();
        setUploadFileName(pickedFile.name);
        setUploadRawText(text);
        setUploadModalTab('tabel');
      } catch {
        setUploadErrorMsg('Gagal membaca file CSV/TSV.');
      }
      return;
    }

    if (!isImageFileMeta(pickedFile.name, pickedFile.type) && !isPdfFileMeta(pickedFile.name, pickedFile.type)) {
      setUploadErrorMsg(
        'Scan otomatis ke tabel mendukung PNG, JPG, WEBP, PDF, dan CSV. Untuk Excel/Word, klik "Simpan Berkas Tagihan" atau Copy-Paste tabelnya ke tab Import Massal.'
      );
      return;
    }

    setExtractingAi(true);
    setUploadErrorMsg('');
    try {
      let dataBase64 = '';
      let mimeType =
        pickedFile.type ||
        (isPdfFileMeta(pickedFile.name)
          ? 'application/pdf'
          : pickedFile.name.toLowerCase().endsWith('.png')
          ? 'image/png'
          : 'image/jpeg');

      // Kompres gambar besar (> 2.2 MB) via canvas agar tidak terkena batas body 4.5 MB Vercel
      if (isImageFileMeta(pickedFile.name, pickedFile.type) && pickedFile.size > 2.2 * 1024 * 1024) {
        const imgUrl = URL.createObjectURL(pickedFile);
        try {
          const img = await new Promise((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = reject;
            el.src = imgUrl;
          });
          const maxDim = 2000;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.84);
          dataBase64 = compressedDataUrl.split(',')[1] || '';
          mimeType = 'image/jpeg';
        } finally {
          URL.revokeObjectURL(imgUrl);
        }
      } else {
        dataBase64 = await fileToBase64Pure(pickedFile);
      }

      const result = await extractTagihanFromMedia({
        dataBase64,
        mimeType,
        scope: isPerpusOnly ? 'perpustakaan' : uploadScope,
      });
      if (result?.csvText) {
        setUploadFileName(`${pickedFile.name} (Hasil Scan AI)`);
        setUploadRawText(result.csvText);
        setUploadModalTab('tabel');
      } else {
        setUploadErrorMsg('Data tabel tidak ditemukan pada gambar/PDF ini.');
      }
    } catch (err) {
      setUploadErrorMsg(
        err?.message ||
          'Gagal memindai otomatis. Klik "Simpan Berkas Tagihan" untuk tetap menyimpan file ini.'
      );
    } finally {
      setExtractingAi(false);
    }
  };

  const handleDeleteUploadedDoc = async (docItem) => {
    if (!onDeleteSyaratRecord || !docItem?.id) return;
    setDeletingFileId(docItem.id);
    try {
      await onDeleteSyaratRecord(docItem);
    } finally {
      setDeletingFileId(null);
    }
  };

  const handleUploadRowAttachment = async (sectionKey, event) => {
    const file = event.target?.files?.[0];
    if (!file || !editingRow) return;
    setUploadingRowAttach(sectionKey);
    try {
      const uploaded = await uploadAttachmentFile(file);
      if (sectionKey === 'admin') {
        setEditingRow((p) => ({
          ...p,
          lampiran_administrasi_url: uploaded.url,
          lampiran_administrasi_nama: uploaded.name || file.name,
        }));
      } else {
        setEditingRow((p) => ({
          ...p,
          lampiran_perpustakaan_url: uploaded.url,
          lampiran_perpustakaan_nama: uploaded.name || file.name,
        }));
      }
    } catch (err) {
      window.alert(err?.message || 'Gagal mengunggah lampiran berkas.');
    } finally {
      setUploadingRowAttach('');
      if (event.target) event.target.value = '';
    }
  };

  const handleOpenPreviewDoc = (url, name, type = '') => {
    if (!url) return;
    if (onPreviewAttachment && (isImageFileMeta(name || url, type) || isPdfFileMeta(name || url, type))) {
      onPreviewAttachment({
        url,
        name: name || 'Berkas Tagihan',
        type: type || (isPdfFileMeta(name || url) ? 'application/pdf' : 'image/jpeg'),
      });
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleUploadFileSelected = async (event) => {
    const file = event.target?.files?.[0];
    if (!file) return;
    setUploadErrorMsg('');
    const lowerName = String(file.name || '').toLowerCase();
    if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
      setUploadErrorMsg(
        'File Excel (.xlsx/.xls) belum bisa dibaca langsung. Simpan sebagai CSV (UTF-8 / Comma / Semicolon) di Excel, atau blok lalu Copy-Paste langsung datanya ke kotak di bawah.'
      );
      if (event.target) event.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      setUploadFileName(file.name);
      setUploadRawText(text);
    } catch {
      setUploadErrorMsg('Gagal membaca file. Pastikan file berupa CSV/TSV/TXT yang valid.');
    } finally {
      if (event.target) event.target.value = '';
    }
  };

  const handleCommitBulkUpload = async () => {
    if (!canCrud || !onBulkUploadSyaratRecords) return;
    if (!uploadPreview?.ok || !uploadPreview.items.length) {
      setUploadErrorMsg(uploadPreview?.error || 'Belum ada data valid untuk diunggah.');
      return;
    }
    setUploadingBatch(true);
    setUploadErrorMsg('');
    try {
      const effectiveScope = isPerpusOnly ? 'perpustakaan' : uploadScope;
      const payloads = uploadPreview.items.map((entry) => entry.payload);
      const result = await onBulkUploadSyaratRecords(payloads, effectiveScope);
      const updated = Number(result?.updatedCount || 0);
      const created = Number(result?.createdCount || 0);
      setUploadSuccessBanner(
        `Berhasil mengunggah ${payloads.length} data tagihan (${updated} diperbarui, ${created} data baru).`
      );
      window.setTimeout(() => setUploadSuccessBanner(''), 6000);
      setUploadModalOpen(false);
      setUploadRawText('');
      setUploadFileName('');
    } catch (err) {
      setUploadErrorMsg(err?.message || 'Gagal menyimpan unggahan data tagihan.');
    } finally {
      setUploadingBatch(false);
    }
  };

  const handleSaveEditingRow = async (e) => {
    e.preventDefault();
    if (!editingRow || !canCrud || !onSaveSyaratRecord) return;
    setEditRowError('');
    if (!String(editingRow.nama || '').trim()) {
      setEditRowError('Nama lengkap siswa wajib diisi.');
      return;
    }
    if (!normalizeIdKey(editingRow.nisn) && !normalizeIdKey(editingRow.nis)) {
      setEditRowError('Minimal isi NIS atau NISN siswa.');
      return;
    }

    setSavingRow(true);
    try {
      const cleanKey = normalizeIdKey(editingRow.nis || editingRow.nisn);
      const recordId =
        editingRow.isNew && cleanKey ? `kelulusan-${cleanKey}` : editingRow.id;
      const saved = await onSaveSyaratRecord({
        id: recordId,
        record_type: 'student',
        nama: String(editingRow.nama || '').trim(),
        kelas: String(editingRow.kelas || '').trim(),
        nis: String(editingRow.nis || '').trim(),
        nisn: String(editingRow.nisn || '').trim(),
        program_keahlian: String(editingRow.program_keahlian || '').trim(),
        no_hp: String(editingRow.no_hp || '').trim(),
        administrasi_status: editingRow.administrasi_status || 'belum_verifikasi',
        tagihan_administrasi_nominal: String(editingRow.tagihan_administrasi_nominal || '').trim(),
        tagihan_administrasi_rincian: String(editingRow.tagihan_administrasi_rincian || '').trim(),
        tanggal_administrasi: String(editingRow.tanggal_administrasi || '').trim(),
        petugas_administrasi: String(editingRow.petugas_administrasi || '').trim(),
        lampiran_administrasi_url: String(editingRow.lampiran_administrasi_url || '').trim(),
        lampiran_administrasi_nama: String(editingRow.lampiran_administrasi_nama || '').trim(),
        perpustakaan_status: editingRow.perpustakaan_status || 'belum_verifikasi',
        tagihan_perpustakaan_rincian: String(editingRow.tagihan_perpustakaan_rincian || '').trim(),
        tanggal_perpustakaan: String(editingRow.tanggal_perpustakaan || '').trim(),
        petugas_perpustakaan: String(editingRow.petugas_perpustakaan || '').trim(),
        lampiran_perpustakaan_url: String(editingRow.lampiran_perpustakaan_url || '').trim(),
        lampiran_perpustakaan_nama: String(editingRow.lampiran_perpustakaan_nama || '').trim(),
        tracer_study_status: editingRow.tracer_study_status || 'belum',
        tracer_study_link_override: String(editingRow.tracer_study_link_override || '').trim(),
        tracer_study_bukti_catatan: String(editingRow.tracer_study_bukti_catatan || '').trim(),
        tracer_study_bukti_url: String(editingRow.tracer_study_bukti_url || '').trim(),
        tracer_study_bukti_nama: String(editingRow.tracer_study_bukti_nama || '').trim(),
        tanggal_tracer_study: String(editingRow.tanggal_tracer_study || '').trim(),
        petugas_tracer_study: String(editingRow.petugas_tracer_study || '').trim(),
        updated_at: new Date().toISOString(),
      });
      if (saved) {
        setEditingRow(null);
      }
    } catch (err) {
      setEditRowError(err?.message || 'Gagal menyimpan perubahan data tagihan. Coba lagi.');
    } finally {
      setSavingRow(false);
    }
  };

  const buildPrintPayloadFromRow = (row) => ({
    kode_formulir: 'kartu-syarat-ijazah',
    jenis_template: 'kartu_syarat_ijazah',
    jenis_layanan: 'Kartu Syarat Pengambilan Ijazah Kelulusan',
    nama: row.nama,
    nama_pengirim: row.nama,
    kelas: row.kelas,
    nis: row.nis,
    nisn: row.nisn,
    verifikasi_kelulusan: {
      administrasi: {
        done: row.administrasi_status === 'lunas',
        status_code: row.administrasi_status,
        tagihan_nominal: row.tagihan_administrasi_nominal,
        tagihan_rincian: row.tagihan_administrasi_rincian,
        tanggal: row.tanggal_administrasi,
        petugas: row.petugas_administrasi,
      },
      perpustakaan: {
        done: row.perpustakaan_status === 'bebas',
        status_code: row.perpustakaan_status,
        tagihan_rincian: row.tagihan_perpustakaan_rincian,
        tanggal: row.tanggal_perpustakaan,
        petugas: row.petugas_perpustakaan,
      },
      tracer_study: {
        done: row.tracer_study_status === 'selesai',
        status_code: row.tracer_study_status,
        link: row.tracer_study_bukti_catatan || row.tracer_study_link_override || tracerConfig.tracer_study_url,
        tanggal: row.tanggal_tracer_study,
        petugas: row.petugas_tracer_study,
      },
    },
  });

  const renderBadge = (type, row) => {
    if (type === 'admin') {
      if (row.administrasi_status === 'lunas') {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" />
            Lunas
          </span>
        );
      }
      if (row.administrasi_status === 'ada_tagihan') {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-[#CD0B20] border border-red-200">
            <AlertTriangle className="w-3 h-3" />
            {row.tagihan_administrasi_nominal || 'Ada Tagihan'}
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
          <Clock className="w-3 h-3" />
          Belum Verif
        </span>
      );
    }

    if (type === 'perpus') {
      if (row.perpustakaan_status === 'bebas') {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" />
            Bebas Perpus
          </span>
        );
      }
      if (row.perpustakaan_status === 'ada_tagihan') {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-[#CD0B20] border border-red-200">
            <AlertTriangle className="w-3 h-3" />
            Ada Tagihan Buku
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
          <Clock className="w-3 h-3" />
          Belum Verif
        </span>
      );
    }

    if (row.tracer_study_status === 'selesai') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3" />
          Selesai
        </span>
      );
    }
    if (row.tracer_study_status === 'menunggu_verifikasi') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
          <Clock className="w-3 h-3" />
          Konfirmasi Masuk
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
        Belum Mengisi
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Banner khusus Guru Perpustakaan (Pustakawan) */}
      {isPerpusOnly && (
        <div className="bg-gradient-to-r from-emerald-50 via-white to-red-50/40 rounded-2xl border border-emerald-200/80 shadow-2xs p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950">
                  Kelola Tagihan Buku Perpustakaan
                </h2>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Akses Khusus Pustakawan
                </span>
              </div>
              <p className="text-xs text-zinc-600 mt-0.5">
                Petugas resmi: <strong className="text-zinc-900">{defaultPetugasName}</strong> ·
                Anda dapat mengatur status bebas perpustakaan, rincian buku belum kembali/denda, dan
                mengunggah data tagihan buku secara massal dari Excel/CSV.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 1. Pengaturan Link Tracer Study Global (Hanya untuk Admin TU) */}
      {!isPerpusOnly && (
        <form
          onSubmit={handleSaveTracerConfig}
          className="bg-white rounded-2xl border border-zinc-200/90 shadow-2xs p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 text-[#CD0B20] flex items-center justify-center shrink-0">
                <Link2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-sm sm:text-base font-bold text-zinc-950">
                  Link Tracer Study Resmi Sekolah
                </h3>
                <p className="text-xs text-zinc-500">
                  Link ini otomatis tampil untuk setiap siswa/alumni yang login di menu Kartu Syarat
                  Pengambilan Ijazah Kelulusan.
                </p>
              </div>
            </div>

            {configSavedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Link Tracer Study tersimpan
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-6">
              <label
                htmlFor="admin-tracer-url"
                className="block text-xs font-semibold text-zinc-700 mb-1"
              >
                URL Link Tracer Study
              </label>
              <input
                id="admin-tracer-url"
                type="url"
                disabled={!canCrud}
                value={tracerUrl}
                onChange={(e) => setTracerUrl(e.target.value)}
                placeholder="Contoh: https://forms.gle/tracer-smktelkom-pwt atau https://tracervokasi.kemdikbud.go.id"
                className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none disabled:bg-zinc-50"
              />
            </div>
            <div className="lg:col-span-4">
              <label
                htmlFor="admin-tracer-catatan"
                className="block text-xs font-semibold text-zinc-700 mb-1"
              >
                Catatan / Instruksi untuk Siswa
              </label>
              <input
                id="admin-tracer-catatan"
                type="text"
                disabled={!canCrud}
                value={tracerCatatan}
                onChange={(e) => setTracerCatatan(e.target.value)}
                placeholder="Wajib diisi sebelum pengambilan ijazah"
                className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none disabled:bg-zinc-50"
              />
            </div>
            <div className="lg:col-span-2 flex items-end">
              {canCrud && (
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="w-full inline-flex items-center justify-center gap-1.5 h-10 px-4 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {savingConfig ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Simpan Link</span>
                </button>
              )}
            </div>
          </div>
        </form>
      )}

      {uploadSuccessBanner && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{uploadSuccessBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadSuccessBanner('')}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Daftar Berkas / Foto Tagihan Terunggah (PNG, JPG, PDF, Excel, Word, CSV) */}
      {uploadedTagihanFiles.length > 0 && (
        <section className="bg-white rounded-2xl border border-zinc-200/90 shadow-2xs p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <Paperclip className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-zinc-950">
                  Berkas &amp; Foto Data Tagihan Terunggah ({uploadedTagihanFiles.length})
                </h3>
                <p className="text-[11px] text-zinc-500">
                  File PNG, JPG, PDF, Excel, Word, maupun CSV yang diunggah petugas tersimpan aman di sini.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {uploadedTagihanFiles.map((doc) => {
              const isImg = isImageFileMeta(doc.file_name || doc.file_url, doc.file_type);
              const isPdf = isPdfFileMeta(doc.file_name || doc.file_url, doc.file_type);
              const katLabel =
                doc.kategori === 'perpustakaan'
                  ? 'Perpustakaan'
                  : doc.kategori === 'administrasi'
                  ? 'Administrasi'
                  : 'Gabungan';
              const uploadedDate = String(doc.uploaded_at || '').slice(0, 10);

              return (
                <div
                  key={doc.id}
                  className="p-3 rounded-xl border border-zinc-200 bg-zinc-50/60 hover:bg-white transition-colors flex items-start gap-3"
                >
                  {isImg ? (
                    <button
                      type="button"
                      onClick={() => handleOpenPreviewDoc(doc.file_url, doc.file_name, doc.file_type)}
                      className="w-12 h-12 rounded-lg overflow-hidden border border-zinc-200 bg-white shrink-0 cursor-pointer"
                      title="Lihat gambar"
                    >
                      <img
                        src={doc.file_url}
                        alt={doc.judul || doc.file_name}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ) : (
                    <div className="w-12 h-12 rounded-lg border border-zinc-200 bg-white text-zinc-600 flex items-center justify-center shrink-0">
                      {isPdf ? (
                        <FileText className="w-5 h-5 text-[#CD0B20]" />
                      ) : (
                        <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs font-bold text-zinc-950 truncate">{doc.judul || doc.file_name}</p>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                          doc.kategori === 'perpustakaan'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-red-50 text-[#CD0B20] border-red-200'
                        }`}
                      >
                        {katLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 truncate">
                      {doc.file_name}
                      {doc.file_size ? ` · ${formatFileSizeShort(doc.file_size)}` : ''}
                    </p>
                    {doc.keterangan && (
                      <p className="text-[11px] text-zinc-600 line-clamp-1">{doc.keterangan}</p>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[10px] text-zinc-400 truncate">
                        {doc.uploaded_by || 'Petugas'} {uploadedDate ? `· ${uploadedDate}` : ''}
                      </span>
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenPreviewDoc(doc.file_url, doc.file_name, doc.file_type)}
                          title="Lihat / Buka Berkas"
                          className="p-1.5 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-200/70 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={doc.file_url}
                          download={doc.file_name || 'berkas-tagihan'}
                          title="Unduh Berkas"
                          className="p-1.5 rounded-lg text-zinc-600 hover:text-emerald-700 hover:bg-emerald-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        {canCrud && onDeleteSyaratRecord && (
                          <button
                            type="button"
                            disabled={deletingFileId === doc.id}
                            onClick={() => handleDeleteUploadedDoc(doc)}
                            title="Hapus Berkas"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                          >
                            {deletingFileId === doc.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Daftar Siswa/Alumni & Pengaturan Tagihan */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 shadow-2xs overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-zinc-950">
              {isPerpusOnly
                ? 'Daftar Status & Tagihan Buku Perpustakaan Siswa/Alumni'
                : 'Data Tagihan Administrasi, Perpustakaan & Tracer Study Siswa/Alumni'}
            </h3>
            {isPerpusOnly ? (
              <p className="text-xs text-zinc-500 mt-0.5">
                Ada tagihan buku:{' '}
                <strong className="text-[#CD0B20]">{summary.adaTagihanPerpus}</strong> · Bebas
                Perpustakaan:{' '}
                <strong className="text-emerald-700">{summary.bebasPerpus}</strong> · Belum
                diverifikasi:{' '}
                <strong className="text-zinc-700">{summary.belumVerifPerpus}</strong>
              </p>
            ) : (
              <p className="text-xs text-zinc-500 mt-0.5">
                Ada tagihan: <strong className="text-[#CD0B20]">{summary.adaTagihan}</strong> ·
                Konfirmasi Tracer masuk:{' '}
                <strong className="text-amber-700">{summary.menungguTracer}</strong> · Siap ambil
                ijazah (3/3): <strong className="text-emerald-700">{summary.siapAmbil}</strong>
              </p>
            )}
          </div>
          {canCrud && (
            <div className="flex flex-wrap items-center gap-2">
              {onBulkUploadSyaratRecords && (
                <button
                  type="button"
                  onClick={openUploadModal}
                  className={`inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                    isPerpusOnly
                      ? 'text-white bg-emerald-600 hover:bg-emerald-700 border-emerald-600'
                      : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-300'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isPerpusOnly ? 'Upload Tagihan Buku' : 'Upload Data Tagihan'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={openAddManualModal}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Alumni / Siswa</span>
              </button>
            </div>
          )}
        </div>

        {/* Filter Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-zinc-100 bg-zinc-50/50 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPageSize(30);
              }}
              placeholder="Cari nama siswa, NIS, NISN, atau kelas..."
              className="w-full h-9 pl-9 pr-3 text-xs sm:text-sm bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none"
            />
          </div>

          <select
            value={kelasFilter}
            onChange={(e) => {
              setKelasFilter(e.target.value);
              setPageSize(30);
            }}
            aria-label="Filter kelas siswa"
            className="h-9 px-3 text-xs font-semibold bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none cursor-pointer"
          >
            <option value="XII_ONLY">Kelas XII &amp; Alumni</option>
            <option value="ALL">Semua Kelas ({mergedStudents.length})</option>
            {kelasOptions.map((kls) => (
              <option key={`kf-${kls}`} value={kls}>
                {kls}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status syarat kelulusan"
            className="h-9 px-3 text-xs font-semibold bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none cursor-pointer"
          >
            <option value="ALL">Semua Status</option>
            {isPerpusOnly ? (
              <>
                <option value="ADA_TAGIHAN_PERPUS">
                  Ada Tagihan Buku ({summary.adaTagihanPerpus})
                </option>
                <option value="BEBAS_PERPUS">Bebas Perpustakaan ({summary.bebasPerpus})</option>
                <option value="BELUM_VERIF_PERPUS">
                  Belum Diverifikasi ({summary.belumVerifPerpus})
                </option>
              </>
            ) : (
              <>
                <option value="ADA_TAGIHAN">Ada Tagihan ({summary.adaTagihan})</option>
                <option value="ADA_TAGIHAN_PERPUS">
                  Tagihan Buku Perpus ({summary.adaTagihanPerpus})
                </option>
                <option value="MENUNGGU_TRACER">
                  Konfirmasi Tracer Masuk ({summary.menungguTracer})
                </option>
                <option value="SIAP_IJAZAH">Siap Ambil Ijazah 3/3 ({summary.siapAmbil})</option>
              </>
            )}
          </select>
        </div>

        {/* Tabel Desktop */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Siswa / Alumni</th>
                <th className="py-3 px-3">NIS / NISN</th>
                {isPerpusOnly ? (
                  <>
                    <th className="py-3 px-3">Status Perpustakaan</th>
                    <th className="py-3 px-3">Rincian Buku / Denda</th>
                    <th className="py-3 px-3">Tgl &amp; Petugas</th>
                  </>
                ) : (
                  <>
                    <th className="py-3 px-3">Administrasi</th>
                    <th className="py-3 px-3">Perpustakaan</th>
                    <th className="py-3 px-3">Tracer Study</th>
                  </>
                )}
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {filteredRows.slice(0, pageSize).map((row) => (
                <tr key={row.id} className="hover:bg-zinc-50/70 transition-colors">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-zinc-950">{row.nama}</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">{row.kelas || '-'}</p>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11.5px] text-zinc-700 whitespace-nowrap">
                    <div>NIS: {row.nis || '-'}</div>
                    <div className="text-zinc-500">NISN: {row.nisn || '-'}</div>
                  </td>
                  {isPerpusOnly ? (
                    <>
                      <td className="py-3 px-3">{renderBadge('perpus', row)}</td>
                      <td className="py-3 px-3 max-w-[260px]">
                        {row.perpustakaan_status === 'ada_tagihan' &&
                        row.tagihan_perpustakaan_rincian ? (
                          <p className="text-xs text-zinc-800 line-clamp-2">
                            {row.tagihan_perpustakaan_rincian}
                          </p>
                        ) : (
                          <span className="text-[11px] text-zinc-400">—</span>
                        )}
                        {row.lampiran_perpustakaan_url && (
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenPreviewDoc(
                                row.lampiran_perpustakaan_url,
                                row.lampiran_perpustakaan_nama
                              )
                            }
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span className="truncate max-w-[180px]">
                              {row.lampiran_perpustakaan_nama || 'Lihat Lampiran'}
                            </span>
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[11px] text-zinc-600 whitespace-nowrap">
                        <div>{row.tanggal_perpustakaan || '-'}</div>
                        <div className="text-zinc-400 truncate max-w-[160px]">
                          {row.petugas_perpustakaan || '-'}
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="py-3 px-3">
                        {renderBadge('admin', row)}
                        {row.administrasi_status === 'ada_tagihan' &&
                          row.tagihan_administrasi_rincian && (
                            <p className="text-[11px] text-zinc-500 mt-1 line-clamp-1 max-w-[200px]">
                              {row.tagihan_administrasi_rincian}
                            </p>
                          )}
                        {row.lampiran_administrasi_url && (
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenPreviewDoc(
                                row.lampiran_administrasi_url,
                                row.lampiran_administrasi_nama
                              )
                            }
                            className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#CD0B20] hover:underline cursor-pointer"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span className="truncate max-w-[140px]">
                              {row.lampiran_administrasi_nama || 'Lampiran'}
                            </span>
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {renderBadge('perpus', row)}
                        {row.perpustakaan_status === 'ada_tagihan' &&
                          row.tagihan_perpustakaan_rincian && (
                            <p className="text-[11px] text-zinc-500 mt-1 line-clamp-1 max-w-[200px]">
                              {row.tagihan_perpustakaan_rincian}
                            </p>
                          )}
                        {row.lampiran_perpustakaan_url && (
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenPreviewDoc(
                                row.lampiran_perpustakaan_url,
                                row.lampiran_perpustakaan_nama
                              )
                            }
                            className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span className="truncate max-w-[140px]">
                              {row.lampiran_perpustakaan_nama || 'Lampiran'}
                            </span>
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3">{renderBadge('tracer', row)}</td>
                    </>
                  )}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {canCrud && (
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-red-50 hover:text-[#CD0B20] rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{isPerpusOnly ? 'Atur Buku Perpus' : 'Atur Tagihan'}</span>
                        </button>
                      )}
                      {onPrintKartu && (
                        <button
                          type="button"
                          onClick={() => onPrintKartu(buildPrintPayloadFromRow(row))}
                          title="Cetak Kartu Syarat Pengambilan Ijazah"
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-zinc-500">
                    Tidak ada siswa/alumni yang cocok dengan filter pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="px-4 sm:px-5 py-3 border-t border-zinc-100 bg-zinc-50/40 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <span>
            Menampilkan <strong>{Math.min(pageSize, filteredRows.length)}</strong> dari{' '}
            <strong>{filteredRows.length}</strong> siswa/alumni
          </span>
          {filteredRows.length > pageSize && (
            <button
              type="button"
              onClick={() => setPageSize((prev) => prev + 40)}
              className="font-semibold text-[#CD0B20] hover:underline cursor-pointer"
            >
              Tampilkan lebih banyak (+40)
            </button>
          )}
        </div>
      </section>

      {/* Modal Edit Tagihan & Syarat per Siswa */}
      {editingRow && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="font-display text-base font-bold text-zinc-950">
                  {editingRow.isNew
                    ? 'Tambah Data Kelulusan Alumni / Siswa'
                    : `Atur Tagihan & Syarat — ${editingRow.nama}`}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Perubahan langsung terlihat saat siswa/alumni login memakai Nama + NISN/NIS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                aria-label="Tutup modal"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              id="edit-syarat-kelulusan-form"
              onSubmit={handleSaveEditingRow}
              className="overflow-y-auto p-6 space-y-5"
            >
              {editRowError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#CD0B20] font-medium"
                >
                  {editRowError}
                </div>
              )}
              <datalist id="kelola-petugas-datalist">
                {(pegawaiList || [])
                  .filter((p) => p?.nama)
                  .map((p, idx) => (
                    <option key={`pl-${p.nip || idx}`} value={p.nama} />
                  ))}
              </datalist>

              {/* Identitas & NISN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pb-4 border-b border-zinc-100">
                <div>
                  <label className="block text-xs font-semibold text-zinc-800 mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingRow.nama}
                    onChange={(e) => setEditingRow((p) => ({ ...p, nama: e.target.value }))}
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-800 mb-1">Kelas</label>
                  <input
                    type="text"
                    value={editingRow.kelas}
                    onChange={(e) => setEditingRow((p) => ({ ...p, kelas: e.target.value }))}
                    placeholder="Contoh: XII PPLG 1 / Alumni 2026"
                    className="w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-800 mb-1">
                    NISN (untuk Login Siswa)
                  </label>
                  <input
                    type="text"
                    value={editingRow.nisn}
                    onChange={(e) => setEditingRow((p) => ({ ...p, nisn: e.target.value }))}
                    placeholder="Contoh: 0081234567"
                    className="w-full h-9 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-800 mb-1">NIS</label>
                  <input
                    type="text"
                    value={editingRow.nis}
                    onChange={(e) => setEditingRow((p) => ({ ...p, nis: e.target.value }))}
                    placeholder="Contoh: 541241001"
                    className="w-full h-9 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              {/* 1. ADMINISTRASI */}
              {!isPerpusOnly ? (
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#CD0B20]" />
                    <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-900">
                      1. Administrasi (Tagihan Keuangan / Sekolah)
                    </h4>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'belum_verifikasi', label: 'Belum Verif' },
                      { id: 'ada_tagihan', label: 'Ada Tagihan' },
                      { id: 'lunas', label: 'Lunas ✓' },
                    ].map((opt) => (
                      <button
                        key={`adm-${opt.id}`}
                        type="button"
                        onClick={() =>
                          setEditingRow((p) => ({
                            ...p,
                            administrasi_status: opt.id,
                            tanggal_administrasi:
                              opt.id === 'lunas' && !p.tanggal_administrasi
                                ? new Date().toISOString().slice(0, 10)
                                : p.tanggal_administrasi,
                          }))
                        }
                        className={`h-9 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                          editingRow.administrasi_status === opt.id
                            ? opt.id === 'lunas'
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                              : opt.id === 'ada_tagihan'
                              ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                              : 'bg-zinc-200 border-zinc-500 text-zinc-900'
                            : 'bg-white border-zinc-200 text-zinc-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {editingRow.administrasi_status === 'ada_tagihan' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                          Nominal Tagihan
                        </label>
                        <input
                          type="text"
                          value={editingRow.tagihan_administrasi_nominal}
                          onChange={(e) =>
                            setEditingRow((p) => ({
                              ...p,
                              tagihan_administrasi_nominal: e.target.value,
                            }))
                          }
                          placeholder="Contoh: Rp 450.000"
                          className="w-full h-9 px-3 text-xs bg-white border border-red-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                          Rincian Tagihan
                        </label>
                        <input
                          type="text"
                          value={editingRow.tagihan_administrasi_rincian}
                          onChange={(e) =>
                            setEditingRow((p) => ({
                              ...p,
                              tagihan_administrasi_rincian: e.target.value,
                            }))
                          }
                          placeholder="Contoh: SPP Mei-Juni 2026 & Biaya Ujian"
                          className="w-full h-9 px-3 text-xs bg-white border border-red-300 rounded-lg focus:border-[#CD0B20] outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Tanggal Verifikasi
                      </label>
                      <input
                        type="date"
                        value={editingRow.tanggal_administrasi}
                        onChange={(e) =>
                          setEditingRow((p) => ({ ...p, tanggal_administrasi: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Nama Petugas
                      </label>
                      <input
                        type="text"
                        list="kelola-petugas-datalist"
                        value={editingRow.petugas_administrasi}
                        onChange={(e) =>
                          setEditingRow((p) => ({ ...p, petugas_administrasi: e.target.value }))
                        }
                        placeholder="Nama petugas administrasi..."
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>

                  {/* Lampiran Foto / PDF / Excel Bukti Tagihan Administrasi */}
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-100 text-[11px] font-bold text-zinc-700 cursor-pointer">
                      {uploadingRowAttach === 'admin' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Paperclip className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {editingRow.lampiran_administrasi_url
                          ? 'Ganti Foto/File Tagihan'
                          : 'Lampirkan Foto / PDF / Excel'}
                      </span>
                      <input
                        type="file"
                        accept={ALL_TAGIHAN_ACCEPT}
                        disabled={uploadingRowAttach === 'admin'}
                        onChange={(e) => handleUploadRowAttachment('admin', e)}
                        className="hidden"
                      />
                    </label>
                    {editingRow.lampiran_administrasi_url && (
                      <div className="inline-flex items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenPreviewDoc(
                              editingRow.lampiran_administrasi_url,
                              editingRow.lampiran_administrasi_nama
                            )
                          }
                          className="text-[#CD0B20] font-semibold hover:underline truncate max-w-[200px] cursor-pointer"
                        >
                          {editingRow.lampiran_administrasi_nama || 'Lihat Lampiran'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingRow((p) => ({
                              ...p,
                              lampiran_administrasi_url: '',
                              lampiran_administrasi_nama: '',
                            }))
                          }
                          className="text-zinc-400 hover:text-[#CD0B20] cursor-pointer"
                          title="Hapus lampiran"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-zinc-600">
                    <Wallet className="w-4 h-4 text-zinc-400" />
                    <span className="font-semibold">Status Administrasi &amp; Tracer (dikelola TU):</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {renderBadge('admin', editingRow)}
                    {renderBadge('tracer', editingRow)}
                  </div>
                </div>
              )}

              {/* 2. PERPUSTAKAAN */}
              <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#CD0B20]" />
                  <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-900">
                    2. Perpustakaan (Tagihan Buku / Bebas Perpustakaan)
                  </h4>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'belum_verifikasi', label: 'Belum Verif' },
                    { id: 'ada_tagihan', label: 'Ada Tagihan Buku' },
                    { id: 'bebas', label: 'Bebas Perpus ✓' },
                  ].map((opt) => (
                    <button
                      key={`prp-${opt.id}`}
                      type="button"
                      onClick={() =>
                        setEditingRow((p) => ({
                          ...p,
                          perpustakaan_status: opt.id,
                          tanggal_perpustakaan:
                            opt.id === 'bebas' && !p.tanggal_perpustakaan
                              ? new Date().toISOString().slice(0, 10)
                              : p.tanggal_perpustakaan,
                        }))
                      }
                      className={`h-9 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        editingRow.perpustakaan_status === opt.id
                          ? opt.id === 'bebas'
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                            : opt.id === 'ada_tagihan'
                            ? 'bg-red-50 border-[#CD0B20] text-[#CD0B20]'
                            : 'bg-zinc-200 border-zinc-500 text-zinc-900'
                          : 'bg-white border-zinc-200 text-zinc-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {editingRow.perpustakaan_status === 'ada_tagihan' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                      Rincian Buku Belum Kembali / Denda Perpustakaan
                    </label>
                    <textarea
                      rows={2}
                      value={editingRow.tagihan_perpustakaan_rincian}
                      onChange={(e) =>
                        setEditingRow((p) => ({
                          ...p,
                          tagihan_perpustakaan_rincian: e.target.value,
                        }))
                      }
                      placeholder="Contoh: Buku Pemrograman Web XII (1 eks) belum kembali · Denda Rp 15.000"
                      className="w-full p-2.5 text-xs bg-white border border-red-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                      Tanggal Bebas Perpustakaan
                    </label>
                    <input
                      type="date"
                      value={editingRow.tanggal_perpustakaan}
                      onChange={(e) =>
                        setEditingRow((p) => ({ ...p, tanggal_perpustakaan: e.target.value }))
                      }
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                      Nama Petugas Perpustakaan
                    </label>
                    <input
                      type="text"
                      list="kelola-petugas-datalist"
                      value={editingRow.petugas_perpustakaan}
                      onChange={(e) =>
                        setEditingRow((p) => ({ ...p, petugas_perpustakaan: e.target.value }))
                      }
                      placeholder="Nama petugas perpustakaan..."
                      className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                    />
                  </div>
                </div>

                {/* Lampiran Foto / PDF / Excel Bukti Tagihan Buku Perpus */}
                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-100 text-[11px] font-bold text-zinc-700 cursor-pointer">
                    {uploadingRowAttach === 'perpus' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Paperclip className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {editingRow.lampiran_perpustakaan_url
                        ? 'Ganti Foto/File Tagihan Buku'
                        : 'Lampirkan Foto / PDF / Excel'}
                    </span>
                    <input
                      type="file"
                      accept={ALL_TAGIHAN_ACCEPT}
                      disabled={uploadingRowAttach === 'perpus'}
                      onChange={(e) => handleUploadRowAttachment('perpus', e)}
                      className="hidden"
                    />
                  </label>
                  {editingRow.lampiran_perpustakaan_url && (
                    <div className="inline-flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenPreviewDoc(
                            editingRow.lampiran_perpustakaan_url,
                            editingRow.lampiran_perpustakaan_nama
                          )
                        }
                        className="text-emerald-700 font-semibold hover:underline truncate max-w-[200px] cursor-pointer"
                      >
                        {editingRow.lampiran_perpustakaan_nama || 'Lihat Lampiran'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingRow((p) => ({
                            ...p,
                            lampiran_perpustakaan_url: '',
                            lampiran_perpustakaan_nama: '',
                          }))
                        }
                        className="text-zinc-400 hover:text-[#CD0B20] cursor-pointer"
                        title="Hapus lampiran"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* 3. TRACER STUDY (Hanya untuk Admin TU) */}
              {!isPerpusOnly && (
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ExternalLink className="w-4 h-4 text-[#CD0B20]" />
                      <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-900">
                        3. Tracer Study (Mengisi Link)
                      </h4>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'belum', label: 'Belum Mengisi' },
                      { id: 'menunggu_verifikasi', label: 'Konfirmasi Masuk' },
                      { id: 'selesai', label: 'Sudah Mengisi ✓' },
                    ].map((opt) => (
                      <button
                        key={`trc-${opt.id}`}
                        type="button"
                        onClick={() =>
                          setEditingRow((p) => ({
                            ...p,
                            tracer_study_status: opt.id,
                            tanggal_tracer_study:
                              opt.id === 'selesai' && !p.tanggal_tracer_study
                                ? new Date().toISOString().slice(0, 10)
                                : p.tanggal_tracer_study,
                          }))
                        }
                        className={`h-9 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                          editingRow.tracer_study_status === opt.id
                            ? opt.id === 'selesai'
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                              : opt.id === 'menunggu_verifikasi'
                              ? 'bg-amber-50 border-amber-500 text-amber-900'
                              : 'bg-zinc-200 border-zinc-500 text-zinc-900'
                            : 'bg-white border-zinc-200 text-zinc-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Tanggal Verifikasi
                      </label>
                      <input
                        type="date"
                        value={editingRow.tanggal_tracer_study}
                        onChange={(e) =>
                          setEditingRow((p) => ({ ...p, tanggal_tracer_study: e.target.value }))
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Nama Petugas
                      </label>
                      <input
                        type="text"
                        list="kelola-petugas-datalist"
                        value={editingRow.petugas_tracer_study}
                        onChange={(e) =>
                          setEditingRow((p) => ({ ...p, petugas_tracer_study: e.target.value }))
                        }
                        placeholder="Nama petugas tracer study..."
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>

                  {editingRow.tracer_study_bukti_url && (
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-emerald-900">
                          Bukti Pengisian Tracer Study dari Siswa
                        </p>
                        <p className="text-[11px] text-emerald-700 truncate">
                          {editingRow.tracer_study_bukti_nama || 'Bukti Terlampir'}
                          {editingRow.tracer_study_bukti_catatan
                            ? ` · ${editingRow.tracer_study_bukti_catatan}`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenPreviewDoc(
                            editingRow.tracer_study_bukti_url,
                            editingRow.tracer_study_bukti_nama || 'Bukti Tracer Study'
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-white border border-emerald-300 text-xs font-bold text-emerald-700 hover:bg-emerald-50 shrink-0 cursor-pointer"
                      >
                        Lihat Bukti
                      </button>
                    </div>
                  )}
                </div>
              )}
            </form>

            <div className="px-6 py-3.5 border-t border-zinc-200 bg-zinc-50/50 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                form="edit-syarat-kelulusan-form"
                disabled={savingRow}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {savingRow ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{isPerpusOnly ? 'Simpan Tagihan Buku' : 'Simpan Status Kelulusan'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Upload Data Tagihan (Semua Format: PNG, JPG, PDF, Excel, Word, CSV + Import Massal) */}
      {uploadModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-zinc-950">
                    {isPerpusOnly
                      ? 'Upload Data Tagihan Buku Perpustakaan'
                      : 'Upload Data Tagihan Siswa / Alumni'}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Mendukung semua format: PNG, JPG, WEBP, PDF, Excel (.xlsx/.xls), Word (.doc/.docx), &amp; CSV.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                aria-label="Tutup modal upload"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tab Mode Upload */}
            <div className="px-6 pt-4 shrink-0">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-100 border border-zinc-200/80">
                <button
                  type="button"
                  onClick={() => {
                    setUploadModalTab('berkas');
                    setUploadErrorMsg('');
                  }}
                  className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    uploadModalTab === 'berkas'
                      ? 'bg-white text-emerald-800 shadow-xs border border-zinc-200/80'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Upload File / Foto (Semua Format)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUploadModalTab('tabel');
                    setUploadErrorMsg('');
                  }}
                  className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    uploadModalTab === 'tabel'
                      ? 'bg-white text-[#CD0B20] shadow-xs border border-zinc-200/80'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Import ke Tabel Siswa (CSV / Excel)</span>
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-6 space-y-4">
              {/* Pilih Jenis Tagihan */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Kategori Data Tagihan
                  </p>
                  {isPerpusOnly ? (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-800">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Tagihan Buku Perpustakaan (Pustakawan)</span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'administrasi', label: 'Tagihan Administrasi' },
                        { id: 'perpustakaan', label: 'Tagihan Buku Perpus' },
                        { id: 'all', label: 'Gabungan Semua' },
                      ].map((opt) => (
                        <button
                          key={`sc-${opt.id}`}
                          type="button"
                          onClick={() => setUploadScope(opt.id)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                            uploadScope === opt.id
                              ? 'bg-[#CD0B20] border-[#CD0B20] text-white'
                              : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {uploadModalTab === 'tabel' && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadTagihanTemplateCsv(
                        isPerpusOnly ? 'perpustakaan' : uploadScope,
                        defaultPetugasName
                      )
                    }
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold text-zinc-800 bg-white hover:bg-zinc-100 border border-zinc-300 rounded-lg transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Template CSV</span>
                  </button>
                )}
              </div>

              {uploadModalTab === 'berkas' ? (
                <div className="space-y-4">
                  {/* Dropzone Semua Format */}
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const dropped = e.dataTransfer?.files?.[0];
                      if (dropped) handlePickAnyFile(dropped);
                    }}
                    className="rounded-2xl border-2 border-dashed border-zinc-300 hover:border-emerald-400 bg-zinc-50/70 p-6 text-center transition-colors"
                  >
                    <input
                      ref={docFileInputRef}
                      type="file"
                      accept={ALL_TAGIHAN_ACCEPT}
                      onChange={(e) => {
                        const f = e.target?.files?.[0];
                        if (f) handlePickAnyFile(f);
                        if (e.target) e.target.value = '';
                      }}
                      className="hidden"
                    />

                    {pickedFile ? (
                      <div className="space-y-3">
                        {pickedPreviewUrl ? (
                          <img
                            src={pickedPreviewUrl}
                            alt="Pratinjau file"
                            className="max-h-48 mx-auto rounded-xl border border-zinc-200 shadow-xs object-contain bg-white"
                          />
                        ) : (
                          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                            {isPdfFileMeta(pickedFile.name, pickedFile.type) ? (
                              <FileText className="w-7 h-7 text-[#CD0B20]" />
                            ) : (
                              <FileSpreadsheet className="w-7 h-7 text-emerald-700" />
                            )}
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-bold text-zinc-900">{pickedFile.name}</p>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {formatFileSizeShort(pickedFile.size)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => docFileInputRef.current?.click()}
                            className="px-3 py-1.5 text-xs font-bold text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-100 rounded-lg cursor-pointer"
                          >
                            Ganti File
                          </button>
                          {(isImageFileMeta(pickedFile.name, pickedFile.type) ||
                            isPdfFileMeta(pickedFile.name, pickedFile.type) ||
                            isTextTableFileMeta(pickedFile.name)) && (
                            <button
                              type="button"
                              disabled={extractingAi}
                              onClick={handleScanFileWithAi}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg disabled:opacity-60 cursor-pointer"
                            >
                              {extractingAi ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {isTextTableFileMeta(pickedFile.name)
                                  ? 'Buka di Import Tabel Siswa'
                                  : extractingAi
                                  ? 'Memindai isi foto/PDF...'
                                  : 'Scan Otomatis ke Tabel Siswa (AI)'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                          <Upload className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-zinc-900">
                            Pilih atau seret file data tagihan ke sini
                          </p>
                          <p className="text-xs text-zinc-500 mt-1">
                            Bisa upload <strong>PNG, JPG, JPEG, WEBP, PDF, Excel (.xlsx/.xls), Word (.doc/.docx), maupun CSV</strong> (maks. 10 MB)
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => docFileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Pilih File dari Komputer / HP</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Judul & Keterangan Berkas */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Judul / Nama Dokumen
                      </label>
                      <input
                        type="text"
                        value={pickedTitle}
                        onChange={(e) => setPickedTitle(e.target.value)}
                        placeholder="Contoh: Daftar Tagihan Buku Kelas XII - Juni 2026"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Keterangan Singkat (Opsional)
                      </label>
                      <input
                        type="text"
                        value={pickedNotes}
                        onChange={(e) => setPickedNotes(e.target.value)}
                        placeholder="Contoh: Rekap buku paket belum dikembalikan"
                        className="w-full h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                      />
                    </div>
                  </div>

                  {uploadErrorMsg && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#CD0B20] font-semibold flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{uploadErrorMsg}</span>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Step 2: Upload File CSV atau Paste dari Excel */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold text-zinc-800">
                        Pilih File CSV/TSV atau Paste Langsung dari Excel
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
                          onChange={handleUploadFileSelected}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Pilih File CSV/TSV</span>
                        </button>
                        {uploadRawText && (
                          <button
                            type="button"
                            onClick={() => {
                              setUploadRawText('');
                              setUploadFileName('');
                              setUploadErrorMsg('');
                            }}
                            className="text-xs font-semibold text-zinc-500 hover:text-[#CD0B20] cursor-pointer"
                          >
                            Bersihkan
                          </button>
                        )}
                      </div>
                    </div>

                    {uploadFileName && (
                      <p className="text-[11px] text-emerald-700 font-semibold">
                        File dimuat: {uploadFileName}
                      </p>
                    )}

                    <textarea
                      rows={5}
                      value={uploadRawText}
                      onChange={(e) => {
                        setUploadRawText(e.target.value);
                        setUploadErrorMsg('');
                      }}
                      placeholder={
                        (isPerpusOnly ? 'perpustakaan' : uploadScope) === 'perpustakaan'
                          ? 'Tempel (Ctrl+V) baris dari Excel/Google Sheets atau pilih file CSV di atas.\nContoh header:\nNIS\tNISN\tNama Siswa\tKelas\tStatus Perpustakaan\tRincian Tagihan Buku'
                          : (isPerpusOnly ? 'perpustakaan' : uploadScope) === 'administrasi'
                          ? 'Tempel (Ctrl+V) baris dari Excel/Google Sheets atau pilih file CSV di atas.\nContoh header:\nNIS\tNISN\tNama Siswa\tKelas\tStatus Administrasi\tNominal Tagihan\tRincian Tagihan'
                          : 'Tempel (Ctrl+V) baris dari Excel/Google Sheets atau pilih file CSV di atas.\nContoh header:\nNIS\tNISN\tNama Siswa\tKelas\tStatus Administrasi\tNominal Tagihan\tRincian Administrasi\tStatus Perpustakaan\tRincian Tagihan Buku'
                      }
                      className="w-full p-3 text-xs font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
                    />
                  </div>

                  {uploadErrorMsg && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#CD0B20] font-semibold flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{uploadErrorMsg}</span>
                    </div>
                  )}

                  {uploadPreview && !uploadPreview.ok && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{uploadPreview.error}</span>
                    </div>
                  )}

                  {/* Step 3: Live Preview */}
                  {uploadPreview?.ok && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-800 font-bold">
                          Total terbaca: {uploadPreview.stats.total} siswa
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                          Cocok data siswa: {uploadPreview.stats.matched}
                        </span>
                        {uploadPreview.stats.created > 0 && (
                          <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 font-bold">
                            Data baru / alumni: {uploadPreview.stats.created}
                          </span>
                        )}
                        {uploadPreview.warnings.length > 0 && (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                            Peringatan: {uploadPreview.warnings.length}
                          </span>
                        )}
                      </div>

                      {uploadPreview.warnings.length > 0 && (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1 max-h-24 overflow-y-auto">
                          {uploadPreview.warnings.slice(0, 6).map((w, idx) => (
                            <p key={`uw-${idx}`}>• {w}</p>
                          ))}
                        </div>
                      )}

                      <div className="border border-zinc-200 rounded-xl overflow-hidden">
                        <div className="max-h-56 overflow-auto">
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead className="sticky top-0 bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-bold uppercase">
                              <tr>
                                <th className="py-2 px-3">Siswa</th>
                                <th className="py-2 px-2">NIS / NISN</th>
                                <th className="py-2 px-2">Status &amp; Tagihan</th>
                                <th className="py-2 px-3 text-right">Cocok</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100">
                              {uploadPreview.items.slice(0, 50).map((entry) => {
                                const p = entry.payload;
                                return (
                                  <tr key={`pv-${entry.rowNumber}`} className="hover:bg-zinc-50/70">
                                    <td className="py-2 px-3">
                                      <div className="font-semibold text-zinc-900">{p.nama || '-'}</div>
                                      <div className="text-zinc-500">{p.kelas || '-'}</div>
                                    </td>
                                    <td className="py-2 px-2 font-mono text-zinc-600 whitespace-nowrap">
                                      <div>{p.nis || '-'}</div>
                                      <div className="text-zinc-400">{p.nisn || '-'}</div>
                                    </td>
                                    <td className="py-2 px-2 space-y-1">
                                      {p.administrasi_status && (
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          {renderBadge('admin', p)}
                                          {p.tagihan_administrasi_rincian && (
                                            <span className="text-zinc-600">
                                              {p.tagihan_administrasi_rincian}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                      {p.perpustakaan_status && (
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          {renderBadge('perpus', p)}
                                          {p.tagihan_perpustakaan_rincian && (
                                            <span className="text-zinc-600">
                                              {p.tagihan_perpustakaan_rincian}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2 px-3 text-right whitespace-nowrap">
                                      {entry.matched ? (
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                                          Cocok
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-semibold">
                                          Baru
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        {uploadPreview.items.length > 50 && (
                          <div className="px-3 py-2 bg-zinc-50 border-t border-zinc-100 text-[11px] text-zinc-500">
                            Menampilkan 50 baris pertama dari total {uploadPreview.items.length} data.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-zinc-200 bg-zinc-50/50 flex items-center justify-between gap-2 shrink-0">
              <p className="text-[11px] text-zinc-500">
                {uploadModalTab === 'berkas'
                  ? 'Berkas yang diunggah langsung tersimpan di server & dapat dilihat/diunduh kapan saja.'
                  : 'Data lama yang tidak termasuk dalam kategori ini tetap aman dan tidak terhapus.'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                {uploadModalTab === 'berkas' ? (
                  <button
                    type="button"
                    onClick={handleUploadDocFileSubmit}
                    disabled={uploadingDocFile || !pickedFile}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {uploadingDocFile ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingDocFile ? 'Mengunggah...' : 'Simpan Berkas Tagihan'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCommitBulkUpload}
                    disabled={uploadingBatch || !uploadPreview?.ok}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {uploadingBatch ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>
                      Simpan &amp; Terapkan
                      {uploadPreview?.ok ? ` (${uploadPreview.stats.total} Data)` : ''}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
