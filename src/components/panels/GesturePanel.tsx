import { useRef, useState } from 'react';
import { useSonic } from '../../lib/sonicApi';
import type { PanelId } from '../../lib/types';
import { Badge, Button, Icon } from '../ui';

type Dir = 'up' | 'down' | 'left' | 'right' | 'tap';

const MAP: Record<Dir, { label: string; action: string; run: (open: (p: PanelId) => void, voiceStart: () => void) => void }> = {
  up: { label: 'Swipe up', action: 'Open Visual Hub', run: (open) => open('visual') },
  down: { label: 'Swipe down', action: 'Open Agents', run: (open) => open('agents') },
  left: { label: 'Swipe left', action: 'Open Memory', run: (open) => open('memory') },
  right: { label: 'Swipe right', action: 'Open Settings', run: (open) => open('settings') },
  tap: { label: 'Tap', action: 'Start listening', run: (_open, voiceStart) => voiceStart() },
};

export default function GesturePanel() {
  const { openPanel, voice, toast } = useSonic();
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const [last, setLast] = useState<Dir | null>(null);

  const finish = (x: number, y: number) => {
    if (!start.current) return;
    const dx = x - start.current.x;
    const dy = y - start.current.y;
    const distance = Math.hypot(dx, dy);
    let dir: Dir;
    if (distance < 24) dir = 'tap';
    else if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 'right' : 'left';
    else dir = dy > 0 ? 'down' : 'up';
    setLast(dir);
    MAP[dir].run(openPanel, voice.start);
    toast(`${MAP[dir].label} → ${MAP[dir].action}`, 'info');
    start.current = null;
  };

  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-slate-400">
        Gesture control for the app itself: swipe on the pad to open a panel, tap to start listening. It uses pointer events, so it works with a finger on Android, a trackpad or a mouse — no camera permission and no background tracking.
      </p>

      <div
        role="application"
        aria-label="Gesture pad"
        tabIndex={0}
        onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY, t: Date.now() }; }}
        onPointerUp={(e) => finish(e.clientX, e.clientY)}
        onPointerLeave={() => { start.current = null; }}
        onKeyDown={(e) => {
          const map: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'tap' };
          if (map[e.key]) { e.preventDefault(); setLast(map[e.key]); MAP[map[e.key]].run(openPanel, voice.start); }
        }}
        className="relative grid h-56 touch-none select-none place-items-center rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-cyan-400/[0.06] via-transparent to-sky-500/[0.06] outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40"
      >
        <div className="grid-bg absolute inset-0 rounded-2xl opacity-40" />
        <div className="relative flex flex-col items-center gap-1 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full border border-cyan-400/30 bg-black/40 text-cyan-300"><Icon name="layers" className="h-5 w-5" /></span>
          <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Swipe here</p>
          <p className="text-[10px] text-slate-600">or use arrow keys · Enter = tap</p>
        </div>
        {last && <span className="absolute bottom-2 right-3 text-[10px] uppercase tracking-wider text-cyan-300">last: {last}</span>}
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {(Object.keys(MAP) as Dir[]).map((dir) => (
          <li key={dir} className="glass-soft flex items-center justify-between gap-2 p-2.5">
            <div>
              <p className="text-[12px] text-slate-200">{MAP[dir].label}</p>
              <p className="text-[10.5px] text-slate-500">{MAP[dir].action}</p>
            </div>
            <div className="flex items-center gap-1.5">
              {last === dir && <Badge tone="info">last</Badge>}
              <Button size="sm" variant="ghost" onClick={() => { setLast(dir); MAP[dir].run(openPanel, voice.start); }}>
                <Icon name="play" className="h-3 w-3" />Run
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-slate-500">Camera-based hand tracking is not implemented — SONIC does not claim a capability it does not have.</p>
    </div>
  );
}
