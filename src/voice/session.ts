// Voice session state (Zustand). One store for: who is signed in, what the mic is
// doing, the live consultation, and what is waiting for a "Haan".
"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Answer, ConsultNote, Lang, PendingItem, TranscriptLine, User } from "@/types";

export type Mode = "idle" | "listening" | "consulting" | "paused" | "processing";
/** off = not listening, open = hears every command, wake = only reacts to "Hey Cura". */
export type MicMode = "off" | "open" | "wake";

export interface Settings {
  lang: Lang;
  sttLang: "en-IN" | "hi-IN";
  /** Hindi records shown in Devanagari or as a Roman/English summary. */
  script: "deva" | "roman";
  wake: boolean;
  whisper: boolean;
  night: boolean;
  demo: boolean;
  forceMock: boolean;
  simulateOffline: boolean;
  threshold: number;
  showLineIds: boolean;
  showRaw: boolean;
  voiceKeyed: boolean;
  ttsVoice: string;
}

export interface FactChange {
  field: string;
  old: string;
  new: string;
  source: string;
  at: number;
}

export interface Session {
  hydrated: boolean;
  user: User | null;
  settings: Settings;
  mode: Mode;
  mic: MicMode;
  speaking: boolean;
  savedAt: number;
  error: string | null;
  noisy: boolean;
  sttSupported: boolean;
  /** Commands without "Hey Cura" are accepted until this time (after a wake or a question). */
  armedUntil: number;
  caption: { text: string; from: "cura" | "heard"; at: number } | null;
  interim: string;
  lastReply: string;
  patientId: string | null;
  encounterId: string | null;
  disambig: string[] | null;
  lines: TranscriptLine[];
  draft: ConsultNote | null;
  changes: FactChange[];
  sideMode: boolean;
  startedAt: number | null;
  procStep: number;
  pending: PendingItem | null;
  tray: PendingItem[];
  focusMedId: string | null;
  answer: (Answer & { patientId: string; question: string }) | null;
  online: boolean;
  toldOffline: boolean;
  syncing: boolean;
  demoIndex: number;
  demoAuto: boolean;
  demoBusy: boolean;
  devOpen: boolean;
  trayOpen: boolean;
  helpAt: number;
  /** Text a chip wants placed in the type box ("Change dose to "). */
  prefill: string;
  set: (patch: Partial<Session>) => void;
  setSettings: (patch: Partial<Settings>) => void;
}

export const DEFAULT_SETTINGS: Settings = {
  lang: "en", sttLang: "en-IN", script: "deva", wake: false, whisper: false, night: false,
  demo: false, forceMock: false, simulateOffline: false, threshold: 0.8,
  showLineIds: true, showRaw: false, voiceKeyed: false, ttsVoice: "",
};

export const useSession = create<Session>()(
  persist(
    (set) => ({
      hydrated: false,
      user: null,
      settings: DEFAULT_SETTINGS,
      mode: "idle",
      mic: "off",
      speaking: false,
      savedAt: 0,
      error: null,
      noisy: false,
      sttSupported: true,
      armedUntil: 0,
      caption: null,
      interim: "",
      lastReply: "",
      patientId: null,
      encounterId: null,
      disambig: null,
      lines: [],
      draft: null,
      changes: [],
      sideMode: false,
      startedAt: null,
      procStep: -1,
      pending: null,
      tray: [],
      focusMedId: null,
      answer: null,
      online: true,
      toldOffline: false,
      syncing: false,
      demoIndex: 0,
      demoAuto: false,
      demoBusy: false,
      devOpen: false,
      trayOpen: false,
      helpAt: 0,
      prefill: "",
      set: (patch) => set(patch),
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    }),
    {
      name: "cura-session",
      // v1: the light theme became the default (28 Nov redesign); older saved sessions switch once.
      version: 1,
      migrate: (state, version) => {
        const st = state as { settings?: Partial<Settings> };
        return (version < 1 && st.settings ? { ...st, settings: { ...st.settings, night: false } } : st) as Session;
      },
      skipHydration: true,
      // Unconfirmed items survive a reload, still unsaved, still in the tray.
      partialize: (s) => ({ user: s.user, settings: s.settings, patientId: s.patientId, encounterId: s.encounterId, tray: s.tray, demoIndex: s.demoIndex }),
    },
  ),
);

export function isOffline(): boolean {
  const s = useSession.getState();
  return s.settings.simulateOffline || !s.online;
}

/** The single state shown in the header pill. */
export type Shown = "idle" | "listening" | "consulting" | "paused" | "processing" | "speaking" | "awaiting" | "saved" | "error";

export function shownState(s: Pick<Session, "mode" | "mic" | "speaking" | "pending" | "savedAt" | "error">, now: number): Shown {
  if (s.error) return "error";
  if (s.mode === "processing") return "processing";
  if (s.pending) return "awaiting";
  if (now - s.savedAt < 1500) return "saved";
  if (s.speaking) return "speaking";
  if (s.mode === "consulting") return "consulting";
  if (s.mode === "paused") return "paused";
  if (s.mic === "open" || s.mode === "listening") return "listening";
  return "idle";
}
