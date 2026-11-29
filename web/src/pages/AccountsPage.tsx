import { useState } from 'react';
import { useAdminUsers, useApproveUser, useMe, usePlayers, useSetUserPlayer, useSetUserRole, useUnlinkUser, type AdminUser } from '../api';
import { BackLink, ErrorBox, Loading } from '../components/Common';
import { NamePicker } from '../components/NamePicker';
import { Sheet, SheetTitle } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { initials } from '../format';

const who = (u: AdminUser) => u.displayName ?? u.email ?? 'Ismeretlen';

/** Organizer page: approve name requests, link logins to players, grant admin rights. */
export function AccountsPage() {
  const users = useAdminUsers();
  const me = useMe();
  const approve = useApproveUser();
  const unlink = useUnlinkUser();
  const setRole = useSetUserRole();
  const flash = useToast();
  const [editing, setEditing] = useState<AdminUser | null>(null);

  if (users.error) return <div className="page"><BackLink to="/">Alkalmak</BackLink><ErrorBox error={users.error} /></div>;
  if (!users.data) return <Loading />;
  const pending = users.data.filter((u) => u.linkStatus === 'Pending');
  const others = users.data.filter((u) => u.linkStatus !== 'Pending');
  const onError = (e: Error) => flash(e.message);

  return (
    <div className="page" style={{ paddingTop: 'calc(8px + env(safe-area-inset-top))', gap: 14 }}>
      <BackLink to="/">Alkalmak</BackLink>
      <div className="stack-2" style={{ marginTop: -6 }}>
        <h1 className="page-title">Fiókok</h1>
        <span className="page-sub">{users.data.length} bejelentkezett · {pending.length} jóváhagyásra vár</span>
      </div>

      {pending.length > 0 && (
        <section className="card">
          <h2 className="card-title">Jóváhagyásra vár</h2>
          {pending.map((u) => (
            <div key={u.id} className="stack-8" style={{ borderBottom: '1px solid #eef1ee', paddingBottom: 12 }}>
              <div className="me-card">
                <span className="avatar avatar-due">{initials(u.playerName ?? who(u))}</span>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontWeight: 600, fontSize: 16 }}>{u.playerName}</span>
                  <span className="muted ellipsis" style={{ fontSize: 13 }}>{who(u)}{u.email && u.displayName ? ` · ${u.email}` : ''}</span>
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn secondary-btn" style={{ flex: 1, color: 'var(--orange)' }} onClick={() => unlink.mutate(u.id, { onSuccess: () => flash('Elutasítva'), onError })}>
                  Elutasít
                </button>
                <button className="btn primary-btn" style={{ flex: 2, minHeight: 48 }} onClick={() => approve.mutate(u.id, { onSuccess: () => flash(`${u.playerName} jóváhagyva`), onError })}>
                  Jóváhagyom
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="card" style={{ gap: 0, padding: '6px 16px' }}>
        {others.map((u) => {
          const isMe = me.data?.id === u.id;
          return (
            <div key={u.id} className="list-row" style={{ minHeight: 64 }}>
              <button className="btn me-card" style={{ flex: 1, minWidth: 0 }} onClick={() => setEditing(u)} aria-label={`${who(u)} beállításai`}>
                <span className="avatar">{initials(u.playerName ?? who(u))}</span>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <span className="ellipsis" style={{ fontWeight: 600, fontSize: 15 }}>
                    {u.playerName ?? <span className="muted">nincs név</span>} {isMe && <span className="muted" style={{ fontWeight: 500 }}>(te)</span>}
                  </span>
                  <span className="muted ellipsis" style={{ fontSize: 13 }}>{u.email ?? who(u)}</span>
                </span>
              </button>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }} className="muted">
                Szervező
                <input
                  type="checkbox"
                  className="toggle"
                  checked={u.role === 'Admin'}
                  onChange={(e) => setRole.mutate({ id: u.id, role: e.target.checked ? 'Admin' : 'Player' }, { onError })}
                />
              </label>
            </div>
          );
        })}
      </section>
      <p className="muted" style={{ margin: 0, fontSize: 13, textAlign: 'center' }}>
        A szervezők rögzíthetnek befizetést és kezelhetik a névsort. Koppints egy fiókra a hozzá tartozó név módosításához.
      </p>

      {editing && <LinkSheet user={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function LinkSheet({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const players = usePlayers();
  const setPlayer = useSetUserPlayer();
  const flash = useToast();
  const [picked, setPicked] = useState<number | null>(user.playerId);
  // Names linked to other logins are disabled; this login's own name stays selectable.
  const list = (players.data ?? []).map((p) => (p.id === user.playerId ? { ...p, taken: false } : p));

  const save = (playerId: number | null) =>
    setPlayer.mutate(
      { id: user.id, playerId },
      {
        onSuccess: () => {
          flash('Mentve');
          onClose();
        },
        onError: (e) => flash(e.message),
      },
    );

  return (
    <Sheet label="Fiók és név" onClose={onClose}>
      <SheetTitle title={who(user)} sub={user.email ?? undefined} />
      {players.data ? <NamePicker players={list} value={picked} onChange={setPicked} /> : <Loading />}
      <div className="sheet-footer stack-8">
        <button className="btn primary-btn" disabled={picked === null || picked === user.playerId && user.linkStatus === 'Approved'} onClick={() => save(picked)}>
          Összekötés és jóváhagyás
        </button>
        {user.playerId !== null && (
          <button className="btn" style={{ minHeight: 40, color: 'var(--orange)', fontWeight: 600, textAlign: 'center' }} onClick={() => save(null)}>
            Kapcsolat bontása
          </button>
        )}
      </div>
    </Sheet>
  );
}
