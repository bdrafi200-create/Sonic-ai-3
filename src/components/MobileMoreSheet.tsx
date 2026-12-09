import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { NAV_ITEMS } from '../nav';
import { IconButton } from './ui/kit';

export function MobileMoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end lg:hidden">
      <button type="button" aria-label="Close navigation" onClick={onClose} className="absolute inset-0 bg-void/75 backdrop-blur-sm" />
      <div className="glass-strong relative max-h-[80dvh] w-full overflow-y-auto rounded-t-3xl border-white/10 p-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-ink">All systems</p>
          <IconButton label="Close" onClick={onClose} className="h-8 w-8">
            <X size={15} />
          </IconButton>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium ${
                    isActive ? 'border-aqua/30 bg-aqua/10 text-aqua' : 'border-white/8 bg-white/[0.03] text-mute'
                  }`
                }
              >
                <Icon size={16} />
                {item.label}
              </NavLink>
            );
          })}
        </div>
      </div>
    </div>
  );
}
