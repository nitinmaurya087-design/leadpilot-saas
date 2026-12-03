import React, { useEffect, useId, useRef } from 'react';
import { AlertCircle, CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import type { SemanticTone } from '@leadpilot/design-system';

const TONE_CLASSES: Record<SemanticTone, string> = {
  neutral: 'bg-[#181818] text-[#A1A1A1] border-[#292929]',
  primary: 'bg-white text-black border-white font-semibold',
  violet: 'bg-[#181818] text-white border-[#444444]',
  cyan: 'bg-[#111111] text-white border-[#3A3A3A]',
  success: 'bg-white/15 text-white border-white/40',
  warning: 'bg-[#181818] text-white border-white/30',
  danger: 'bg-[#111111] text-[#D4D4D4] border-[#525252] line-through-none',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  tone?: SemanticTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide uppercase ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className = '',
  title,
  subtitle,
  actions,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <section
      className={`rounded-2xl border border-[#292929] bg-[#181818] transition-colors duration-200 hover:border-[#3A3A3A] ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#292929] px-5 py-4">
          <div>
            {title && <h2 className="text-base font-semibold tracking-tight text-white">{title}</h2>}
            {subtitle && <p className="text-xs text-[#A1A1A1] mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  badge,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  hint?: string;
  badge?: string;
  tone?: SemanticTone;
}) {
  return (
    <div className="rounded-2xl border border-[#292929] bg-[#181818] p-5 transition-colors duration-200 hover:border-[#404040]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-widest text-[#A1A1A1]">{label}</span>
        {badge && <Badge tone={tone}>{badge}</Badge>}
      </div>
      <div className="mt-3 text-3xl font-semibold tracking-tight text-white">{value}</div>
      {hint && <p className="mt-1.5 text-xs text-[#A1A1A1]">{hint}</p>}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'success';
  size?: 'sm' | 'md' | 'lg';
}) {
  // Strict monochrome button hierarchy: White buttons w/ black text, Black buttons w/ white borders
  const variants = {
    primary: 'bg-white text-black border-white hover:bg-[#E5E5E5] shadow-sm',
    success: 'bg-white text-black border-white hover:bg-[#E5E5E5] shadow-sm',
    secondary: 'bg-black text-white border-white/25 hover:border-white hover:bg-[#111111]',
    danger: 'bg-[#111111] text-white border-[#525252] hover:border-white hover:bg-[#1F1F1F]',
    ghost: 'bg-transparent text-[#A1A1A1] border-transparent hover:text-white hover:bg-[#181818]',
  };
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs min-h-[34px]',
    md: 'px-4 py-2 text-sm min-h-[40px]',
    lg: 'px-6 py-3 text-sm min-h-[46px]',
  };
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-full border font-medium tracking-tight transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function ModalDialog({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={`m-auto w-[92vw] ${maxWidth} rounded-2xl border border-[#292929] bg-[#111111] p-0 text-white shadow-2xl`}
    >
      <div className="flex items-center justify-between border-b border-[#292929] px-6 py-4">
        <h1 id={titleId} className="text-lg font-semibold tracking-tight text-white">
          {title}
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="rounded-full px-2.5 py-1 text-[#A1A1A1] hover:bg-[#181818] hover:text-white transition"
        >
          ✕
        </button>
      </div>
      <div className="max-h-[78vh] overflow-y-auto p-6">{children}</div>
    </dialog>
  );
}

export function LoadingState({ label = 'Loading workspace data...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-2xl border border-[#292929] bg-[#111111] p-10 text-[#A1A1A1]">
      <Loader2 className="h-4 w-4 animate-spin text-white" aria-hidden="true" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#404040] bg-[#111111] p-5 text-white"
    >
      <div className="flex items-center gap-3">
        <AlertCircle className="h-5 w-5 text-white shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold text-sm">Unable to load data</p>
          <p className="text-xs text-[#A1A1A1] mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#292929] bg-[#111111] p-10 text-center">
      <ShieldAlert className="h-7 w-7 text-[#A1A1A1] mb-3" aria-hidden="true" />
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#A1A1A1]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-xl border border-white/25 bg-[#111111] px-4 py-2.5 text-sm text-white"
    >
      <CheckCircle2 className="h-4 w-4 text-white shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function ScoreBar({ score, label }: { score: number; label?: string }) {
  return (
    <div className="w-full">
      {label && (
        <div className="flex justify-between text-xs text-[#A1A1A1] mb-1.5">
          <span>{label}</span>
          <span className="font-semibold text-white">{score}/100</span>
        </div>
      )}
      <div className="h-1.5 w-full rounded-full bg-[#292929] overflow-hidden">
        <div
          className="h-full rounded-full bg-white transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
        />
      </div>
    </div>
  );
}

export function SimpleBarChart({
  title,
  data,
}: {
  title: string;
  data: Array<{ label: string; value: number }>;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-widest text-[#A1A1A1] mb-4">{title}</h3>
      <div className="space-y-3">
        {data.map((item) => (
          <div key={item.label} className="grid grid-cols-[130px_1fr_40px] items-center gap-3 text-xs">
            <span className="truncate text-[#A1A1A1]">{item.label}</span>
            <div className="h-2 rounded-full bg-[#292929] overflow-hidden">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${Math.round((item.value / max) * 100)}%` }}
              />
            </div>
            <span className="text-right font-semibold text-white">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
