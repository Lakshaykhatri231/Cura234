// Speech-to-text behind one small interface, so the engine never talks to a browser
// API directly. Today: the Web Speech API (Chrome/Edge, needs internet because Chrome
// sends audio to a server). Production would swap in an Indic medical ASR here.
"use client";

export interface SttResult {
  text: string;
  /** Per-result confidence from the browser. Often 0, so the engine treats 0 as unknown. */
  conf: number;
  alts: string[];
}

export interface SttHandlers {
  onInterim(text: string): void;
  onFinal(result: SttResult): void;
  onError(code: "not-allowed" | "audio-capture" | "network" | "no-speech" | "unsupported" | string): void;
}

export interface SttProvider {
  readonly supported: boolean;
  start(lang: string, handlers: SttHandlers): void;
  stop(): void;
}

interface RecAlt { transcript: string; confidence: number }
interface RecResult { isFinal: boolean; length: number; [i: number]: RecAlt }
interface RecEvent { resultIndex: number; results: { length: number; [i: number]: RecResult } }
interface Rec {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}

function recCtor(): (new () => Rec) | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** If no final arrives this long after the last interim, the interim is promoted. */
const PROMOTE_MS = 1500;

export class WebSpeechStt implements SttProvider {
  private rec: Rec | null = null;
  private active = false;
  private lang = "en-IN";
  private handlers: SttHandlers | null = null;
  private promoteTimer: ReturnType<typeof setTimeout> | null = null;
  private promoted = "";
  private fatal = false;

  get supported() {
    return !!recCtor();
  }

  start(lang: string, handlers: SttHandlers) {
    this.handlers = handlers;
    this.lang = lang;
    this.fatal = false;
    if (this.active) {
      // language switch: restart with the new language, transcript continues
      this.rec?.abort();
      return;
    }
    this.active = true;
    this.spawn();
  }

  stop() {
    this.active = false;
    if (this.promoteTimer) clearTimeout(this.promoteTimer);
    this.rec?.abort();
    this.rec = null;
  }

  private spawn() {
    const Ctor = recCtor();
    if (!Ctor) {
      this.active = false;
      this.handlers?.onError("unsupported");
      return;
    }
    const rec = new Ctor();
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          const text = r[0].transcript.trim();
          if (this.promoteTimer) clearTimeout(this.promoteTimer);
          if (text && text !== this.promoted) {
            const alts: string[] = [];
            for (let k = 1; k < r.length; k++) alts.push(r[k].transcript.trim());
            this.handlers?.onFinal({ text, conf: r[0].confidence || 0, alts });
          }
          this.promoted = "";
        } else interim += r[0].transcript;
      }
      interim = interim.trim();
      this.handlers?.onInterim(interim);
      if (this.promoteTimer) clearTimeout(this.promoteTimer);
      if (interim) {
        this.promoteTimer = setTimeout(() => {
          // The recogniser went quiet without finalising: commit what we have, at lower confidence.
          this.promoted = interim;
          this.handlers?.onInterim("");
          this.handlers?.onFinal({ text: interim, conf: 0.7, alts: [] });
          this.rec?.abort();
        }, PROMOTE_MS);
      }
    };
    rec.onerror = (e) => {
      if (e.error === "aborted") return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "audio-capture") {
        this.fatal = true;
        this.active = false;
      }
      if (e.error !== "no-speech") this.handlers?.onError(e.error === "service-not-allowed" ? "not-allowed" : e.error);
    };
    // Chrome ends a session after silence or ~60 s. Restart while the mic is meant to be on.
    rec.onend = () => {
      this.rec = null;
      if (this.active && !this.fatal) setTimeout(() => this.active && this.spawn(), 150);
    };
    this.rec = rec;
    try {
      rec.start();
    } catch {
      /* already started */
    }
  }
}

export const stt: SttProvider = new WebSpeechStt();
