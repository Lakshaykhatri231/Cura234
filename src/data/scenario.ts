// The 3-minute demo script as data. Demo mode plays these lines through the very same
// handleUtterance() pipeline as live speech; only the recogniser is replaced.
// Speaker labels, side conversations and low-confidence words are SCRIPTED here.
import type { Speaker } from "@/types";

export interface ScenarioStep {
  say?: string;
  speaker?: Speaker;
  side?: boolean;
  /** word -> confidence, for the amber low-confidence treatment */
  lowConf?: Record<string, number>;
  alts?: string[];
  /** A non-spoken step the presenter would do by hand. */
  action?: "role:nurse" | "offline:on" | "offline:off" | "wait" | "keep-both" | "nav:/audit";
  label?: string;
  /** Pause after this step when auto-playing. */
  waitMs?: number;
}

export const DEMO: ScenarioStep[] = [
  // Act 1: doctor, OPD
  { say: "Hey Cura, open Ramesh Sharma" },
  { say: "Fifty-four" },
  { say: "Haan" },
  { say: "Start consultation" },
  { say: "Haan Ramesh ji, bataiye kya problem hai?", speaker: "doctor" },
  { say: "Doctor sahab, bukhar teen din se hai, body ache bhi hai.", speaker: "patient" },
  { say: "Khansi hai?", speaker: "doctor" },
  { say: "Nahi, cough nahi hai.", speaker: "patient" },
  { say: "Actually paanch din ho gaye bukhar ko.", speaker: "patient" },
  { say: "Sister, bed twelve ka platelet report aaya?", speaker: "doctor", side: true },
  { say: "Haan doctor, one lakh twenty thousand.", speaker: "nurse", side: true },
  { say: "Temperature 101. Throat congested, chest clear.", speaker: "doctor" },
  { say: "Impression: viral fever with acute pharyngitis.", speaker: "doctor" },
  { say: "Dolo 650 TDS for three days. Augmentin 625 BD for five days.", speaker: "doctor", lowConf: { "625": 0.72 }, alts: ["Dolo 650 TDS for three days. Augmentin 635 BD for five days."] },
  { say: "CBC karwa lijiye. Review after five days.", speaker: "doctor" },
  { say: "End consultation" },
  { say: "Haan" },
  { say: "Change Augmentin dose to 500 mg" },
  { say: "Haan" },
  { say: "Undo" },
  { say: "Add Losar 50 once daily", alts: ["Add Lasix 50 once daily"] },
  { say: "Losar" },
  { say: "Haan" },
  { say: "Approve prescription" },
  { say: "Haan" },
  { say: "Read in Hindi", waitMs: 2500 },
  { say: "How has BP changed over six months?" },
  { say: "Any ECG?" },
  // Act 2: nurse, ward
  { action: "role:nurse", label: "Switch to Nurse Priya Nair" },
  { say: "Hey Cura, open bed twelve" },
  { say: "Haan" },
  { say: "Record BP 130 over 85, temperature 99, pulse 82" },
  { action: "wait", label: "Stay silent: the 10 s countdown runs out, nothing is saved", waitMs: 13500 },
  { say: "What's pending?" },
  { say: "Haan" },
  { say: "Approve prescription" },
  { action: "offline:on", label: "Simulate offline" },
  { say: "Record SpO2 96" },
  { say: "Haan" },
  { action: "offline:off", label: "Back online: sync finds a conflict", waitMs: 2500 },
  { action: "keep-both", label: "Conflict: keep both entries" },
  { action: "nav:/audit", label: "Open the audit log" },
];
