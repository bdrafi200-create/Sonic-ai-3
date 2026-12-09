import { useMemo, useState } from 'react';
import { Check, Cpu, Laptop, Mic, Share2, ShieldAlert, Smartphone, X } from 'lucide-react';
import { capabilityReport, detectPlatform, getNativeBridge } from '../lib/device/bridge';
import { useRuntime } from '../store/useRuntime';
import { Badge, Button, Panel } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

export default function DevicesPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const capabilities = useMemo(() => capabilityReport(), [refreshKey]);
  const platform = detectPlatform();
  const bridge = getNativeBridge();
  const notify = useRuntime((state) => state.notify);
  const log = useRuntime((state) => state.log);

  const requestMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      notify('Microphone granted', 'Permission confirmed for this site.', 'success');
      log('security', 'Microphone permission granted');
      setRefreshKey((key) => key + 1);
    } catch (error) {
      notify('Microphone blocked', error instanceof Error ? error.message : 'Permission denied.', 'error');
      log('security', 'Microphone permission denied', 'warn');
    }
  };

  const requestNotifications = async () => {
    if (!('Notification' in window)) {
      notify('Unsupported', 'This browser has no Notification API.', 'warn');
      return;
    }
    const result = await Notification.requestPermission();
    notify('Notification permission', `Status: ${result}`, result === 'granted' ? 'success' : 'warn');
    setRefreshKey((key) => key + 1);
  };

  const testClipboard = async () => {
    try {
      await navigator.clipboard.writeText(`SONIC clipboard check ${new Date().toISOString()}`);
      notify('Clipboard works', 'Wrote a test string to the clipboard.', 'success');
    } catch {
      notify('Clipboard blocked', 'The browser refused clipboard access.', 'warn');
    }
  };

  const share = async () => {
    const nav = navigator as Navigator & { share?: (data: { title: string; text: string }) => Promise<void> };
    if (!nav.share) {
      notify('No share sheet', 'This browser has no Web Share API.', 'warn');
      return;
    }
    try {
      await nav.share({ title: 'SONIC AI ULTIMATE', text: 'A holographic personal AI assistant.' });
    } catch {
      // The user cancelled the share sheet — nothing to report.
    }
  };

  return (
    <div>
      <PageHeader
        title="Devices & Control"
        description="Exactly what this build can and cannot control. A web page cannot launch apps, read your screen or move the mouse; the native shells can, with OS authorization."
        icon={<Smartphone size={18} />}
        actions={
          <>
            <Badge tone="aqua">{platform}</Badge>
            <Badge tone={bridge ? 'mint' : 'mute'}>{bridge ? `native ${bridge.platform}` : 'no native bridge'}</Badge>
          </>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <Panel className="p-4">
          <h2 className="mb-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Capability report</h2>
          <ul className="divide-y divide-white/[0.05]">
            {capabilities.map((capability) => (
              <li key={capability.id} className="flex items-start gap-2.5 py-2.5">
                <span
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${
                    capability.available ? 'border-mint/30 bg-mint/10 text-mint' : 'border-white/10 bg-white/[0.03] text-mute/60'
                  }`}
                >
                  {capability.available ? <Check size={11} /> : <X size={11} />}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink">{capability.label}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-mute">{capability.detail}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/5 pt-3">
            <Button size="sm" variant="soft" onClick={() => void requestMic()}>
              <Mic size={12} /> Test microphone
            </Button>
            <Button size="sm" variant="soft" onClick={() => void requestNotifications()}>
              Notifications
            </Button>
            <Button size="sm" variant="soft" onClick={() => void testClipboard()}>
              Clipboard
            </Button>
            <Button size="sm" variant="soft" onClick={() => void share()}>
              <Share2 size={12} /> Share
            </Button>
          </div>
        </Panel>

        <div className="space-y-3">
          <Panel className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Smartphone size={15} className="text-aqua" />
              <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Android</h2>
            </div>
            <p className="text-[11px] leading-relaxed text-mute">
              This repository ships the responsive web client, which installs to an Android home screen as a PWA and uses the same
              code. Native app launching, screen reading and Accessibility automation require the Kotlin/Compose shell, which is
              <span className="text-ink"> not included in this build</span>. The web app never claims those powers.
            </p>
            <div className="mt-2 rounded-lg border border-plasma/20 bg-plasma/[0.05] p-2.5">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-plasma">
                <ShieldAlert size={11} /> Native bridge contract
              </p>
              <pre className="mt-1.5 overflow-x-auto font-mono text-[10px] leading-relaxed text-mute">{`window.SonicNative = {
  platform: 'android' | 'desktop',
  version: string,
  launchApp?(pkg): Promise<{ ok, message }>,
  openSettings?(page): Promise<{ ok, message }>,
  readScreen?(): Promise<{ ok, text?, message }>,
  clipboardWrite?(text): Promise<{ ok, message }>,
  notify?(title, body): Promise<{ ok, message }>
}`}</pre>
              <p className="mt-1.5 text-[10px] leading-relaxed text-mute/70">
                The UI already reads this object and disables anything absent, so a native shell can be added without faking features.
              </p>
            </div>
          </Panel>

          <Panel className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Laptop size={15} className="text-aqua" />
              <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">PC / Desktop</h2>
            </div>
            <p className="text-[11px] leading-relaxed text-mute">
              The same web client runs in any desktop browser. A Tauri shell could host it and expose OS credential storage plus
              explicitly authorized automation through <span className="font-mono text-aqua/80">window.SonicNative</span>. No Tauri
              binary is built in this environment; nothing here pretends to control your desktop.
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-mute/70">
              <Cpu size={11} /> Rendering: {navigator.hardwareConcurrency ?? '?'} logical cores · {window.devicePixelRatio}× DPR
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
