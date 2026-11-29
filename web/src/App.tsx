import { useQueryClient } from '@tanstack/react-query';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useMe } from './api';
import { useAuth } from './auth';
import { BottomNav } from './components/BottomNav';
import { ErrorBox } from './components/Common';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { AccountsPage } from './pages/AccountsPage';
import { PendingPage } from './pages/PendingPage';
import { RosterPage } from './pages/RosterPage';
import { PlayersPage } from './pages/PlayersPage';
import { SessionPage } from './pages/SessionPage';
import { SummaryPage } from './pages/SummaryPage';

export default function App() {
  const { isLoading, isAuthenticated } = useAuth();
  const qc = useQueryClient();
  // Never show the previous user's data after logging out.
  useEffect(() => {
    if (!isAuthenticated) qc.clear();
  }, [isAuthenticated, qc]);
  if (isLoading) return <main className="center-screen muted">Betöltés…</main>;
  if (!isAuthenticated) return <LoginPage />;
  return <SignedIn />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function SignedIn() {
  const me = useMe();
  if (me.error) return <main className="center-screen"><ErrorBox error={me.error} /></main>;
  if (!me.data) return <main className="center-screen muted">Betöltés…</main>;

  const isAdmin = me.data.role === 'Admin';
  if (!isAdmin && me.data.linkStatus !== 'Approved') return <PendingPage me={me.data} />;

  return (
    <div className="app">
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomePage me={me.data} isAdmin={isAdmin} />} />
        <Route path="/alkalom/:id" element={<SessionPage isAdmin={isAdmin} />} />
        <Route path="/osszesito" element={<SummaryPage />} />
        <Route path="/jatekosok" element={<PlayersPage isAdmin={isAdmin} myPlayerId={me.data.playerId} />} />
        {isAdmin && <Route path="/fiokok" element={<AccountsPage />} />}
        {isAdmin && <Route path="/jatekosok/szerkesztes" element={<RosterPage />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BottomNav />
    </div>
  );
}
