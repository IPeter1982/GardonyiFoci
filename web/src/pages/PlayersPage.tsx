import { useNavigate } from 'react-router-dom';
import { usePlayerTable } from '../api';
import { ErrorBox, Loading } from '../components/Common';
import { money, shortDate, tinyDate } from '../format';

const statusText = { Paid: 'fizetett', Free: 'ingyenes', Partial: 'részben fizetett', Unpaid: 'hátralék', Absent: 'nem volt ott' } as const;

export function PlayersPage({ isAdmin, myPlayerId }: { isAdmin: boolean; myPlayerId: number | null }) {
  const q = usePlayerTable();
  const nav = useNavigate();
  if (q.error) return <div className="page"><ErrorBox error={q.error} /></div>;
  if (!q.data) return <Loading />;
  const { columns, rows } = q.data;

  return (
    <div className="page" style={{ gap: 14 }}>
      <div className="row-between" style={{ alignItems: 'flex-end', gap: 8 }}>
        <div className="stack-2">
          <h1 className="page-title">Játékosok</h1>
          <span className="page-sub">{rows.length} játékos · {columns.length} alkalom</span>
        </div>
        {isAdmin && (
          <button className="btn small-btn" style={{ background: 'var(--green-soft)', color: 'var(--green)' }} onClick={() => nav('/jatekosok/szerkesztes')}>
            Szerkesztés
          </button>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 13 }} className="muted">
        <span className="legend"><i className="dot dot-paid" />fizetett</span>
        <span className="legend"><i className="dot dot-due" />hátralék</span>
        <span className="legend"><i className="dot dot-part" />részben</span>
        <span className="legend"><i className="dot dot-absent" style={{ margin: '0 4px' }} />nem volt ott</span>
      </div>

      <div className="card table-card">
        <div className="table-scroll">
          <table className="ptable">
            <thead>
              <tr>
                <th className="sticky-col">Név</th>
                {columns.map((c) => <th key={c.sessionId} className="cell-col">{tinyDate(c.date)}</th>)}
                <th className="owed-col">Tartozás</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.playerId} className={r.playerId === myPlayerId ? 'me-row' : undefined}>
                  <td className="sticky-col">
                    <span className="ellipsis" style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>{r.name}</span>
                    <span className="muted" style={{ fontSize: 12 }}>{r.attended} alkalom</span>
                  </td>
                  {r.cells.map((c, i) => (
                    <td key={c.sessionId} className="cell-col" title={`${shortDate(columns[i].date)}: ${statusText[c.status]}${c.method ? ` (${c.method === 'Cash' ? 'készpénz' : 'Revolut'})` : ''}`}>
                      <i className={'dot ' + (c.status === 'Paid' || c.status === 'Free' ? 'dot-paid' : c.status === 'Unpaid' ? 'dot-due' : c.status === 'Partial' ? 'dot-part' : 'dot-absent')} />
                    </td>
                  ))}
                  <td className="owed-col" style={{ color: r.owed ? 'var(--orange)' : 'var(--green)' }}>{r.owed ? money(r.owed) : 'rendben'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
