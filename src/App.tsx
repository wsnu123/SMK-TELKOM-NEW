import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  buildPageUrl,
  navigateToUrl,
  parseLocationPath,
} from './utils/router';

const Lobby = lazy(() => import('./pages/Lobby'));
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const PublicPortal = lazy(() => import('./pages/PublicPortal'));
const AiAssistant = lazy(() => import('./components/AiAssistant'));

function PageFallback() {
  return (
    <div className="min-h-screen bg-[#F4F5F7] flex flex-col items-center justify-center gap-3 text-zinc-600">
      <Loader2 className="w-7 h-7 animate-spin text-[#CD0B20]" aria-hidden="true" />
      <p className="text-sm font-medium">Memuat halaman...</p>
    </div>
  );
}

function AppShell() {
  const { user, authReady } = useAuth();
  const isAuthorizedAdmin = Boolean((user as { isAdmin?: boolean } | null)?.isAdmin);

  const [locationState, setLocationState] = useState(() =>
    parseLocationPath(typeof window !== 'undefined' ? window.location.pathname : '/')
  );

  // Sinkronkan tombol Back / Forward browser dengan state aplikasi
  useEffect(() => {
    const handlePopState = () => {
      setLocationState(parseLocationPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback(
    (page: string, dashboardView: string | null = null, options?: { replace?: boolean }) => {
      const targetUrl = buildPageUrl(page, dashboardView);
      navigateToUrl(targetUrl, options);
      setLocationState({ page, dashboardView });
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
          : { page: 'dashboard', dashboardView: nextView }
      );
    },
    []
  );

  // Jaga akses route berdasarkan status autentikasi server
  useEffect(() => {
    if (!authReady) return;
    if (isAuthorizedAdmin && locationState.page === 'login') {
      navigate('dashboard', null, { replace: true });
    } else if (!isAuthorizedAdmin && locationState.page === 'dashboard') {
      navigate('login', null, { replace: true });
    }
  }, [isAuthorizedAdmin, authReady, locationState.page, navigate]);

  if (!authReady) {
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
        onGoToPublic={() => navigate('public')}
      />
    );
  } else if (locationState.page === 'public') {
    content = (
      <PublicPortal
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
        onGoToPublic={() => navigate('public')}
      />
    );
  } else {
    content = (
      <Lobby
        onGoToLogin={() => navigate('login')}
        onGoToDashboard={() => navigate('dashboard')}
        onGoToPublic={() => navigate('public')}
      />
    );
  }

  return (
    <>
      <Suspense fallback={<PageFallback />}>{content}</Suspense>
      <Suspense fallback={null}>
        <AiAssistant />
      </Suspense>
    </>
  );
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
