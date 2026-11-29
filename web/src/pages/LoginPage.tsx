import { useState } from 'react';
import { useAuth } from '../auth';
import { config } from '../config';
import { BallIcon } from '../icons';

export function LoginPage() {
  const { login, error } = useAuth();
  const [devEmail, setDevEmail] = useState('');
  return (
    <main className="center-screen">
      <span className="logo"><BallIcon size={32} /></span>
      <div>
        <div className="display" style={{ fontSize: 34, lineHeight: 1 }}>Focikassza</div>
        <div className="muted" style={{ marginTop: 4 }}>Csütörtöki foci befizetései</div>
      </div>
      {config.devAuth ? (
        <form
          style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}
          onSubmit={(e) => {
            e.preventDefault();
            login(devEmail.trim());
          }}
        >
          <input className="text-field" type="email" placeholder="email (fejlesztői belépés)" value={devEmail} onChange={(e) => setDevEmail(e.target.value)} required />
          <button className="btn primary-btn" type="submit">Belépés (dev)</button>
        </form>
      ) : (
        <button className="btn primary-btn" onClick={() => login()}>Belépés Google- vagy Facebook-fiókkal</button>
      )}
      {error && <p className="error">Hiba a belépésnél: {error}</p>}
    </main>
  );
}
