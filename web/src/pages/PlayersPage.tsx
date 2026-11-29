import { useApiGet, type PlayerSummary } from '../api';
import { initials } from '../components/Initials';

export function PlayersPage() {
  const { data, error, loading } = useApiGet<PlayerSummary[]>('/api/players');
  return (
    <div className="page">
      <div>
        <h1 className="page-title">Játékosok</h1>
        <span className="page-sub">{data ? `${data.length} játékos` : ' '}</span>
      </div>
      <section className="card" style={{ gap: 0, padding: '6px 16px' }}>
        {loading && <p className="muted">Betöltés…</p>}
        {error && <p className="error">Nem sikerült betölteni: {error}</p>}
        {data?.map((p) => (
          <div key={p.id} className="list-row">
            <span className="avatar">{initials(p.name)}</span>
            <span style={{ fontWeight: 600, fontSize: 15 }}>{p.name}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
