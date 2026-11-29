import { useNavigate } from 'react-router-dom';
import { useSummary } from '../api';
import { ErrorBox, Loading } from '../components/Common';
import { useToast } from '../components/Toast';
import { CashIcon, ClipboardIcon, PhoneIcon } from '../icons';
import { initials, money, pct, shortDate, signed } from '../format';

export function SummaryPage() {
  const q = useSummary();
  const nav = useNavigate();
  const flash = useToast();
  if (q.error) return <div className="page"><ErrorBox error={q.error} /></div>;
  if (!q.data) return <Loading />;
  const d = q.data;
  const t = d.totals;
  const neg = t.diff < 0;
  const maxExp = Math.max(1, ...d.sessions.map((s) => s.totals.expected));
  const cashPct = t.paid ? Math.round((t.cash / t.paid) * 100) : 0;
  const revPct = t.paid ? Math.round((t.revolut / t.paid) * 100) : 0;

  const copy = async () => {
    const text =
      'Foci – tartozások:\n' +
      d.debtors.map((x) => `• ${x.name}: ${money(x.owed)} (${x.dates.map(shortDate).join(', ')})`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      flash('Lista a vágólapon – mehet a csoportba');
    } catch {
      flash('Nem sikerült a vágólapra másolni');
    }
  };

  return (
    <div className="page">
      <div className="stack-2">
        <h1 className="page-title">Összesítő</h1>
        <span className="page-sub">
          {d.season.name} · {d.sessionCount} alkalom · átlag {d.averageHeadcount.toFixed(1).replace('.', ',')} fő
        </span>
      </div>

      <div className="grid-3">
        <div className="kpi"><span>Elvárt</span><b className="display">{money(t.expected)}</b></div>
        <div className="kpi"><span>Befizetve</span><b className="display" style={{ color: 'var(--green)' }}>{money(t.paid)}</b></div>
        <div className="kpi" style={{ background: neg ? 'var(--orange-soft)' : 'var(--green-soft)', borderColor: neg ? '#F2C9A6' : '#CFE3D5', color: neg ? 'var(--orange)' : 'var(--green)' }}>
          <span style={{ color: 'inherit' }}>Eltérés</span>
          <b className="display">{signed(t.diff)}</b>
        </div>
      </div>

      <section className="card">
        <h2 className="card-title">Fizetési mód szerint</h2>
        <span className="split-bar">
          <span style={{ width: `${cashPct}%`, background: 'var(--green)' }} />
          <span style={{ width: `${revPct}%`, background: 'var(--blue)' }} />
        </span>
        <div className="grid-2">
          <div className="method-tile" style={{ background: 'var(--green-soft)' }}>
            <span style={{ color: 'var(--green)' }}><CashIcon size={16} />Készpénz</span>
            <b className="display" style={{ color: 'var(--green-dark)' }}>{money(t.cash)}</b>
            <small style={{ color: '#3A463F' }}>{t.cashCount} befizetés · {cashPct}%</small>
          </div>
          <div className="method-tile" style={{ background: 'var(--blue-soft)' }}>
            <span style={{ color: '#1C467F' }}><PhoneIcon size={16} />Revolut</span>
            <b className="display" style={{ color: '#12305A' }}>{money(t.revolut)}</b>
            <small style={{ color: '#2E3E55' }}>{t.revolutCount} befizetés · {revPct}%</small>
          </div>
        </div>
      </section>

      <section className="card" style={{ gap: 14 }}>
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h2 className="card-title">Alkalmanként</h2>
          <span style={{ display: 'flex', gap: 12, fontSize: 12 }} className="muted">
            <span className="legend"><i style={{ background: 'var(--green)' }} />befizetve</span>
            <span className="legend"><i style={{ background: '#F2C9A6' }} />hiány</span>
          </span>
        </div>
        {d.sessions.map((s) => {
          const st = s.totals;
          return (
            <button key={s.sessionId} className="btn sum-row" onClick={() => nav(`/alkalom/${s.sessionId}`)}>
              <span className="row-between" style={{ alignItems: 'baseline', gap: 8, width: '100%' }}>
                <span style={{ fontWeight: 600, fontSize: 15 }}>
                  {shortDate(s.date)}{s.isSpecial ? ' ★' : ''} <span className="muted" style={{ fontWeight: 500 }}>· {st.headcount} fő</span>
                </span>
                <span style={{ fontWeight: 700, fontSize: 14, color: st.diff < 0 ? 'var(--orange)' : 'var(--green)', whiteSpace: 'nowrap' }}>{signed(st.diff)}</span>
              </span>
              <span className="bar" style={{ height: 10, background: '#F0F2F0', borderRadius: 5 }}>
                <span style={{ width: `${Math.round((st.expected / maxExp) * 100)}%`, background: st.diff < 0 ? '#F2C9A6' : '#CFE3D5', borderRadius: 5, overflow: 'hidden', display: 'block' }}>
                  <span style={{ display: 'block', height: '100%', width: `${pct(st.paid, st.expected)}%`, background: 'var(--green)' }} />
                </span>
              </span>
              <span className="muted" style={{ fontSize: 13 }}>
                {money(st.paid)} / {money(st.expected)}{s.isSpecial ? ' · különleges díj' : ''}
              </span>
            </button>
          );
        })}
        {d.sessions.length === 0 && <span className="muted">Még nem volt alkalom.</span>}
        <div className="row-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12, alignItems: 'baseline' }}>
          <span style={{ fontWeight: 700, fontSize: 15 }}>Összesen</span>
          <span className="muted" style={{ fontSize: 14 }}>{money(t.paid)} / {money(t.expected)}</span>
        </div>
      </section>

      <section className="card">
        <div className="row-between" style={{ alignItems: 'baseline' }}>
          <h2 className="card-title">Tartozások</h2>
          <span className="muted" style={{ fontSize: 14 }}>{d.debtors.length} fő</span>
        </div>
        {d.debtors.map((x) => (
          <div key={x.playerId} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 48 }}>
            <span className="avatar avatar-due">{initials(x.name)}</span>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontWeight: 600, fontSize: 15 }}>{x.name}</span>
              <span className="muted" style={{ fontSize: 13 }}>{x.dates.map(shortDate).join(', ')}</span>
            </span>
            <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--orange)', whiteSpace: 'nowrap' }}>{money(x.owed)}</span>
          </div>
        ))}
        {d.debtors.length === 0 && <span className="muted" style={{ textAlign: 'center', padding: '12px 0' }}>Senkinek nincs tartozása.</span>}
        <button className="btn secondary-btn" disabled={d.debtors.length === 0} onClick={copy}>
          <ClipboardIcon />
          Lista másolása a csoportba
        </button>
      </section>
    </div>
  );
}
