import { Fingerprint, Volume2 } from 'lucide-react';
import { PERSONAS } from '../lib/ai/brain';
import { useSettings } from '../store/useSettings';
import { useRuntime } from '../store/useRuntime';
import { speak, speechSupport } from '../lib/voice/speech';
import { Badge, Button, Field, Panel, Select, Slider, Textarea, Toggle } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

export default function CharacterPage() {
  const settings = useSettings();
  const notify = useRuntime((state) => state.notify);

  const persona = PERSONAS.find((item) => item.id === settings.persona) ?? PERSONAS[0];

  const preview = () => {
    if (!speechSupport.synthesis) {
      notify('Speech unavailable', 'This browser cannot synthesise speech.', 'warn');
      return;
    }
    speak(
      settings.voice.lang === 'bn-BD'
        ? 'আমি সনিক। আপনার ব্যক্তিগত এআই সহকারী। কীভাবে সাহায্য করতে পারি?'
        : 'I am SONIC, your personal AI assistant. How can I help?',
      {
        lang: settings.voice.lang,
        rate: settings.voice.rate,
        pitch: settings.voice.pitch,
        voiceURI: settings.voice.voiceURI,
        onError: (message) => notify('Speech failed', message, 'error'),
      },
    );
  };

  return (
    <div>
      <PageHeader
        title="Character System"
        description="The persona shapes how the assistant writes. It never overrides the honesty rules: no invented actions, no fake success."
        icon={<Fingerprint size={18} />}
        actions={<Badge tone="aqua">{persona.label}</Badge>}
      />

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Panel className="p-4 sm:p-5">
          <h2 className="mb-3 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Persona</h2>
          <div className="space-y-2">
            {PERSONAS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => settings.update({ persona: item.id })}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                  settings.persona === item.id ? 'border-aqua/35 bg-aqua/[0.07]' : 'border-white/[0.06] bg-white/[0.02] hover:border-white/15'
                }`}
              >
                <span
                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border text-[10px] font-bold ${
                    settings.persona === item.id ? 'border-aqua/40 bg-aqua/15 text-aqua' : 'border-white/10 text-mute'
                  }`}
                >
                  {item.label.slice(0, 1)}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-ink">{item.label}</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-mute">
                    {item.prompt || 'Write your own persona below.'}
                  </span>
                </span>
              </button>
            ))}
          </div>

          {settings.persona === 'custom' ? (
            <div className="mt-3">
              <Field label="Custom persona" hint="Describe tone, expertise and boundaries. Keep it short; it is added to the system prompt.">
                <Textarea
                  rows={5}
                  value={settings.customPersona}
                  onChange={(event) => settings.update({ customPersona: event.target.value })}
                  placeholder="You are a calm research assistant. Answer with sources when possible…"
                />
              </Field>
            </div>
          ) : null}

          <div className="mt-4 space-y-1 border-t border-white/5 pt-3">
            <Field label="Preferred response language" hint="Auto mirrors your message. Bengali, English and mixed Banglish all work.">
              <Select
                value={settings.language}
                onChange={(event) => settings.update({ language: event.target.value as 'auto' | 'en' | 'bn' })}
              >
                <option value="auto">Auto (mirror the user)</option>
                <option value="en">English</option>
                <option value="bn">বাংলা</option>
              </Select>
            </Field>
          </div>
        </Panel>

        <div className="space-y-3">
          <Panel className="p-4">
            <h2 className="mb-3 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Voice identity</h2>
            <div className="space-y-2.5">
              <Field label="Language">
                <Select
                  value={settings.voice.lang}
                  onChange={(event) => settings.updateVoice({ lang: event.target.value as 'en-US' | 'bn-BD' })}
                >
                  <option value="en-US">English (en-US)</option>
                  <option value="bn-BD">বাংলা (bn-BD)</option>
                </Select>
              </Field>
              <Slider label="Pitch" min={0.6} max={1.4} step={0.05} value={settings.voice.pitch} onChange={(pitch) => settings.updateVoice({ pitch })} format={(value) => value.toFixed(2)} />
              <Slider label="Rate" min={0.6} max={1.6} step={0.05} value={settings.voice.rate} onChange={(rate) => settings.updateVoice({ rate })} format={(value) => `${value.toFixed(2)}×`} />
              <Button variant="soft" className="w-full" onClick={preview} disabled={!speechSupport.synthesis}>
                <Volume2 size={14} /> Preview voice
              </Button>
              <p className="text-[10px] leading-relaxed text-mute/70">
                Voice output uses system voices installed on your device. Availability and accent depend on your OS.
              </p>
            </div>
          </Panel>

          <Panel className="p-4">
            <h2 className="mb-3 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Avatar</h2>
            <div className="space-y-2.5">
              <Field label="Render quality" hint="Lower quality saves battery and RAM on older phones.">
                <Select
                  value={settings.avatar.quality}
                  onChange={(event) => settings.updateAvatar({ quality: event.target.value as 'low' | 'medium' | 'high' })}
                >
                  <option value="low">Low — lightest</option>
                  <option value="medium">Medium — balanced</option>
                  <option value="high">High — densest particles</option>
                </Select>
              </Field>
              <Toggle
                label="Reduce motion"
                hint="Slows the idle animation and respects the system reduced-motion setting."
                checked={settings.avatar.reduceMotion}
                onChange={(reduceMotion) => settings.updateAvatar({ reduceMotion })}
              />
            </div>
          </Panel>

          <Panel className="p-4">
            <h2 className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">System prompt preview</h2>
            <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-white/5 bg-black/25 p-2.5 font-mono text-[10px] leading-relaxed text-mute">
              {persona.prompt || settings.customPersona || PERSONAS[0].prompt}
            </pre>
          </Panel>
        </div>
      </div>
    </div>
  );
}
