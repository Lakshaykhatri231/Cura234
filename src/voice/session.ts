// One store for everything the voice layer and the screens share:
// who is using Cura, what it is doing right now, and what it last said.

import { create } from "zustand";
import type { Encounter, Lang, Patient, Role } from "@/types";

export interface Pending {
  id: string;
  /** What Cura asked, shown on screen while waiting. */
  prompt: string;
  kind: "yesno" | "choice" | "value";
  options?: string[];
  /** Set after 10 s of silence. The item stays unsaved; nothing auto-confirms. */
  timedOut: boolean;
  onYes?: (by: "voice" | "tap") => void | Promise<void>;
  onNo?: () => void | Promise<void>;
  onChoice?: (option: string) => void | Promise<void>;
  /** Returns false when the reply could not be used. */
  onValue?: (text: string) => boolean | Promise<boolean>;
  /** Unanswered questions with this set go to the "Awaiting confirmation" tray instead of vanishing. */
  trayLabel?: string;
  /** What kind of item it is ("vitals"), so the engine can reset any draft that belongs to it. */
  tag?: string;
}

export interface Reply {
  text: string;
  en: string;
  hi?: string;
  at: number;
}

export interface UndoEntry {
  label: string;
  undo: () => void | Promise<void>;
}

export const USERS: Record<Role, string> = {
  doctor: "Dr. Anjali Mehta",
  nurse: "Sr. Mary Thomas",
};

interface SessionState {
  role: Role;
  /** Language the recogniser listens in. */
  lang: Lang;
  /** Language Cura replies in. */
  replyLang: Lang;
  muted: boolean;
  micOn: boolean;
  listening: boolean;
  paused: boolean;
  /** Grey words still being recognised. */
  interim: string;
  reply: Reply | null;
  pending: Pending | null;
  busy: boolean;
  /** Briefly true after a confirmed save. */
  savedFlash: boolean;
  error: string | null;
  /** "simulated" or the LLM model id; null until the server has been asked. */
  model: string | null;
  sttSupported: boolean;
  patient: Patient | null;
  /** The encounter being recorded or reviewed. */
  enc: Encounter | null;
  consulting: boolean;
  sideMode: boolean;
  structuring: boolean;
  /** The medicine Cura is currently asking about. */
  focusMedId: string | null;
  /** Medicines the clinician said "no" to in this review; not asked again unprompted. */
  declined: string[];
  /** Transcript lines to highlight (the sources of a tapped note line). */
  highlight: number[];
  undoStack: UndoEntry[];
  /** Questions that got no answer in 10 s and were replaced by a newer one. Never saved. */
  tray?: Pending[];
  /** Simulated or real loss of network; writes queue on this device. */
  offline?: boolean;
  /** Demo mode: a scripted scenario feeds the same pipeline as the recogniser. */
  demo?: boolean;
  /** Live mic input level, 0..1, for the level ring. */
  level?: number;
  set: (patch: Partial<SessionState>) => void;
}

export const useSession = create<SessionState>((set) => ({
  role: "doctor",
  lang: "en-IN",
  replyLang: "en-IN",
  muted: false,
  micOn: false,
  listening: false,
  paused: false,
  interim: "",
  reply: null,
  pending: null,
  busy: false,
  savedFlash: false,
  error: null,
  model: null,
  sttSupported: true,
  patient: null,
  enc: null,
  consulting: false,
  sideMode: false,
  structuring: false,
  focusMedId: null,
  declined: [],
  highlight: [],
  undoStack: [],
  tray: [],
  offline: false,
  demo: false,
  level: 0,
  set: (patch) => set(patch),
}));

export type VoiceStatus = "off" | "listening" | "processing" | "confirm" | "awaiting" | "saved" | "paused";

/** The single status shown in the strip and on the mic. */
export function voiceStatus(s: Pick<SessionState, "paused" | "pending" | "busy" | "structuring" | "savedFlash" | "micOn">): VoiceStatus {
  if (s.paused) return "paused";
  if (s.pending) return s.pending.timedOut ? "awaiting" : "confirm";
  if (s.savedFlash) return "saved";
  if (s.busy) return "processing";
  if (s.micOn) return "listening";
  return "off";
}

export const STATUS_LABELS: Record<VoiceStatus, string> = {
  off: "Mic off",
  listening: "Listening",
  processing: "Processing",
  confirm: "Confirm?",
  awaiting: "Awaiting confirmation",
  saved: "Saved",
  paused: "Paused",
};
