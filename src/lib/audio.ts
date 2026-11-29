import { useCallback, useEffect, useRef, useState } from 'react';

/* ---------- microphone level (real) ---------- */
export type MicState = 'idle' | 'starting' | 'on' | 'denied' | 'unavailable';

// Opens the microphone and exposes a live analyser. Bars and the mic ring read from `levels`
// (a ref, updated every frame) so React does not re-render 60 times a second.
export function useMic() {
  const [state, setState] = useState<MicState>('idle');
  const ctx = useRef<AudioContext | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const raf = useRef(0);
  const levels = useRef({ rms: 0, bins: new Float32Array(40) });

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    ctx.current?.close().catch(() => {});
    ctx.current = null; stream.current = null; analyser.current = null;
    levels.current.rms = 0; levels.current.bins.fill(0);
    setState((s) => (s === 'on' || s === 'starting' ? 'idle' : s));
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setState('unavailable'); return false; }
    setState('starting');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const c = new AudioContext();
      const src = c.createMediaStreamSource(s);
      const a = c.createAnalyser();
      a.fftSize = 512; a.smoothingTimeConstant = 0.75;
      src.connect(a);
      ctx.current = c; stream.current = s; analyser.current = a;
      const time = new Float32Array(a.fftSize);
      const freq = new Uint8Array(a.frequencyBinCount);
      const tick = () => {
        if (!analyser.current) return;
        a.getFloatTimeDomainData(time);
        let sum = 0; for (let i = 0; i < time.length; i++) sum += time[i] * time[i];
        const rms = Math.min(1, Math.sqrt(sum / time.length) * 5);
        levels.current.rms += (rms - levels.current.rms) * 0.35;
        a.getByteFrequencyData(freq);
        const bins = levels.current.bins, n = bins.length;
        for (let i = 0; i < n; i++) {
          const lo = Math.floor(Math.pow(i / n, 1.6) * 120) + 2, hi = Math.max(lo + 1, Math.floor(Math.pow((i + 1) / n, 1.6) * 120) + 2);
          let m = 0; for (let j = lo; j < hi; j++) m = Math.max(m, freq[j]);
          bins[i] += (m / 255 - bins[i]) * 0.4;
        }
        raf.current = requestAnimationFrame(tick);
      };
      tick();
      setState('on');
      return true;
    } catch (e) {
      setState((e as DOMException)?.name === 'NotAllowedError' ? 'denied' : 'unavailable');
      return false;
    }
  }, []);

  useEffect(() => stop, [stop]);
  return { state, start, stop, levels };
}

/* ---------- speech recognition (real, when the browser has it) ---------- */
interface SRResult { isFinal: boolean; 0: { transcript: string } }
interface SREvent { resultIndex: number; results: ArrayLike<SRResult> }
interface SR { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: SREvent) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }

export const speechSupported = () => typeof window !== 'undefined' && !!((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition);

export function useSpeech(opts: { lang: string; onFinal: (text: string) => void }) {
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const rec = useRef<SR | null>(null);
  const want = useRef(false);
  const onFinal = useRef(opts.onFinal);
  onFinal.current = opts.onFinal;

  const start = useCallback(() => {
    if (!speechSupported()) { setError('unsupported'); return; }
    const W = window as unknown as Record<string, new () => SR>;
    const r = new (W.SpeechRecognition || W.webkitSpeechRecognition)();
    r.lang = opts.lang; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => {
      let tmp = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) { const t = res[0].transcript.trim(); if (t) onFinal.current(t); }
        else tmp += res[0].transcript;
      }
      setInterim(tmp);
    };
    r.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') setError(e.error); };
    r.onend = () => { if (want.current) { try { r.start(); } catch { /* already started */ } } };
    want.current = true; rec.current = r; setError('');
    try { r.start(); } catch { /* ignore */ }
  }, [opts.lang]);

  const stop = useCallback(() => {
    want.current = false;
    rec.current?.stop(); rec.current = null; setInterim('');
  }, []);

  useEffect(() => () => { want.current = false; rec.current?.abort(); }, []);
  return { start, stop, interim, error };
}

/* ---------- one-shot voice question (History Assistant) ---------- */
export function listenOnce(lang: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!speechSupported()) { reject(new Error('unsupported')); return; }
    const W = window as unknown as Record<string, new () => SR>;
    const r = new (W.SpeechRecognition || W.webkitSpeechRecognition)();
    r.lang = lang; r.continuous = false; r.interimResults = false;
    let done = false;
    r.onresult = (e) => { done = true; resolve(e.results[0]?.[0]?.transcript ?? ''); };
    r.onerror = (e) => { if (!done) { done = true; reject(new Error(e.error)); } };
    r.onend = () => { if (!done) resolve(''); };
    r.start();
  });
}

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
