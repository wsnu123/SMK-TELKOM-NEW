import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import type { Request, Response } from 'express';
import { get as blobGet, put as blobPut } from '@vercel/blob';
import {
  DATA_DIR,
  isCloudBlobEnabled,
  isPostgresEnabled,
  readUploadFromPostgres,
  saveUploadToPostgres,
} from './store.js';

export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_MAP: Record<string, { ext: string; canonicalMime: string }> = {
  'application/pdf': { ext: 'pdf', canonicalMime: 'application/pdf' },
  'image/jpeg': { ext: 'jpg', canonicalMime: 'image/jpeg' },
  'image/jpg': { ext: 'jpg', canonicalMime: 'image/jpeg' },
  'image/png': { ext: 'png', canonicalMime: 'image/png' },
  'image/webp': { ext: 'webp', canonicalMime: 'image/webp' },
  'application/msword': { ext: 'doc', canonicalMime: 'application/msword' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    ext: 'docx',
    canonicalMime:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  'application/vnd.ms-excel': { ext: 'xls', canonicalMime: 'application/vnd.ms-excel' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
    ext: 'xlsx',
    canonicalMime:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  'text/csv': { ext: 'csv', canonicalMime: 'text/csv' },
  'application/csv': { ext: 'csv', canonicalMime: 'text/csv' },
  'text/tab-separated-values': { ext: 'tsv', canonicalMime: 'text/tab-separated-values' },
  'text/plain': { ext: 'txt', canonicalMime: 'text/plain' },
};

const EXT_TO_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  txt: 'text/plain',
};

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true, mode: 0o700 });
  }
}

function getUploadBlobKey(filename: string): string {
  return `smktel-uploads/${filename}`;
}

function matchesMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 4) return false;
  switch (ext) {
    case 'pdf':
      return buf.subarray(0, 4).toString('ascii') === '%PDF';
    case 'png':
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    case 'jpg':
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case 'webp':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'doc':
    case 'xls':
      return buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
    case 'docx':
    case 'xlsx':
      return buf[0] === 0x50 && buf[1] === 0x4b;
    case 'csv':
    case 'tsv':
    case 'txt': {
      // Pastikan file teks tidak berisi null byte biner (mencegah penyamaran executable)
      const checkLen = Math.min(buf.length, 4096);
      for (let i = 0; i < checkLen; i += 1) {
        if (buf[i] === 0x00) return false;
      }
      return true;
    }
    default:
      return false;
  }
}

function sanitizeOriginalFilename(rawName: string): string {
  const base = path.basename(rawName || 'lampiran');
  const cleaned = base.replace(/[^\w.\-\s()]/g, '_').trim();
  return (cleaned || 'lampiran').slice(0, 175);
}

const uploadRateMap = new Map<string, { count: number; resetAt: number }>();

function checkUploadRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = uploadRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    uploadRateMap.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 60) return false;
  entry.count += 1;
  return true;
}

export async function handleFileUpload(req: Request, res: Response) {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkUploadRateLimit(clientIp)) {
    res.status(429).json({ error: 'Terlalu banyak unggahan dalam waktu singkat. Coba lagi nanti.' });
    return;
  }

  const body = req.body;
  if (!Buffer.isBuffer(body) || body.length === 0) {
    res.status(400).json({ error: 'Berkas kosong atau tidak valid.' });
    return;
  }

  if (body.length > MAX_UPLOAD_SIZE_BYTES) {
    res.status(413).json({ error: 'Ukuran berkas melebihi batas maksimal 10 MB.' });
    return;
  }

  let originalName = 'lampiran';
  const rawHeaderName = String(req.headers['x-file-name'] || '').trim();
  if (rawHeaderName) {
    try {
      originalName = sanitizeOriginalFilename(decodeURIComponent(rawHeaderName));
    } catch {
      originalName = sanitizeOriginalFilename(rawHeaderName);
    }
  }

  const rawContentType = String(req.headers['content-type'] || '')
    .split(';')[0]
    .trim()
    .toLowerCase();

  let fileSpec = ALLOWED_MIME_MAP[rawContentType];
  if (!fileSpec) {
    const extFromName = path.extname(originalName).replace('.', '').toLowerCase();
    const mappedMime = EXT_TO_MIME[extFromName];
    if (mappedMime) {
      fileSpec = ALLOWED_MIME_MAP[mappedMime];
    }
  }

  if (!fileSpec) {
    res.status(400).json({
      error:
        'Format berkas tidak didukung. Gunakan PNG, JPG, WEBP, PDF, DOC, DOCX, XLS, XLSX, CSV, TSV, atau TXT.',
    });
    return;
  }

  if (!matchesMagicBytes(body, fileSpec.ext)) {
    res.status(400).json({
      error: 'Isi berkas tidak sesuai dengan format file yang diizinkan.',
    });
    return;
  }

  const storedFilename = `${crypto.randomUUID()}.${fileSpec.ext}`;

  try {
    if (isPostgresEnabled()) {
      await saveUploadToPostgres(storedFilename, fileSpec.canonicalMime, body);
    } else if (isCloudBlobEnabled()) {
      try {
        await blobPut(getUploadBlobKey(storedFilename), body, {
          access: 'private',
          addRandomSuffix: false,
          contentType: fileSpec.canonicalMime,
        });
      } catch (blobErr) {
        const msg = String((blobErr as { message?: string })?.message || blobErr || '');
        if (!/BlobStoreSuspendedError|suspended|limits-exceeded|403\s*Forbidden/i.test(msg)) {
          throw blobErr;
        }
        if (process.env.VERCEL) {
          res.status(503).json({
            error:
              'Penyimpanan lampiran Vercel Blob terkena limit kuota gratis (suspended). Hubungkan database Neon Postgres di Vercel Storage.',
          });
          return;
        }
        ensureUploadsDir();
        const targetPath = path.resolve(UPLOADS_DIR, storedFilename);
        fs.writeFileSync(targetPath, body, { mode: 0o600 });
      }
    } else {
      if (process.env.VERCEL) {
        res.status(503).json({
          error:
            'Penyimpanan lampiran permanen belum dikonfigurasi di Vercel. Hubungkan Neon Postgres atau Vercel Blob di Vercel Storage.',
        });
        return;
      }
      ensureUploadsDir();
      const targetPath = path.resolve(UPLOADS_DIR, storedFilename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Path penyimpanan tidak valid.' });
        return;
      }
      fs.writeFileSync(targetPath, body, { mode: 0o600 });
    }
  } catch (err) {
    console.error('Gagal menyimpan lampiran:', err);
    res.status(500).json({ error: 'Gagal menyimpan berkas lampiran ke penyimpanan server.' });
    return;
  }

  res.status(201).json({
    url: `/api/uploads/${storedFilename}`,
    name: originalName,
    type: fileSpec.canonicalMime,
    size: body.length,
  });
}

export async function handleServeUpload(req: Request, res: Response) {
  const filename = String(req.params.filename || '').trim();
  if (!/^[0-9a-f-]{36}\.(pdf|jpg|png|webp|doc|docx|xls|xlsx|csv|tsv|txt)$/i.test(filename)) {
    res.status(400).json({ error: 'Nama berkas tidak valid.' });
    return;
  }

  const ext = path.extname(filename).replace('.', '').toLowerCase();
  const mime = EXT_TO_MIME[ext] || 'application/octet-stream';

  const setCommonHeaders = () => {
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    if (ext === 'doc' || ext === 'docx' || ext === 'xls' || ext === 'xlsx' || ext === 'csv' || ext === 'tsv') {
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    } else {
      res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    }
  };

  if (isPostgresEnabled()) {
    try {
      const pgFile = await readUploadFromPostgres(filename);
      if (pgFile) {
        setCommonHeaders();
        res.setHeader('Content-Type', pgFile.mime || mime);
        res.send(pgFile.body);
        return;
      }
    } catch (err) {
      console.error('Gagal membaca lampiran dari Postgres:', err);
    }
  }

  if (isCloudBlobEnabled()) {
    try {
      const result = await blobGet(getUploadBlobKey(filename), { access: 'private' });
      if (result && result.statusCode === 200 && result.stream) {
        setCommonHeaders();
        const nodeStream = Readable.fromWeb(
          result.stream as unknown as import('stream/web').ReadableStream
        );
        nodeStream.on('error', () => {
          if (!res.headersSent) {
            res.status(500).end();
          }
        });
        nodeStream.pipe(res);
        return;
      }
    } catch (err) {
      console.warn('Gagal membaca lampiran dari Blob (cek fallback lokal):', err);
    }
  }

  const resolvedPath = path.resolve(UPLOADS_DIR, filename);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(403).json({ error: 'Akses ditolak.' });
    return;
  }

  if (!fs.existsSync(resolvedPath)) {
    res.status(404).json({ error: 'Berkas tidak ditemukan.' });
    return;
  }

  setCommonHeaders();
  fs.createReadStream(resolvedPath).pipe(res);
}
