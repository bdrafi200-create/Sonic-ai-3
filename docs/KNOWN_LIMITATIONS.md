# Known limitations

These are stated plainly in the app (About → Limitations) and in the feature matrix. Nothing here
is hidden behind a working-looking control.

## Platform limits of a browser build

- **No app launching, no system settings, no desktop control.** A web page cannot start other
  apps. Use the Android build (`android/`) or the desktop companion (`desktop-companion/`).
- **No background reminders.** Reminders fire only while the tab is open; browsers do not allow
  reliable background timers.
- **No reading other sites' pages.** Same-origin rules block fetching arbitrary pages for
  summarising. Paste the text into Documents instead.
- **Voice recognition uses the browser's speech service** and generally needs a network
  connection. There is no offline engine and **no wake word**.
- **No token streaming.** Replies appear when the model has finished.

## AI-dependent features

- Chat, image analysis, document summaries, task planning and code generation need a configured
  key. Without one, SONIC says so — it never fabricates an answer.
- **Image generation** and **video understanding** are not configured; the UI reports that
  instead of showing a fake result.
- **OCR** for scanned PDFs and images is not implemented locally. A vision model can describe an
  image, but there is no offline OCR engine.
- Model capabilities are whatever your provider/key supports; the app does not pretend otherwise.

## Native builds

- The **Android app** source is complete but was **not compiled here** (no Android SDK in this
  environment). Build it in Android Studio; the matrix marks Android rows as `PARTIAL` until then.
  That includes the floating overlay avatar and the screen-capture service: the code is written,
  but it has **not been run on a device**, so treat the acceptance test as still outstanding.
- The **floating avatar** needs "Display over other apps". Android refuses to draw it over secure
  (`FLAG_SECURE`) windows and may stop it under aggressive battery optimisation; both are platform
  rules SONIC does not try to bypass.
- **Mouth movement is amplitude-driven**, not phoneme lip-sync.
- The **desktop companion** is runnable but must be started by you; the sandbox does not run it.
  It performs allow-listed actions only. Keyboard/mouse automation is not bundled — it needs a
  native input library added deliberately.
- Android screen capture now runs end to end in source (consent → one frame → PNG → notification),
  but it has not been exercised on a device in this environment.

## Data

- Data lives in this browser profile (localStorage) and does not sync between devices.
- The Android app keeps its own Room database, separate from the web app.
- Clearing browser data removes memories, conversations and settings.

## Accessibility / visual

- The light theme is a reduced variant; the dark theme is the reference design.
- The avatar is a shader orb with a procedural face (eyes, gaze, blink, brows, mouth). It is not a
  rigged 3D character model, and the mouth follows speech activity rather than phonemes.
