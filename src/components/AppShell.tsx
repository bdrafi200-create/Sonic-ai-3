import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronRight,
  Menu,
  Mic,
  MoreHorizontal,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { GROUP_LABELS, MOBILE_PRIMARY, NAV_ITEMS, ROUTE_META } from '../nav';
import { useRuntime } from '../store/useRuntime';
import { useChatStore } from '../store/useChatStore';
import { useVault } from '../store/useVault';
import { useSettings } from '../store/useSettings';
import { Badge } from './ui/kit';
import { NotificationsDrawer } from './NotificationsDrawer';
import { MobileMoreSheet } from './MobileMoreSheet';
import { timeAgo } from '../lib/format';
import { registerCommandHost } from '../lib/commands/host';
import { useReminderScheduler } from '../hooks/useReminderScheduler';

function Sidebar() {
  const hasKey = useVault((state) => state.hasKey);
  const demo = useSettings((state) => state.demoMode);
  const groups: Array<'core' | 'knowledge' | 'system'> = ['core', 'knowledge', 'system'];

  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-white/[0.06] bg-[#060d15]/70 px-4 py-5 backdrop-blur-xl lg:flex">
      <div className="flex items-center gap-3 px-1.5">
        <div className="relative grid h-10 w-10 place-items-center rounded-2xl border border-aqua/30 bg-gradient-to-br from-aqua/25 via-plasma/15 to-transparent">
          <span className="font-display text-lg font-bold text-aqua neon-text">S</span>
          <span className="absolute inset-0 rounded-2xl border border-aqua/10" />
        </div>
        <div>
          <p className="font-display text-base font-bold leading-none tracking-[0.12em] text-ink">SONIC</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.32em] text-mute">AI Ultimate</p>
        </div>
      </div>

      <nav className="mt-7 flex-1 space-y-5 overflow-y-auto pr-1" aria-label="Primary">
        {groups.map((group) => (
          <div key={group}>
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-mute/60">
              {GROUP_LABELS[group]}
            </p>
            <ul className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors ${
                          isActive
                            ? 'bg-aqua/10 text-aqua shadow-[inset_2px_0_0_0_rgba(54,221,242,0.9)]'
                            : 'text-mute hover:bg-white/[0.04] hover:text-ink'
                        }`
                      }
                    >
                      <Icon size={16} className="shrink-0 opacity-80" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-4 space-y-2 rounded-xl border border-white/5 bg-white/[0.025] p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mute">AI provider</span>
          <Badge tone={hasKey ? 'mint' : demo ? 'plasma' : 'coral'}>{hasKey ? 'Key set' : demo ? 'Demo' : 'No key'}</Badge>
        </div>
        <p className="text-[11px] leading-relaxed text-mute/80">
          {hasKey ? 'Your key stays in this browser.' : demo ? 'Replies are simulated.' : 'Add a free Gemini key to enable AI.'}
        </p>
      </div>
    </aside>
  );
}

function MobileHeader({ onBell, onMore, unread }: { onBell: () => void; onMore: () => void; unread: number }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-white/[0.06] bg-[#050a11]/85 px-3 backdrop-blur-xl lg:hidden">
      <div className="flex items-center gap-2.5">
        <div className="grid h-8 w-8 place-items-center rounded-xl border border-aqua/30 bg-gradient-to-br from-aqua/25 to-plasma/10">
          <span className="font-display text-sm font-bold text-aqua">S</span>
        </div>
        <div>
          <p className="font-display text-[13px] font-bold leading-none tracking-[0.14em] text-ink">SONIC AI</p>
          <p className="mt-0.5 text-[9px] uppercase tracking-[0.26em] text-mute">Ultimate</p>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
          onClick={onBell}
          className="relative grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-mute"
        >
          <Bell size={16} />
          {unread ? <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-coral" /> : null}
        </button>
        <button
          type="button"
          aria-label="More navigation"
          onClick={onMore}
          className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-mute"
        >
          <Menu size={16} />
        </button>
      </div>
    </header>
  );
}

function DesktopTopBar({ onBell, unread }: { onBell: () => void; unread: number }) {
  const location = useLocation();
  const meta = ROUTE_META[location.pathname];
  const voiceState = useRuntime((state) => state.voiceState);
  const model = useSettings((state) => state.model);
  const demo = useSettings((state) => state.demoMode);
  const hasKey = useVault((state) => state.hasKey);

  return (
    <header className="sticky top-0 z-30 hidden h-14 items-center justify-between gap-4 border-b border-white/[0.06] bg-[#050a11]/70 px-6 backdrop-blur-xl lg:flex">
      <div className="flex min-w-0 items-center gap-2 text-xs">
        <span className="font-display font-semibold uppercase tracking-[0.2em] text-mute/70">SONIC</span>
        <ChevronRight size={13} className="text-mute/40" />
        <span className="truncate font-medium text-ink/90">{meta?.title ?? 'Workspace'}</span>
        {meta?.subtitle ? <span className="hidden truncate text-mute/70 xl:inline">· {meta.subtitle}</span> : null}
      </div>
      <div className="flex items-center gap-2">
        <Badge tone={voiceState === 'idle' ? 'mute' : 'mint'}>{voiceState}</Badge>
        <Badge tone={demo ? 'plasma' : hasKey ? 'aqua' : 'coral'}>{demo ? 'demo mode' : hasKey ? model.replace('gemini-', 'gemini ') : 'no key'}</Badge>
        <button
          type="button"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
          onClick={onBell}
          className="relative grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-mute transition-colors hover:text-aqua"
        >
          <Bell size={16} />
          {unread ? <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-coral" /> : null}
        </button>
        <NavLink
          to="/security"
          aria-label="Security center"
          className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-mute transition-colors hover:text-aqua"
        >
          <ShieldCheck size={16} />
        </NavLink>
        <NavLink
          to="/settings"
          aria-label="Settings"
          className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-mute transition-colors hover:text-aqua"
        >
          <SettingsIcon size={16} />
        </NavLink>
      </div>
    </header>
  );
}

function MobileNav({ onMore }: { onMore: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.07] bg-[#060d15]/92 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-1.5 backdrop-blur-xl lg:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between">
        {NAV_ITEMS.filter((item) => MOBILE_PRIMARY.includes(item.to)).map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <li key={item.to} className="flex-1">
              <button
                type="button"
                onClick={() => navigate(item.to)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-aqua' : 'text-mute'
                }`}
              >
                <Icon size={19} />
                {item.short ?? item.label}
              </button>
            </li>
          );
        })}
        <li className="flex-1">
          <button
            type="button"
            onClick={onMore}
            className="flex w-full flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold text-mute"
          >
            <MoreHorizontal size={19} />
            More
          </button>
        </li>
      </ul>
    </nav>
  );
}

function FloatingMic() {
  const navigate = useNavigate();
  const location = useLocation();
  // The assistant screen already has its own microphone control.
  if (location.pathname === '/assistant') return null;
  return (
    <button
      type="button"
      onClick={() => navigate('/assistant?listen=1')}
      aria-label="Start voice assistant"
      className="fixed bottom-24 right-4 z-30 grid h-14 w-14 place-items-center rounded-full border border-aqua/40 bg-gradient-to-br from-aqua/90 to-plasma/80 text-[#03141a] shadow-[0_12px_36px_-10px_rgba(54,221,242,0.85)] transition-transform active:scale-95 lg:hidden"
    >
      <Mic size={22} strokeWidth={2.4} />
      <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-aqua/25 [animation-duration:3.4s]" />
    </button>
  );
}

function Toast() {
  const latest = useRuntime((state) => state.notifications[0]);
  const [visible, setVisible] = useState<typeof latest | null>(null);

  useEffect(() => {
    if (!latest) return;
    setVisible(latest);
    const timer = window.setTimeout(() => setVisible(null), 4200);
    return () => window.clearTimeout(timer);
  }, [latest?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!visible) return null;
  const tone =
    visible.level === 'error' ? 'border-coral/40 text-coral' : visible.level === 'warn' ? 'border-plasma/40 text-plasma' : visible.level === 'success' ? 'border-mint/40 text-mint' : 'border-aqua/40 text-aqua';
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 lg:bottom-6 lg:justify-end lg:px-6">
      <div className={`glass-strong pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl border px-3.5 py-2.5 ${tone}`}>
        <Sparkles size={15} className="mt-0.5 shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink">{visible.title}</p>
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-mute">{visible.body}</p>
        </div>
      </div>
    </div>
  );
}

export default function AppShell() {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const unread = useRuntime((state) => state.notifications.filter((notification) => !notification.read).length);
  const loadConversations = useChatStore((state) => state.load);
  const stopChat = useChatStore((state) => state.stop);
  const refreshVault = useVault((state) => state.refresh);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    void loadConversations();
    void refreshVault();
  }, [loadConversations, refreshVault]);

  // Command handlers navigate and stop generation through this host bridge.
  useEffect(() => {
    registerCommandHost({ navigate, stopChat });
  }, [navigate, stopChat]);

  useReminderScheduler();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="relative z-10 min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <Sidebar />
      <div className="flex min-h-dvh min-w-0 flex-col">
        <MobileHeader
          unread={unread}
          onBell={() => setNotificationsOpen(true)}
          onMore={() => setMoreOpen(true)}
        />
        <DesktopTopBar unread={unread} onBell={() => setNotificationsOpen(true)} />
        <main className="mx-auto w-full max-w-[1560px] flex-1 px-3 pb-28 pt-4 sm:px-5 lg:px-7 lg:pb-10">
          <Outlet />
        </main>
      </div>
      <MobileNav onMore={() => setMoreOpen(true)} />
      <FloatingMic />
      <NotificationsDrawer open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
      <MobileMoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
      <Toast />
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  icon,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {icon ? <div className="mt-0.5 grid h-9 w-9 place-items-center rounded-xl border border-aqua/20 bg-aqua/5 text-aqua">{icon}</div> : null}
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl">{title}</h1>
          {description ? <p className="mt-1 max-w-2xl text-xs leading-relaxed text-mute sm:text-sm">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function InlineNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-plasma/25 bg-plasma/[0.07] px-3.5 py-2.5 text-[11px] leading-relaxed text-mute">
      {children}
    </div>
  );
}

export function LastUpdated({ at }: { at: number }) {
  return <span className="text-[11px] text-mute/70">Updated {timeAgo(at)}</span>;
}


