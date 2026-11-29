import { useEffect, type ReactNode } from 'react';

/** Bottom sheet from the design: dimmed backdrop, rounded top, grab handle. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="sheet-layer">
      <button className="btn sheet-backdrop" aria-label="Panel bezárása" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label}>
        <span className="sheet-handle" />
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function SheetTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="stack-2">
      <span className="display" style={{ fontSize: 28, lineHeight: 1.05 }}>
        {title}
      </span>
      {sub && <span className="muted" style={{ fontSize: 15 }}>{sub}</span>}
    </div>
  );
}

export type ChipTone = 'green' | 'orange' | 'blue';

/** Selectable option button used in the sheets (design: 2px border, soft fill when on). */
export function Choice({
  on,
  tone = 'green',
  onClick,
  children,
  tall,
}: {
  on: boolean;
  tone?: ChipTone;
  onClick: () => void;
  children: ReactNode;
  tall?: boolean;
}) {
  return (
    <button
      className={`btn choice${on ? ` choice-on choice-${tone}` : ''}`}
      style={tall ? { minHeight: 64 } : undefined}
      aria-pressed={on}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export const SectionLabel = ({ children }: { children: ReactNode }) => <span className="section-label">{children}</span>;
