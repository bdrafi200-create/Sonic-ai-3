import { Bell, Check, Trash2, X } from 'lucide-react';
import { useRuntime } from '../store/useRuntime';
import { timeAgo } from '../lib/format';
import { Badge, Button, IconButton } from './ui/kit';

const dot: Record<string, string> = {
  info: 'bg-aqua',
  success: 'bg-mint',
  warn: 'bg-plasma',
  error: 'bg-coral',
};

export function NotificationsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const notifications = useRuntime((state) => state.notifications);
  const markAllRead = useRuntime((state) => state.markAllRead);
  const clear = useRuntime((state) => state.clearNotifications);
  const unread = notifications.filter((notification) => !notification.read).length;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close notifications" onClick={onClose} className="absolute inset-0 bg-void/70 backdrop-blur-sm" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        className="glass-strong relative flex h-full w-full max-w-sm flex-col border-l border-white/10"
      >
        <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell size={16} className="text-aqua" />
            <h2 className="font-display text-sm font-semibold text-ink">Notifications</h2>
            {unread ? <Badge tone="coral">{unread} new</Badge> : null}
          </div>
          <IconButton label="Close notifications" onClick={onClose} className="h-8 w-8">
            <X size={15} />
          </IconButton>
        </div>

        <div className="flex items-center gap-2 border-b border-white/5 px-4 py-2">
          <Button size="sm" variant="ghost" onClick={markAllRead} disabled={!unread}>
            <Check size={13} /> Mark all read
          </Button>
          <Button size="sm" variant="ghost" onClick={clear} disabled={notifications.length === 0}>
            <Trash2 size={13} /> Clear
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3">
          {notifications.length === 0 ? (
            <p className="px-2 py-10 text-center text-xs text-mute">No notifications yet. Agent runs and security events appear here.</p>
          ) : (
            <ul className="space-y-2">
              {notifications.map((notification) => (
                <li key={notification.id} className="rounded-xl border border-white/5 bg-white/[0.025] px-3 py-2.5">
                  <div className="flex items-start gap-2">
                    <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot[notification.level]}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-ink">{notification.title}</p>
                        <span className="shrink-0 text-[10px] text-mute/70">{timeAgo(notification.at)}</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-mute">{notification.body}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
