# Agent notes (SONIC AI ULTIMATE)

- Single-page Vite + React + TS app. **No backend, no database server** — chats, memories, projects, tasks and the API key live in the browser (IndexedDB via `idb-keyval`, plus localStorage for settings).
- Run: `docker compose -f docker-compose.base44.yml up -d` (node:22 image, source bind-mounted, `npm install` on start, Vite dev on host port 3000). `npm run dev` works on a machine with Node 22.
- Typecheck: `npx tsc -b`. Build: `npx vite build`. Unit tests: `npm test` (Vitest; run it inside the container: `docker compose -f docker-compose.base44.yml exec -T web npx vitest run`).
- Commands: `src/lib/commands/spec.ts` is the pure parser (unit-tested); `execute.ts` holds the real handlers. The chat store runs a parsed command instead of calling the model. `host.ts` lets handlers navigate and stop generation.
- Reminders: `src/lib/reminders/` (IndexedDB store + `parseWhen`), scheduler in `src/hooks/useReminderScheduler.ts`. They fire only while a tab is open — never claim background delivery.
- Preview host allowlist: `vite.config.ts` adds `.${BASE44_SANDBOX_HOST_DOMAIN}` and `3000-${BASE44_PUBLIC_HOST_SUFFIX}` only when `BASE44_PREVIEW_MODE === '1'`; compose passes those variables through. Do not hardcode host values.
- Each IndexedDB store uses its own database name in `src/lib/db.ts` because `idb-keyval`'s `createStore` cannot add a second object store to an existing database.
- The Gemini key is read only through `src/lib/security/vault.ts`. Never log it, never put it in a URL, never add it to compose `environment:`.
- Without a key the app must still boot and show honest errors: chat throws `AIError('no-key')`, image generation reports the provider message, demo mode is explicitly labelled.
- Sensitive skills always confirm. If “Confirm sensitive actions” is off, the agent **skips** sensitive steps rather than running them silently.
- `SONIC-AI-COMPLETE.html` is the original prebuilt reference bundle; it is not served by the app and must not be treated as source.
