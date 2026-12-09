import { useState } from 'react';
import { commandReference } from '../../lib/commands/parser';
import { Badge } from '../ui';

type Status = 'COMPLETE' | 'PARTIAL' | 'BLOCKED' | 'NOT IMPLEMENTED';

const MATRIX: { feature: string; status: Status; platform: string; requirements: string; limitations: string }[] = [
  { feature: 'Responsive dashboard (desktop + mobile)', status: 'COMPLETE', platform: 'Web', requirements: 'None', limitations: 'Light theme is a reduced variant; dark is the reference design.' },
  { feature: 'Holographic 3D avatar with states', status: 'COMPLETE', platform: 'Web', requirements: 'WebGL', limitations: 'Shader orb, not a rigged GLB character; lip-sync needs a lip-synced model.' },
  { feature: 'AI chat (Gemini / OpenAI-compatible)', status: 'COMPLETE', platform: 'Web', requirements: 'Your own API key', limitations: 'No token streaming; replies arrive complete.' },
  { feature: 'Image understanding', status: 'COMPLETE', platform: 'Web', requirements: 'Vision-capable model + key', limitations: 'Uses the configured model’s vision support.' },
  { feature: 'Voice input + spoken replies', status: 'PARTIAL', platform: 'Web', requirements: 'Chrome / Edge / Android Chrome', limitations: 'Browser speech service; no offline engine; no wake word.' },
  { feature: 'Memory (save/search/edit/export)', status: 'COMPLETE', platform: 'Web', requirements: 'None', limitations: 'Stored in this browser profile.' },
  { feature: 'Unified command system (A–K)', status: 'COMPLETE', platform: 'Web', requirements: 'None', limitations: 'Android/PC device commands report what the platform cannot do.' },
  { feature: 'Skills engine with schemas + permissions', status: 'COMPLETE', platform: 'Web', requirements: 'None', limitations: 'Android/PC skills need their native builds.' },
  { feature: 'Autonomous agent tasks (plan/execute/verify)', status: 'COMPLETE', platform: 'Web', requirements: 'AI key for planning', limitations: 'Max 8 steps, 3 minute cap, one task at a time.' },
  { feature: 'Document intelligence (PDF/DOCX/TXT/CSV/JSON)', status: 'COMPLETE', platform: 'Web', requirements: 'None', limitations: 'Scanned PDFs need OCR — not implemented.' },
  { feature: 'OCR', status: 'NOT IMPLEMENTED', platform: '—', requirements: 'OCR provider', limitations: 'Image text needs a vision model; no local OCR engine shipped.' },
  { feature: 'Live world map, time zones, weather, headlines', status: 'COMPLETE', platform: 'Web', requirements: 'Internet', limitations: 'Open-Meteo and Hacker News free APIs; country news needs a key.' },
  { feature: 'Visual Hub (image analysis, screen capture, video preview)', status: 'PARTIAL', platform: 'Web', requirements: 'Key for analysis', limitations: 'Image generation and video understanding are not configured.' },
  { feature: 'Developer Studio with sandboxed preview', status: 'COMPLETE', platform: 'Web', requirements: 'Key for generation', limitations: 'Preview sandbox has no same-origin access by design.' },
  { feature: 'Reminders', status: 'PARTIAL', platform: 'Web', requirements: 'Notification permission', limitations: 'Fire only while the tab is open; browsers cannot schedule in the background.' },
  { feature: 'Desktop companion (PC control)', status: 'PARTIAL', platform: 'PC', requirements: 'Run desktop-companion/ locally', limitations: 'Not started by the preview; allow-listed actions only.' },
  { feature: 'Android app (Kotlin/Compose)', status: 'PARTIAL', platform: 'Android', requirements: 'Android Studio + SDK', limitations: 'Source delivered; no SDK in this environment to build the APK.' },
  { feature: 'Security: encrypted keys, confirmations, allow-lists', status: 'COMPLETE', platform: 'Web', requirements: 'None', limitations: 'Browser storage is not an OS keychain (Android uses Keystore).' },
  { feature: 'Automated tests', status: 'COMPLETE', platform: 'Web', requirements: 'npm test', limitations: 'Unit tests for parser/memory/reminders/agent limits; no browser E2E suite.' },
];

const STATUS_TONE: Record<Status, 'ok' | 'warn' | 'error' | 'muted'> = {
  COMPLETE: 'ok', PARTIAL: 'warn', BLOCKED: 'error', 'NOT IMPLEMENTED': 'muted',
};

type Tab = 'about' | 'matrix' | 'commands' | 'limits';

export default function AboutPanel() {
  const [tab, setTab] = useState<Tab>('about');
  const groups = commandReference();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {(['about', 'matrix', 'commands', 'limits'] as Tab[]).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`rounded-lg px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider transition ${tab === item ? 'bg-cyan-400/15 text-cyan-200' : 'text-slate-500 hover:text-slate-300'}`}
          >
            {item === 'about' ? 'About' : item === 'matrix' ? 'Feature matrix' : item === 'commands' ? 'Commands' : 'Limitations'}
          </button>
        ))}
      </div>

      {tab === 'about' && (
        <div className="space-y-4 text-[12.5px] leading-relaxed text-slate-300">
          <p>
            <span className="font-display text-sm tracking-[0.18em] text-slate-100">SONIC AI ULTIMATE</span> · v1.0.0 — a local-first
            personal assistant. Your key, memories, conversations, documents and settings stay on this device.
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="glass-soft p-3">
              <p className="label mb-1">Works now</p>
              <p className="text-[11.5px] text-slate-400">Commands, memory, documents, voice, reminders, world data, and agent runs once a key is added.</p>
            </div>
            <div className="glass-soft p-3">
              <p className="label mb-1">Needs your key</p>
              <p className="text-[11.5px] text-slate-400">Chat, image analysis, document summaries, task planning, code generation.</p>
            </div>
            <div className="glass-soft p-3">
              <p className="label mb-1">Needs a native build</p>
              <p className="text-[11.5px] text-slate-400">Launching apps, system settings, Android screen capture, desktop automation.</p>
            </div>
          </div>
          <div className="glass-soft p-3">
            <p className="label mb-1.5">Source deliverables</p>
            <ul className="space-y-1 text-[11.5px] text-slate-400">
              <li>• <span className="font-mono text-slate-300">src/</span> — this web app (React + TypeScript, local-first)</li>
              <li>• <span className="font-mono text-slate-300">android/</span> — Kotlin/Compose app: voice, Room, Keystore, intents, permission center</li>
              <li>• <span className="font-mono text-slate-300">desktop-companion/</span> — Node companion with pairing token and action allow-list</li>
              <li>• <span className="font-mono text-slate-300">docs/</span> — setup, API keys, feature matrix, known limitations</li>
              <li>• <span className="font-mono text-slate-300">src/**/*.test.ts</span> — automated tests (<span className="font-mono">npm test</span>)</li>
            </ul>
          </div>
        </div>
      )}

      {tab === 'matrix' && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[11.5px]">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-slate-500">
                <th className="border-b border-white/10 px-2 py-2">Feature</th>
                <th className="border-b border-white/10 px-2 py-2">Status</th>
                <th className="border-b border-white/10 px-2 py-2">Platform</th>
                <th className="border-b border-white/10 px-2 py-2">Requirements</th>
                <th className="border-b border-white/10 px-2 py-2">Limitations</th>
              </tr>
            </thead>
            <tbody>
              {MATRIX.map((row) => (
                <tr key={row.feature} className="align-top">
                  <td className="border-b border-white/[0.05] px-2 py-1.5 text-slate-200">{row.feature}</td>
                  <td className="border-b border-white/[0.05] px-2 py-1.5">
                    <Badge tone={STATUS_TONE[row.status]}>{row.status}</Badge>
                  </td>
                  <td className="border-b border-white/[0.05] px-2 py-1.5 text-slate-400">{row.platform}</td>
                  <td className="border-b border-white/[0.05] px-2 py-1.5 text-slate-400">{row.requirements}</td>
                  <td className="border-b border-white/[0.05] px-2 py-1.5 text-slate-500">{row.limitations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'commands' && (
        <div className="space-y-4">
          <p className="text-[12px] text-slate-400">
            Every command below is wired to a real handler. Natural language works too: “remind me to call mom at 18:30”,
            “remember that…”, “search for…”.
          </p>
          {groups.map((group) => (
            <section key={group.group}>
              <h3 className="label mb-1.5">{group.group} — {group.title}</h3>
              <ul className="space-y-1">
                {group.items.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-baseline gap-x-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5">
                    <code className="font-mono text-[11px] text-cyan-200">{item.example}</code>
                    <span className="text-[11px] text-slate-500">{item.title}</span>
                    {item.permission && <Badge tone="warn">{item.permission}</Badge>}
                    {item.needsConfirm && <Badge tone="error">confirm</Badge>}
                    {item.platform === 'android' && <Badge tone="muted">android build</Badge>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {tab === 'limits' && (
        <div className="space-y-3 text-[12.5px] leading-relaxed text-slate-300">
          <div className="glass-soft p-3">
            <p className="label mb-1">Known limitations</p>
            <ul className="list-disc space-y-1 pl-4 text-[11.5px] text-slate-400">
              <li>The web build cannot launch other apps, change system settings or control the desktop — those need the Android build or the desktop companion.</li>
              <li>Speech recognition relies on the browser’s speech service and needs network access on most browsers.</li>
              <li>No wake word and no always-on listening; the microphone starts only when you tap it or run SONIC LISTEN.</li>
              <li>Reminders fire only while this tab is open.</li>
              <li>No token streaming: replies appear when the model finishes.</li>
              <li>Scanned PDFs and images have no local OCR — a vision model is needed.</li>
              <li>Image generation and video understanding are not configured, and SONIC says so instead of pretending.</li>
              <li>The desktop companion must be started by you; the sandbox does not run it.</li>
            </ul>
          </div>
          <div className="glass-soft p-3">
            <p className="label mb-1">Data &amp; privacy</p>
            <ul className="list-disc space-y-1 pl-4 text-[11.5px] text-slate-400">
              <li>API keys are AES-256-GCM encrypted before storage and never included in exports.</li>
              <li>Memories are saved only when you add them or confirm “remember that…”.</li>
              <li>Only the messages, images and document text you submit are sent to your chosen provider.</li>
              <li>Deleting data from Settings removes it from this browser; other devices are unaffected.</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
