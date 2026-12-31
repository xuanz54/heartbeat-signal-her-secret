import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function formatPlayTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h} 小时 ${String(m).padStart(2, '0')} 分`;
  if (m > 0) return `${m} 分 ${String(s).padStart(2, '0')} 秒`;
  return `${s} 秒`;
}

export function formatDateTime(ts: number): string {
  if (!ts) return '—';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatRelative(ts: number): string {
  if (!ts) return '尚未游玩';
  const diff = Date.now() - ts;
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  if (diff < 86_400_000 * 7) return `${Math.floor(diff / 86_400_000)} 天前`;
  return formatDateTime(ts);
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

interface RingProps {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  className?: string;
  children?: ReactNode;
}

/** Circular progress ring (used for countdowns and collection progress). */
export function Ring({ value, size = 72, stroke = 6, color = 'var(--gold)', track = 'rgba(255,255,255,0.12)', className = '', children }: RingProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = clamp01(value);
  return (
    <span className={`ring ${className}`.trim()} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.2s linear' }}
        />
      </svg>
      <span className="ring-content">{children}</span>
    </span>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  eyebrow?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Hide the close button and ignore Escape / backdrop clicks. */
  dismissible?: boolean;
  labelledBy?: string;
}

export function Modal({ open, onClose, title, eyebrow, size = 'md', children, footer, className = '', dismissible = true, labelledBy }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) {
        e.stopPropagation();
        closeRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    const prevFocus = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    // Move focus inside the dialog for keyboard users.
    const timer = window.setTimeout(() => {
      if (!panel) return;
      const target = panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel;
      target.focus({ preventScroll: true });
    }, 30);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [open, dismissible]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`modal-panel modal-${size} ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : labelledBy}
        tabIndex={-1}
      >
        {(title || dismissible) && (
          <header className="modal-head">
            <div className="modal-head-text">
              {eyebrow && <span className="eyebrow">{eyebrow}</span>}
              {title && <h2 className="modal-title">{title}</h2>}
            </div>
            {dismissible && (
              <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="关闭">
                <X size={20} />
              </button>
            )}
          </header>
        )}
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
}

export function Toggle({ checked, onChange, label, description }: ToggleProps) {
  const labelId = useId();
  return (
    <label className="toggle-row">
      <span className="toggle-text">
        <span className="toggle-label" id={labelId}>
          {label}
        </span>
        {description && <span className="toggle-desc">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        className={`switch ${checked ? 'is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch-knob" />
      </button>
    </label>
  );
}

interface RangeProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  label: string;
  display?: string;
  accent?: string;
}

export function RangeSlider({ value, min, max, step = 0.01, onChange, label, display, accent }: RangeProps) {
  const pct = clamp01((value - min) / (max - min)) * 100;
  return (
    <label className="range-row">
      <span className="range-head">
        <span className="toggle-label">{label}</span>
        <span className="range-value">{display ?? Math.round(pct) + '%'}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--range-pct': `${pct}%`, '--range-accent': accent ?? 'var(--gold)' } as CSSProperties}
      />
    </label>
  );
}

interface CountdownOptions {
  active: boolean;
  seconds: number;
  resetKey: string;
  onExpire: () => void;
}

/** Pausable countdown that only ticks while `active` is true. */
export function useCountdown({ active, seconds, resetKey, onExpire }: CountdownOptions) {
  const totalMs = seconds * 1000;
  const [remainingMs, setRemainingMs] = useState(totalMs);
  const remainingRef = useRef(totalMs);
  const expiredRef = useRef(false);
  const expireRef = useRef(onExpire);
  expireRef.current = onExpire;

  useEffect(() => {
    remainingRef.current = totalMs;
    expiredRef.current = false;
    setRemainingMs(totalMs);
  }, [resetKey, totalMs]);

  useEffect(() => {
    if (!active) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.max(0, now - last);
      last = now;
      remainingRef.current = Math.max(0, remainingRef.current - delta);
      setRemainingMs(remainingRef.current);
      if (remainingRef.current <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        expireRef.current();
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [active, resetKey]);

  return {
    remainingMs,
    secondsLeft: Math.max(0, Math.ceil(remainingMs / 1000)),
    fraction: totalMs > 0 ? remainingMs / totalMs : 0,
  };
}
