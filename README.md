# SONIC AI ULTIMATE

A holographic personal AI assistant that runs in the browser — and installs to an Android home screen — using **your own Gemini API key**. No account, no server-side data, no Firebase, no paid plan.

> This repository previously contained only a prebuilt single-file HTML bundle (`SONIC-AI-COMPLETE.html`, kept as a visual reference). Everything under `src/` is a clean, editable React + TypeScript implementation built from that design language.

## What actually works

| Area | Status |
| --- | --- |
| Responsive dashboard (desktop 3-column, mobile layout with bottom nav + floating mic) | Working |
| Holographic 3D avatar (Three.js particles, idle/listening/thinking/speaking states, audio-reactive, adaptive quality) | Working |
| Gemini chat with streaming, personas, bilingual English/Bengali/Banglish | Working **with your key**; simulated replies in Demo mode |
| Voice input (Web Speech API) + spoken replies | Working in browsers that implement it (Chrome/Edge/Android Chrome); requires the tab to stay open |
| Memory (IndexedDB, keyword retrieval, edit/delete/pin) | Working |
| Skills (16 registered, each with declared permissions; run from the UI) | Working |
| Autonomous agent (model or keyword plan → execute → verify, approval gate, retries, history) | Working |
| Visual Hub: image analysis, image generation, document/PDF analysis, sandboxed code preview | Working with your key (image output depends on model access) |
| Live clock + weather (Open-Meteo, keyless) | Working |
| Security center (key vault, permission report, audit trail, data wipe) | Working |
| Backup/export/import | Working |
| Conversation history and projects | Working |
| Local app launch / screen reading / input automation | **Not available in a browser** — see `docs/LIMITATIONS.md` |
| Android APK / desktop installer | **Not built in this environment** — see `docs/NATIVE.md` |

## Quick start

The sandbox/preview runs the app on <http://localhost:3000> through Docker Compose:

```bash
docker compose -f docker-compose.base44.yml up -d --build
```

Or with Node 22+ locally:

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck    # strict type check
npm run build        # production bundle in dist/
```

There are **no required environment variables**. The AI key is entered in the app and never leaves the browser except to the provider's API.

### Using the assistant

1. Open **Settings → Gemini provider**, paste a free key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey), press **Save**, then **Test connection**.
3. Or enable **Demo mode** to explore every screen with clearly labelled simulated replies and no key.

## Design tokens

Background `#05080D` · secondary `#0A1420` · panel `#102033` · cyan `#36DDF2` · green `#35DB9A` · violet `#9375FF` · red `#FF526C` · text `#F3F7FA` · muted `#91A5B7`. Fonts: Chakra Petch (display), Plus Jakarta Sans (UI), Hind Siliguri (Bengali), JetBrains Mono (code).

## Project structure

```text
src/
  components/            UI kit, app shell, chat, avatar, notifications
  hooks/               speech input, microphone level
  lib/ai/              provider abstraction, Gemini client, demo provider, usage/pacing, vision
  lib/agent/           agent runner (plan → execute → verify)
  lib/device/          capability detection + native bridge contract
  lib/memory/          IndexedDB memory store + keyword retrieval
  lib/security/        local key vault
  lib/skills/          skill registry + real built-in skills
  lib/voice/           speech recognition / synthesis wrappers
  pages/               one file per system (dashboard, assistant, agent, visual, memory, …)
  store/               zustand stores (settings, chat, runtime, vault)
```

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # typecheck + production bundle
```

With Docker (what the preview uses):

```bash
docker compose -f docker-compose.base44.yml up -d --build
```

There is no backend and no required environment variable. The only credential is the Gemini key the user enters in **Settings → Gemini provider**; it is stored in the browser and sent only to `generativelanguage.googleapis.com`.

Get a free key at <https://aistudio.google.com/apikey>. Until one is added, **Demo mode** (Settings) shows clearly labelled simulated replies so every screen is usable.

## Design system

Tokens live in `src/styles.css` (`@theme`): background `#05080D`, secondary `#0A1420`, panel `#102033`, cyan `#36DDF2`, green `#35DB9A`, violet `#9375FF`, red `#FF526C`, text `#F3F7FA`, muted `#91A5B7`. Panels are glassmorphic with neon borders; fonts are Chakra Petch (display), Plus Jakarta Sans (UI), Hind Siliguri (Bengali) and JetBrains Mono (code).

## Privacy & security

- Chats, memories, projects, tasks and the key live in IndexedDB/localStorage on the device.
- No analytics, telemetry, ad pixels or third-party SDKs.
- The key is never logged, never placed in a URL, never sent anywhere except the provider API.
- Sensitive skills (open a URL, read the clipboard, run code) always ask for confirmation.
- **Erase everything** in Security Center removes all local records, the key and settings.

## Known limitations

See [docs/LIMITATIONS.md](docs/LIMITATIONS.md) and the phase report in [docs/PHASES.md](docs/PHASES.md). Short version: no OS-level control from a web page, speech depends on the browser, and the Android/Tauri shells are not built in this environment.
