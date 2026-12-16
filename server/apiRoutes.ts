import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import {
  authenticateNipCredentials,
  checkLoginRateLimit,
  clearSessionCookie,
  csrfProtection,
  hashPasswordScrypt,
  isServerCrudAdmin,
  isServerKepsek,
  isServerWakaOrKepalaTu,
  requireAuth,
  resetLoginRateLimit,
  resolveSessionUser,
  setSessionCookie,
  verifyPassword,
  type AuthedRequest,
  type SessionUser,
} from './auth.js';
import { getDisposisiUnitsForUser } from '../src/seeds/pegawaiDirectory.js';
import {
  ALLOWED_COLLECTIONS,
  deleteRecord,
  deleteRekapArsipRecord,
  DIRECTORY_COLLECTIONS,
  DYNAMIC_COLLECTIONS,
  flushCollectionsToCloud,
  getActiveCloudStorageKind,
  getCollection,
  getDbState,
  getStorageStatus,
  REKAP_SOURCE_COLLECTIONS,
  registerSseClient,
  setCollection,
  stripSecretFields,
  syncCollectionsFromCloud,
  upsertRecord,
  type CollectionName,
  type StoredRecord,
} from './store.js';
import { handleFileUpload, handleServeUpload, MAX_UPLOAD_SIZE_BYTES } from './uploads.js';

function asyncRoute(
  fn: (req: AuthedRequest, res: Response, next: express.NextFunction) => Promise<void>
): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req as AuthedRequest, res, next)).catch((err) => {
      console.error('API route error:', err);
      if (!res.headersSent) {
        const statusCode =
          typeof (err as { statusCode?: number })?.statusCode === 'number'
            ? (err as { statusCode: number }).statusCode
            : 500;
        const message =
          statusCode >= 400 && statusCode < 600 && (err as { message?: string })?.message
            ? String((err as { message: string }).message)
            : 'Terjadi gangguan sinkronisasi server. Silakan coba lagi.';
        res.status(statusCode).json({ error: message });
      }
    });
  };
}

function isAllowedCollection(value: string): value is CollectionName {
  return ALLOWED_COLLECTIONS.has(value as CollectionName);
}

function sanitizeString(value: unknown, maxLen = 500): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function sanitizeNullableString(value: unknown, maxLen = 500): string | null {
  const s = String(value ?? '').trim();
  return s ? s.slice(0, maxLen) : null;
}

function sanitizeRecordForStorage(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const cleaned: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (key === 'passwordHash' || key === 'password') continue;
    cleaned[key] = val;
  }
  return cleaned;
}

function isDisposisiAssignedToUser(user: SessionUser, record: StoredRecord): boolean {
  const userNip = String(user.nip || '').trim().toLowerCase();
  const userName = String(user.nama || '').trim().toLowerCase();
  const assignedNips = Array.isArray(record.ditugaskan_kepada_nips)
    ? record.ditugaskan_kepada_nips.map((n) => String(n || '').trim().toLowerCase())
    : [];
  const assignedNames = Array.isArray(record.ditugaskan_kepada_nama)
    ? record.ditugaskan_kepada_nama.map((nm) => String(nm || '').trim().toLowerCase())
    : [];
  return Boolean(
    (userNip && assignedNips.includes(userNip)) || (userName && assignedNames.includes(userName))
  );
}

function filterDisposisiForUser(user: SessionUser, rows: StoredRecord[]): StoredRecord[] {
  if (isServerCrudAdmin(user) || isServerKepsek(user)) {
    return rows;
  }
  if (isServerWakaOrKepalaTu(user)) {
    const units = getDisposisiUnitsForUser(user);
    return rows.filter(
      (row) => units.includes(String(row.tujuan_unit || '')) || isDisposisiAssignedToUser(user, row)
    );
  }
  return rows.filter((row) => isDisposisiAssignedToUser(user, row));
}

function isRecordOwnedByUser(user: SessionUser, row: StoredRecord): boolean {
  const userNip = String(user.nip || '').trim().toLowerCase();
  if (!userNip) return false;
  const ownerCandidates = [
    row.created_by,
    row.created_by_nip,
    row.submitted_by_nip,
    row.nip_pemohon,
    row.pengaju_nip,
    row.nip,
  ];
  return ownerCandidates.some((val) => String(val || '').trim().toLowerCase() === userNip);
}

function filterCollectionForUser(
  user: SessionUser,
  col: CollectionName,
  rows: StoredRecord[]
): StoredRecord[] {
  if (col === 'disposisi') {
    return filterDisposisiForUser(user, rows);
  }

  if (col === 'rekap_arsip') {
    const activeRows = rows.filter((row) => row.deleted_from_rekap !== true);
    if (isServerCrudAdmin(user) || isServerKepsek(user) || isServerWakaOrKepalaTu(user)) {
      return activeRows;
    }
    return [];
  }

  if (isServerCrudAdmin(user)) {
    return rows;
  }

  const isExecutiveOrManager = isServerKepsek(user) || isServerWakaOrKepalaTu(user);

  if (col === 'surat_masuk') {
    if (isExecutiveOrManager) return rows;
    return rows.filter((row) => isRecordOwnedByUser(user, row));
  }

  if (col === 'surat_keluar') {
    if (isServerKepsek(user)) return rows;
    const userNipLower = String(user.nip || '').trim().toLowerCase();
    const isOwnOrAssigned = (row: StoredRecord) =>
      isRecordOwnedByUser(user, row) ||
      (Boolean(userNipLower) &&
        (String(row.nip_pemohon || '').trim().toLowerCase() === userNipLower ||
          String(row.pengaju_nip || '').trim().toLowerCase() === userNipLower ||
          (Array.isArray(row.daftar_petugas) &&
            row.daftar_petugas.some(
              (p: unknown) =>
                String((p as { nip?: string })?.nip || '').trim().toLowerCase() === userNipLower
            ))));

    if (isServerWakaOrKepalaTu(user)) {
      const wakaUnits = getDisposisiUnitsForUser(user);
      return rows.filter((row) => {
        if (isOwnOrAssigned(row)) return true;
        if (String(row.tujuan_pengajuan || '') !== 'waka_super_admin') return false;
        const targetUnits = Array.isArray(row.tujuan_waka_units)
          ? row.tujuan_waka_units.map((u: unknown) => String(u || '').trim()).filter(Boolean)
          : [];
        if (targetUnits.length === 0 || targetUnits.includes('ALL')) return true;
        return targetUnits.some((u) => wakaUnits.includes(u));
      });
    }

    return rows.filter((row) => isOwnOrAssigned(row));
  }

  if (
    col === 'permohonan_tamu' ||
    col === 'sertifikat_guru' ||
    col === 'pengantar_lomba' ||
    col === 'dispen_siswa'
  ) {
    const userNip = String(user.nip || '').trim().toLowerCase();
    return rows.filter(
      (row) =>
        isRecordOwnedByUser(user, row) ||
        (Boolean(userNip) && String(row.nip_pemohon || '').trim().toLowerCase() === userNip)
    );
  }

  return rows;
}

function canMutateCollectionRecord(
  user: SessionUser,
  collection: CollectionName,
  action: 'create' | 'update' | 'delete',
  existing: StoredRecord | null
): boolean {
  if (collection === 'disposisi') {
    if (action === 'create' || action === 'delete') {
      return isServerKepsek(user) || isServerWakaOrKepalaTu(user);
    }
    if (action === 'update') {
      if (isServerKepsek(user) || isServerWakaOrKepalaTu(user)) return true;
      if (existing) {
        return isDisposisiAssignedToUser(user, existing);
      }
      return false;
    }
    return false;
  }

  if (isServerCrudAdmin(user)) return true;

  switch (collection) {
    case 'pegawai':
    case 'data_siswa':
    case 'data_siswa_individu':
    case 'data_guru':
      return false;

    case 'surat_keluar':
    case 'surat_masuk': {
      if (isServerKepsek(user)) {
        return collection === 'surat_masuk' && action === 'update';
      }
      if (collection === 'surat_masuk' && action === 'update' && isServerWakaOrKepalaTu(user)) {
        return true;
      }
      if (action === 'create') {
        return user.role === 'Staf Unit' || user.role === 'Waka';
      }
      if (!existing) return false;
      const userNipLower = String(user.nip || '').trim().toLowerCase();
      const isOwner =
        Boolean(userNipLower) &&
        (isRecordOwnedByUser(user, existing) ||
          String(existing.nip_pemohon || '').trim().toLowerCase() === userNipLower ||
          String(existing.pengaju_nip || '').trim().toLowerCase() === userNipLower ||
          (collection === 'surat_keluar' &&
            Array.isArray(existing.daftar_petugas) &&
            existing.daftar_petugas.some(
              (p: unknown) =>
                String((p as { nip?: string })?.nip || '').trim().toLowerCase() === userNipLower
            )));
      if (action === 'update') {
        return isOwner;
      }
      if (action === 'delete') {
        return (
          Boolean(userNipLower) &&
          (isRecordOwnedByUser(user, existing) ||
            String(existing.nip_pemohon || '').trim().toLowerCase() === userNipLower)
        );
      }
      return false;
    }

    case 'booking_fasilitas': {
      if (isServerKepsek(user)) return false;
      if (action === 'create') return true;
      return Boolean(existing && String(existing.created_by || '') === user.nip);
    }

    case 'permohonan_tamu': {
      if (isServerKepsek(user)) return false;
      if (action === 'create') return true;
      return false;
    }

    case 'pengantar_lomba':
    case 'dispen_siswa': {
      if (isServerKepsek(user)) return false;
      if (action === 'create') {
        return user.role === 'Staf Unit' || user.role === 'Waka';
      }
      if (!existing) return false;
      const userNipLower = String(user.nip || '').trim().toLowerCase();
      const isOwner =
        Boolean(userNipLower) &&
        (isRecordOwnedByUser(user, existing) ||
          String(existing.nip_pemohon || '').trim().toLowerCase() === userNipLower);
      if (!isOwner) return false;
      if (action === 'delete') {
        const st = String(existing.status_surat || 'Menunggu ACC');
        return st === 'Menunggu ACC' || st === 'Ditolak';
      }
      return action === 'update';
    }

    case 'sertifikat_guru': {
      if (isServerKepsek(user)) return false;
      if (action === 'create') return true;
      if (!existing) return false;
      if (!isRecordOwnedByUser(user, existing)) return false;
      const st = String(existing.status_verifikasi || 'Menunggu Verifikasi');
      return st !== 'Terverifikasi';
    }

    default:
      return false;
  }
}

function buildPublicTicketProjection(ticket: StoredRecord) {
  return {
    kode_tiket: ticket.kode_tiket || ticket.id,
    kategori_pemohon: ticket.kategori_pemohon || 'tamu',
    jenis_layanan: ticket.jenis_layanan || 'Permohonan Administrasi',
    instansi: ticket.instansi || '-',
    unit_tujuan: ticket.unit_tujuan || 'Umum/UM',
    perihal_singkat: String(ticket.perihal || '').slice(0, 155),
    fasilitas: ticket.fasilitas || null,
    tgl_pemakaian: ticket.tgl_pemakaian || null,
    jam_mulai: ticket.jam_mulai || null,
    jam_selesai: ticket.jam_selesai || null,
    status_tiket: ticket.status_tiket || 'Diajukan',
    catatan_admin: ticket.catatan_admin || null,
    nomor_registrasi: ticket.nomor_registrasi || ticket.nomor_surat_tamu || null,
    created_at: ticket.created_at || null,
    updated_at: ticket.updated_at || null,
  };
}

function generateServerGuestTicketCode(existing: StoredRecord[]): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const used = new Set(
    existing.map((item) => String(item.kode_tiket || item.id || '').toUpperCase())
  );
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 30; attempt += 1) {
    let suffix = '';
    const bytes = crypto.randomBytes(4);
    for (let i = 0; i < 4; i += 1) {
      suffix += chars[bytes[i] % chars.length];
    }
    const code = `TAMU-${y}${m}${d}-${suffix}`;
    if (!used.has(code)) return code;
  }
  return `TAMU-${y}${m}${d}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function createUploadRouter() {
  const router = express.Router();
  router.get(
    '/:filename',
    asyncRoute(async (req, res) => {
      await handleServeUpload(req, res);
    })
  );
  router.post(
    '/',
    csrfProtection,
    express.raw({ type: '*/*', limit: MAX_UPLOAD_SIZE_BYTES + 1024 }),
    asyncRoute(async (req, res) => {
      await handleFileUpload(req, res);
    })
  );
  return router;
}

export function createApiRouter() {
  const router = express.Router();

  // ==================== AUTH ROUTES ====================

  router.get(
    '/auth/me',
    asyncRoute(async (req: Request, res: Response) => {
      await syncCollectionsFromCloud(['pegawai'], { maxAgeMs: 15000 });
      const user = resolveSessionUser(req);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({ authenticated: Boolean(user), user });
    })
  );

  router.post(
    '/auth/login',
    csrfProtection,
    asyncRoute(async (req: Request, res: Response) => {
      const { nip, password } = (req.body ?? {}) as { nip?: string; password?: string };
      const clientKey = `${req.ip || 'ip'}:${String(nip || '').trim().toLowerCase()}`;

      if (!checkLoginRateLimit(clientKey)) {
        res.status(429).json({
          success: false,
          message: 'Terlalu banyak percobaan login. Silakan tunggu 15 menit lalu coba lagi.',
        });
        return;
      }

      await syncCollectionsFromCloud(['pegawai']);
      const result = authenticateNipCredentials(String(nip || ''), String(password || ''));
      if (!result.success) {
        res.status(result.status).json({ success: false, message: result.message });
        return;
      }

      if (result.rehashed) {
        try {
          await flushCollectionsToCloud(['pegawai']);
        } catch (err) {
          console.warn('Gagal menyimpan rehash sandi ke cloud (login tetap dilanjutkan):', err);
        }
      }

      resetLoginRateLimit(clientKey);
      setSessionCookie(req, res, result.user.nip);
      res.json({ success: true, user: result.user });
    })
  );

  router.post('/auth/logout', csrfProtection, (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ success: true });
  });

  router.post(
    '/auth/change-password',
    csrfProtection,
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      const { currentPassword, newPassword } = (req.body ?? {}) as {
        currentPassword?: string;
        newPassword?: string;
      };
      const cleanCurrent = String(currentPassword || '').trim();
      const cleanNew = String(newPassword || '').trim();

      if (!cleanCurrent || !cleanNew) {
        res.status(400).json({
          success: false,
          message: 'Password saat ini dan password baru wajib diisi.',
        });
        return;
      }
      if (cleanNew.length < 4 || cleanNew.length > 128) {
        res.status(400).json({
          success: false,
          message: 'Password baru harus terdiri dari 4 sampai 128 karakter.',
        });
        return;
      }
      if (cleanCurrent === cleanNew) {
        res.status(400).json({
          success: false,
          message: 'Password baru harus berbeda dari password saat ini.',
        });
        return;
      }

      await syncCollectionsFromCloud(['pegawai']);
      const pegawaiList = getCollection('pegawai', { includeSecrets: true });
      const idx = pegawaiList.findIndex(
        (p) => String(p.nip || '').trim().toLowerCase() === user.nip.toLowerCase()
      );
      if (idx === -1) {
        res.status(404).json({
          success: false,
          message: 'Akun pegawai tidak ditemukan di server.',
        });
        return;
      }

      const target = pegawaiList[idx];
      const { valid } = verifyPassword(cleanCurrent, String(target.passwordHash || ''));
      if (!valid) {
        res.status(400).json({
          success: false,
          message: 'Password saat ini tidak sesuai.',
        });
        return;
      }

      const updatedList = pegawaiList.map((item, i) =>
        i === idx
          ? {
              ...item,
              passwordHash: hashPasswordScrypt(cleanNew),
              password: '',
              updated_at: new Date().toISOString(),
            }
          : item
      );
      setCollection('pegawai', updatedList);
      await flushCollectionsToCloud(['pegawai']);

      res.json({
        success: true,
        message: 'Password berhasil diperbarui secara aman di server.',
      });
    })
  );

  // ==================== REAL-TIME SSE STREAM (CROSS-DEVICE SYNC) ====================

  router.get('/events', requireAuth, (req: AuthedRequest, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const state = getDbState();
    if (process.env.VERCEL) {
      res.write('retry: 15000\n');
      res.write(
        `event: connected\ndata: ${JSON.stringify({ version: state.version, nip: req.user?.nip })}\n\n`
      );
      res.end();
      return;
    }

    res.write(
      `event: connected\ndata: ${JSON.stringify({ version: state.version, nip: req.user?.nip })}\n\n`
    );

    registerSseClient(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
    });
  });

  // ==================== SHARED INTERNAL DATA API ====================

  router.get(
    '/data/bootstrap',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res: Response) => {
      const scope = String(req.query.scope || 'all').toLowerCase();
      const forceFresh = req.query.fresh === '1' || req.query.fresh === 'true';
      const user = req.user!;
      const activeBackend = getActiveCloudStorageKind();
      // Pada Postgres/Redis (1 query batch cepat), selalu baca data terbaru (TTL 0) agar lintas-instance serverless tidak pernah menampilkan data yang baru dihapus.
      const dynamicMaxAgeMs =
        forceFresh || activeBackend === 'postgres' || activeBackend === 'redis' ? 0 : 1500;

      if (scope === 'dynamic') {
        await syncCollectionsFromCloud([...DYNAMIC_COLLECTIONS], {
          maxAgeMs: dynamicMaxAgeMs,
        });
        const state = getDbState();
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.json({
          version: state.version,
          updatedAt: state.updatedAt,
          scope: 'dynamic',
          storageStatus: getStorageStatus(),
          collections: {
            surat_keluar: filterCollectionForUser(user, 'surat_keluar', getCollection('surat_keluar')),
            surat_masuk: filterCollectionForUser(user, 'surat_masuk', getCollection('surat_masuk')),
            disposisi: filterCollectionForUser(user, 'disposisi', getCollection('disposisi')),
            booking_fasilitas: getCollection('booking_fasilitas'),
            permohonan_tamu: filterCollectionForUser(
              user,
              'permohonan_tamu',
              getCollection('permohonan_tamu')
            ),
            pengantar_lomba: filterCollectionForUser(
              user,
              'pengantar_lomba',
              getCollection('pengantar_lomba')
            ),
            dispen_siswa: filterCollectionForUser(
              user,
              'dispen_siswa',
              getCollection('dispen_siswa')
            ),
            sertifikat_guru: filterCollectionForUser(
              user,
              'sertifikat_guru',
              getCollection('sertifikat_guru')
            ),
            rekap_arsip: filterCollectionForUser(user, 'rekap_arsip', getCollection('rekap_arsip')),
          },
        });
        return;
      }

      if (scope === 'directory') {
        await syncCollectionsFromCloud([...DIRECTORY_COLLECTIONS], {
          maxAgeMs: forceFresh ? 0 : 15000,
        });
        const state = getDbState();
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.json({
          version: state.version,
          updatedAt: state.updatedAt,
          scope: 'directory',
          collections: {
            data_siswa: getCollection('data_siswa'),
            data_siswa_individu: getCollection('data_siswa_individu'),
            data_guru: getCollection('data_guru'),
            pegawai: getCollection('pegawai'),
          },
        });
        return;
      }

      await syncCollectionsFromCloud(undefined, {
        maxAgeMs: dynamicMaxAgeMs,
        directoryMaxAgeMs: forceFresh ? 0 : 20000,
      });
      const state = getDbState();
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({
        version: state.version,
        updatedAt: state.updatedAt,
        scope: 'all',
        storageStatus: getStorageStatus(),
        collections: {
          surat_keluar: filterCollectionForUser(user, 'surat_keluar', getCollection('surat_keluar')),
          surat_masuk: filterCollectionForUser(user, 'surat_masuk', getCollection('surat_masuk')),
          disposisi: filterCollectionForUser(user, 'disposisi', getCollection('disposisi')),
          booking_fasilitas: getCollection('booking_fasilitas'),
          permohonan_tamu: filterCollectionForUser(
            user,
            'permohonan_tamu',
            getCollection('permohonan_tamu')
          ),
          pengantar_lomba: filterCollectionForUser(
            user,
            'pengantar_lomba',
            getCollection('pengantar_lomba')
          ),
          dispen_siswa: filterCollectionForUser(
            user,
            'dispen_siswa',
            getCollection('dispen_siswa')
          ),
          sertifikat_guru: filterCollectionForUser(
            user,
            'sertifikat_guru',
            getCollection('sertifikat_guru')
          ),
          data_siswa: getCollection('data_siswa'),
          data_siswa_individu: getCollection('data_siswa_individu'),
          data_guru: getCollection('data_guru'),
          pegawai: getCollection('pegawai'),
          rekap_arsip: filterCollectionForUser(user, 'rekap_arsip', getCollection('rekap_arsip')),
        },
      });
    })
  );

  router.get(
    '/data/:collection',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res: Response) => {
      const col = String(req.params.collection || '');
      const user = req.user!;
      if (!isAllowedCollection(col)) {
        res.status(400).json({ error: 'Koleksi data tidak dikenal.' });
        return;
      }
      await syncCollectionsFromCloud(
        col === 'rekap_arsip'
          ? [
              'surat_masuk',
              'surat_keluar',
              'pengantar_lomba',
              'dispen_siswa',
              'permohonan_tamu',
              'rekap_arsip',
            ]
          : [col]
      );
      const items = getCollection(col);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({ items: filterCollectionForUser(user, col, items) });
    })
  );

  // Create item in collection
  router.post(
    '/data/:collection',
    csrfProtection,
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res: Response) => {
      const col = String(req.params.collection || '');
      const user = req.user!;
      if (!isAllowedCollection(col)) {
        res.status(400).json({ error: 'Koleksi data tidak dikenal.' });
        return;
      }

      if (!canMutateCollectionRecord(user, col, 'create', null)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menambah data pada modul ini.' });
        return;
      }

      await syncCollectionsFromCloud(
        REKAP_SOURCE_COLLECTIONS.has(col) ? [col, 'rekap_arsip'] : [col]
      );

      if (col === 'pegawai') {
        const raw = (req.body ?? {}) as Record<string, unknown>;
        const nip = sanitizeString(raw.nip, 40);
        const nama = sanitizeString(raw.nama, 120);
        const plainPassword = sanitizeString(raw.password, 128);
        if (!nip || !nama) {
          res.status(400).json({ error: 'NIP dan Nama pegawai wajib diisi.' });
          return;
        }
        if (plainPassword.length < 4) {
          res.status(400).json({ error: 'Password awal minimal 4 karakter.' });
          return;
        }

        const existingPegawai = getCollection('pegawai', { includeSecrets: true });
        if (
          existingPegawai.some(
            (p) => String(p.nip || '').trim().toLowerCase() === nip.toLowerCase()
          )
        ) {
          res.status(409).json({ error: `Akun dengan NIP "${nip}" sudah terdaftar.` });
          return;
        }

        const nextAcc: StoredRecord = {
          id: sanitizeString(raw.id, 80) || `pegawai-${crypto.randomUUID().slice(0, 8)}`,
          nip,
          nama,
          unit: sanitizeString(raw.unit, 60) || 'Umum/UM',
          email: sanitizeString(raw.email, 120),
          role: sanitizeString(raw.role, 40) || 'Staf Unit',
          jabatan: sanitizeString(raw.jabatan, 80),
          aktif: raw.aktif !== false,
          passwordHash: hashPasswordScrypt(plainPassword),
          created_at: new Date().toISOString(),
        };

        const saved = upsertRecord('pegawai', nextAcc, { prepend: true });
        await flushCollectionsToCloud(['pegawai']);
        res.status(201).json({ item: saved });
        return;
      }

      const cleaned = sanitizeRecordForStorage(req.body);
      if (!cleaned) {
        res.status(400).json({ error: 'Format payload tidak valid.' });
        return;
      }

      const id =
        sanitizeString(cleaned.id, 120) ||
        `${col}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const record: StoredRecord = {
        ...cleaned,
        id,
        created_by: isServerCrudAdmin(user)
          ? sanitizeString(cleaned.created_by, 80) || user.nip
          : user.nip,
        created_at: sanitizeString(cleaned.created_at, 60) || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      // Pengajuan Surat Keluar & Pengantar Lomba dari karyawan non-admin selalu dimulai tanpa nomor resmi
      if (col === 'surat_keluar' && !isServerCrudAdmin(user)) {
        record.nip_pemohon = user.nip;
        record.nama_pemohon = user.nama;
        record.status_surat = 'Menunggu Diproses';
        record.nomor_surat = '';
      }
      if ((col === 'pengantar_lomba' || col === 'dispen_siswa') && !isServerCrudAdmin(user)) {
        record.nip_pemohon = user.nip;
        record.nama_pemohon = user.nama;
        record.status_surat = 'Menunggu ACC';
        record.nomor_surat = '';
        record.no_urut = '';
      }
      if (col === 'sertifikat_guru' && !isServerCrudAdmin(user)) {
        record.nip = user.nip;
        record.created_by_nip = user.nip;
        record.status_verifikasi = 'Menunggu Verifikasi';
        record.catatan_verifikasi = '';
        record.verified_by = null;
        record.verified_at = null;
      }

      // Cegah bentrok no_urut lintas pengguna (terutama saat guru biasa hanya melihat surat miliknya sendiri)
      if (col === 'surat_masuk' || col === 'surat_keluar') {
        const allExisting = getCollection(col);
        const existingUrutSet = new Set(
          allExisting.map((item) => String(item.no_urut || '').trim().padStart(3, '0'))
        );
        const desiredUrut = String(record.no_urut || '').trim();
        const normalizedDesired = desiredUrut ? desiredUrut.padStart(3, '0') : '';
        if (!normalizedDesired || existingUrutSet.has(normalizedDesired)) {
          let maxUrut = 0;
          for (const item of allExisting) {
            const num = parseInt(String(item.no_urut || '').replace(/\D/g, ''), 10);
            if (!Number.isNaN(num) && num > maxUrut) maxUrut = num;
          }
          const nextUrut = String(maxUrut + 1).padStart(3, '0');
          record.no_urut = nextUrut;
          if (typeof record.nomor_surat === 'string' && record.nomor_surat.trim() && normalizedDesired) {
            const existingNomorSet = new Set(
              allExisting.map((item) => String(item.nomor_surat || '').trim().toUpperCase())
            );
            if (existingNomorSet.has(record.nomor_surat.trim().toUpperCase())) {
              record.nomor_surat = record.nomor_surat.replace(normalizedDesired, nextUrut);
            }
          }
        }
      }

      const saved = upsertRecord(col, record, { prepend: true });
      await flushCollectionsToCloud([col]);
      res.status(201).json({ item: saved });
    })
  );

  // Update item in collection
  router.put(
    '/data/:collection/:id',
    csrfProtection,
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res: Response) => {
      const col = String(req.params.collection || '');
      const id = String(req.params.id || '').trim();
      const user = req.user!;
      if (!isAllowedCollection(col) || !id) {
        res.status(400).json({ error: 'Parameter koleksi atau ID tidak valid.' });
        return;
      }

      await syncCollectionsFromCloud(
        REKAP_SOURCE_COLLECTIONS.has(col) ? [col, 'rekap_arsip'] : [col]
      );

      const currentRows = getCollection(col, { includeSecrets: col === 'pegawai' });
      const existing =
        currentRows.find(
          (r) =>
            String(r.id) === id ||
            (col === 'permohonan_tamu' && String(r.kode_tiket || '') === id)
        ) || null;
      if (!existing) {
        res.status(404).json({ error: 'Data tidak ditemukan.' });
        return;
      }

      if (!canMutateCollectionRecord(user, col, 'update', existing)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengubah data ini.' });
        return;
      }

      if (col === 'pegawai') {
        const raw = (req.body ?? {}) as Record<string, unknown>;
        const nextPassword = sanitizeString(raw.password, 128);
        const updatedRecord: StoredRecord = {
          ...existing,
          nip: raw.nip !== undefined ? sanitizeString(raw.nip, 40) : existing.nip,
          nama: raw.nama !== undefined ? sanitizeString(raw.nama, 120) : existing.nama,
          unit: raw.unit !== undefined ? sanitizeString(raw.unit, 60) : existing.unit,
          email: raw.email !== undefined ? sanitizeString(raw.email, 120) : existing.email,
          role: raw.role !== undefined ? sanitizeString(raw.role, 40) : existing.role,
          jabatan: raw.jabatan !== undefined ? sanitizeString(raw.jabatan, 80) : existing.jabatan,
          aktif: raw.aktif !== undefined ? Boolean(raw.aktif) : existing.aktif,
          passwordHash:
            nextPassword.length >= 4
              ? hashPasswordScrypt(nextPassword)
              : existing.passwordHash,
          updated_at: new Date().toISOString(),
        };
        const saved = upsertRecord('pegawai', updatedRecord);
        await flushCollectionsToCloud(['pegawai']);
        res.json({ item: stripSecretFields(saved) });
        return;
      }

      const cleaned = sanitizeRecordForStorage(req.body);
      if (!cleaned) {
        res.status(400).json({ error: 'Format payload tidak valid.' });
        return;
      }

      let sanitizedPatch = cleaned;
      if (col === 'surat_keluar' && !isServerCrudAdmin(user)) {
        // Non-admin employees can revise schedule/title/location/team fields on their own submission;
        // if a previously rejected request is revised, return it to Menunggu Diproses for Petugas Administrasi.
        const nextStatusForEmployee =
          existing.status_surat === 'Ditolak' ? 'Menunggu Diproses' : existing.status_surat;
        sanitizedPatch = {
          ...cleaned,
          status_surat: nextStatusForEmployee,
          nomor_surat: existing.nomor_surat,
          no_urut: existing.no_urut,
          diproses_oleh: existing.diproses_oleh,
          diproses_pada: existing.diproses_pada,
          penandatangan_tipe: existing.penandatangan_tipe,
          jabatan_penandatangan: existing.jabatan_penandatangan,
          nama_penandatangan: existing.nama_penandatangan,
          nip_penandatangan: existing.nip_penandatangan,
          catatan_admin: existing.catatan_admin,
          nip_pemohon: existing.nip_pemohon || user.nip,
          nama_pemohon: existing.nama_pemohon || user.nama,
          created_by: existing.created_by,
          created_at: existing.created_at,
        };
      } else if ((col === 'pengantar_lomba' || col === 'dispen_siswa') && !isServerCrudAdmin(user)) {
        // Employees can edit manual fields on their own Pengantar Lomba; Petugas Administrasi controls ACC & letter numbering.
        const nextStatusForEmployee =
          existing.status_surat === 'Ditolak' ? 'Menunggu ACC' : existing.status_surat;
        sanitizedPatch = {
          ...cleaned,
          status_surat: nextStatusForEmployee,
          nomor_surat: existing.nomor_surat,
          no_urut: existing.no_urut,
          diproses_oleh: existing.diproses_oleh,
          diproses_pada: existing.diproses_pada,
          penandatangan_tipe: existing.penandatangan_tipe,
          jabatan_penandatangan: existing.jabatan_penandatangan,
          nama_penandatangan: existing.nama_penandatangan,
          nip_penandatangan: existing.nip_penandatangan,
          tgl_penandatanganan: existing.tgl_penandatanganan,
          catatan_admin: existing.catatan_admin,
          nip_pemohon: existing.nip_pemohon,
          nama_pemohon: existing.nama_pemohon,
          created_by: existing.created_by,
          created_at: existing.created_at,
        };
      } else if (col === 'sertifikat_guru' && !isServerCrudAdmin(user)) {
        // Employees can edit & re-upload their own unverified certificates; only Petugas Administrasi can verify.
        sanitizedPatch = {
          ...cleaned,
          nip: existing.nip || user.nip,
          status_verifikasi: 'Menunggu Verifikasi',
          catatan_verifikasi: existing.catatan_verifikasi || '',
          verified_by: existing.verified_by || null,
          verified_at: existing.verified_at || null,
          created_by: existing.created_by,
          created_by_nip: existing.created_by_nip || existing.nip || user.nip,
          created_at: existing.created_at,
        };
      }

      const updated: StoredRecord = {
        ...existing,
        ...sanitizedPatch,
        id: existing.id,
        updated_at: new Date().toISOString(),
      };
      const saved = upsertRecord(col, updated);
      await flushCollectionsToCloud([col]);
      res.json({ item: saved });
    })
  );

  // Delete item in collection
  router.delete(
    '/data/:collection/:id',
    csrfProtection,
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res: Response) => {
      const col = String(req.params.collection || '');
      const id = String(req.params.id || '').trim();
      const user = req.user!;
      if (!isAllowedCollection(col) || !id) {
        res.status(400).json({ error: 'Parameter koleksi atau ID tidak valid.' });
        return;
      }

      await syncCollectionsFromCloud(
        REKAP_SOURCE_COLLECTIONS.has(col) ? [col, 'rekap_arsip'] : [col]
      );

      const currentRows = getCollection(col);
      const existing =
        currentRows.find(
          (r) =>
            String(r.id) === id ||
            (col === 'rekap_arsip' && String(r.rekap_id || '') === id) ||
            (col === 'permohonan_tamu' && String(r.kode_tiket || '') === id)
        ) || null;

      if (!existing) {
        const isProtectedCol =
          col === 'pegawai' ||
          col === 'data_siswa' ||
          col === 'data_siswa_individu' ||
          col === 'data_guru';
        if (isProtectedCol && !isServerCrudAdmin(user)) {
          res.status(403).json({ error: 'Anda tidak memiliki izin menghapus data ini.' });
          return;
        }
        // DELETE bersifat idempoten: jika data sudah terhapus di cloud / sesi lain, kembalikan sukses agar UI langsung sinkron
        res.json({ success: true, id, alreadyDeleted: true });
        return;
      }

      if (!canMutateCollectionRecord(user, col, 'delete', existing)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin menghapus data ini.' });
        return;
      }

      const resolvedId = String(existing.id || id);
      if (col === 'rekap_arsip') {
        deleteRekapArsipRecord(resolvedId);
      } else {
        deleteRecord(col, resolvedId);
      }
      await flushCollectionsToCloud([col]);
      res.json({ success: true, id: resolvedId });
    })
  );

  // Bulk sync / replace for admin batch operations (e.g. booking auto-promotion, multi-disposisi)
  router.put(
    '/data/:collection',
    csrfProtection,
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res: Response) => {
      const col = String(req.params.collection || '');
      const user = req.user!;
      if (!isAllowedCollection(col)) {
        res.status(400).json({ error: 'Koleksi data tidak dikenal.' });
        return;
      }

      if (col === 'pegawai') {
        res.status(403).json({ error: 'Gunakan endpoint akun pegawai per-item untuk keamanan sandi.' });
        return;
      }

      const body = req.body as { items?: unknown[] };
      if (!Array.isArray(body?.items)) {
        res.status(400).json({ error: 'Field items harus berupa array.' });
        return;
      }

      // Allow Kepala Sekolah / Waka / Kepala TU for disposisi, and CRUD admin for non-disposisi collections
      const allowedBulk =
        col === 'disposisi'
          ? isServerKepsek(user) || isServerWakaOrKepalaTu(user)
          : isServerCrudAdmin(user) ||
            ((isServerKepsek(user) || isServerWakaOrKepalaTu(user)) && col === 'surat_masuk');

      if (!allowedBulk) {
        res.status(403).json({ error: 'Akses sinkronisasi massal ditolak.' });
        return;
      }

      await syncCollectionsFromCloud(
        REKAP_SOURCE_COLLECTIONS.has(col) ? [col, 'rekap_arsip'] : [col]
      );

      const sanitizedItems: StoredRecord[] = body.items
        .map((entry) => sanitizeRecordForStorage(entry))
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && entry.id))
        .map((entry) => ({ ...entry, id: String(entry.id) }));

      const saved = setCollection(col, sanitizedItems);
      await flushCollectionsToCloud([col]);
      res.json({ items: saved });
    })
  );

  // ==================== PUBLIC GUEST PORTAL API (NO AUTH, NON-PII) ====================

  router.get(
    '/public/schedule',
    asyncRoute(async (_req: Request, res: Response) => {
      await syncCollectionsFromCloud(['booking_fasilitas']);
      const bookings = getCollection('booking_fasilitas');
      const items = bookings
        .filter((b) => b.status_booking === 'Disetujui' || b.status_booking === 'Daftar Tunggu')
        .map((b) => ({
          id: b.id,
          fasilitas: b.fasilitas,
          tgl_pemakaian: b.tgl_pemakaian,
          jam_mulai: b.jam_mulai,
          jam_selesai: b.jam_selesai,
          kegiatan_singkat: sanitizeString(b.keperluan || 'Kegiatan Terjadwal', 120),
          status_booking: b.status_booking,
        }));
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({ items });
    })
  );

  router.post(
    '/public/tickets',
    csrfProtection,
    asyncRoute(async (req: Request, res: Response) => {
      const raw = (req.body ?? {}) as Record<string, unknown>;
      const namaPengirim = sanitizeString(raw.nama_pengirim, 100);
      const instansi = sanitizeString(raw.instansi, 150);
      const kontak = sanitizeString(raw.kontak, 80);
      const jenisLayanan = sanitizeString(raw.jenis_layanan, 100);
      const perihal = sanitizeString(raw.perihal, 500);

      if (namaPengirim.length < 2 || instansi.length < 2 || jenisLayanan.length < 3 || perihal.length < 5) {
        res.status(400).json({ error: 'Data permohonan belum lengkap atau terlalu singkat.' });
        return;
      }

      await syncCollectionsFromCloud(['permohonan_tamu', 'booking_fasilitas', 'rekap_arsip']);
      const existing = getCollection('permohonan_tamu');
    const requestedKode = sanitizeString(raw.kode_tiket, 40).toUpperCase();
    const isUniqueRequested =
      requestedKode &&
      /^(TAMU|GURU)-\d{8}-[A-Z0-9]{4,8}$/.test(requestedKode) &&
      !existing.some((t) => String(t.kode_tiket || t.id || '').toUpperCase() === requestedKode);

    const kodeTiket = isUniqueRequested ? requestedKode : generateServerGuestTicketCode(existing);
    const nomorSuratTamu = sanitizeNullableString(raw.nomor_surat_tamu, 120);

    const ticketRecord: StoredRecord = {
      id: kodeTiket,
      kode_tiket: kodeTiket,
      kategori_pemohon: sanitizeString(raw.kategori_pemohon, 30) || 'tamu',
      kode_formulir: sanitizeNullableString(raw.kode_formulir, 60),
      jenis_layanan: jenisLayanan,
      nama_pengirim: namaPengirim,
      instansi,
      kontak: kontak || 'Konfirmasi Loket TU',
      unit_tujuan: sanitizeString(raw.unit_tujuan, 60) || 'Humas/HUM',
      nomor_surat_tamu: nomorSuratTamu,
      perihal,
      detail_isian: sanitizeNullableString(raw.detail_isian, 6000),
      berkas_nama: sanitizeNullableString(raw.berkas_nama, 180),
      berkas_tipe: sanitizeNullableString(raw.berkas_tipe, 100),
      berkas_url: sanitizeNullableString(raw.berkas_url, 500),
      fasilitas: sanitizeNullableString(raw.fasilitas, 100),
      tgl_pemakaian: sanitizeNullableString(raw.tgl_pemakaian, 30),
      jam_mulai: sanitizeNullableString(raw.jam_mulai, 15),
      jam_selesai: sanitizeNullableString(raw.jam_selesai, 15),
      status_tiket: 'Diajukan',
      catatan_admin: null,
      nomor_registrasi: null,
      created_at: new Date().toISOString(),
    };

    upsertRecord('permohonan_tamu', ticketRecord, { prepend: true });

    // Jika permohonan tamu mencakup booking fasilitas, otomatis kirim juga ke daftar Booking Fasilitas Petugas Administrasi
    if (ticketRecord.fasilitas && ticketRecord.tgl_pemakaian) {
      const bookingRecord: StoredRecord = {
        id: `booking-tamu-${kodeTiket}`,
        tiket_kode: kodeTiket,
        nomor_surat: kodeTiket,
        fasilitas: ticketRecord.fasilitas,
        tgl_pengajuan: new Date().toISOString().slice(0, 10),
        tgl_pemakaian: ticketRecord.tgl_pemakaian,
        jam_mulai: ticketRecord.jam_mulai || '08:00',
        jam_selesai: ticketRecord.jam_selesai || '12:00',
        pemohon: `${namaPengirim} (${instansi})`,
        penanggung_jawab: `${namaPengirim} (${instansi})`,
        unit_pj: ticketRecord.unit_tujuan || 'Sarpras/SAR',
        unit_pengaju: ticketRecord.unit_tujuan || 'Sarpras/SAR',
        keperluan: perihal,
        kontak: ticketRecord.kontak,
        status_booking: 'Menunggu Verifikasi',
        catatan_admin: null,
        sumber: 'Portal Tamu',
        created_by: 'portal-tamu',
        created_at: ticketRecord.created_at,
      };
      upsertRecord('booking_fasilitas', bookingRecord, { prepend: true });
      await flushCollectionsToCloud(['permohonan_tamu', 'booking_fasilitas']);
    } else {
      await flushCollectionsToCloud(['permohonan_tamu']);
    }

    res.status(201).json({ item: ticketRecord });
    })
  );

  const findPublicTrackingItem = (rawQuery: string) => {
    const q = String(rawQuery || '').trim().toUpperCase();
    if (q.length < 4 || q.length > 120) return null;

    const tickets = getCollection('permohonan_tamu');
    const matchedTicket = tickets.find((t) => {
      const candidates = [t.kode_tiket, t.id, t.nomor_registrasi, t.nomor_surat_tamu];
      return candidates.some((c) => String(c || '').trim().toUpperCase() === q);
    });
    if (matchedTicket) {
      return buildPublicTicketProjection(matchedTicket);
    }

    const suratKeluar = getCollection('surat_keluar');
    const matchedKeluar = suratKeluar.find(
      (s) => String(s.nomor_surat || '').trim().toUpperCase() === q
    );
    if (matchedKeluar) {
      return {
        kode_tiket: String(matchedKeluar.nomor_surat || matchedKeluar.id),
        kategori_pemohon: 'guru',
        jenis_layanan: `Surat Keluar (${String(matchedKeluar.jenis_surat || matchedKeluar.unit || 'Resmi TU')})`,
        instansi: String(matchedKeluar.tujuan || 'Tujuan Surat'),
        unit_tujuan: String(matchedKeluar.unit || 'Umum/UM'),
        perihal_singkat: String(matchedKeluar.perihal || '').slice(0, 155),
        fasilitas: null,
        tgl_pemakaian: null,
        jam_mulai: null,
        jam_selesai: null,
        status_tiket: 'Selesai',
        catatan_admin: 'Nomor surat resmi telah tercatat dan diterbitkan oleh Tata Usaha.',
        nomor_registrasi: String(matchedKeluar.nomor_surat || ''),
        created_at: matchedKeluar.tgl_surat || matchedKeluar.created_at || null,
        updated_at: matchedKeluar.updated_at || null,
      };
    }

    const suratMasuk = getCollection('surat_masuk');
    const matchedMasuk = suratMasuk.find(
      (s) => String(s.nomor_surat || '').trim().toUpperCase() === q
    );
    if (matchedMasuk) {
      const rawStatus = String(matchedMasuk.status_surat || 'Diterima');
      const mappedStatus =
        rawStatus === 'Selesai'
          ? 'Selesai'
          : rawStatus === 'Sudah Didisposisi' || rawStatus === 'Diteruskan ke Kepsek'
          ? 'Diproses'
          : 'Diajukan';
      return {
        kode_tiket: String(matchedMasuk.nomor_surat || matchedMasuk.id),
        kategori_pemohon: 'tamu',
        jenis_layanan: 'Surat Masuk',
        instansi: String(matchedMasuk.asal_surat || 'Instansi Pengirim'),
        unit_tujuan: String(matchedMasuk.unit || 'Umum/UM'),
        perihal_singkat: String(matchedMasuk.perihal || '').slice(0, 155),
        fasilitas: null,
        tgl_pemakaian: null,
        jam_mulai: null,
        jam_selesai: null,
        status_tiket: mappedStatus,
        catatan_admin: `Status di Tata Usaha: ${rawStatus}.`,
        nomor_registrasi: String(matchedMasuk.nomor_surat || ''),
        created_at: matchedMasuk.tgl_terima || matchedMasuk.created_at || null,
        updated_at: matchedMasuk.updated_at || null,
      };
    }

    const bookings = getCollection('booking_fasilitas');
    const matchedBooking = bookings.find((b) =>
      [b.nomor_surat, b.tiket_kode, b.id].some(
        (c) => String(c || '').trim().toUpperCase() === q
      )
    );
    if (matchedBooking) {
      const rawStatus = String(matchedBooking.status_booking || matchedBooking.status || 'Menunggu Verifikasi');
      const mappedStatus =
        rawStatus === 'Disetujui' || rawStatus === 'Selesai'
          ? 'Disetujui'
          : rawStatus === 'Ditolak' || rawStatus === 'Dibatalkan'
          ? 'Ditolak'
          : rawStatus === 'Daftar Tunggu'
          ? 'Diproses'
          : 'Diajukan';
      return {
        kode_tiket: String(matchedBooking.tiket_kode || matchedBooking.nomor_surat || matchedBooking.id),
        kategori_pemohon: 'tamu',
        jenis_layanan: `Booking Fasilitas (${String(matchedBooking.fasilitas || 'Sarpras')})`,
        instansi: String(matchedBooking.pemohon || matchedBooking.peminjam || matchedBooking.penanggung_jawab || '-'),
        unit_tujuan: String(matchedBooking.unit_pj || matchedBooking.unit_peminjam || 'Sarpras/SAR'),
        perihal_singkat: String(matchedBooking.keperluan || '').slice(0, 155),
        fasilitas: matchedBooking.fasilitas || null,
        tgl_pemakaian: matchedBooking.tgl_pemakaian || matchedBooking.tgl_booking || null,
        jam_mulai: matchedBooking.jam_mulai || null,
        jam_selesai: matchedBooking.jam_selesai || null,
        status_tiket: mappedStatus,
        catatan_admin: matchedBooking.catatan_admin || `Status booking fasilitas: ${rawStatus}.`,
        nomor_registrasi: String(matchedBooking.nomor_surat || matchedBooking.tiket_kode || ''),
        created_at: matchedBooking.created_at || null,
        updated_at: matchedBooking.updated_at || null,
      };
    }

    return null;
  };

  router.get(
    '/public/status',
    asyncRoute(async (req: Request, res: Response) => {
      const rawKode = String(req.query.q || '').trim().toUpperCase();
      if (rawKode.length < 4 || rawKode.length > 120) {
        res.status(400).json({ error: 'Masukkan kode resi atau nomor surat yang valid.' });
        return;
      }

      await syncCollectionsFromCloud([
        'permohonan_tamu',
        'surat_keluar',
        'surat_masuk',
        'booking_fasilitas',
      ]);
      const item = findPublicTrackingItem(rawKode);
      if (!item) {
        res.status(404).json({ error: 'Kode resi atau nomor surat tidak ditemukan.' });
        return;
      }

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({ item });
    })
  );

  router.get(
    '/public/status/:kode',
    asyncRoute(async (req: Request, res: Response) => {
      const rawKode = String(req.params.kode || '').trim().toUpperCase();
      if (rawKode.length < 4 || rawKode.length > 120) {
        res.status(400).json({ error: 'Masukkan kode resi atau nomor surat yang valid.' });
        return;
      }

      await syncCollectionsFromCloud([
        'permohonan_tamu',
        'surat_keluar',
        'surat_masuk',
        'booking_fasilitas',
      ]);
      const item = findPublicTrackingItem(rawKode);
      if (!item) {
        res.status(404).json({ error: 'Kode resi atau nomor surat tidak ditemukan.' });
        return;
      }

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({ item });
    })
  );

  return router;
}
