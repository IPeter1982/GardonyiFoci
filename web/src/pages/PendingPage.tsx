import { useState } from 'react';
import { useLinkMe, usePlayers, useUnlinkMe, type Me } from '../api';
import { useAuth } from '../auth';
import { ErrorBox, Loading } from '../components/Common';
import { NamePicker } from '../components/NamePicker';
import { useToast } from '../components/Toast';
import { BallIcon } from '../icons';

/** First login: pick your own name from the roster; then wait for an organizer to approve it. */
export function PendingPage({ me }: { me: Me }) {
  const { logout } = useAuth();
  const flash = useToast();
  const players = usePlayers();
  const link = useLinkMe();
  const unlink = useUnlinkMe();
  const [picked, setPicked] = useState<number | null>(null);

  const header = (
    <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span className="logo" style={{ width: 40, height: 40, borderRadius: 12 }}><BallIcon /></span>
      <span className="display" style={{ fontSize: 26, lineHeight: 1 }}>Focikassza</span>
    </header>
  );

  if (me.linkStatus === 'Pending') {
    return (
      <main className="app page">
        {header}
        <section className="card" style={{ alignItems: 'center', textAlign: 'center', padding: '28px 20px', gap: 14 }}>
          <span className="pill pill-orange">Jóváhagyásra vár</span>
          <span className="display" style={{ fontSize: 30, lineHeight: 1.05 }}>{me.playerName}</span>
          <span className="muted" style={{ fontSize: 15, maxWidth: 300 }}>
            A szervező hamarosan jóváhagyja. Utána itt látod az alkalmakat, a befizetéseket és a tartozásokat.
          </span>
          <button
            className="btn secondary-btn"
            disabled={unlink.isPending}
            onClick={() => unlink.mutate(undefined, { onError: (e) => flash(e.message) })}
          >
            Mégsem ez vagyok
          </button>
        </section>
        <button className="btn" style={{ alignSelf: 'center', minHeight: 44, color: 'var(--muted)', fontWeight: 600 }} onClick={logout}>
          Kijelentkezés
        </button>
      </main>
    );
  }

  const name = players.data?.find((p) => p.id === picked)?.name;
  return (
    <main className="app page" style={{ paddingBottom: 120 }}>
      {header}
      <div className="stack-2">
        <h1 className="page-title">Melyik vagy te?</h1>
        <span className="page-sub">
          Szia{me.displayName ? `, ${me.displayName}` : ''}! Válaszd ki a neved a névsorból, a szervező pedig jóváhagyja.
        </span>
      </div>
      {players.error && <ErrorBox error={players.error} />}
      {!players.data ? <Loading /> : (
        <section className="card" style={{ padding: '12px 16px' }}>
          <NamePicker players={players.data} value={picked} onChange={setPicked} />
        </section>
      )}
      <span className="muted" style={{ fontSize: 14, textAlign: 'center' }}>Nem találod magad? Szólj a szervezőnek, felvesz a névsorba.</span>
      <div className="floating-footer">
        <button
          className="btn primary-btn"
          disabled={picked === null || link.isPending}
          onClick={() => picked !== null && link.mutate(picked, { onError: (e) => flash(e.message) })}
        >
          {name ? `Ez vagyok: ${name}` : 'Válaszd ki a neved'}
        </button>
        <button className="btn" style={{ minHeight: 40, color: 'var(--muted)', fontWeight: 600, textAlign: 'center' }} onClick={logout}>
          Kijelentkezés
        </button>
      </div>
    </main>
  );
}
