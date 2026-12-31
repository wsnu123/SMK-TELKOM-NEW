/**
 * Klien API Terpusat — Autentikasi NIP Server-Side, Sinkronisasi Data Lintas Perangkat (REST + SSE),
 * Portal Layanan Tamu Publik, dan Penyimpanan Berkas Lampiran Asli (/api/uploads).
 */

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'XMLHttpRequest',
};

async function parseJsonResponse(res) {
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message =
      data?.error ||
      data?.message ||
      `Permintaan gagal (HTTP ${res.status}).`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

// ==================== AUTENTIKASI SERVER-SIDE ====================

export async function fetchCurrentSession() {
  const res = await fetch('/api/auth/me', {
    method: 'GET',
    cache: 'no-store',
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  return parseJsonResponse(res);
}

export async function loginWithServerNip(nip, password) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify({ nip, password }),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    return {
      success: false,
      message: data?.message || data?.error || 'Gagal masuk ke sistem.',
    };
  }
  return { success: true, user: data?.user || null };
}

export async function logoutServerSession() {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
  });
}

export async function changeServerPassword(currentPassword, newPassword) {
  const res = await fetch('/api/auth/change-password', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    return {
      success: false,
      message: data?.message || data?.error || 'Gagal memperbarui kata sandi.',
    };
  }
  return {
    success: true,
    message: data?.message || 'Kata sandi berhasil diperbarui.',
  };
}

// ==================== SINKRONISASI DATA LINTAS PERANGKAT ====================

export async function bootstrapServerData({ scope = 'all', fresh = false } = {}) {
  const params = new URLSearchParams();
  if (scope && scope !== 'all') params.set('scope', scope);
  if (fresh) params.set('fresh', '1');
  const qs = params.toString();
  const res = await fetch(`/api/data/bootstrap${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  return parseJsonResponse(res);
}

export async function fetchCollection(collectionName) {
  const res = await fetch(`/api/data/${encodeURIComponent(collectionName)}`, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  const data = await parseJsonResponse(res);
  return Array.isArray(data?.items) ? data.items : [];
}

export async function createCollectionItem(collectionName, payload) {
  const res = await fetch(`/api/data/${encodeURIComponent(collectionName)}`, {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse(res);
  return data?.item || null;
}

export async function updateCollectionItem(collectionName, id, payload) {
  const res = await fetch(
    `/api/data/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify(payload),
    }
  );
  const data = await parseJsonResponse(res);
  return data?.item || null;
}

export async function deleteCollectionItem(collectionName, id) {
  const res = await fetch(
    `/api/data/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      credentials: 'include',
      headers: JSON_HEADERS,
    }
  );
  if (res.status === 404) {
    return { success: true, id, alreadyDeleted: true };
  }
  return parseJsonResponse(res);
}

export async function replaceCollectionItems(collectionName, items) {
  const res = await fetch(`/api/data/${encodeURIComponent(collectionName)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify({ items }),
  });
  const data = await parseJsonResponse(res);
  return Array.isArray(data?.items) ? data.items : items;
}

export async function bulkUpsertSyaratKelulusan(items, scope = 'all') {
  const res = await fetch('/api/data/syarat_kelulusan/bulk', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify({ items, scope }),
  });
  return parseJsonResponse(res);
}

export async function extractTagihanFromMedia({ dataBase64, mimeType, scope = 'perpustakaan' }) {
  const res = await fetch('/api/data/syarat_kelulusan/extract', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify({ dataBase64, mimeType, scope }),
  });
  return parseJsonResponse(res);
}

export function subscribeServerSyncEvents(onSyncEvent) {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {};
  }
  // Hanya aktifkan long-lived SSE di server lokal agar tidak menahan slot serverless di produksi
  const host = String(window.location?.hostname || '').toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (!isLocalHost) {
    return () => {};
  }
  const source = new EventSource('/api/events', { withCredentials: true });
  const handler = (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload?.collection) {
        onSyncEvent(payload);
      }
    } catch {
      // Abaikan payload event yang tidak valid
    }
  };
  source.addEventListener('sync', handler);
  return () => {
    source.removeEventListener('sync', handler);
    source.close();
  };
}

// ==================== PORTAL LAYANAN TAMU PUBLIK ====================

export async function fetchPublicSchedule() {
  const res = await fetch('/api/public/schedule', {
    method: 'GET',
    cache: 'no-store',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  const data = await parseJsonResponse(res);
  return Array.isArray(data?.items) ? data.items : [];
}

export async function submitPublicTicket(payload) {
  const res = await fetch('/api/public/tickets', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse(res);
  return data?.item || null;
}

export async function trackPublicTicketStatus(kodeTiket) {
  const res = await fetch(`/api/public/status?q=${encodeURIComponent(kodeTiket)}`, {
    method: 'GET',
    cache: 'no-store',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  if (res.status === 404) return null;
  const data = await parseJsonResponse(res);
  return data?.item || null;
}

export async function fetchKelulusanDirectory() {
  const res = await fetch('/api/public/kelulusan/directory', {
    method: 'GET',
    cache: 'no-store',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  const data = await parseJsonResponse(res);
  return Array.isArray(data?.items) ? data.items : [];
}

export async function loginKelulusanSiswa({ nama, nisn }) {
  const res = await fetch('/api/public/kelulusan/login', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ nama, nisn }),
  });
  return parseJsonResponse(res);
}

export async function submitKelulusanKonfirmasi(payload) {
  const res = await fetch('/api/public/kelulusan/submit', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

// ==================== MONITOR KAPASITAS STORAGE DATABASE ====================

export async function fetchStorageUsageStats() {
  const res = await fetch('/api/data/storage-stats', {
    method: 'GET',
    cache: 'no-store',
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  return parseJsonResponse(res);
}

// ==================== UPLOAD BERKAS ASLI KE SERVER (/api/uploads) ====================

export const MAX_SERVER_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB (lokal)
const MAX_VERCEL_BODY_BYTES = 4.2 * 1024 * 1024; // Batas aman body Vercel Serverless (4.5 MB)
const COMPRESSIBLE_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

function renderImageToJpegBlob(imgSource, maxDim, quality) {
  return new Promise((resolve, reject) => {
    try {
      const srcW = imgSource.naturalWidth || imgSource.width || 0;
      const srcH = imgSource.naturalHeight || imgSource.height || 0;
      if (!srcW || !srcH) {
        reject(new Error('Dimensi gambar tidak valid'));
        return;
      }
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      const dstW = Math.max(1, Math.round(srcW * scale));
      const dstH = Math.max(1, Math.round(srcH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = dstW;
      canvas.height = dstH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas 2D tidak tersedia'));
        return;
      }
      // Latar putih bersih agar PNG transparan tidak berubah jadi hitam saat dikonversi ke JPEG
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, dstW, dstH);
      ctx.drawImage(imgSource, 0, 0, dstW, dstH);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Gagal mengompres gambar'));
        },
        'image/jpeg',
        quality
      );
    } catch (err) {
      reject(err);
    }
  });
}

async function compressImageFileForUpload(file) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return file;
  const mime = String(file?.type || '').toLowerCase();
  if (!COMPRESSIBLE_IMAGE_TYPES.has(mime)) return file;
  // Gambar kecil (< 220 KB) sudah sangat hemat, tidak perlu diubah
  if (file.size <= 220 * 1024) return file;

  let objectUrl = '';
  try {
    let imgSource = null;
    if (typeof createImageBitmap === 'function') {
      imgSource = await createImageBitmap(file);
    } else {
      objectUrl = URL.createObjectURL(file);
      imgSource = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Gagal memuat gambar'));
        img.src = objectUrl;
      });
    }

    let compressed = await renderImageToJpegBlob(imgSource, 1600, 0.8);
    if (compressed.size > 1.2 * 1024 * 1024) {
      compressed = await renderImageToJpegBlob(imgSource, 1280, 0.68);
    }
    if (typeof imgSource?.close === 'function') {
      imgSource.close();
    }

    if (compressed && compressed.size > 0 && compressed.size < file.size * 0.92) {
      const baseName = String(file.name || 'lampiran').replace(/\.(png|webp|jpe?g)$/i, '');
      return new File([compressed], `${baseName}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now(),
      });
    }
    return file;
  } catch {
    return file;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadAttachmentFile(file) {
  if (!file) {
    throw new Error('Berkas belum dipilih.');
  }
  if (file.size > MAX_SERVER_UPLOAD_BYTES) {
    throw new Error('Ukuran berkas maksimal 10 MB.');
  }

  // Otomatis kompres foto/gambar besar (4-8 MB -> ~150-350 KB tajam) agar hemat kuota database & anti error 413
  const preparedFile = await compressImageFileForUpload(file);

  const host = typeof window !== 'undefined' ? String(window.location?.hostname || '').toLowerCase() : '';
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (!isLocalHost && preparedFile.size > MAX_VERCEL_BODY_BYTES) {
    throw new Error(
      'Ukuran berkas melebihi batas 4 MB di server cloud. Mohon perkecil/kompres PDF atau file terlebih dahulu.'
    );
  }

  const res = await fetch('/api/uploads', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': preparedFile.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(preparedFile.name || 'lampiran'),
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: preparedFile,
  });

  return parseJsonResponse(res);
}
