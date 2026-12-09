# SONIC AI — Android app (Kotlin + Jetpack Compose)

Native companion for the SONIC AI web dashboard. It reuses the same concepts (memory, commands,
voice, skills) but runs them against Android APIs, which a browser cannot reach.

> **Status:** the source is complete and structured for Android Studio, but it has **not been
> compiled or run on a device in this environment** — the sandbox has no Android SDK. The feature
> matrix marks the Android rows as `PARTIAL` until you build the APK and test it. Do not treat the
> floating avatar as verified until you have run it on a real phone.

## Build

1. Install Android Studio (Koala or newer) with SDK 34.
2. Open the `android/` folder as a project.
3. Add your Gemini key in the app (Settings → API key). It is stored with Android Keystore.
4. Run on a device or emulator:

```bash
cd android
./gradlew :app:assembleDebug
# APK: app/build/outputs/apk/debug/app-debug.apk
```

## Floating avatar (overlay)

- `overlay/OverlayService` is a **foreground service** with a persistent notification and a
  "Stop overlay" action. It adds `AvatarOverlayView` through `WindowManager` only after the user
  grants **Display over other apps** in Android settings.
- `overlay/AvatarOverlayView` draws the holographic core and its face with the platform Canvas
  (no OpenGL), so it stays cheap on low-RAM devices. It blinks, looks around, opens its mouth while
  speaking, and changes expression per state.
- Gestures: drag to move, pinch to resize, long-press to shrink/expand, tap to talk and open the
  app, and the **×** on the avatar stops the overlay immediately.
- Voice from the overlay is handed to the **same command interpreter** the chat screen uses
  (`OverlayBridge` → `SonicViewModel.send`). If the app process is gone, the overlay says so instead
  of pretending a command ran.
- Android hides overlays over `FLAG_SECURE` windows by itself; SONIC does not try to defeat that.

## What is implemented

| Area | Implementation |
| --- | --- |
| UI | Compose dashboard: orb, chat, memory, permission center, settings |
| Floating avatar | `OverlayService` (foreground, persistent notification, stop control) + `AvatarOverlayView` |
| Avatar states | Idle, listening, thinking, speaking, executing, success, error, offline, resting |
| Storage | Room (`memories`, `messages`, `tasks`) + SharedPreferences |
| Secrets | `KeyStoreCrypto` — AES-256-GCM with a key in `AndroidKeyStore` |
| Voice input | `SpeechRecognizer` with `en-US` / `bn-BD`, continuous mode, RMS for the mouth |
| Spoken replies | `TextToSpeech` with language + rate and a completion callback |
| AI | `GeminiClient` (HttpURLConnection, no third-party SDK) |
| Commands | `CommandParser` for the core SONIC commands + natural interruption words |
| Device actions | Launch installed apps, open settings, share text, permission center |
| Screen capture | `ScreenCaptureService` — MediaProjection consent, one frame, visible notification |

## Permissions used

- `RECORD_AUDIO` — voice input (asked at runtime, explained first)
- `POST_NOTIFICATIONS` — reminders and the persistent overlay notification
- `SYSTEM_ALERT_WINDOW` — floating avatar, granted only through Android's own settings screen
- `FOREGROUND_SERVICE_MICROPHONE` / `FOREGROUND_SERVICE_SPECIAL_USE` — the overlay service
- `FOREGROUND_SERVICE_MEDIA_PROJECTION` — one-shot screen capture
- `QUERY_ALL_PACKAGES` — list installed apps so "open app" works

Nothing is granted silently: every permission is explained in the Permission Center before it is
requested, and every sensitive action asks for confirmation.

## Layout

```
app/src/main/java/com/sonicai/control/
  MainActivity.kt              Compose host, runtime + overlay + MediaProjection launchers
  ui/SonicApp.kt               dashboard, chat, memory, permissions, settings
  ui/SonicViewModel.kt         state, voice loop, command execution, overlay bridge
  overlay/OverlayService.kt    foreground service that owns the floating window
  overlay/AvatarOverlayView.kt Canvas avatar: face, blink, gaze, mouth, stop control
  overlay/OverlayBridge.kt     one callback: overlay speech → command engine
  capture/ScreenCaptureService.kt  consent-gated, one-frame MediaProjection capture
  data/                        Room entities, DAO, database
  security/KeystoreCrypto.kt   Android Keystore AES-GCM for the API key
  voice/SpeechManager.kt       SpeechRecognizer + TextToSpeech (en-US / bn-BD)
  actions/DeviceActions.kt     intents: launch app, settings, share
  ai/GeminiClient.kt           Gemini generateContent over HTTPS
  commands/CommandParser.kt    command parsing (subset shared with the web app)
```

## Honest limitations

- **Not compiled or device-tested here.** Build the APK and run the acceptance test on a phone.
- Always-on wake word is not implemented (it needs a dedicated local engine).
- The overlay requires the microphone permission for voice; without it the avatar still shows but
  tapping it explains that listening is unavailable.
- Accessibility-based UI automation is not included; only explicit intents are used.
- The mouth is driven by speech amplitude, not phoneme-level lip-sync.
- Background reminders use WorkManager; battery optimisation can delay them.
- The Android app and the web dashboard keep separate local databases.
