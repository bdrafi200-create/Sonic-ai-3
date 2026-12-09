import { useEffect, useState } from 'react';
import { useApp } from '../../lib/store';
import { useSonic } from '../../lib/sonicApi';
import { MOODS, PERSONALITIES } from '../../lib/personality';
import { listVoices } from '../../lib/voice';
import { Badge, Button, Field, Icon, Select, Textarea } from '../ui';

export default function CharacterPanel() {
  const { state, patchSettings, setMood } = useApp();
  const { speak, voice } = useSonic();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    const load = () => setVoices(listVoices());
    load();
    if ('speechSynthesis' in window) window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.removeEventListener('voiceschanged', load);
    };
  }, []);

  const settings = state.settings;

  return (
    <div className="space-y-5">
      <section>
        <h3 className="label mb-2">Personality</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {PERSONALITIES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => patchSettings({ personality: p.id })}
              aria-pressed={settings.personality === p.id}
              className={`rounded-xl border p-3 text-left transition ${settings.personality === p.id ? 'border-cyan-400/50 bg-cyan-400/10' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20'}`}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-100">{p.name}</p>
                {settings.personality === p.id && <Icon name="check" className="h-3.5 w-3.5 text-cyan-300" />}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">{p.blurb}</p>
            </button>
          ))}
        </div>
        {settings.personality === 'custom' && (
          <div className="mt-2">
            <Field label="Custom instruction" hint="Personality never overrides safety, permissions or confirmation rules.">
              <Textarea rows={3} value={settings.customPersonality ?? ''} onChange={(e) => patchSettings({ customPersonality: e.target.value })} placeholder="Answer like a patient mentor who explains with short examples." />
            </Field>
          </div>
        )}
      </section>

      <section>
        <h3 className="label mb-2">Expression</h3>
        <div className="grid grid-cols-3 gap-2">
          {(['subtle', 'balanced', 'expressive'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => patchSettings({ expressiveness: level })}
              aria-pressed={settings.expressiveness === level}
              className={`rounded-xl border px-2 py-2 text-[11px] font-semibold uppercase tracking-wider capitalize transition ${settings.expressiveness === level ? 'border-cyan-400/50 bg-cyan-400/10 text-cyan-200' : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:border-white/20'}`}
            >
              {level}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Controls how strongly the face and voice carry emotion. These are designed expressions, not real feelings.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {MOODS.map((mood) => (
            <button
              key={mood.id}
              type="button"
              onClick={() => setMood(mood.id)}
              aria-pressed={state.mood === mood.id}
              className={`rounded-full border px-2.5 py-1 text-[10.5px] transition ${state.mood === mood.id ? 'border-cyan-400/50 bg-cyan-400/10 text-cyan-200' : 'border-white/10 text-slate-400 hover:text-slate-200'}`}
            >
              {mood.name}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[10.5px] text-slate-600">Tap a mood to preview the avatar's expression.</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Field label="Preferred language">
          <Select value={settings.language} onChange={(e) => patchSettings({ language: e.target.value as typeof settings.language })}>
            <option value="auto">Auto (match my message)</option>
            <option value="en">English</option>
            <option value="bn">বাংলা (Bengali)</option>
          </Select>
        </Field>
        <Field label="Answer length">
          <Select value={settings.answerLength} onChange={(e) => patchSettings({ answerLength: e.target.value as typeof settings.answerLength })}>
            <option value="short">Short</option>
            <option value="balanced">Balanced</option>
            <option value="detailed">Detailed</option>
          </Select>
        </Field>
      </section>

      <section>
        <h3 className="label mb-2">Voice</h3>
        {!voice.support.synthesis ? (
          <p className="text-[12px] text-amber-300">This browser has no speech synthesis, so spoken replies are unavailable.</p>
        ) : (
          <div className="space-y-3">
            <Field label="Voice" hint={voices.length ? `${voices.length} system voices available.` : 'Voices load after the browser initialises speech.'}>
              <Select value={settings.voiceURI ?? ''} onChange={(e) => patchSettings({ voiceURI: e.target.value || undefined })}>
                <option value="">System default</option>
                {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} — {v.lang}</option>)}
              </Select>
            </Field>
            <Field label={`Speaking rate · ${settings.rate.toFixed(2)}×`}>
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.05}
                value={settings.rate}
                onChange={(e) => patchSettings({ rate: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="subtle" onClick={() => speak('Hello, I am SONIC AI. আপনার ব্যক্তিগত সহকারী প্রস্তুত।')}>
                <Icon name="play" className="h-3 w-3" />Test voice
              </Button>
              <Button size="sm" variant={settings.continuousMode ? 'primary' : 'ghost'} onClick={() => patchSettings({ continuousMode: !settings.continuousMode })}>
                <Icon name="refresh" className="h-3 w-3" />Continuous {settings.continuousMode ? 'on' : 'off'}
              </Button>
              <Badge tone={settings.muted ? 'warn' : 'ok'}>{settings.muted ? 'Muted' : 'Voice on'}</Badge>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
