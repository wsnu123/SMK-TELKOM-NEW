import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { INITIAL_SISWA_INDIVIDU } from '../seeds/siswaIndividuSeed';
import { compareKelasNames } from '../utils/directoryAutoFill';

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
  onSaveSyaratRecord,
  onPrintKartu = null,
}) {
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
      if (!r || r.id === 'settings-tracer-study' || r.record_type === 'config') continue;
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
        perpustakaan_status: String(matched?.perpustakaan_status || 'belum_verifikasi'),
        tagihan_perpustakaan_rincian: String(matched?.tagihan_perpustakaan_rincian || ''),
        tanggal_perpustakaan: String(matched?.tanggal_perpustakaan || ''),
        petugas_perpustakaan: String(matched?.petugas_perpustakaan || ''),
        tracer_study_status: String(matched?.tracer_study_status || 'belum'),
        tracer_study_link_override: String(matched?.tracer_study_link_override || ''),
        tracer_study_bukti_catatan: String(matched?.tracer_study_bukti_catatan || ''),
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
        perpustakaan_status: String(r.perpustakaan_status || 'belum_verifikasi'),
        tagihan_perpustakaan_rincian: String(r.tagihan_perpustakaan_rincian || ''),
        tanggal_perpustakaan: String(r.tanggal_perpustakaan || ''),
        petugas_perpustakaan: String(r.petugas_perpustakaan || ''),
        tracer_study_status: String(r.tracer_study_status || 'belum'),
        tracer_study_link_override: String(r.tracer_study_link_override || ''),
        tracer_study_bukti_catatan: String(r.tracer_study_bukti_catatan || ''),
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
    let siapAmbil = 0;
    let menungguTracer = 0;
    for (const r of mergedStudents) {
      if (r.administrasi_status === 'ada_tagihan' || r.perpustakaan_status === 'ada_tagihan') {
        adaTagihan += 1;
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
    return { adaTagihan, siapAmbil, menungguTracer };
  }, [mergedStudents]);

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
      await onSaveSyaratRecord({
        ...tracerConfig,
        id: 'settings-tracer-study',
        record_type: 'config',
        tracer_study_url: tracerUrl.trim(),
        tracer_study_catatan: tracerCatatan.trim(),
        updated_at: new Date().toISOString(),
      });
      setConfigSavedNotice(true);
      window.setTimeout(() => setConfigSavedNotice(false), 3000);
    } finally {
      setSavingConfig(false);
    }
  };

  const openEditModal = (row) => {
    setEditingRow({
      ...row,
      isNew: false,
    });
  };

  const openAddManualModal = () => {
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
      perpustakaan_status: 'belum_verifikasi',
      tagihan_perpustakaan_rincian: '',
      tanggal_perpustakaan: '',
      petugas_perpustakaan: '',
      tracer_study_status: 'belum',
      tracer_study_link_override: '',
      tracer_study_bukti_catatan: '',
      tanggal_tracer_study: '',
      petugas_tracer_study: '',
    });
  };

  const handleSaveEditingRow = async (e) => {
    e.preventDefault();
    if (!editingRow || !canCrud || !onSaveSyaratRecord) return;
    if (!String(editingRow.nama || '').trim()) return;
    if (!normalizeIdKey(editingRow.nisn) && !normalizeIdKey(editingRow.nis)) return;

    setSavingRow(true);
    try {
      const cleanKey = normalizeIdKey(editingRow.nis || editingRow.nisn);
      const recordId =
        editingRow.isNew && cleanKey ? `kelulusan-${cleanKey}` : editingRow.id;
      await onSaveSyaratRecord({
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
        perpustakaan_status: editingRow.perpustakaan_status || 'belum_verifikasi',
        tagihan_perpustakaan_rincian: String(editingRow.tagihan_perpustakaan_rincian || '').trim(),
        tanggal_perpustakaan: String(editingRow.tanggal_perpustakaan || '').trim(),
        petugas_perpustakaan: String(editingRow.petugas_perpustakaan || '').trim(),
        tracer_study_status: editingRow.tracer_study_status || 'belum',
        tracer_study_link_override: String(editingRow.tracer_study_link_override || '').trim(),
        tracer_study_bukti_catatan: String(editingRow.tracer_study_bukti_catatan || '').trim(),
        tanggal_tracer_study: String(editingRow.tanggal_tracer_study || '').trim(),
        petugas_tracer_study: String(editingRow.petugas_tracer_study || '').trim(),
        updated_at: new Date().toISOString(),
      });
      setEditingRow(null);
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
      {/* 1. Pengaturan Link Tracer Study Global */}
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

      {/* 2. Daftar Siswa/Alumni & Pengaturan Tagihan Administrasi / Perpustakaan / Tracer Study */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 shadow-2xs overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-zinc-950">
              Data Tagihan Administrasi, Perpustakaan &amp; Tracer Study Siswa/Alumni
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Ada tagihan: <strong className="text-[#CD0B20]">{summary.adaTagihan}</strong> ·
              Konfirmasi Tracer masuk:{' '}
              <strong className="text-amber-700">{summary.menungguTracer}</strong> · Siap ambil
              ijazah (3/3): <strong className="text-emerald-700">{summary.siapAmbil}</strong>
            </p>
          </div>
          {canCrud && (
            <button
              type="button"
              onClick={openAddManualModal}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Alumni / Siswa</span>
            </button>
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
            <option value="ADA_TAGIHAN">Ada Tagihan ({summary.adaTagihan})</option>
            <option value="MENUNGGU_TRACER">Konfirmasi Tracer Masuk ({summary.menungguTracer})</option>
            <option value="SIAP_IJAZAH">Siap Ambil Ijazah 3/3 ({summary.siapAmbil})</option>
          </select>
        </div>

        {/* Tabel Desktop */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Siswa / Alumni</th>
                <th className="py-3 px-3">NIS / NISN</th>
                <th className="py-3 px-3">Administrasi</th>
                <th className="py-3 px-3">Perpustakaan</th>
                <th className="py-3 px-3">Tracer Study</th>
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
                  <td className="py-3 px-3">
                    {renderBadge('admin', row)}
                    {row.administrasi_status === 'ada_tagihan' && row.tagihan_administrasi_rincian && (
                      <p className="text-[11px] text-zinc-500 mt-1 line-clamp-1 max-w-[200px]">
                        {row.tagihan_administrasi_rincian}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    {renderBadge('perpus', row)}
                    {row.perpustakaan_status === 'ada_tagihan' && row.tagihan_perpustakaan_rincian && (
                      <p className="text-[11px] text-zinc-500 mt-1 line-clamp-1 max-w-[200px]">
                        {row.tagihan_perpustakaan_rincian}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-3">{renderBadge('tracer', row)}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {canCrud && (
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-red-50 hover:text-[#CD0B20] rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Atur Tagihan</span>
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
              </div>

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
              </div>

              {/* 3. TRACER STUDY */}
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
              </div>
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
                <span>Simpan Status Kelulusan</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
