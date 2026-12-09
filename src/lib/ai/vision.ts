import type { AttachmentPayload } from '../../types';
import { getApiKey } from '../security/vault';
import { AIError } from './provider';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

interface VisionPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

/**
 * One-shot multimodal analysis used by the Visual Hub and document tools.
 * The user's own key is read from the local vault at call time.
 */
export async function analyzeMedia(
  prompt: string,
  attachments: AttachmentPayload[],
  model = 'gemini-2.5-flash',
): Promise<string> {
  const key = await getApiKey();
  if (!key) {
    throw new AIError('no-key', 'Add your Gemini API key in Settings → AI provider to analyze files.');
  }

  const parts: VisionPart[] = [{ text: prompt }];
  for (const attachment of attachments) {
    if (attachment.base64) {
      parts.push({ inlineData: { mimeType: attachment.ref.mime, data: attachment.base64 } });
    } else if (attachment.text) {
      parts.push({ text: `File "${attachment.ref.name}":\n${attachment.text.slice(0, 80_000)}` });
    }
  }

  const response = await fetch(`${API_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
    }),
  }).catch(() => {
    throw new AIError('network', 'Could not reach Gemini. Check your connection.');
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new AIError('auth', 'Your API key was rejected by Gemini. Verify it in Settings.');
    }
    if (response.status === 429) {
      throw new AIError('rate', 'Gemini rate limit reached for this key. Wait a moment and retry.');
    }
    throw new AIError('unknown', `Gemini returned status ${response.status}.`);
  }

  const payload = (await response.json()) as { candidates?: { content?: { parts?: VisionPart[] } }[] };
  const text = (payload.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('')
    .trim();
  if (!text) throw new AIError('unknown', 'Gemini returned an empty analysis.');
  return text;
}

export async function fileToPayload(file: File): Promise<AttachmentPayload> {
  const kind: AttachmentPayload['ref']['kind'] = file.type.startsWith('image/')
    ? 'image'
    : file.type === 'application/pdf'
      ? 'document'
      : 'text';

  const ref = {
    id: `att_${Date.now().toString(36)}`,
    name: file.name,
    mime: file.type || 'application/octet-stream',
    kind,
    size: file.size,
  };

  if (kind === 'text') {
    const text = await file.text();
    return { ref, text };
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return { ref, base64: btoa(binary) };
}

export function dataUrlToPayload(dataUrl: string, name = 'image.png'): AttachmentPayload {
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!match) throw new Error('Unsupported image data.');
  return {
    ref: { id: `att_${Date.now().toString(36)}`, name, mime: match[1], kind: 'image', size: match[2].length },
    base64: match[2],
  };
}
