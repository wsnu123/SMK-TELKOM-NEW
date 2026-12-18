import { useState } from 'react';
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
  GraduationCap,
  Link2,
  Loader2,
  LogIn,
  LogOut,
  Printer,
  RefreshCw,
  User,
  Wallet,
} from 'lucide-react';
import { INITIAL_SISWA_INDIVIDU } from '../seeds/siswaIndividuSeed';
import { loginKelulusanSiswa } from '../services/apiClient';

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

  // Authenticated state & halaman aktif ('menu' | 'administrasi' | 'perpustakaan' | 'tracer-study')
  const [sessionCreds, setSessionCreds] = useState(null);
  const [student, setStudent] = useState(null);
  const [kelulusan, setKelulusan] = useState(null);
  const [tracerConfig, setTracerConfig] = useState(null);
  const [activePage, setActivePage] = useState('menu');
  const [refreshing, setRefreshing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const hydrateSession = (res, creds) => {
    setSessionCreds(creds);
    setStudent(res.student);
    setKelulusan(res.kelulusan);
    setTracerConfig(res.tracerConfig || {});
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    const cleanNama = loginNama.trim();
    const cleanNisn = loginNisn.trim();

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
          siswaIndividuList,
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
          done: kelulusan.administrasi_status === 'lunas',
          status_code: kelulusan.administrasi_status,
          tagihan_nominal: kelulusan.tagihan_administrasi_nominal,
          tagihan_rincian: kelulusan.tagihan_administrasi_rincian,
          tanggal: kelulusan.tanggal_administrasi,
          petugas: kelulusan.petugas_administrasi,
        },
        perpustakaan: {
          done: kelulusan.perpustakaan_status === 'bebas',
          status_code: kelulusan.perpustakaan_status,
          tagihan_rincian: kelulusan.tagihan_perpustakaan_rincian,
          tanggal: kelulusan.tanggal_perpustakaan,
          petugas: kelulusan.petugas_perpustakaan,
        },
        tracer_study: {
          done: kelulusan.tracer_study_status === 'selesai',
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
    return (
      <div className="max-w-md mx-auto py-2 sm:py-4">
        <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-sm overflow-hidden">
          <div className="px-6 pt-6 pb-5 border-b border-zinc-100 text-center space-y-2.5 bg-gradient-to-b from-red-50/40 to-white">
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
                  autoComplete="name"
                  value={loginNama}
                  onChange={(e) => {
                    setLoginNama(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="Masukkan nama lengkap siswa"
                  className="w-full h-11 pl-10 pr-3.5 text-sm bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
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
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={loginNisn}
                  onChange={(e) => {
                    setLoginNisn(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="Masukkan NISN / NIS siswa"
                  className="w-full h-11 pl-10 pr-3.5 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
                />
              </div>
              <p className="text-[11px] text-zinc-400 mt-1.5">
                Masukkan NISN (atau NIS apabila NISN belum diisi di data sekolah).
              </p>
            </div>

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
                className="w-full inline-flex items-center justify-center gap-1.5 h-10 text-xs font-semibold text-zinc-500 hover:text-[#CD0B20] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kembali ke Menu Siswa &amp; Alumni</span>
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  // Status ringkas untuk badge
  const adminStatus = kelulusan.administrasi_status || 'belum_verifikasi';
  const perpusStatus = kelulusan.perpustakaan_status || 'belum_verifikasi';
  const tracerStatus = kelulusan.tracer_study_status || 'belum';
  const effectiveTracerUrl = normalizeHttpUrl(
    kelulusan.tracer_study_link_override || tracerConfig?.tracer_study_url || ''
  );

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
          <div>
            <h3 className="font-display text-lg font-bold text-zinc-950">
              Menu Syarat Pengambilan Ijazah Kelulusan
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
              Pilih salah satu menu di bawah ini untuk membuka halamannya masing-masing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {menuItems.map(({ id, number, title, desc, Icon, badge }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActivePage(id)}
                className="group w-full text-left cursor-pointer bg-white rounded-2xl border border-zinc-200 hover:border-[#CD0B20] hover:bg-red-50/20 hover:shadow-sm p-5 sm:p-6 flex flex-col justify-between gap-5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CD0B20]"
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
          <div className="px-5 sm:px-6 py-4 border-b border-zinc-200 bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setActivePage('menu')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-[#CD0B20] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kembali ke Menu 3 Syarat</span>
              </button>
              <div className="flex items-center gap-2.5">
                <Wallet className="w-5 h-5 text-[#CD0B20]" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-zinc-950">
                  Halaman Administrasi
                </h3>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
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
          <div className="px-5 sm:px-6 py-4 border-b border-zinc-200 bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setActivePage('menu')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-[#CD0B20] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kembali ke Menu 3 Syarat</span>
              </button>
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-[#CD0B20]" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-zinc-950">
                  Halaman Perpustakaan
                </h3>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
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
        <div className="px-5 sm:px-6 py-4 border-b border-zinc-200 bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setActivePage('menu')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-[#CD0B20] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kembali ke Menu 3 Syarat</span>
            </button>
            <div className="flex items-center gap-2.5">
              <Link2 className="w-5 h-5 text-[#CD0B20]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-zinc-950">
                Halaman Tracer Study
              </h3>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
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
        </div>
      </section>
    </div>
  );
}
