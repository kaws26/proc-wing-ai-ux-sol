import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { classNames } from '../utils/format';

const BADGE_STYLES = {
  neutral: 'bg-surface-muted text-ink-secondary border-line',
  accent: 'bg-accent-soft text-accent border-accent-border',
  ok: 'bg-ok-bg text-ok-text border-ok-border',
  info: 'bg-info-bg text-info-text border-info-border',
  warn: 'bg-warn-bg text-warn-text border-warn-border',
  danger: 'bg-danger-bg text-danger-text border-danger-border',
};

export function Badge({ tone = 'neutral', dot = false, children, className }) {
  return (
    <span
      className={classNames(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap',
        BADGE_STYLES[tone] || BADGE_STYLES.neutral,
        className
      )}
    >
      {dot && (
        <span
          className={classNames(
            'h-1.5 w-1.5 rounded-full',
            tone === 'ok' && 'bg-emerald-600',
            tone === 'info' && 'bg-blue-600',
            tone === 'warn' && 'bg-amber-600',
            tone === 'danger' && 'bg-rose-600',
            tone === 'accent' && 'bg-accent',
            tone === 'neutral' && 'bg-ink-muted'
          )}
        />
      )}
      {children}
    </span>
  );
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  type = 'button',
  ...props
}) {
  const variants = {
    primary: 'bg-accent text-white hover:bg-accent-hover border-transparent shadow-xs disabled:opacity-50',
    secondary: 'bg-surface text-ink border-line hover:bg-surface-subtle hover:border-line-strong disabled:opacity-50',
    ghost: 'bg-transparent text-ink-secondary border-transparent hover:bg-surface-muted hover:text-ink disabled:opacity-50',
    danger: 'bg-danger-bg text-danger-text border-danger-border hover:bg-rose-100 disabled:opacity-50',
  };
  const sizes = {
    sm: 'text-xs px-2.5 py-1.5 gap-1.5 rounded-lg',
    md: 'text-[13px] px-3.5 py-2 gap-1.5 rounded-lg',
    lg: 'text-sm px-4 py-2.5 gap-2 rounded-xl',
  };
  return (
    <button
      type={type}
      className={classNames(
        'inline-flex items-center justify-center font-medium border transition-colors whitespace-nowrap disabled:cursor-not-allowed',
        variants[variant] || variants.secondary,
        sizes[size] || sizes.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Toggle({ checked, onChange, label, id }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={classNames(
        'relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors',
        checked ? 'bg-accent border-accent' : 'bg-stone-200 border-stone-300'
      )}
    >
      <span
        className={classNames(
          'pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform my-auto',
          checked ? 'translate-x-4' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}

export function Modal({ open, onClose, title, subtitle, children, className, variant = 'center' }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light dismiss when pointer presses & releases outside dialog rect
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    let downOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e) => { downOutside = isOutside(e); };
    const onUp = (e) => { if (downOutside && isOutside(e) && open) onClose?.(); downOutside = false; };
    const onCancel = (e) => { e.preventDefault(); onClose?.(); };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    dialog.addEventListener('cancel', onCancel);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
      dialog.removeEventListener('cancel', onCancel);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isDrawer = variant === 'drawer';
  const isCommand = variant === 'command';

  return (
    <dialog
      ref={ref}
      aria-labelledby={title ? 'modal-heading' : undefined}
      closedby="any"
      className={classNames(
        isDrawer && 'drawer-dialog',
        isCommand && 'command-dialog',
        className
      )}
    >
      <div
        className={classNames(
          'flex flex-col bg-surface border border-line shadow-xl slide-up overflow-hidden',
          isDrawer ? 'h-full w-full rounded-l-2xl border-r-0' : 'rounded-2xl w-full max-h-[88vh]'
        )}
      >
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4 bg-surface shrink-0">
            <div className="min-w-0">
              {title && (
                <h1 id="modal-heading" className="text-[16px] font-semibold text-ink tracking-tight">
                  {title}
                </h1>
              )}
              {subtitle && <p className="mt-0.5 text-[13px] text-ink-muted">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </dialog>
  );
}

export function Card({ children, className }) {
  return (
    <div className={classNames('bg-surface border border-line rounded-xl', className)}>
      {children}
    </div>
  );
}

export function StatusBadge({ status }) {
  const map = {
    settled: { tone: 'ok', label: 'Settled' },
    partial: { tone: 'info', label: 'Part paid' },
    promised: { tone: 'info', label: 'Promised' },
    disputed: { tone: 'danger', label: 'Disputed' },
    broken: { tone: 'danger', label: 'Broken promise' },
    open: { tone: 'neutral', label: 'Open' },
  };
  const cfg = map[status] || map.open;
  return <Badge tone={cfg.tone} dot>{cfg.label}</Badge>;
}

export function FollowupBadge({ status }) {
  const map = {
    active: { tone: 'accent', label: 'Running' },
    paused: { tone: 'neutral', label: 'Paused' },
    needs_approval: { tone: 'warn', label: 'Needs review' },
    not_started: { tone: 'neutral', label: 'Not started' },
    completed: { tone: 'ok', label: 'Done' },
  };
  const cfg = map[status] || map.not_started;
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}
