/**
 * Device capability layer.
 *
 * The web build can only use browser APIs. Native shells (the Android Kotlin
 * app and the Tauri desktop shell) inject `window.SonicNative` with the same
 * contract; when that bridge is absent every native-only capability reports as
 * unavailable instead of pretending to work.
 */

export interface NativeBridge {
  platform: 'android' | 'desktop';
  version: string;
  launchApp?: (packageOrPath: string) => Promise<{ ok: boolean; message: string }>;
  openSettings?: (page: string) => Promise<{ ok: boolean; message: string }>;
  readScreen?: () => Promise<{ ok: boolean; text?: string; message: string }>;
  clipboardWrite?: (text: string) => Promise<{ ok: boolean; message: string }>;
  notify?: (title: string, body: string) => Promise<{ ok: boolean; message: string }>;
}

declare global {
  interface Window {
    SonicNative?: NativeBridge;
  }
}

export type Platform = 'android' | 'ios' | 'desktop';

export function getNativeBridge(): NativeBridge | null {
  return typeof window !== 'undefined' ? window.SonicNative ?? null : null;
}

export function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  return 'desktop';
}

export interface Capability {
  id: string;
  label: string;
  available: boolean;
  detail: string;
}

export function capabilityReport(): Capability[] {
  const bridge = getNativeBridge();
  const nav = navigator as Navigator & { share?: unknown; deviceMemory?: number };
  const has = (condition: boolean, detail: string): { available: boolean; detail: string } =>
    condition ? { available: true, detail } : { available: false, detail };

  return [
    { id: 'microphone', label: 'Microphone input', ...has(Boolean(navigator.mediaDevices?.getUserMedia), 'Permission prompt on first use.') },
    {
      id: 'speech',
      label: 'Speech recognition',
      ...has(
        Boolean((window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition),
        'Provided by the browser; runs only while this tab is open.',
      ),
    },
    { id: 'speech-synthesis', label: 'Speech output', ...has('speechSynthesis' in window, 'System voices, no network required.') },
    { id: 'clipboard', label: 'Clipboard', ...has(Boolean(navigator.clipboard), 'Requires a user gesture and permission.') },
    { id: 'notifications', label: 'System notifications', ...has('Notification' in window, 'Ask for permission before the first alert.') },
    { id: 'files', label: 'File access', ...has(typeof FileReader !== 'undefined', 'Files stay in this browser; nothing is uploaded except to the AI provider you call.') },
    { id: 'share', label: 'Native share sheet', ...has(Boolean(nav.share), 'Only on supported mobile browsers.') },
    { id: 'location', label: 'Location', ...has(Boolean(navigator.geolocation), 'Used only for the weather card, with your permission.') },
    {
      id: 'app-launch',
      label: 'Launch other apps',
      ...has(Boolean(bridge?.launchApp), bridge ? 'Provided by the native shell.' : 'Not possible from a web page. Requires the Android/Tauri build.'),
    },
    {
      id: 'screen-read',
      label: 'Read screen content',
      ...has(Boolean(bridge?.readScreen), bridge ? 'Provided by the native shell with explicit authorization.' : 'Requires Android Accessibility Service authorization in the native build.'),
    },
    {
      id: 'input-automation',
      label: 'Keyboard / mouse automation',
      ...has(false, 'Not exposed by any browser or by this build. The native shells would require explicit OS authorization.'),
    },
  ];
}

export async function requestMicrophone(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot open the microphone.');
  return navigator.mediaDevices.getUserMedia({ audio: true });
}
