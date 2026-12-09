#!/usr/bin/env node
/**
 * SONIC AI — desktop companion.
 *
 * A small local HTTP service the web app can talk to when it needs OS-level
 * actions a browser cannot perform. Security model:
 *   - binds to 127.0.0.1 by default (never exposed to the network unless you opt in)
 *   - every request must carry the pairing token printed at startup
 *   - only actions in the allow-list run; there is no shell interpolation
 *   - file access is limited to the configured folders
 *   - every action has a timeout and is logged (without secrets)
 *
 * Run:  node server.js        (or: npm start)
 */
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, readdir, stat, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir, platform, arch, release, hostname, cpus, totalmem, uptime, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.SONIC_PORT ?? 7777);
const HOST = process.env.SONIC_HOST ?? '127.0.0.1';
const TOKEN_FILE = process.env.SONIC_TOKEN_FILE ?? path.join(HERE, '.sonic-token');
const CONFIG_FILE = process.env.SONIC_CONFIG ?? (existsSync(path.join(HERE, 'config.json')) ? path.join(HERE, 'config.json') : path.join(HERE, 'config.example.json'));
const MAX_BODY = 64 * 1024;
const VERSION = '1.0.0';

const DEFAULT_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000'];
const allowedOrigins = (process.env.SONIC_ALLOWED_ORIGINS ?? '')
  .split(',').map((s) => s.trim()).filter(Boolean);

function expand(p) {
  if (!p) return p;
  if (p === '~') return homedir();
  if (p.startsWith('~/')) return path.join(homedir(), p.slice(2));
  return path.resolve(p);
}

function log(kind, message) {
  process.stderr.write(`${new Date().toISOString()} [${kind}] ${message}\n`);
}

async function loadToken() {
  if (process.env.SONIC_TOKEN) return process.env.SONIC_TOKEN;
  try {
    const existing = (await readFile(TOKEN_FILE, 'utf8')).trim();
    if (existing) return existing;
  } catch { /* create below */ }
  const token = randomBytes(24).toString('hex');
  await writeFile(TOKEN_FILE, token, { mode: 0o600 });
  return token;
}

async function loadConfig() {
  const raw = await readFile(CONFIG_FILE, 'utf8');
  const config = JSON.parse(raw);
  return {
    allowedApps: config.allowedApps ?? {},
    allowedFolders: (config.allowedFolders ?? []).map(expand),
    allowedCommands: config.allowedCommands ?? {},
    maxReadBytes: Number(config.maxReadBytes ?? 200000),
    commandTimeoutMs: Number(config.commandTimeoutMs ?? 15000),
  };
}

function run(file, args, timeoutMs) {
  return new Promise((resolve) => {
    execFile(file, args, { timeout: timeoutMs, maxBuffer: 2 * 1024 * 1024 }, (error, stdout, stderr) => {
      resolve({
        code: error?.code ?? 0,
        ok: !error,
        stdout: String(stdout ?? '').trim(),
        stderr: String(stderr ?? '').trim() || (error ? String(error.message) : ''),
      });
    });
  });
}

function withinAllowedFolder(target, folders) {
  const resolved = path.resolve(target);
  return folders.find((folder) => resolved === folder || resolved.startsWith(folder + path.sep)) ?? null;
}

function openCommand(target) {
  if (platform() === 'darwin') return ['open', [target]];
  if (platform() === 'win32') return ['cmd', ['/c', 'start', '', target]];
  return ['xdg-open', [target]];
}

function clipboardTool() {
  const p = platform();
  if (p === 'darwin') return { read: ['pbpaste', []], write: ['pbcopy', []] };
  if (p === 'win32') return {
    read: ['powershell', ['-NoProfile', '-Command', 'Get-Clipboard']],
    write: ['powershell', ['-NoProfile', '-Command', 'Set-Clipboard -Value $input']],
  };
  if (process.env.WAYLAND_DISPLAY) return { read: ['wl-paste', []], write: ['wl-copy', []] };
  return { read: ['xclip', ['-selection', 'clipboard', '-o']], write: ['xclip', ['-selection', 'clipboard', '-i']] };
}

function screenshotCommand(file) {
  const p = platform();
  if (p === 'darwin') return ['screencapture', ['-x', file]];
  if (p === 'win32') {
    return ['powershell', ['-NoProfile', '-Command',
      `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height; $g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $bmp.Save('${file}')`]];
  }
  return ['scrot', ['-o', file]];
}

async function actions(cfg) {
  const tool = clipboardTool();
  return {
    'system.info': {
      description: 'Report OS, CPU, memory and uptime of this machine.',
      params: {},
      run: async () => ({
        ok: true,
        verified: true,
        output: JSON.stringify({
          platform: platform(), release: release(), arch: arch(), hostname: hostname(),
          cpus: cpus().length, memoryGb: Math.round(totalmem() / 1024 ** 3), uptimeMinutes: Math.round(uptime() / 60),
        }, null, 2),
      }),
    },
    'open.url': {
      description: 'Open an http(s) URL in the default browser.',
      params: { url: 'http(s) URL' },
      run: async ({ url }) => {
        if (!/^https?:\/\//i.test(String(url ?? ''))) return { ok: false, verified: false, output: 'Only http(s) URLs are allowed.' };
        const [file, args] = openCommand(String(url));
        const result = await run(file, args, cfg.commandTimeoutMs);
        return { ok: result.ok, verified: result.ok, output: result.ok ? `Opened ${url}` : result.stderr };
      },
    },
    'open.app': {
      description: 'Launch an allow-listed application.',
      params: { app: Object.keys(cfg.allowedApps).join(' | ') || '(none configured)' },
      run: async ({ app }) => {
        const target = cfg.allowedApps[String(app ?? '')];
        if (!target) return { ok: false, verified: false, output: `"${app}" is not in allowedApps in config.json.` };
        const [file, args] = openCommand(target);
        const result = await run(file, args, cfg.commandTimeoutMs);
        return { ok: result.ok, verified: result.ok, output: result.ok ? `Launched ${app}` : result.stderr };
      },
    },
    'files.list': {
      description: 'List a file inside an allow-listed folder.',
      params: { folder: 'path inside an allowed folder' },
      run: async ({ folder }) => {
        const allowed = withinAllowedFolder(expand(String(folder ?? '')), cfg.allowedFolders);
        if (!allowed) return { ok: false, verified: false, output: 'That folder is outside allowedFolders.' };
        const entries = await readdir(allowed, { withFileTypes: true });
        const listed = [];
        for (const entry of entries.slice(0, 200)) {
          const info = await stat(path.join(allowed, entry.name)).catch(() => null);
          listed.push({ name: entry.name, dir: entry.isDirectory(), size: info?.size ?? 0 });
        }
        return { ok: true, verified: true, output: JSON.stringify(listed, null, 2) };
      },
    },
    'files.read': {
      description: 'Read a text file inside an allow-listed folder.',
      params: { path: 'file path inside an allowed folder' },
      run: async ({ path: filePath }) => {
        const resolved = path.resolve(expand(String(filePath ?? '')));
        const allowed = withinAllowedFolder(resolved, cfg.allowedFolders);
        if (!allowed) return { ok: false, verified: false, output: 'That file is outside allowedFolders.' };
        const info = await stat(resolved).catch(() => null);
        if (!info?.isFile()) return { ok: false, verified: false, output: 'Not a readable file.' };
        if (info.size > cfg.maxReadBytes) return { ok: false, verified: false, output: `File is larger than maxReadBytes (${cfg.maxReadBytes}).` };
        const text = await readFile(resolved, 'utf8');
        return { ok: true, verified: text.length >= 0, output: text };
      },
    },
    'clipboard.read': {
      description: 'Read the system clipboard.',
      params: {},
      run: async () => {
        const result = await run(tool.read[0], tool.read[1], cfg.commandTimeoutMs);
        return { ok: result.ok, verified: result.ok, output: result.ok ? result.stdout : `Clipboard tool unavailable (${tool.read[0]}). ${result.stderr}` };
      },
    },
    'clipboard.write': {
      description: 'Write text to the system clipboard.',
      params: { text: 'text to copy' },
      run: async ({ text }) => {
        const value = String(text ?? '');
        if (value.length > 20000) return { ok: false, verified: false, output: 'Text is too long (20k limit).' };
        const result = await new Promise((resolve) => {
          const child = execFile(tool.write[0], tool.write[1], { timeout: cfg.commandTimeoutMs }, (error, stdout, stderr) => {
            resolve({ ok: !error, out: String(stdout ?? ''), err: String(stderr ?? '') || (error ? error.message : '') });
          });
          child.stdin?.end(value);
        });
        return { ok: result.ok, verified: result.ok, output: result.ok ? 'Copied.' : `Clipboard tool unavailable (${tool.write[0]}). ${result.err}` };
      },
    },
    'screenshot': {
      description: 'Capture the primary screen to a PNG file.',
      params: {},
      run: async () => {
        const file = path.join(tmpdir(), `sonic-screen-${Date.now()}.png`);
        const [cmd, args] = screenshotCommand(file);
        const result = await run(cmd, args, cfg.commandTimeoutMs);
        if (!result.ok || !existsSync(file)) {
          return { ok: false, verified: false, output: `Screenshot tool "${cmd}" is not available on this system.` };
        }
        const info = await stat(file);
        return { ok: true, verified: info.size > 0, output: `Saved ${file} (${Math.round(info.size / 1024)} KB)` };
      },
    },
    'command.run': {
      description: 'Run an allow-listed command (no shell, arguments fixed in config).',
      params: { command: Object.keys(cfg.allowedCommands).join(' | ') || '(none configured)' },
      run: async ({ command }) => {
        const spec = cfg.allowedCommands[String(command ?? '')];
        if (!Array.isArray(spec) || !spec.length) return { ok: false, verified: false, output: `"${command}" is not in allowedCommands.` };
        const [file, ...args] = spec;
        const result = await run(file, args, cfg.commandTimeoutMs);
        return { ok: result.ok, verified: result.ok, output: result.ok ? result.stdout : result.stderr };
      },
    },
    'input.status': {
      description: 'Keyboard/mouse automation status.',
      params: {},
      run: async () => ({
        ok: false,
        verified: false,
        output: 'Keyboard and mouse automation needs a native input library (for example nut.js or robotjs), which is not bundled. Install one deliberately and add an action here if you need it.',
      }),
    },
  };
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const allowed = allowedOrigins.length
    ? allowedOrigins.includes(origin)
    : DEFAULT_ORIGINS.includes(origin) || /^https:\/\/3000-[a-z0-9-]+\./i.test(origin);
  if (allowed) {
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('vary', 'origin');
    res.setHeader('access-control-allow-headers', 'content-type, x-sonic-token');
    res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  }
  return allowed;
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
  res.end(body);
}

async function main() {
  const token = await loadToken();
  const cfg = await loadConfig();
  const registry = await actions(cfg);
  const actionList = Object.entries(registry).map(([name, def]) => ({ name, description: def.description, params: def.params }));

  const server = createServer(async (req, res) => {
    const originOk = cors(req, res);
    if (req.method === 'OPTIONS') { res.writeHead(originOk ? 204 : 403); res.end(); return; }
    if (!originOk) { send(res, 403, { ok: false, error: 'Origin not allowed. Set SONIC_ALLOWED_ORIGINS.' }); return; }

    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

    if (url.pathname === '/health') {
      send(res, 200, { ok: true, version: VERSION, platform: platform(), actions: actionList.map((a) => a.name) });
      return;
    }

    if (url.pathname === '/actions') {
      if (!safeEqual(req.headers['x-sonic-token'] ?? '', token)) { send(res, 401, { ok: false, error: 'Pairing token required.' }); return; }
      send(res, 200, { ok: true, actions: actionList });
      return;
    }

    if (url.pathname === '/command' && req.method === 'POST') {
      if (!safeEqual(req.headers['x-sonic-token'] ?? '', token)) { send(res, 401, { ok: false, error: 'Pairing token required.' }); return; }
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > MAX_BODY) { send(res, 413, { ok: false, error: 'Request too large.' }); return; }
      }
      let payload;
      try { payload = JSON.parse(body || '{}'); } catch { send(res, 400, { ok: false, error: 'Invalid JSON.' }); return; }

      const action = String(payload.action ?? '');
      const def = registry[action];
      if (!def) { send(res, 404, { ok: false, error: `Unknown action "${action}".` }); return; }

      log('action', `${action} ${JSON.stringify(payload.args ?? {})}`.slice(0, 300));
      try {
        const result = await Promise.race([
          def.run(payload.args ?? {}),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Action timed out.')), cfg.commandTimeoutMs + 5000)),
        ]);
        log(result.ok ? 'ok' : 'fail', action);
        send(res, result.ok ? 200 : 400, { ok: Boolean(result.ok), output: result.output, verified: Boolean(result.verified), at: new Date().toISOString() });
      } catch (err) {
        log('error', `${action}: ${err.message}`);
        send(res, 500, { ok: false, error: err.message });
      }
      return;
    }

    send(res, 404, { ok: false, error: 'Not found.' });
  });

  server.listen(PORT, HOST, () => {
    process.stdout.write([
      '',
      '  SONIC AI desktop companion',
      `  listening on http://${HOST}:${PORT}`,
      `  config:  ${CONFIG_FILE}`,
      `  pairing token: ${token}`,
      '',
      '  Paste the URL and token into SONIC AI → Settings → Desktop companion.',
      '  Only actions in config.json can run. Press Ctrl+C to stop.',
      '',
    ].join('\n'));
  });

  const shutdown = () => { log('info', 'shutting down'); server.close(() => process.exit(0)); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  process.stderr.write(`Companion failed to start: ${err.message}\n`);
  process.exit(1);
});
