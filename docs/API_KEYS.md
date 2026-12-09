# API keys and providers

SONIC AI never ships with a key and never needs a paid backend. You supply your own key; it is
stored on your device, encrypted.

## Google Gemini (recommended, free tier)

1. Open <https://aistudio.google.com/app/apikey>.
2. Create an API key (the free tier needs no payment method).
3. In SONIC AI → **API Keys** → Provider **Google Gemini** → paste the key → **Add key**.
4. Press **Test** — you should see “Key works — N model(s) available.”
5. Press **Load models** to choose one. `gemini-2.0-flash` is a good default.

If the key is rejected you will see the provider's own message plus a hint. If the free quota is
exhausted the provider returns HTTP 429; SONIC reports the quota error and stops. It does **not**
fall back to a paid model.

## OpenAI-compatible providers (including local models)

Provider **OpenAI-compatible** accepts:

- the official API (`https://api.openai.com/v1`, with a key), or
- a local server such as Ollama (`http://127.0.0.1:11434/v1`) or LM Studio — leave the key empty
  if the server does not need one.

CORS note: a browser build calls the provider directly, so the endpoint must allow your origin.
Ollama needs `OLLAMA_ORIGINS` set to the page origin; hosted providers already allow browser use.

## What needs a key

| Feature | Needs a key |
| --- | --- |
| Chat replies | yes |
| Image understanding | yes (vision-capable model) |
| Document summaries and Q&A | yes |
| Agent task planning | yes |
| Code / website generation | yes |
| Commands, memory, voice, documents parsing, world data, reminders, gesture | no |

## Security

- Keys are encrypted with AES-256-GCM using a device key before being written to storage.
- The UI only ever shows a masked preview (`AIza••••••••alue`).
- Keys are never written to logs, never included in exports or backups, and never sent anywhere
  except the provider you configured.
- The Android build stores the key in the Android Keystore; the desktop companion keeps the
  pairing token in a `0600` file.
