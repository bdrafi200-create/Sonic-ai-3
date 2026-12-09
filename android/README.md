# SONIC AI — Android app (Kotlin + Jetpack Compose)

Native companion for the SONIC AI web dashboard. It reuses the same concepts (memory, commands,
voice, skills) but runs them against Android APIs, which a browser cannot reach.

> **Status:** source is complete and structured for Android Studio, but it has **not been compiled
> in this environment** — the sandbox has no Android SDK. `COMPLETE`/`PARTIAL` in the feature matrix
> reflects that: the Android rows are `PARTIAL` until you build the APK locally.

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

## What is implemented

| Area | Implementation |
| --- | --- |
| UI | Compose dashboard: orb, chat, memory, permission center, settings |
| Storage | Room (`memories`, `messages`, `tasks`) + DataStore preferences |
| Secrets | `KeyStoreCrypto` — AES-256-GCM with a key in `AndroidKeyStore` |
| Voice input | `SpeechRecognizer` with `en-US` / `bn-BD` selection |
| Spoken replies | `TextToSpeech` with language + rate |
| AI | `GeminiClient` (HttpURLConnection, no third-party SDK) |
| Commands | `CommandParser` for the core SONIC commands + natural reminders |
| Device actions | Launch installed apps, open settings, share text, permission center |
| Screenshot | `MediaProjection` consent flow is scaffolded; capture is not wired end to end |

## Permissions used

- `RECORD_AUDIO` — voice input (asked at runtime, explained first)
- `POST_NOTIFICATIONS` — reminders
- `QUERY_ALL_PACKAGES` — list installed apps so "open app" works
- `MediaProjection` consent — screenshot (only when you press capture)

Nothing is granted silently: every permission is explained in the Permission Center before it is
requested, and every sensitive action asks for confirmation.

## Layout

```
app/src/main/java/com/sonicai/control/
  MainActivity.kt              Compose host + permission wiring
  ui/SonicApp.kt               dashboard, chat, memory, permissions, settings
  data/Entities.kt             Room entities (messages, memories, tasks)
  data/SonicDao.kt             DAO
  data/SonicDatabase.kt        database + migration
  security/KeystoreCrypto.kt   Android Keystore AES-GCM for the API key
  voice/SpeechManager.kt       SpeechRecognizer + TextToSpeech (en-US / bn-BD)
  actions/DeviceActions.kt     intents: launch app, settings, share
  ai/GeminiClient.kt           Gemini generateContent over HTTPS
  commands/CommandParser.kt    command parsing (subset shared with the web app)
```

## Honest limitations

- Always-on wake word is not implemented (it needs a dedicated local engine).
- Accessibility-based UI automation is not included; only explicit intents are used.
- Background reminders use WorkManager scheduling only while the app is installed and allowed to
  run by the OS; battery optimisation can delay them.
- The Android app and the web dashboard keep separate local databases.
