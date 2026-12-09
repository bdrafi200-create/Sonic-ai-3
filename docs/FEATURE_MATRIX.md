# Feature implementation matrix

Statuses are truthful: `COMPLETE` (implemented and exercised), `PARTIAL` (implemented with a
documented gap), `BLOCKED` (needs something outside this environment), `NOT IMPLEMENTED`.

| Feature | Status | Platform | Requirements | Limitations |
| --- | --- | --- | --- | --- |
| Responsive dashboard (desktop + mobile) | COMPLETE | Web | none | light theme is reduced |
| Holographic 3D avatar with states | COMPLETE | Web | WebGL | shader orb, no lip-sync rig |
| AI chat (Gemini / OpenAI-compatible) | COMPLETE | Web | your key | no token streaming |
| Image understanding | COMPLETE | Web | vision model + key | uses the model's vision support |
| Voice input + spoken replies | PARTIAL | Web | Chrome/Edge/Android Chrome | browser speech service, no wake word |
| Memory (save/search/edit/export/import) | COMPLETE | Web | none | stored in this browser |
| Unified command system (A–K) | COMPLETE | Web | none | device commands report platform limits |
| Skills engine with schemas + permissions | COMPLETE | Web | none | Android/PC skills need native builds |
| Agent tasks (plan/execute/verify/cancel) | COMPLETE | Web | key for planning | max 8 steps, 3 min, one task |
| Document intelligence (PDF/DOCX/TXT/CSV/JSON) | COMPLETE | Web | none | scanned PDFs need OCR |
| OCR | NOT IMPLEMENTED | — | OCR provider | no local OCR engine |
| Live world map, time zones, weather, headlines | COMPLETE | Web | internet | Open-Meteo + Hacker News free APIs |
| Visual Hub (image analysis, screen capture, video preview) | PARTIAL | Web | key for analysis | generation/video understanding absent |
| Developer Studio + sandboxed preview | COMPLETE | Web | key for generation | preview has no same-origin access |
| Reminders | PARTIAL | Web | notification permission | fire only while the tab is open |
| Gesture control (pointer swipes) | COMPLETE | Web | none | camera hand-tracking not implemented |
| Desktop companion (PC actions) | PARTIAL | PC | run `desktop-companion/` | allow-list only, not started by preview |
| Android app (Kotlin/Compose) | PARTIAL | Android | Android Studio + SDK | source delivered, not built here |
| Security (encrypted keys, confirmations, history) | COMPLETE | Web | none | browser storage is not an OS keychain |
| Automated tests | COMPLETE | Web | `npm test` | unit tests; no browser E2E suite |

## Verified in this build

- `npm test` — 43 unit tests across parser, executor, memory, reminders, crypto, agent engine.
- `npx tsc --noEmit` — clean.
- Live app: dashboard renders; 177 country paths on the real world map; live weather and
  headlines load; `SONIC STATUS` returns real counters; a memory was created, listed and deleted
  through the UI; mobile layout has no horizontal overflow and a fixed bottom navigation.
