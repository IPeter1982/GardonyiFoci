import { useState } from 'react';
import { useAddPlayer, useAdminPlayers, useUpdatePlayer, type AdminPlayer } from '../api';
import { BackLink, ErrorBox, Loading } from '../components/Common';
import { SectionLabel, Sheet, SheetTitle } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { PlusIcon } from '../icons';
import { initials } from '../format';

/** Organizer page: add, rename or hide players. */
export function RosterPage() {
  const players = useAdminPlayers();
  const add = useAddPlayer();
  const flash = useToast();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<AdminPlayer | null>(null);

  if (players.error) return <div className="page"><BackLink to="/jatekosok">Játékosok</BackLink><ErrorBox error={players.error} /></div>;
  if (!players.data) return <Loading />;
  const active = players.data.filter((p) => p.isActive).length;

  return (
    <div className="page" style={{ paddingTop: 'calc(8px + env(safe-area-inset-top))', gap: 14 }}>
      <BackLink to="/jatekosok">Játékosok</BackLink>
      <div className="stack-2" style={{ marginTop: -6 }}>
        <h1 className="page-title">Névsor szerkesztése</h1>
        <span className="page-sub">{active} aktív · {players.data.length - active} rejtett</span>
      </div>

      <form
        style={{ display: 'flex', gap: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate(name, {
            onSuccess: (p) => {
              flash(`${p.name} felvéve`);
              setName('');
            },
            onError: (err) => flash(err.message),
          });
        }}
      >
        <input className="text-field" placeholder="Új játékos neve" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        <button className="btn primary-btn" style={{ width: 56, flexShrink: 0 }} aria-label="Felvétel" disabled={name.trim().length < 2 || add.isPending}>
          <PlusIcon />
        </button>
      </form>

      <section className="card" style={{ gap: 0, padding: '6px 16px' }}>
        {players.data.map((p) => (
          <button key={p.id} className="btn list-row" style={{ width: '100%', opacity: p.isActive ? 1 : 0.55 }} onClick={() => setEditing(p)}>
            <span className="avatar">{initials(p.name)}</span>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span className="ellipsis" style={{ fontWeight: 600, fontSize: 15 }}>{p.name}</span>
              {(p.linkedEmail || p.aliases.length > 0 || !p.isActive) && (
                <span className="muted ellipsis" style={{ fontSize: 12 }}>
                  {[!p.isActive && 'rejtett', p.linkedEmail, p.aliases.length > 0 && `más néven: ${p.aliases.join(', ')}`].filter(Boolean).join(' · ')}
                </span>
              )}
            </span>
          </button>
        ))}
      </section>

      {editing && <EditPlayerSheet player={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function EditPlayerSheet({ player, onClose }: { player: AdminPlayer; onClose: () => void }) {
  const update = useUpdatePlayer();
  const flash = useToast();
  const [name, setName] = useState(player.name);
  const [active, setActive] = useState(player.isActive);

  return (
    <Sheet label="Játékos szerkesztése" onClose={onClose}>
      <SheetTitle title={player.name} sub={player.linkedEmail ? `Fiók: ${player.linkedEmail}` : 'Nincs hozzá fiók'} />
      <label className="stack-6">
        <SectionLabel>Név</SectionLabel>
        <input className="text-field" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <span className="muted" style={{ fontSize: 13 }}>A régi név megmarad a Facebook-párosításhoz.</span>
      </label>
      <label className="row-between" style={{ gap: 12 }}>
        <span className="stack-2">
          <span style={{ fontWeight: 600 }}>Aktív játékos</span>
          <span className="muted" style={{ fontSize: 13 }}>A rejtett játékos nem jelenik meg a választólistákban; a korábbi adatai megmaradnak.</span>
        </span>
        <input type="checkbox" className="toggle" checked={active} onChange={(e) => setActive(e.target.checked)} />
      </label>
      {player.aliases.length > 0 && (
        <span className="muted" style={{ fontSize: 13 }}>Ismert írásmódok: {player.aliases.join(', ')}</span>
      )}
      <button
        className="btn primary-btn"
        disabled={update.isPending || name.trim().length < 2 || (name.trim() === player.name && active === player.isActive)}
        onClick={() =>
          update.mutate(
            { id: player.id, name: name.trim(), isActive: active },
            {
              onSuccess: () => {
                flash('Mentve');
                onClose();
              },
              onError: (e) => flash(e.message),
            },
          )
        }
      >
        Mentés
      </button>
    </Sheet>
  );
}
