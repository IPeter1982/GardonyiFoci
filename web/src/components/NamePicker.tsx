import { useState } from 'react';
import type { PlayerSummary } from '../api';
import { initials } from '../format';

const fold = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Searchable single-choice list of roster names. */
export function NamePicker({
  players,
  value,
  onChange,
  allowTaken = false,
}: {
  players: PlayerSummary[];
  value: number | null;
  onChange: (id: number) => void;
  allowTaken?: boolean;
}) {
  const [q, setQ] = useState('');
  const list = players.filter((p) => fold(p.name).includes(fold(q.trim())));
  return (
    <div className="stack-8">
      <input className="text-field" type="search" placeholder="Keresd a neved" aria-label="Név keresése" value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {list.map((p) => {
          const disabled = p.taken && !allowTaken;
          const on = value === p.id;
          return (
            <button key={p.id} className="btn pick-row" aria-pressed={on} disabled={disabled} onClick={() => onChange(p.id)}>
              <span className="avatar">{initials(p.name)}</span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span className="ellipsis" style={{ fontWeight: 600, fontSize: 15 }}>{p.name}</span>
                {p.taken && <span className="muted" style={{ fontSize: 12 }}>már foglalt</span>}
              </span>
              <span className={'check round' + (on ? ' on' : '')} aria-hidden="true">{on ? '✓' : ''}</span>
            </button>
          );
        })}
        {list.length === 0 && <span className="muted" style={{ padding: '12px 0' }}>Nincs ilyen név a névsorban.</span>}
      </div>
    </div>
  );
}
