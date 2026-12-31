import fs from 'fs';
import path from 'path';
import type { Response } from 'express';
import { get as blobGet, put as blobPut } from '@vercel/blob';
import { neon } from '@neondatabase/serverless';
import {
  DEFAULT_PEGAWAI_DIRECTORY,
  mergeDefaultPegawai,
  PUSTAKAWAN_CONFIG,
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
import { INITIAL_DATA_GURU, mergeSeedDataGuru } from '../src/seeds/dataGuruSeed.js';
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
  | 'rekap_arsip'
  | 'syarat_kelulusan'
  | 'perjanjian_kerja';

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
  'syarat_kelulusan',
  'perjanjian_kerja',
]);

export const REKAP_SOURCE_COLLECTIONS: ReadonlySet<CollectionName> = new Set<CollectionName>([
  'surat_masuk',
  'surat_keluar',
  'pengantar_lomba',
  'dispen_siswa',
  'permohonan_tamu',
]);

export const DIRECTORY_COLLECTIONS: readonly CollectionName[] = [
  'data_siswa',
  'data_siswa_individu',
  'data_guru',
  'pegawai',
];

export const DYNAMIC_COLLECTIONS: readonly CollectionName[] = [
  'surat_keluar',
  'surat_masuk',
  'disposisi',
  'booking_fasilitas',
  'permohonan_tamu',
  'pengantar_lomba',
  'dispen_siswa',
  'sertifikat_guru',
  'rekap_arsip',
  'syarat_kelulusan',
  'perjanjian_kerja',
];

const DIRECTORY_COLLECTION_SET: ReadonlySet<CollectionName> = new Set<CollectionName>(
  DIRECTORY_COLLECTIONS
);

const ALL_COLLECTION_LIST: CollectionName[] = Array.from(ALLOWED_COLLECTIONS);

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

function getPostgresConnectionString(): string {
  return String(
    process.env.DATABASE_URL_POOLED ||
      process.env.POSTGRES_URL ||
      process.env.DATABASE_URL ||
      ''
  ).trim();
}

function getUpstashRedisConfig(): { url: string; token: string } | null {
  const url = String(
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || ''
  )
    .trim()
    .replace(/\/+$/, '');
  const token = String(
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || ''
  ).trim();
  if (!url || !token) return null;
  return { url, token };
}

export function isPostgresEnabled(): boolean {
  return Boolean(getPostgresConnectionString());
}

export function isUpstashRedisEnabled(): boolean {
  return Boolean(getUpstashRedisConfig());
}

export function isCloudBlobEnabled(): boolean {
  return Boolean(String(process.env.BLOB_READ_WRITE_TOKEN || '').trim());
}

export function isAnyCloudStorageEnabled(): boolean {
  return isPostgresEnabled() || isUpstashRedisEnabled() || isCloudBlobEnabled();
}

export interface StorageStatus {
  backend: 'postgres' | 'redis' | 'blob' | 'local';
  persistent: boolean;
  degradedReason: string | null;
}

export class StorageUnavailableError extends Error {
  statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

export function getActiveCloudStorageKind(): 'postgres' | 'redis' | 'blob' | 'local' {
  if (isPostgresEnabled()) return 'postgres';
  if (isUpstashRedisEnabled()) return 'redis';
  if (isCloudBlobEnabled()) return 'blob';
  return 'local';
}

export function getStorageStatus(): StorageStatus {
  const backend = getActiveCloudStorageKind();
  if (backend === 'postgres' || backend === 'redis') {
    return { backend, persistent: true, degradedReason: null };
  }
  if (backend === 'blob') {
    if (Date.now() < blobSuspendedUntil) {
      return {
        backend: 'blob',
        persistent: false,
        degradedReason:
          'Penyimpanan Vercel Blob terkena limit kuota gratis (suspended / 403). Hubungkan Neon Postgres gratis di Vercel Storage agar perubahan data tersimpan permanen.',
      };
    }
    return { backend: 'blob', persistent: true, degradedReason: null };
  }
  if (process.env.VERCEL) {
    return {
      backend: 'local',
      persistent: false,
      degradedReason:
        'Belum ada database cloud (Neon Postgres / Upstash Redis) yang terhubung ke proyek Vercel ini.',
    };
  }
  return { backend: 'local', persistent: true, degradedReason: null };
}

function getCollectionBlobKey(name: CollectionName): string {
  return `smktel-db/${name}.json`;
}

function getCollectionRedisKey(name: CollectionName): string {
  return `smktel:col:${name}`;
}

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
      syarat_kelulusan: [
        {
          id: 'settings-tracer-study',
          record_type: 'config',
          tracer_study_url: '',
          tracer_study_label: 'Formulir Tracer Study Lulusan SMK Telkom Purwokerto',
          tracer_study_catatan:
            'Wajib mengisi link Tracer Study sebelum pengambilan ijazah / dokumen kelulusan di Tata Usaha.',
          tahun_lulus_aktif: '2026',
          updated_at: new Date().toISOString(),
        },
      ],
      perjanjian_kerja: [],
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
const cloudLastSyncAt = new Map<CollectionName, number>();
const inFlightBlobReads = new Map<CollectionName, Promise<StoredRecord[] | null>>();
let neonSqlClient: ReturnType<typeof neon> | null = null;
let neonSchemaReadyPromise: Promise<void> | null = null;
let blobSuspendedUntil = 0;

function isBlobSuspendedError(err: unknown): boolean {
  const name = String((err as { name?: string })?.name || '');
  const msg = String((err as { message?: string })?.message || err || '');
  return /BlobStoreSuspendedError|store has been suspended|limits-exceeded|403\s*Forbidden|Failed to fetch blob:\s*403/i.test(
    `${name} ${msg}`
  );
}

function getNeonSql() {
  if (!neonSqlClient) {
    neonSqlClient = neon(getPostgresConnectionString());
  }
  return neonSqlClient;
}

async function ensurePostgresSchema(): Promise<void> {
  if (!neonSchemaReadyPromise) {
    const sql = getNeonSql();
    neonSchemaReadyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS smktel_collections (
          name TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS smktel_uploads (
          filename TEXT PRIMARY KEY,
          mime TEXT NOT NULL,
          data_base64 TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((err) => {
      neonSchemaReadyPromise = null;
      throw err;
    });
  }
  await neonSchemaReadyPromise;
}

export async function saveUploadToPostgres(
  filename: string,
  mime: string,
  body: Buffer
): Promise<void> {
  await ensurePostgresSchema();
  const sql = getNeonSql();
  const b64 = body.toString('base64');
  await sql`
    INSERT INTO smktel_uploads (filename, mime, data_base64, created_at)
    VALUES (${filename}, ${mime}, ${b64}, NOW())
    ON CONFLICT (filename)
    DO UPDATE SET mime = EXCLUDED.mime, data_base64 = EXCLUDED.data_base64
  `;
}

export async function readUploadFromPostgres(
  filename: string
): Promise<{ mime: string; body: Buffer } | null> {
  const sql = getNeonSql();
  let rows: Array<{ mime: string; data_base64: string }>;
  try {
    rows = (await sql`
      SELECT mime, data_base64
      FROM smktel_uploads
      WHERE filename = ${filename}
      LIMIT 1
    `) as Array<{ mime: string; data_base64: string }>;
  } catch (err) {
    const code = String((err as { code?: string })?.code || '');
    if (code === '42P01') {
      await ensurePostgresSchema();
      return null;
    }
    throw err;
  }
  const row = rows?.[0];
  if (!row || !row.data_base64) return null;
  return {
    mime: row.mime || 'application/octet-stream',
    body: Buffer.from(row.data_base64, 'base64'),
  };
}

const inFlightBatchReads = new Map<string, Promise<Map<CollectionName, StoredRecord[] | null>>>();

async function readCollectionsFromPostgres(
  names: CollectionName[]
): Promise<Map<CollectionName, StoredRecord[] | null>> {
  const key = `pg:${[...names].sort().join(',')}`;
  const existingReq = inFlightBatchReads.get(key);
  if (existingReq) return existingReq;

  const task = (async () => {
    const out = new Map<CollectionName, StoredRecord[] | null>();
    const sql = getNeonSql();
    let rows: Array<{ name: string; payload: unknown }>;
    try {
      rows = (await sql`
        SELECT name, payload
        FROM smktel_collections
        WHERE name = ANY(${names})
      `) as Array<{ name: string; payload: unknown }>;
    } catch (err) {
      const code = String((err as { code?: string })?.code || '');
      if (code === '42P01') {
        await ensurePostgresSchema();
        rows = [];
      } else {
        throw err;
      }
    }
    const found = new Map<string, StoredRecord[] | null>();
    for (const row of rows) {
      let parsed = row.payload;
      if (typeof parsed === 'string') {
        try {
          parsed = JSON.parse(parsed);
        } catch {
          parsed = null;
        }
      }
      found.set(String(row.name), Array.isArray(parsed) ? (parsed as StoredRecord[]) : null);
    }
    for (const name of names) {
      out.set(name, found.has(name) ? found.get(name)! : null);
    }
    return out;
  })().finally(() => {
    inFlightBatchReads.delete(key);
  });

  inFlightBatchReads.set(key, task);
  return task;
}

async function writeCollectionsToPostgres(
  entries: Array<{ col: CollectionName; rows: StoredRecord[] }>
): Promise<void> {
  if (entries.length === 0) return;
  await ensurePostgresSchema();
  const sql = getNeonSql();
  await Promise.all(
    entries.map(async ({ col, rows }) => {
      const jsonStr = JSON.stringify(rows);
      await sql`
        INSERT INTO smktel_collections (name, payload, updated_at)
        VALUES (${col}, ${jsonStr}::jsonb, NOW())
        ON CONFLICT (name)
        DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
      `;
      cloudLastSyncAt.set(col, Date.now());
    })
  );
}

async function readCollectionsFromRedis(
  names: CollectionName[]
): Promise<Map<CollectionName, StoredRecord[] | null>> {
  const out = new Map<CollectionName, StoredRecord[] | null>();
  const cfg = getUpstashRedisConfig();
  if (!cfg || names.length === 0) return out;
  const keys = names.map((n) => getCollectionRedisKey(n));
  const res = await fetch(`${cfg.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([['MGET', ...keys]]),
  });
  if (!res.ok) {
    throw new Error(`Upstash Redis read failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as Array<{ result?: Array<string | null>; error?: string }>;
  if (data?.[0]?.error) {
    throw new Error(`Upstash Redis read command error: ${data[0].error}`);
  }
  const values = Array.isArray(data?.[0]?.result) ? data[0].result : [];
  names.forEach((name, idx) => {
    const raw = values[idx];
    if (typeof raw !== 'string' || !raw) {
      out.set(name, null);
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      out.set(name, Array.isArray(parsed) ? (parsed as StoredRecord[]) : null);
    } catch {
      out.set(name, null);
    }
  });
  return out;
}

async function writeCollectionsToRedis(
  entries: Array<{ col: CollectionName; rows: StoredRecord[] }>
): Promise<void> {
  const cfg = getUpstashRedisConfig();
  if (!cfg || entries.length === 0) return;
  const commands = entries.map(({ col, rows }) => [
    'SET',
    getCollectionRedisKey(col),
    JSON.stringify(rows),
  ]);
  const res = await fetch(`${cfg.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) {
    throw new Error(`Upstash Redis write failed (HTTP ${res.status})`);
  }
  const results = (await res.json().catch(() => [])) as Array<{ error?: string }>;
  const failedCmd = Array.isArray(results) ? results.find((r) => r && r.error) : null;
  if (failedCmd?.error) {
    throw new Error(`Upstash Redis write command error: ${failedCmd.error}`);
  }
  const now = Date.now();
  entries.forEach(({ col }) => cloudLastSyncAt.set(col, now));
}

function persistState(state: DatabaseState) {
  if (
    process.env.VERCEL &&
    (isPostgresEnabled() || isUpstashRedisEnabled() || (isCloudBlobEnabled() && Date.now() >= blobSuspendedUntil))
  ) {
    // Di Vercel, penyimpanan permanen dilakukan via Neon Postgres / Upstash Redis / Vercel Blob
    return;
  }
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

  if ((!isAnyCloudStorageEnabled() || Date.now() < blobSuspendedUntil) && fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      const initial = createInitialState();
      const mergedCollections: Record<CollectionName, StoredRecord[]> = {
        ...initial.collections,
      };
      let needsPersist = false;
      for (const col of ALLOWED_COLLECTIONS) {
        if (parsed.collections && Array.isArray(parsed.collections[col])) {
          const parsedRows = parsed.collections[col] as StoredRecord[];
          if (DIRECTORY_COLLECTION_SET.has(col)) {
            if (parsedRows.length > 0) {
              mergedCollections[col] = parsedRows;
            } else if (col === 'data_siswa_individu') {
              needsPersist = true;
            }
          } else {
            // Koleksi transaksional BOLEH kosong ([]): jangan pernah isi ulang data dummy saat semua item sudah dihapus!
            mergedCollections[col] = parsedRows;
          }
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

      const { list: mergedGuru, changed: guruChanged } = mergeSeedDataGuru(
        mergedCollections.data_guru
      );
      mergedCollections.data_guru = mergedGuru as StoredRecord[];
      if (guruChanged) {
        needsPersist = true;
      }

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

// ==================== CLOUD SYNC (NEON POSTGRES -> UPSTASH REDIS -> VERCEL BLOB) ====================

async function readCollectionFromBlob(name: CollectionName): Promise<StoredRecord[] | null> {
  if (Date.now() < blobSuspendedUntil) {
    return null;
  }
  const existingPromise = inFlightBlobReads.get(name);
  if (existingPromise) {
    return existingPromise;
  }

  const readTask = (async (): Promise<StoredRecord[] | null> => {
    try {
      const result = await blobGet(getCollectionBlobKey(name), {
        access: 'private',
        useCache: false,
      });
      if (result && (result.statusCode as number) === 403) {
        blobSuspendedUntil = Date.now() + 5 * 60_000;
        console.warn(
          'Vercel Blob store mengembalikan 403 Forbidden (suspended / limit kuota); menunggu koneksi Neon Postgres / Upstash Redis.'
        );
        return null;
      }
      if (!result || result.statusCode !== 200 || !result.stream) {
        return null;
      }
      const text = await new Response(result.stream).text();
      const parsed = JSON.parse(text);
      return Array.isArray(parsed) ? (parsed as StoredRecord[]) : null;
    } catch (err) {
      if (isBlobSuspendedError(err)) {
        blobSuspendedUntil = Date.now() + 5 * 60_000;
        console.warn('Vercel Blob store suspended (kuota gratis habis); menggunakan fallback sementara hingga Neon Postgres / Upstash Redis terhubung.');
        return null;
      }
      const msg = String((err as { message?: string })?.message || err || '');
      if (!/not found|404|BlobNotFoundError/i.test(msg)) {
        console.warn(`Gagal membaca koleksi cloud ${name}:`, msg);
      }
      return null;
    } finally {
      inFlightBlobReads.delete(name);
    }
  })();

  inFlightBlobReads.set(name, readTask);
  return readTask;
}

async function writeCollectionToBlob(name: CollectionName, rows: StoredRecord[]): Promise<void> {
  if (Date.now() < blobSuspendedUntil) {
    if (process.env.VERCEL) {
      throw new StorageUnavailableError(
        'Penyimpanan cloud Vercel Blob terkena limit kuota gratis (suspended). Hubungkan database Neon Postgres gratis di Vercel Storage agar perubahan & penghapusan tersimpan permanen.'
      );
    }
    return;
  }
  try {
    await blobPut(getCollectionBlobKey(name), JSON.stringify(rows), {
      access: 'private',
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: 'application/json',
    });
    cloudLastSyncAt.set(name, Date.now());
  } catch (err) {
    if (isBlobSuspendedError(err)) {
      blobSuspendedUntil = Date.now() + 5 * 60_000;
      console.warn(
        `Vercel Blob store suspended saat menyimpan ${name}.`
      );
      if (process.env.VERCEL) {
        throw new StorageUnavailableError(
          'Penyimpanan cloud Vercel Blob terkena limit kuota gratis (suspended). Hubungkan database Neon Postgres gratis di Vercel Storage agar perubahan & penghapusan tersimpan permanen.'
        );
      }
      if (dbState) persistState(dbState);
      return;
    }
    throw err;
  }
}

/**
 * Muat koleksi terbaru langsung dari Cloud DB (Neon Postgres / Upstash Redis / Vercel Blob)
 * dengan batch 1-request & TTL pintar per kategori koleksi agar respons kilat dan hemat kuota.
 */
export async function syncCollectionsFromCloud(
  collections?: CollectionName[],
  {
    maxAgeMs = 0,
    directoryMaxAgeMs,
  }: { maxAgeMs?: number; directoryMaxAgeMs?: number } = {}
): Promise<void> {
  const backend = getActiveCloudStorageKind();
  if (backend === 'local') return;
  if (backend === 'blob' && Date.now() < blobSuspendedUntil) return;

  const state = getDbState();
  const requestedSet = new Set<CollectionName>(
    collections && collections.length > 0 ? collections : ALL_COLLECTION_LIST
  );
  // Only expand all 5 rekap source collections when rekap_arsip itself is requested
  // (avoids pulling 6 collections on lightweight single-collection reads & public status tracking).
  const needsFullRekapGroup = requestedSet.has('rekap_arsip');
  if (needsFullRekapGroup) {
    for (const srcCol of REKAP_SOURCE_COLLECTIONS) {
      requestedSet.add(srcCol);
    }
    requestedSet.add('rekap_arsip');
  }
  const requested = Array.from(requestedSet);

  const now = Date.now();
  const toFetch = requested.filter((col) => {
    const ttl =
      directoryMaxAgeMs !== undefined && DIRECTORY_COLLECTION_SET.has(col)
        ? directoryMaxAgeMs
        : maxAgeMs;
    if (ttl <= 0) return true;
    const last = cloudLastSyncAt.get(col) || 0;
    return now - last >= ttl;
  });

  if (toFetch.length === 0) return;

  let fetchedMap = new Map<CollectionName, StoredRecord[] | null>();
  if (backend === 'postgres') {
    fetchedMap = await readCollectionsFromPostgres(toFetch);
  } else if (backend === 'redis') {
    fetchedMap = await readCollectionsFromRedis(toFetch);
  } else {
    const results = await Promise.all(
      toFetch.map(async (col) => ({
        col,
        rows: await readCollectionFromBlob(col),
      }))
    );
    for (const { col, rows } of results) {
      fetchedMap.set(col, rows);
    }
  }

  let touchedRekapSource = false;
  let guruUpgradedFromSeed = false;
  let pegawaiUpgradedFromSeed = false;
  const syncedNow = Date.now();
  for (const col of toFetch) {
    cloudLastSyncAt.set(col, syncedNow);
    const rows = fetchedMap.get(col) ?? null;
    if (rows === null) continue;

    if (col === 'pegawai') {
      if (rows.length === 0) {
        const { list: mergedPegawai } = mergeDefaultPegawai(rows);
        state.collections.pegawai = mergedPegawai as StoredRecord[];
        pegawaiUpgradedFromSeed = true;
      } else {
        const pustakawanNip = PUSTAKAWAN_CONFIG.nip.toLowerCase();
        const pustakawanId = String(PUSTAKAWAN_CONFIG.id || '').trim();
        const hasPustakawan = rows.some(
          (r) =>
            (pustakawanId && String(r?.id || '').trim() === pustakawanId) ||
            String(r?.nip || '').trim().toLowerCase() === pustakawanNip ||
            String(r?.role || '').trim() === 'Pustakawan'
        );
        if (!hasPustakawan) {
          state.collections.pegawai = [...rows, { ...PUSTAKAWAN_CONFIG } as StoredRecord];
          pegawaiUpgradedFromSeed = true;
        } else {
          state.collections.pegawai = rows;
        }
      }
    } else if (col === 'data_guru') {
      const { list: mergedGuru, changed: guruChanged } = mergeSeedDataGuru(rows);
      state.collections.data_guru = mergedGuru as StoredRecord[];
      if (guruChanged) {
        guruUpgradedFromSeed = true;
      }
    } else {
      state.collections[col] = rows;
    }

    if (REKAP_SOURCE_COLLECTIONS.has(col) || col === 'rekap_arsip') {
      touchedRekapSource = true;
    }
  }

  const upgradedSeedCollections: CollectionName[] = [];
  if (guruUpgradedFromSeed) upgradedSeedCollections.push('data_guru');
  if (pegawaiUpgradedFromSeed) upgradedSeedCollections.push('pegawai');
  if (upgradedSeedCollections.length > 0) {
    try {
      await flushCollectionsToCloud(upgradedSeedCollections);
    } catch (err) {
      console.warn(
        `Gagal menyinkronkan upgrade ${upgradedSeedCollections.join(', ')} ke cloud (tetap aktif di memori):`,
        err
      );
    }
  }

  if (touchedRekapSource && needsFullRekapGroup) {
    syncRekapArsipState(state);
  }
}

/**
 * Simpan perubahan koleksi secara atomik ke Cloud DB sebelum mengirim response HTTP.
 */
export async function flushCollectionsToCloud(collections: CollectionName[]): Promise<void> {
  const backend = getActiveCloudStorageKind();
  const state = getDbState();

  if (backend === 'local') {
    if (process.env.VERCEL) {
      throw new StorageUnavailableError(
        'Belum ada database cloud (Neon Postgres / Upstash Redis) yang terhubung di Vercel. Perubahan tidak dapat disimpan permanen.'
      );
    }
    persistState(state);
    return;
  }

  const targets = new Set<CollectionName>(collections);
  for (const col of collections) {
    if (REKAP_SOURCE_COLLECTIONS.has(col)) {
      targets.add('rekap_arsip');
    }
  }

  const entries = Array.from(targets).map((col) => ({
    col,
    rows: state.collections[col] || [],
  }));

  try {
    if (backend === 'postgres') {
      await writeCollectionsToPostgres(entries);
      return;
    }
    if (backend === 'redis') {
      await writeCollectionsToRedis(entries);
      return;
    }

    if (Date.now() < blobSuspendedUntil) {
      if (process.env.VERCEL) {
        throw new StorageUnavailableError(
          'Penyimpanan cloud Vercel Blob terkena limit kuota gratis (suspended). Hubungkan database Neon Postgres gratis di Vercel Storage agar perubahan & penghapusan tersimpan permanen.'
        );
      }
      persistState(state);
      return;
    }

    await Promise.all(entries.map(({ col, rows }) => writeCollectionToBlob(col, rows)));
  } catch (err) {
    for (const { col } of entries) {
      cloudLastSyncAt.delete(col);
    }
    throw err;
  }
}

// ==================== IN-MEMORY CRUD OPERATIONS ====================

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
  if (process.env.VERCEL && getActiveCloudStorageKind() === 'local') {
    throw new StorageUnavailableError(
      'Belum ada database cloud (Neon Postgres / Upstash Redis) yang terhubung di Vercel. Perubahan tidak dapat disimpan permanen.'
    );
  }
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
  const targetId = String(record.id);
  const idx = list.findIndex((item) => String(item.id) === targetId);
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
  const targetId = String(id).trim();
  const nextRows = list.filter((item) => {
    if (String(item.id) === targetId) return false;
    if (name === 'permohonan_tamu' && String(item.kode_tiket || '') === targetId) return false;
    return true;
  });
  if (nextRows.length === list.length) return false;
  setCollection(name, nextRows);
  return true;
}

export function deleteRekapArsipRecord(id: string): boolean {
  const state = getDbState();
  const list = state.collections.rekap_arsip || [];
  const targetKey = String(id).trim();
  const target = list.find(
    (item) => String(item.id) === targetKey || String(item.rekap_id || '') === targetKey
  );
  if (!target || target.deleted_from_rekap === true) return false;

  const targetId = String(target.id || target.rekap_id || targetKey);
  const nextRows =
    target.sumber_dihapus === true
      ? list.filter(
          (item) => String(item.id) !== targetId && String(item.rekap_id || '') !== targetId
        )
      : list.map((item) =>
          String(item.id) === targetId || String(item.rekap_id || '') === targetId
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

export interface StorageUsageStats {
  backend: 'postgres' | 'redis' | 'blob' | 'local';
  persistent: boolean;
  degradedReason: string | null;
  quotaBytes: number;
  totalBytes: number;
  databaseSizeBytes: number | null;
  collectionsBytes: number;
  uploadsBytes: number;
  uploadCount: number;
  totalRecords: number;
  largestCollections: Array<{ name: string; records: number; bytes: number }>;
  measuredAt: string;
}

export async function getStorageUsageStats(): Promise<StorageUsageStats> {
  const status = getStorageStatus();
  const state = getDbState();
  const collectionBreakdown = ALL_COLLECTION_LIST.map((name) => {
    const rows = state.collections[name] || [];
    const bytes = Buffer.byteLength(JSON.stringify(rows), 'utf8');
    return { name, records: rows.length, bytes };
  });

  let collectionsBytes = collectionBreakdown.reduce((acc, c) => acc + c.bytes, 0);
  const totalRecords = collectionBreakdown.reduce((acc, c) => acc + c.records, 0);
  let uploadsBytes = 0;
  let uploadCount = 0;
  let databaseSizeBytes: number | null = null;

  if (isPostgresEnabled()) {
    try {
      await ensurePostgresSchema();
      const sql = getNeonSql();
      const [colRows, uploadRows, dbSizeRows] = await Promise.all([
        sql`SELECT COALESCE(SUM(octet_length(payload::text)), 0)::bigint AS total_bytes FROM smktel_collections`,
        sql`SELECT COUNT(*)::int AS total_files, COALESCE(SUM(octet_length(data_base64)), 0)::bigint AS total_bytes FROM smktel_uploads`,
        sql`SELECT pg_database_size(current_database())::bigint AS db_bytes`.catch(() => []),
      ]);
      const pgColBytes = Number((colRows as Array<{ total_bytes?: unknown }>)?.[0]?.total_bytes || 0);
      if (Number.isFinite(pgColBytes) && pgColBytes > 0) {
        collectionsBytes = pgColBytes;
      }
      uploadCount = Number((uploadRows as Array<{ total_files?: unknown }>)?.[0]?.total_files || 0);
      uploadsBytes = Number((uploadRows as Array<{ total_bytes?: unknown }>)?.[0]?.total_bytes || 0);
      const rawDbBytes = Number((dbSizeRows as Array<{ db_bytes?: unknown }>)?.[0]?.db_bytes || 0);
      if (Number.isFinite(rawDbBytes) && rawDbBytes > 0) {
        databaseSizeBytes = rawDbBytes;
      }
    } catch (err) {
      console.warn('Gagal membaca statistik kapasitas Neon Postgres:', err);
    }
  } else {
    try {
      const uploadsDir = path.resolve(DATA_DIR, 'uploads');
      if (fs.existsSync(uploadsDir)) {
        const files = fs.readdirSync(uploadsDir);
        uploadCount = files.length;
        for (const f of files) {
          try {
            const st = fs.statSync(path.join(uploadsDir, f));
            if (st.isFile()) uploadsBytes += st.size;
          } catch {
            // abaikan
          }
        }
      }
    } catch {
      // abaikan
    }
  }

  const logicalTotal = collectionsBytes + uploadsBytes;
  const totalBytes = databaseSizeBytes && databaseSizeBytes > logicalTotal ? databaseSizeBytes : logicalTotal;
  const quotaBytes =
    status.backend === 'postgres'
      ? 1024 * 1024 * 1024 // Neon Free Plan: 1 GB per project
      : 256 * 1024 * 1024; // Redis / Blob / fallback reference 256 MB

  return {
    backend: status.backend,
    persistent: status.persistent,
    degradedReason: status.degradedReason,
    quotaBytes,
    totalBytes,
    databaseSizeBytes,
    collectionsBytes,
    uploadsBytes,
    uploadCount,
    totalRecords,
    largestCollections: collectionBreakdown
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 4),
    measuredAt: new Date().toISOString(),
  };
}
