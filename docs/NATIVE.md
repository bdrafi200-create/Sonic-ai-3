# Native shells (Android / desktop)

The web client is complete and is the only runnable target in this repository. Native device control is deliberately absent rather than simulated. This document is the contract a Kotlin/Compose or Tauri shell implements.

## Bridge object

A shell may inject this into the WebView / webview window **before** the app mounts:

```ts
interface NativeBridge {
  platform: 'android' | 'desktop';
  version: string;
  launchApp?: (packageOrPath: string) => Promise<{ ok: boolean; message: string }>;
  openSettings?: (page: string) => Promise<{ ok: boolean; message: string }>;
  readScreen?: () => Promise<{ ok: boolean; text?: string; message: string }>;
  clipboardWrite?: (text: string) => Promise<{ ok: boolean; message: string }>;
  notify?: (title: string, body: string) => Promise<{ ok: boolean; message: string }>;
}
```

`src/lib/device/bridge.ts` already reads `window.SonicNative` and disables every capability that is absent. The Devices page shows the same contract, so nothing needs faking when a shell is added.

## Android (Kotlin + Jetpack Compose)

Not included in this repository. To build it:

1. Create an Android project with a `WebView` (or Compose `AndroidView`) hosting the built web bundle from `dist/`.
2. Store the Gemini key in **Android Keystore** and expose it to the web layer only as an in-memory bridge call — never in `localStorage` when running natively.
2. Implement `SonicNative.launchApp` with `PackageManager.getLaunchIntentForPackage` (respecting Android 11 package visibility queries).
4. Implement `readScreen` only through an Accessibility Service the user turns on in system settings; show the authorization state in the UI.
6. Clipboard and notifications map to `ClipboardManager` and `NotificationManagerCompat`.
7. Never add keyboard/mouse injection or accessibility automation without an explicit, revocable user grant.

## Desktop (Tauri)

1. Host the built `dist/` in a Tauri window.
2. Implement `window.SonicNative` via Tauri commands (`launch_app`, `open_settings`, `read_screen` only with screen-recording permission, `notify`).
3. Store the API key in the OS credential vault (Keychain/Credential Manager) instead of IndexedDB, and expose it through a command so the key never enters web storage.

## Honesty rules for any shell

- A capability that is absent must return `{ ok: false, message }` — never a fake success.
- Every sensitive action (launching apps, reading the screen, clipboard reads) must ask for confirmation and be logged.
- The UI must keep showing the real result; do not add placeholder buttons for unimplemented native features.
