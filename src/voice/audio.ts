// Sounds, speech output and the live mic level. All real browser APIs, no audio assets.
"use client";
import type { Lang } from "@/types";

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq: number, startMs: number, durMs: number, gain = 0.12) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + startMs / 1000;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + durMs / 1000 + 0.02);
}

/** Wake chime: two sine tones, 660 then 880 Hz, 90 ms each. */
export function chime() {
  tone(660, 0, 90);
  tone(880, 90, 90);
}
export function tick() {
  tone(1040, 0, 45, 0.07);
}
export function errorTone() {
  tone(220, 0, 180, 0.1);
}

// ---------- speech synthesis ----------

function pickVoice(lang: Lang, preferred: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  if (preferred) {
    const v = voices.find((x) => x.name === preferred);
    if (v && (lang !== "hi" || v.lang.startsWith("hi"))) return v;
  }
  if (lang === "hi") return voices.find((v) => v.lang === "hi-IN") ?? voices.find((v) => v.lang.startsWith("hi"));
  return voices.find((v) => v.lang === "en-IN") ?? voices.find((v) => v.lang.startsWith("en"));
}

/** Speaks one reply. Resolves when it has finished (or would have, if speech is unavailable). */
export function speak(text: string, lang: Lang, preferred = ""): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return void setTimeout(resolve, 600);
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(lang, preferred);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    } else u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    u.rate = 1.05;
    u.pitch = 1;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      resolve();
    };
    // Some browsers never fire onend (no voices, tab in background). Never hang on it.
    const guard = setTimeout(finish, Math.min(12000, 900 + text.length * 75));
    u.onend = finish;
    u.onerror = finish;
    synth.speak(u);
  });
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

export function buzz() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(30);
}

// ---------- mic level meter + voice activity ----------
// The meter has its own getUserMedia stream with noise suppression on. The recogniser
// cannot take a processed stream: it always uses the browser's own capture. So the
// constraints below improve the level ring and voice-activity detection, not the ASR.

type LevelFn = (level: number) => void;
const levelSubs = new Set<LevelFn>();
const speechEndSubs = new Set<() => void>();
let noisySub: ((noisy: boolean) => void) | null = null;
let stream: MediaStream | null = null;
let raf = 0;
let vadThreshold = 0.06;

export const meter = {
  subscribe(fn: LevelFn) {
    levelSubs.add(fn);
    return () => void levelSubs.delete(fn);
  },
  onSpeechEnd(fn: () => void) {
    speechEndSubs.add(fn);
    return () => void speechEndSubs.delete(fn);
  },
  onNoisy(fn: (noisy: boolean) => void) {
    noisySub = fn;
  },
  /** Demo playback feeds a synthetic level so the ring still shows "speech". */
  push(level: number) {
    levelSubs.forEach((fn) => fn(level));
  },
  setWhisper(on: boolean) {
    vadThreshold = on ? 0.03 : 0.06;
  },
  get running() {
    return !!stream;
  },
  async start(): Promise<boolean> {
    if (stream) return true;
    const ac = audio();
    if (!ac || !navigator.mediaDevices?.getUserMedia) return false;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true } });
    } catch {
      return false;
    }
    const analyser = ac.createAnalyser();
    analyser.fftSize = 1024;
    ac.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    let smooth = 0;
    let speaking = false;
    let quietSince = 0;
    let loudSince = 0;
    let noisySince = 0;
    let noisy = false;
    const loop = () => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      const level = Math.min(1, rms * 6);
      smooth = smooth * 0.7 + level * 0.3;
      levelSubs.forEach((fn) => fn(smooth));
      const now = performance.now();
      if (smooth > vadThreshold) {
        quietSince = 0;
        loudSince ||= now;
        if (now - loudSince > 150) speaking = true;
      } else {
        loudSince = 0;
        quietSince ||= now;
        if (speaking && now - quietSince > 700) {
          speaking = false;
          speechEndSubs.forEach((fn) => fn());
        }
      }
      // A floor that never drops for 3 s means a noisy room.
      const floorHigh = smooth > 0.035 && !speaking;
      if (floorHigh) noisySince ||= now;
      else noisySince = 0;
      const nowNoisy = !!noisySince && now - noisySince > 3000;
      if (nowNoisy !== noisy) {
        noisy = nowNoisy;
        noisySub?.(noisy);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return true;
  },
  stop() {
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    levelSubs.forEach((fn) => fn(0));
  },
};
