import { useEffect, useState } from 'react';
import { apiFetch, AuthUser, setCsrfToken } from './lib/api';
import { LoginPage } from './pages/LoginPage';
import { OwnerDashboard } from './pages/OwnerDashboard';
import { TrainerDashboard } from './pages/TrainerDashboard';
import { MemberDashboard } from './pages/MemberDashboard';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch<{ user: AuthUser; csrfToken: string }>('/api/auth/me');
        setCsrfToken(res.csrfToken);
        setUser(res.user);
      } catch {
        // Not signed in
      } finally {
        setCheckingSession(false);
      }
    })();
  }, []);

  async function handleLogout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    setCsrfToken('');
    setUser(null);
  }

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-xs font-bold tracking-widest text-white/60 uppercase">
        Loading RETAIN...
      </div>
    );
  }

  if (user) {
    if (user.role === 'OWNER') {
      return <OwnerDashboard user={user} onLogout={() => void handleLogout()} />;
    }
    if (user.role === 'TRAINER') {
      return <TrainerDashboard user={user} onLogout={() => void handleLogout()} />;
    }
    return <MemberDashboard user={user} onLogout={() => void handleLogout()} />;
  }

  return <LoginPage onSuccess={(u) => setUser(u)} />;
}
