import { useState } from 'react';
import { useMe, useUpdateSeason, type Season } from '../api';
import { useAuth } from '../auth';
import { SectionLabel, Sheet, SheetTitle } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { money, parseAmount } from '../format';

export function SettingsSheet({ season, isAdmin, onClose }: { season: Season; isAdmin: boolean; onClose: () => void }) {
  const me = useMe();
  const { logout } = useAuth();
  const update = useUpdateSeason();
  const flash = useToast();
  const [name, setName] = useState(season.name);
  const [fee, setFee] = useState(String(season.baseFee));

  const feeN = parseAmount(fee);
  const dirty = name.trim() !== season.name || feeN !== season.baseFee;

  return (
    <Sheet label="Beállítások" onClose={onClose}>
      <SheetTitle title="Beállítások" sub={me.data ? `${me.data.displayName ?? me.data.email ?? ''} · ${isAdmin ? 'szervező' : 'játékos'}` : undefined} />

      {isAdmin ? (
        <>
          <label className="stack-6">
            <SectionLabel>Szezon neve</SectionLabel>
            <input className="text-field" type="text" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="stack-6">
            <SectionLabel>Alapdíj alkalmanként</SectionLabel>
            <span className="amount-field" style={{ minHeight: 52 }}>
              <input type="text" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value.replace(/\D/g, ''))} style={{ textAlign: 'left' }} />
              <span style={{ fontSize: 15, fontWeight: 600 }}>Ft</span>
            </span>
            <span className="muted" style={{ fontSize: 14 }}>
              Minden alkalomra vonatkozik, ahol nincs külön díj beállítva – a korábbiakra is.
            </span>
          </label>
          <button
            className="btn primary-btn"
            disabled={!dirty || !name.trim() || feeN === null || update.isPending}
            onClick={() =>
              update.mutate(
                { name: name.trim(), baseFee: feeN ?? season.baseFee },
                {
                  onSuccess: (s) => {
                    flash(`Mentve · alapdíj ${money(s.baseFee)}`);
                    onClose();
                  },
                  onError: (e) => flash(e.message),
                },
              )
            }
          >
            Mentés
          </button>
        </>
      ) : (
        <span className="muted">Alapdíj: {money(season.baseFee)} alkalmanként.</span>
      )}

      <button className="btn secondary-btn" onClick={logout}>Kijelentkezés</button>
    </Sheet>
  );
}
