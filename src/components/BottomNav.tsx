import type { PanelId } from '../lib/types';
import { Icon } from './ui';

const ITEMS: { id: PanelId; label: string; icon: string }[] = [
  { id: 'agents', label: 'Agents', icon: 'cpu' },
  { id: 'visual', label: 'Visual Hub', icon: 'grid' },
  { id: 'gesture', label: 'Gesture', icon: 'layers' },
  { id: 'documents', label: 'Voice', icon: 'mic' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

export default function BottomNav({ active, onSelect }: { active: PanelId; onSelect: (panel: PanelId) => void }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-abyss/95 backdrop-blur-xl md:hidden" aria-label="Primary">
      <ul className="mx-auto grid max-w-md grid-cols-5 px-1 pb-[env(safe-area-inset-bottom)] pt-1">
        {ITEMS.map((item) => {
          const isActive = active === item.id;
          return (
            <li key={item.label}>
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full flex-col items-center gap-1 rounded-xl px-1 py-1.5 transition ${isActive ? 'text-cyan-300' : 'text-slate-500 hover:text-slate-300'}`}
              >
                <span className={`grid h-8 w-8 place-items-center rounded-lg ${isActive ? 'bg-cyan-400/15' : ''}`}>
                  <Icon name={item.icon} className="h-4 w-4" />
                </span>
                <span className="text-[9.5px] font-medium uppercase tracking-wider">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
