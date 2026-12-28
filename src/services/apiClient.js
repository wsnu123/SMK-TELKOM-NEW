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

// ==================== UPLOAD BERKAS ASLI KE SERVER (/api/uploads) ====================

export const MAX_SERVER_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export async function uploadAttachmentFile(file) {
  if (!file) {
    throw new Error('Berkas belum dipilih.');
  }
  if (file.size > MAX_SERVER_UPLOAD_BYTES) {
    throw new Error('Ukuran berkas maksimal 10 MB.');
  }

  const res = await fetch('/api/uploads', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name || 'lampiran'),
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: file,
  });

  return parseJsonResponse(res);
}
