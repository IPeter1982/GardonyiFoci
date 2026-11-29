import { useState } from 'react';
import { inputOf, useRemoveAttendance, useReplaceAttendance, useUpdateAttendance, type AttendanceInput, type AttendanceRow, type SessionDetail } from '../api';
import { Choice, SectionLabel, Sheet, SheetTitle } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { longDate, money, parseAmount } from '../format';

/** "Játékos az alkalmon": payment, custom amount, per-player fee, note, "Nem volt ott". */
export function AttendanceSheet({ session, row, onClose }: { session: SessionDetail; row: AttendanceRow; onClose: () => void }) {
  const update = useUpdateAttendance(session.id);
  const remove = useRemoveAttendance(session.id);
  const replace = useReplaceAttendance(session.id);
  const flash = useToast();
  const [amountText, setAmountText] = useState(row.paidAmount == null ? '' : String(row.paidAmount));
  const [note, setNote] = useState(row.note);

  const paid = row.paidAmount ?? 0;
  const method = paid > 0 ? row.method : null;
  const save = (patch: Partial<AttendanceInput>) =>
    update.mutate({ playerId: row.playerId, ...inputOf(row), ...patch }, {
      onSuccess: (s) => {
        const r = s.attendance.find((x) => x.playerId === row.playerId);
        if (r && 'paidAmount' in patch) setAmountText(r.paidAmount == null ? '' : String(r.paidAmount));
      },
      onError: (e) => flash(e.message),
    });

  const commitAmount = () => {
    const n = parseAmount(amountText);
    if (n !== row.paidAmount) save({ paidAmount: n, method: n ? (row.method ?? 'Cash') : null });
  };
  const commitNote = () => note.trim() !== row.note && save({ note: note.trim() });

  const half = Math.round(session.fee / 2);
  const feeOpts = [
    { label: 'Normál', sub: money(session.fee), val: null },
    { label: 'Fél díj', sub: money(half), val: half },
    { label: 'Ingyenes', sub: money(0), val: 0 },
  ];

  const notThere = () =>
    remove.mutate(row.playerId, {
      onSuccess: (res) => {
        onClose();
        flash(`${row.name} eltávolítva`, () => replace.mutate(res.previous));
      },
      onError: (e) => flash(e.message),
    });

  return (
    <Sheet label="Befizetés részletei" onClose={onClose}>
      <SheetTitle title={row.name} sub={`${longDate(session.date)} · elvárt ${money(row.expected)}`} />

      <div className="stack-10">
        <SectionLabel>Befizetés</SectionLabel>
        <div className="grid-3">
          <Choice on={paid === 0} tone="orange" onClick={() => save({ paidAmount: null, method: null })}>Nem fizetett</Choice>
          <Choice on={method === 'Cash'} onClick={() => save({ paidAmount: paid > 0 ? paid : row.expected, method: 'Cash' })}>Készpénz</Choice>
          <Choice on={method === 'Revolut'} tone="blue" onClick={() => save({ paidAmount: paid > 0 ? paid : row.expected, method: 'Revolut' })}>Revolut</Choice>
        </div>
        <label className="amount-field">
          <span className="muted" style={{ fontSize: 15, whiteSpace: 'nowrap' }}>Egyedi összeg</span>
          <input
            type="text"
            inputMode="numeric"
            placeholder="0"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value.replace(/\D/g, ''))}
            onBlur={commitAmount}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
          <span style={{ fontSize: 15, fontWeight: 600 }}>Ft</span>
        </label>
      </div>

      <div className="stack-10">
        <div className="stack-2">
          <SectionLabel>Díj ezen az alkalmon</SectionLabel>
          <span className="muted" style={{ fontSize: 14 }}>Csak kivételes esetben tér el az alkalom díjától.</span>
        </div>
        <div className="grid-3">
          {feeOpts.map((o) => (
            <Choice key={o.label} on={row.customFee === o.val} tall onClick={() => save({ customFee: o.val })}>
              <span style={{ fontWeight: 600, fontSize: 15 }}>{o.label}</span>
              <span style={{ fontSize: 13 }}>{o.sub}</span>
            </Choice>
          ))}
        </div>
      </div>

      <label className="stack-6">
        <SectionLabel>Megjegyzés</SectionLabel>
        <input
          className="text-field"
          type="text"
          placeholder="pl. csak a második félidőre ért oda"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={commitNote}
          maxLength={500}
        />
      </label>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <button className="btn" style={{ minHeight: 52, padding: '0 12px', color: 'var(--orange)', fontWeight: 600, fontSize: 15 }} onClick={notThere}>
          Nem volt ott
        </button>
        <button className="btn primary-btn" style={{ flex: 1 }} onClick={onClose}>Kész</button>
      </div>
    </Sheet>
  );
}
