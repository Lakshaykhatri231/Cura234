// Shared types. Only ADD fields here, and make new fields optional (see CLAUDE.md 4.2).

export type Role = "doctor" | "nurse";
/** en = English, hinglish = Hindi in Roman script, hi = Hindi in Devanagari. */
export type Lang = "en" | "hinglish" | "hi";
export type Method = "voice" | "touch";
export type Speaker = "doctor" | "patient" | "nurse" | "unclear";
export type Channel = "consult" | "side";

export interface User {
  id: string;
  name: string;
  role: Role;
  unit: string;
}

export interface Word {
  w: string;
  /** 0..1. Simulated per word (the browser gives one number per result at most). */
  conf: number;
  alts?: string[];
}

export interface TranscriptLine {
  id: string; // L1, L2 ...
  speaker: Speaker;
  channel: Channel;
  text: string;
  raw?: string; // before filler removal
  words: Word[];
  at: number;
}

export type Sourced<T> = T & { source: string[] };

export type MedFlag =
  | "LASA"
  | "MISSING_FREQUENCY"
  | "MISSING_DURATION"
  | "MISSING_STRENGTH"
  | "DECIMAL_DOSE"
  | "UNIT_AMBIGUOUS"
  | "LOW_CONFIDENCE"
  | "NOT_IN_LEXICON"
  | "CHANGED_IN_CONSULT";

export interface Medication {
  id: string;
  brand: string;
  /** Filled from the local drug list only, never from the model. */
  generic?: string;
  strength?: string;
  frequency?: string;
  duration?: string;
  timing?: string;
  flags: MedFlag[];
  source: string[];
  /** A later line dictated a different value. Never applied without confirmation. */
  pendingChange?: { field: "strength" | "frequency" | "duration"; to: string; source: string[] };
}

export type VitalKind = "BP" | "Temp" | "Pulse" | "SpO2" | "RR" | "RBS" | "Weight" | "Pain";

export interface VitalReading {
  kind: VitalKind;
  value: string;
  unit: string;
}

export interface SymptomItem {
  name: string;
  duration?: string;
  severity?: string;
  negated: boolean;
  /** Earlier value, when the patient corrected it during the consultation. */
  was?: string;
}

export interface ConsultNote {
  patientId: string;
  encounterId: string;
  createdAt: string;
  language: "en" | "hi" | "mixed";
  chiefComplaint: Sourced<{ text: string }>[];
  symptoms: Sourced<SymptomItem>[];
  history: Sourced<{ text: string }>[];
  examination: Sourced<{ text: string }>[];
  vitals: Sourced<VitalReading>[];
  /** Empty = "Not stated". Never derived from symptoms. */
  diagnosisAsStated: Sourced<{ text: string }>[];
  investigations: Sourced<{ test: string }>[];
  medications: Medication[];
  advice: Sourced<{ text: string }>[];
  followUp?: Sourced<{ interval?: string; date?: string; condition?: string }>;
  unclear: { text: string; reason: string; source: string[] }[];
  excludedLines: string[];
}

export interface Patient {
  id: string;
  name: string;
  nameHi?: string;
  age: number;
  sex: "M" | "F";
  setting: "opd" | "ward";
  ward?: string;
  bed?: number;
  token?: number;
  reason?: string;
  langPref: "en" | "hi" | "hinglish" | "ta";
  conditions: string[];
  currentMeds: string[];
  allergies: string[];
  admittedOn?: string;
  /** Ward only: scheduled doses for the medication administration list. */
  schedule?: { drug: string; dose: string; time: string }[];
}

export interface Encounter {
  id: string;
  patientId: string;
  date: string; // ISO
  doctor: string;
  language: "en" | "hi" | "mixed";
  status: "draft" | "approved" | "revised";
  version: number;
  vitals: VitalReading[];
  chiefComplaint: string[];
  diagnosisAsStated: string[];
  medications: Medication[];
  reports: string[];
  noteText_hi?: string | null;
  /** Encounters recorded in Cura also carry the full note and transcript. */
  note?: ConsultNote;
  lines?: TranscriptLine[];
  engine?: "llm" | "simulated";
  approvedAt?: string;
  approvedBy?: string;
  /** Changes confirmed in review, shown as "was ..." tags. */
  changeLog?: { field: string; old: string; new: string; at: string }[];
}

export interface VitalsRecord {
  id: string;
  patientId: string;
  at: string;
  by: string;
  role: Role;
  readings: VitalReading[];
  status: "confirmed";
  method: Method;
  version: number;
  origin?: "device" | "server";
}

export interface Observation {
  id: string;
  patientId: string;
  at: string;
  by: string;
  kind: "observation" | "med_given";
  text: string;
  method: Method;
}

export interface Report {
  id: string;
  patientId: string;
  date: string;
  type: string; // CBC, KFT, HbA1c, TSH ...
  values: { name: string; value: number; unit: string }[];
  summary?: string;
}

export interface AuditEntry {
  seq?: number;
  at: string;
  userId: string;
  userName: string;
  role: Role;
  patientId: string;
  patientName: string;
  action: string;
  field: string;
  oldValue: string;
  newValue: string;
  method: Method;
  status: "confirmed" | "awaiting" | "cancelled" | "reverted" | "synced" | "conflict" | "refused";
}

export interface SyncItem {
  seq?: number;
  entity: "vitals" | "observations" | "encounters";
  entityId: string;
  op: "put";
  createdAt: string;
  status: "pending" | "synced" | "conflict";
  baseVersion: number;
  patientId: string;
  /** Present on a conflict: what the (simulated) server already holds. */
  server?: VitalsRecord;
}

export interface DictTerm {
  id: string;
  userId: string;
  term: string;
}

/** A spoken or tapped "yes". Repos refuse clinical writes without one. */
export interface Confirmation {
  method: Method;
  at: string;
  by: User;
}

export type PendingKind =
  | "open_patient"
  | "review_now"
  | "vitals"
  | "observation"
  | "med_edit"
  | "med_add"
  | "med_remove"
  | "followup"
  | "investigation"
  | "approve"
  | "revise"
  | "lasa";

/** Something Cura has read back and is waiting on. Never saved by timeout. */
export interface PendingItem {
  id: string;
  kind: PendingKind;
  readback: string;
  title: string;
  createdAt: number;
  /** Set once the read-back has been spoken; the 10 s countdown ends here. */
  deadline?: number;
  /** Navigation questions: dropped on timeout instead of going to the tray. */
  transient?: boolean;
  patientId?: string;
  encId?: string;
  medId?: string;
  med?: Medication;
  label?: string;
  readings?: VitalReading[];
  text?: string;
  obsKind?: "observation" | "med_given";
  followUp?: { interval: string; date: string };
  tests?: string[];
  options?: string[];
}

export interface TrendPoint {
  date: string;
  label: string;
  a: number;
  b?: number;
  source: string;
}

export interface Answer {
  text: string;
  found: boolean;
  metric?: string;
  unit?: string;
  seriesNames?: [string, string?];
  points?: TrendPoint[];
  sources: string[];
  target?: { a: number; b?: number; label: string };
}
