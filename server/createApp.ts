import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'path';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { createApiRouter, createUploadRouter } from './apiRoutes.js';
import { csrfProtection } from './auth.js';
import { DATA_DIR } from './store.js';

const SYSTEM_INSTRUCTION = `Anda adalah Asisten Virtual AI resmi SMK Telkom Purwokerto (Stematel AI) untuk Sistem Administrasi Persuratan dan informasi sekolah.
Jawablah selalu dalam Bahasa Indonesia yang sopan, ringkas, jelas, dan langsung membantu (hindari basa-basi panjang).

Pengetahuan utama Anda:
1. Portal Administrasi Persuratan SMK Telkom Purwokerto:
   - Layanan Persuratan terdiri dari 5 modul: Agenda Masuk (Aktif, mencatat Asal Surat), Agenda Keluar (Aktif, mencatat Ditujukan Kepada), Disposisi (Segera), Arsip Dokumen (Segera), dan Data Pegawai (Segera).
   - Format Nomor Surat Keluar otomatis: SMKTEL.{NoUrut}/{KodeUnit}/DOY/{Klasifikasi}/{Bulan}/{Tahun}, contoh: SMKTEL.001/SIS/DOY/KS.00/12/2026.
   - Format Nomor Agenda Masuk otomatis: AM.{NoUrut}/{KodeUnit}/SMKTEL/{Bulan}/{Tahun}.
   - 7 Unit Pengirim resmi: Kesiswaan/SIS (KS.00), Kurikulum/KUR (KR.00), Humas/HUM (HM.00), Sarpras/SAR (SR.00), Logistik/LOG (LG.00), Umum/UM (UM.00), dan SDM/SDM (SD.00).
   - Anda dapat membantu staf Tata Usaha menyusun draf perihal surat, kalimat surat dinas formal, surat dispensasi lomba/tugas, undangan rapat, dan permohonan kunjungan industri.
2. Profil SMK Telkom Purwokerto:
   - Sekolah vokasi bidang Teknologi Informasi dan Komunikasi di bawah naungan Yayasan Pendidikan Telkom (YPT) / Telkom Schools sejak 1993.
   - Akreditasi A (BAN-SMK), 1.030+ siswa aktif, 57+ guru profesional, 59+ prestasi 2025, 45+ ruang kelas & laboratorium berstandar industri.
   - Alamat: Jl. D.I. Panjaitan No. 128, Karangreja, Purwokerto Kidul, Kec. Purwokerto Selatan, Kab. Banyumas, Jawa Tengah 53147.
   - Kontak: email info@smktelkom-pwt.sch.id, telepon (0281) 632138, website smktelkom-pwt.sch.id, Instagram & TikTok @stematelpwt.`;

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedTtsAi: GoogleGenAI | null = null;
function getTtsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedTtsAi) {
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

const TTS_CACHE_DIR = path.resolve(DATA_DIR, 'tts-cache');
const TTS_MEMORY_CACHE_MAX = 60;
const ttsMemoryCache = new Map<string, { audioBase64: string; mimeType: string }>();

const aiRateBuckets = new Map<string, { count: number; resetAt: number }>();
function aiRateLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const bucket = aiRateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    if (aiRateBuckets.size > 500) {
      for (const [k, v] of aiRateBuckets) {
        if (now > v.resetAt) aiRateBuckets.delete(k);
      }
    }
    aiRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  bucket.count += 1;
  if (bucket.count > 30) {
    res.status(429).json({ error: 'Terlalu banyak permintaan ke asisten AI. Silakan coba lagi 1 menit lagi.' });
    return;
  }
  next();
}

function getCachedTts(cacheKey: string): { audioBase64: string; mimeType: string } | null {
  const mem = ttsMemoryCache.get(cacheKey);
  if (mem) return mem;
  const filePath = path.resolve(TTS_CACHE_DIR, `${cacheKey}.wav`);
  if (!filePath.startsWith(TTS_CACHE_DIR + path.sep)) return null;
  if (fs.existsSync(filePath)) {
    const audioBase64 = fs.readFileSync(filePath).toString('base64');
    const entry = { audioBase64, mimeType: 'audio/wav' };
    if (ttsMemoryCache.size >= TTS_MEMORY_CACHE_MAX) {
      const oldestKey = ttsMemoryCache.keys().next().value;
      if (oldestKey) ttsMemoryCache.delete(oldestKey);
    }
    ttsMemoryCache.set(cacheKey, entry);
    return entry;
  }
  return null;
}

function saveCachedTts(cacheKey: string, audioBase64: string, mimeType: string) {
  if (ttsMemoryCache.size >= TTS_MEMORY_CACHE_MAX) {
    const oldestKey = ttsMemoryCache.keys().next().value;
    if (oldestKey) ttsMemoryCache.delete(oldestKey);
  }
  ttsMemoryCache.set(cacheKey, { audioBase64, mimeType });
  if (!/wav/i.test(mimeType)) return;
  try {
    if (!fs.existsSync(TTS_CACHE_DIR)) {
      fs.mkdirSync(TTS_CACHE_DIR, { recursive: true, mode: 0o700 });
    }
    const filePath = path.resolve(TTS_CACHE_DIR, `${cacheKey}.wav`);
    if (filePath.startsWith(TTS_CACHE_DIR + path.sep)) {
      fs.writeFileSync(filePath, Buffer.from(audioBase64, 'base64'), { mode: 0o600 });
    }
  } catch {
    // Abaikan jika gagal menulis cache disk
  }
}

export function createApiApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Upload berkas asli ke penyimpanan server (sebelum express.json)
  app.use('/api/uploads', createUploadRouter());

  app.use(express.json({ limit: '16mb' }));

  // Auth NIP server-side, sinkronisasi data lintas perangkat (REST + SSE), dan API Portal Tamu
  app.use('/api', createApiRouter());

  app.post('/api/ai/chat', csrfProtection, aiRateLimiter, async (req, res) => {
    try {
      const { message, history } = req.body ?? {};
      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
      }

      const ai = createGeminiClient();
      if (!ai) {
        return res.status(500).json({
          error:
            'Kunci API Gemini belum tersedia di server. Silakan periksa panel Settings > Secrets.',
        });
      }

      const safeHistory = Array.isArray(history)
        ? history
            .slice(-10)
            .filter(
              (item) =>
                item &&
                (item.role === 'user' || item.role === 'model') &&
                typeof item.text === 'string' &&
                item.text.trim()
            )
            .map((item) => ({
              role: item.role,
              parts: [{ text: item.text.slice(0, 2000) }],
            }))
        : [];

      const contents = [
        ...safeHistory,
        { role: 'user', parts: [{ text: message.trim().slice(0, 2000) }] },
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        return res.status(502).json({
          error: 'Asisten AI tidak mengembalikan jawaban. Silakan coba lagi.',
        });
      }

      return res.json({ reply });
    } catch (error) {
      const errMessage = error instanceof Error ? error.message : String(error);
      console.error('Gemini API error:', errMessage);

      if (errMessage.includes('403') || errMessage.includes('API_KEY_INVALID')) {
        return res.status(403).json({
          error:
            'Kunci API Gemini tidak valid atau ditolak. Periksa kembali kunci di panel Settings > Secrets.',
        });
      }
      if (errMessage.includes('429') || errMessage.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          error: 'Batas permintaan AI sementara tercapai. Silakan coba beberapa saat lagi.',
        });
      }
      return res.status(500).json({
        error: 'Gagal menghubungi layanan Asisten AI. Silakan coba kembali.',
      });
    }
  });

  app.post('/api/ai/tts', csrfProtection, aiRateLimiter, async (req, res) => {
    try {
      const { text } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Teks narasi tidak boleh kosong.' });
      }

      const cleanText = text.trim().slice(0, 1200);
      const voiceName = 'Zephyr';
      const stylePrompt =
        'Suara wanita Indonesia yang sangat lembut, tenang, hangat, ramah, natural, mengalir halus tanpa terputus-putus, artikulasi jelas seperti pemandu profesional';
      const cacheKey = crypto
        .createHash('sha256')
        .update(`v2|${voiceName}|${stylePrompt}|${cleanText}`)
        .digest('hex')
        .slice(0, 32);

      const cached = getCachedTts(cacheKey);
      if (cached) {
        return res.json({
          available: true,
          audioBase64: cached.audioBase64,
          mimeType: cached.mimeType,
          cached: true,
        });
      }

      const ttsAi = getTtsClient();
      if (!ttsAi) {
        return res.json({
          available: false,
          audioBase64: null,
          reason: 'Browser speech fallback active',
        });
      }

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: stylePrompt,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const part = response.candidates?.[0]?.content?.parts?.[0];
      const audioBase64 = part?.inlineData?.data;
      if (!audioBase64) {
        return res.json({ available: false, audioBase64: null });
      }

      const mimeType = part?.inlineData?.mimeType || 'audio/wav';
      saveCachedTts(cacheKey, audioBase64, mimeType);

      return res.json({
        available: true,
        audioBase64,
        mimeType,
      });
    } catch (error) {
      const errMessage = error instanceof Error ? error.message : String(error);
      console.error('Gemini TTS error:', errMessage);
      return res.json({
        available: false,
        audioBase64: null,
        reason: 'Browser speech fallback active',
      });
    }
  });

  // JSON error handler so malformed JSON (400) or oversized uploads (413) return JSON instead of Express HTML
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const errObj = err as { status?: number; statusCode?: number; type?: string; message?: string };
    const status = errObj?.status || errObj?.statusCode || 500;
    if (errObj?.type === 'entity.too.large' || status === 413) {
      res.status(413).json({ error: 'Ukuran berkas atau payload melebihi batas maksimum server.' });
      return;
    }
    if (errObj?.type === 'entity.parse.failed' || status === 400) {
      res.status(400).json({ error: 'Format data JSON tidak valid.' });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error: errObj?.message || 'Terjadi kesalahan internal pada server.',
    });
  });

  return app;
}
