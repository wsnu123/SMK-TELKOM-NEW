import { useId, useMemo, useState } from 'react';
import { Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { buildPegawaiDirectory } from '../utils/directoryAutoFill';
import {
  formatIdNumber,
  formatPersonName,
  formatSentenceCase,
} from '../utils/letterAutoFormat';

export const MAX_PETUGAS = 10;

export function normalizeDaftarPetugas(source = [], fallbackPrimary = null) {
  const rows = [];
  if (Array.isArray(source) && source.length > 0) {
    for (const p of source) {
      if (!p || (!String(p.nama || '').trim() && !String(p.nip || '').trim())) continue;
      rows.push({
        nama: formatPersonName(String(p.nama || '').trim()),
        nip: formatIdNumber(String(p.nip || '').trim()),
        keterangan:
          String(p.keterangan || '').trim() === '-'
            ? ''
            : formatSentenceCase(String(p.keterangan || '').trim(), { multiline: false }),
      });
      if (rows.length >= MAX_PETUGAS) break;
    }
  }
  if (rows.length === 0 && fallbackPrimary && (fallbackPrimary.nama || fallbackPrimary.nip)) {
    rows.push({
      nama: String(fallbackPrimary.nama || '').trim(),
      nip: String(fallbackPrimary.nip || '').trim(),
      keterangan:
        String(fallbackPrimary.keterangan || '').trim() === '-'
          ? ''
          : String(fallbackPrimary.keterangan || '').trim(),
    });
  }
  return rows.slice(0, MAX_PETUGAS);
}

/**
 * Parse legacy peserta_tambahan text lines + primary assignee into a unified daftar_petugas array (max 10).
 */
export function buildInitialPetugasFromRecord(record = {}, pegawaiByNip = {}) {
  if (Array.isArray(record?.daftar_petugas) && record.daftar_petugas.length > 0) {
    return normalizeDaftarPetugas(record.daftar_petugas);
  }

  const rows = [];
  const nipPrimary = String(
    record?.nip_pemohon || record?.pengaju_nip || record?.created_by || ''
  ).trim();
  const matched = nipPrimary ? pegawaiByNip[nipPrimary.toLowerCase()] : null;
  const namaPrimary = String(
    record?.nama_pemohon || record?.pengaju_nama || matched?.nama || ''
  ).trim();
  const ketPrimary =
    record?.keterangan_petugas && record.keterangan_petugas !== '-'
      ? String(record.keterangan_petugas).trim()
      : '';

  if (namaPrimary || nipPrimary) {
    rows.push({
      nama: namaPrimary,
      nip: nipPrimary,
      keterangan: ketPrimary,
    });
  }

  const rawTambahan = String(record?.peserta_tambahan || '').trim();
  if (rawTambahan && rawTambahan !== '-') {
    const lines = rawTambahan
      .split(/[\n;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const line of lines) {
      if (rows.length >= MAX_PETUGAS) break;
      if (line.includes('|')) {
        const [nPart = '', nipPart = '', ketPart = ''] = line.split('|').map((s) => s.trim());
        if (nPart || nipPart) {
          rows.push({
            nama: nPart,
            nip: nipPart === '-' ? '' : nipPart,
            keterangan: ketPart === '-' ? '' : ketPart,
          });
        }
      } else {
        const m = line.match(/^(.+?)\s*[-–(]\s*(\d{5,})\s*\)?(?:\s*[-–]\s*(.+))?$/);
        if (m) {
          rows.push({
            nama: m[1].trim(),
            nip: m[2].trim(),
            keterangan: (m[3] || '').trim(),
          });
        } else {
          rows.push({ nama: line, nip: '', keterangan: '' });
        }
      }
    }
  }

  return rows.slice(0, MAX_PETUGAS);
}

export default function DaftarPetugasEditor({
  value = [],
  onChange,
  pegawaiList = [],
  guruList = [],
  lockFirstRow = false,
  max = MAX_PETUGAS,
  compact = false,
  label = 'Daftar Pegawai yang Ditugaskan',
}) {
  const [selectedNip, setSelectedNip] = useState('');
  const uid = useId();
  const namaListId = `${uid}-pegawai-nama`;
  const nipListId = `${uid}-pegawai-nip`;

  const rows = Array.isArray(value) ? value : [];
  const isFull = rows.length >= max;

  const {
    options: directoryOptions,
    findPegawaiByNip,
    findPegawaiByName,
  } = useMemo(() => buildPegawaiDirectory(pegawaiList, guruList), [pegawaiList, guruList]);

  const existingNips = useMemo(
    () => new Set(rows.map((r) => String(r?.nip || '').trim().toLowerCase()).filter(Boolean)),
    [rows]
  );

  const handleQuickAddPegawai = (nipVal) => {
    setSelectedNip('');
    if (!nipVal || isFull) return;
    const found = directoryOptions.find((p) => p.nip === nipVal);
    if (!found) return;
    if (existingNips.has(found.nip.toLowerCase())) return;
    onChange([
      ...rows,
      {
        nama: found.nama,
        nip: found.nip,
        keterangan: '',
      },
    ]);
  };

  const handleAddManualRow = () => {
    if (isFull) return;
    onChange([...rows, { nama: '', nip: '', keterangan: '' }]);
  };

  const handleUpdateRow = (index, field, nextVal) => {
    const updated = rows.map((row, i) => {
      if (i !== index) return row;
      if (field === 'nama') {
        const matched = findPegawaiByName(nextVal);
        if (matched) {
          return {
            ...row,
            nama: matched.nama,
            nip: matched.nip || row.nip,
          };
        }
      } else if (field === 'nip') {
        const matched = findPegawaiByNip(nextVal);
        if (matched) {
          return {
            ...row,
            nip: matched.nip,
            nama: matched.nama || row.nama,
          };
        }
      }
      return { ...row, [field]: nextVal };
    });
    onChange(updated);
  };

  const handleBlurRow = (index, field) => {
    const row = rows[index];
    if (!row) return;
    const raw = String(row[field] || '');
    if (!raw.trim()) return;
    if (field === 'nama') {
      const matched = findPegawaiByName(raw);
      if (matched) {
        onChange(
          rows.map((r, i) =>
            i === index
              ? { ...r, nama: matched.nama, nip: r.nip?.trim() ? formatIdNumber(r.nip) : matched.nip }
              : r
          )
        );
        return;
      }
    } else if (field === 'nip') {
      const matched = findPegawaiByNip(raw);
      if (matched) {
        onChange(
          rows.map((r, i) =>
            i === index
              ? { ...r, nip: matched.nip, nama: r.nama?.trim() ? r.nama : matched.nama }
              : r
          )
        );
        return;
      }
    }
    const formatted =
      field === 'nama'
        ? formatPersonName(raw)
        : field === 'nip'
        ? formatIdNumber(raw)
        : formatSentenceCase(raw, { multiline: false });
    if (formatted !== raw) {
      onChange(rows.map((r, i) => (i === index ? { ...r, [field]: formatted } : r)));
    }
  };

  const handleRemoveRow = (index) => {
    if (lockFirstRow && index === 0) return;
    onChange(rows.filter((_, i) => i !== index));
  };

  return (
    <div
      className={`rounded-xl border border-zinc-200 bg-zinc-50/70 ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
          <Users className="w-3.5 h-3.5 text-[#CD0B20]" aria-hidden="true" />
          <span>{label}</span>
        </div>
        <span
          className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md border ${
            isFull
              ? 'bg-red-50 text-[#CD0B20] border-red-200'
              : 'bg-white text-zinc-600 border-zinc-200'
          }`}
        >
          {rows.length} / {max} Orang
        </span>
      </div>

      {/* Bar Pilih Cepat dari Direktori Pegawai + Tambah Manual */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <UserPlus
            className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <select
            value={selectedNip}
            disabled={isFull}
            onChange={(e) => handleQuickAddPegawai(e.target.value)}
            aria-label="Pilih rekan pegawai dari daftar SMK Telkom"
            className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-800 focus:border-[#CD0B20] outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="">
              {isFull
                ? `Batas maksimal ${max} orang tercapai`
                : '+ Pilih & tambahkan rekan dari daftar pegawai SMK Telkom...'}
            </option>
            {directoryOptions.map((p) => {
              const alreadyAdded = existingNips.has(p.nip.toLowerCase());
              return (
                <option key={p.nip} value={p.nip} disabled={alreadyAdded}>
                  {p.nama} — NIP {p.nip}
                  {alreadyAdded ? ' (Sudah masuk)' : ''}
                </option>
              );
            })}
          </select>
        </div>

        <button
          type="button"
          disabled={isFull}
          onClick={handleAddManualRow}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:border-[#CD0B20] hover:text-[#CD0B20] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Tambah Manual</span>
        </button>
      </div>

      <datalist id={namaListId}>
        {directoryOptions.map((p) => (
          <option key={`${namaListId}-${p.nip || p.nama}`} value={p.nama}>
            {p.nip ? `NIP ${p.nip}` : p.jabatan || ''}
          </option>
        ))}
      </datalist>

      <datalist id={nipListId}>
        {directoryOptions
          .filter((p) => p.nip)
          .map((p) => (
            <option key={`${nipListId}-${p.nip}`} value={p.nip}>
              {p.nama}
            </option>
          ))}
      </datalist>

      {/* Daftar Baris Orang (No, Nama, NIP, Keterangan) */}
      {rows.length === 0 ? (
        <p className="text-xs text-zinc-500 text-center py-3 bg-white rounded-lg border border-dashed border-zinc-200">
          Belum ada pegawai ditambahkan. Pilih dari daftar di atas atau klik &ldquo;Tambah Manual&rdquo; (maks. {max} orang).
        </p>
      ) : (
        <div className="space-y-2">
          {rows.map((row, idx) => {
            const locked = lockFirstRow && idx === 0;
            return (
              <div
                key={`petugas-row-${idx}`}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white border border-zinc-200/90 rounded-lg p-2"
              >
                <div className="sm:col-span-5 flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-md bg-zinc-100 text-zinc-600 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    readOnly={locked}
                    list={locked ? undefined : namaListId}
                    autoCapitalize="words"
                    autoCorrect="on"
                    spellCheck={true}
                    value={row.nama || ''}
                    onChange={(e) => handleUpdateRow(idx, 'nama', e.target.value)}
                    onBlur={() => !locked && handleBlurRow(idx, 'nama')}
                    placeholder="Nama guru (auto-NIP)"
                    aria-label={`Nama pegawai ke-${idx + 1}`}
                    className={`w-full h-8 px-2.5 text-xs rounded-md border outline-none ${
                      locked
                        ? 'bg-zinc-100/80 border-zinc-200 text-zinc-700 font-medium cursor-not-allowed'
                        : 'bg-white border-zinc-200 focus:border-[#CD0B20] text-zinc-900'
                    }`}
                  />
                </div>

                <div className="sm:col-span-3">
                  <input
                    type="text"
                    readOnly={locked}
                    list={locked ? undefined : nipListId}
                    inputMode="numeric"
                    value={row.nip || ''}
                    onChange={(e) => handleUpdateRow(idx, 'nip', e.target.value)}
                    onBlur={() => !locked && handleBlurRow(idx, 'nip')}
                    placeholder="NIP (auto-Nama)"
                    aria-label={`NIP pegawai ke-${idx + 1}`}
                    className={`w-full h-8 px-2.5 text-xs font-mono rounded-md border outline-none ${
                      locked
                        ? 'bg-zinc-100/80 border-zinc-200 text-zinc-700 cursor-not-allowed'
                        : 'bg-white border-zinc-200 focus:border-[#CD0B20] text-zinc-900'
                    }`}
                  />
                </div>

                <div className="sm:col-span-3">
                  <input
                    type="text"
                    maxLength={100}
                    autoCapitalize="sentences"
                    autoCorrect="on"
                    spellCheck={true}
                    value={row.keterangan || ''}
                    onChange={(e) => handleUpdateRow(idx, 'keterangan', e.target.value)}
                    onBlur={() => handleBlurRow(idx, 'keterangan')}
                    placeholder="Keterangan (opsional)"
                    aria-label={`Keterangan pegawai ke-${idx + 1}`}
                    className="w-full h-8 px-2.5 text-xs bg-white border border-zinc-200 focus:border-[#CD0B20] rounded-md text-zinc-900 outline-none"
                  />
                </div>

                <div className="sm:col-span-1 flex justify-end">
                  {locked ? (
                    <span className="text-[10px] font-semibold text-zinc-400 px-1">Anda</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(idx)}
                      aria-label={`Hapus pegawai ke-${idx + 1}`}
                      title="Hapus dari daftar"
                      className="w-8 h-8 rounded-md text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-zinc-500">
        Semua pegawai di daftar ini otomatis masuk ke tabel <strong>No | Nama | NIP | Keterangan</strong> pada surat resmi (maks. {max} orang).
      </p>
    </div>
  );
}
