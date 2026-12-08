import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import Lobby from './pages/Lobby';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import PublicPortal from './pages/PublicPortal';
import AiAssistant from './components/AiAssistant';

function AppShell() {
  const { user, authReady } = useAuth();
  const isAuthorizedAdmin = Boolean((user as { isAdmin?: boolean } | null)?.isAdmin);
  const [route, setRoute] = useState('lobby'); // 'lobby' | 'login' | 'dashboard' | 'public'

  // Jika sudah login sebagai admin, arahkan ke Dashboard bila berada di route login; saat logout kembalikan ke Home.
  useEffect(() => {
    if (!authReady) return;
    if (isAuthorizedAdmin && route === 'login') {
      setRoute('dashboard');
    } else if (!isAuthorizedAdmin && route === 'dashboard') {
      setRoute('lobby');
    }
  }, [isAuthorizedAdmin, authReady, route]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex flex-col items-center justify-center gap-3 text-gray-600">
        <Loader2 className="w-7 h-7 animate-spin text-[#CD0B20]" aria-hidden="true" />
        <p className="text-sm font-medium">Memuat Portal Administrasi...</p>
      </div>
    );
  }

  let content;
  if (route === 'dashboard' && isAuthorizedAdmin) {
    content = (
      <Dashboard
        onGoToLobby={() => setRoute('lobby')}
        onGoToPublic={() => setRoute('public')}
      />
    );
  } else if (route === 'public') {
    content = (
      <PublicPortal
        onBackToLobby={() => setRoute('lobby')}
        onGoToLogin={() => setRoute('login')}
        onGoToDashboard={() => setRoute('dashboard')}
      />
    );
  } else if (route === 'login') {
    content = (
      <Login
        onBackToLobby={() => setRoute('lobby')}
        onLoginSuccess={() => setRoute('dashboard')}
        onGoToPublic={() => setRoute('public')}
      />
    );
  } else {
    content = (
      <Lobby
        onGoToLogin={() => setRoute('login')}
        onGoToDashboard={() => setRoute('dashboard')}
        onGoToPublic={() => setRoute('public')}
      />
    );
  }

  return (
    <>
      {content}
      <AiAssistant />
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
