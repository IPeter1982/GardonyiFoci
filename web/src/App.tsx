import { useAuth0 } from '@auth0/auth0-react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useApiGet, type Me } from './api';
import { BottomNav } from './components/BottomNav';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { PlayersPage } from './pages/PlayersPage';
import { SummaryPage } from './pages/SummaryPage';

export default function App() {
  const { isLoading, isAuthenticated } = useAuth0();
  if (isLoading) return <main className="center-screen muted">Betöltés…</main>;
  if (!isAuthenticated) return <LoginPage />;
  return <SignedIn />;
}

function SignedIn() {
  const { data: me, error } = useApiGet<Me>('/api/me');
  if (error) return <main className="center-screen error">A szerver nem érhető el ({error}).</main>;
  if (!me) return <main className="center-screen muted">Betöltés…</main>;
  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<HomePage me={me} />} />
        <Route path="/osszesito" element={<SummaryPage />} />
        <Route path="/jatekosok" element={<PlayersPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BottomNav />
    </div>
  );
}
