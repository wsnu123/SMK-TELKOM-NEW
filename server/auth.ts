import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import {
  isAuthorizedCrudAdmin,
  isKepalaTuAccount,
  isPustakawanAccount,
  isWakaAccount,
} from '../src/seeds/pegawaiDirectory.js';
import {
  DATA_DIR,
  getCollection,
  setCollection,
  stripSecretFields,
  syncCollectionsFromCloud,
  type StoredRecord,
} from './store.js';

export interface SessionUser {
  uid: string;
  nip: string;
  nama: string;
  unit: string;
  email: string;
  role: string;
  jabatan: string;
  isAdmin: boolean;
  mode: 'server';
}

export interface AuthedRequest extends Request {
  user?: SessionUser;
}

const SESSION_COOKIE_NAME = 'smktelkom_sid';
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7; // 7 hari
const SECRET_FILE = path.join(DATA_DIR, '.session_secret');

function loadOrCreateSessionSecret(): string {
  const envSecret = String(process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 32) return envSecret;

  if (process.env.VERCEL) {
    console.error(
      '[SECURITY] SESSION_SECRET belum dikonfigurasi (min. 32 karakter) di Vercel Environment Variables! Sesi login dapat terputus antar instance serverless.'
    );
  }

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = loadOrCreateSessionSecret();

// ==================== PASSWORD HASHING (SCRYPT + LEGACY MIGRATION) ====================

export function hashPasswordScrypt(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(
  plainPassword: string,
  storedHash: string
): { valid: boolean; needsRehash: boolean } {
  if (!plainPassword || !storedHash) {
    return { valid: false, needsRehash: false };
  }

  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const [, salt, expectedHex] = parts;
    try {
      const derived = crypto.scryptSync(plainPassword, salt, 64);
      const expected = Buffer.from(expectedHex, 'hex');
      if (derived.length !== expected.length) return { valid: false, needsRehash: false };
      return { valid: crypto.timingSafeEqual(derived, expected), needsRehash: false };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Migrasi aman untuk hash SHA-256 bawaan direktori awal -> otomatis di-upgrade ke scrypt saat login berhasil
  if (/^[a-f0-9]{64}$/i.test(storedHash)) {
    const shaHex = crypto.createHash('sha256').update(plainPassword, 'utf8').digest('hex');
    const a = Buffer.from(shaHex, 'hex');
    const b = Buffer.from(storedHash.toLowerCase(), 'hex');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return { valid: true, needsRehash: true };
    }
  }

  return { valid: false, needsRehash: false };
}

// ==================== SIGNED HTTP-ONLY SESSION COOKIE ====================

interface SessionPayload {
  nip: string;
  exp: number;
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed?.nip || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function isSecureRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return proto.includes('https');
}

export function setSessionCookie(req: Request, res: Response, nip: string) {
  const token = signSessionToken({
    nip,
    exp: Date.now() + SESSION_MAX_AGE_SEC * 1000,
  });
  const secure = isSecureRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${SESSION_MAX_AGE_SEC}`,
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response) {
  const secure = isSecureRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function toSessionUser(record: StoredRecord): SessionUser {
  const nip = String(record.nip || '').trim();
  const rawRole =
    String(record.role || '') ||
    (nip.toLowerCase() === 'wisnu' ? 'Petugas Administrasi' : 'Staf Unit');
  const normalizedRole = rawRole === 'Super Admin' ? 'Petugas Administrasi' : rawRole;
  return {
    uid: String(record.id || `pegawai-${nip}`),
    nip,
    nama: String(record.nama || 'Pegawai SMK Telkom'),
    unit: String(record.unit || 'Umum/UM'),
    email: String(record.email || ''),
    role: normalizedRole,
    jabatan: String(record.jabatan || ''),
    isAdmin: true,
    mode: 'server',
  };
}

export function hasValidSessionCookie(req: Request): boolean {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return false;
  return Boolean(verifySessionToken(rawToken));
}

export function resolveSessionUser(req: Request): SessionUser | null {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const payload = verifySessionToken(rawToken);
  if (!payload) return null;

  const pegawaiList = getCollection('pegawai', { includeSecrets: true });
  const matched = pegawaiList.find(
    (p) => String(p.nip || '').trim().toLowerCase() === payload.nip.toLowerCase()
  );
  if (!matched || matched.aktif === false) return null;
  return toSessionUser(matched);
}

// ==================== CSRF & RATE LIMIT MIDDLEWARE ====================

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export function checkLoginRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 25) return false;
  entry.count += 1;
  return true;
}

export function resetLoginRateLimit(key: string) {
  loginAttempts.delete(key);
}

export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }

  const xrw = String(req.headers['x-requested-with'] || '');
  if (xrw !== 'XMLHttpRequest') {
    res.status(403).json({ error: 'Permintaan ditolak (header verifikasi CSRF tidak valid).' });
    return;
  }

  const origin = String(req.headers.origin || '').trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        res.status(403).json({ error: 'Origin permintaan tidak sesuai.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Origin permintaan tidak valid.' });
      return;
    }
  }

  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!hasValidSessionCookie(req)) {
    res.status(401).json({ error: 'Sesi login telah berakhir. Silakan masuk kembali.' });
    return;
  }
  syncCollectionsFromCloud(['pegawai'], { maxAgeMs: 45000 })
    .catch((err) => console.warn('Sync pegawai pada requireAuth gagal:', err))
    .finally(() => {
      try {
        const sessionUser = resolveSessionUser(req);
        if (!sessionUser) {
          res.status(401).json({ error: 'Sesi login telah berakhir. Silakan masuk kembali.' });
          return;
        }
        req.user = sessionUser;
        next();
      } catch (err) {
        next(err);
      }
    });
}

// ==================== SERVER-SIDE RBAC HELPERS ====================

export function isServerCrudAdmin(user: SessionUser): boolean {
  return isAuthorizedCrudAdmin(user);
}

export function isServerKepsek(user: SessionUser): boolean {
  return user.role === 'Kepala Sekolah';
}

export function isServerWakaOrKepalaTu(user: SessionUser): boolean {
  return isWakaAccount(user) || isKepalaTuAccount(user);
}

export function isServerPustakawan(user: SessionUser): boolean {
  return isPustakawanAccount(user);
}

export function authenticateNipCredentials(
  nipInput: string,
  passwordInput: string
):
  | { success: true; user: SessionUser; rehashed?: boolean }
  | { success: false; message: string; status: number } {
  const cleanNip = String(nipInput || '').trim();
  const cleanPassword = String(passwordInput || '').trim();
  if (!cleanNip || !cleanPassword) {
    return {
      success: false,
      status: 400,
      message: 'NIP / Username dan Password wajib diisi.',
    };
  }

  const pegawaiList = getCollection('pegawai', { includeSecrets: true });
  const normalizedNip = cleanNip.toLowerCase();
  const idx = pegawaiList.findIndex(
    (p) => String(p.nip || '').trim().toLowerCase() === normalizedNip
  );

  if (idx === -1) {
    return {
      success: false,
      status: 401,
      message: 'NIP / Username atau Password tidak sesuai. Gunakan akun resmi yang terdaftar.',
    };
  }

  const matched = pegawaiList[idx];
  const storedHash = String(matched.passwordHash || '');
  const { valid, needsRehash } = verifyPassword(cleanPassword, storedHash);

  if (!valid) {
    return {
      success: false,
      status: 401,
      message: 'NIP / Username atau Password tidak sesuai. Gunakan akun resmi yang terdaftar.',
    };
  }

  if (matched.aktif === false) {
    return {
      success: false,
      status: 403,
      message: 'Akun ini sedang dinonaktifkan. Hubungi Petugas Administrasi Tata Usaha.',
    };
  }

  // Upgrade otomatis SHA-256 lama -> scrypt dengan salt unik
  if (needsRehash) {
    const upgraded = pegawaiList.map((item, i) =>
      i === idx
        ? {
            ...item,
            passwordHash: hashPasswordScrypt(cleanPassword),
            password: '',
            updated_at: new Date().toISOString(),
          }
        : item
    );
    setCollection('pegawai', upgraded, { broadcast: false });
  }

  return { success: true, user: toSessionUser(stripSecretFields(matched)), rehashed: needsRehash };
}
