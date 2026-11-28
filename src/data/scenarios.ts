// Demo scenarios: the 3-minute demo script as data. The scenario player
// (src/voice/scenario.ts) plays each step into the same pipeline as the
// recogniser: grey interim words first, then a final line. Nothing in here
// bypasses the engine, the safety layer or a confirmation.

import type { Speaker } from "@/types";

export interface ScenarioStep {
  /** What is "heard", exactly as the recogniser would return it. */
  say: string;
  /** Speaker label for a consultation line. Omitted: the engine's own guess. */
  speaker?: Speaker;
  /** Words heard with low confidence, with the alternatives the recogniser offered. */
  low?: Record<string, { conf: number; alts?: string[] }>;
  /** Line confidence; defaults to 0.94. */
  conf?: number;
  /** Cue shown to the presenter in the Dev panel. */
  cue?: string;
  /** The presenter says nothing: the player waits this long instead (e.g. to show the 10 s timeout). */
  silenceMs?: number;
}

export interface Scenario {
  id: string;
  title: string;
  role: "doctor" | "nurse";
  steps: ScenarioStep[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: "opd",
    title: "Act 1: Doctor OPD, Ramesh Sharma",
    role: "doctor",
    steps: [
      { say: "Hey Cura, open Ramesh Sharma", cue: "Two patients share this name" },
      { say: "54" },
      { say: "Haan" },
      { say: "Start consultation" },
      { say: "Haan Ramesh ji, bataiye kya problem hai?", speaker: "doctor" },
      { say: "Doctor sahab, bukhar teen din se hai, body ache bhi hai.", speaker: "patient", cue: "Fever 3 days, myalgia appear in the notes" },
      { say: "Khansi hai?", speaker: "doctor" },
      { say: "Nahi, cough nahi hai.", speaker: "patient" },
      { say: "Actually paanch din ho gaye bukhar ko.", speaker: "patient", cue: "Fever changes 3 → 5 days, old value kept" },
      { say: "Sister, bed twelve ka platelet report aaya?", speaker: "side", cue: "Side conversation, kept out of the notes" },
      { say: "Haan doctor, one lakh twenty thousand.", speaker: "side" },
      { say: "Temperature 101. Throat congested, chest clear.", speaker: "doctor" },
      { say: "Impression: viral fever with acute pharyngitis.", speaker: "doctor" },
      {
        say: "Dolo 650 TDS for three days. Augmentin 625 BD for five days.",
        speaker: "doctor",
        low: { "625": { conf: 0.72, alts: ["625", "650", "25"] } },
        cue: "“625” heard at 72%: shown in amber",
      },
      { say: "CBC karwa lijiye. Review after five days.", speaker: "doctor" },
      { say: "Cura, end consultation" },
      { say: "Haan", cue: "Review opens; Cura reads back Dolo" },
      { say: "Haan", cue: "Dolo saved; Augmentin read back" },
      { say: "Change Augmentin dose to 500 mg" },
      { say: "Haan" },
      { say: "Undo", cue: "Back to 625, unconfirmed" },
      { say: "Add Losar 50 once daily", cue: "Sound-alike: Losar or Lasix?" },
      { say: "Losar" },
      { say: "Haan", cue: "Losar saved; Augmentin 625 read back again" },
      { say: "Haan" },
      { say: "Approve prescription", cue: "Approval needs its own Haan" },
      { say: "Haan" },
      { say: "Read in Hindi" },
      { say: "Read in English" },
      { say: "How has BP changed over six months?" },
      { say: "Any ECG?", cue: "Not in records: Cura says so" },
    ],
  },
  {
    id: "ward",
    title: "Act 2: Nurse ward rounds",
    role: "nurse",
    steps: [
      { say: "Nurse mode" },
      { say: "Hey Cura, open Imran Khan" },
      { say: "Haan" },
      { say: "Record BP 130 over 85, temperature 99, pulse 82" },
      { say: "", silenceMs: 11000, cue: "Stay silent: after 10 s it is Awaiting confirmation, not saved" },
      { say: "Record SpO2 96", cue: "A new question; the unanswered one moves to the tray" },
      { say: "Haan" },
      { say: "What's pending?", cue: "Cura reads back the unanswered vitals" },
      { say: "Haan" },
      { say: "Approve prescription", cue: "Nurses cannot approve" },
      { say: "Audit log" },
    ],
  },
];
