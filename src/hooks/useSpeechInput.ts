import { useCallback, useEffect, useRef, useState } from 'react';
import { createRecognizer, speechSupport, type SpeechRecognitionLike } from '../lib/voice/speech';

interface Options {
  lang: string;
  continuous: boolean;
  onFinal: (text: string) => void;
  onInterim?: (text: string) => void;
  onError?: (message: string) => void;
}

export function useSpeechInput({ lang, continuous, onFinal, onInterim, onError }: Options) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const activeRef = useRef(false);
  const handlers = useRef({ onFinal, onInterim, onError });
  handlers.current = { onFinal, onInterim, onError };

  const stop = useCallback(() => {
    activeRef.current = false;
    recognizerRef.current?.stop();
    recognizerRef.current = null;
    setListening(false);
    setInterim('');
  }, []);

  const start = useCallback(() => {
    if (!speechSupport.recognition) {
      handlers.current.onError?.('Speech recognition is not available in this browser. Try Chrome, Edge or Android Chrome.');
      return;
    }
    if (activeRef.current) return;

    const recognizer = createRecognizer({ lang, continuous });
    if (!recognizer) return;
    activeRef.current = true;
    recognizerRef.current = recognizer;

    recognizer.onstart = () => setListening(true);
    recognizer.onresult = (event) => {
      let finalText = '';
      let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) finalText += transcript;
        else interimText += transcript;
      }
      if (interimText) {
        setInterim(interimText);
        handlers.current.onInterim?.(interimText);
      }
      if (finalText.trim()) {
        setInterim('');
        handlers.current.onFinal(finalText.trim());
      }
    };
    recognizer.onerror = (event) => {
      const message =
        event.error === 'not-allowed' || event.error === 'service-not-allowed'
          ? 'Microphone permission was denied. Allow it in the browser site settings.'
          : event.error === 'no-speech'
            ? 'No speech detected. Try again.'
            : `Speech recognition error: ${event.error}`;
      handlers.current.onError?.(message);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        activeRef.current = false;
        setListening(false);
      }
    };
    recognizer.onend = () => {
      if (activeRef.current && continuous) {
        // Chrome ends sessions periodically; restart while the user wants it on.
        window.setTimeout(() => {
          if (activeRef.current) {
            try {
              recognizer.start();
            } catch {
              activeRef.current = false;
              setListening(false);
            }
          }
        }, 250);
      } else {
        activeRef.current = false;
        setListening(false);
        setInterim('');
      }
    };

    try {
      recognizer.start();
    } catch {
      activeRef.current = false;
      setListening(false);
      handlers.current.onError?.('Could not start the microphone. Check permissions.');
    }
  }, [continuous, lang]);

  useEffect(() => () => {
    activeRef.current = false;
    recognizerRef.current?.abort();
  }, []);

  return { listening, interim, start, stop, supported: speechSupport.recognition };
}

/** Real microphone amplitude for the listening avatar. */
export function useMicLevel(active: boolean): number {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!active || !navigator.mediaDevices?.getUserMedia) {
      setLevel(0);
      return;
    }
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    let frame = 0;
    let cancelled = false;

    const run = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        context = new AudioContext();
        const source = context.createMediaStreamSource(stream);
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        let last = 0;
        const tick = (time: number) => {
          analyser.getByteFrequencyData(data);
          const sum = data.reduce((acc, value) => acc + value, 0);
          const average = sum / data.length / 255;
          if (time - last > 80) {
            setLevel(Math.min(1, average * 2.6));
            last = time;
          }
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      } catch {
        setLevel(0);
      }
    };
    void run();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close();
    };
  }, [active]);
  return level;
}
