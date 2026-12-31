import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Heart, Info, Sparkles } from 'lucide-react';

export type ToastTone = 'info' | 'gold' | 'pink' | 'success' | 'danger';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

type PushToast = (message: string, tone?: ToastTone) => void;

const ToastContext = createContext<PushToast>(() => {});

export function useToast(): PushToast {
  return useContext(ToastContext);
}

const ICONS: Record<ToastTone, ReactNode> = {
  info: <Info size={16} />,
  gold: <Sparkles size={16} />,
  pink: <Heart size={16} />,
  success: <CheckCircle2 size={16} />,
  danger: <AlertTriangle size={16} />,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);
  const timers = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback<PushToast>(
    (message, tone = 'info') => {
      const id = ++counter.current;
      // Keep the stack short so rapid clue/affection toasts never bury the dialogue.
      setToasts((list) => [...list.slice(-3), { id, message, tone }]);
      const timer = window.setTimeout(() => dismiss(id), 3600);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="toast-stack" aria-live="polite" aria-atomic="false">
            {toasts.map((t) => (
              <button key={t.id} type="button" className={`toast toast-${t.tone}`} onClick={() => dismiss(t.id)}>
                <span className="toast-icon">{ICONS[t.tone]}</span>
                <span className="toast-msg">{t.message}</span>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}
