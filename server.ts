import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

// Dedicated module-scope TTS client using v1beta (required for speechConfig/speechMetadata on @google/genai >= 3.0)
const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ai/chat', async (req, res) => {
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

  app.post('/api/ai/tts', async (req, res) => {
    try {
      const { text } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Teks narasi tidak boleh kosong.' });
      }

      if (!ttsAi) {
        return res.json({
          available: false,
          audioBase64: null,
          reason: 'Browser speech fallback active',
        });
      }

      const cleanText = text.trim().slice(0, 1200);
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style:
                    'Suara wanita Indonesia yang lembut, ramah, hangat, pelan, dan sangat jelas seperti pemandu layanan masyarakat',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const part = response.candidates?.[0]?.content?.parts?.[0];
      const audioBase64 = part?.inlineData?.data;
      if (!audioBase64) {
        return res.json({ available: false, audioBase64: null });
      }

      return res.json({
        available: true,
        audioBase64,
        mimeType: part?.inlineData?.mimeType || 'audio/wav',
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

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server berjalan pada http://localhost:${PORT}`);
  });
}

startServer();
