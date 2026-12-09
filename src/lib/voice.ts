interface SpeechRecognitionAlternative { transcript: string; confidence: number }
interface SpeechRecognitionResult { isFinal: boolean; length: number; [index: number]: SpeechRecognitionAlternative }
interface SpeechRecognitionEventLike { resultIndex: number; results: { length: number; [index: number]: SpeechRecognitionResult } }
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type RecognitionCtor = new () => SpeechRecognitionLike;

export function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechSupport(): { recognition: boolean; synthesis: boolean } {
  return {
    recognition: Boolean(recognitionCtor()),
    synthesis: typeof window !== 'undefined' && 'speechSynthesis' in window,
  };
}

export function recognitionLang(language: 'auto' | 'en' | 'bn'): string {
  if (language === 'bn') return 'bn-BD';
  if (language === 'en') return 'en-US';
  return navigator.language?.toLowerCase().startsWith('bn') ? 'bn-BD' : (navigator.language || 'en-US');
}

export interface ListenHandlers {
  lang: string;
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onStart?: () => void;
  onEnd?: () => void;
}

export class SpeechController {
  private recognition: SpeechRecognitionLike | null = null;
  private listening = false;

  get isListening(): boolean {
    return this.listening;
  }

  start(handlers: ListenHandlers): boolean {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      handlers.onError('Speech recognition is not available in this browser. Chrome, Edge and Android Chrome support it.');
      return false;
    }
    this.stop();
    const recognition = new Ctor();
    recognition.lang = handlers.lang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      this.listening = true;
      handlers.onStart?.();
    };
    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) handlers.onFinal(transcript.trim());
        else interim += transcript;
      }
      if (interim) handlers.onInterim?.(interim);
    };
    recognition.onerror = (event) => {
      this.listening = false;
      const map: Record<string, string> = {
        'not-allowed': 'Microphone permission was denied. Allow the microphone for this site and try again.',
        'service-not-allowed': 'The browser blocked the speech service for this page.',
        'no-speech': 'I did not hear any speech.',
        network: 'Speech recognition needs a network connection in this browser.',
        aborted: 'Listening stopped.',
      };
      handlers.onError(map[event.error] ?? `Speech recognition error: ${event.error}`);
    };
    recognition.onend = () => {
      this.listening = false;
      handlers.onEnd?.();
    };

    try {
      recognition.start();
      this.recognition = recognition;
      return true;
    } catch (err) {
      handlers.onError(err instanceof Error ? err.message : 'Could not start the microphone.');
      return false;
    }
  }

  stop(): void {
    try { this.recognition?.stop(); } catch { /* ignore */ }
    this.recognition = null;
    this.listening = false;
  }
}

export function listVoices(): SpeechSynthesisVoice[] {
  if (!('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function speakText(text: string, opts: { lang?: string; rate?: number; voiceURI?: string } = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!('speechSynthesis' in window)) {
      reject(new Error('Speech synthesis is not available in this browser.'));
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text.slice(0, 3000));
    // Some headless/embedded browsers never fire onend; never leave the UI stuck in "speaking".
    const guard = setTimeout(() => resolve(), Math.min(20000, 3000 + text.length * 60));
    if (opts.lang) utterance.lang = opts.lang;
    utterance.rate = opts.rate ?? 1;
    const voice = listVoices().find((v) => v.voiceURI === opts.voiceURI);
    if (voice) utterance.voice = voice;
    const finish = (error?: string) => {
      clearTimeout(guard);
      if (error) reject(new Error(`Speech synthesis failed: ${error}`));
      else resolve();
    };
    utterance.onend = () => finish();
    utterance.onerror = (event) => {
      if (event.error === 'interrupted' || event.error === 'canceled') finish();
      else finish(event.error);
    };
    window.speechSynthesis.speak(utterance);
  });
}

export function stopSpeech(): void {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
