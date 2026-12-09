import { useEffect, useRef, useState } from 'react';
import { useSonic } from '../../lib/sonicApi';
import { useApp } from '../../lib/store';
import { readFileAsDataUrl, dataUrlToBase64 } from '../../lib/documents';
import { prettyBytes } from '../../lib/util';
import { Badge, Button, Empty, Field, Icon, Input, Textarea } from '../ui';

interface LoadedImage { name: string; dataUrl: string; mimeType: string; size: number }

export default function VisualHubPanel() {
  const { runSkill, captureScreen, toast } = useSonic();
  const { state } = useApp();
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [question, setQuestion] = useState('Describe this image, then list anything important or unusual.');
  const [analysis, setAnalysis] = useState('');
  const [busy, setBusy] = useState(false);
  const [video, setVideo] = useState<{ name: string; url: string; size: number } | null>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const last = localStorage.getItem('sonic.v1.lastCapture');
    if (last) setImage({ name: 'screen-capture.png', dataUrl: last, mimeType: 'image/png', size: 0 });
  }, []);

  const loadImage = async (file: File) => {
    const dataUrl = await readFileAsDataUrl(file);
    setImage({ name: file.name, dataUrl, mimeType: file.type || 'image/png', size: file.size });
    setAnalysis('');
  };

  const analyze = async () => {
    if (!image) return;
    if (!state.keys.length) { toast('Add an API key to analyze images — vision needs the model.', 'warn'); return; }
    setBusy(true);
    setAnalysis('');
    const result = await runSkill('image.analyze', {
      data: dataUrlToBase64(image.dataUrl),
      mimeType: image.mimeType,
      question,
    });
    setBusy(false);
    setAnalysis(result.ok ? result.output : (result.error ?? 'Analysis failed.'));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="subtle" onClick={() => imageRef.current?.click()}><Icon name="upload" className="h-3.5 w-3.5" />Open image</Button>
        <input ref={imageRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void loadImage(f); e.target.value = ''; }} />
        <Button size="sm" variant="subtle" onClick={async () => { const message = await captureScreen(); toast(message, 'info'); const last = localStorage.getItem('sonic.v1.lastCapture'); if (last) setImage({ name: 'screen-capture.png', dataUrl: last, mimeType: 'image/png', size: 0 }); }}>
          <Icon name="eye" className="h-3.5 w-3.5" />Capture screen
        </Button>
        <Button size="sm" variant="subtle" onClick={() => videoRef.current?.click()}><Icon name="play" className="h-3.5 w-3.5" />Open video</Button>
        <input ref={videoRef} type="file" accept="video/*" className="hidden" onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          if (video) URL.revokeObjectURL(video.url);
          setVideo({ name: f.name, url: URL.createObjectURL(f), size: f.size });
        }} />
        <Badge tone="muted">image generation: provider not configured</Badge>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="glass-soft p-3">
          <h3 className="label mb-2">Image</h3>
          {image ? (
            <div className="space-y-2">
              <div className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
                <img src={image.dataUrl} alt={image.name} className="max-h-[320px] w-full object-contain" />
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="truncate">{image.name}</span>
                {image.size > 0 && <span>{prettyBytes(image.size)}</span>}
              </div>
              <Field label="Ask about this image">
                <Textarea rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} />
              </Field>
              <Button variant="primary" size="sm" onClick={() => void analyze()} disabled={busy || !state.keys.length}>
                <Icon name="sparkles" className="h-3.5 w-3.5" />{busy ? 'Analyzing…' : 'Analyze with vision'}
              </Button>
              {!state.keys.length && <p className="text-[11px] text-amber-300">Image analysis needs a configured vision-capable model.</p>}
            </div>
          ) : (
            <Empty icon="image" title="No image loaded">Open an image or capture the screen. Files stay on this device unless you analyse them.</Empty>
          )}
        </div>

        <div className="glass-soft p-3">
          <h3 className="label mb-2">Analysis</h3>
          {analysis ? (
            <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap text-[12.5px] leading-relaxed text-slate-300">{analysis}</pre>
          ) : (
            <Empty icon="sparkles" title="Nothing analysed yet">Run an analysis to see the model’s description here. The result is never invented locally.</Empty>
          )}
        </div>
      </div>

      <div className="glass-soft p-3">
        <h3 className="label mb-2">Video</h3>
        {video ? (
          <div className="space-y-2">
            <video src={video.url} controls className="max-h-[300px] w-full rounded-xl border border-white/10 bg-black" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="truncate">{video.name} · {prettyBytes(video.size)}</span>
              <Badge tone="warn">analysis needs a video-capable provider</Badge>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-slate-500">Open a local video to preview it. Video understanding is not configured — SONIC will not pretend to describe it.</p>
        )}
      </div>
    </div>
  );
}
