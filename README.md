# SONIC AI ULTIMATE

A local-first personal AI assistant: responsive dashboard, holographic 3D avatar, bilingual
voice, persistent memory, a unified command system, a skills/agent engine, document
intelligence, a creative + developer studio, live world data, and native companions for
Android and PC.

The original single-file bundle (`SONIC-AI-COMPLETE.html`) is kept untouched in the repository
as the design reference. The working application is the React + TypeScript source in `src/`.

---

## Quick start (development)

The app runs in a dev container with live reload:

```bash
docker compose -f docker-compose.base44.yml up -d --build   # or the Base44 preview
# → http://localhost:3000
```

Or directly with Node 18+:

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 43 unit tests
npm run typecheck  # tsc --noEmit
npm run build      # production bundle
```

No API key is required to start. Without a key the assistant says so plainly instead of
inventing an answer; every non-AI feature (commands, memory, documents, voice, world data,
reminders, the developer studio) already works.

## Add your own AI key

1. Create a free Gemini key at <https://aistudio.google.com/app/apikey> (no card required).
2. Open **API Keys** in the app → paste the key → **Add key** → **Test**.
3. Optionally pick a model from the list the key can actually use.

The key is encrypted with AES-256-GCM before it is written to storage, is never logged, and is
never included in exports. Requests go straight from your device to the provider. If the free
quota runs out the provider returns 429 and SONIC stops and reports it — it never silently
switches to a paid tier. An OpenAI-compatible provider (including a local Ollama/LM Studio
server) can be configured instead. See [`docs/API_KEYS.md`](docs/API_KEYS.md).

## What is real

| Area | Status |
| --- | --- |
| Dashboard, responsive desktop + mobile | working |
| Holographic avatar (WebGL core + animated face, 10 states, 9 moods, blink/gaze, speech-synced mouth) | working |
| Chat with Gemini / OpenAI-compatible provider | working with your key |
| Image understanding | working with a vision-capable key |
| Voice input (Web Speech) + spoken replies, continuous conversation, barge-in | working where the browser supports it |
| Memory: save, search, edit, delete, export, import | working, stored locally |
| Commands A–K + natural-language intents | working, every command has a handler |
| Skills engine (schemas, permissions, enable/disable) | working |
| Agent tasks: plan → execute → verify, logs, cancel, limits | working with a key for planning |
| Documents: PDF, DOCX, TXT, CSV, JSON, MD | working, parsed locally |
| Live world map, time zones, weather (Open-Meteo), headlines (Hacker News) | working |
| Visual Hub: image analysis, screen capture, video preview | image analysis + capture work; generation is not configured |
| Developer Studio: HTML/CSS/JS editors + sandboxed preview | working |
| Reminders with notifications | working while the tab is open |
| Gesture control (pointer swipes) | working |
| Android app (Kotlin/Compose), including the floating overlay avatar service | source delivered in `android/` — not compiled or device-tested here |
| Desktop companion (PC actions) | runnable source in `desktop-companion/` |

Honest limitations are listed in [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md) and in
the in-app **About → Feature matrix / Limitations** tabs.

## Commands

Type `SONIC HELP` in the composer to open the full reference. Every command group is implemented
and wired to a real handler:

```
SONIC STATUS                     SONIC REMEMBER I prefer tea
SONIC LISTEN / STOP LISTENING    SONIC SHOW MEMORY / SEARCH MEMORY <q> / CLEAR MEMORY
SONIC OPEN APP <name>            SONIC SEARCH <query> / OPEN WEBSITE <url>
SONIC CREATE TASK <request>      SONIC RUN|PAUSE|RESUME|CANCEL TASK <id> / TASK HISTORY
SONIC OPEN VISUAL HUB            SONIC OPEN CODE EDITOR / CREATE WEBSITE <description>
SONIC DEVICE STATUS              SONIC TAKE SCREENSHOT / SHARE <text>
SONIC PAUSE / STOP / REST        SONIC MUTE / UNMUTE
SONIC SET LANGUAGE bn            SONIC SET THEME light / SET PERSONALITY calm / SET MODEL <id>
SONIC API STATUS / TEST API      SONIC PERMISSIONS
SONIC REMIND ME <text> AT 18:30  SONIC SHOW REMINDERS / CANCEL REMINDER <id>
```

Natural language works too: “remind me to call mom at 18:30”, “remember that…”, “search for…”.
Android-only and PC-only commands explain which build they need instead of pretending.

## Project structure

```
src/                      React + TypeScript app
  lib/ai/                 provider adapters (Gemini, OpenAI-compatible), router, assistant
  lib/commands/           command parser (pure) + executor with real handlers
  lib/skills/             skill registry with schemas, permissions, verification
  lib/agent/              planner + executor with limits, timeouts, cancellation
  lib/                    memory, reminders, crypto, documents, voice, world, storage, store
  components/             dashboard, avatar, panels (memory, skills, visual, agents, …)
android/                  Kotlin + Jetpack Compose app (Room, Keystore, SpeechRecognizer, intents)
desktop-companion/        Node companion: pairing token, allow-lists, OS actions
docs/                     API keys, feature matrix, known limitations
SONIC-AI-COMPLETE.html    original design reference bundle (unmodified)
```

## Security model

- API keys: AES-256-GCM at rest (Android uses Keystore); masked in the UI; never logged or exported.
- Sensitive actions (deleting memories, cancelling tasks, restarting, PC commands) require confirmation.
- The developer preview runs in a sandboxed iframe without same-origin access.
- The desktop companion binds to `127.0.0.1`, requires a pairing token, and only runs allow-listed actions with no shell.
- The floating avatar is a foreground service with a persistent notification and an on-avatar stop control; Android hides it over secure (`FLAG_SECURE`) windows automatically.
- Screen capture only runs after Android's MediaProjection consent dialog, saves one frame, and shows a notification while active.
- No hidden telemetry. Only what you send to your chosen AI provider leaves the device.

## Tests

```bash
npm test
```

Covers the command parser (all groups + natural language), the executor (memory, settings,
platform refusal paths), memory search/export/import, reminder time parsing and recurrence,
secret encryption round-trip/tamper detection, and the agent planner/executor including limits,
failure handling and cancellation.
