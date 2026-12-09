/**
 * Web Speech API wrappers.
 *
 * Honest capability note: browser speech recognition is provided by the browser
 * vendor (Chrome/Edge use a cloud service; Firefox does not implement it) and
 * only runs while this tab is open and the microphone is granted. There is no
 * background/always-on listening in a web page.
 */

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechRecognitionResultLike };
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type RecognitionConstructor = new () => SpeechRecognitionLike;

function recognitionCtor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const candidate =
    (window as unknown as { SpeechRecognition?: RecognitionConstructor }).SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: RecognitionConstructor }).webkitSpeechRecognition;
  return candidate ?? null;
}

export const speechSupport = {
  get recognition(): boolean {
    return recognitionCtor() !== null;
  },
  get synthesis(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  },
};

export function createRecognizer(options: {
  lang: string;
  continuous: boolean;
  interimResults?: boolean;
}): SpeechRecognitionLike | null {
  const Ctor = recognitionCtor();
  if (!Ctor) return null;
  const recognizer = new Ctor();
  recognizer.lang = options.lang;
  recognizer.continuous = options.continuous;
  recognizer.interimResults = options.interimResults ?? true;
  recognizer.maxAlternatives = 1;
  return recognizer;
}

export function cancelSpeech(): void {
  if (speechSupport.synthesis) window.speechSynthesis.cancel();
}

export async function listVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!speechSupport.synthesis) return [];
  const existing = window.speechSynthesis.getVoices();
  if (existing.length) return existing;
  return new Promise((resolve) => {
    const timeout = window.setTimeout(() => resolve(window.speechSynthesis.getVoices()), 1500);
    window.speechSynthesis.onvoiceschanged = () => {
      window.clearTimeout(timeout);
      resolve(window.speechSynthesis.getVoices());
    };
  });
}

export interface SpeakOptions {
  lang: string;
  rate: number;
  pitch: number;
  voiceURI?: string | null;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export function speak(text: string, options: SpeakOptions): { cancel: () => void } {
  if (!speechSupport.synthesis) {
    options.onError?.('This browser has no speech synthesis.');
    return { cancel: () => undefined };
  }
  window.speechSynthesis.cancel();
  const chunks = splitForSpeech(text);
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find((candidate) => candidate.voiceURI === options.voiceURI);

  chunks.forEach((chunk, index) => {
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = options.lang;
    utterance.rate = options.rate;
    utterance.pitch = options.pitch;
    if (voice) utterance.voice = voice;
    if (index === 0) utterance.onstart = () => options.onStart?.();
    if (index === chunks.length - 1) utterance.onend = () => options.onEnd?.();
    utterance.onerror = (event) => {
      if (event.error !== 'interrupted' && event.error !== 'canceled') {
        options.onError?.(`Speech failed: ${event.error}`);
      }
      options.onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  });

  return { cancel: () => window.speechSynthesis.cancel() };
}

/** Chromium drops long utterances; split on word boundaries. */
function splitForSpeech(text: string): string[] {
  return (
    text
      .replace(/\s+/g, ' ')
      .match(/[\s\S]{1,180}(?=\s|$)/g)
      ?.map((chunk) => chunk.trim())
      .filter(Boolean) ?? [text]
  );
}
