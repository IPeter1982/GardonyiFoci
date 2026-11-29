import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackIcon } from '../icons';

export const Loading = () => <div className="muted" style={{ padding: 24, textAlign: 'center' }}>Betöltés…</div>;

const describe = (error: unknown) => {
  const msg = error instanceof Error ? error.message : String(error);
  // fetch() network failures: offline, or the API is down.
  return /failed to fetch|networkerror|load failed/i.test(msg) ? 'nem érem el a szervert (nincs internet, vagy a szerver nem fut).' : msg;
};

export const ErrorBox = ({ error }: { error: unknown }) => (
  <div className="card error" role="alert">
    Nem sikerült betölteni: {describe(error)}
  </div>
);

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  const nav = useNavigate();
  return (
    <button className="btn back-link" onClick={() => nav(to)}>
      <BackIcon />
      {children}
    </button>
  );
}

/** Thin progress bar. */
export const Bar = ({ value, color = 'var(--green)', track = '#E9EDE9', h = 8 }: { value: number; color?: string; track?: string; h?: number }) => (
  <span className="bar" style={{ height: h, background: track, borderRadius: h / 2 }}>
    <span style={{ width: `${value}%`, background: color, borderRadius: h / 2 }} />
  </span>
);
