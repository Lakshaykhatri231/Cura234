import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Consultation, Lang, NoteKey, NoteLine, Patient, Prescription, RxDraft, RxItem, Sex, TranscriptLine } from './types';
import { DOCTOR, seedPatients, seedRecords } from './seed';
import { buildNotes, buildRx } from './clinical';

interface NewPatient { name: string; age: number; sex: Sex; phone: string; city: string; conditions: string[]; allergies: { substance: string; reaction: string }[]; medicines: { name: string; dose: string; frequency: string }[]; language: Lang }

interface State {
  version: number;
  patients: Patient[];
  consultations: Consultation[];
  prescriptions: Prescription[];
  addPatient: (p: NewPatient) => string;
  startConsultation: (patientId: string, language?: Lang) => string;
  patchConsultation: (id: string, patch: Partial<Consultation>) => void;
  addLine: (id: string, line: TranscriptLine) => void;
  updateLine: (id: string, lineId: string, patch: Partial<TranscriptLine>) => void;
  removeLine: (id: string, lineId: string) => void;
  endConsultation: (id: string) => void;
  updateNoteLine: (id: string, key: NoteKey, lineId: string, text: string) => void;
  patchNoteLine: (id: string, key: NoteKey, lineId: string, patch: Partial<NoteLine>) => void;
  addNoteLine: (id: string, key: NoteKey) => void;
  removeNoteLine: (id: string, key: NoteKey, lineId: string) => void;
  generateRx: (id: string) => void;
  patchRx: (id: string, patch: Partial<RxDraft>) => void;
  patchRxItem: (id: string, itemId: string, patch: Partial<RxItem>) => void;
  addRxItem: (id: string) => void;
  removeRxItem: (id: string, itemId: string) => void;
  approve: (id: string, acknowledgement: string) => string | null;
  reset: () => void;
}

const nextId = (prefix: string, ids: string[], start: number) =>
  `${prefix}-${Math.max(start, ...ids.map((i) => Number(i.split('-')[1]) || 0)) + 1}`;

function fresh() {
  const patients = seedPatients();
  return { patients, ...seedRecords(patients) };
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const mapC = (id: string, fn: (c: Consultation) => Consultation) =>
        set((s) => ({ consultations: s.consultations.map((c) => (c.id === id ? fn(c) : c)) }));
      const mapNotes = (id: string, key: NoteKey, fn: (lines: NoteLine[]) => NoteLine[]) =>
        mapC(id, (c) => ({ ...c, notes: c.notes?.map((s) => (s.key === key ? { ...s, lines: fn(s.lines) } : s)) }));
      const mapRx = (id: string, fn: (rx: RxDraft) => RxDraft) => mapC(id, (c) => (c.rx ? { ...c, rx: fn(c.rx) } : c));

      return {
        version: 1,
        ...fresh(),
        addPatient: (p) => {
          const id = nextId('CUR', get().patients.map((x) => x.id), 1110);
          const patient: Patient = { id, ...p, vitals: [], labs: [], createdAt: new Date().toISOString() };
          set((s) => ({ patients: [patient, ...s.patients] }));
          return id;
        },
        startConsultation: (patientId, language) => {
          const s = get();
          const id = nextId('CON', s.consultations.map((c) => c.id), 2001);
          const p = s.patients.find((x) => x.id === patientId);
          const c: Consultation = { id, patientId, status: 'live', language: language ?? p?.language ?? 'hinglish', startedAt: new Date().toISOString(), transcript: [] };
          set({ consultations: [...s.consultations, c] });
          return id;
        },
        patchConsultation: (id, patch) => mapC(id, (c) => ({ ...c, ...patch })),
        addLine: (id, line) => mapC(id, (c) => ({ ...c, transcript: [...c.transcript, line] })),
        updateLine: (id, lineId, patch) => mapC(id, (c) => ({ ...c, transcript: c.transcript.map((l) => (l.id === lineId ? { ...l, ...patch } : l)) })),
        removeLine: (id, lineId) => mapC(id, (c) => ({ ...c, transcript: c.transcript.filter((l) => l.id !== lineId) })),
        endConsultation: (id) => {
          const c = get().consultations.find((x) => x.id === id);
          const p = c && get().patients.find((x) => x.id === c.patientId);
          if (!c || !p) return;
          const notes = buildNotes(c, p);
          const cc = notes[0].lines[0];
          mapC(id, (x) => ({ ...x, status: 'notes', endedAt: new Date().toISOString(), notes, reason: cc.source === 'missing' ? 'Consultation' : cc.text.replace(/\.$/, '') }));
        },
        updateNoteLine: (id, key, lineId, text) =>
          mapNotes(id, key, (lines) => lines.map((l) => (l.id === lineId ? { ...l, text, edited: true, source: l.source === 'missing' && text.trim() ? 'consultation' : l.source, hint: l.source === 'missing' && text.trim() ? undefined : l.hint } : l))),
        patchNoteLine: (id, key, lineId, patch) => mapNotes(id, key, (lines) => lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l))),
        addNoteLine: (id, key) => mapNotes(id, key, (lines) => [...lines, { id: `n${Date.now().toString(36)}`, text: '', source: 'consultation', edited: true }]),
        removeNoteLine: (id, key, lineId) => mapNotes(id, key, (lines) => lines.filter((l) => l.id !== lineId)),
        generateRx: (id) => {
          const c = get().consultations.find((x) => x.id === id);
          const p = c && get().patients.find((x) => x.id === c.patientId);
          if (!c?.notes || !p) return;
          mapC(id, (x) => ({ ...x, status: 'rx', rx: buildRx(c.notes!, p) }));
        },
        patchRx: (id, patch) => mapRx(id, (rx) => ({ ...rx, ...patch })),
        patchRxItem: (id, itemId, patch) => mapRx(id, (rx) => ({ ...rx, items: rx.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) })),
        addRxItem: (id) => mapRx(id, (rx) => ({ ...rx, items: [...rx.items, { id: `rx${Date.now().toString(36)}`, form: 'Tab.', name: '', dose: '', frequency: '', duration: '', instructions: '' }] })),
        removeRxItem: (id, itemId) => mapRx(id, (rx) => ({ ...rx, items: rx.items.filter((i) => i.id !== itemId) })),
        approve: (id, acknowledgement) => {
          const s = get();
          const c = s.consultations.find((x) => x.id === id);
          if (!c?.rx) return null;
          const rxId = nextId('RX', s.prescriptions.map((r) => r.id), 3001);
          const rx: Prescription = {
            id: rxId, consultationId: id, patientId: c.patientId, approvedAt: new Date().toISOString(),
            diagnosis: c.rx.diagnosis, items: c.rx.items.filter((i) => i.name.trim()), tests: c.rx.tests, advice: c.rx.advice, followUp: c.rx.followUp, acknowledgement,
          };
          set({ prescriptions: [...s.prescriptions, rx] });
          mapC(id, (x) => ({ ...x, status: 'approved', prescriptionId: rxId, summary: `${rx.diagnosis || 'Consultation'}. ${rx.items.length} medicine${rx.items.length === 1 ? '' : 's'} prescribed.` }));
          return rxId;
        },
        reset: () => set({ ...fresh() }),
      };
    },
    {
      name: 'cura.demo.v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ version: s.version, patients: s.patients, consultations: s.consultations, prescriptions: s.prescriptions }),
    },
  ),
);

export const DOCTOR_INFO = DOCTOR;

export function usePatient(id?: string) {
  return useStore((s) => s.patients.find((p) => p.id === id));
}
export function useConsultation(id?: string) {
  return useStore((s) => s.consultations.find((c) => c.id === id));
}
