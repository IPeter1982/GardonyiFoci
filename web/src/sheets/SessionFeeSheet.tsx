import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDeleteSession, useUpdateSession, type SessionDetail } from '../api';
import { Choice, SectionLabel, Sheet, SheetTitle } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { hm, longDate, money, parseAmount } from '../format';

/** "Alkalom díja": base or special fee, reason; plus date/time and deleting an empty session. */
export function SessionFeeSheet({ session: s, onClose }: { session: SessionDetail; onClose: () => void }) {
  const update = useUpdateSession(s.id);
  const del = useDeleteSession();
  const flash = useToast();
  const nav = useNavigate();
  const [reason, setReason] = useState(s.specialReason);
  const [customText, setCustomText] = useState('');
  const [date, setDate] = useState(s.date);
  const [start, setStart] = useState(hm(s.startTime));
  const [end, setEnd] = useState(hm(s.endTime));
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = (patch: Partial<{ feeOverride: number | null; specialReason: string; date: string; startTime: string; endTime: string }>) =>
    update.mutate(
      { date: s.date, startTime: hm(s.startTime), endTime: hm(s.endTime), feeOverride: s.feeOverride, specialReason: s.specialReason, ...patch },
      { onError: (e) => flash(e.message) },
    );

  const opts = [0, 500, 1000].map((plus, i) => {
    const v = s.baseFee + plus;
    return { v, i, on: i === 0 ? s.feeOverride === null : s.feeOverride === v };
  });
  const isOther = s.feeOverride !== null && !opts.some((o) => o.on);

  return (
    <Sheet label="Alkalom díja" onClose={onClose}>
      <SheetTitle title="Alkalom díja" sub={`${longDate(s.date)} · ${s.totals.headcount} fő`} />
      <div className="grid-3">
        {opts.map((o) => (
          <Choice key={o.i} on={o.on} tall onClick={() => save({ feeOverride: o.i === 0 ? null : o.v })}>
            <span className="display" style={{ fontSize: 20 }}>{money(o.v)}</span>
            <span style={{ fontSize: 13 }}>{o.i === 0 ? 'alapdíj' : 'különleges'}</span>
          </Choice>
        ))}
      </div>
      <label className="amount-field" style={isOther ? { borderColor: 'var(--green)', borderWidth: 2 } : undefined}>
        <span className="muted" style={{ fontSize: 15, whiteSpace: 'nowrap' }}>Más összeg</span>
        <input
          type="text"
          inputMode="numeric"
          placeholder={isOther ? String(s.feeOverride) : '0'}
          value={customText}
          onChange={(e) => setCustomText(e.target.value.replace(/\D/g, ''))}
          onBlur={() => {
            const n = parseAmount(customText);
            if (n !== null) save({ feeOverride: n === s.baseFee ? null : n });
            setCustomText('');
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span style={{ fontSize: 15, fontWeight: 600 }}>Ft</span>
      </label>
      <label className="stack-6">
        <SectionLabel>Különleges alkalom oka</SectionLabel>
        <input
          className="text-field"
          type="text"
          placeholder="pl. teremfoci, évzáró meccs"
          value={reason}
          maxLength={200}
          onChange={(e) => setReason(e.target.value)}
          onBlur={() => reason.trim() !== s.specialReason && save({ specialReason: reason.trim() })}
        />
      </label>
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>
        Az új díj minden résztvevő elvárt összegét módosítja ezen az alkalmon. A már rögzített befizetések nem változnak.
      </p>

      <div className="stack-6">
        <SectionLabel>Időpont</SectionLabel>
        <input className="text-field" type="date" aria-label="Dátum" value={date} onChange={(e) => setDate(e.target.value)} onBlur={() => date && date !== s.date && save({ date })} />
        <div className="grid-2">
          <input className="text-field" type="time" aria-label="Kezdés" value={start} onChange={(e) => setStart(e.target.value)} onBlur={() => start !== hm(s.startTime) && save({ startTime: start })} />
          <input className="text-field" type="time" aria-label="Vége" value={end} onChange={(e) => setEnd(e.target.value)} onBlur={() => end !== hm(s.endTime) && save({ endTime: end })} />
        </div>
      </div>

      <button className="btn primary-btn" onClick={onClose}>Kész</button>
      <button
        className="btn"
        style={{ minHeight: 44, color: 'var(--orange)', fontWeight: 600, fontSize: 15, textAlign: 'center' }}
        onClick={() => {
          if (!confirmDelete) return setConfirmDelete(true);
          del.mutate(s.id, {
            onSuccess: () => {
              flash('Alkalom törölve');
              nav('/');
            },
            onError: (e) => {
              setConfirmDelete(false);
              flash(e.message);
            },
          });
        }}
      >
        {confirmDelete ? 'Biztosan törlöd? Koppints újra' : 'Alkalom törlése'}
      </button>
    </Sheet>
  );
}
