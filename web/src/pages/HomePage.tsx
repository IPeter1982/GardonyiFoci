import { useAuth0 } from '@auth0/auth0-react';
import type { Me } from '../api';
import { BallIcon } from '../icons';

const linkText: Record<Me['linkStatus'], string> = {
  None: 'Még nincs játékoshoz kötve',
  Pending: 'Jóváhagyásra vár',
  Approved: 'Összekötve',
};

export function HomePage({ me }: { me: Me }) {
  const { logout } = useAuth0();
  return (
    <div className="page">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span className="logo" style={{ width: 40, height: 40, borderRadius: 12 }}>
          <BallIcon />
        </span>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="display" style={{ fontSize: 26, lineHeight: 1 }}>
            Focikassza
          </span>
          <span className="muted" style={{ fontSize: 14, marginTop: 2 }}>
            Csütörtöki foci · 2026 ősz
          </span>
        </div>
      </div>

      <section className="card">
        <span className="eyebrow">Fiók</span>
        <span className="display" style={{ fontSize: 24 }}>
          {me.displayName ?? me.email ?? 'Ismeretlen'}
        </span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className={'pill ' + (me.role === 'Admin' ? 'pill-blue' : 'pill-green')}>
            {me.role === 'Admin' ? 'Szervező' : 'Játékos'}
          </span>
          <span className={'pill ' + (me.linkStatus === 'Approved' ? 'pill-green' : 'pill-orange')}>
            {me.playerName ?? linkText[me.linkStatus]}
          </span>
        </div>
        <button className="btn secondary-btn" onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}>
          Kijelentkezés
        </button>
      </section>

      <section className="card">
        <span className="eyebrow">Hamarosan</span>
        <span className="muted">Az alkalmak, a befizetések és a Facebook-névsor importálása a következő lépésben készül el.</span>
      </section>
    </div>
  );
}
