import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  buildPageUrl,
  navigateToUrl,
  parseLocationPath,
} from './utils/router';

const loadLobby = () => import('./pages/Lobby');
const loadLogin = () => import('./pages/Login');
const loadDashboard = () => import('./pages/Dashboard');
const loadPublicPortal = () => import('./pages/PublicPortal');

const Lobby = lazy(loadLobby);
const Login = lazy(loadLogin);
const Dashboard = lazy(loadDashboard);
const PublicPortal = lazy(loadPublicPortal);

function PageFallback() {
  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3.5 text-zinc-600">
      <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center shadow-xs">
        <Loader2 className="w-6 h-6 animate-spin text-[#CD0B20]" aria-hidden="true" />
      </div>
      <p className="text-xs font-semibold tracking-wide text-zinc-500">Memuat halaman...</p>
    </div>
  );
}

function AppShell() {
  const { user, authReady } = useAuth();
  const isAuthorizedAdmin = Boolean((user as { isAdmin?: boolean } | null)?.isAdmin);

  const [locationState, setLocationState] = useState(() =>
    parseLocationPath(
      typeof window !== 'undefined' ? window.location.pathname : '/',
      typeof window !== 'undefined' ? window.location.search : ''
    )
  );

  // Sinkronkan tombol Back / Forward browser dengan state aplikasi
  useEffect(() => {
    const handlePopState = () => {
      setLocationState(parseLocationPath(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback(
    (
      page: string,
      dashboardView: string | null = null,
      options?: { replace?: boolean; publicTab?: string | null }
    ) => {
      const publicTab = options?.publicTab ?? null;
      const targetUrl = buildPageUrl(page, dashboardView, publicTab);
      navigateToUrl(targetUrl, options);
      setLocationState({ page, dashboardView, publicTab });
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    },
    []
  );

  const handleDashboardViewChange = useCallback(
    (nextView: string, { replace = false } = {}) => {
      const targetUrl = buildPageUrl('dashboard', nextView);
      navigateToUrl(targetUrl, { replace });
      setLocationState((prev) =>
        prev.page === 'dashboard' && prev.dashboardView === nextView
          ? prev
          : { page: 'dashboard', dashboardView: nextView, publicTab: null }
      );
    },
    []
  );

  // Prefetch chunk halaman utama secara senyap saat idle agar perpindahan antar halaman 0.05 detik tanpa jeda
  useEffect(() => {
    if (locationState.page === 'dashboard') {
      loadDashboard();
    }
    const prefetchAll = () => {
      loadLobby();
      loadLogin();
      loadPublicPortal();
      if (isAuthorizedAdmin) loadDashboard();
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetchAll, { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(prefetchAll, 300);
    return () => window.clearTimeout(timer);
  }, [locationState.page, isAuthorizedAdmin]);

  // Jaga akses route berdasarkan status autentikasi server
  useEffect(() => {
    if (!authReady) return;
    if (isAuthorizedAdmin && locationState.page === 'login') {
      navigate('dashboard', null, { replace: true });
    } else if (!isAuthorizedAdmin && locationState.page === 'dashboard') {
      navigate('login', null, { replace: true });
    }
  }, [isAuthorizedAdmin, authReady, locationState.page, navigate]);

  // Jangan pernah memblokir Beranda / Portal Layanan Tamu / Login dengan spinner auth!
  if (!authReady && locationState.page === 'dashboard' && !isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex flex-col items-center justify-center gap-3 text-gray-600">
        <Loader2 className="w-7 h-7 animate-spin text-[#CD0B20]" aria-hidden="true" />
        <p className="text-sm font-medium">Memuat Portal Administrasi...</p>
      </div>
    );
  }

  let content;
  if (locationState.page === 'dashboard' && isAuthorizedAdmin) {
    content = (
      <Dashboard
        urlView={locationState.dashboardView}
        onUrlViewChange={handleDashboardViewChange}
        onGoToLobby={() => navigate('lobby')}
        onGoToPublic={(tab?: string) =>
          navigate('public', null, { publicTab: typeof tab === 'string' ? tab : null })
        }
      />
    );
  } else if (locationState.page === 'public') {
    content = (
      <PublicPortal
        initialTab={locationState.publicTab || 'siswa-alumni'}
        onBackToLobby={() => navigate('lobby')}
        onGoToLogin={() => navigate('login')}
        onGoToDashboard={() => navigate('dashboard')}
      />
    );
  } else if (locationState.page === 'login') {
    content = (
      <Login
        onBackToLobby={() => navigate('lobby')}
        onLoginSuccess={() => navigate('dashboard')}
        onGoToPublic={(tab?: string) =>
          navigate('public', null, { publicTab: typeof tab === 'string' ? tab : null })
        }
      />
    );
  } else {
    content = (
      <Lobby
        onGoToLogin={() => navigate('login')}
        onGoToDashboard={() => navigate('dashboard')}
        onGoToPublic={(tab?: string) =>
          navigate('public', null, { publicTab: typeof tab === 'string' ? tab : null })
        }
      />
    );
  }

  return <Suspense fallback={<PageFallback />}>{content}</Suspense>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
