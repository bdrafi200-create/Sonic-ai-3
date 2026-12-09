import { useEffect, useState } from 'react';
import { useSonic } from '../../lib/sonicApi';
import { Badge, Button, Icon } from '../ui';

type PermState = 'granted' | 'denied' | 'prompt' | 'unsupported';

const CAPABILITIES: { name: string; permission: string; how: string; web: PermState; android: string; pc: string }[] = [
  { name: 'Microphone', permission: 'microphone', how: 'Browser SpeechRecognition captures your voice; audio is processed by the browser’s speech service.', web: 'prompt', android: 'RECORD_AUDIO — runtime prompt', pc: 'Companion audio device' },
  { name: 'Notifications', permission: 'notifications', how: 'Reminders raise a desktop notification.', web: 'prompt', android: 'POST_NOTIFICATIONS — runtime prompt', pc: 'OS notification' },
  { name: 'Clipboard', permission: 'clipboard-read', how: 'Copy text to the system clipboard.', web: 'prompt', android: 'ClipboardManager', pc: 'Clipboard API' },
  { name: 'Screen capture', permission: '', how: 'You pick a screen/window; the frame stays in this device and is saved as a PNG.', web: 'prompt', android: 'MediaProjection consent', pc: 'Companion screen capture' },
  { name: 'App launch', permission: '', how: 'Starting other apps is not possible from a web page.', web: 'unsupported', android: 'Launch intents + package visibility', pc: 'Companion allow-list' },
  { name: 'File access', permission: '', how: 'Files are read only when you choose them in Documents.', web: 'granted', android: 'Storage Access Framework', pc: 'Companion allow-listed folders' },
];

export default function PermissionsPanel() {
  const { captureScreen, toast } = useSonic();
  const [states, setStates] = useState<Record<string, PermState>>({});
  const [busy, setBusy] = useState('');

  const query = async (name: string) => {
    if (!navigator.permissions?.query || !name) return 'unsupported' as PermState;
    try {
      const status = await navigator.permissions.query({ name: name as PermissionName });
      return status.state as PermState;
    } catch {
      return 'unsupported' as PermState;
    }
  };

  const refresh = async () => {
    const next: Record<string, PermState> = {};
    for (const cap of CAPABILITIES) {
      if (!cap.permission) continue;
      next[cap.permission] = await query(cap.permission);
    }
    if ('Notification' in window) next.notifications = Notification.permission === 'default' ? 'prompt' : Notification.permission as PermState;
    setStates(next);
  };

  useEffect(() => { void refresh(); }, []);

  const request = async (cap: typeof CAPABILITIES[number]) => {
    setBusy(cap.name);
    try {
      if (cap.permission === 'microphone') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        toast('Microphone access granted', 'ok');
      } else if (cap.permission === 'notifications') {
        const result = await Notification.requestPermission();
        toast(`Notification permission: ${result}`, result === 'granted' ? 'ok' : 'warn');
      } else if (cap.permission === 'clipboard-read') {
        await navigator.clipboard.writeText('SONIC AI clipboard test');
        toast('Clipboard write succeeded', 'ok');
      } else if (cap.name === 'Screen capture') {
        const message = await captureScreen();
        toast(message, 'info');
      } else if (cap.name === 'File access') {
        toast('Use Documents → Choose file to read a file.', 'info');
      } else {
        toast('This capability needs the native build.', 'warn');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Request failed', 'error');
    } finally {
      setBusy('');
      void refresh();
    }
  };

  const tone = (state: PermState) => (state === 'granted' ? 'ok' : state === 'denied' ? 'error' : state === 'unsupported' ? 'muted' : 'warn');

  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-slate-400">
        Every permission is explained before it is requested. Nothing is granted silently, and the browser build can only do what a web page is allowed to do — the Android and PC rows show what their native builds add.
      </p>
      <ul className="space-y-2">
        {CAPABILITIES.map((cap) => {
          const state = cap.permission ? (states[cap.permission] ?? 'prompt') : (cap.web as PermState);
          return (
            <li key={cap.name} className="glass-soft p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-medium text-slate-100">{cap.name}</p>
                    <Badge tone={tone(state)}>{state}</Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{cap.how}</p>
                  <div className="mt-1.5 grid gap-1 text-[10px] text-slate-500 sm:grid-cols-2">
                    <span>Android: {cap.android}</span>
                    <span>PC: {cap.pc}</span>
                  </div>
                </div>
                <Button size="sm" variant="subtle" onClick={() => void request(cap)} disabled={busy === cap.name || cap.web === 'unsupported'}>
                  <Icon name={cap.web === 'unsupported' ? 'alert' : 'shield'} className="h-3.5 w-3.5" />
                  {busy === cap.name ? 'Requesting…' : cap.web === 'unsupported' ? 'Native only' : 'Request'}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <Button size="sm" variant="ghost" onClick={() => void refresh()}><Icon name="refresh" className="h-3.5 w-3.5" />Refresh status</Button>
    </div>
  );
}
