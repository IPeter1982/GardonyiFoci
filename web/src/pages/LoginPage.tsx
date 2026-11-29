import { useAuth0 } from '@auth0/auth0-react';
import { BallIcon } from '../icons';

export function LoginPage() {
  const { loginWithRedirect, error } = useAuth0();
  return (
    <main className="center-screen">
      <span className="logo">
        <BallIcon size={32} />
      </span>
      <div>
        <div className="display" style={{ fontSize: 34, lineHeight: 1 }}>
          Focikassza
        </div>
        <div className="muted" style={{ marginTop: 4 }}>
          Csütörtöki foci befizetései
        </div>
      </div>
      <button className="btn primary-btn" onClick={() => loginWithRedirect()}>
        Belépés Google- vagy Facebook-fiókkal
      </button>
      {error && <p className="error">Hiba a belépésnél: {error.message}</p>}
    </main>
  );
}
