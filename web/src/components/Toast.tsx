import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

type Toast = { msg: string; undo?: () => void };
type Flash = (msg: string, undo?: () => void) => void;

const ToastContext = createContext<Flash>(() => {});

export const useToast = () => useContext(ToastContext);

/** Status toast with optional "Visszavonás", as in the design (2.6 s, or 4.5 s with undo). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const flash = useCallback<Flash>((msg, undo) => {
    window.clearTimeout(timer.current);
    setToast({ msg, undo });
    timer.current = window.setTimeout(() => setToast(null), undo ? 4500 : 2600);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={flash}>
      {children}
      {toast && (
        <div className="toast" role="status">
          <span style={{ flex: 1 }}>{toast.msg}</span>
          {toast.undo && (
            <button
              className="btn toast-undo"
              onClick={() => {
                window.clearTimeout(timer.current);
                setToast(null);
                toast.undo?.();
              }}
            >
              Visszavonás
            </button>
          )}
        </div>
      )}
    </ToastContext.Provider>
  );
}
