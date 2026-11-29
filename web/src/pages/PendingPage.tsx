import type { Me } from '../api';
import { useAuth } from '../auth';
import { BallIcon } from '../icons';

/** Logged in but not yet linked to a player. Phase 5 adds picking your own name here. */
export function PendingPage({ me }: { me: Me }) {
  const { logout } = useAuth();
  return (
    <main className="center-screen">
      <span className="logo"><BallIcon size={32} /></span>
      <div className="display" style={{ fontSize: 30, lineHeight: 1.05 }}>Jóváhagyásra vár</div>
      <p className="muted" style={{ margin: 0, maxWidth: 320 }}>
        Szia{me.displayName ? `, ${me.displayName}` : ''}! A szervező hamarosan összeköti a fiókodat a neveddel a névsorban, utána itt látod a befizetéseket.
      </p>
      <button className="btn secondary-btn" onClick={logout}>Kijelentkezés</button>
    </main>
  );
}
