import { useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { inputOf, useMarkAllPaid, useReplaceAttendance, useSession, useUpdateAttendance, type AttendanceRow, type Method, type SessionDetail } from '../api';
import { BackLink, Bar, ErrorBox, Loading } from '../components/Common';
import { useToast } from '../components/Toast';
import { CashIcon, DoubleCheckIcon, DownloadIcon, PencilIcon, PeopleIcon, PhoneIcon, StarIcon } from '../icons';
import { initials, longDate, money, pct, signed, timeRange } from '../format';
import { AddPlayersSheet } from '../sheets/AddPlayersSheet';
import { AttendanceSheet } from '../sheets/AttendanceSheet';
import { ImportSheet } from '../sheets/ImportSheet';
import { SessionFeeSheet } from '../sheets/SessionFeeSheet';

type Filter = 'all' | 'due' | 'paid';
type SheetState = { kind: 'att'; playerId: number } | { kind: 'fee' } | { kind: 'add' } | { kind: 'import' } | null;

const isSettled = (r: AttendanceRow) => r.status === 'Paid' || r.status === 'Free';

export function SessionPage({ isAdmin }: { isAdmin: boolean }) {
  const id = Number(useParams().id);
  const q = useSession(id);
  const [filter, setFilter] = useState<Filter>('all');
  // Home's "Névsor a Facebook-eseményből" opens the import right away.
  const openImport = (useLocation().state as { import?: boolean } | null)?.import;
  const [sheet, setSheet] = useState<SheetState>(openImport && isAdmin ? { kind: 'import' } : null);
  const update = useUpdateAttendance(id);
  const markAll = useMarkAllPaid(id);
  const replace = useReplaceAttendance(id);
  const flash = useToast();

  if (q.error) return <div className="page"><BackLink to="/">Alkalmak</BackLink><ErrorBox error={q.error} /></div>;
  if (!q.data) return <Loading />;
  const s = q.data;
  const t = s.totals;

  const pay = (r: AttendanceRow, m: Method) => {
    if (update.isPending) return;
    if (r.status === 'Free') return flash('Ingyenes ezen az alkalmon');
    const base = inputOf(r);
    // Same toggle rules as the prototype: tap the active method again to undo.
    const next = isSettled(r) && r.method === m
      ? { ...base, paidAmount: null, method: null }
      : isSettled(r)
        ? { ...base, method: m }
        : { ...base, paidAmount: r.expected, method: m };
    update.mutate({ playerId: r.playerId, ...next }, { onError: (e) => flash(e.message) });
  };

  const doMarkAll = () =>
    markAll.mutate(undefined, {
      onSuccess: (res) =>
        flash(`${res.changed} fő készpénzzel fizetettnek jelölve`, () => replace.mutate(res.previous)),
      onError: (e) => flash(e.message),
    });

  const rows = s.attendance.filter((r) => filter === 'all' || (filter === 'due' ? !isSettled(r) : isSettled(r)));
  const sheetRow = sheet?.kind === 'att' ? s.attendance.find((r) => r.playerId === sheet.playerId) : undefined;

  return (
    <div className="page" style={{ paddingTop: 'calc(8px + env(safe-area-inset-top))', gap: 14 }}>
      <BackLink to="/">Alkalmak</BackLink>

      <div className="stack-8" style={{ marginTop: -6 }}>
        <h1 className="page-title">{longDate(s.date)}</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="muted" style={{ fontSize: 15 }}>{timeRange(s.startTime, s.endTime)} · {t.headcount} fő</span>
          {isAdmin ? (
            <button className="btn fee-chip" onClick={() => setSheet({ kind: 'fee' })}>
              Díj: {money(s.fee)}
              <PencilIcon />
            </button>
          ) : (
            <span className="fee-chip">Díj: {money(s.fee)}</span>
          )}
        </div>
      </div>

      {s.isSpecial && (
        <div className="special-banner">
          <StarIcon />
          <span>Különleges alkalom · {money(s.fee)}{s.specialReason ? ` · ${s.specialReason}` : ''}</span>
        </div>
      )}

      {t.headcount > 0 ? (
        <>
          <StatsCard s={s} />
          {isAdmin && (
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn secondary-btn" style={{ flex: 1 }} onClick={() => setSheet({ kind: 'import' })}>
                <DownloadIcon />
                FB névsor
              </button>
              <button
                className="btn soft-btn"
                style={{ flex: 1, minHeight: 48, borderRadius: 12, fontSize: 15 }}
                disabled={t.dueCount === 0 || markAll.isPending}
                onClick={doMarkAll}
              >
                <DoubleCheckIcon />
                Mind készpénz
              </button>
            </div>
          )}

          <div role="group" aria-label="Szűrés" className="segmented">
            {(
              [
                ['all', `Mind ${t.headcount}`],
                ['due', `Hátralék ${t.dueCount}`],
                ['paid', `Fizetett ${t.paidCount}`],
              ] as const
            ).map(([key, label]) => (
              <button key={key} className={'btn' + (filter === key ? ' on' : '')} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label}
              </button>
            ))}
          </div>

          <div className="stack-8">
            {rows.map((r) => (
              <PlayerRow
                key={r.playerId}
                r={r}
                isAdmin={isAdmin}
                busy={update.isPending && update.variables?.playerId === r.playerId}
                onOpen={() => setSheet({ kind: 'att', playerId: r.playerId })}
                onPay={(m) => pay(r, m)}
              />
            ))}
            {rows.length === 0 && (
              <div className="empty-box">{filter === 'due' ? 'Nincs hátralék ezen az alkalmon.' : 'Még senki nem fizetett.'}</div>
            )}
          </div>
          {isAdmin && (
            <p className="muted" style={{ margin: 0, fontSize: 13, textAlign: 'center' }}>
              Koppints a Kp vagy Revolut gombra a fizetés jelöléséhez (újra koppintva visszavonod), a névre az egyedi összeghez.
            </p>
          )}
        </>
      ) : (
        <div className="empty-box" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '28px 20px' }}>
          <span className="empty-icon"><PeopleIcon size={28} /></span>
          <span className="display" style={{ fontSize: 22, color: 'var(--ink)' }}>Még nincs névsor</span>
          <span style={{ fontSize: 15, maxWidth: 280 }}>
            {isAdmin
              ? 'Másold ki a Facebook-esemény „Ott lesz” listáját, és a nevek automatikusan párosulnak a játékosokkal.'
              : 'A szervező még nem állította össze a névsort.'}
          </span>
          {isAdmin && (
            <>
              <button className="btn primary-btn" style={{ marginTop: 4 }} onClick={() => setSheet({ kind: 'import' })}>
                Névsor importálása
              </button>
              <button className="btn" style={{ minHeight: 40, color: 'var(--green)', fontWeight: 600 }} onClick={() => setSheet({ kind: 'add' })}>
                Kézi hozzáadás
              </button>
            </>
          )}
        </div>
      )}

      {sheet?.kind === 'att' && sheetRow && (
        <AttendanceSheet session={s} row={sheetRow} onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === 'fee' && <SessionFeeSheet session={s} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'add' && <AddPlayersSheet session={s} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'import' && <ImportSheet session={s} onClose={() => setSheet(null)} onManual={() => setSheet({ kind: 'add' })} />}
    </div>
  );
}

function StatsCard({ s }: { s: SessionDetail }) {
  const t = s.totals;
  return (
    <div className="card" style={{ padding: '14px 16px', gap: 10, borderRadius: 16 }}>
      <div className="row-between" style={{ alignItems: 'flex-end', gap: 8 }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="muted" style={{ fontSize: 13 }}>Befizetve</span>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
            <span className="display" style={{ fontSize: 30, lineHeight: 1 }}>{money(t.paid)}</span>
            <span className="muted" style={{ fontSize: 14 }}>/ {money(t.expected)}</span>
          </span>
        </div>
        <span className={'pill ' + (t.diff < 0 ? 'pill-orange' : 'pill-green')} style={{ fontSize: 14 }}>{signed(t.diff)}</span>
      </div>
      <Bar value={pct(t.paid, t.expected)} />
      <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className="muted" style={{ fontSize: 14 }}>{t.paidCount} fizetett · {t.dueCount} hátralék</span>
        <span style={{ display: 'flex', gap: 6 }}>
          <span className="pill pill-green" style={{ fontSize: 12, padding: '3px 8px' }}>Kp {money(t.cash)}</span>
          <span className="pill pill-blue" style={{ fontSize: 12, padding: '3px 8px', color: '#1C467F' }}>Revolut {money(t.revolut)}</span>
        </span>
      </div>
    </div>
  );
}

function subText(r: AttendanceRow) {
  const m = r.paidAmount && r.method ? (r.method === 'Revolut' ? 'Revolut' : 'készpénz') : '';
  let sub: string;
  if (r.status === 'Free') sub = 'Ingyenes ezen az alkalmon';
  else if (r.status === 'Paid') sub = `Fizetett · ${money(r.paidAmount ?? 0)}${m ? ` · ${m}` : ''}`;
  else if (r.status === 'Partial') sub = `Részben · ${money(r.paidAmount ?? 0)} / ${money(r.expected)}${m ? ` · ${m}` : ''}`;
  else sub = `Hátralék · ${money(r.expected)}`;
  if (r.customFee !== null && r.status !== 'Free') sub += ' · egyedi díj';
  return sub;
}

function PlayerRow({
  r,
  isAdmin,
  busy,
  onOpen,
  onPay,
}: {
  r: AttendanceRow;
  isAdmin: boolean;
  busy: boolean;
  onOpen: () => void;
  onPay: (m: Method) => void;
}) {
  const settled = isSettled(r);
  const method = (r.paidAmount ?? 0) > 0 ? r.method : null;
  const look = (m: Method) => {
    const on = method === m;
    if (on && r.status === 'Paid') return `pay-btn pay-${m} solid`;
    if (on && r.status === 'Partial') return `pay-btn pay-${m} soft`;
    return settled ? 'pay-btn faded' : 'pay-btn';
  };
  const name = (
    <>
      <span className={'avatar' + (settled ? '' : ' avatar-due')} style={{ width: 38, height: 38, fontSize: 14 }}>{initials(r.name)}</span>
      <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span className="ellipsis" style={{ fontWeight: 600, fontSize: 16 }}>{r.name}</span>
        <span className="ellipsis" style={{ fontSize: 13, color: settled ? 'var(--muted)' : 'var(--orange)' }}>{subText(r)}</span>
      </span>
    </>
  );
  return (
    <div className="player-row" aria-busy={busy}>
      {isAdmin ? (
        <button className="btn player-name" aria-label={`${r.name} részletei`} onClick={onOpen}>{name}</button>
      ) : (
        <span className="player-name">{name}</span>
      )}
      {isAdmin && (
        <>
          <button className={'btn ' + look('Cash')} aria-pressed={method === 'Cash'} aria-label={`Készpénz: ${r.name}`} onClick={() => onPay('Cash')}>
            <CashIcon />
            <span>Kp</span>
          </button>
          <button className={'btn ' + look('Revolut')} aria-pressed={method === 'Revolut'} aria-label={`Revolut: ${r.name}`} onClick={() => onPay('Revolut')}>
            <PhoneIcon />
            <span>Revolut</span>
          </button>
        </>
      )}
    </div>
  );
}
