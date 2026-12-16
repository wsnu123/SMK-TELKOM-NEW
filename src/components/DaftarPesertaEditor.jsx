import { useMemo, useState } from 'react';
import { Trash2, UserPlus, Users } from 'lucide-react';
import { buildStudentDirectory, formatStudentNisNisn } from '../utils/directoryAutoFill';
import { formatIdNumber, formatKelas, formatPersonName } from '../utils/letterAutoFormat';

export function normalizeDaftarPeserta(rows = []) {
  return (Array.isArray(rows) ? rows : [])
    .map((p) => ({
      nama: p?.nama ? formatPersonName(String(p.nama)) : '',
      kelas: p?.kelas ? formatKelas(String(p.kelas)) : '',
      nis: p?.nis ? formatIdNumber(String(p.nis)) : '',
    }))
    .filter((p) => p.nama || p.kelas || p.nis);
}

export default function DaftarPesertaEditor({
  value = [],
  onChange,
  siswaList = [],
  siswaIndividuList = [],
  idPrefix = 'peserta',
  label = 'Daftar Peserta Siswa (Bisa Edit / Tambah / Hapus)',
  compact = true,
}) {
  const [quickKelasFilter, setQuickKelasFilter] = useState('');
  const [quickSelectedStudentId, setQuickSelectedStudentId] = useState('');

  const rows =
    Array.isArray(value) && value.length > 0 ? value : [{ nama: '', kelas: '', nis: '' }];

  const { allStudents, kelasOptions, findStudentByName, findStudentByNisOrNisn } = useMemo(
    () => buildStudentDirectory(siswaIndividuList, siswaList),
    [siswaIndividuList, siswaList]
  );

  const quickFilteredStudents = useMemo(() => {
    const base = quickKelasFilter
      ? allStudents.filter((s) => s.kelas === quickKelasFilter)
      : allStudents;
    return [...base].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }, [allStudents, quickKelasFilter]);

  const handleRowChange = (idx, field, nextVal) => {
    const updated = rows.map((row, i) => {
      if (i !== idx) return row;
      if (field === 'nama') {
        const matched = findStudentByName(nextVal, row.kelas);
        if (matched) {
          return {
            ...row,
            nama: matched.nama,
            nis: formatStudentNisNisn(matched) || row.nis,
            kelas: matched.kelas || row.kelas,
          };
        }
      } else if (field === 'nis') {
        const matched = findStudentByNisOrNisn(nextVal);
        if (matched) {
          return {
            ...row,
            nis: formatStudentNisNisn(matched) || nextVal,
            nama: matched.nama || row.nama,
            kelas: matched.kelas || row.kelas,
          };
        }
      }
      return { ...row, [field]: nextVal };
    });
    onChange(updated);
  };

  const handleRowBlur = (idx, field) => {
    const updated = rows.map((row, i) => {
      if (i !== idx) return row;
      const val = String(row[field] || '');
      if (!val.trim()) return row;
      if (field === 'nama') {
        const matched = findStudentByName(val, row.kelas);
        if (matched) {
          return {
            ...row,
            nama: matched.nama,
            nis: row.nis && String(row.nis).trim() ? formatIdNumber(row.nis) : formatStudentNisNisn(matched),
            kelas: row.kelas && String(row.kelas).trim() ? row.kelas : matched.kelas,
          };
        }
        const formatted = formatPersonName(val);
        return formatted === val ? row : { ...row, nama: formatted };
      }
      if (field === 'nis') {
        const matched = findStudentByNisOrNisn(val);
        if (matched) {
          return {
            ...row,
            nis: formatStudentNisNisn(matched) || formatIdNumber(val),
            nama: row.nama && String(row.nama).trim() ? row.nama : matched.nama,
            kelas: row.kelas && String(row.kelas).trim() ? row.kelas : matched.kelas,
          };
        }
      }
      const formatted = field === 'kelas' ? formatKelas(val) : formatIdNumber(val);
      return formatted === val ? row : { ...row, [field]: formatted };
    });
    onChange(updated);
  };

  const handleQuickAdd = (studentId) => {
    setQuickSelectedStudentId('');
    if (!studentId) return;
    const picked = allStudents.find((s) => s.id === studentId);
    if (!picked) return;
    const alreadyExists = rows.some(
      (r) =>
        (picked.nis && String(r.nis || '').trim() === picked.nis) ||
        (String(r.nama || '').trim().toLowerCase() === picked.nama.toLowerCase() &&
          String(r.kelas || '').trim().toLowerCase() === picked.kelas.toLowerCase())
    );
    if (alreadyExists) return;
    const emptyIdx = rows.findIndex(
      (r) =>
        !String(r.nama || '').trim() &&
        !String(r.kelas || '').trim() &&
        !String(r.nis || '').trim()
    );
    const entry = { nama: picked.nama, kelas: picked.kelas, nis: formatStudentNisNisn(picked) };
    if (emptyIdx >= 0) {
      onChange(rows.map((r, i) => (i === emptyIdx ? entry : r)));
    } else {
      onChange([...rows, entry]);
    }
  };

  const handleAddRow = () => {
    onChange([...rows, { nama: '', kelas: quickKelasFilter || '', nis: '' }]);
  };

  const handleRemoveRow = (idx) => {
    if (rows.length <= 1) {
      onChange([{ nama: '', kelas: '', nis: '' }]);
      return;
    }
    onChange(rows.filter((_, i) => i !== idx));
  };

  const globalListId = `${idPrefix}-all-students`;
  const globalNisListId = `${idPrefix}-all-students-nis`;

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
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md border bg-white text-zinc-600 border-zinc-200 tabular-nums">
            {rows.filter((r) => String(r.nama || '').trim()).length} Siswa
          </span>
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-semibold text-[#CD0B20] bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3 h-3" aria-hidden="true" />
            <span>Tambah Baris</span>
          </button>
        </div>
      </div>

      {/* Pilih cepat siswa dari Data Induk */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="sm:col-span-4">
          <select
            value={quickKelasFilter}
            onChange={(e) => setQuickKelasFilter(e.target.value)}
            aria-label="Filter kelas siswa"
            className="w-full h-8 px-2 text-xs font-medium rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-white text-zinc-800 outline-none cursor-pointer"
          >
            <option value="">Semua Kelas ({kelasOptions.length})</option>
            {kelasOptions.map((kls) => (
              <option key={`${idPrefix}-qf-${kls}`} value={kls}>
                {kls}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-8">
          <select
            value={quickSelectedStudentId}
            onChange={(e) => handleQuickAdd(e.target.value)}
            aria-label="Tambah cepat siswa dari Data Induk"
            className="w-full h-8 px-2 text-xs rounded-lg border border-zinc-200 focus:border-[#CD0B20] bg-white text-zinc-800 outline-none cursor-pointer"
          >
            <option value="">
              + Pilih cepat siswa ({quickFilteredStudents.length} siswa — auto Kelas &amp; NIS)...
            </option>
            {quickFilteredStudents.map((s) => (
              <option key={`${idPrefix}-qopt-${s.id}`} value={s.id}>
                {s.nama} — {s.kelas} (NIS {s.nis || '-'})
              </option>
            ))}
          </select>
        </div>
      </div>

      <datalist id={globalListId}>
        {allStudents.map((s) => (
          <option key={`${idPrefix}-gdl-${s.id}`} value={s.nama}>
            {s.kelas} · NIS {formatStudentNisNisn(s)}
          </option>
        ))}
      </datalist>

      <datalist id={globalNisListId}>
        {allStudents
          .filter((s) => s.nis || s.nisn)
          .map((s) => (
            <option key={`${idPrefix}-ndl-${s.id}`} value={s.nis || s.nisn}>
              {s.nama} · {s.kelas}
            </option>
          ))}
      </datalist>

      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
        {rows.map((row, idx) => {
          const hasCustomKelas = row.kelas && !kelasOptions.includes(row.kelas);
          return (
            <div
              key={`${idPrefix}-row-${idx}`}
              className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center bg-white p-2 rounded-lg border border-zinc-200/80"
            >
              <div className="sm:col-span-1 flex items-center justify-between sm:justify-center">
                <span className="font-mono text-[11px] font-semibold text-zinc-500 tabular-nums">
                  {idx + 1}.
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveRow(idx)}
                  aria-label={`Hapus peserta ${idx + 1}`}
                  className="sm:hidden text-zinc-400 hover:text-[#CD0B20] p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="sm:col-span-5">
                <input
                  type="text"
                  list={globalListId}
                  autoCapitalize="words"
                  autoCorrect="on"
                  spellCheck={true}
                  value={row.nama || ''}
                  onChange={(e) => handleRowChange(idx, 'nama', e.target.value)}
                  onBlur={() => handleRowBlur(idx, 'nama')}
                  placeholder={`Nama siswa ${idx + 1} (auto-NIS/NISN)`}
                  aria-label={`Nama peserta ${idx + 1}`}
                  className="w-full h-8 px-2.5 text-xs rounded-md border border-zinc-200 focus:border-[#CD0B20] outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <select
                  value={row.kelas || ''}
                  onChange={(e) => handleRowChange(idx, 'kelas', e.target.value)}
                  aria-label={`Kelas peserta ${idx + 1}`}
                  className="w-full h-8 px-2 text-xs rounded-md border border-zinc-200 focus:border-[#CD0B20] bg-white text-zinc-900 outline-none cursor-pointer"
                >
                  <option value="">— Kelas —</option>
                  {hasCustomKelas && <option value={row.kelas}>{row.kelas}</option>}
                  {kelasOptions.map((kls) => (
                    <option key={`${idPrefix}-k-${idx}-${kls}`} value={kls}>
                      {kls}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <input
                  type="text"
                  list={globalNisListId}
                  inputMode="numeric"
                  value={row.nis || ''}
                  onChange={(e) => handleRowChange(idx, 'nis', e.target.value)}
                  onBlur={() => handleRowBlur(idx, 'nis')}
                  placeholder="NIS / NISN"
                  aria-label={`NIS peserta ${idx + 1}`}
                  className="w-full h-8 px-2 text-xs font-mono tabular-nums rounded-md border border-zinc-200 focus:border-[#CD0B20] outline-none"
                />
              </div>

              <div className="hidden sm:flex sm:col-span-1 justify-end">
                <button
                  type="button"
                  onClick={() => handleRemoveRow(idx)}
                  aria-label={`Hapus peserta ${idx + 1}`}
                  className="w-7 h-7 rounded-md text-zinc-400 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
