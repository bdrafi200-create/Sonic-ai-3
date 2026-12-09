import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { X } from 'lucide-react';

type Tone = 'aqua' | 'mint' | 'plasma' | 'coral' | 'mute';

const toneClasses: Record<Tone, string> = {
  aqua: 'border-aqua/30 bg-aqua/10 text-aqua',
  mint: 'border-mint/30 bg-mint/10 text-mint',
  plasma: 'border-plasma/30 bg-plasma/10 text-plasma',
  coral: 'border-coral/30 bg-coral/10 text-coral',
  mute: 'border-white/10 bg-white/5 text-mute',
};

export function Panel({
  children,
  className = '',
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'aside';
}) {
  return <Tag className={`glass rounded-2xl ${className}`}>{children}</Tag>;
}

export function PanelHeader({ title, hint, icon, action }: { title: string; hint?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/5 px-4 py-3 sm:px-5">
      <div className="flex items-center gap-2.5">
        {icon ? <span className="text-aqua">{icon}</span> : null}
        <div>
          <h2 className="font-display text-[13px] font-semibold uppercase tracking-[0.18em] text-ink/90">{title}</h2>
          {hint ? <p className="mt-0.5 text-xs text-mute">{hint}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

export function Badge({ children, tone = 'mute', className = '' }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Button({
  variant = 'soft',
  size = 'md',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'soft' | 'ghost' | 'danger'; size?: 'sm' | 'md' }) {
  const variants = {
    primary: 'bg-aqua text-[#03141a] hover:bg-aqua/90 shadow-[0_0_24px_-8px_rgba(54,221,242,0.9)]',
    soft: 'bg-white/[0.06] text-ink border border-white/10 hover:bg-white/[0.11]',
    ghost: 'text-mute hover:text-ink hover:bg-white/[0.06]',
    danger: 'bg-coral/15 text-coral border border-coral/30 hover:bg-coral/25',
  } as const;
  const sizes = { sm: 'px-2.5 py-1.5 text-xs', md: 'px-4 py-2 text-sm' } as const;
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-mute transition-colors hover:border-aqua/30 hover:text-aqua disabled:opacity-40 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-xs leading-relaxed text-mute/80">{hint}</span> : null}
    </label>
  );
}

const inputBase =
  'w-full rounded-xl border border-white/10 bg-[#08121d]/80 px-3 py-2 text-sm text-ink placeholder:text-mute/60 transition-colors focus:border-aqua/50 focus:outline-none';

export function TextInput({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${inputBase} ${className}`} {...rest} />;
}

export function Textarea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputBase} resize-y leading-relaxed ${className}`} {...rest} />;
}

export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${inputBase} appearance-none bg-[#08121d] ${className}`} {...rest}>
      {children}
    </select>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink">{label}</p>
        {hint ? <p className="mt-0.5 text-xs leading-relaxed text-mute">{hint}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors ${
          checked ? 'border-aqua/50 bg-aqua/30' : 'border-white/15 bg-white/5'
        } disabled:opacity-40`}
      >
        <span
          className={`absolute top-0.5 h-4.5 w-4.5 rounded-full transition-transform ${
            checked ? 'translate-x-[22px] bg-aqua' : 'translate-x-0.5 bg-mute'
          }`}
          style={{ height: 18, width: 18 }}
        />
      </button>
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  return (
    <div className="py-1.5">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-mute">{label}</span>
        <span className="font-mono text-aqua">{format ? format(value) : value}</span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-aqua"
      />
    </div>
  );
}

export function Stat({ label, value, hint, tone = 'aqua' }: { label: string; value: ReactNode; hint?: string; tone?: Tone }) {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.025] px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mute">{label}</p>
      <p className={`mt-1 font-display text-lg font-semibold ${tone === 'coral' ? 'text-coral' : tone === 'mint' ? 'text-mint' : tone === 'plasma' ? 'text-plasma' : 'text-ink'}`}>
        {value}
      </p>
      {hint ? <p className="mt-0.5 truncate text-[11px] text-mute/80">{hint}</p> : null}
    </div>
  );
}

export function ProgressBar({ value, tone = 'aqua' }: { value: number; tone?: Tone }) {
  const bar = tone === 'mint' ? 'bg-mint' : tone === 'coral' ? 'bg-coral' : tone === 'plasma' ? 'bg-plasma' : 'bg-aqua';
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${bar} transition-[width] duration-500`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-aqua/30 border-t-aqua ${className}`}
      aria-hidden="true"
    />
  );
}

export function EmptyState({ icon, title, hint, action }: { icon?: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {icon ? <div className="mb-1 text-mute/60">{icon}</div> : null}
      <p className="font-display text-sm font-semibold text-ink">{title}</p>
      {hint ? <p className="max-w-sm text-xs leading-relaxed text-mute">{hint}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-void/80 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="presentation">
      <button type="button" aria-label="Close dialog" className="absolute inset-0 h-full w-full cursor-default" onClick={onClose} tabIndex={-1} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`glass-strong relative z-10 max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl border-white/10 p-5 sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
          <IconButton label="Close" onClick={onClose} className="h-8 w-8">
            <X size={16} />
          </IconButton>
        </div>
        <div className="text-sm text-mute">{children}</div>
        {footer ? <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1.5 rounded-xl border border-white/5 bg-white/[0.025] p-1">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            value === tab.id ? 'bg-aqua/15 text-aqua' : 'text-mute hover:text-ink'
          }`}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/5 py-2 last:border-0">
      <span className="text-xs text-mute">{label}</span>
      <span className="max-w-[65%] text-right text-xs font-medium text-ink/90">{value}</span>
    </div>
  );
}
