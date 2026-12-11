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
  | 'pegawai';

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
    },
  };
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
      if (changed || needsPersist) {
        persistState(dbState);
      }
      return dbState;
    } catch (err) {
      console.error('Gagal membaca data/db.json, membuat ulang state awal:', err);
    }
  }

  dbState = createInitialState();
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
  state.version += 1;
  state.updatedAt = new Date().toISOString();
  persistState(state);

  if (broadcast) {
    broadcastCollectionUpdate(name, state.version);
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
