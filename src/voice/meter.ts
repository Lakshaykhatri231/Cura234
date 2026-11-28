// Live mic level for the level ring, plus a simple voice-activity detector.
// Runs on its own getUserMedia stream with noise suppression on. The Web
// Speech recogniser opens the mic itself and cannot take this processed
// stream, so the two run side by side: this one only measures loudness.

import { useSession } from "@/voice/session";

let ctx: AudioContext | null = null;
let stream: MediaStream | null = null;
let raf = 0;
let speaking = false;
let speechStart = 0;
let silenceStart = 0;
const listeners = new Set<() => void>();

/** Called once each time someone finishes a stretch of speech (≥350 ms, then 800 ms quiet). */
export function onSpeechEnd(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function startMeter(): Promise<void> {
  if (stream || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
    });
  } catch {
    stream = null;
    return; // no level ring; the recogniser reports mic errors itself
  }
  ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  let smooth = 0;
  let last = 0;

  const tick = (t: number) => {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    const rms = Math.sqrt(sum / buf.length);
    // Map roughly -50 dB..-10 dB to 0..1, then smooth so the ring does not jitter.
    const db = 20 * Math.log10(rms + 1e-8);
    const level = Math.min(1, Math.max(0, (db + 50) / 40));
    smooth = smooth * 0.7 + level * 0.3;
    if (t - last > 50) {
      last = t;
      useSession.getState().set({ level: Number(smooth.toFixed(2)) });
    }
    vad(level, t);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

function vad(level: number, t: number) {
  const loud = level > 0.32;
  if (loud) {
    if (!speaking) {
      speaking = true;
      speechStart = t;
    }
    silenceStart = 0;
    return;
  }
  if (!speaking) return;
  if (!silenceStart) silenceStart = t;
  if (t - silenceStart > 800) {
    const long = silenceStart - speechStart > 350;
    speaking = false;
    silenceStart = 0;
    if (long) listeners.forEach((fn) => fn());
  }
}

export function stopMeter() {
  cancelAnimationFrame(raf);
  stream?.getTracks().forEach((tr) => tr.stop());
  void ctx?.close();
  stream = null;
  ctx = null;
  speaking = false;
  useSession.getState().set({ level: 0 });
}
