import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  authenticateNipCredentials,
  checkLoginRateLimit,
  clearSessionCookie,
  csrfProtection,
  hasValidSessionCookie,
  hashPasswordScrypt,
  isServerCrudAdmin,
  isServerKepsek,
  isServerPustakawan,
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
  getStorageUsageStats,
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
    const userNip = String(user.nip || '').trim().toLowerCase();
    return rows.filter(
      (row) =>
        units.includes(String(row.tujuan_unit || '')) ||
        isDisposisiAssignedToUser(user, row) ||
        isRecordOwnedByUser(user, row) ||
        (userNip && String(row.acc_kepsek_nip || '').trim().toLowerCase() === userNip)
    );
  }
  return rows.filter((row) => isDisposisiAssignedToUser(user, row));
}

function sanitizeSafeBerkasUrl(raw: unknown): string | null {
  const val = sanitizeNullableString(raw, 500);
  if (!val) return null;
  if (/^\/api\/uploads\/[0-9a-f-]{36}\.(pdf|jpe?g|png|webp|doc|docx|xls|xlsx|csv|tsv|txt)$/i.test(val)) {
    return val;
  }
  if (/^https:\/\/[^\s"'<>]+$/i.test(val)) {
    return val;
  }
  return null;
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

  if (col === 'syarat_kelulusan') {
    if (
      isServerCrudAdmin(user) ||
      isServerKepsek(user) ||
      isServerWakaOrKepalaTu(user) ||
      isServerPustakawan(user)
    ) {
      return rows;
    }
    return [];
  }

  if (col === 'perjanjian_kerja') {
    if (isServerCrudAdmin(user) || isServerKepsek(user) || isServerWakaOrKepalaTu(user)) {
      return rows;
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
        return user.role === 'Staf Unit' || user.role === 'Waka' || user.role === 'Pustakawan';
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
        return user.role === 'Staf Unit' || user.role === 'Waka' || user.role === 'Pustakawan';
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

    case 'syarat_kelulusan': {
      if (!isServerPustakawan(user)) return false;
      if (action === 'delete') {
        return Boolean(
          existing &&
            String(existing.record_type || '') === 'file_tagihan' &&
            String(existing.kategori || '') === 'perpustakaan'
        );
      }
      if (
        existing &&
        (String(existing.id || '') === 'settings-tracer-study' ||
          String(existing.record_type || '') === 'config')
      ) {
        return false;
      }
      if (
        existing &&
        String(existing.record_type || '') === 'file_tagihan' &&
        String(existing.kategori || '') !== 'perpustakaan'
      ) {
        return false;
      }
      return action === 'create' || action === 'update';
    }

    default:
      return false;
  }
}

function normalizeAdminStatusValue(
  raw: unknown,
  fallback: 'belum_verifikasi' | 'ada_tagihan' | 'lunas' = 'belum_verifikasi'
): 'belum_verifikasi' | 'ada_tagihan' | 'lunas' {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'lunas' || val === 'ada_tagihan' || val === 'belum_verifikasi') return val;
  if (val === 'belum_diverifikasi') return 'belum_verifikasi';
  return fallback;
}

function normalizePerpusStatusValue(
  raw: unknown,
  fallback: 'belum_verifikasi' | 'ada_tagihan' | 'bebas' = 'belum_verifikasi'
): 'belum_verifikasi' | 'ada_tagihan' | 'bebas' {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'bebas' || val === 'ada_tagihan' || val === 'belum_verifikasi') return val;
  if (val === 'lunas' || val === 'bebas_perpus' || val === 'bebas_perpustakaan') return 'bebas';
  if (val === 'belum_diverifikasi') return 'belum_verifikasi';
  return fallback;
}

function normalizeTracerStatusValue(
  raw: unknown,
  fallback: 'belum' | 'menunggu_verifikasi' | 'selesai' = 'belum'
): 'belum' | 'menunggu_verifikasi' | 'selesai' {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'selesai' || val === 'menunggu_verifikasi' || val === 'belum') return val;
  if (val === 'sudah') return 'selesai';
  return fallback;
}

function sanitizePustakawanSyaratPatch(
  existing: StoredRecord | null,
  cleaned: Record<string, unknown>,
  user: SessionUser
): Record<string, unknown> {
  // Jika menyimpan dokumen/foto lampiran daftar tagihan buku perpustakaan
  if (
    String(cleaned.record_type || '') === 'file_tagihan' ||
    String(existing?.record_type || '') === 'file_tagihan'
  ) {
    return {
      record_type: 'file_tagihan',
      kategori: 'perpustakaan',
      judul: sanitizeString(cleaned.judul, 180) || sanitizeString(existing?.judul, 180) || 'Dokumen Tagihan Perpustakaan',
      keterangan:
        cleaned.keterangan !== undefined
          ? sanitizeString(cleaned.keterangan, 600)
          : sanitizeString(existing?.keterangan, 600),
      file_url: sanitizeSafeBerkasUrl(cleaned.file_url) || sanitizeSafeBerkasUrl(existing?.file_url) || '',
      file_name: sanitizeString(cleaned.file_name, 180) || sanitizeString(existing?.file_name, 180),
      file_type: sanitizeString(cleaned.file_type, 120) || sanitizeString(existing?.file_type, 120),
      file_size:
        typeof cleaned.file_size === 'number'
          ? Math.max(0, Math.min(20 * 1024 * 1024, cleaned.file_size))
          : Number(existing?.file_size || 0),
      uploaded_by: user.nama,
      uploaded_by_nip: user.nip,
      uploaded_at: sanitizeString(existing?.uploaded_at, 60) || new Date().toISOString(),
    };
  }

  const nextPerpusStatus = normalizePerpusStatusValue(
    cleaned.perpustakaan_status,
    normalizePerpusStatusValue(existing?.perpustakaan_status, 'belum_verifikasi')
  );
  const nextPerpusRincian =
    cleaned.tagihan_perpustakaan_rincian !== undefined
      ? sanitizeString(cleaned.tagihan_perpustakaan_rincian, 600)
      : sanitizeString(existing?.tagihan_perpustakaan_rincian, 600);
  const nextPerpusTanggal =
    cleaned.tanggal_perpustakaan !== undefined
      ? sanitizeString(cleaned.tanggal_perpustakaan, 40)
      : sanitizeString(existing?.tanggal_perpustakaan, 40);
  const nextPerpusPetugas =
    sanitizeString(cleaned.petugas_perpustakaan, 120) ||
    sanitizeString(existing?.petugas_perpustakaan, 120) ||
    user.nama;
  const nextLampiranUrl =
    cleaned.lampiran_perpustakaan_url !== undefined
      ? sanitizeSafeBerkasUrl(cleaned.lampiran_perpustakaan_url) || ''
      : sanitizeSafeBerkasUrl(existing?.lampiran_perpustakaan_url) || '';
  const nextLampiranNama =
    cleaned.lampiran_perpustakaan_nama !== undefined
      ? sanitizeString(cleaned.lampiran_perpustakaan_nama, 180)
      : sanitizeString(existing?.lampiran_perpustakaan_nama, 180);

  if (existing) {
    return {
      ...existing,
      perpustakaan_status: nextPerpusStatus,
      tagihan_perpustakaan_rincian: nextPerpusRincian,
      tanggal_perpustakaan: nextPerpusTanggal,
      petugas_perpustakaan: nextPerpusPetugas,
      lampiran_perpustakaan_url: nextLampiranUrl,
      lampiran_perpustakaan_nama: nextLampiranNama,
      record_type: 'student',
    };
  }

  return {
    record_type: 'student',
    nis: sanitizeString(cleaned.nis, 40),
    nisn: sanitizeString(cleaned.nisn, 40),
    nama: sanitizeString(cleaned.nama, 150),
    kelas: sanitizeString(cleaned.kelas, 40),
    program_keahlian: sanitizeString(cleaned.program_keahlian, 80),
    no_hp: sanitizeString(cleaned.no_hp, 40),
    administrasi_status: 'belum_verifikasi',
    tagihan_administrasi_nominal: '',
    tagihan_administrasi_rincian: '',
    tanggal_administrasi: '',
    petugas_administrasi: '',
    lampiran_administrasi_url: '',
    lampiran_administrasi_nama: '',
    perpustakaan_status: nextPerpusStatus,
    tagihan_perpustakaan_rincian: nextPerpusRincian,
    tanggal_perpustakaan: nextPerpusTanggal,
    petugas_perpustakaan: nextPerpusPetugas,
    lampiran_perpustakaan_url: nextLampiranUrl,
    lampiran_perpustakaan_nama: nextLampiranNama,
    tracer_study_status: 'belum',
    tracer_study_link_override: '',
    tracer_study_bukti_catatan: '',
    tanggal_tracer_study: '',
    petugas_tracer_study: '',
  };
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
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      if (!hasValidSessionCookie(req)) {
        res.json({ authenticated: false, user: null });
        return;
      }
      await syncCollectionsFromCloud(['pegawai'], { maxAgeMs: 30000 });
      const user = resolveSessionUser(req);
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
    '/data/storage-stats',
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      if (!isServerCrudAdmin(user)) {
        res.status(403).json({ error: 'Hanya Petugas Administrasi yang dapat melihat kapasitas database.' });
        return;
      }
      const stats = await getStorageUsageStats();
      res.json(stats);
    })
  );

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
            syarat_kelulusan: filterCollectionForUser(
              user,
              'syarat_kelulusan',
              getCollection('syarat_kelulusan')
            ),
            perjanjian_kerja: filterCollectionForUser(
              user,
              'perjanjian_kerja',
              getCollection('perjanjian_kerja')
            ),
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
          syarat_kelulusan: filterCollectionForUser(
            user,
            'syarat_kelulusan',
            getCollection('syarat_kelulusan')
          ),
          perjanjian_kerja: filterCollectionForUser(
            user,
            'perjanjian_kerja',
            getCollection('perjanjian_kerja')
          ),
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

  // Bulk upsert syarat kelulusan / data tagihan (Admin TU & Guru Perpustakaan)
  router.post(
    '/data/syarat_kelulusan/bulk',
    csrfProtection,
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      const isAdmin = isServerCrudAdmin(user);
      const isPustakawan = isServerPustakawan(user);
      if (!isAdmin && !isPustakawan) {
        res.status(403).json({
          error: 'Hanya Petugas Administrasi atau Guru Perpustakaan resmi yang dapat mengunggah data tagihan.',
        });
        return;
      }

      const rawBody = (req.body ?? {}) as Record<string, unknown>;
      const rawItems = Array.isArray(rawBody.items) ? rawBody.items : [];
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Daftar data tagihan tidak boleh kosong.' });
        return;
      }
      if (rawItems.length > 2000) {
        res.status(400).json({ error: 'Maksimal 2000 baris data tagihan per sekali unggah.' });
        return;
      }

      const requestedScope = String(rawBody.scope || 'all').trim().toLowerCase();
      const effectiveScope: 'administrasi' | 'perpustakaan' | 'all' = isAdmin
        ? requestedScope === 'administrasi' || requestedScope === 'perpustakaan'
          ? requestedScope
          : 'all'
        : 'perpustakaan';

      await syncCollectionsFromCloud(['syarat_kelulusan'], { maxAgeMs: 0 });
      const existingRows = getCollection('syarat_kelulusan');
      const mergedRows: StoredRecord[] = existingRows.map((row) => ({ ...row }));

      const indexById = new Map<string, number>();
      const indexByNisn = new Map<string, number>();
      const indexByNis = new Map<string, number>();

      const registerRowIndexes = (row: StoredRecord, idx: number) => {
        if (
          String(row.id || '') === 'settings-tracer-study' ||
          String(row.record_type || '') === 'config' ||
          String(row.record_type || '') === 'file_tagihan'
        ) {
          return;
        }
        const idKey = String(row.id || '').trim();
        if (idKey) indexById.set(idKey, idx);
        const nisnKey = String(row.nisn || '').replace(/\D/g, '');
        if (nisnKey) indexByNisn.set(nisnKey, idx);
        const nisKey = String(row.nis || '').replace(/\D/g, '');
        if (nisKey) indexByNis.set(nisKey, idx);
      };

      mergedRows.forEach((row, idx) => registerRowIndexes(row, idx));

      const nowIso = new Date().toISOString();
      const todayIso = nowIso.slice(0, 10);
      let updatedCount = 0;
      let createdCount = 0;
      let skippedCount = 0;

      for (const rawItem of rawItems) {
        const cleaned = sanitizeRecordForStorage(rawItem);
        if (!cleaned) {
          skippedCount += 1;
          continue;
        }
        const incomingId = sanitizeString(cleaned.id, 120);
        if (
          incomingId === 'settings-tracer-study' ||
          String(cleaned.record_type || '') === 'config' ||
          String(cleaned.record_type || '') === 'file_tagihan'
        ) {
          skippedCount += 1;
          continue;
        }

        const cleanNisn = sanitizeString(cleaned.nisn, 40).replace(/\s+/g, '');
        const cleanNis = sanitizeString(cleaned.nis, 40).replace(/\s+/g, '');
        const cleanNama = sanitizeString(cleaned.nama, 150);
        const cleanKelas = sanitizeString(cleaned.kelas, 40);
        const digitsNisn = cleanNisn.replace(/\D/g, '');
        const digitsNis = cleanNis.replace(/\D/g, '');

        if (!cleanNama && !digitsNisn && !digitsNis) {
          skippedCount += 1;
          continue;
        }

        let matchIdx: number | undefined;
        if (incomingId && indexById.has(incomingId)) {
          matchIdx = indexById.get(incomingId);
        } else if (digitsNisn && indexByNisn.has(digitsNisn)) {
          matchIdx = indexByNisn.get(digitsNisn);
        } else if (digitsNis && indexByNis.has(digitsNis)) {
          matchIdx = indexByNis.get(digitsNis);
        }

        const existing = matchIdx !== undefined ? mergedRows[matchIdx] : null;
        const recordId =
          existing?.id ||
          incomingId ||
          `kelulusan-${digitsNis || digitsNisn || crypto.randomBytes(4).toString('hex')}`;

        const nextRecord: StoredRecord = existing
          ? {
              ...existing,
              id: recordId,
              record_type: 'student',
              nis: cleanNis || sanitizeString(existing.nis, 40),
              nisn: cleanNisn || sanitizeString(existing.nisn, 40),
              nama: cleanNama || sanitizeString(existing.nama, 150),
              kelas: cleanKelas || sanitizeString(existing.kelas, 40),
              program_keahlian:
                sanitizeString(cleaned.program_keahlian, 80) ||
                sanitizeString(existing.program_keahlian, 80),
              no_hp: sanitizeString(cleaned.no_hp, 40) || sanitizeString(existing.no_hp, 40),
              updated_at: nowIso,
            }
          : {
              id: recordId,
              record_type: 'student',
              nis: cleanNis,
              nisn: cleanNisn,
              nama: cleanNama,
              kelas: cleanKelas,
              program_keahlian: sanitizeString(cleaned.program_keahlian, 80),
              no_hp: sanitizeString(cleaned.no_hp, 40),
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
              created_by: user.nip,
              created_at: nowIso,
              updated_at: nowIso,
            };

        if (effectiveScope === 'administrasi' || effectiveScope === 'all') {
          const hasAdminPayload =
            cleaned.administrasi_status !== undefined ||
            cleaned.tagihan_administrasi_nominal !== undefined ||
            cleaned.tagihan_administrasi_rincian !== undefined ||
            cleaned.tanggal_administrasi !== undefined ||
            cleaned.petugas_administrasi !== undefined;
          if (effectiveScope === 'administrasi' || hasAdminPayload) {
            const adminStatus = normalizeAdminStatusValue(
              cleaned.administrasi_status,
              normalizeAdminStatusValue(nextRecord.administrasi_status, 'belum_verifikasi')
            );
            nextRecord.administrasi_status = adminStatus;
            if (cleaned.tagihan_administrasi_nominal !== undefined) {
              nextRecord.tagihan_administrasi_nominal = sanitizeString(
                cleaned.tagihan_administrasi_nominal,
                80
              );
            }
            if (cleaned.tagihan_administrasi_rincian !== undefined) {
              nextRecord.tagihan_administrasi_rincian = sanitizeString(
                cleaned.tagihan_administrasi_rincian,
                600
              );
            }
            nextRecord.tanggal_administrasi =
              sanitizeString(cleaned.tanggal_administrasi, 40) ||
              sanitizeString(nextRecord.tanggal_administrasi, 40) ||
              (adminStatus !== 'belum_verifikasi' ? todayIso : '');
            nextRecord.petugas_administrasi =
              sanitizeString(cleaned.petugas_administrasi, 120) ||
              sanitizeString(nextRecord.petugas_administrasi, 120) ||
              user.nama;
          }
        }

        if (effectiveScope === 'perpustakaan' || effectiveScope === 'all') {
          const hasPerpusPayload =
            cleaned.perpustakaan_status !== undefined ||
            cleaned.tagihan_perpustakaan_rincian !== undefined ||
            cleaned.tanggal_perpustakaan !== undefined ||
            cleaned.petugas_perpustakaan !== undefined;
          if (effectiveScope === 'perpustakaan' || hasPerpusPayload) {
            const perpusStatus = normalizePerpusStatusValue(
              cleaned.perpustakaan_status,
              normalizePerpusStatusValue(nextRecord.perpustakaan_status, 'belum_verifikasi')
            );
            nextRecord.perpustakaan_status = perpusStatus;
            if (cleaned.tagihan_perpustakaan_rincian !== undefined) {
              nextRecord.tagihan_perpustakaan_rincian = sanitizeString(
                cleaned.tagihan_perpustakaan_rincian,
                600
              );
            }
            nextRecord.tanggal_perpustakaan =
              sanitizeString(cleaned.tanggal_perpustakaan, 40) ||
              sanitizeString(nextRecord.tanggal_perpustakaan, 40) ||
              (perpusStatus !== 'belum_verifikasi' ? todayIso : '');
            nextRecord.petugas_perpustakaan =
              sanitizeString(cleaned.petugas_perpustakaan, 120) ||
              sanitizeString(nextRecord.petugas_perpustakaan, 120) ||
              user.nama;
          }
        }

        if (effectiveScope === 'all') {
          const hasTracerPayload =
            cleaned.tracer_study_status !== undefined ||
            cleaned.tanggal_tracer_study !== undefined ||
            cleaned.tracer_study_bukti_catatan !== undefined ||
            cleaned.petugas_tracer_study !== undefined;
          if (hasTracerPayload) {
            const tracerStatus = normalizeTracerStatusValue(
              cleaned.tracer_study_status,
              normalizeTracerStatusValue(nextRecord.tracer_study_status, 'belum')
            );
            nextRecord.tracer_study_status = tracerStatus;
            if (cleaned.tanggal_tracer_study !== undefined) {
              nextRecord.tanggal_tracer_study = sanitizeString(cleaned.tanggal_tracer_study, 40);
            }
            if (cleaned.tracer_study_bukti_catatan !== undefined) {
              nextRecord.tracer_study_bukti_catatan = sanitizeString(
                cleaned.tracer_study_bukti_catatan,
                600
              );
            }
            if (cleaned.petugas_tracer_study !== undefined) {
              nextRecord.petugas_tracer_study = sanitizeString(cleaned.petugas_tracer_study, 120);
            }
          }
        }

        if (matchIdx !== undefined) {
          mergedRows[matchIdx] = nextRecord;
          registerRowIndexes(nextRecord, matchIdx);
          updatedCount += 1;
        } else {
          const newIdx = mergedRows.push(nextRecord) - 1;
          registerRowIndexes(nextRecord, newIdx);
          createdCount += 1;
        }
      }

      setCollection('syarat_kelulusan', mergedRows);
      await flushCollectionsToCloud(['syarat_kelulusan']);
      res.json({
        items: mergedRows,
        updatedCount,
        createdCount,
        skippedCount,
        scope: effectiveScope,
      });
    })
  );

  // Ekstrak tabel tagihan otomatis dari foto (PNG/JPG/WEBP) atau PDF via Gemini AI
  router.post(
    '/data/syarat_kelulusan/extract',
    csrfProtection,
    requireAuth,
    asyncRoute(async (req: AuthedRequest, res: Response) => {
      const user = req.user!;
      const isAdmin = isServerCrudAdmin(user);
      const isPustakawan = isServerPustakawan(user);
      if (!isAdmin && !isPustakawan) {
        res.status(403).json({
          error: 'Anda tidak memiliki izin mengekstrak data tagihan.',
        });
        return;
      }

      const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(503).json({
          error:
            'Fitur baca otomatis foto/PDF (AI) belum diaktifkan di server. Anda tetap dapat mengunggah foto/PDF sebagai Dokumen Tagihan di tab Upload Berkas.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const base64Data = String(body.dataBase64 || '').trim();
      const mimeType = String(body.mimeType || '').trim().toLowerCase();
      const requestedScope = String(body.scope || 'perpustakaan').trim().toLowerCase();
      const effectiveScope = isAdmin
        ? requestedScope === 'administrasi' || requestedScope === 'all'
          ? requestedScope
          : 'perpustakaan'
        : 'perpustakaan';

      const allowedExtractMimes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf']);
      if (!base64Data || !allowedExtractMimes.has(mimeType)) {
        res.status(400).json({
          error: 'File untuk scan otomatis harus berupa gambar PNG, JPG, WEBP, atau PDF.',
        });
        return;
      }
      if (base64Data.length > 14 * 1024 * 1024) {
        res.status(413).json({ error: 'Ukuran file terlalu besar untuk diproses (maksimal 10 MB).' });
        return;
      }

      const canonicalMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
      const headerSpec =
        effectiveScope === 'perpustakaan'
          ? 'NIS;NISN;Nama Siswa;Kelas;Status Perpustakaan;Rincian Tagihan Buku'
          : effectiveScope === 'administrasi'
          ? 'NIS;NISN;Nama Siswa;Kelas;Status Administrasi;Nominal Tagihan;Rincian Tagihan'
          : 'NIS;NISN;Nama Siswa;Kelas;Status Administrasi;Nominal Tagihan;Rincian Administrasi;Status Perpustakaan;Rincian Tagihan Buku';

      const instruction = `Ekstrak seluruh daftar tagihan siswa dari gambar/dokumen ini menjadi format CSV dengan pemisah titik koma (;).
ATURAN KETAT:
1. Baris pertama WAJIB persis header ini: ${headerSpec}
2. Setiap baris berikutnya adalah 1 siswa. Jika kolom tidak ada di gambar, biarkan kosong di antara tanda ;.
3. Jangan gunakan tanda titik koma (;) di dalam isi sel, ganti dengan koma (,) jika perlu.
4. Untuk Status Administrasi gunakan hanya: "Ada Tagihan", "Lunas", atau "Belum Verif".
5. Untuk Status Perpustakaan gunakan hanya: "Ada Tagihan", "Bebas Perpus", atau "Belum Verif".
6. Keluarkan HANYA teks CSV murni tanpa markdown code fence (\`\`\`) dan tanpa penjelasan tambahan.`;

      try {
        const ai = new GoogleGenAI({ apiKey });
        const result = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: [
            {
              role: 'user',
              parts: [
                { text: instruction },
                { inlineData: { mimeType: canonicalMime, data: base64Data } },
              ],
            },
          ],
        });
        const rawOut = String(result.text || '')
          .replace(/^```[a-z]*\s*/i, '')
          .replace(/```\s*$/i, '')
          .trim();
        if (!rawOut || !rawOut.includes('\n')) {
          res.status(422).json({
            error: 'Tabel tagihan tidak terbaca jelas dari berkas ini. Pastikan tulisan jelas atau simpan sebagai lampiran dokumen.',
          });
          return;
        }
        res.json({ csvText: rawOut, scope: effectiveScope });
      } catch (err) {
        console.error('Gagal ekstrak AI tagihan:', err);
        res.status(502).json({
          error:
            'Gagal memindai isi foto/PDF secara otomatis. Anda tetap dapat menyimpannya sebagai berkas lampiran tagihan.',
        });
      }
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
        col === 'pegawai' || col === 'data_guru'
          ? ['pegawai', 'data_guru']
          : REKAP_SOURCE_COLLECTIONS.has(col)
            ? [col, 'rekap_arsip']
            : [col]
      );

      if (col === 'pegawai') {
        const raw = (req.body ?? {}) as Record<string, unknown>;
        const nip = sanitizeString(raw.nip, 40);
        const nama = sanitizeString(raw.nama, 120);
        const rawPassword = sanitizeString(raw.password, 128);
        const plainPassword = rawPassword || nip;
        if (!nip || !nama) {
          res.status(400).json({ error: 'NIP / Username dan Nama pegawai wajib diisi.' });
          return;
        }
        if (rawPassword && rawPassword.length < 4) {
          res.status(400).json({ error: 'Password awal minimal 4 karakter.' });
          return;
        }
        if (plainPassword.length < 3) {
          res.status(400).json({ error: 'NIP / Username atau Password minimal 3 karakter.' });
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
      if (col === 'syarat_kelulusan' && !isServerCrudAdmin(user)) {
        if (
          id === 'settings-tracer-study' ||
          String(cleaned.record_type || '') === 'config'
        ) {
          res.status(403).json({
            error: 'Guru Perpustakaan tidak memiliki izin mengubah konfigurasi Tracer Study.',
          });
          return;
        }
        const safeFields = sanitizePustakawanSyaratPatch(null, cleaned, user);
        Object.keys(record).forEach((k) => {
          if (k !== 'id' && k !== 'created_by' && k !== 'created_at' && k !== 'updated_at') {
            delete record[k];
          }
        });
        Object.assign(record, safeFields);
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

      const rawBodyObj = (req.body ?? {}) as Record<string, unknown>;
      const guruLoginPassword =
        col === 'data_guru' ? sanitizeString(rawBodyObj.login_password, 128) : '';
      if (col === 'data_guru' && guruLoginPassword && guruLoginPassword.length < 4) {
        res.status(400).json({ error: 'Password login guru minimal 4 karakter.' });
        return;
      }
      if ('login_password' in record) {
        delete record.login_password;
      }

      const saved = upsertRecord(col, record, { prepend: true });
      const colsToFlush: CollectionName[] = [col];

      // Saat Admin menambahkan Data Guru baru dengan NIP valid, otomatis buatkan akun login (username = NIP, password = NIP atau password kustom)
      if (col === 'data_guru') {
        const guruNip = sanitizeString(saved.nip, 40);
        const guruNama = sanitizeString(saved.nama, 120);
        if (guruNip && guruNip !== '-' && guruNip.length >= 3 && guruNama) {
          const allPegawai = getCollection('pegawai', { includeSecrets: true });
          const exists = allPegawai.some(
            (p) => String(p.nip || '').trim().toLowerCase() === guruNip.toLowerCase()
          );
          if (!exists) {
            const initialPwd = guruLoginPassword.length >= 4 ? guruLoginPassword : guruNip;
            upsertRecord(
              'pegawai',
              {
                id: `pegawai-guru-${guruNip.replace(/[^A-Za-z0-9_-]/g, '') || crypto.randomUUID().slice(0, 8)}`,
                nip: guruNip,
                nama: guruNama,
                unit: 'Kurikulum/KUR',
                email: '',
                role: 'Staf Unit',
                jabatan: sanitizeString(saved.posisi_struktural, 80) || '',
                aktif: true,
                passwordHash: hashPasswordScrypt(initialPwd),
                created_at: new Date().toISOString(),
              },
              { prepend: false }
            );
            colsToFlush.push('pegawai');
          }
        }
      }

      await flushCollectionsToCloud(colsToFlush);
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
        col === 'pegawai' || col === 'data_guru'
          ? ['pegawai', 'data_guru']
          : REKAP_SOURCE_COLLECTIONS.has(col)
            ? [col, 'rekap_arsip']
            : [col]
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
        const nextNip = raw.nip !== undefined ? sanitizeString(raw.nip, 40) : String(existing.nip || '');
        const nextNama = raw.nama !== undefined ? sanitizeString(raw.nama, 120) : String(existing.nama || '');
        const nextPassword = raw.password !== undefined ? sanitizeString(raw.password, 128) : '';

        if (!nextNip || !nextNama) {
          res.status(400).json({ error: 'NIP dan Nama pegawai wajib diisi.' });
          return;
        }
        if (nextPassword && nextPassword.length < 4) {
          res.status(400).json({ error: 'Password baru minimal 4 karakter.' });
          return;
        }
        const duplicateNip = getCollection('pegawai').some(
          (r) =>
            String(r.id) !== String(existing.id) &&
            String(r.nip || '').trim().toLowerCase() === nextNip.toLowerCase()
        );
        if (duplicateNip) {
          res.status(409).json({ error: `NIP "${nextNip}" sudah digunakan akun lain.` });
          return;
        }

        const prevNip = String(existing.nip || '').trim();
        const nipChanged = prevNip.toLowerCase() !== nextNip.toLowerCase();
        const syncPasswordWithNip = raw.syncPasswordWithNip === true;
        let nextPasswordHash = existing.passwordHash;
        let passwordAutoSynced = false;
        if (nextPassword.length >= 4) {
          nextPasswordHash = hashPasswordScrypt(nextPassword);
        } else if (nipChanged || syncPasswordWithNip) {
          // Otomatis samakan password dengan NIP baru setiap kali Admin mengubah NIP akun
          nextPasswordHash = hashPasswordScrypt(nextNip);
          passwordAutoSynced = true;
        }

        const updatedRecord: StoredRecord = {
          ...existing,
          nip: nextNip,
          nama: nextNama,
          unit: raw.unit !== undefined ? sanitizeString(raw.unit, 60) : existing.unit,
          email: raw.email !== undefined ? sanitizeString(raw.email, 120) : existing.email,
          role: raw.role !== undefined ? sanitizeString(raw.role, 40) : existing.role,
          jabatan: raw.jabatan !== undefined ? sanitizeString(raw.jabatan, 80) : existing.jabatan,
          aktif: raw.aktif !== undefined ? Boolean(raw.aktif) : existing.aktif,
          passwordHash: nextPasswordHash,
          updated_at: new Date().toISOString(),
        };
        const saved = upsertRecord('pegawai', updatedRecord);
        const colsToFlush: CollectionName[] = ['pegawai'];

        // Sinkronkan juga NIP pada koleksi data_guru jika NIP berubah
        if (nipChanged && prevNip) {
          const guruRows = getCollection('data_guru');
          const matchedGuru = guruRows.find(
            (g) => String(g.nip || '').trim().toLowerCase() === prevNip.toLowerCase()
          );
          if (matchedGuru) {
            upsertRecord('data_guru', {
              ...matchedGuru,
              nip: nextNip,
              updated_at: new Date().toISOString(),
            });
            colsToFlush.push('data_guru');
          }
        }

        await flushCollectionsToCloud(colsToFlush);
        if (nipChanged && prevNip.toLowerCase() === String(user.nip || '').trim().toLowerCase()) {
          setSessionCookie(req, res, nextNip);
        }
        res.json({ item: stripSecretFields(saved), passwordAutoSynced });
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
      } else if (col === 'syarat_kelulusan' && !isServerCrudAdmin(user)) {
        // Guru Perpustakaan hanya boleh memperbarui kolom tagihan/bebas buku perpustakaan
        sanitizedPatch = sanitizePustakawanSyaratPatch(existing, cleaned, user);
      }

      const rawUpdateBody = (req.body ?? {}) as Record<string, unknown>;
      const guruUpdatePassword =
        col === 'data_guru' ? sanitizeString(rawUpdateBody.login_password, 128) : '';
      if (col === 'data_guru' && guruUpdatePassword && guruUpdatePassword.length < 4) {
        res.status(400).json({ error: 'Password login baru minimal 4 karakter.' });
        return;
      }
      if ('login_password' in sanitizedPatch) {
        delete sanitizedPatch.login_password;
      }

      const updated: StoredRecord = {
        ...existing,
        ...sanitizedPatch,
        id: existing.id,
        updated_at: new Date().toISOString(),
      };

      // Sinkronkan NIP & Password login di koleksi pegawai saat Admin mengubah NIP / Password pada Data Guru
      const colsToFlush: CollectionName[] = [col];
      let pegawaiLoginSynced = false;
      if (col === 'data_guru') {
        const prevGuruNip = String(existing.nip || '').trim();
        const nextGuruNip = String(updated.nip || '').trim();
        const validNextNip = Boolean(nextGuruNip && nextGuruNip !== '-' && nextGuruNip.length >= 3);
        const nipChanged = validNextNip && prevGuruNip.toLowerCase() !== nextGuruNip.toLowerCase();
        const shouldSyncLogin = nipChanged || guruUpdatePassword.length >= 4;

        if (shouldSyncLogin) {
          const pegawaiRows = getCollection('pegawai', { includeSecrets: true });
          const normName = (s: unknown) =>
            String(s || '')
              .toLowerCase()
              .replace(/[.,]/g, ' ')
              .replace(/\s+/g, ' ')
              .trim();
          const prevNameKey = normName(existing.nama);

          const linkedPegawai =
            (prevGuruNip && prevGuruNip !== '-'
              ? pegawaiRows.find(
                  (p) => String(p.nip || '').trim().toLowerCase() === prevGuruNip.toLowerCase()
                )
              : null) ||
            (prevNameKey
              ? pegawaiRows.find(
                  (p) =>
                    normName(p.nama) === prevNameKey &&
                    String(p.nip || '').trim().toLowerCase() !== 'wisnu'
                )
              : null) ||
            null;

          if (validNextNip) {
            const dupPegawai = pegawaiRows.find(
              (p) =>
                (!linkedPegawai || String(p.id) !== String(linkedPegawai.id)) &&
                String(p.nip || '').trim().toLowerCase() === nextGuruNip.toLowerCase()
            );
            if (dupPegawai) {
              res.status(409).json({
                error: `NIP "${nextGuruNip}" sudah digunakan akun login pegawai lain (${String(dupPegawai.nama || dupPegawai.nip)}).`,
              });
              return;
            }
          }

          if (linkedPegawai) {
            const resolvedNip = validNextNip ? nextGuruNip : String(linkedPegawai.nip || '');
            const nextPwdHash =
              guruUpdatePassword.length >= 4
                ? hashPasswordScrypt(guruUpdatePassword)
                : nipChanged
                  ? hashPasswordScrypt(nextGuruNip)
                  : linkedPegawai.passwordHash;
            upsertRecord('pegawai', {
              ...linkedPegawai,
              nip: resolvedNip,
              nama: sanitizeString(updated.nama, 120) || linkedPegawai.nama,
              passwordHash: nextPwdHash,
              updated_at: new Date().toISOString(),
            });
            colsToFlush.push('pegawai');
            pegawaiLoginSynced = true;
          } else if (validNextNip) {
            const initialPwd = guruUpdatePassword.length >= 4 ? guruUpdatePassword : nextGuruNip;
            upsertRecord(
              'pegawai',
              {
                id: `pegawai-guru-${nextGuruNip.replace(/[^A-Za-z0-9_-]/g, '') || crypto.randomUUID().slice(0, 8)}`,
                nip: nextGuruNip,
                nama: sanitizeString(updated.nama, 120) || 'Guru SMK Telkom',
                unit: 'Kurikulum/KUR',
                email: '',
                role: 'Staf Unit',
                jabatan: sanitizeString(updated.posisi_struktural, 80) || '',
                aktif: true,
                passwordHash: hashPasswordScrypt(initialPwd),
                created_at: new Date().toISOString(),
              },
              { prepend: false }
            );
            colsToFlush.push('pegawai');
            pegawaiLoginSynced = true;
          }
        }
      }

      const saved = upsertRecord(col, updated);
      await flushCollectionsToCloud(colsToFlush);
      if (
        col === 'data_guru' &&
        pegawaiLoginSynced &&
        String(existing.nip || '').trim().toLowerCase() === String(user.nip || '').trim().toLowerCase() &&
        String(updated.nip || '').trim() &&
        String(updated.nip || '').trim().toLowerCase() !== String(existing.nip || '').trim().toLowerCase()
      ) {
        setSessionCookie(req, res, String(updated.nip || '').trim());
      }
      res.json({ item: saved, pegawaiLoginSynced });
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
      berkas_url: sanitizeSafeBerkasUrl(raw.berkas_url),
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

  // ==================== LOGIN & STATUS KELULUSAN SISWA/ALUMNI ====================

  const normalizeKelulusanName = (raw: unknown): string =>
    String(raw ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ');

  const normalizeKelulusanId = (raw: unknown): string =>
    String(raw ?? '')
      .trim()
      .replace(/[^0-9a-zA-Z]/g, '')
      .toLowerCase();

  const doesStudentNameMatch = (recordNameRaw: unknown, inputNameRaw: unknown): boolean => {
    const recNorm = normalizeKelulusanName(recordNameRaw);
    const inpNorm = normalizeKelulusanName(inputNameRaw);
    if (!recNorm || inpNorm.length < 3) return false;
    if (recNorm === inpNorm) return true;
    const recWords = recNorm.split(' ').filter(Boolean);
    const inpWords = inpNorm.split(' ').filter(Boolean);
    if (inpWords.length === 0) return false;
    return inpWords.every((w) => recWords.some((rw) => rw === w || (w.length >= 3 && rw.startsWith(w))));
  };

  const resolveAuthenticatedKelulusanStudent = (rawNama: unknown, rawNisn: unknown) => {
    const inputNama = sanitizeString(rawNama, 120);
    const inputId = normalizeKelulusanId(rawNisn);
    if (inputNama.length < 3 || inputId.length < 4) {
      return null;
    }

    const syaratRows = getCollection('syarat_kelulusan');
    const siswaRows = getCollection('data_siswa_individu');
    const ticketRows = getCollection('permohonan_tamu');

    const configRow =
      syaratRows.find((r) => String(r.id) === 'settings-tracer-study' || r.record_type === 'config') ||
      null;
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

    const studentSyaratRows = syaratRows.filter(
      (r) =>
        String(r.id) !== 'settings-tracer-study' &&
        r.record_type !== 'config' &&
        r.record_type !== 'file_tagihan'
    );

    const inputSegments = String(rawNisn ?? '')
      .split(/[\/|,;\s]+/)
      .map((seg) => normalizeKelulusanId(seg))
      .filter((seg) => seg.length >= 4);
    const idCandidates = Array.from(new Set([inputId, ...inputSegments].filter((x) => x.length >= 4)));

    const idMatchesRow = (row: StoredRecord) => {
      const rNisn = normalizeKelulusanId(row.nisn);
      const rNis = normalizeKelulusanId(row.nis);
      return idCandidates.some(
        (cand) => (Boolean(rNisn) && rNisn === cand) || (Boolean(rNis) && rNis === cand)
      );
    };

    const matchedSyarat =
      studentSyaratRows.find((r) => idMatchesRow(r) && doesStudentNameMatch(r.nama, inputNama)) ||
      null;
    const matchedSiswa =
      siswaRows.find((r) => idMatchesRow(r) && doesStudentNameMatch(r.nama, inputNama)) || null;

    if (!matchedSyarat && !matchedSiswa) {
      return null;
    }

    const nis = String(matchedSyarat?.nis || matchedSiswa?.nis || '').trim();
    const nisn = String(matchedSyarat?.nisn || matchedSiswa?.nisn || '').trim();
    const nama = String(matchedSyarat?.nama || matchedSiswa?.nama || inputNama).trim();
    const kelas = String(matchedSyarat?.kelas || matchedSiswa?.kelas || '').trim();
    const programKeahlian = String(
      matchedSyarat?.program_keahlian || matchedSiswa?.program_keahlian || ''
    ).trim();
    const noHp = String(matchedSyarat?.no_hp || matchedSiswa?.no_hp || '').trim();

    // Cari apakah ada tiket kartu-syarat-ijazah terakhir milik siswa ini
    const matchedTicket =
      ticketRows.find((t) => {
        if (String(t.kode_formulir || '').toLowerCase() !== 'kartu-syarat-ijazah') return false;
        const tText = `${t.nama_pengirim || ''} ${t.perihal || ''} ${t.detail_isian || ''}`.toLowerCase();
        const sameId =
          (nis && tText.includes(nis.toLowerCase())) ||
          (nisn && tText.includes(nisn.toLowerCase()));
        return sameId && doesStudentNameMatch(t.nama_pengirim || '', nama);
      }) || null;

    const ticketVerif =
      matchedTicket?.verifikasi_kelulusan &&
      typeof matchedTicket.verifikasi_kelulusan === 'object'
        ? (matchedTicket.verifikasi_kelulusan as Record<string, Record<string, unknown>>)
        : null;

    const adminStatus = String(
      matchedSyarat?.administrasi_status ||
        (ticketVerif?.administrasi?.done ? 'lunas' : 'belum_verifikasi')
    );
    const perpusStatus = String(
      matchedSyarat?.perpustakaan_status ||
        (ticketVerif?.perpustakaan?.done ? 'bebas' : 'belum_verifikasi')
    );
    const tracerStatus = String(
      matchedSyarat?.tracer_study_status ||
        (ticketVerif?.tracer_study?.done ? 'selesai' : 'belum')
    );

    const recordId =
      String(matchedSyarat?.id || '').trim() ||
      `kelulusan-${normalizeKelulusanId(nis || nisn || nama) || Date.now()}`;

    const student = {
      id: String(matchedSiswa?.id || recordId),
      nama,
      kelas,
      nis,
      nisn,
      program_keahlian: programKeahlian,
      no_hp: noHp,
    };

    const kelulusan = {
      id: recordId,
      nama,
      kelas,
      nis,
      nisn,
      program_keahlian: programKeahlian,
      no_hp: noHp,
      administrasi_status: adminStatus,
      tagihan_administrasi_nominal: String(matchedSyarat?.tagihan_administrasi_nominal || '').trim(),
      tagihan_administrasi_rincian: String(matchedSyarat?.tagihan_administrasi_rincian || '').trim(),
      tanggal_administrasi: String(
        matchedSyarat?.tanggal_administrasi || ticketVerif?.administrasi?.tanggal || ''
      ).trim(),
      petugas_administrasi: String(
        matchedSyarat?.petugas_administrasi || ticketVerif?.administrasi?.petugas || ''
      ).trim(),
      perpustakaan_status: perpusStatus,
      tagihan_perpustakaan_rincian: String(matchedSyarat?.tagihan_perpustakaan_rincian || '').trim(),
      tanggal_perpustakaan: String(
        matchedSyarat?.tanggal_perpustakaan || ticketVerif?.perpustakaan?.tanggal || ''
      ).trim(),
      petugas_perpustakaan: String(
        matchedSyarat?.petugas_perpustakaan || ticketVerif?.perpustakaan?.petugas || ''
      ).trim(),
      tracer_study_status: tracerStatus,
      tracer_study_link_override: String(matchedSyarat?.tracer_study_link_override || '').trim(),
      tracer_study_bukti_catatan: String(
        matchedSyarat?.tracer_study_bukti_catatan || ticketVerif?.tracer_study?.link || ''
      ).trim(),
      tracer_study_bukti_url: String(
        matchedSyarat?.tracer_study_bukti_url || matchedTicket?.berkas_url || ''
      ).trim(),
      tracer_study_bukti_nama: String(
        matchedSyarat?.tracer_study_bukti_nama || matchedTicket?.berkas_nama || ''
      ).trim(),
      tanggal_tracer_study: String(
        matchedSyarat?.tanggal_tracer_study || ticketVerif?.tracer_study?.tanggal || ''
      ).trim(),
      petugas_tracer_study: String(
        matchedSyarat?.petugas_tracer_study || ticketVerif?.tracer_study?.petugas || ''
      ).trim(),
      kode_tiket: matchedTicket ? String(matchedTicket.kode_tiket || '') : null,
      status_tiket: matchedTicket ? String(matchedTicket.status_tiket || 'Diajukan') : null,
      catatan_admin: matchedTicket?.catatan_admin ? String(matchedTicket.catatan_admin) : null,
      updated_at: String(matchedSyarat?.updated_at || matchedTicket?.updated_at || ''),
    };

    return { student, kelulusan, tracerConfig, matchedSyarat, matchedTicket };
  };

  router.get(
    '/public/kelulusan/directory',
    asyncRoute(async (_req: Request, res: Response) => {
      await syncCollectionsFromCloud(['data_siswa_individu', 'syarat_kelulusan']);
      const siswaRows = getCollection('data_siswa_individu');
      const syaratRows = getCollection('syarat_kelulusan').filter(
        (r) => String(r.id) !== 'settings-tracer-study' && r.record_type !== 'config'
      );

      type DirectoryItem = {
        id: string;
        nama: string;
        kelas: string;
        tingkat: string;
        nis: string;
        nisn: string;
      };

      const items: DirectoryItem[] = [];
      const byNis = new Map<string, DirectoryItem>();
      const byNisn = new Map<string, DirectoryItem>();
      const byName = new Map<string, DirectoryItem>();

      const register = (row: StoredRecord, fallbackTingkat: string) => {
        const nama = sanitizeString(row.nama, 120);
        const nis = sanitizeString(row.nis, 40);
        const nisn = sanitizeString(row.nisn, 40);
        const kelas = sanitizeString(row.kelas, 60);
        const tingkat = sanitizeString(row.tingkat, 20) || fallbackTingkat;
        if (!nama || (!nis && !nisn)) return;

        const nisKey = normalizeKelulusanId(nis);
        const nisnKey = normalizeKelulusanId(nisn);
        const nameKey = normalizeKelulusanName(nama);

        const existing =
          (nisnKey ? byNisn.get(nisnKey) : undefined) ||
          (nisKey ? byNis.get(nisKey) : undefined) ||
          (nameKey ? byName.get(nameKey) : undefined);

        if (existing) {
          if (nisn && !existing.nisn) existing.nisn = nisn;
          if (nis && !existing.nis) existing.nis = nis;
          if (kelas && !existing.kelas) existing.kelas = kelas;
          if (tingkat && !existing.tingkat) existing.tingkat = tingkat;
          if (nisnKey) byNisn.set(nisnKey, existing);
          if (nisKey) byNis.set(nisKey, existing);
          if (nameKey) byName.set(nameKey, existing);
          return;
        }

        const entry: DirectoryItem = {
          id: sanitizeString(row.id, 120) || `siswa-${nisnKey || nisKey || items.length}`,
          nama,
          kelas,
          tingkat,
          nis,
          nisn,
        };
        items.push(entry);
        if (nisKey) byNis.set(nisKey, entry);
        if (nisnKey) byNisn.set(nisnKey, entry);
        if (nameKey) byName.set(nameKey, entry);
      };

      for (const s of siswaRows) register(s, '');
      for (const r of syaratRows) register(r, 'ALUMNI');

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({ items });
    })
  );

  const kelulusanRateBuckets = new Map<string, { count: number; resetAt: number }>();
  const checkKelulusanRateLimit = (req: Request, res: Response): boolean => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = kelulusanRateBuckets.get(ip);
    if (!bucket || now > bucket.resetAt) {
      if (kelulusanRateBuckets.size > 500) {
        for (const [k, v] of kelulusanRateBuckets) {
          if (now > v.resetAt) kelulusanRateBuckets.delete(k);
        }
      }
      kelulusanRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    bucket.count += 1;
    if (bucket.count > 30) {
      res.status(429).json({ error: 'Terlalu banyak permintaan. Silakan coba lagi 1 menit lagi.' });
      return false;
    }
    return true;
  };

  router.post(
    '/public/kelulusan/login',
    csrfProtection,
    asyncRoute(async (req: Request, res: Response) => {
      if (!checkKelulusanRateLimit(req, res)) return;
      const raw = (req.body ?? {}) as Record<string, unknown>;
      const nama = sanitizeString(raw.nama, 120);
      const nisn = sanitizeString(raw.nisn, 40);

      if (nama.length < 3 || normalizeKelulusanId(nisn).length < 4) {
        res.status(400).json({
          error: 'Masukkan Nama Lengkap (min. 3 huruf) dan NISN/NIS yang valid.',
        });
        return;
      }

      await syncCollectionsFromCloud(['data_siswa_individu', 'syarat_kelulusan', 'permohonan_tamu']);
      const found = resolveAuthenticatedKelulusanStudent(nama, nisn);
      if (!found) {
        res.status(401).json({
          error:
            'Data Nama Lengkap dan NISN/NIS tidak cocok dengan database sekolah. Periksa kembali penulisan atau hubungi Tata Usaha.',
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({
        student: found.student,
        kelulusan: found.kelulusan,
        tracerConfig: found.tracerConfig,
      });
    })
  );

  router.post(
    '/public/kelulusan/submit',
    csrfProtection,
    asyncRoute(async (req: Request, res: Response) => {
      if (!checkKelulusanRateLimit(req, res)) return;
      const raw = (req.body ?? {}) as Record<string, unknown>;
      const nama = sanitizeString(raw.nama, 120);
      const nisn = sanitizeString(raw.nisn, 40);
      const noHp = sanitizeString(raw.no_hp, 40);
      const tracerSudahIsi = Boolean(raw.tracer_sudah_isi);
      const buktiCatatan = sanitizeString(raw.tracer_bukti_catatan, 400);
      const berkasNama = sanitizeNullableString(raw.berkas_nama, 180);
      const berkasTipe = sanitizeNullableString(raw.berkas_tipe, 100);
      const berkasUrl = sanitizeSafeBerkasUrl(raw.berkas_url);

      await syncCollectionsFromCloud(['data_siswa_individu', 'syarat_kelulusan', 'permohonan_tamu', 'rekap_arsip']);
      const found = resolveAuthenticatedKelulusanStudent(nama, nisn);
      if (!found) {
        res.status(401).json({
          error: 'Sesi verifikasi Nama & NISN/NIS tidak valid. Silakan login ulang.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const nextTracerStatus =
        found.kelulusan.tracer_study_status === 'selesai'
          ? 'selesai'
          : tracerSudahIsi
          ? 'menunggu_verifikasi'
          : found.kelulusan.tracer_study_status || 'belum';

      const updatedKelulusanRecord: StoredRecord = {
        ...(found.matchedSyarat || {}),
        id: found.kelulusan.id,
        record_type: 'student',
        nama: found.student.nama,
        kelas: found.student.kelas,
        nis: found.student.nis,
        nisn: found.student.nisn,
        program_keahlian: found.student.program_keahlian,
        no_hp: noHp || found.kelulusan.no_hp || '',
        administrasi_status: found.kelulusan.administrasi_status,
        tagihan_administrasi_nominal: found.kelulusan.tagihan_administrasi_nominal,
        tagihan_administrasi_rincian: found.kelulusan.tagihan_administrasi_rincian,
        tanggal_administrasi: found.kelulusan.tanggal_administrasi,
        petugas_administrasi: found.kelulusan.petugas_administrasi,
        perpustakaan_status: found.kelulusan.perpustakaan_status,
        tagihan_perpustakaan_rincian: found.kelulusan.tagihan_perpustakaan_rincian,
        tanggal_perpustakaan: found.kelulusan.tanggal_perpustakaan,
        petugas_perpustakaan: found.kelulusan.petugas_perpustakaan,
        tracer_study_status: nextTracerStatus,
        tracer_study_link_override: found.kelulusan.tracer_study_link_override,
        tracer_study_bukti_catatan: buktiCatatan || found.kelulusan.tracer_study_bukti_catatan || '',
        tracer_study_bukti_url: berkasUrl || found.kelulusan.tracer_study_bukti_url || '',
        tracer_study_bukti_nama: berkasNama || found.kelulusan.tracer_study_bukti_nama || '',
        tanggal_tracer_study: found.kelulusan.tanggal_tracer_study,
        petugas_tracer_study: found.kelulusan.petugas_tracer_study,
        updated_at: nowIso,
      };
      upsertRecord('syarat_kelulusan', updatedKelulusanRecord, { prepend: true });

      const existingTickets = getCollection('permohonan_tamu');
      const kodeTiket =
        found.matchedTicket?.kode_tiket
          ? String(found.matchedTicket.kode_tiket)
          : generateServerGuestTicketCode(existingTickets);

      const adminDone = found.kelulusan.administrasi_status === 'lunas';
      const perpusDone = found.kelulusan.perpustakaan_status === 'bebas';
      const tracerDone = nextTracerStatus === 'selesai';

      const statusAdminLabel = adminDone
        ? 'Sudah Lunas / Terverifikasi Administrasi'
        : found.kelulusan.administrasi_status === 'ada_tagihan'
        ? `Ada Tagihan (${found.kelulusan.tagihan_administrasi_nominal || 'Lihat Rincian'})`
        : 'Menunggu Verifikasi Administrasi';
      const statusPerpusLabel = perpusDone
        ? 'Sudah Bebas Perpustakaan'
        : found.kelulusan.perpustakaan_status === 'ada_tagihan'
        ? `Ada Tagihan Buku (${found.kelulusan.tagihan_perpustakaan_rincian || 'Lihat Rincian'})`
        : 'Menunggu Verifikasi Perpustakaan';
      const statusTracerLabel = tracerDone
        ? 'Sudah Mengisi Link Tracer Study'
        : nextTracerStatus === 'menunggu_verifikasi'
        ? 'Sudah Konfirmasi Mengisi (Menunggu Verifikasi TU)'
        : 'Belum Mengisi Link Tracer Study';

      const detailItems = [
        { key: 'nama', label: 'Nama Lengkap', value: found.student.nama },
        ...(found.student.kelas ? [{ key: 'kelas', label: 'Kelas', value: found.student.kelas }] : []),
        ...(found.student.nis ? [{ key: 'nis', label: 'NIS', value: found.student.nis }] : []),
        ...(found.student.nisn ? [{ key: 'nisn', label: 'NISN', value: found.student.nisn }] : []),
        ...(noHp ? [{ key: 'no_hp', label: 'Nomor WhatsApp Aktif', value: noHp }] : []),
        { key: 'status_administrasi', label: 'Status Administrasi', value: statusAdminLabel },
        ...(found.kelulusan.tanggal_administrasi
          ? [{ key: 'tanggal_administrasi', label: 'Tanggal Administrasi', value: found.kelulusan.tanggal_administrasi }]
          : []),
        ...(found.kelulusan.petugas_administrasi
          ? [{ key: 'petugas_administrasi', label: 'Petugas Administrasi', value: found.kelulusan.petugas_administrasi }]
          : []),
        { key: 'status_perpustakaan', label: 'Status Bebas Perpustakaan', value: statusPerpusLabel },
        ...(found.kelulusan.tanggal_perpustakaan
          ? [{ key: 'tanggal_perpustakaan', label: 'Tanggal Perpustakaan', value: found.kelulusan.tanggal_perpustakaan }]
          : []),
        ...(found.kelulusan.petugas_perpustakaan
          ? [{ key: 'petugas_perpustakaan', label: 'Petugas Perpustakaan', value: found.kelulusan.petugas_perpustakaan }]
          : []),
        { key: 'status_tracer_study', label: 'Status Tracer Study', value: statusTracerLabel },
        ...(buktiCatatan
          ? [{ key: 'link_tracer_study', label: 'Catatan / Bukti Tracer Study', value: buktiCatatan }]
          : []),
      ];

      const ticketRecord: StoredRecord = {
        ...(found.matchedTicket || {}),
        id: found.matchedTicket?.id ? String(found.matchedTicket.id) : kodeTiket,
        kode_tiket: kodeTiket,
        kategori_pemohon: 'siswa-alumni',
        kode_formulir: 'kartu-syarat-ijazah',
        jenis_layanan: 'Kartu Syarat Pengambilan Ijazah Kelulusan',
        nama_pengirim: found.student.nama,
        instansi: found.student.kelas
          ? `Siswa ${found.student.kelas} · SMK Telkom`
          : 'Siswa / Alumni · SMK Telkom',
        kontak: noHp || found.kelulusan.no_hp || 'Konfirmasi Loket TU',
        unit_tujuan: 'Kurikulum/KUR',
        nomor_surat_tamu: null,
        nomor_registrasi: null,
        perihal: [
          'Kartu Syarat Pengambilan Ijazah Kelulusan',
          `a.n. ${found.student.nama}`,
          found.student.kelas ? `Kelas ${found.student.kelas}` : '',
          found.student.nis ? `NIS ${found.student.nis}` : '',
          found.student.nisn ? `NISN ${found.student.nisn}` : '',
        ]
          .filter(Boolean)
          .join(' · ')
          .slice(0, 495),
        detail_isian: JSON.stringify(detailItems).slice(0, 5950),
        berkas_nama: berkasNama || found.matchedTicket?.berkas_nama || null,
        berkas_tipe: berkasTipe || found.matchedTicket?.berkas_tipe || null,
        berkas_url: berkasUrl || found.matchedTicket?.berkas_url || null,
        verifikasi_kelulusan: {
          administrasi: {
            done: adminDone,
            status: statusAdminLabel,
            tanggal: found.kelulusan.tanggal_administrasi,
            petugas: found.kelulusan.petugas_administrasi,
            tagihan_nominal: found.kelulusan.tagihan_administrasi_nominal,
            tagihan_rincian: found.kelulusan.tagihan_administrasi_rincian,
          },
          perpustakaan: {
            done: perpusDone,
            status: statusPerpusLabel,
            tanggal: found.kelulusan.tanggal_perpustakaan,
            petugas: found.kelulusan.petugas_perpustakaan,
            tagihan_rincian: found.kelulusan.tagihan_perpustakaan_rincian,
          },
          tracer_study: {
            done: tracerDone,
            status: statusTracerLabel,
            link: buktiCatatan || found.kelulusan.tracer_study_bukti_catatan || found.tracerConfig.tracer_study_url,
            tanggal: found.kelulusan.tanggal_tracer_study,
            petugas: found.kelulusan.petugas_tracer_study,
          },
        },
        status_tiket:
          found.matchedTicket?.status_tiket === 'Disetujui'
            ? 'Disetujui'
            : 'Diajukan',
        catatan_admin: found.matchedTicket?.catatan_admin || null,
        created_at: String(found.matchedTicket?.created_at || nowIso),
        updated_at: nowIso,
      };
      upsertRecord('permohonan_tamu', ticketRecord, { prepend: true });

      await flushCollectionsToCloud(['syarat_kelulusan', 'permohonan_tamu']);

      const refreshed = resolveAuthenticatedKelulusanStudent(nama, nisn);
      res.status(201).json({
        student: refreshed?.student || found.student,
        kelulusan: refreshed?.kelulusan || found.kelulusan,
        tracerConfig: refreshed?.tracerConfig || found.tracerConfig,
        ticket: ticketRecord,
      });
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
      const rawKeluarStatus = String(matchedKeluar.status_surat || '').trim();
      const mappedKeluarStatus =
        rawKeluarStatus === 'Ditolak'
          ? 'Ditolak'
          : rawKeluarStatus === 'Menunggu Diproses' || rawKeluarStatus === 'Diproses'
          ? 'Diproses'
          : rawKeluarStatus === 'Draft'
          ? 'Diajukan'
          : 'Selesai';
      return {
        kode_tiket: String(matchedKeluar.nomor_surat || matchedKeluar.id),
        kategori_pemohon: 'guru',
        jenis_layanan: `Surat Keluar (${String(matchedKeluar.kategori_rekap || matchedKeluar.judul_surat || matchedKeluar.unit_pengirim || 'Resmi TU')})`,
        instansi: String(matchedKeluar.ditujukan_kepada || matchedKeluar.tempat_kegiatan || 'Tujuan Surat'),
        unit_tujuan: String(matchedKeluar.unit_pengirim || 'Umum/UM'),
        perihal_singkat: String(matchedKeluar.perihal || '').slice(0, 155),
        fasilitas: null,
        tgl_pemakaian: null,
        jam_mulai: null,
        jam_selesai: null,
        status_tiket: mappedKeluarStatus,
        catatan_admin:
          mappedKeluarStatus === 'Selesai'
            ? 'Nomor surat resmi telah tercatat dan diterbitkan oleh Tata Usaha.'
            : `Status surat di Tata Usaha: ${rawKeluarStatus || 'Sedang diproses'}.`,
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
          : rawStatus === 'Didisposisi' ||
            rawStatus === 'Sudah Didisposisi' ||
            rawStatus === 'Diteruskan ke Kepsek' ||
            rawStatus === 'Diteruskan ke POH KS' ||
            rawStatus === 'Diteruskan ke Waka' ||
            rawStatus.startsWith('Diteruskan')
          ? 'Diproses'
          : 'Diajukan';
      return {
        kode_tiket: String(matchedMasuk.nomor_surat || matchedMasuk.id),
        kategori_pemohon: 'tamu',
        jenis_layanan: 'Surat Masuk',
        instansi: String(matchedMasuk.asal_surat || 'Instansi Pengirim'),
        unit_tujuan: String(matchedMasuk.unit_pengirim || matchedMasuk.unit || 'Umum/UM'),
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
