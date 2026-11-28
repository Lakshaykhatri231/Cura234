// Shared types. Append-only: add new fields as optional, never rename or remove
// a field a teammate may be using (see CLAUDE.md, section 4.2).

export type Role = "doctor" | "nurse";
export type Lang = "en-IN" | "hi-IN";
export type Sex = "M" | "F";

export interface Patient {
  id: string; // e.g. "P-1001"
  name: string;
  /** Name in Devanagari, so Hindi speech recognition can match it. */
  nameHi?: string;
  age: number;
  sex: Sex;
  phone?: string;
  conditions: string[];
  allergies: string[];
  currentMedicines: string[];
  alerts: string[];
  /** Appointment slot today, "10:15". Absent means not on today's list. */
  todaySlot?: string;
  todayReason?: string;
}

export interface VitalRecord {
  id: string;
  patientId: string;
  date: string; // ISO
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  tempF?: number;
  spo2?: number;
  weightKg?: number;
  respRate?: number;
  recordedBy: string;
  /** Where the value came from: "OPD visit, 12 May 2026", "Nurse observation". */
  source: string;
}

export interface LabRecord {
  id: string;
  patientId: string;
  date: string; // ISO
  test: string; // "HbA1c", "FBS", "Hb", "Creatinine", "TSH"
  value: number;
  unit: string;
  source: string;
}

export type Speaker = "doctor" | "patient" | "unclear" | "side";

export interface TranscriptLine {
  idx: number; // 0-based, stable; note items cite these
  text: string;
  speaker: Speaker;
  /** 0..1. Below 0.8 is shown in amber. */
  confidence: number;
  at: number; // epoch ms
  /** Per-word confidence when known (demo scenarios, or computed). Words below 0.8 show in amber. */
  words?: { w: string; conf: number; alts?: string[] }[];
}

/** One line of the note, with the transcript lines that support it. */
export interface NoteItem {
  text: string;
  sources: number[];
  /** Previous value when a later statement changed this fact. */
  changedFrom?: string;
}

export type NoteFieldKey =
  | "chiefComplaint"
  | "symptoms"
  | "history"
  | "examination"
  | "diagnosis"
  | "plan"
  | "followUp";

export type NoteFields = Record<NoteFieldKey, NoteItem[]>;

export type FlagKind =
  | "soundalike"
  | "dose-missing"
  | "dose-unusual"
  | "unit-missing"
  | "frequency-missing"
  | "unknown-drug"
  | "allergy";

export interface Flag {
  kind: FlagKind;
  message: string;
  /** For sound-alikes: the names the clinician must choose between. */
  options?: string[];
  /** Set once the clinician has answered it. */
  resolved?: boolean;
}

export type MedicineStatus = "draft" | "confirmed" | "removed";

export interface Medicine {
  id: string;
  /** Exactly what was heard, before any lexicon matching. */
  nameAsSpoken: string;
  /** Lexicon name, or nameAsSpoken when the drug is not in the lexicon. */
  name: string;
  dose?: number;
  unit?: string;
  frequency?: string; // "twice daily"
  duration?: string; // "5 days"
  instructions?: string; // "after food"
  sources: number[];
  flags: Flag[];
  status: MedicineStatus;
}

export type EncounterStatus = "recording" | "processing" | "review" | "approved";

export interface FieldChange {
  field: string;
  oldValue: string;
  newValue: string;
  at: string;
}

export interface Encounter {
  id: string;
  patientId: string;
  date: string; // ISO
  status: EncounterStatus;
  doctor: string;
  transcript: TranscriptLine[];
  note: NoteFields;
  medicines: Medicine[];
  /** One line for the history timeline. */
  summary?: string;
  /** "simulated" or the LLM model id that structured the note. */
  model?: string;
  approvedAt?: string;
  changes?: FieldChange[];
  /** Things heard but deliberately left out, e.g. medicines with no source line. */
  notHeard?: string[];
}

export interface AuditEntry {
  id?: number;
  at: string; // ISO
  actor: string;
  role: Role;
  action: string; // "vitals.save", "medicine.confirm", "encounter.approve", ...
  patientId?: string;
  resourceId?: string;
  detail: string;
  oldValue?: string;
  newValue?: string;
  /** How the clinician confirmed: spoken or tapped. */
  confirmedBy?: "voice" | "tap";
}

/** Proof that a clinician confirmed. Required by every clinical write. */
export interface Confirmation {
  by: "voice" | "tap";
  at: string;
}

export const EMPTY_NOTE: NoteFields = {
  chiefComplaint: [],
  symptoms: [],
  history: [],
  examination: [],
  diagnosis: [],
  plan: [],
  followUp: [],
};

export const NOTE_FIELD_LABELS: Record<NoteFieldKey, string> = {
  chiefComplaint: "Chief complaint",
  symptoms: "Symptoms",
  history: "History",
  examination: "Examination",
  diagnosis: "Diagnosis, as stated",
  plan: "Plan",
  followUp: "Follow-up",
};

export const NOTE_FIELD_ORDER: NoteFieldKey[] = [
  "chiefComplaint",
  "symptoms",
  "history",
  "examination",
  "diagnosis",
  "plan",
  "followUp",
];

/** A clinical write made while offline, waiting to reach the server. */
export interface SyncItem {
  seq?: number;
  entity: "vitals" | "encounter";
  entityId: string;
  patientId: string;
  /** Short description for the queue list: "Vitals: SpO2 96%". */
  label: string;
  createdAt: string;
  status: "pending" | "synced" | "conflict";
  /** When status is "conflict": what the server already had. */
  serverLabel?: string;
  serverBy?: string;
  /** Written while the device was offline. */
  offline?: boolean;
}
