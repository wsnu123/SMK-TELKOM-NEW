import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  GraduationCap,
  Link2,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Printer,
  RefreshCw,
  Upload,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { INITIAL_SISWA_INDIVIDU } from '../seeds/siswaIndividuSeed';
import { buildStudentDirectory } from '../utils/directoryAutoFill';
import {
  fetchKelulusanDirectory,
  loginKelulusanSiswa,
  submitKelulusanKonfirmasi,
  uploadAttachmentFile,
} from '../services/apiClient';

const LOCAL_KELULUSAN_STORAGE_KEY = 'smktelkom_syarat_kelulusan_v1';

function normalizeName(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ');
}

function normalizeId(raw) {
  return String(raw || '')
    .trim()
    .replace(/[^0-9a-zA-Z]/g, '')
    .toLowerCase();
}

function extractIdCandidates(raw) {
  const whole = normalizeId(raw);
  const segments = String(raw || '')
    .split(/[\/|,;\s]+/)
    .map((seg) => normalizeId(seg))
    .filter((seg) => seg.length >= 4);
  return Array.from(new Set([whole, ...segments].filter((x) => x.length >= 4)));
}

function resolveLoginId(student) {
  if (!student) return '';
  return String(student.nisn || student.nis || '').trim();
}

function matchesStudentId(student, rawId) {
  if (!student) return false;
  const candidates = extractIdCandidates(rawId);
  if (candidates.length === 0) return false;
  const sNisn = normalizeId(student.nisn);
  const sNis = normalizeId(student.nis);
  return candidates.some((cand) => (sNisn && sNisn === cand) || (sNis && sNis === cand));
}

function isGraduatingTier(student) {
  const tingkat = String(student?.tingkat || '').toUpperCase();
  const kelas = String(student?.kelas || '').toUpperCase();
  return (
    tingkat === 'XII' ||
    tingkat === 'ALUMNI' ||
    kelas.startsWith('XII') ||
    kelas.includes('ALUMNI')
  );
}

function mergeStudentDirectorySources(siswaIndividuList = [], localSyarat = [], serverDirectory = []) {
  const baseList =
    Array.isArray(siswaIndividuList) && siswaIndividuList.length > 0
      ? siswaIndividuList
      : INITIAL_SISWA_INDIVIDU;

  const extraLocal = (Array.isArray(localSyarat) ? localSyarat : []).filter(
    (r) => r && r.id !== 'settings-tracer-study' && r.record_type !== 'config'
  );
  const extraServer = Array.isArray(serverDirectory) ? serverDirectory : [];

  const merged = [];
  const byNisn = new Map();
  const byNis = new Map();
  const byName = new Map();

  const register = (row, preferOverride = false) => {
    if (!row) return;
    const nama = String(row.nama || '').trim();
    const nis = String(row.nis || '').trim();
    const nisn = String(row.nisn || '').trim();
    const kelas = String(row.kelas || '').trim();
    const tingkat = String(row.tingkat || '').trim();
    if (!nama || (!nis && !nisn)) return;

    const nisnKey = normalizeId(nisn);
    const nisKey = normalizeId(nis);
    const nameKey = normalizeName(nama);

    const existing =
      (nisnKey && byNisn.get(nisnKey)) ||
      (nisKey && byNis.get(nisKey)) ||
      (nameKey && byName.get(nameKey)) ||
      null;

    if (existing) {
      if (nisn && (preferOverride || !existing.nisn)) existing.nisn = nisn;
      if (nis && (preferOverride || !existing.nis)) existing.nis = nis;
      if (kelas && (preferOverride || !existing.kelas)) existing.kelas = kelas;
      if (tingkat && (preferOverride || !existing.tingkat)) existing.tingkat = tingkat;
      if (nisnKey) byNisn.set(nisnKey, existing);
      if (nisKey) byNis.set(nisKey, existing);
      if (nameKey) byName.set(nameKey, existing);
      return;
    }

    const entry = {
      id: String(row.id || `siswa-${nisnKey || nisKey || merged.length}`),
      nama,
      kelas,
      tingkat,
      nis,
      nisn,
      program_keahlian: String(row.program_keahlian || '').trim(),
      kode_program: String(row.kode_program || '').trim(),
      no_hp: String(row.no_hp || '').trim(),
    };
    merged.push(entry);
    if (nisnKey) byNisn.set(nisnKey, entry);
    if (nisKey) byNis.set(nisKey, entry);
    if (nameKey) byName.set(nameKey, entry);
  };

  for (const s of baseList) register(s, false);
  for (const s of extraServer) register(s, true);
  for (const r of extraLocal) register(r, true);

  return merged;
}

function searchStudentsByName(allStudents, rawQuery, limit = 8) {
  const q = normalizeName(rawQuery);
  if (q.length < 2) return [];
  const qWords = q.split(' ').filter(Boolean);
  const scored = [];

  for (const student of allStudents) {
    const norm = normalizeName(student.nama);
    if (!norm) continue;
    let tier = -1;
    if (norm === q) {
      tier = 0;
    } else if (norm.startsWith(q)) {
      tier = 1;
    } else {
      const words = norm.split(' ').filter(Boolean);
      if (qWords.every((w) => words.some((sw) => sw.startsWith(w)))) {
        tier = 2;
      } else if (norm.includes(q)) {
        tier = 3;
      } else if (qWords.every((w) => norm.includes(w))) {
        tier = 4;
      }
    }
    if (tier >= 0) {
      scored.push({
        student,
        tier,
        gradRank: isGraduatingTier(student) ? 0 : 1,
      });
    }
  }

  scored.sort(
    (a, b) =>
      a.tier - b.tier ||
      a.gradRank - b.gradRank ||
      a.student.nama.localeCompare(b.student.nama, 'id')
  );
  return scored.slice(0, limit).map((x) => x.student);
}

function searchStudentsById(allStudents, rawQuery, limit = 8) {
  const q = normalizeId(rawQuery);
  if (q.length < 2) return [];
  const scored = [];

  for (const student of allStudents) {
    const nisnNorm = normalizeId(student.nisn);
    const nisNorm = normalizeId(student.nis);
    if (!nisnNorm && !nisNorm) continue;

    let tier = -1;
    if ((nisnNorm && nisnNorm === q) || (nisNorm && nisNorm === q)) {
      tier = 0;
    } else if ((nisnNorm && nisnNorm.startsWith(q)) || (nisNorm && nisNorm.startsWith(q))) {
      tier = 1;
    } else if ((nisnNorm && nisnNorm.includes(q)) || (nisNorm && nisNorm.includes(q))) {
      tier = 2;
    }

    if (tier >= 0) {
      scored.push({
        student,
        tier,
        gradRank: isGraduatingTier(student) ? 0 : 1,
      });
    }
  }

  scored.sort(
    (a, b) =>
      a.tier - b.tier ||
      a.gradRank - b.gradRank ||
      a.student.nama.localeCompare(b.student.nama, 'id')
  );
  return scored.slice(0, limit).map((x) => x.student);
}

function doesNameMatch(recordName, inputName) {
  const rec = normalizeName(recordName);
  const inp = normalizeName(inputName);
  if (!rec || inp.length < 3) return false;
  if (rec === inp) return true;
  const recWords = rec.split(' ').filter(Boolean);
  const inpWords = inp.split(' ').filter(Boolean);
  if (inpWords.length === 0) return false;
  return inpWords.every((w) => recWords.some((rw) => rw === w || (w.length >= 3 && rw.startsWith(w))));
}

function normalizeHttpUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

function formatDateShort(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return clean;
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${Number(m[3])} ${bulan[Number(m[2]) - 1] || m[2]} ${m[1]}`;
}

function readLocalSyaratList() {
  try {
    const raw = window.localStorage.getItem(LOCAL_KELULUSAN_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function fallbackLocalLogin({ nama, nisn, siswaIndividuList = [] }) {
  const idCandidates = extractIdCandidates(nisn);
  const cleanId = idCandidates[0] || normalizeId(nisn);
  const localSyarat = readLocalSyaratList();
  const configRow =
    localSyarat.find((r) => r.id === 'settings-tracer-study' || r.record_type === 'config') || null;
  const tracerConfig = {
    tracer_study_url: String(configRow?.tracer_study_url || '').trim(),
    tracer_study_label:
      String(configRow?.tracer_study_label || '').trim() ||
      'Formulir Tracer Study Lulusan SMK Telkom Purwokerto',
    tracer_study_catatan:
      String(configRow?.tracer_study_catatan || '').trim() ||
      'Wajib mengisi link Tracer Study sebelum pengambilan ijazah / dokumen kelulusan di Tata Usaha.',
    tahun_lulus_aktif: String(configRow?.tahun_lulus_aktif || '2026').trim(),
  };

  const siswaPool =
    Array.isArray(siswaIndividuList) && siswaIndividuList.length > 0
      ? siswaIndividuList
      : INITIAL_SISWA_INDIVIDU;
  const matchRow = (r) => {
    const rNisn = normalizeId(r.nisn);
    const rNis = normalizeId(r.nis);
    const idOk = idCandidates.some(
      (cand) => (rNisn && rNisn === cand) || (rNis && rNis === cand)
    );
    return idOk && doesNameMatch(r.nama, nama);
  };

  const matchedSyarat =
    localSyarat.find((r) => r.id !== 'settings-tracer-study' && r.record_type !== 'config' && matchRow(r)) ||
    null;
  const matchedSiswa = siswaPool.find(matchRow) || null;
  if (!matchedSyarat && !matchedSiswa) return null;

  const student = {
    id: String(matchedSiswa?.id || matchedSyarat?.id || `kelulusan-${cleanId}`),
    nama: String(matchedSyarat?.nama || matchedSiswa?.nama || nama).trim(),
    kelas: String(matchedSyarat?.kelas || matchedSiswa?.kelas || '').trim(),
    nis: String(matchedSyarat?.nis || matchedSiswa?.nis || '').trim(),
    nisn: String(matchedSyarat?.nisn || matchedSiswa?.nisn || '').trim(),
    program_keahlian: String(matchedSyarat?.program_keahlian || matchedSiswa?.program_keahlian || '').trim(),
    no_hp: String(matchedSyarat?.no_hp || matchedSiswa?.no_hp || '').trim(),
  };

  const kelulusan = {
    id: String(matchedSyarat?.id || `kelulusan-${cleanId}`),
    ...student,
    administrasi_status: String(matchedSyarat?.administrasi_status || 'belum_verifikasi'),
    tagihan_administrasi_nominal: String(matchedSyarat?.tagihan_administrasi_nominal || ''),
    tagihan_administrasi_rincian: String(matchedSyarat?.tagihan_administrasi_rincian || ''),
    tanggal_administrasi: String(matchedSyarat?.tanggal_administrasi || ''),
    petugas_administrasi: String(matchedSyarat?.petugas_administrasi || ''),
    perpustakaan_status: String(matchedSyarat?.perpustakaan_status || 'belum_verifikasi'),
    tagihan_perpustakaan_rincian: String(matchedSyarat?.tagihan_perpustakaan_rincian || ''),
    tanggal_perpustakaan: String(matchedSyarat?.tanggal_perpustakaan || ''),
    petugas_perpustakaan: String(matchedSyarat?.petugas_perpustakaan || ''),
    tracer_study_status: String(matchedSyarat?.tracer_study_status || 'belum'),
    tracer_study_link_override: String(matchedSyarat?.tracer_study_link_override || ''),
    tracer_study_bukti_catatan: String(matchedSyarat?.tracer_study_bukti_catatan || ''),
    tracer_study_bukti_url: String(matchedSyarat?.tracer_study_bukti_url || ''),
    tracer_study_bukti_nama: String(matchedSyarat?.tracer_study_bukti_nama || ''),
    tanggal_tracer_study: String(matchedSyarat?.tanggal_tracer_study || ''),
    petugas_tracer_study: String(matchedSyarat?.petugas_tracer_study || ''),
  };

  return { student, kelulusan, tracerConfig };
}

export default function KartuSyaratIjazahPortal({
  onBack,
  onPreviewKartuIjazah = null,
  siswaIndividuList = [],
}) {
  // Login state
  const [loginNama, setLoginNama] = useState('');
  const [loginNisn, setLoginNisn] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [serverDirectory, setServerDirectory] = useState([]);
  const [activeDropdown, setActiveDropdown] = useState(null); // 'nama' | 'nisn' | null
  const [highlightIndex, setHighlightIndex] = useState(-1);

  // Muat direktori terbaru dari server (agar alumni / NISN terbaru ikut auto-isi)
  useEffect(() => {
    let active = true;
    fetchKelulusanDirectory()
      .then((items) => {
        if (active && Array.isArray(items) && items.length > 0) {
          setServerDirectory(items);
        }
      })
      .catch(() => {
        // Fallback otomatis memakai data siswa lokal / seed
      });
    return () => {
      active = false;
    };
  }, []);

  const mergedStudentList = useMemo(
    () =>
      mergeStudentDirectorySources(
        siswaIndividuList,
        readLocalSyaratList(),
        serverDirectory
      ),
    [siswaIndividuList, serverDirectory]
  );

  const { allStudents, findStudentByName, findStudentByNisOrNisn } = useMemo(
    () => buildStudentDirectory(mergedStudentList),
    [mergedStudentList]
  );

  const byNormalizedName = useMemo(() => {
    const map = new Map();
    for (const s of allStudents) {
      const key = normalizeName(s.nama);
      if (key && !map.has(key)) {
        map.set(key, s);
      }
    }
    return map;
  }, [allStudents]);

  const findExactStudentByName = (rawName) => {
    const exact = findStudentByName(rawName);
    if (exact) return exact;
    const key = normalizeName(rawName);
    if (!key) return null;
    return byNormalizedName.get(key) || null;
  };

  // Jika direktori server baru datang saat user sudah mengisi salah satu kolom, lengkapi otomatis
  useEffect(() => {
    if (serverDirectory.length === 0) return;
    if (loginNama.trim() && !loginNisn.trim()) {
      const matched = findExactStudentByName(loginNama);
      const autoId = resolveLoginId(matched);
      if (autoId) setLoginNisn(autoId);
    } else if (loginNisn.trim() && !loginNama.trim()) {
      const matched = findStudentByNisOrNisn(loginNisn);
      if (matched?.nama) setLoginNama(matched.nama);
    }
  }, [serverDirectory]);

  const namaSuggestions = useMemo(
    () => searchStudentsByName(allStudents, loginNama, 8),
    [allStudents, loginNama]
  );

  const nisnSuggestions = useMemo(
    () => searchStudentsById(allStudents, loginNisn, 8),
    [allStudents, loginNisn]
  );

  const matchedStudent = useMemo(() => {
    const normNama = normalizeName(loginNama);
    if (!normNama || !loginNisn.trim()) return null;
    const byId = findStudentByNisOrNisn(loginNisn);
    if (byId && normalizeName(byId.nama) === normNama) return byId;
    const byName = findExactStudentByName(loginNama);
    if (byName && matchesStudentId(byName, loginNisn)) return byName;
    return null;
  }, [loginNama, loginNisn, findStudentByNisOrNisn, findStudentByName, byNormalizedName]);

  const handleSelectStudent = (picked) => {
    if (!picked) return;
    setLoginNama(picked.nama);
    const autoId = resolveLoginId(picked);
    if (autoId) setLoginNisn(autoId);
    setActiveDropdown(null);
    setHighlightIndex(-1);
    if (loginError) setLoginError('');
  };

  const handleNamaChange = (nextValue) => {
    setLoginNama(nextValue);
    if (loginError) setLoginError('');
    setHighlightIndex(-1);

    const exact = findExactStudentByName(nextValue);
    if (exact) {
      const autoId = resolveLoginId(exact);
      if (autoId) setLoginNisn(autoId);
      const nextMatches = searchStudentsByName(allStudents, nextValue, 2);
      setActiveDropdown(nextMatches.length > 1 ? 'nama' : null);
      return;
    }

    setActiveDropdown(normalizeName(nextValue).length >= 2 ? 'nama' : null);
  };

  const handleNamaBlur = () => {
    const exact = findExactStudentByName(loginNama);
    if (exact) {
      if (loginNama !== exact.nama) setLoginNama(exact.nama);
      const autoId = resolveLoginId(exact);
      if (autoId && !loginNisn.trim()) setLoginNisn(autoId);
    } else if (normalizeName(loginNama).length >= 3 && !loginNisn.trim()) {
      const matches = searchStudentsByName(allStudents, loginNama, 2);
      if (matches.length === 1) {
        setLoginNama(matches[0].nama);
        const autoId = resolveLoginId(matches[0]);
        if (autoId) setLoginNisn(autoId);
      }
    }
    setActiveDropdown((prev) => (prev === 'nama' ? null : prev));
    setHighlightIndex(-1);
  };

  const handleNisnChange = (nextValue) => {
    setLoginNisn(nextValue);
    if (loginError) setLoginError('');
    setHighlightIndex(-1);

    const exact = findStudentByNisOrNisn(nextValue);
    if (exact) {
      if (exact.nama) setLoginNama(exact.nama);
      const nextMatches = searchStudentsById(allStudents, nextValue, 2);
      setActiveDropdown(nextMatches.length > 1 ? 'nisn' : null);
      return;
    }

    setActiveDropdown(normalizeId(nextValue).length >= 2 ? 'nisn' : null);
  };

  const handleNisnBlur = () => {
    const exact = findStudentByNisOrNisn(loginNisn);
    if (exact) {
      if (exact.nama && !loginNama.trim()) setLoginNama(exact.nama);
    } else if (normalizeId(loginNisn).length >= 4 && !loginNama.trim()) {
      const matches = searchStudentsById(allStudents, loginNisn, 2);
      if (matches.length === 1) {
        const autoId = resolveLoginId(matches[0]);
        if (autoId) setLoginNisn(autoId);
        if (matches[0].nama) setLoginNama(matches[0].nama);
      }
    }
    setActiveDropdown((prev) => (prev === 'nisn' ? null : prev));
    setHighlightIndex(-1);
  };

  const handleAutocompleteKeyDown = (e, field, suggestions) => {
    if (activeDropdown !== field || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setActiveDropdown(null);
      setHighlightIndex(-1);
    } else if (e.key === 'Enter') {
      if (highlightIndex >= 0 && suggestions[highlightIndex]) {
        e.preventDefault();
        handleSelectStudent(suggestions[highlightIndex]);
      } else if (
        suggestions.length === 1 &&
        ((field === 'nama' && !loginNisn.trim()) || (field === 'nisn' && !loginNama.trim()))
      ) {
        e.preventDefault();
        handleSelectStudent(suggestions[0]);
      }
    }
  };

  // Authenticated state & halaman aktif ('menu' | 'administrasi' | 'perpustakaan' | 'tracer-study')
  const [sessionCreds, setSessionCreds] = useState(null);
  const [student, setStudent] = useState(null);
  const [kelulusan, setKelulusan] = useState(null);
  const [tracerConfig, setTracerConfig] = useState(null);
  const [activePage, setActivePage] = useState('menu');
  const [refreshing, setRefreshing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [tracerProofFile, setTracerProofFile] = useState(null);
  const [tracerProofNote, setTracerProofNote] = useState('');
  const [uploadingTracerProof, setUploadingTracerProof] = useState(false);
  const [tracerProofError, setTracerProofError] = useState('');
  const [tracerProofSuccess, setTracerProofSuccess] = useState('');

  const hydrateSession = (res, creds) => {
    setSessionCreds(creds);
    setStudent(res.student);
    setKelulusan(res.kelulusan);
    setTracerConfig(res.tracerConfig || {});
    setTracerProofNote(String(res.kelulusan?.tracer_study_bukti_catatan || ''));
  };

  const handleUploadTracerProof = async (e) => {
    e.preventDefault();
    if (!sessionCreds || !student) return;
    setTracerProofError('');
    setTracerProofSuccess('');

    if (!tracerProofFile && !kelulusan?.tracer_study_bukti_url) {
      setTracerProofError('Pilih foto screenshot atau file PDF bukti pengisian Tracer Study terlebih dahulu.');
      return;
    }

    setUploadingTracerProof(true);
    try {
      let uploaded = null;
      if (tracerProofFile) {
        uploaded = await uploadAttachmentFile(tracerProofFile);
      }
      const res = await submitKelulusanKonfirmasi({
        nama: sessionCreds.nama || student.nama,
        nisn: sessionCreds.nisn || student.nisn || student.nis,
        tracer_sudah_isi: true,
        tracer_bukti_catatan: tracerProofNote.trim(),
        berkas_url: uploaded?.url || kelulusan?.tracer_study_bukti_url || '',
        berkas_nama: uploaded?.name || kelulusan?.tracer_study_bukti_nama || '',
        berkas_tipe: uploaded?.type || '',
      });
      if (res?.kelulusan) {
        setKelulusan(res.kelulusan);
      } else {
        setKelulusan((prev) => ({
          ...prev,
          tracer_study_status:
            prev?.tracer_study_status === 'selesai' ? 'selesai' : 'menunggu_verifikasi',
          tracer_study_bukti_url: uploaded?.url || prev?.tracer_study_bukti_url || '',
          tracer_study_bukti_nama: uploaded?.name || prev?.tracer_study_bukti_nama || '',
          tracer_study_bukti_catatan: tracerProofNote.trim(),
        }));
      }
      setTracerProofFile(null);
      setTracerProofSuccess('Bukti pengisian Tracer Study berhasil diunggah & dikirim ke Tata Usaha.');
    } catch (err) {
      setTracerProofError(err?.message || 'Gagal mengunggah bukti Tracer Study. Silakan coba lagi.');
    } finally {
      setUploadingTracerProof(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setActiveDropdown(null);
    let cleanNama = loginNama.trim();
    let cleanNisn = loginNisn.trim();

    // Auto-lengkapi jika salah satu kolom belum sempat terisi sebelum klik Masuk
    if (cleanNama.length >= 3 && !cleanNisn) {
      const exact = findExactStudentByName(cleanNama);
      const uniqueMatches = exact ? [exact] : searchStudentsByName(allStudents, cleanNama, 2);
      if (uniqueMatches.length === 1) {
        cleanNama = uniqueMatches[0].nama;
        cleanNisn = resolveLoginId(uniqueMatches[0]);
        setLoginNama(cleanNama);
        setLoginNisn(cleanNisn);
      }
    } else if (normalizeId(cleanNisn).length >= 4 && !cleanNama) {
      const exact = findStudentByNisOrNisn(cleanNisn);
      const uniqueMatches = exact ? [exact] : searchStudentsById(allStudents, cleanNisn, 2);
      if (uniqueMatches.length === 1) {
        cleanNama = uniqueMatches[0].nama;
        cleanNisn = resolveLoginId(uniqueMatches[0]) || cleanNisn;
        setLoginNama(cleanNama);
        setLoginNisn(cleanNisn);
      }
    }

    if (cleanNama.length < 3) {
      setLoginError('Masukkan Nama Siswa minimal 3 huruf sesuai data sekolah.');
      return;
    }
    if (normalizeId(cleanNisn).length < 4) {
      setLoginError('Masukkan NISN / NIS yang valid (minimal 4 angka).');
      return;
    }

    setLoginLoading(true);
    try {
      const res = await loginKelulusanSiswa({ nama: cleanNama, nisn: cleanNisn });
      hydrateSession(res, { nama: cleanNama, nisn: cleanNisn });
      setActivePage('menu');
    } catch (err) {
      if (!err?.status || err.status >= 500) {
        const localRes = fallbackLocalLogin({
          nama: cleanNama,
          nisn: cleanNisn,
          siswaIndividuList: mergedStudentList,
        });
        if (localRes) {
          hydrateSession(localRes, { nama: cleanNama, nisn: cleanNisn });
          setActivePage('menu');
          return;
        }
      }
      setLoginError(
        err?.message ||
          'Nama Siswa dan NISN/NIS tidak cocok dengan data sekolah. Periksa kembali penulisan Anda.'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRefresh = async () => {
    if (!sessionCreds) return;
    setRefreshing(true);
    try {
      const res = await loginKelulusanSiswa(sessionCreds);
      hydrateSession(res, sessionCreds);
    } catch {
      // Abaikan jika refresh sementara gagal
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = () => {
    setSessionCreds(null);
    setStudent(null);
    setKelulusan(null);
    setTracerConfig(null);
    setActivePage('menu');
    setLoginError('');
  };

  const handleCopyLink = async (url) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Abaikan
    }
  };

  const buildPreviewSuratPayload = () => {
    if (!student || !kelulusan) return null;
    const adminDone = kelulusan.administrasi_status === 'lunas';
    const perpusDone = kelulusan.perpustakaan_status === 'bebas';
    const tracerDone = kelulusan.tracer_study_status === 'selesai';
    if (!adminDone || !perpusDone || !tracerDone) return null;
    const effectiveTracerUrl =
      kelulusan.tracer_study_link_override || tracerConfig?.tracer_study_url || '';
    return {
      kode_formulir: 'kartu-syarat-ijazah',
      jenis_template: 'kartu_syarat_ijazah',
      jenis_layanan: 'Kartu Syarat Pengambilan Ijazah Kelulusan',
      nama: student.nama,
      nama_pengirim: student.nama,
      kelas: student.kelas,
      nis: student.nis,
      nisn: student.nisn,
      verifikasi_kelulusan: {
        administrasi: {
          done: adminDone,
          status_code: kelulusan.administrasi_status,
          tagihan_nominal: kelulusan.tagihan_administrasi_nominal,
          tagihan_rincian: kelulusan.tagihan_administrasi_rincian,
          tanggal: kelulusan.tanggal_administrasi,
          petugas: kelulusan.petugas_administrasi,
        },
        perpustakaan: {
          done: perpusDone,
          status_code: kelulusan.perpustakaan_status,
          tagihan_rincian: kelulusan.tagihan_perpustakaan_rincian,
          tanggal: kelulusan.tanggal_perpustakaan,
          petugas: kelulusan.petugas_perpustakaan,
        },
        tracer_study: {
          done: tracerDone,
          status_code: kelulusan.tracer_study_status,
          link: kelulusan.tracer_study_bukti_catatan || effectiveTracerUrl,
          tanggal: kelulusan.tanggal_tracer_study,
          petugas: kelulusan.petugas_tracer_study,
        },
      },
    };
  };

  // ==================== HALAMAN 1: LOGIN SISWA (NAMA SISWA & NISN) ====================
  if (!student || !kelulusan) {
    const showNamaDropdown = activeDropdown === 'nama' && namaSuggestions.length > 0;
    const showNisnDropdown = activeDropdown === 'nisn' && nisnSuggestions.length > 0;

    return (
      <div className="max-w-md mx-auto py-2 sm:py-4">
        <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-sm">
          <div className="px-6 pt-6 pb-5 border-b border-zinc-100 rounded-t-2xl text-center space-y-2.5 bg-gradient-to-b from-red-50/40 to-white">
            <img
              src="/logo-smk-telkom.png"
              alt="SMK Telkom Purwokerto"
              className="h-9 w-auto object-contain mx-auto"
            />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-950">
                Login Siswa &amp; Alumni
              </h2>
              <p className="text-xs text-zinc-500 mt-1">
                Kartu Syarat Pengambilan Ijazah Kelulusan
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} noValidate className="p-6 space-y-4">
            {loginError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#CD0B20] flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="kspi-login-nama"
                className="block text-xs font-semibold text-zinc-800 mb-1.5"
              >
                Nama Siswa <span className="text-[#CD0B20]">*</span>
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="kspi-login-nama"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="words"
                  role="combobox"
                  aria-expanded={showNamaDropdown}
                  aria-controls="kspi-nama-suggestions"
                  aria-autocomplete="list"
                  value={loginNama}
                  onFocus={() => {
                    if (normalizeName(loginNama).length >= 2 && !matchedStudent) {
                      setActiveDropdown('nama');
                    }
                  }}
                  onChange={(e) => handleNamaChange(e.target.value)}
                  onBlur={handleNamaBlur}
                  onKeyDown={(e) => handleAutocompleteKeyDown(e, 'nama', namaSuggestions)}
                  placeholder="Ketik nama siswa (NISN terisi otomatis)"
                  className="w-full h-11 pl-10 pr-9 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
                {loginNama && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setLoginNama('');
                      setLoginNisn('');
                      setActiveDropdown(null);
                      setHighlightIndex(-1);
                      setLoginError('');
                    }}
                    aria-label="Hapus nama siswa"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                {showNamaDropdown && (
                  <ul
                    id="kspi-nama-suggestions"
                    role="listbox"
                    className="absolute left-0 right-0 top-full mt-1.5 max-h-60 overflow-y-auto bg-white rounded-xl border border-zinc-200 shadow-lg divide-y divide-zinc-100 z-30"
                  >
                    {namaSuggestions.map((s, idx) => {
                      const displayId = resolveLoginId(s);
                      const idDetail =
                        s.nisn && s.nis
                          ? `NISN ${s.nisn} · NIS ${s.nis}`
                          : displayId
                          ? `${s.nisn ? 'NISN' : 'NIS'} ${displayId}`
                          : 'NIS/NISN belum diisi';
                      const isActive = idx === highlightIndex;
                      return (
                        <li key={`nama-opt-${s.id}`} role="option" aria-selected={isActive}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelectStudent(s)}
                            className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isActive ? 'bg-red-50 text-[#CD0B20]' : 'hover:bg-zinc-50 text-zinc-900'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs sm:text-[13px] font-semibold truncate">
                                {s.nama}
                              </p>
                              <p className="text-[11px] text-zinc-500 font-mono truncate">
                                {idDetail}
                              </p>
                            </div>
                            {s.kelas && (
                              <span className="shrink-0 px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 text-[10.5px] font-semibold">
                                {s.kelas}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="kspi-login-nisn"
                className="block text-xs font-semibold text-zinc-800 mb-1.5"
              >
                NISN <span className="text-[#CD0B20]">*</span>
              </label>
              <div className="relative">
                <GraduationCap
                  className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="kspi-login-nisn"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  role="combobox"
                  aria-expanded={showNisnDropdown}
                  aria-controls="kspi-nisn-suggestions"
                  aria-autocomplete="list"
                  value={loginNisn}
                  onFocus={() => {
                    if (normalizeId(loginNisn).length >= 2 && !matchedStudent) {
                      setActiveDropdown('nisn');
                    }
                  }}
                  onChange={(e) => handleNisnChange(e.target.value)}
                  onBlur={handleNisnBlur}
                  onKeyDown={(e) => handleAutocompleteKeyDown(e, 'nisn', nisnSuggestions)}
                  placeholder="Ketik NISN / NIS (Nama terisi otomatis)"
                  className="w-full h-11 pl-10 pr-9 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
                {loginNisn && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setLoginNisn('');
                      setLoginNama('');
                      setActiveDropdown(null);
                      setHighlightIndex(-1);
                      setLoginError('');
                    }}
                    aria-label="Hapus NISN siswa"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                {showNisnDropdown && (
                  <ul
                    id="kspi-nisn-suggestions"
                    role="listbox"
                    className="absolute left-0 right-0 top-full mt-1.5 max-h-60 overflow-y-auto bg-white rounded-xl border border-zinc-200 shadow-lg divide-y divide-zinc-100 z-30"
                  >
                    {nisnSuggestions.map((s, idx) => {
                      const displayId = resolveLoginId(s);
                      const idHeading =
                        s.nisn && s.nis ? `${s.nisn} · NIS ${s.nis}` : displayId;
                      const isActive = idx === highlightIndex;
                      return (
                        <li key={`nisn-opt-${s.id}`} role="option" aria-selected={isActive}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelectStudent(s)}
                            className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isActive ? 'bg-red-50 text-[#CD0B20]' : 'hover:bg-zinc-50 text-zinc-900'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-mono font-bold truncate">
                                {idHeading}
                              </p>
                              <p className="text-[11px] text-zinc-600 truncate">{s.nama}</p>
                            </div>
                            {s.kelas && (
                              <span className="shrink-0 px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 text-[10.5px] font-semibold">
                                {s.kelas}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 mt-1.5">
                Isi Nama Siswa atau NISN/NIS — kolom lainnya akan terisi otomatis.
              </p>
            </div>

            {matchedStudent && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Terisi otomatis: <strong>{matchedStudent.nama}</strong>
                  {matchedStudent.kelas ? ` · ${matchedStudent.kelas}` : ''}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loginLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Memeriksa Data...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Masuk</span>
                </>
              )}
            </button>

            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-white border border-zinc-300/95 shadow-2xs text-xs sm:text-sm font-bold text-zinc-800 hover:border-[#CD0B20] hover:text-[#CD0B20] hover:bg-red-50/50 active:scale-[0.98] transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Kembali ke Menu Siswa &amp; Alumni</span>
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  // Status ringkas untuk badge & syarat cetak kartu
  const adminStatus = kelulusan.administrasi_status || 'belum_verifikasi';
  const perpusStatus = kelulusan.perpustakaan_status || 'belum_verifikasi';
  const tracerStatus = kelulusan.tracer_study_status || 'belum';
  const adminDone = adminStatus === 'lunas';
  const perpusDone = perpusStatus === 'bebas';
  const tracerDone = tracerStatus === 'selesai';
  const completedCount = [adminDone, perpusDone, tracerDone].filter(Boolean).length;
  const isAllComplete = adminDone && perpusDone && tracerDone;
  const missingRequirements = [
    !adminDone ? 'Administrasi' : null,
    !perpusDone ? 'Perpustakaan' : null,
    !tracerDone ? 'Tracer Study' : null,
  ].filter(Boolean);
  const effectiveTracerUrl = normalizeHttpUrl(
    kelulusan.tracer_study_link_override || tracerConfig?.tracer_study_url || ''
  );

  const handlePrintKartu = () => {
    if (!isAllComplete || !onPreviewKartuIjazah) return;
    const payload = buildPreviewSuratPayload();
    if (payload) onPreviewKartuIjazah(payload);
  };

  // Header Identitas Siswa (selalu tampil rapi di atas menu 3 tombol maupun 3 halaman terpisah)
  const renderStudentHeader = () => (
    <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-2xs px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-[#CD0B20] flex items-center justify-center shrink-0">
          <GraduationCap className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-sm sm:text-base font-bold text-zinc-950 truncate">
            {student.nama}
          </h2>
          <p className="text-xs text-zinc-500 truncate">
            {student.kelas ? `Kelas ${student.kelas}` : 'Siswa / Alumni'}
            {student.nis ? ` · NIS ${student.nis}` : ''}
            {student.nisn ? ` · NISN ${student.nisn}` : ''}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-lg transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span className="hidden sm:inline">Segarkan</span>
        </button>
        {onPreviewKartuIjazah &&
          (isAllComplete ? (
            <button
              type="button"
              onClick={handlePrintKartu}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cetak Kartu</span>
            </button>
          ) : (
            <button
              type="button"
              disabled
              aria-disabled="true"
              title={`Cetak Kartu aktif setelah semua syarat lengkap. Belum lengkap: ${missingRequirements.join(', ')}`}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-zinc-400 bg-zinc-100 border border-zinc-200 rounded-lg cursor-not-allowed"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cetak Kartu ({completedCount}/3)</span>
            </button>
          ))}
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-zinc-600 hover:text-[#CD0B20] bg-white hover:bg-red-50 border border-zinc-200 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  // ==================== HALAMAN 2: MENU 3 TOMBOL (ADMINISTRASI | PERPUSTAKAAN | TRACER STUDY) ====================
  if (activePage === 'menu') {
    const menuItems = [
      {
        id: 'administrasi',
        number: '01',
        title: 'Administrasi',
        desc: 'Cek status tagihan administrasi / keuangan sekolah untuk syarat pengambilan ijazah.',
        Icon: Wallet,
        badge:
          adminStatus === 'lunas'
            ? { label: 'Lunas', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
            : adminStatus === 'ada_tagihan'
            ? { label: 'Ada Tagihan', cls: 'bg-red-50 text-[#CD0B20] border-red-200' }
            : { label: 'Cek Status', cls: 'bg-zinc-100 text-zinc-600 border-zinc-200' },
      },
      {
        id: 'perpustakaan',
        number: '02',
        title: 'Perpustakaan',
        desc: 'Cek status tagihan buku perpustakaan dan bebas perpustakaan.',
        Icon: BookOpen,
        badge:
          perpusStatus === 'bebas'
            ? { label: 'Bebas Perpustakaan', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
            : perpusStatus === 'ada_tagihan'
            ? { label: 'Ada Tagihan Buku', cls: 'bg-red-50 text-[#CD0B20] border-red-200' }
            : { label: 'Cek Status', cls: 'bg-zinc-100 text-zinc-600 border-zinc-200' },
      },
      {
        id: 'tracer-study',
        number: '03',
        title: 'Tracer Study',
        desc: 'Akses link pengisian Tracer Study lulusan SMK Telkom Purwokerto.',
        Icon: Link2,
        badge:
          tracerStatus === 'selesai'
            ? { label: 'Sudah Mengisi', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
            : tracerStatus === 'menunggu_verifikasi'
            ? { label: 'Menunggu Verifikasi', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
            : { label: 'Buka Link', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
      },
    ];

    return (
      <div className="space-y-5">
        {renderStudentHeader()}

        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-zinc-950">
                Menu Syarat Pengambilan Ijazah Kelulusan
              </h3>
              <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                Pilih salah satu menu di bawah ini untuk membuka halamannya masing-masing.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                isAllComplete
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-zinc-100 text-zinc-700 border-zinc-200'
              }`}
            >
              {isAllComplete ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lengkap 3/3 · Siap Cetak Kartu</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Syarat Lengkap: {completedCount}/3</span>
                </>
              )}
            </span>
          </div>

          {isAllComplete ? (
            <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" aria-hidden="true" />
                <p className="text-xs sm:text-sm text-emerald-900 leading-relaxed">
                  Semua syarat pengambilan ijazah (Administrasi, Perpustakaan, dan Tracer Study)
                  sudah lengkap. Anda sekarang dapat mencetak Kartu Syarat Pengambilan Ijazah.
                </p>
              </div>
              {onPreviewKartuIjazah && (
                <button
                  type="button"
                  onClick={handlePrintKartu}
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cetak Kartu Sekarang</span>
                </button>
              )}
            </div>
          ) : (
            <div className="p-3.5 sm:p-4 rounded-xl bg-amber-50/70 border border-amber-200 flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" aria-hidden="true" />
              <p className="text-xs text-amber-900 leading-relaxed">
                Tombol <strong>Cetak Kartu</strong> hanya aktif apabila ketiga syarat sudah lengkap
                dan terverifikasi semua. Belum lengkap:{' '}
                <strong>{missingRequirements.join(', ')}</strong>.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {menuItems.map(({ id, number, title, desc, Icon, badge }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActivePage(id)}
                className="group w-full text-left cursor-pointer bg-white rounded-2xl border border-zinc-200 hover:border-[#CD0B20] hover:bg-red-50/20 hover:shadow-sm p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CD0B20]"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-100 text-[#CD0B20] group-hover:bg-[#CD0B20] group-hover:text-white flex items-center justify-center transition-colors">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div>
                    <p className="font-mono text-[11px] font-bold text-zinc-400">MENU {number}</p>
                    <h4 className="font-display text-lg font-bold text-zinc-950 group-hover:text-[#CD0B20] transition-colors mt-0.5">
                      {title}
                    </h4>
                    <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">{desc}</p>
                  </div>
                </div>

                <div className="pt-3.5 border-t border-zinc-100 flex items-center justify-between text-xs font-bold text-[#CD0B20]">
                  <span>Buka Halaman {title}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ==================== HALAMAN 3A: HALAMAN ADMINISTRASI ====================
  if (activePage === 'administrasi') {
    return (
      <div className="space-y-5">
        {renderStudentHeader()}

        <section className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden">
          <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-zinc-200/90 bg-gradient-to-b from-[#FAFAFB] to-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setActivePage('menu')}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-zinc-300/95 shadow-2xs text-xs sm:text-sm font-bold text-zinc-800 hover:border-[#CD0B20] hover:text-[#CD0B20] hover:bg-red-50/50 active:scale-[0.98] transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Kembali ke Menu 3 Syarat</span>
              </button>

              <span
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                  adminStatus === 'ada_tagihan'
                    ? 'bg-red-50 text-[#CD0B20] border-red-200'
                    : adminStatus === 'lunas'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                }`}
              >
                {adminStatus === 'ada_tagihan' ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Ada Tagihan</span>
                  </>
                ) : adminStatus === 'lunas' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Lunas / Bebas Tagihan</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Menunggu Verifikasi</span>
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2.5 pt-1 border-t border-zinc-100">
              <span className="w-9 h-9 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                <Wallet className="w-4.5 h-4.5" aria-hidden="true" />
              </span>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-zinc-950">
                Halaman Administrasi
              </h3>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {adminStatus === 'ada_tagihan' ? (
              <div className="p-4 sm:p-5 rounded-xl bg-red-50/60 border border-red-200 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-[#CD0B20]">
                  Informasi Tagihan Administrasi
                </p>
                {kelulusan.tagihan_administrasi_nominal && (
                  <p className="font-mono text-2xl font-extrabold text-[#CD0B20]">
                    {kelulusan.tagihan_administrasi_nominal}
                  </p>
                )}
                <p className="text-sm text-zinc-800 leading-relaxed">
                  {kelulusan.tagihan_administrasi_rincian ||
                    'Terdapat tanggungan administrasi sekolah. Silakan selesaikan pembayaran di loket Administrasi / Keuangan.'}
                </p>
              </div>
            ) : adminStatus === 'lunas' ? (
              <div className="p-4 sm:p-5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
                <p className="text-sm font-bold text-emerald-900">
                  Tidak ada tagihan administrasi. Status Anda sudah terverifikasi Lunas.
                </p>
                {(kelulusan.tanggal_administrasi || kelulusan.petugas_administrasi) && (
                  <p className="text-xs text-emerald-800">
                    {kelulusan.tanggal_administrasi
                      ? `Tanggal: ${formatDateShort(kelulusan.tanggal_administrasi)}`
                      : ''}
                    {kelulusan.tanggal_administrasi && kelulusan.petugas_administrasi ? ' · ' : ''}
                    {kelulusan.petugas_administrasi
                      ? `Petugas: ${kelulusan.petugas_administrasi}`
                      : ''}
                  </p>
                )}
              </div>
            ) : (
              <div className="p-4 sm:p-5 rounded-xl bg-zinc-50 border border-zinc-200 text-sm text-zinc-700 leading-relaxed">
                Belum ada catatan tagihan administrasi untuk <strong>{student.nama}</strong>.
                Silakan cek kembali secara berkala atau konfirmasi di loket Administrasi / Keuangan
                sekolah.
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  // ==================== HALAMAN 3B: HALAMAN PERPUSTAKAAN ====================
  if (activePage === 'perpustakaan') {
    return (
      <div className="space-y-5">
        {renderStudentHeader()}

        <section className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden">
          <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-zinc-200/90 bg-gradient-to-b from-[#FAFAFB] to-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setActivePage('menu')}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-zinc-300/95 shadow-2xs text-xs sm:text-sm font-bold text-zinc-800 hover:border-[#CD0B20] hover:text-[#CD0B20] hover:bg-red-50/50 active:scale-[0.98] transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Kembali ke Menu 3 Syarat</span>
              </button>

              <span
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                  perpusStatus === 'ada_tagihan'
                    ? 'bg-red-50 text-[#CD0B20] border-red-200'
                    : perpusStatus === 'bebas'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                }`}
              >
                {perpusStatus === 'ada_tagihan' ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Ada Tagihan Buku</span>
                  </>
                ) : perpusStatus === 'bebas' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Bebas Perpustakaan</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Menunggu Verifikasi</span>
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2.5 pt-1 border-t border-zinc-100">
              <span className="w-9 h-9 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
                <BookOpen className="w-4.5 h-4.5" aria-hidden="true" />
              </span>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-zinc-950">
                Halaman Perpustakaan
              </h3>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {perpusStatus === 'ada_tagihan' ? (
              <div className="p-4 sm:p-5 rounded-xl bg-red-50/60 border border-red-200 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-[#CD0B20]">
                  Informasi Tagihan Buku Perpustakaan
                </p>
                <p className="text-sm font-semibold text-zinc-900 leading-relaxed">
                  {kelulusan.tagihan_perpustakaan_rincian ||
                    'Terdapat pinjaman buku atau denda perpustakaan yang belum diselesaikan.'}
                </p>
                <p className="text-xs text-zinc-600">
                  Silakan kembalikan buku atau selesaikan tanggungan di Perpustakaan SMK Telkom
                  Purwokerto untuk mendapatkan status Bebas Perpustakaan.
                </p>
              </div>
            ) : perpusStatus === 'bebas' ? (
              <div className="p-4 sm:p-5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
                <p className="text-sm font-bold text-emerald-900">
                  Tidak ada tanggungan buku. Status Anda sudah Bebas Perpustakaan.
                </p>
                {(kelulusan.tanggal_perpustakaan || kelulusan.petugas_perpustakaan) && (
                  <p className="text-xs text-emerald-800">
                    {kelulusan.tanggal_perpustakaan
                      ? `Tanggal: ${formatDateShort(kelulusan.tanggal_perpustakaan)}`
                      : ''}
                    {kelulusan.tanggal_perpustakaan && kelulusan.petugas_perpustakaan ? ' · ' : ''}
                    {kelulusan.petugas_perpustakaan
                      ? `Petugas: ${kelulusan.petugas_perpustakaan}`
                      : ''}
                  </p>
                )}
              </div>
            ) : (
              <div className="p-4 sm:p-5 rounded-xl bg-zinc-50 border border-zinc-200 text-sm text-zinc-700 leading-relaxed">
                Belum ada catatan tagihan buku perpustakaan untuk <strong>{student.nama}</strong>.
                Silakan konfirmasi ke petugas Perpustakaan untuk verifikasi Bebas Perpustakaan.
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  // ==================== HALAMAN 3C: HALAMAN TRACER STUDY ====================
  return (
    <div className="space-y-5">
      {renderStudentHeader()}

      <section className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-zinc-200/90 bg-gradient-to-b from-[#FAFAFB] to-white space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setActivePage('menu')}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-zinc-300/95 shadow-2xs text-xs sm:text-sm font-bold text-zinc-800 hover:border-[#CD0B20] hover:text-[#CD0B20] hover:bg-red-50/50 active:scale-[0.98] transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kembali ke Menu 3 Syarat</span>
            </button>

            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                tracerStatus === 'selesai'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : tracerStatus === 'menunggu_verifikasi'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-sky-50 text-sky-700 border-sky-200'
              }`}
            >
              {tracerStatus === 'selesai' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Sudah Mengisi &amp; Terverifikasi</span>
                </>
              ) : tracerStatus === 'menunggu_verifikasi' ? (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  <span>Menunggu Verifikasi</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Belum Mengisi</span>
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2.5 pt-1 border-t border-zinc-100">
            <span className="w-9 h-9 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center shrink-0">
              <Link2 className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-lg sm:text-xl font-extrabold text-zinc-950">
              Halaman Tracer Study
            </h3>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {effectiveTracerUrl ? (
            <div className="p-4 sm:p-5 rounded-xl bg-sky-50/50 border border-sky-200 space-y-3">
              <p className="text-sm font-semibold text-zinc-900">
                {tracerConfig?.tracer_study_label ||
                  'Formulir Tracer Study Lulusan SMK Telkom Purwokerto'}
              </p>
              <p className="text-xs text-zinc-600 leading-relaxed">
                {tracerConfig?.tracer_study_catatan ||
                  'Silakan buka dan isi link Tracer Study resmi di bawah ini sebagai syarat pengambilan ijazah.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={effectiveTracerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  <span>Buka Link Tracer Study</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopyLink(effectiveTracerUrl)}
                  className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-semibold text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-300 rounded-xl transition-colors cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span>Link Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] font-mono text-zinc-500 break-all">{effectiveTracerUrl}</p>
            </div>
          ) : (
            <div className="p-4 sm:p-5 rounded-xl bg-zinc-50 border border-zinc-200 text-sm text-zinc-700 leading-relaxed">
              Link Tracer Study resmi belum diisi oleh Petugas Administrasi. Nantinya link dan
              panduan pengisian Tracer Study akan tampil langsung di halaman ini.
            </div>
          )}

          {tracerStatus === 'selesai' &&
            (kelulusan.tanggal_tracer_study || kelulusan.petugas_tracer_study) && (
              <p className="text-xs text-emerald-800">
                {kelulusan.tanggal_tracer_study
                  ? `Tanggal Verifikasi: ${formatDateShort(kelulusan.tanggal_tracer_study)}`
                  : ''}
                {kelulusan.tanggal_tracer_study && kelulusan.petugas_tracer_study ? ' · ' : ''}
                {kelulusan.petugas_tracer_study
                  ? `Petugas: ${kelulusan.petugas_tracer_study}`
                  : ''}
              </p>
            )}

          {/* Upload Bukti Pengisian Tracer Study */}
          <form
            onSubmit={handleUploadTracerProof}
            className="p-4 sm:p-5 rounded-2xl bg-white border border-zinc-200 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-sm font-bold text-zinc-950">
                  Upload Bukti Pengisian Tracer Study
                </h4>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Unggah screenshot / foto halaman selesai atau PDF bukti bahwa Anda telah mengisi Tracer Study (PNG, JPG, WEBP, atau PDF, maks. 10 MB).
                </p>
              </div>
              {kelulusan.tracer_study_bukti_url && (
                <a
                  href={kelulusan.tracer_study_bukti_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lihat Bukti Terunggah</span>
                </a>
              )}
            </div>

            {kelulusan.tracer_study_bukti_url && (
              <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 flex items-center gap-3">
                {/\.(png|jpe?g|webp)$/i.test(kelulusan.tracer_study_bukti_url) ? (
                  <img
                    src={kelulusan.tracer_study_bukti_url}
                    alt="Bukti Pengisian Tracer Study"
                    className="w-16 h-16 rounded-lg object-cover border border-emerald-200 bg-white shrink-0"
                  />
                ) : (
                  <span className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-emerald-900 truncate">
                    {kelulusan.tracer_study_bukti_nama || 'Bukti Pengisian Tracer Study'}
                  </p>
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    Bukti sudah tersimpan di server Tata Usaha. Anda dapat mengunggah ulang di bawah ini jika ingin mengganti berkas.
                  </p>
                </div>
              </div>
            )}

            {tracerProofError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#CD0B20] flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{tracerProofError}</span>
              </div>
            )}

            {tracerProofSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{tracerProofSuccess}</span>
              </div>
            )}

            <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border-2 border-dashed border-zinc-300 hover:border-[#CD0B20] hover:bg-red-50/25 cursor-pointer transition-colors text-center">
              <span className="w-10 h-10 rounded-xl bg-red-50 text-[#CD0B20] flex items-center justify-center">
                <Upload className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs sm:text-sm font-bold text-zinc-900">
                  {tracerProofFile
                    ? tracerProofFile.name
                    : 'Klik untuk pilih Screenshot / Foto / PDF Bukti Tracer Study'}
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  {tracerProofFile
                    ? `${(tracerProofFile.size / 1024).toFixed(0)} KB · Siap dikirim`
                    : 'Mendukung PNG, JPG, JPEG, WEBP, PDF — Maks. 10 MB'}
                </p>
              </div>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setTracerProofError('');
                  setTracerProofSuccess('');
                  if (f && f.size > 10 * 1024 * 1024) {
                    setTracerProofError('Ukuran berkas maksimal 10 MB.');
                    setTracerProofFile(null);
                    return;
                  }
                  setTracerProofFile(f);
                }}
                className="sr-only"
              />
            </label>

            <div>
              <label
                htmlFor="tracer-proof-note"
                className="block text-xs font-semibold text-zinc-700 mb-1"
              >
                Catatan / Keterangan Tambahan (Opsional)
              </label>
              <input
                id="tracer-proof-note"
                type="text"
                value={tracerProofNote}
                onChange={(e) => setTracerProofNote(e.target.value)}
                placeholder="Contoh: Sudah mengisi Tracer Study pada tanggal hari ini"
                className="w-full h-10 px-3 text-sm bg-zinc-50/60 focus:bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {tracerProofFile && (
                <button
                  type="button"
                  onClick={() => setTracerProofFile(null)}
                  className="h-10 px-4 text-xs font-semibold text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer"
                >
                  Hapus Pilihan
                </button>
              )}
              <button
                type="submit"
                disabled={uploadingTracerProof || (!tracerProofFile && !kelulusan.tracer_study_bukti_url)}
                className="inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl disabled:opacity-55 cursor-pointer"
              >
                {uploadingTracerProof ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Mengunggah Bukti...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {kelulusan.tracer_study_bukti_url
                        ? 'Perbarui Bukti Tracer Study'
                        : 'Upload & Kirim Bukti Tracer'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
