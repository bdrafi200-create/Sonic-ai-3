# Test report

Environment: Docker Compose dev stack (`node:22`, Vite 6), Chromium via the platform preview browser, anonymous visitor (no login exists in this app).

## Static checks

| Check | Command | Result |
| --- | --- | --- |
| TypeScript (strict, project refs) | `npx tsc -b` | Pass, 0 errors |
| Production bundle | `npx vite build` | Pass (`dist/`, ~1.1 MB JS, 316 kB gzip) |
| Dev server reachable | `curl http://localhost:3000/` | HTTP 200 |

## Browser checks (live app)

| Area | Assertion | Result |
| --- | --- | --- |
| Routing | All 14 routes render their own heading; no 404 screen, no router errors | Pass |
| Dashboard | Hero, system status, avatar canvas, quick actions, chat panel render; desktop capture reviewed | Pass |
| Mobile layout (375 px) | `scrollWidth === clientWidth` (375), assistant screen usable, distinct bottom nav + composer | Pass |
| Demo chat | Toggle Demo mode → send “What is 12 * 8?” → reply contains “Local calculation: 96” and is labelled simulated | Pass |
| Conversation persistence & delete | Conversation listed in Conversations page, deleted through the UI with confirmation, list empty afterwards | Pass |
| Memory create/delete | Added a memory, it appeared in the list, deleted it with confirmation, gone afterwards | Pass |
| Agent (offline plan) | Goal “Tell me the current time and calculate 7 * 6” → plan used `time.now` + `calculator` → run → “2/2 steps completed · 2 verified”, results “42” and a real date | Pass |
| Agent safety | Sensitive steps require the confirm dialog; when confirmations are disabled the step is skipped, never executed silently | Implemented (approval modal exercised by clicking flow) |
| Visual Hub → Code studio | Run preview renders the sandboxed iframe with the starter orb | Pass |
| Image generation without a key | Shows “No Gemini API key configured…”, no placeholder image is rendered | Pass |
| Missing-key chat | Sending a message without a key shows the actionable error bubble | Pass |
| Live information | Real Open-Meteo data rendered (temperature, humidity, wind, sunrise/sunset) for Dhaka; clock ticking | Pass |
| Console | No uncaught errors after the IndexedDB store-name fix | Pass |
| Routes | All 14 routes render their page (no 404 screen) | Pass |
| 3D avatar | WebGL canvas paints at 244×400 on the dashboard and 244×210 on the assistant (after fixing a zero-height container) | Pass |
| Sensitive agent step | With confirmations off, “open https://example.com” was **skipped** with an explicit reason and no dialog — never run silently | Pass |
| Mobile settings | Rendered at the mobile breakpoint with no horizontal overflow | Pass |
| Audit log & notifications | Cleared through their own UI controls; stored counts returned to 0 | Pass |

## Not automatically verified

These need hardware, credentials or a second participant and were **not** exercised end to end:

1. **Live Gemini request** (chat, vision, image generation) — no API key available. Error handling and request construction were verified; a successful model response was not.
2. **Speech recognition and spoken replies** — the automation browser has no microphone and cannot play audio. Availability detection renders correctly.
3. **Avatar listening/speaking reactivity** — needs a live microphone.
4. **PDF/document analysis** — needs a key and a real file.
5. **Android install (PWA) and Tauri/Android native bridge** — no shell is built in this environment.
6. **Backup import** — export path is implemented; a downloaded file was not re-imported in the automation browser.

## Run 2 — command system, reminders, tests

Environment: same Compose dev stack (Vite dev server on host port 3000).

| Check | Evidence | Result |
| --- | --- | --- |
| `npx tsc -b` | no output, exit 0 | Pass |
| `npx vitest run` | 3 files, 22 tests passed | Pass |
| `npx vite build` | built in 3.81 s (one chunk-size warning) | Pass |
| `SONIC STATUS` in chat | Reply rendered a real report: model, key state, memory/reminder/task counts, platform, voice state; labelled `command` | Pass |
| `SONIC HELP` | Command catalogue rendered | Pass |
| Reminder form | "Verify reminder" created for 2026-12-10 09:00, listed, badge "1 ACTIVE" | Pass |
| `SONIC REMIND ME … AT 23:45` | Reply "Reminder set for …" and the reminder appeared in the list | Pass |
| Delete reminders | Both removed through the trash control + confirmation dialog; "No reminders yet" and "0 ACTIVE" restored | Pass |
| Mobile layout (375 px) | `scrollWidth === clientWidth` (375) on the Reminders page | Pass |
| Console | No error-level entries during the run | Pass |
| Reminder firing | Not waited for — needs the scheduled minute to arrive | Not verified |
| Command handlers that need a native bridge (open app, screenshot) | Return the honest "no bridge" explanation | Verified as refusal |

Unit test files: `src/lib/commands/spec.test.ts`, `src/lib/reminders/time.test.ts`, `src/lib/format.test.ts`.

## Manual smoke test (5 minutes)

1. Open Settings → paste a Gemini key → **Test connection** (expect a short “OK”).
2. Ask a question in Bengali and in English.
3. Turn on “Speak replies aloud” and send a short prompt.
4. Skills → run **Calculator** with `(128 * 4) + 36 / 2`.
5. Agent → goal “open https://example.com” → Run → approve the confirmation.
6. Visual Hub → Code studio → Run preview.
7. Security Center → Erase everything (only when you are finished testing).
