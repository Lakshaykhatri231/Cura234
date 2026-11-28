// Speech to text behind one small interface, so the browser recogniser can be
// swapped for a server model (e.g. Whisper) later without touching the engine.

import type { Lang } from "@/types";

export interface SttHandlers {
  onInterim(text: string): void;
  onFinal(text: string, confidence: number): void;
  onError(kind: "mic-denied" | "network" | "unsupported"): void;
  onStateChange(listening: boolean): void;
}

export interface SttProvider {
  readonly supported: boolean;
  start(lang: Lang, handlers: SttHandlers): void;
  stop(): void;
  /** Stop hearing while Cura speaks, without ending the session. */
  suspend(): void;
  resume(): void;
}

// Minimal typings for the Web Speech API (not in TypeScript's DOM lib).
interface RecognitionAlternative { transcript: string; confidence: number }
interface RecognitionResult { isFinal: boolean; 0: RecognitionAlternative; length: number }
interface RecognitionEvent { resultIndex: number; results: { length: number; [i: number]: RecognitionResult } }
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

class WebSpeechStt implements SttProvider {
  private rec: Recognition | null = null;
  private wanted = false;
  private suspended = false;
  private lang: Lang = "en-IN";
  private handlers: SttHandlers | null = null;

  get supported() {
    return recognitionCtor() !== null;
  }

  start(lang: Lang, handlers: SttHandlers) {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      handlers.onError("unsupported");
      return;
    }
    this.stop();
    this.lang = lang;
    this.handlers = handlers;
    this.wanted = true;
    this.suspended = false;
    this.open(Ctor);
  }

  private open(Ctor: RecognitionCtor) {
    const rec = new Ctor();
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = () => this.handlers?.onStateChange(true);
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0].transcript.trim();
        if (!text) continue;
        if (r.isFinal) {
          // Chrome reports 0 when it has no estimate; treat that as "unknown, fine".
          const c = r[0].confidence;
          this.handlers?.onFinal(text, c > 0 ? c : 0.9);
        } else {
          interim += `${text} `;
        }
      }
      this.handlers?.onInterim(interim.trim());
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        this.wanted = false;
        this.handlers?.onError("mic-denied");
      } else if (e.error === "network") {
        this.handlers?.onError("network");
      }
      // "no-speech" and "aborted" are normal; onend restarts the session.
    };
    rec.onend = () => {
      this.rec = null;
      this.handlers?.onInterim("");
      // Chrome ends a session after a pause; keep listening until told to stop.
      if (this.wanted && !this.suspended) {
        window.setTimeout(() => {
          if (this.wanted && !this.suspended && !this.rec) this.open(Ctor);
        }, 250);
      } else if (!this.wanted) {
        this.handlers?.onStateChange(false);
      }
    };
    this.rec = rec;
    try {
      rec.start();
    } catch {
      // start() throws if a session is already running; onend will retry.
    }
  }

  stop() {
    this.wanted = false;
    this.suspended = false;
    const rec = this.rec;
    this.rec = null;
    if (rec) {
      try {
        rec.abort();
      } catch {
        /* already stopped */
      }
    }
    this.handlers?.onStateChange(false);
  }

  suspend() {
    if (!this.wanted || this.suspended) return;
    this.suspended = true;
    try {
      this.rec?.abort();
    } catch {
      /* already stopped */
    }
  }

  resume() {
    if (!this.wanted || !this.suspended) return;
    this.suspended = false;
    const Ctor = recognitionCtor();
    if (Ctor && !this.rec) this.open(Ctor);
  }
}

export const stt: SttProvider = new WebSpeechStt();
