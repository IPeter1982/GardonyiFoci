import { useMemo, useState } from 'react';
import { useAddAttendees, usePlayers, type SessionDetail } from '../api';
import { Sheet, SheetTitle } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { initials, longDate } from '../format';

const fold = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Pick who came. (Phase 4 adds pasting the Facebook "Ott lesz" list here.) */
export function AddPlayersSheet({ session, onClose }: { session: SessionDetail; onClose: () => void }) {
  const players = usePlayers();
  const add = useAddAttendees(session.id);
  const flash = useToast();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Set<number>>(new Set());

  const present = useMemo(() => new Set(session.attendance.map((a) => a.playerId)), [session.attendance]);
  const list = (players.data ?? []).filter((p) => !present.has(p.id) && fold(p.name).includes(fold(query.trim())));

  const toggle = (id: number) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Sheet label="Névsor" onClose={onClose}>
      <SheetTitle title="Névsor" sub={`${longDate(session.date)} · ${session.totals.headcount} fő már benne`} />
      <input
        className="text-field"
        type="search"
        placeholder="Keresés név szerint"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Keresés név szerint"
      />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {players.isLoading && <span className="muted">Betöltés…</span>}
        {list.map((p) => {
          const on = picked.has(p.id);
          return (
            <button key={p.id} className="btn pick-row" aria-pressed={on} onClick={() => toggle(p.id)}>
              <span className="avatar">{initials(p.name)}</span>
              <span className="ellipsis" style={{ flex: 1, fontWeight: 600, fontSize: 15 }}>{p.name}</span>
              <span className={'check' + (on ? ' on' : '')} aria-hidden="true">{on ? '✓' : ''}</span>
            </button>
          );
        })}
        {players.data && list.length === 0 && <span className="muted" style={{ padding: '12px 0' }}>Nincs több játékos.</span>}
      </div>
      <div className="sheet-footer">
        <button
          className="btn primary-btn"
          disabled={picked.size === 0 || add.isPending}
          onClick={() =>
            add.mutate([...picked], {
              onSuccess: () => {
                flash(`${picked.size} résztvevő hozzáadva`);
                onClose();
              },
              onError: (e) => flash(e.message),
            })
          }
        >
          {picked.size ? `${picked.size} fő hozzáadása` : 'Válaszd ki, ki jön'}
        </button>
      </div>
    </Sheet>
  );
}
