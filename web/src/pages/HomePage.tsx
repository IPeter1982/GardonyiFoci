import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminUsers, useSessions, useSummary, type Me, type SessionListItem } from '../api';
import { Bar, ErrorBox, Loading } from '../components/Common';
import { BallIcon, ChevronIcon, DownloadIcon, GearIcon, PlusIcon } from '../icons';
import { dayOf, initials, longDate, money, monthOf, pct, shortDate, signed, timeRange, weekdayOf } from '../format';
import { NewSessionSheet } from '../sheets/NewSessionSheet';
import { SettingsSheet } from '../sheets/SettingsSheet';

export function HomePage({ me, isAdmin }: { me: Me; isAdmin: boolean }) {
  const sessions = useSessions();
  const users = useAdminUsers(isAdmin);
  const pendingCount = users.data?.filter((u) => u.linkStatus === 'Pending').length ?? 0;
  const summary = useSummary();
  const nav = useNavigate();
  const [sheet, setSheet] = useState<'new' | 'settings' | null>(null);

  if (sessions.error) return <div className="page"><ErrorBox error={sessions.error} /></div>;
  if (!sessions.data) return <Loading />;

  const { season, today, sessions: all } = sessions.data;
  const upcoming = all.filter((s) => s.date >= today);
  const next = upcoming[0];
  const past = all.filter((s) => s.date < today).reverse();
  const sum = summary.data;

  return (
    <div className="page">
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span className="logo" style={{ width: 40, height: 40, borderRadius: 12 }}>
          <BallIcon />
        </span>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
          <span className="display" style={{ fontSize: 26, lineHeight: 1 }}>Focikassza</span>
          <span className="muted" style={{ fontSize: 14, marginTop: 2 }}>Csütörtöki foci · {season.name}</span>
        </div>
        <button className="btn icon-btn" aria-label="Beállítások és fiók" onClick={() => setSheet('settings')}>
          <GearIcon />
        </button>
      </header>

      {pendingCount > 0 && (
        <button className="btn pending-banner" onClick={() => nav('/fiokok')}>
          <span style={{ flex: 1 }}>{pendingCount} játékos jóváhagyásra vár</span>
          <ChevronIcon />
        </button>
      )}

      {me.playerId !== null && sum && <MyBalance name={me.playerName ?? ''} owed={sum.debtors.find((d) => d.playerId === me.playerId)} />}

      <button className="btn season-card" aria-label="Szezon összesítő megnyitása" onClick={() => nav('/osszesito')}>
        <span className="row-between">
          <span className="season-eyebrow">Befizetve a szezonban</span>
          <span style={{ fontSize: 13, color: '#C8D6CC' }}>{sum ? pct(sum.totals.paid, sum.totals.expected) : 0}%</span>
        </span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <span className="display" style={{ fontSize: 44, lineHeight: 1 }}>{money(sum?.totals.paid ?? 0)}</span>
          <span style={{ fontSize: 15, color: '#C8D6CC' }}>/ {money(sum?.totals.expected ?? 0)} elvárt</span>
        </span>
        <Bar value={sum ? pct(sum.totals.paid, sum.totals.expected) : 0} color="var(--lime)" track="rgba(255,255,255,0.16)" />
        <span style={{ display: 'flex', gap: 10, width: '100%' }}>
          <span className="season-tile">
            <span style={{ fontSize: 12, color: '#C8D6CC' }}>Eltérés</span>
            <span className="display" style={{ fontSize: 22, color: (sum?.totals.diff ?? 0) < 0 ? '#FFC79A' : 'var(--lime)' }}>
              {signed(sum?.totals.diff ?? 0)}
            </span>
          </span>
          <span className="season-tile">
            <span style={{ fontSize: 12, color: '#C8D6CC' }}>Tartozók</span>
            <span className="display" style={{ fontSize: 22 }}>{sum?.debtors.length ?? 0} fő</span>
          </span>
        </span>
      </button>

      <section className="card" style={{ gap: 14 }}>
        <div className="stack-2">
          <span className="eyebrow">Következő alkalom</span>
          {next ? (
            <>
              <span className="display" style={{ fontSize: 26, lineHeight: 1.1 }}>{longDate(next.date)}</span>
              <span className="muted" style={{ fontSize: 14 }}>
                {timeRange(next.startTime, next.endTime)}
                {next.totals.headcount
                  ? ` · ${next.totals.headcount} fő · ${next.totals.paidCount} előre fizetett`
                  : ' · még nincs névsor'}
              </span>
            </>
          ) : (
            <span className="muted" style={{ fontSize: 15 }}>Még nincs kiírva a következő alkalom.</span>
          )}
        </div>
        {next && next.totals.headcount === 0 && isAdmin && (
          <button className="btn primary-btn" onClick={() => nav(`/alkalom/${next.id}`, { state: { import: true } })}>
            <DownloadIcon size={20} />
            Névsor a Facebook-eseményből
          </button>
        )}
        {next && (next.totals.headcount > 0 || !isAdmin) && (
          <button className="btn soft-btn" onClick={() => nav(`/alkalom/${next.id}`)}>
            {isAdmin ? 'Befizetések kezelése' : 'Megnyitás'}
            <ChevronIcon />
          </button>
        )}
        {isAdmin && (
          <button className={'btn ' + (next ? 'secondary-btn' : 'primary-btn')} onClick={() => setSheet('new')}>
            <PlusIcon />
            Új alkalom
          </button>
        )}
      </section>

      {upcoming.length > 1 && (
        <>
          <h2 className="section-title">Későbbi alkalmak</h2>
          <div className="stack-10">
            {upcoming.slice(1).map((s) => (
              <SessionRow key={s.id} s={s} onOpen={() => nav(`/alkalom/${s.id}`)} />
            ))}
          </div>
        </>
      )}

      <div className="row-between" style={{ marginTop: 4, alignItems: 'baseline' }}>
        <h2 className="section-title">Lezajlott alkalmak</h2>
        <span className="muted" style={{ fontSize: 14 }}>{past.length} alkalom</span>
      </div>
      <div className="stack-10">
        {past.map((s) => (
          <SessionRow key={s.id} s={s} onOpen={() => nav(`/alkalom/${s.id}`)} />
        ))}
        {past.length === 0 && <div className="empty-box">Még nem volt alkalom ebben a szezonban.</div>}
      </div>

      {sheet === 'new' && (
        <NewSessionSheet
          lastDate={all.length ? all[all.length - 1].date : null}
          onClose={() => setSheet(null)}
          onCreated={(id) => nav(`/alkalom/${id}`)}
        />
      )}
      {sheet === 'settings' && <SettingsSheet season={season} isAdmin={isAdmin} onClose={() => setSheet(null)} />}
    </div>
  );
}

function MyBalance({ name, owed }: { name: string; owed?: { owed: number; dates: string[] } }) {
  return (
    <section className="card me-card" style={{ flexDirection: 'row', padding: '12px 16px' }} aria-label="Saját egyenleg">
      <span className={'avatar' + (owed ? ' avatar-due' : '')} style={{ width: 40, height: 40 }}>{initials(name)}</span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <span className="muted" style={{ fontSize: 13 }}>Saját egyenleged</span>
        <span style={{ fontWeight: 600, fontSize: 15 }}>{owed ? `Tartozás: ${owed.dates.map(shortDate).join(', ')}` : 'Minden rendezve'}</span>
      </span>
      <span className="display" style={{ fontSize: 22, color: owed ? 'var(--orange)' : 'var(--green)' }}>{owed ? money(owed.owed) : '✓'}</span>
    </section>
  );
}

function SessionRow({ s, onOpen }: { s: SessionListItem; onOpen: () => void }) {
  const t = s.totals;
  const ok = t.settled;
  return (
    <button className="btn session-row" onClick={onOpen}>
      <span className="date-badge">
        <span className="display" style={{ fontSize: 30, lineHeight: 1 }}>{dayOf(s.date)}</span>
        <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{monthOf(s.date)}</span>
      </span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, fontWeight: 600 }}>
          {weekdayOf(s.date)} · {t.headcount} fő
          {s.isSpecial && <span className="tag-special">Különleges</span>}
        </span>
        <Bar value={pct(t.paidCount, t.headcount)} color={ok ? 'var(--green)' : 'var(--orange-line)'} h={6} />
        <span className="muted" style={{ fontSize: 13 }}>
          {t.paidCount}/{t.headcount} fizetett · {money(t.paid)}
        </span>
      </span>
      <span style={{ flexShrink: 0 }}>
        {t.headcount === 0 ? null : ok ? (
          <span className="pill pill-green">Rendben</span>
        ) : (
          <span className="pill pill-orange">{signed(t.diff)}</span>
        )}
      </span>
    </button>
  );
}
