export type Sex = 'M' | 'F' | 'O';
export type Lang = 'en' | 'hi' | 'hinglish';
export type Speaker = 'doctor' | 'patient';
export type Source = 'consultation' | 'records' | 'review' | 'missing';

export interface Doctor {
  name: string;
  short: string;
  qualification: string;
  registration: string;
  clinic: string;
  address: string;
  phone: string;
}

export interface Allergy {
  substance: string;
  reaction: string;
}

export interface CurrentMedicine {
  name: string;
  dose: string;
  frequency: string;
  since?: string;
}

export interface VitalReading {
  id: string;
  date: string;
  bp?: [number, number];
  pulse?: number;
  temp?: number;
  spo2?: number;
  weight?: number;
  sugar?: number;
  source: string;
}

export interface LabResult {
  id: string;
  date: string;
  test: string;
  value: number;
  unit: string;
  range: string;
  flag?: 'high' | 'low';
  source: string;
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  sex: Sex;
  phone: string;
  bloodGroup?: string;
  city: string;
  language: Lang;
  conditions: string[];
  allergies: Allergy[];
  medicines: CurrentMedicine[];
  vitals: VitalReading[];
  labs: LabResult[];
  createdAt: string;
}

export interface TranscriptLine {
  id: string;
  speaker: Speaker;
  text: string;
  at: number;
  edited?: boolean;
}

export type FactKind = 'symptom' | 'vital' | 'exam' | 'assessment' | 'medicine' | 'test' | 'advice' | 'followup';

export interface Fact {
  id: string;
  kind: FactKind;
  label: string;
  detail?: string;
  lineId: string;
  negative?: boolean;
}

export interface NoteLine {
  id: string;
  text: string;
  source: Source;
  hint?: string;
  edited?: boolean;
}

export type NoteKey = 'cc' | 'hpi' | 'past' | 'exam' | 'assessment' | 'plan' | 'advice' | 'followup';

export interface NoteSection {
  key: NoteKey;
  title: string;
  lines: NoteLine[];
}

export interface RxItem {
  id: string;
  form: string;
  name: string;
  generic?: string;
  dose: string;
  frequency: string;
  duration: string;
  instructions: string;
  allergy?: { substance: string; reason: string };
  override?: string;
}

export interface RxDraft {
  diagnosis: string;
  items: RxItem[];
  tests: string[];
  advice: string[];
  followUp: string;
  createdAt: string;
}

export type ConsultStatus = 'live' | 'notes' | 'rx' | 'approved';

export interface Consultation {
  id: string;
  patientId: string;
  status: ConsultStatus;
  language: Lang;
  startedAt: string;
  endedAt?: string;
  reason?: string;
  summary?: string;
  transcript: TranscriptLine[];
  notes?: NoteSection[];
  rx?: RxDraft;
  prescriptionId?: string;
  demo?: boolean;
}

export interface Prescription {
  id: string;
  consultationId: string;
  patientId: string;
  approvedAt: string;
  diagnosis: string;
  items: RxItem[];
  tests: string[];
  advice: string[];
  followUp: string;
  acknowledgement: string;
}
