# Implementation matrix

Truthful status of every requested system. Statuses: **COMPLETE** (implemented and
exercised), **PARTIAL** (implemented, but a dependency, platform or verification is
missing), **BLOCKED** (cannot be built in this environment), **NOT IMPLEMENTED**.

| FEATURE | IMPLEMENTED | TESTED | PLATFORM | REQUIREMENTS | LIMITATIONS |
| --- | --- | --- | --- | --- | --- |
| Design system, responsive dashboard (desktop 3-column, distinct mobile layout) | COMPLETE | COMPLETE — desktop + mobile, no horizontal overflow | Web (all browsers) | none | dark theme only |
| Holographic avatar (Three.js particles, 8 states, quality tiers, WebGL fallback) | COMPLETE | PARTIAL — idle render verified; listening/speaking reactivity needs a microphone | Web (WebGL) | WebGL | animation is an audio envelope, not phoneme lip-sync; no GLB model import |
| AI text chat (streaming SSE, personas, history, cancellation) | COMPLETE | PARTIAL — error paths, demo mode and commands verified; a successful live reply needs a key | Web | user Gemini API key | free-tier quota enforced by Google |
| Model routing (intent → capability → configured model) | COMPLETE | PARTIAL — model selection + pacing verified; live routing needs a key | Web | key | no capability probing beyond the model list |
| Vision / image understanding | COMPLETE | NOT VERIFIED — needs a key and a real image | Web | key | image is sent to Google's API |
| Image generation | COMPLETE | PARTIAL — "no key" path verified; success needs an image-capable model | Web | key + image-capable model | provider message shown when unavailable |
| Voice input (en-US / bn-BD, interim text, continuous) | COMPLETE | NOT VERIFIED — automation browser has no microphone | Chrome/Edge/Android Chrome | mic permission | none in Firefox; tab must stay open |
| Text-to-speech (voice, rate, pitch, auto-speak, stop) | COMPLETE | NOT VERIFIED — no audio device in automation | Web | system voices | Bengali voice quality depends on the OS |
| Wake word / always-on listening | NOT IMPLEMENTED | — | — | local engine + background permission | not claimed anywhere in the UI |
| Memory (CRUD, pin, search, retrieval into prompts, export) | COMPLETE | COMPLETE — create/delete/search through the UI | Web | none | keyword retrieval, not vector search; per-browser |
| Skills engine (16 skills, schemas, permissions, verification flags) | COMPLETE | PARTIAL — clock, calculator, device report, web open, memory verified; AI-backed skills need a key | Web | per-skill | native skills unavailable without a bridge |
| Unified command system (11 groups, parser + handlers) | COMPLETE | COMPLETE — parser unit tests (22) plus live `SONIC STATUS`, `SONIC HELP`, `SONIC REMIND ME` | Web | none | unsupported commands answer with the real reason |
| Autonomous agent (plan → approve → execute → verify, retries, timeout, cancel) | COMPLETE | PARTIAL — offline plan executed and verified; model planning needs a key | Web | key for model planning | 30 s per step, 2 attempts, no background execution |
| Reminders (one-shot, daily, weekly, notifications) | COMPLETE | PARTIAL — create, list, delete, empty state verified; a firing event was not waited for | Web | app open in a tab | no background wake-up |
| Projects / conversation history / activity log | COMPLETE | COMPLETE — persistence and deletion through the UI | Web | none | per-browser |
| Developer studio (HTML/CSS/JS sandbox, models, usage, FPS) | COMPLETE | COMPLETE — sandbox preview runs in an isolated iframe | Web | none | sandbox is a browser iframe, not a hardened container |
| Documents: PDF / TXT / CSV / JSON / images | COMPLETE | NOT VERIFIED — needs a key and a real file | Web | key | DOCX is **NOT IMPLEMENTED** |
| Live information (clock, Open-Meteo weather, city search) | COMPLETE | COMPLETE — real Dhaka weather rendered | Web | internet | no interactive world map; no news feed provider |
| API key management (add/edit/delete/test, masking, session-only mode) | COMPLETE | COMPLETE — save, mask, test, remove | Web | key | IndexedDB is not hardware-backed |
| Android control (launch apps, screen read, Accessibility, screenshots) | BLOCKED | NOT TESTED | Android shell | Kotlin/Compose app + Keystore + Accessibility consent | no Android SDK here; no APK produced |
| PC companion (app launch, files, allowlisted commands, input automation) | BLOCKED | NOT TESTED | Desktop shell | Tauri/Rust toolchain + pairing | no desktop shell produced |
| Native bridge contract (`window.SonicNative`) | COMPLETE | PARTIAL — absence path verified (features report unavailable) | Android/Tauri | shell implementing the contract | see `docs/NATIVE.md` |
| Security (permissions, confirmations, audit trail, data erasure) | COMPLETE | PARTIAL — confirmations and wipes verified; key storage is browser-grade | Web | none | no multi-device revocation |
| Backup / restore | PARTIAL | NOT VERIFIED — export works; a downloaded file was not re-imported | Web | none | no encrypted backup |
| Automated tests | PARTIAL | COMPLETE for the suites that exist — 22 unit tests pass (`npm test`) | Node | none | parser, time and format only; no UI/security test suite |
| Android APK / desktop installer | BLOCKED | — | — | Android SDK / Tauri toolchain | not part of this repository |
