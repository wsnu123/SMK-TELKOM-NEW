import fs from 'fs';
import path from 'path';
import type { Response } from 'express';
import {
  DEFAULT_PEGAWAI_DIRECTORY,
  mergeDefaultPegawai,
} from '../src/seeds/pegawaiDirectory.js';
import {
  INITIAL_DEMO_BOOKING,
  INITIAL_DEMO_DISPOSISI,
  INITIAL_DEMO_PERMOHONAN_TAMU,
  INITIAL_DEMO_SURAT,
  INITIAL_DEMO_SURAT_MASUK,
} from '../src/seeds/initialAdminSeeds.js';
import { INITIAL_DATA_SISWA } from '../src/seeds/dataSiswaSeed.js';
import { INITIAL_SISWA_INDIVIDU } from '../src/seeds/siswaIndividuSeed.js';
import { INITIAL_DATA_GURU } from '../src/seeds/dataGuruSeed.js';
import { INITIAL_SERTIFIKAT_GURU } from '../src/seeds/sertifikatGuruSeed.js';
import { buildUnifiedRekapRecords } from '../src/utils/exportAndPrint.js';

export type CollectionName =
  | 'surat_keluar'
  | 'surat_masuk'
  | 'disposisi'
  | 'booking_fasilitas'
  | 'permohonan_tamu'
  | 'pengantar_lomba'
  | 'dispen_siswa'
  | 'sertifikat_guru'
  | 'data_siswa'
  | 'data_siswa_individu'
  | 'data_guru'
  | 'pegawai'
  | 'rekap_arsip';

export const ALLOWED_COLLECTIONS: ReadonlySet<CollectionName> = new Set<CollectionName>([
  'surat_keluar',
  'surat_masuk',
  'disposisi',
  'booking_fasilitas',
  'permohonan_tamu',
  'pengantar_lomba',
  'dispen_siswa',
  'sertifikat_guru',
  'data_siswa',
  'data_siswa_individu',
  'data_guru',
  'pegawai',
  'rekap_arsip',
]);

const REKAP_SOURCE_COLLECTIONS: ReadonlySet<CollectionName> = new Set<CollectionName>([
  'surat_masuk',
  'surat_keluar',
  'pengantar_lomba',
  'dispen_siswa',
  'permohonan_tamu',
]);

export interface StoredRecord {
  id: string;
  [key: string]: unknown;
}

export interface DatabaseState {
  version: number;
  updatedAt: string;
  collections: Record<CollectionName, StoredRecord[]>;
}

export const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'smk-telkom-data')
  : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function createInitialState(): DatabaseState {
  const { list: mergedPegawai } = mergeDefaultPegawai(DEFAULT_PEGAWAI_DIRECTORY);
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    collections: {
      surat_keluar: structuredClone(INITIAL_DEMO_SURAT) as StoredRecord[],
      surat_masuk: structuredClone(INITIAL_DEMO_SURAT_MASUK) as StoredRecord[],
      disposisi: structuredClone(INITIAL_DEMO_DISPOSISI) as StoredRecord[],
      booking_fasilitas: structuredClone(INITIAL_DEMO_BOOKING) as StoredRecord[],
      permohonan_tamu: structuredClone(INITIAL_DEMO_PERMOHONAN_TAMU) as StoredRecord[],
      pengantar_lomba: [],
      dispen_siswa: [],
      sertifikat_guru: structuredClone(INITIAL_SERTIFIKAT_GURU) as StoredRecord[],
      data_siswa: structuredClone(INITIAL_DATA_SISWA) as StoredRecord[],
      data_siswa_individu: structuredClone(INITIAL_SISWA_INDIVIDU) as StoredRecord[],
      data_guru: structuredClone(INITIAL_DATA_GURU) as StoredRecord[],
      pegawai: structuredClone(mergedPegawai) as StoredRecord[],
      rekap_arsip: [],
    },
  };
}

function syncRekapArsipState(state: DatabaseState): boolean {
  const liveRecords = buildUnifiedRekapRecords({
    suratMasukList: state.collections.surat_masuk || [],
    suratKeluarList: state.collections.surat_keluar || [],
    pengantarLombaList: state.collections.pengantar_lomba || [],
    dispenSiswaList: state.collections.dispen_siswa || [],
    guestTickets: state.collections.permohonan_tamu || [],
  }) as unknown as Array<Record<string, unknown>>;

  const existing = Array.isArray(state.collections.rekap_arsip)
    ? state.collections.rekap_arsip
    : [];
  const byId = new Map<string, StoredRecord>();
  for (const row of existing) {
    const key = String(row?.id || row?.rekap_id || '').trim();
    if (key) byId.set(key, row);
  }

  const liveIds = new Set<string>();
  let changed = false;
  const nowIso = new Date().toISOString();

  for (const rec of liveRecords) {
    const id = String(rec.rekap_id || '').trim();
    if (!id) continue;
    liveIds.add(id);

    const prev = byId.get(id);
    if (prev?.deleted_from_rekap === true) {
      continue;
    }

    const nextSnap: StoredRecord = {
      ...rec,
      id,
      rekap_id: id,
      sumber_dihapus: false,
      deleted_from_rekap: false,
      archived_at: typeof prev?.archived_at === 'string' ? prev.archived_at : nowIso,
    };

    if (!prev) {
      byId.set(id, nextSnap);
      changed = true;
    } else {
      const prevComparable = JSON.stringify({ ...prev, archived_at: '' });
      const nextComparable = JSON.stringify({ ...nextSnap, archived_at: '' });
      if (prevComparable !== nextComparable) {
        byId.set(id, nextSnap);
        changed = true;
      }
    }
  }

  for (const [id, prev] of byId.entries()) {
    if (!liveIds.has(id) && prev.deleted_from_rekap !== true && prev.sumber_dihapus !== true) {
      byId.set(id, {
        ...prev,
        sumber_dihapus: true,
        sumber_dihapus_at: nowIso,
      });
      changed = true;
    }
  }

  if (changed) {
    state.collections.rekap_arsip = Array.from(byId.values());
  }
  return changed;
}

let dbState: DatabaseState | null = null;
const sseClients = new Set<Response>();

function persistState(state: DatabaseState) {
  try {
    ensureDataDir();
    const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), { mode: 0o600 });
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.warn('Gagal menulis db.json ke disk (melanjutkan di memori):', err);
  }
}

export function getDbState(): DatabaseState {
  if (dbState) return dbState;
  ensureDataDir();

  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      const initial = createInitialState();
      const mergedCollections: Record<CollectionName, StoredRecord[]> = {
        ...initial.collections,
      };
      let needsPersist = false;
      for (const col of ALLOWED_COLLECTIONS) {
        if (parsed.collections && Array.isArray(parsed.collections[col]) && parsed.collections[col].length > 0) {
          mergedCollections[col] = parsed.collections[col] as StoredRecord[];
        } else if (col === 'data_siswa_individu') {
          needsPersist = true;
        }
      }

      // Sinkronkan NIS resmi Kelas XII dari seed apabila data lama di db.json masih kosong
      if (Array.isArray(mergedCollections.data_siswa_individu)) {
        const seedById = new Map(
          (initial.collections.data_siswa_individu || []).map((s) => [String(s.id), s])
        );
        let siswaBackfilled = false;
        mergedCollections.data_siswa_individu = mergedCollections.data_siswa_individu.map((rec) => {
          const seed = seedById.get(String(rec.id));
          if (seed && !String(rec.nis || '').trim() && String(seed.nis || '').trim()) {
            siswaBackfilled = true;
            return {
              ...rec,
              nis: seed.nis,
              nama: seed.nama,
              jk: seed.jk,
            };
          }
          return rec;
        });
        if (siswaBackfilled) {
          needsPersist = true;
        }
      }

      const { list: mergedPegawai, changed } = mergeDefaultPegawai(mergedCollections.pegawai);
      mergedCollections.pegawai = mergedPegawai as StoredRecord[];

      dbState = {
        version: typeof parsed.version === 'number' ? parsed.version : 1,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        collections: mergedCollections,
      };
      const rekapSynced = syncRekapArsipState(dbState);
      if (changed || needsPersist || rekapSynced) {
        persistState(dbState);
      }
      return dbState;
    } catch (err) {
      console.error('Gagal membaca data/db.json, membuat ulang state awal:', err);
    }
  }

  dbState = createInitialState();
  syncRekapArsipState(dbState);
  persistState(dbState);
  return dbState;
}

export function stripSecretFields(record: StoredRecord): StoredRecord {
  const { passwordHash: _ph, password: _pw, ...safe } = record;
  return safe;
}

export function getCollection(name: CollectionName, { includeSecrets = false } = {}): StoredRecord[] {
  const state = getDbState();
  const list = state.collections[name] || [];
  if (name === 'pegawai' && !includeSecrets) {
    return list.map(stripSecretFields);
  }
  return list.map((item) => ({ ...item }));
}

export function setCollection(
  name: CollectionName,
  nextRows: StoredRecord[],
  { broadcast = true } = {}
): StoredRecord[] {
  const state = getDbState();
  state.collections[name] = nextRows;
  const rekapChanged = REKAP_SOURCE_COLLECTIONS.has(name) ? syncRekapArsipState(state) : false;
  state.version += 1;
  state.updatedAt = new Date().toISOString();
  persistState(state);

  if (broadcast) {
    broadcastCollectionUpdate(name, state.version);
    if (rekapChanged) {
      broadcastCollectionUpdate('rekap_arsip', state.version);
    }
  }
  return name === 'pegawai' ? nextRows.map(stripSecretFields) : nextRows;
}

export function upsertRecord(
  name: CollectionName,
  record: StoredRecord,
  { prepend = true } = {}
): StoredRecord {
  const state = getDbState();
  const list = state.collections[name] || [];
  const idx = list.findIndex((item) => item.id === record.id);
  let nextRows: StoredRecord[];
  if (idx >= 0) {
    nextRows = list.map((item, i) => (i === idx ? { ...item, ...record } : item));
  } else {
    nextRows = prepend ? [record, ...list] : [...list, record];
  }
  setCollection(name, nextRows);
  return name === 'pegawai' ? stripSecretFields(record) : record;
}

export function deleteRecord(name: CollectionName, id: string): boolean {
  const state = getDbState();
  const list = state.collections[name] || [];
  const nextRows = list.filter((item) => item.id !== id);
  if (nextRows.length === list.length) return false;
  setCollection(name, nextRows);
  return true;
}

export function deleteRekapArsipRecord(id: string): boolean {
  const state = getDbState();
  const list = state.collections.rekap_arsip || [];
  const target = list.find((item) => item.id === id || item.rekap_id === id);
  if (!target || target.deleted_from_rekap === true) return false;

  const targetId = String(target.id || target.rekap_id || id);
  const nextRows =
    target.sumber_dihapus === true
      ? list.filter((item) => item.id !== targetId && item.rekap_id !== targetId)
      : list.map((item) =>
          item.id === targetId || item.rekap_id === targetId
            ? {
                id: targetId,
                rekap_id: targetId,
                deleted_from_rekap: true,
                deleted_at: new Date().toISOString(),
              }
            : item
        );

  setCollection('rekap_arsip', nextRows);
  return true;
}

export function registerSseClient(res: Response) {
  sseClients.add(res);
  res.on('close', () => {
    sseClients.delete(res);
  });
}

export function broadcastCollectionUpdate(collection: CollectionName, version: number) {
  const payload = JSON.stringify({
    type: 'collection_updated',
    collection,
    version,
    timestamp: new Date().toISOString(),
  });
  for (const client of sseClients) {
    try {
      client.write(`event: sync\ndata: ${payload}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}
