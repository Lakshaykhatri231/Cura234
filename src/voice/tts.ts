// Spoken replies. Recognition is suspended while Cura talks so it does not
// transcribe its own voice.

import { stt } from "@/voice/stt";
import type { Lang } from "@/types";

let audioCtx: AudioContext | null = null;

/** Short two-note chime: mic on, or wake word heard. */
export function chime(up = true) {
  if (typeof window === "undefined") return;
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    const notes = up ? [660, 880] : [880, 660];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = "sine";
      const t = ctx.currentTime + i * 0.11;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  } catch {
    /* audio not available; the chime is optional */
  }
}

function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang === lang) ??
    voices.find((v) => v.lang.startsWith(lang.slice(0, 2))) ??
    (lang === "en-IN" ? voices.find((v) => v.lang.startsWith("en")) : undefined)
  );
}

/** Speaks and resolves when done. Resolves at once if speech is unavailable. */
export function speak(text: string, lang: Lang): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) {
      resolve();
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const voice = pickVoice(lang);
    if (voice) u.voice = voice;
    u.rate = 1.05;

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(guard);
      stt.resume();
      resolve();
    };
    // Some browsers never fire onend (no voices installed); do not hang on them.
    const guard = window.setTimeout(finish, 1500 + text.length * 90);
    u.onend = finish;
    u.onerror = finish;
    stt.suspend();
    synth.speak(u);
  });
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
