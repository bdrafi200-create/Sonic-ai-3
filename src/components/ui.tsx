import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { useEffect } from 'react';

const PATHS: Record<string, string> = {
  memory: 'M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M6 6h12v12H6zM9.5 9.5h5v5h-5z',
  skills: 'M13 2 3 14h7l-1 8 10-12h-7l1-8z',
  character: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 10h.01M15 10h.01M8.5 14.5a4 4 0 0 0 7 0',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 7a2 2 0 1 0 0.01 0zM9 17a2 2 0 1 0 0.01 0z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  send: 'M4 12l16-8-6 16-3-7-7-1z',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13',
  play: 'M7 4l12 8-12 8z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M6 6h12v12H6z',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4',
  code: 'M9 8 5 12l4 4M15 8l4 4-4 4',
  doc: 'M7 3h7l4 4v14H7zM14 3v4h4',
  key: 'M15 7a4 4 0 1 0-3.5 4L4 18v3h3l7.5-7.5A4 4 0 0 0 15 7z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  bell: 'M18 16V11a6 6 0 1 0-12 0v5l-2 3h16zM10 22h4',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  check: 'M5 13l4 4L19 7',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  download: 'M12 4v10M8 11l4 4 4-4M5 20h14',
  upload: 'M12 20V10M8 13l4-4 4 4M5 4h14',
  sparkles: 'M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  refresh: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  chevron: 'M9 6l6 6-6 6',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  volume: 'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6',
  volumeOff: 'M4 9v6h4l5 4V5L8 9zM17 9l4 6M21 9l-4 6',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M6 6 4.5 4.5M19.5 19.5 18 18M18 6l1.5-1.5M4.5 19.5 6 18M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  bolt: 'M13 2 3 14h7l-1 8 10-12h-7l1-8z',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  terminal: 'M4 6h16v12H4zM7 10l2 2-2 2M12 14h5',
  cpu: 'M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M6 6h12v12H6z',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  pin: 'M12 21s7-6.5 7-11a7 7 0 1 0-14 0c0 4.5 7 11 7 11zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
};

export function Icon({ name, className = 'h-4 w-4' }: { name: keyof typeof PATHS | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={PATHS[name] ?? PATHS.sparkles} />
    </svg>
  );
}

type Variant = 'primary' | 'ghost' | 'subtle' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 font-semibold shadow-[0_10px_30px_-12px_rgba(34,211,238,0.8)] hover:from-cyan-300 hover:to-sky-400',
  ghost: 'text-slate-300 hover:bg-white/[0.06] hover:text-white',
  subtle: 'bg-white/[0.05] text-slate-200 border border-white/10 hover:bg-white/[0.09]',
  danger: 'bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25',
  outline: 'border border-cyan-400/40 text-cyan-200 hover:bg-cyan-400/10',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-3.5 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-sm gap-2 rounded-xl',
};

export function Button({ variant = 'ghost', size = 'md', className = '', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center transition disabled:cursor-not-allowed disabled:opacity-45 focus-ring ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({ tone = 'muted', children, dot = false }: { tone?: 'muted' | 'ok' | 'warn' | 'error' | 'info'; children: ReactNode; dot?: boolean }) {
  const tones = {
    muted: 'border-white/10 text-slate-300 bg-white/[0.04]',
    ok: 'border-emerald-400/30 text-emerald-300 bg-emerald-400/10',
    warn: 'border-amber-400/30 text-amber-300 bg-amber-400/10',
    error: 'border-rose-400/30 text-rose-300 bg-rose-400/10',
    info: 'border-cyan-400/30 text-cyan-300 bg-cyan-400/10',
  } as const;
  const dots = { muted: 'bg-slate-400', ok: 'bg-emerald-400', warn: 'bg-amber-400', error: 'bg-rose-400', info: 'bg-cyan-400' } as const;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${tones[tone]}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dots[tone]} ${tone === 'ok' || tone === 'info' ? 'animate-pulse' : ''}`} />}
      {children}
    </span>
  );
}

export function Panel({ title, icon, action, children, className = '', bodyClassName = '' }: {
  title?: string; icon?: string; action?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string;
}) {
  return (
    <section className={`glass flex min-h-0 flex-col ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5">
          <div className="flex items-center gap-2">
            {icon && <Icon name={icon} className="h-3.5 w-3.5 text-cyan-300/80" />}
            <h2 className="label">{title}</h2>
          </div>
          {action}
        </header>
      )}
      <div className={`min-h-0 flex-1 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="label block">{label}</span>
      {children}
      {hint && <span className="block text-[11px] leading-snug text-slate-500">{hint}</span>}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input ${props.className ?? ''}`} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`input resize-y ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`input ${props.className ?? ''}`} />;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition focus-ring ${checked ? 'border-cyan-400/60 bg-cyan-400/30' : 'border-white/15 bg-white/5'}`}
    >
      <span className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} style={{ height: 18, width: 18 }} />
    </button>
  );
}

export function Modal({ open, onClose, title, icon, children, wide = false }: {
  open: boolean; onClose: () => void; title: string; icon?: string; children: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close panel" onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className={`glass relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl ${wide ? 'sm:max-w-5xl' : 'sm:max-w-2xl'}`}>
        <header className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
          <div className="flex items-center gap-2">
            {icon && <Icon name={icon} className="h-4 w-4 text-cyan-300" />}
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-slate-100">{title}</h2>
          </div>
          <Button size="sm" variant="ghost" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </Button>
        </header>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

export function Empty({ icon = 'sparkles', title, children }: { icon?: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-cyan-300/70"><Icon name={icon} className="h-5 w-5" /></div>
      <p className="text-sm font-medium text-slate-300">{title}</p>
      {children && <p className="max-w-sm text-xs leading-relaxed text-slate-500">{children}</p>}
    </div>
  );
}

export function Progress({ value, tone = 'cyan' }: { value: number; tone?: 'cyan' | 'emerald' | 'rose' }) {
  const colors = { cyan: 'bg-cyan-400', emerald: 'bg-emerald-400', rose: 'bg-rose-400' } as const;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className={`h-full rounded-full transition-all ${colors[tone]}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-white/[0.05] py-1.5 last:border-0">
      <span className="text-[11px] uppercase tracking-wider text-slate-500">{label}</span>
      <span className="text-right text-xs text-slate-200">{value}</span>
    </div>
  );
}
