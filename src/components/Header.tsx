import { useApp } from '../lib/store';
import type { PanelId } from '../lib/types';
import { useSonic } from '../lib/sonicApi';
import { Badge, Button, Icon } from './ui';

export default function Header({ onOpen }: { onOpen: (panel: PanelId) => void }) {
  const { state, patchSettings } = useApp();
  const { voice } = useSonic();
  const providerReady = state.keys.length > 0;
  const online = typeof navigator === 'undefined' ? true : navigator.onLine;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-abyss/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1800px] items-center gap-3 px-3 sm:px-4">
        <div className="flex items-center gap-2.5">
          <span className="relative grid h-8 w-8 place-items-center rounded-xl border border-cyan-400/30 bg-cyan-400/10">
            <Icon name="bolt" className="h-4 w-4 text-cyan-300" />
            <span className="absolute inset-0 rounded-xl bg-cyan-400/10 blur-md" />
          </span>
          <div className="leading-none">
            <p className="font-display text-sm font-semibold tracking-[0.18em] text-slate-100">SONIC <span className="text-cyan-300">AI</span></p>
            <p className="mt-0.5 text-[9px] uppercase tracking-[0.22em] text-slate-500">Ultimate</p>
          </div>
        </div>

        <nav className="ml-4 hidden items-center gap-1 lg:flex">
          {(['memory', 'skills', 'character', 'visual', 'agents'] as const).map((panel) => (
            <button
              key={panel}
              type="button"
              onClick={() => onOpen(panel)}
              className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-100"
            >
              {panel}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <div className="hidden items-center gap-1.5 md:flex">
            <Badge tone="ok" dot>System</Badge>
            <Badge tone={providerReady ? 'info' : 'warn'} dot>{providerReady ? 'AI ready' : 'Key unconfigured'}</Badge>
            <Badge tone={online ? 'ok' : 'error'} dot>{online ? 'Online' : 'Offline'}</Badge>
          </div>

          <Button size="sm" variant="ghost" aria-label="Voice output" onClick={() => patchSettings({ muted: !state.settings.muted })}>
            <Icon name={state.settings.muted ? 'volumeOff' : 'volume'} />
          </Button>
          <Button size="sm" variant="ghost" aria-label="Toggle theme" onClick={() => patchSettings({ theme: state.settings.theme === 'dark' ? 'light' : 'dark' })}>
            <Icon name={state.settings.theme === 'dark' ? 'sun' : 'moon'} />
          </Button>
          <Button size="sm" variant="ghost" aria-label="Reminders" onClick={() => onOpen('reminders')}>
            <Icon name="bell" />
          </Button>
          <Button size="sm" variant="ghost" aria-label="API keys" onClick={() => onOpen('keys')}>
            <Icon name="key" />
          </Button>
          <Button size="sm" variant="ghost" aria-label="Settings" onClick={() => onOpen('settings')}>
            <Icon name="settings" />
          </Button>
          <Button size="sm" variant="subtle" aria-label="About SONIC AI" onClick={() => onOpen('about')}>
            <Icon name="user" />
            <span className="hidden sm:inline">{voice.listening ? 'Listening' : 'Profile'}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
