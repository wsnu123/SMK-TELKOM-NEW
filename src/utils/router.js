/**
 * Utilitas Routing URL Nyata berbasis History API (pushState / replaceState / popstate).
 * Menjaga tombol Back/Forward browser serta Refresh halaman agar tetap berada di modul yang sama.
 */

export const DASHBOARD_VIEW_TO_SLUG = {
  dashboard: 'ringkasan',
  'meja-kepsek': 'meja-kepsek',
  'pengajuan-surat': 'pengajuan-surat',
  'pengantar-lomba': 'pengantar-lomba',
  'dispen-siswa': 'dispen-siswa',
  'sertifikat-guru-tpa': 'sertifikat',
  'disposisi-unit': 'disposisi-unit',
  'agenda-masuk': 'surat-masuk',
  'agenda-keluar': 'surat-keluar',
  disposisi: 'disposisi',
  'permintaan-surat': 'permintaan-surat',
  'permohonan-tamu': 'layanan-tamu',
  'kelola-tagihan': 'kelola-tagihan',
  'perjanjian-kerja': 'perjanjian-kerja',
  'tagihan-perpustakaan': 'tagihan-perpustakaan',
  rekapitulasi: 'rekapitulasi',
  'data-siswa': 'data-siswa',
  'data-guru': 'data-guru',
  'kelola-admin': 'kelola-admin',
};

const SLUG_TO_DASHBOARD_VIEW = Object.fromEntries(
  Object.entries(DASHBOARD_VIEW_TO_SLUG).map(([view, slug]) => [slug, view])
);

/**
 * @param {string} [pathname='/']
 * @returns {{ page: string, dashboardView: string | null }}
 */
export function parseLocationPath(pathname = '/') {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/';

  if (clean === '/login') {
    return { page: 'login', dashboardView: null };
  }

  if (clean === '/layanan-tamu' || clean === '/public') {
    return { page: 'public', dashboardView: null };
  }

  if (clean === '/dashboard') {
    return { page: 'dashboard', dashboardView: null };
  }

  if (clean.startsWith('/dashboard/')) {
    const slug = clean.slice('/dashboard/'.length).split('/')[0].toLowerCase();
    const mappedView = SLUG_TO_DASHBOARD_VIEW[slug] || null;
    return { page: 'dashboard', dashboardView: mappedView };
  }

  return { page: 'lobby', dashboardView: null };
}

/**
 * @param {string} page
 * @param {string | null} [dashboardView=null]
 * @returns {string}
 */
export function buildPageUrl(page, dashboardView = null) {
  if (page === 'login') return '/login';
  if (page === 'public') return '/layanan-tamu';
  if (page === 'dashboard') {
    if (dashboardView && DASHBOARD_VIEW_TO_SLUG[dashboardView]) {
      return `/dashboard/${DASHBOARD_VIEW_TO_SLUG[dashboardView]}`;
    }
    return '/dashboard';
  }
  return '/';
}

export function navigateToUrl(url, { replace = false } = {}) {
  if (typeof window === 'undefined') return;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === url) return;
  if (replace) {
    window.history.replaceState({}, '', url);
  } else {
    window.history.pushState({}, '', url);
  }
}
