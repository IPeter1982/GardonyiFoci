import { useState } from 'react';
import { useCreateSession } from '../api';
import { SectionLabel, Sheet, SheetTitle } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { longDate, parseDate, toIsoDate } from '../format';

/** Next Thursday after the last session (or from today). */
function suggestDate(lastDate: string | null) {
  if (lastDate) {
    const d = parseDate(lastDate);
    d.setDate(d.getDate() + 7);
    if (d >= new Date(new Date().toDateString())) return toIsoDate(d);
  }
  const d = new Date();
  d.setDate(d.getDate() + ((4 - d.getDay() + 7) % 7));
  return toIsoDate(d);
}

export function NewSessionSheet({ lastDate, onClose, onCreated }: { lastDate: string | null; onClose: () => void; onCreated: (id: number) => void }) {
  const create = useCreateSession();
  const flash = useToast();
  const [date, setDate] = useState(() => suggestDate(lastDate));

  return (
    <Sheet label="Új alkalom" onClose={onClose}>
      <SheetTitle title="Új alkalom" sub="Az időpont az előző alkalomét veszi át, később módosítható." />
      <label className="stack-6">
        <SectionLabel>Dátum</SectionLabel>
        <input className="text-field" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <button
        className="btn primary-btn"
        disabled={!date || create.isPending}
        onClick={() =>
          create.mutate(
            { date },
            {
              onSuccess: (s) => {
                flash(`${longDate(s.date)} kiírva`);
                onClose();
                onCreated(s.id);
              },
              onError: (e) => flash(e.message),
            },
          )
        }
      >
        {date ? `Kiírás: ${longDate(date)}` : 'Válassz dátumot'}
      </button>
    </Sheet>
  );
}
