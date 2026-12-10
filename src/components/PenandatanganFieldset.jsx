import { UserCheck } from 'lucide-react';
import {
  DEFAULT_PEGAWAI_DIRECTORY,
  WAKA_PEJABAT_CONFIG,
} from '../seeds/pegawaiDirectory';
import { KOP_SEKOLAH } from '../utils/exportAndPrint';

const WAKA_PRESETS = Object.values(WAKA_PEJABAT_CONFIG).map((item) => {
  const bidang = String(item.jabatan || '')
    .replace(/^Waka\s+/i, '')
    .trim();
  return {
    nip: item.nip,
    nama: item.nama,
    bidang,
    jabatan: `a.n. Kepala Sekolah / Waka Bidang ${bidang}`,
  };
});

const MODE_OPTIONS = [
  { id: 'ks', label: 'Kepala Sekolah (KS)' },
  { id: 'waka', label: 'Waka (a.n. KS)' },
  { id: 'poh', label: 'POH KS' },
];

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultPenandatangan(record = null) {
  const rawTipe = String(record?.penandatangan_tipe || '').trim().toLowerCase();
  const tipe = rawTipe === 'waka' || rawTipe === 'poh' ? rawTipe : 'ks';
  const resolvedTanggal =
    record?.tgl_penandatanganan ||
    record?.tanggal_surat ||
    record?.tgl_surat ||
    getTodayIsoDate();

  if (record?.jabatan_penandatangan || record?.nama_penandatangan || record?.nip_penandatangan) {
    return {
      penandatangan_tipe: tipe,
      jabatan_penandatangan:
        record.jabatan_penandatangan ||
        (tipe === 'poh'
          ? 'POH Kepala Sekolah'
          : tipe === 'waka'
          ? WAKA_PRESETS[0]?.jabatan || 'a.n. Kepala Sekolah / Waka Bidang Kurikulum'
          : 'Kepala Sekolah'),
      nama_penandatangan:
        record.nama_penandatangan ||
        (tipe === 'ks' ? KOP_SEKOLAH.kepalaSekolah : ''),
      nip_penandatangan:
        record.nip_penandatangan ||
        (tipe === 'ks' ? KOP_SEKOLAH.nipKepalaSekolah : ''),
      tanggal_surat: resolvedTanggal,
    };
  }
  return {
    penandatangan_tipe: 'ks',
    jabatan_penandatangan: 'Kepala Sekolah',
    nama_penandatangan: KOP_SEKOLAH.kepalaSekolah,
    nip_penandatangan: KOP_SEKOLAH.nipKepalaSekolah,
    tanggal_surat: resolvedTanggal,
  };
}

export default function PenandatanganFieldset({
  value,
  onChange,
  pegawaiList = [],
  compact = false,
}) {
  const current = value || createDefaultPenandatangan();
  const mode = current.penandatangan_tipe || 'ks';
  const currentTanggal = current.tanggal_surat || getTodayIsoDate();

  const pohCandidates =
    Array.isArray(pegawaiList) && pegawaiList.length > 0
      ? pegawaiList.filter(
          (p) =>
            p?.nip &&
            p.nip !== 'wisnu' &&
            p.nip !== '123456' &&
            p.nip !== KOP_SEKOLAH.nipKepalaSekolah
        )
      : DEFAULT_PEGAWAI_DIRECTORY.filter(
          (p) =>
            p?.nip &&
            p.nip !== 'wisnu' &&
            p.nip !== '123456' &&
            p.nip !== KOP_SEKOLAH.nipKepalaSekolah
        );

  const handleModeSelect = (nextMode) => {
    if (nextMode === 'ks') {
      onChange({
        penandatangan_tipe: 'ks',
        jabatan_penandatangan: 'Kepala Sekolah',
        nama_penandatangan: KOP_SEKOLAH.kepalaSekolah,
        nip_penandatangan: KOP_SEKOLAH.nipKepalaSekolah,
        tanggal_surat: currentTanggal,
      });
      return;
    }

    if (nextMode === 'waka') {
      const preset = WAKA_PRESETS[0] || {
        jabatan: 'a.n. Kepala Sekolah / Waka Bidang Humas',
        nama: '',
        nip: '',
      };
      onChange({
        penandatangan_tipe: 'waka',
        jabatan_penandatangan: preset.jabatan,
        nama_penandatangan: preset.nama,
        nip_penandatangan: preset.nip,
        tanggal_surat: currentTanggal,
      });
      return;
    }

    // POH KS
    const defaultPoh = WAKA_PRESETS[1] || WAKA_PRESETS[0] || { nama: '', nip: '' };
    onChange({
      penandatangan_tipe: 'poh',
      jabatan_penandatangan: 'POH Kepala Sekolah',
      nama_penandatangan:
        mode === 'poh' && current.nama_penandatangan
          ? current.nama_penandatangan
          : defaultPoh.nama,
      nip_penandatangan:
        mode === 'poh' && current.nip_penandatangan
          ? current.nip_penandatangan
          : defaultPoh.nip,
      tanggal_surat: currentTanggal,
    });
  };

  const handleWakaPresetChange = (nip) => {
    const preset = WAKA_PRESETS.find((w) => w.nip === nip);
    if (!preset) return;
    onChange({
      penandatangan_tipe: 'waka',
      jabatan_penandatangan: preset.jabatan,
      nama_penandatangan: preset.nama,
      nip_penandatangan: preset.nip,
      tanggal_surat: currentTanggal,
    });
  };

  const handlePohPresetChange = (nip) => {
    const picked = pohCandidates.find((p) => String(p.nip) === String(nip));
    if (!picked) return;
    onChange({
      penandatangan_tipe: 'poh',
      jabatan_penandatangan: current.jabatan_penandatangan || 'POH Kepala Sekolah',
      nama_penandatangan: picked.nama || '',
      nip_penandatangan: picked.nip || '',
      tanggal_surat: currentTanggal,
    });
  };

  const updateField = (field, nextVal) => {
    onChange({
      ...current,
      tanggal_surat: currentTanggal,
      [field]: nextVal,
    });
  };

  return (
    <div
      className={`rounded-xl border border-zinc-200 bg-zinc-50/70 ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
          <UserCheck className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
          <span>Penandatangan Surat (TTD)</span>
        </div>
        <span className="text-[11px] text-zinc-500">
          Pilih KS, Waka (a.n. KS), POH KS &amp; Tanggal Surat
        </span>
      </div>

      {/* Pilihan Tipe Penandatangan */}
      <div className="grid grid-cols-3 gap-1.5">
        {MODE_OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleModeSelect(opt.id)}
              className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-all text-center ${
                active
                  ? 'bg-[#CD0B20] border-[#CD0B20] text-white shadow-xs'
                  : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Pilihan Cepat Pejabat untuk Waka / POH KS */}
      {mode === 'waka' && (
        <div>
          <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
            Pilih Pejabat Waka (Auto-isi Jabatan, Nama &amp; NIP)
          </label>
          <select
            value={
              WAKA_PRESETS.some((w) => w.nip === current.nip_penandatangan)
                ? current.nip_penandatangan
                : ''
            }
            onChange={(e) => handleWakaPresetChange(e.target.value)}
            className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none cursor-pointer"
          >
            <option value="">— Pilih Waka atau ketik manual di bawah —</option>
            {WAKA_PRESETS.map((w) => (
              <option key={w.nip} value={w.nip}>
                Waka Bidang {w.bidang} — {w.nama} (NIP {w.nip})
              </option>
            ))}
          </select>
        </div>
      )}

      {mode === 'poh' && (
        <div>
          <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
            Pilih Pejabat POH Kepala Sekolah (Auto-isi Nama &amp; NIP)
          </label>
          <select
            value={
              pohCandidates.some((p) => String(p.nip) === String(current.nip_penandatangan))
                ? current.nip_penandatangan
                : ''
            }
            onChange={(e) => handlePohPresetChange(e.target.value)}
            className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none cursor-pointer"
          >
            <option value="">— Pilih pejabat/pegawai atau ketik manual di bawah —</option>
            {pohCandidates.map((p) => (
              <option key={p.nip} value={p.nip}>
                {p.nama} {p.jabatan ? `(${p.jabatan})` : ''} — NIP {p.nip}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Field Jabatan, Tanggal Surat (TTD), Nama, NIP Penandatangan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
            Jabatan Penandatangan
          </label>
          <input
            type="text"
            value={current.jabatan_penandatangan || ''}
            onChange={(e) => updateField('jabatan_penandatangan', e.target.value)}
            placeholder="Contoh: Kepala Sekolah / POH Kepala Sekolah / a.n. Kepala Sekolah / Waka Bidang Kurikulum"
            className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none text-zinc-900"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
            Tanggal Surat (TTD)
          </label>
          <input
            type="date"
            value={currentTanggal}
            onChange={(e) => updateField('tanggal_surat', e.target.value)}
            className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none text-zinc-900"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
            Nama Penandatangan
          </label>
          <input
            type="text"
            value={current.nama_penandatangan || ''}
            onChange={(e) => updateField('nama_penandatangan', e.target.value)}
            placeholder="Nama lengkap beserta gelar"
            className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none text-zinc-900"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
            NIP Penandatangan
          </label>
          <input
            type="text"
            value={current.nip_penandatangan || ''}
            onChange={(e) => updateField('nip_penandatangan', e.target.value)}
            placeholder="Contoh: 07790022"
            className="w-full h-9 px-3 text-xs font-mono bg-white border border-zinc-200 rounded-lg focus:border-[#CD0B20] outline-none text-zinc-900"
          />
        </div>
      </div>
    </div>
  );
}
