import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  GraduationCap,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Paperclip,
  Printer,
  RefreshCw,
  Send,
  ShieldCheck,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { INITIAL_SISWA_INDIVIDU } from '../seeds/siswaIndividuSeed';
import {
  loginKelulusanSiswa,
  MAX_SERVER_UPLOAD_BYTES,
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

function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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
  const cleanId = normalizeId(nisn);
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
    return ((rNisn && rNisn === cleanId) || (rNis && rNis === cleanId)) && doesNameMatch(r.nama, nama);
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
    kode_tiket: null,
    status_tiket: null,
    catatan_admin: null,
  };

  return { student, kelulusan, tracerConfig };
}

export default function KartuSyaratIjazahPortal({
  onBack,
  onPreviewKartuIjazah = null,
  onSubmitTicket = null,
  siswaIndividuList = [],
}) {
  // Login state
  const [loginNama, setLoginNama] = useState('');
  const [loginNisn, setLoginNisn] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Authenticated state
  const [sessionCreds, setSessionCreds] = useState(null); // { nama, nisn }
  const [student, setStudent] = useState(null);
  const [kelulusan, setKelulusan] = useState(null);
  const [tracerConfig, setTracerConfig] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Student confirmation form state (after login)
  const [noHp, setNoHp] = useState('');
  const [tracerSudahIsi, setTracerSudahIsi] = useState(false);
  const [buktiCatatan, setBuktiCatatan] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const hydrateFromResult = (res, creds) => {
    setSessionCreds(creds);
    setStudent(res.student);
    setKelulusan(res.kelulusan);
    setTracerConfig(res.tracerConfig || {});
    setNoHp((prev) => prev || res.kelulusan?.no_hp || res.student?.no_hp || '');
    setTracerSudahIsi(
      res.kelulusan?.tracer_study_status === 'selesai' ||
        res.kelulusan?.tracer_study_status === 'menunggu_verifikasi'
    );
    setBuktiCatatan((prev) => prev || res.kelulusan?.tracer_study_bukti_catatan || '');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    const cleanNama = loginNama.trim();
    const cleanNisn = loginNisn.trim();

    if (cleanNama.length < 3) {
      setLoginError('Masukkan Nama Lengkap minimal 3 huruf sesuai data sekolah.');
      return;
    }
    if (normalizeId(cleanNisn).length < 4) {
      setLoginError('Masukkan NISN atau NIS yang valid (minimal 4 angka).');
      return;
    }

    setLoginLoading(true);
    try {
      const res = await loginKelulusanSiswa({ nama: cleanNama, nisn: cleanNisn });
      hydrateFromResult(res, { nama: cleanNama, nisn: cleanNisn });
      setSubmitSuccess(null);
      setSubmitError('');
    } catch (err) {
      // Hanya fallback lokal jika error jaringan (bukan 400/401 penolakan kredensial)
      if (!err?.status || err.status >= 500) {
        const localRes = fallbackLocalLogin({
          nama: cleanNama,
          nisn: cleanNisn,
          siswaIndividuList,
        });
        if (localRes) {
          hydrateFromResult(localRes, { nama: cleanNama, nisn: cleanNisn });
          setSubmitSuccess(null);
          setSubmitError('');
          return;
        }
      }
      setLoginError(
        err?.message ||
          'Nama Lengkap dan NISN/NIS tidak cocok dengan data sekolah. Periksa kembali penulisan Anda.'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRefreshStatus = async () => {
    if (!sessionCreds) return;
    setRefreshing(true);
    try {
      const res = await loginKelulusanSiswa(sessionCreds);
      hydrateFromResult(res, sessionCreds);
    } catch {
      // Abaikan jika gagal refresh sementara
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = () => {
    setSessionCreds(null);
    setStudent(null);
    setKelulusan(null);
    setTracerConfig(null);
    setNoHp('');
    setTracerSudahIsi(false);
    setBuktiCatatan('');
    setUploadedFile(null);
    setSubmitSuccess(null);
    setSubmitError('');
    setLoginError('');
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    setFileError('');
    if (!file) return;
    if (file.size > MAX_SERVER_UPLOAD_BYTES) {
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
        url: uploaded.url,
      });
    } catch (err) {
      setFileError(err?.message || 'Gagal mengunggah berkas bukti. Gunakan PDF/JPG/PNG.');
    } finally {
      event.target.value = '';
    }
  };

  const buildPreviewSuratPayload = () => {
    if (!student || !kelulusan) return null;
    const effectiveTracerUrl =
      kelulusan.tracer_study_link_override || tracerConfig?.tracer_study_url || '';
    const adminDone = kelulusan.administrasi_status === 'lunas';
    const perpusDone = kelulusan.perpustakaan_status === 'bebas';
    const tracerDone = kelulusan.tracer_study_status === 'selesai';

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
          status:
            kelulusan.administrasi_status === 'lunas'
              ? 'Sudah Lunas / Terverifikasi Administrasi'
              : kelulusan.administrasi_status === 'ada_tagihan'
              ? `Ada Tagihan${kelulusan.tagihan_administrasi_nominal ? `: ${kelulusan.tagihan_administrasi_nominal}` : ''}`
              : 'Menunggu Verifikasi Administrasi',
          status_code: kelulusan.administrasi_status,
          tagihan_nominal: kelulusan.tagihan_administrasi_nominal,
          tagihan_rincian: kelulusan.tagihan_administrasi_rincian,
          tanggal: kelulusan.tanggal_administrasi,
          petugas: kelulusan.petugas_administrasi,
        },
        perpustakaan: {
          done: perpusDone,
          status:
            kelulusan.perpustakaan_status === 'bebas'
              ? 'Sudah Bebas Perpustakaan'
              : kelulusan.perpustakaan_status === 'ada_tagihan'
              ? 'Ada Tagihan Buku Perpustakaan'
              : 'Menunggu Verifikasi Perpustakaan',
          status_code: kelulusan.perpustakaan_status,
          tagihan_rincian: kelulusan.tagihan_perpustakaan_rincian,
          tanggal: kelulusan.tanggal_perpustakaan,
          petugas: kelulusan.petugas_perpustakaan,
        },
        tracer_study: {
          done: tracerDone,
          status:
            kelulusan.tracer_study_status === 'selesai'
              ? 'Sudah Mengisi Link Tracer Study'
              : kelulusan.tracer_study_status === 'menunggu_verifikasi'
              ? 'Menunggu Verifikasi TU'
              : 'Belum Mengisi Link Tracer Study',
          status_code: kelulusan.tracer_study_status,
          link: buktiCatatan.trim() || kelulusan.tracer_study_bukti_catatan || effectiveTracerUrl,
          tanggal: kelulusan.tanggal_tracer_study,
          petugas: kelulusan.petugas_tracer_study,
        },
      },
    };
  };

  const handleConfirmSubmit = async (e) => {
    e.preventDefault();
    if (!sessionCreds || !student || !kelulusan) return;
    setSubmitError('');

    const cleanHp = noHp.trim();
    if (cleanHp.length < 8) {
      setSubmitError('Masukkan Nomor WhatsApp aktif (minimal 8 digit) untuk konfirmasi Tata Usaha.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitKelulusanKonfirmasi({
        nama: sessionCreds.nama,
        nisn: sessionCreds.nisn,
        no_hp: cleanHp,
        tracer_sudah_isi: tracerSudahIsi,
        tracer_bukti_catatan: buktiCatatan.trim(),
        berkas_nama: uploadedFile?.name || null,
        berkas_tipe: uploadedFile?.type || null,
        berkas_url: uploadedFile?.url || null,
      });
      if (res?.student && res?.kelulusan) {
        hydrateFromResult(res, sessionCreds);
      }
      setSubmitSuccess({
        kode_tiket: res?.ticket?.kode_tiket || res?.kelulusan?.kode_tiket || null,
        message: 'Konfirmasi syarat kelulusan Anda berhasil dikirim ke Tata Usaha.',
      });
    } catch (err) {
      // Fallback ke submit tiket standar jika endpoint offline
      if ((!err?.status || err.status >= 500) && onSubmitTicket) {
        try {
          const previewPayload = buildPreviewSuratPayload();
          await onSubmitTicket({
            kategori_pemohon: 'siswa-alumni',
            kode_formulir: 'kartu-syarat-ijazah',
            jenis_layanan: 'Kartu Syarat Pengambilan Ijazah Kelulusan',
            nama_pengirim: student.nama,
            instansi: student.kelas
              ? `Siswa ${student.kelas} · SMK Telkom`
              : 'Siswa / Alumni · SMK Telkom',
            kontak: cleanHp,
            unit_tujuan: 'Kurikulum/KUR',
            nomor_surat_tamu: '',
            perihal: `Kartu Syarat Pengambilan Ijazah Kelulusan · a.n. ${student.nama}${student.kelas ? ` · Kelas ${student.kelas}` : ''}${student.nis ? ` · NIS ${student.nis}` : ''}`,
            detail_isian: JSON.stringify([
              { key: 'nama', label: 'Nama Lengkap', value: student.nama },
              ...(student.kelas ? [{ key: 'kelas', label: 'Kelas', value: student.kelas }] : []),
              ...(student.nis ? [{ key: 'nis', label: 'NIS', value: student.nis }] : []),
              ...(student.nisn ? [{ key: 'nisn', label: 'NISN', value: student.nisn }] : []),
              { key: 'no_hp', label: 'Nomor WhatsApp Aktif', value: cleanHp },
              ...(buktiCatatan.trim()
                ? [{ key: 'link_tracer_study', label: 'Catatan / Bukti Tracer Study', value: buktiCatatan.trim() }]
                : []),
            ]),
            berkas_nama: uploadedFile?.name || null,
            berkas_tipe: uploadedFile?.type || null,
            berkas_url: uploadedFile?.url || null,
            verifikasi_kelulusan: previewPayload?.verifikasi_kelulusan,
          });
          setSubmitSuccess({
            kode_tiket: null,
            message: 'Konfirmasi berhasil dikirim ke Tata Usaha.',
          });
          return;
        } catch {
          // lanjut tampilkan error
        }
      }
      setSubmitError(err?.message || 'Gagal mengirim konfirmasi. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTracerLink = async (url) => {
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

  // ==================== TAMPILAN 1: LOGIN WAJIB NAMA + NISN ====================
  if (!student || !kelulusan) {
    return (
      <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-zinc-200 bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-[#CD0B20] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kembali pilih layanan Siswa &amp; Alumni</span>
              </button>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#CD0B20] bg-red-50 border border-red-200 px-2 py-0.5 rounded-md">
                KSPI
              </span>
              <h2 className="font-display text-lg font-bold text-zinc-950">
                Kartu Syarat Pengambilan Ijazah Kelulusan
              </h2>
            </div>
            <p className="text-xs text-zinc-500">
              Cek tagihan Administrasi, tagihan buku Perpustakaan, dan Link Tracer Study resmi sekolah.
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-8 max-w-xl mx-auto">
          <form onSubmit={handleLogin} noValidate className="space-y-5">
            <div className="flex items-start gap-3.5 p-4 rounded-xl bg-red-50/60 border border-red-200/80">
              <div className="w-10 h-10 rounded-xl bg-[#CD0B20] text-white flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3 className="text-sm font-bold text-zinc-950">
                  Login Siswa / Alumni Terlebih Dahulu
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Masukkan <strong>Nama Lengkap</strong> dan <strong>NISN / NIS</strong> Anda untuk
                  mengetahui apakah masih ada <strong>tagihan Administrasi</strong>,{' '}
                  <strong>tagihan buku Perpustakaan</strong>, serta mendapatkan{' '}
                  <strong>Link Tracer Study</strong>.
                </p>
              </div>
            </div>

            {loginError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-[#CD0B20] flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{loginError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="kelulusan-login-nama"
                  className="block text-xs font-semibold text-zinc-800 mb-1.5"
                >
                  Nama Lengkap Siswa / Alumni <span className="text-[#CD0B20]">*</span>
                </label>
                <input
                  id="kelulusan-login-nama"
                  type="text"
                  autoComplete="name"
                  value={loginNama}
                  onChange={(e) => {
                    setLoginNama(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="Contoh: ABSARI BEKTI SYAHFITRI"
                  className="w-full h-11 px-3.5 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="kelulusan-login-nisn"
                  className="block text-xs font-semibold text-zinc-800 mb-1.5"
                >
                  NISN / NIS <span className="text-[#CD0B20]">*</span>
                </label>
                <input
                  id="kelulusan-login-nisn"
                  type="text"
                  inputMode="numeric"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={loginNisn}
                  onChange={(e) => {
                    setLoginNisn(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="Masukkan NISN atau NIS Anda (contoh: 541241001)"
                  className="w-full h-11 px-3.5 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
                <p className="text-[11px] text-zinc-500 mt-1.5">
                  Gunakan NISN atau NIS resmi SMK Telkom Purwokerto yang terdaftar pada data siswa.
                </p>
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="h-11 px-4 text-xs sm:text-sm font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors cursor-pointer"
                >
                  Kembali
                </button>
              )}
              <button
                type="submit"
                disabled={loginLoading}
                className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-5 text-xs sm:text-sm font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
              >
                {loginLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Memeriksa Data Siswa...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Masuk &amp; Cek Status Kelulusan</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ==================== TAMPILAN 2: DASHBOARD STATUS TAGIHAN & LINK TRACER STUDY ====================
  const adminStatus = kelulusan.administrasi_status || 'belum_verifikasi';
  const perpusStatus = kelulusan.perpustakaan_status || 'belum_verifikasi';
  const tracerStatus = kelulusan.tracer_study_status || 'belum';

  const adminDone = adminStatus === 'lunas';
  const perpusDone = perpusStatus === 'bebas';
  const tracerDone = tracerStatus === 'selesai';
  const completedCount = [adminDone, perpusDone, tracerDone].filter(Boolean).length;
  const hasAnyTagihan = adminStatus === 'ada_tagihan' || perpusStatus === 'ada_tagihan';

  const effectiveTracerUrl = normalizeHttpUrl(
    kelulusan.tracer_study_link_override || tracerConfig?.tracer_study_url || ''
  );

  return (
    <div className="space-y-5">
      {/* Header Identitas Siswa Terverifikasi */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-zinc-200 bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-200 text-[#CD0B20] flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950 truncate">
                  {student.nama}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    completedCount === 3
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : hasAnyTagihan
                      ? 'bg-red-50 text-[#CD0B20] border-red-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {completedCount === 3
                    ? '3/3 Syarat Lengkap · Siap Ambil Ijazah'
                    : hasAnyTagihan
                    ? `Ada Tagihan · ${completedCount}/3 Syarat Selesai`
                    : `${completedCount}/3 Syarat Terverifikasi`}
                </span>
              </div>
              <p className="text-xs text-zinc-600 mt-0.5">
                {student.kelas ? `Kelas ${student.kelas}` : 'Siswa / Alumni'}
                {student.nis ? ` · NIS ${student.nis}` : ''}
                {student.nisn ? ` · NISN ${student.nisn}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefreshStatus}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Segarkan</span>
            </button>
            {onPreviewKartuIjazah && (
              <button
                type="button"
                onClick={() => onPreviewKartuIjazah(buildPreviewSuratPayload())}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cetak Kartu</span>
              </button>
            )}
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

        {/* 3 Kartu Status Utama: Administrasi, Perpustakaan, Tracer Study */}
        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* KARTU 1: ADMINISTRASI */}
          <div
            className={`rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 ${
              adminStatus === 'ada_tagihan'
                ? 'bg-red-50/60 border-red-300'
                : adminDone
                ? 'bg-emerald-50/50 border-emerald-300'
                : 'bg-zinc-50/70 border-zinc-200'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      adminStatus === 'ada_tagihan'
                        ? 'bg-[#CD0B20] text-white'
                        : adminDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-800 text-white'
                    }`}
                  >
                    <Wallet className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] font-mono font-bold text-zinc-500 uppercase">Syarat 1</p>
                    <h3 className="font-display text-sm font-bold text-zinc-950">ADMINISTRASI</h3>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border whitespace-nowrap ${
                    adminStatus === 'ada_tagihan'
                      ? 'bg-red-100 text-[#CD0B20] border-red-300'
                      : adminDone
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-white text-zinc-700 border-zinc-300'
                  }`}
                >
                  {adminStatus === 'ada_tagihan' ? (
                    <>
                      <AlertTriangle className="w-3 h-3" />
                      <span>Ada Tagihan</span>
                    </>
                  ) : adminDone ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Lunas</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3 h-3" />
                      <span>Belum Verif</span>
                    </>
                  )}
                </span>
              </div>

              {adminStatus === 'ada_tagihan' ? (
                <div className="space-y-2">
                  {kelulusan.tagihan_administrasi_nominal && (
                    <div className="p-3 rounded-lg bg-white border border-red-200">
                      <p className="text-[10.5px] uppercase font-semibold text-zinc-500">
                        Total Tagihan Administrasi
                      </p>
                      <p className="font-mono text-lg font-extrabold text-[#CD0B20] mt-0.5">
                        {kelulusan.tagihan_administrasi_nominal}
                      </p>
                    </div>
                  )}
                  <p className="text-xs text-zinc-800 leading-relaxed">
                    {kelulusan.tagihan_administrasi_rincian ||
                      'Masih terdapat tagihan administrasi sekolah. Silakan selesaikan pembayaran di loket Administrasi / Keuangan.'}
                  </p>
                </div>
              ) : adminDone ? (
                <div className="space-y-1.5 text-xs text-emerald-900">
                  <p className="font-semibold">Tidak ada tagihan administrasi. Sudah terverifikasi lunas.</p>
                  {(kelulusan.tanggal_administrasi || kelulusan.petugas_administrasi) && (
                    <p className="text-[11px] text-emerald-800/90">
                      {kelulusan.tanggal_administrasi ? `Tanggal: ${formatDateShort(kelulusan.tanggal_administrasi)}` : ''}
                      {kelulusan.tanggal_administrasi && kelulusan.petugas_administrasi ? ' · ' : ''}
                      {kelulusan.petugas_administrasi ? `Petugas: ${kelulusan.petugas_administrasi}` : ''}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Tidak ada catatan tunggakan pada sistem saat ini. Silakan konfirmasi di loket{' '}
                  <strong>Administrasi / Keuangan</strong> untuk verifikasi &amp; TTD Stempel.
                </p>
              )}
            </div>

            <div className="pt-2.5 border-t border-black/5 text-[11px] text-zinc-500">
              Syarat: Bebas Tagihan Keuangan &amp; Administrasi
            </div>
          </div>

          {/* KARTU 2: PERPUSTAKAAN */}
          <div
            className={`rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 ${
              perpusStatus === 'ada_tagihan'
                ? 'bg-red-50/60 border-red-300'
                : perpusDone
                ? 'bg-emerald-50/50 border-emerald-300'
                : 'bg-zinc-50/70 border-zinc-200'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      perpusStatus === 'ada_tagihan'
                        ? 'bg-[#CD0B20] text-white'
                        : perpusDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-800 text-white'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] font-mono font-bold text-zinc-500 uppercase">Syarat 2</p>
                    <h3 className="font-display text-sm font-bold text-zinc-950">PERPUSTAKAAN</h3>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border whitespace-nowrap ${
                    perpusStatus === 'ada_tagihan'
                      ? 'bg-red-100 text-[#CD0B20] border-red-300'
                      : perpusDone
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-white text-zinc-700 border-zinc-300'
                  }`}
                >
                  {perpusStatus === 'ada_tagihan' ? (
                    <>
                      <AlertTriangle className="w-3 h-3" />
                      <span>Ada Tagihan Buku</span>
                    </>
                  ) : perpusDone ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Bebas Perpus</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3 h-3" />
                      <span>Belum Verif</span>
                    </>
                  )}
                </span>
              </div>

              {perpusStatus === 'ada_tagihan' ? (
                <div className="space-y-2">
                  <div className="p-3 rounded-lg bg-white border border-red-200">
                    <p className="text-[10.5px] uppercase font-semibold text-zinc-500">
                      Tanggungan Buku / Denda Perpustakaan
                    </p>
                    <p className="text-xs font-semibold text-[#CD0B20] mt-1 leading-relaxed">
                      {kelulusan.tagihan_perpustakaan_rincian ||
                        'Masih ada buku perpustakaan yang belum dikembalikan / denda keterlambatan.'}
                    </p>
                  </div>
                  <p className="text-xs text-zinc-700">
                    Kembalikan buku atau selesaikan tanggungan di <strong>Perpustakaan</strong> untuk
                    mendapatkan cap Bebas Perpustakaan.
                  </p>
                </div>
              ) : perpusDone ? (
                <div className="space-y-1.5 text-xs text-emerald-900">
                  <p className="font-semibold">
                    Tidak ada tanggungan buku. Status <strong>Bebas Perpustakaan</strong> aktif.
                  </p>
                  {(kelulusan.tanggal_perpustakaan || kelulusan.petugas_perpustakaan) && (
                    <p className="text-[11px] text-emerald-800/90">
                      {kelulusan.tanggal_perpustakaan ? `Tanggal: ${formatDateShort(kelulusan.tanggal_perpustakaan)}` : ''}
                      {kelulusan.tanggal_perpustakaan && kelulusan.petugas_perpustakaan ? ' · ' : ''}
                      {kelulusan.petugas_perpustakaan ? `Petugas: ${kelulusan.petugas_perpustakaan}` : ''}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Tidak ada catatan pinjaman buku pada sistem saat ini. Silakan konfirmasi ke petugas{' '}
                  <strong>Perpustakaan</strong> untuk mendapatkan cap <strong>Bebas Perpustakaan</strong>.
                </p>
              )}
            </div>

            <div className="pt-2.5 border-t border-black/5 text-[11px] text-zinc-500">
              Syarat: Bebas Perpustakaan (Pengembalian Buku)
            </div>
          </div>

          {/* KARTU 3: TRACER STUDY */}
          <div
            className={`rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 ${
              tracerDone
                ? 'bg-emerald-50/50 border-emerald-300'
                : tracerStatus === 'menunggu_verifikasi'
                ? 'bg-amber-50/60 border-amber-300'
                : 'bg-sky-50/40 border-sky-200'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      tracerDone
                        ? 'bg-emerald-600 text-white'
                        : tracerStatus === 'menunggu_verifikasi'
                        ? 'bg-amber-600 text-white'
                        : 'bg-[#CD0B20] text-white'
                    }`}
                  >
                    <Link2 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] font-mono font-bold text-zinc-500 uppercase">Syarat 3</p>
                    <h3 className="font-display text-sm font-bold text-zinc-950">TRACER STUDY</h3>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border whitespace-nowrap ${
                    tracerDone
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : tracerStatus === 'menunggu_verifikasi'
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-white text-[#CD0B20] border-red-200'
                  }`}
                >
                  {tracerDone ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Terverifikasi</span>
                    </>
                  ) : tracerStatus === 'menunggu_verifikasi' ? (
                    <>
                      <Clock className="w-3 h-3" />
                      <span>Dicek TU</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3 h-3" />
                      <span>Belum Mengisi</span>
                    </>
                  )}
                </span>
              </div>

              {effectiveTracerUrl ? (
                <div className="space-y-2">
                  <p className="text-xs text-zinc-700 leading-relaxed">
                    {tracerConfig?.tracer_study_catatan ||
                      'Silakan buka dan isi formulir Tracer Study lulusan melalui link resmi di bawah ini.'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={effectiveTracerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Buka Link Tracer Study</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyTracerLink(effectiveTracerUrl)}
                      title="Salin link Tracer Study"
                      className="h-9 px-2.5 rounded-lg bg-white border border-zinc-300 hover:bg-zinc-50 text-zinc-700 inline-flex items-center justify-center cursor-pointer shrink-0"
                    >
                      {copiedLink ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <p className="text-[10.5px] font-mono text-zinc-500 break-all">
                    {effectiveTracerUrl}
                  </p>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-600 leading-relaxed">
                  Link Tracer Study resmi belum diatur oleh Petugas Administrasi. Silakan hubungi Tata
                  Usaha / BKK untuk mendapatkan tautan pengisian Tracer Study.
                </div>
              )}

              {tracerDone && (kelulusan.tanggal_tracer_study || kelulusan.petugas_tracer_study) && (
                <p className="text-[11px] text-emerald-800/90">
                  {kelulusan.tanggal_tracer_study ? `Tanggal: ${formatDateShort(kelulusan.tanggal_tracer_study)}` : ''}
                  {kelulusan.tanggal_tracer_study && kelulusan.petugas_tracer_study ? ' · ' : ''}
                  {kelulusan.petugas_tracer_study ? `Petugas: ${kelulusan.petugas_tracer_study}` : ''}
                </p>
              )}
            </div>

            <div className="pt-2.5 border-t border-black/5 text-[11px] text-zinc-500">
              Syarat: Mengisi Link Tracer Study Lulusan
            </div>
          </div>
        </div>

        {kelulusan.catatan_admin && (
          <div className="mx-4 sm:mx-6 mb-5 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950">
            <strong>Catatan Petugas Administrasi:</strong> {kelulusan.catatan_admin}
          </div>
        )}
      </section>

      {/* Form Konfirmasi Pengisian Tracer Study & Cetak Kartu (Tanpa Nomor Urut) */}
      <form
        onSubmit={handleConfirmSubmit}
        noValidate
        className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-200 bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-zinc-950">
              Konfirmasi &amp; Pengajuan Verifikasi Kartu Kelulusan
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Kirim konfirmasi setelah mengisi link Tracer Study atau langsung cetak kartu untuk dibawa
              ke loket TTD &amp; Stempel.
            </p>
          </div>
          {kelulusan.kode_tiket && (
            <span className="font-mono text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 px-2.5 py-1 rounded-lg">
              Tiket: {kelulusan.kode_tiket}
            </span>
          )}
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {submitSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <p className="font-bold">{submitSuccess.message}</p>
                  {submitSuccess.kode_tiket && (
                    <p className="text-xs text-emerald-800 mt-0.5">
                      Kode pelacakan Anda:{' '}
                      <strong className="font-mono">{submitSuccess.kode_tiket}</strong>
                    </p>
                  )}
                </div>
              </div>
              {onPreviewKartuIjazah && (
                <button
                  type="button"
                  onClick={() => onPreviewKartuIjazah(buildPreviewSuratPayload())}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Kartu Sekarang</span>
                </button>
              )}
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-[#CD0B20] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={tracerSudahIsi}
              onChange={(e) => setTracerSudahIsi(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#CD0B20] rounded cursor-pointer"
            />
            <span className="text-xs sm:text-[13px] text-zinc-800 leading-snug">
              <strong className="text-zinc-950 block">Saya sudah mengisi Link Tracer Study</strong>
              Centang apabila Anda telah selesai mengisi formulir Tracer Study lulusan agar segera
              diverifikasi Petugas Administrasi.
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="kelulusan-no-hp"
                className="block text-xs font-semibold text-zinc-800 mb-1.5"
              >
                Nomor WhatsApp Aktif <span className="text-[#CD0B20]">*</span>
              </label>
              <input
                id="kelulusan-no-hp"
                type="text"
                inputMode="tel"
                value={noHp}
                onChange={(e) => setNoHp(e.target.value)}
                placeholder="Contoh: 0812xxxxxxxx"
                className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="kelulusan-bukti-catatan"
                className="block text-xs font-semibold text-zinc-800 mb-1.5"
              >
                Catatan / Keterangan Pengisian Tracer Study (Opsional)
              </label>
              <input
                id="kelulusan-bukti-catatan"
                type="text"
                value={buktiCatatan}
                onChange={(e) => setBuktiCatatan(e.target.value)}
                placeholder="Contoh: Sudah mengisi Tracer Study pada 17 Des 2026"
                className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
              />
            </div>
          </div>

          {/* Upload Bukti Opsional */}
          <div>
            <label
              htmlFor="kelulusan-upload-bukti"
              className="block text-xs font-semibold text-zinc-800 mb-1.5"
            >
              Unggah Screenshot Bukti Tracer Study / Bebas Perpustakaan / Kwitansi (Opsional)
            </label>
            {uploadedFile ? (
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Paperclip className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 truncate">{uploadedFile.name}</p>
                    <p className="text-[11px] text-emerald-700 font-mono">
                      {formatBytes(uploadedFile.size)} · Siap dikirim
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadedFile(null)}
                  aria-label="Hapus berkas"
                  className="w-8 h-8 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-white inline-flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label
                htmlFor="kelulusan-upload-bukti"
                className="flex items-center justify-center gap-2.5 p-4 rounded-xl border-2 border-dashed border-zinc-300 hover:border-[#CD0B20] hover:bg-red-50/20 cursor-pointer transition-colors text-center"
              >
                <Upload className="w-4 h-4 text-zinc-500 shrink-0" />
                <span className="text-xs font-semibold text-zinc-700">
                  Klik untuk unggah gambar / PDF bukti pendukung (Maks. 10 MB)
                </span>
                <input
                  id="kelulusan-upload-bukti"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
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

          <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2.5">
            {onPreviewKartuIjazah ? (
              <button
                type="button"
                onClick={() => onPreviewKartuIjazah(buildPreviewSuratPayload())}
                className="inline-flex items-center gap-1.5 h-10 px-4 text-xs sm:text-sm font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#CD0B20]" aria-hidden="true" />
                <span>Pratinjau &amp; Cetak Kartu</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 text-xs sm:text-sm font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Mengirim...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Kirim Konfirmasi ke Tata Usaha</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
