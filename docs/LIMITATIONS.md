# Known limitations

Honest inventory. Nothing below is presented as working in the UI.

## Platform

- **No OS-level control.** A web page cannot launch other apps, read your screen, inject mouse/keyboard input or bypass OS security. The Devices page reports these as unavailable and the code never fakes them. The Android/Tauri shells that could do it are not part of this build.
- **No background listening.** Speech recognition runs only while the tab is open and the microphone is granted. There is no always-on wake word.
- **No server.** Everything is local; there is no sync between devices and no shared workspace.
- **No offline mode.** A service worker is intentionally not registered (it would cache stale code in development). The app needs the network for AI features; local tools work while the tab is open.

## AI

- **Requires the user's key.** Without one, only Demo mode (clearly labelled simulation) and local tools work.
- **Free-tier limits apply.** Google's free tier quotas are enforced by Google; the app paces requests locally and surfaces 429 errors, but cannot raise quotas.
- **Image generation** depends on your key having access to an image-capable model (`gemini-2.5-flash-image`). If not, the app reports the provider message instead of showing a placeholder.
- **Vision & documents** send the selected file to Google's API. Files are not uploaded anywhere else and are not stored.
- **Web search opens a browser tab.** A page cannot read another site's results; the skill says so.

## Voice

- Speech recognition is provided by the browser vendor and is unavailable in Firefox. It only runs while this tab is open — there is no background listening.
- Continuous mode relies on the browser restarting recognition sessions; some browsers stop after silence.
- Speech synthesis uses installed system voices; Bengali voice quality depends on the OS.
- The avatar's speaking animation is an audio envelope, not phoneme lip-sync.

## Memory

- Retrieval is local keyword overlap, not vector search. Semantically related but differently-worded memories may not match.
- Memory is per-browser. Clearing site data deletes it.

## Security

- Browser storage is not hardware-backed. The key is protected from casual inspection and from being sent anywhere else, but malware on the device could read it. Native shells should use Android Keystore / OS keychain.
- No account means no multi-device revocation. Removing the key is done in Security Center.

## Native apps

- The repository contains the responsive web client only. The Android (Kotlin/Compose) and Tauri desktop shells are **not included**; no APK or installer is produced here.
- The capability layer already detects `window.SonicNative` and disables absent features, so a shell can be added without fake buttons. See `docs/NATIVE.md`.

## Accessibility & design

- The interface is dark-only by design; contrast was checked against the palette, but no formal WCAG audit was run.
- Motion respects `prefers-reduced-motion` and has a manual “Reduce motion” toggle; some ambient CSS animations remain subtle.
