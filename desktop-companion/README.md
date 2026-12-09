# SONIC AI — Desktop Companion

A small local Node service that gives SONIC AI **allow-listed** OS-level actions on your PC.
A web page cannot launch apps or read folders; this companion can, but only for the actions
you configure, and only with the pairing token it prints.

## Requirements

- Node.js 18 or newer (no npm dependencies)
- Windows, macOS or Linux

## Start it

```bash
cd desktop-companion
cp config.example.json config.json     # edit the allow-lists
node server.js                          # or: npm start
```

It prints something like:

```
  listening on http://127.0.0.1:7777
  pairing token: 9f2c…  (stored in .sonic-token, mode 600)
```

Paste the URL and the token into **SONIC AI → Settings → Desktop companion**, then press
**Test connection**.

## Configuration (`config.json`)

| Key | Meaning |
| --- | --- |
| `allowedApps` | Map of friendly name → executable to launch with `open.app` |
| `allowedFolders` | Folders that `files.list` / `files.read` may touch (`~/` expands) |
| `allowedCommands` | Map of friendly name → fixed argv for `command.run` (no shell) |
| `maxReadBytes` | Refuse larger file reads |
| `commandTimeoutMs` | Per-action timeout |

## Actions

| Action | What it does | Verified |
| --- | --- | --- |
| `system.info` | OS, CPU, memory, uptime | yes |
| `open.url` | Open an http(s) URL | spawn succeeded |
| `open.app` | Launch an allow-listed app | spawn succeeded |
| `files.list` | List an allowed folder | yes |
| `files.read` | Read a text file in an allowed folder | yes |
| `clipboard.read` / `clipboard.write` | System clipboard via the OS tool | tool exit code |
| `screenshot` | Save a PNG of the primary screen to the temp dir | file exists, size > 0 |
| `command.run` | Run an allow-listed command with fixed arguments | exit code 0 |
| `input.status` | Keyboard/mouse automation | **not implemented** — needs a native input library |

## Security

- Binds to `127.0.0.1` by default; set `SONIC_HOST` only if you understand the exposure.
- Every `/command` call requires `x-sonic-token`; comparison is timing-safe.
- Browser origins are restricted (`SONIC_ALLOWED_ORIGINS` to add your own; the
  `https://3000-…` preview origin is allowed for this workspace).
- No shell is used: `execFile` with fixed argv, so AI-generated text cannot become a command.
- Every action is logged to stderr; nothing secret is logged.
- Stop it with Ctrl+C. It does nothing while it is not running.
