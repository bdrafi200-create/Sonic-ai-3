import { useEffect } from 'react';
import { dueReminders, listReminders, markFired } from '../lib/reminders/store';
import { useRuntime } from '../store/useRuntime';
import { useSettings } from '../store/useSettings';

/**
 * Local reminder scheduler.
 *
 * Runs only while the app is open in a tab — a browser cannot wake itself in the
 * background. Each tick checks IndexedDB, raises an in-app notification (plus a
 * system notification when the user enabled it and granted permission), then
 * reschedules repeating reminders or disables one-shot ones.
 */
export function useReminderScheduler(): void {
  useEffect(() => {
    let stopped = false;

    const tick = async () => {
      if (stopped) return;
      try {
        const due = dueReminders(await listReminders());
        for (const reminder of due) {
          if (stopped) return;
          const runtime = useRuntime.getState();
          runtime.notify('Reminder', reminder.text, 'info');
          runtime.log('system', `Reminder fired: ${reminder.text}`);
          if (
            useSettings.getState().desktopNotifications &&
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          ) {
            new Notification('SONIC AI reminder', { body: reminder.text });
          }
          await markFired(reminder);
        }
      } catch {
        // Storage unavailable (private mode) — reminders simply do not fire.
      }
    };

    void tick();
    const timer = window.setInterval(() => void tick(), 15_000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, []);
}
