import { useEffect, useState } from 'react';
import { useImport, useImportPreview, type ImportPreviewRow, type SessionDetail } from '../api';
import { SectionLabel, Sheet, SheetTitle } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { ClipboardIcon } from '../icons';
import { longDate } from '../format';

/** Fuzzy matches need a tap to confirm; exact matches and new names are in by default. */
const defaultIncluded = (r: ImportPreviewRow) => r.kind !== 'Fuzzy';

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function ImportSheet({ session, onClose, onManual }: { session: SessionDetail; onClose: () => void; onManual: () => void }) {
  const flash = useToast();
  const [text, setText] = useState('');
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const debounced = useDebounced(text, 300);
  const preview = useImportPreview(session.id, debounced);
  const doImport = useImport(session.id);

  const rows = text.trim() ? (preview.data?.rows ?? []) : [];
  const included = (r: ImportPreviewRow) => sel[r.fbName] ?? defaultIncluded(r);
  const willAdd = rows.filter((r) => !r.alreadyIn && included(r));
  const count = (k: ImportPreviewRow['kind']) => rows.filter((r) => r.kind === k).length;

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) return flash('A vágólap üres');
      setText(t);
      setSel({});
    } catch {
      flash('Nem érem el a vágólapot – illeszd be kézzel a mezőbe');
    }
  };

  const submit = () =>
    doImport.mutate(
      willAdd.map((r) => ({ fbName: r.fbName, playerId: r.kind === 'New' ? null : r.playerId })),
      {
        onSuccess: (res) => {
          flash(`${res.added} résztvevő hozzáadva${res.newPlayers ? ` · ${res.newPlayers} új játékos` : ''}`);
          onClose();
        },
        onError: (e) => flash(e.message),
      },
    );

  return (
    <Sheet label="Névsor importálása" onClose={onClose}>
      <SheetTitle title="Névsor a Facebook-eseményből" sub={longDate(session.date)} />

      <ol className="steps">
        <li>Nyisd meg az eseményt, majd a résztvevők listáját</li>
        <li>Jelöld ki és másold ki az „Ott lesz” neveket</li>
        <li>Illeszd be ide – a párosítás automatikus</li>
      </ol>

      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn soft-btn" style={{ flex: 1, minHeight: 48, borderRadius: 12, fontSize: 15 }} onClick={paste}>
          <ClipboardIcon />
          Beillesztés vágólapról
        </button>
        <button
          className="btn secondary-btn"
          style={{ width: 'auto', padding: '0 14px' }}
          disabled={!text}
          onClick={() => {
            setText('');
            setSel({});
          }}
        >
          Törlés
        </button>
      </div>

      <label className="stack-6">
        <SectionLabel>Beillesztett szöveg</SectionLabel>
        <textarea
          className="text-area"
          rows={4}
          placeholder="Ide kerül a kimásolt névsor…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>

      {rows.length > 0 && (
        <div className="stack-10">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <span className="pill pill-green">{count('Match')} egyezik</span>
            {count('Fuzzy') > 0 && <span className="pill pill-orange">{count('Fuzzy')} ellenőrizendő</span>}
            {count('New') > 0 && <span className="pill pill-blue">{count('New')} új név</span>}
          </div>
          {(preview.data?.skipped ?? 0) > 0 && (
            <span className="muted" style={{ fontSize: 13 }}>Az „Érdekel” listán lévő {preview.data!.skipped} név kimarad.</span>
          )}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {rows.map((r) => (
              <ImportRowView
                key={r.fbName}
                r={r}
                on={included(r)}
                onToggle={() => setSel((s) => ({ ...s, [r.fbName]: !included(r) }))}
              />
            ))}
          </div>
        </div>
      )}
      {text.trim() && preview.data && rows.length === 0 && (
        <span className="muted" style={{ fontSize: 14 }}>Nem találtam nevet a szövegben.</span>
      )}

      <div className="sheet-footer stack-8">
        <button className="btn primary-btn" style={{ minHeight: 54 }} disabled={willAdd.length === 0 || doImport.isPending} onClick={submit}>
          {willAdd.length > 0 ? `${willAdd.length} fő hozzáadása` : 'Nincs kit hozzáadni'}
        </button>
        <button className="btn" style={{ minHeight: 40, color: 'var(--green)', fontWeight: 600, textAlign: 'center' }} onClick={onManual}>
          Inkább kézzel választok
        </button>
      </div>
    </Sheet>
  );
}

function ImportRowView({ r, on, onToggle }: { r: ImportPreviewRow; on: boolean; onToggle: () => void }) {
  let detail: string;
  let detailColor = 'var(--muted)';
  let label: string;
  let cls: string;
  if (r.alreadyIn) {
    detail = 'Már a résztvevők között';
    label = 'Benne van';
    cls = 'imp-btn locked';
  } else if (r.kind === 'Match') {
    detail = `→ ${r.playerName}`;
    label = on ? 'Hozzáad' : 'Kihagy';
    cls = on ? 'imp-btn on-green' : 'imp-btn';
  } else if (r.kind === 'Fuzzy') {
    detail = `Ő az? ${r.playerName}`;
    detailColor = 'var(--orange)';
    label = on ? 'Igen, ő' : 'Megerősít';
    cls = on ? 'imp-btn on-green' : 'imp-btn ask';
  } else {
    detail = 'Új játékos lesz';
    detailColor = 'var(--blue)';
    label = on ? 'Felveszem' : 'Kihagy';
    cls = on ? 'imp-btn on-blue' : 'imp-btn';
  }
  return (
    <div className="imp-row">
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <span className="ellipsis" style={{ fontWeight: 600, fontSize: 15 }}>{r.fbName}</span>
        <span style={{ fontSize: 13, color: detailColor }}>{detail}</span>
      </span>
      <button className={'btn ' + cls} disabled={r.alreadyIn} aria-pressed={on && !r.alreadyIn} onClick={onToggle}>
        {label}
      </button>
    </div>
  );
}
