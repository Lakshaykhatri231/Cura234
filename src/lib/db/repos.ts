// Every write of clinical data goes through here. Each write is one IndexedDB
// transaction: the record, a sync-queue row and an audit row commit together, and the
// UI only says "Saved" after that. Clinical writes are refused without a Confirmation.
import { db } from "./dexie";
import type { AuditEntry, Confirmation, Encounter, Medication, Method, Observation, Patient, SyncItem, User, VitalReading, VitalsRecord } from "@/types";
import { approvalBlock, can } from "@/lib/safety/policy";
import { uid } from "@/lib/text";
import { formatReading } from "@/lib/vitals/parse";

function must(c: Confirmation | undefined): asserts c is Confirmation {
  if (!c) throw new Error("Refused: clinical data needs an explicit confirmation.");
}

type AuditInput = Pick<AuditEntry, "action" | "field" | "oldValue" | "newValue" | "method" | "status"> & { patient?: Pick<Patient, "id" | "name"> | null };

function auditRow(actor: User, a: AuditInput): AuditEntry {
  return {
    at: new Date().toISOString(),
    userId: actor.id, userName: actor.name, role: actor.role,
    patientId: a.patient?.id ?? "", patientName: a.patient?.name ?? "",
    action: a.action, field: a.field, oldValue: a.oldValue, newValue: a.newValue, method: a.method, status: a.status,
  };
}
function queueRow(entity: SyncItem["entity"], entityId: string, patientId: string, baseVersion: number): SyncItem {
  return { entity, entityId, op: "put", createdAt: new Date().toISOString(), status: "pending", baseVersion, patientId };
}

/** Events that are not writes (awaiting, cancelled, refused) still go on the audit trail. */
export async function logEvent(actor: User, a: AuditInput): Promise<void> {
  await db.audit.add(auditRow(actor, a));
}

export function medText(m: Pick<Medication, "brand" | "strength" | "frequency" | "duration">): string {
  return [m.brand, m.strength, m.frequency, m.duration && `× ${m.duration}`].filter(Boolean).join(" ");
}
export function vitalsText(readings: VitalReading[]): string {
  return readings.map((r) => `${r.kind} ${formatReading(r)}`).join(", ");
}

export async function saveVitals(patient: Patient, readings: VitalReading[], c: Confirmation): Promise<VitalsRecord> {
  must(c);
  if (!can(c.by.role, "record_vitals")) throw new Error("Refused: role cannot record vitals.");
  const rec: VitalsRecord = {
    id: uid("VIT"), patientId: patient.id, at: c.at, by: c.by.name, role: c.by.role,
    readings, status: "confirmed", method: c.method, version: 1, origin: "device",
  };
  await db.transaction("rw", [db.vitals, db.syncQueue, db.audit], async () => {
    await db.vitals.put(rec);
    await db.syncQueue.add(queueRow("vitals", rec.id, patient.id, 0));
    await db.audit.add(auditRow(c.by, { patient, action: "Vitals recorded", field: "vitals", oldValue: "", newValue: vitalsText(readings), method: c.method, status: "confirmed" }));
  });
  return rec;
}

export async function removeVitals(id: string, actor: User, patient: Patient, method: Method = "voice"): Promise<void> {
  await db.transaction("rw", [db.vitals, db.syncQueue, db.audit], async () => {
    const rec = await db.vitals.get(id);
    await db.vitals.delete(id);
    await db.syncQueue.where("entityId").equals(id).delete();
    await db.audit.add(auditRow(actor, { patient, action: "Undo: vitals", field: "vitals", oldValue: rec ? vitalsText(rec.readings) : "", newValue: "", method, status: "reverted" }));
  });
}

export async function saveObservation(patient: Patient, kind: Observation["kind"], text: string, c: Confirmation): Promise<Observation> {
  must(c);
  if (kind === "med_given" && !can(c.by.role, "record_med_given")) throw new Error("Refused: only a nurse records doses given.");
  const rec: Observation = { id: uid("OBS"), patientId: patient.id, at: c.at, by: c.by.name, kind, text, method: c.method };
  await db.transaction("rw", [db.observations, db.syncQueue, db.audit], async () => {
    await db.observations.put(rec);
    await db.syncQueue.add(queueRow("observations", rec.id, patient.id, 0));
    await db.audit.add(auditRow(c.by, { patient, action: kind === "med_given" ? "Medication given" : "Observation recorded", field: kind, oldValue: "", newValue: text, method: c.method, status: "confirmed" }));
  });
  return rec;
}

export async function removeObservation(id: string, actor: User, patient: Patient, method: Method = "voice"): Promise<void> {
  await db.transaction("rw", [db.observations, db.syncQueue, db.audit], async () => {
    const rec = await db.observations.get(id);
    await db.observations.delete(id);
    await db.syncQueue.where("entityId").equals(id).delete();
    await db.audit.add(auditRow(actor, { patient, action: "Undo: observation", field: "observation", oldValue: rec?.text ?? "", newValue: "", method, status: "reverted" }));
  });
}

/**
 * Autosaves the live transcript and the unapproved draft so nothing spoken is lost.
 * A draft is not a clinical record yet: it becomes one only through approveEncounter().
 */
export async function saveDraft(enc: Encounter): Promise<void> {
  const stored = await db.encounters.get(enc.id);
  if (stored && stored.status !== "draft") throw new Error("Refused: approved records are read-only.");
  if (enc.note) enc.medications = enc.note.medications;
  await db.encounters.put({ ...enc, status: "draft" });
}

/** A confirmed change to a draft note or prescription (voice edit, add, remove, follow-up ...). */
export async function changeDraft(
  encId: string,
  mutate: (enc: Encounter) => void,
  c: Confirmation,
  a: Pick<AuditInput, "action" | "field" | "oldValue" | "newValue">,
  patient: Patient,
): Promise<Encounter> {
  must(c);
  if (!can(c.by.role, "edit_rx")) throw new Error("Refused: only a doctor edits the prescription.");
  return db.transaction("rw", [db.encounters, db.syncQueue, db.audit], async () => {
    const enc = await db.encounters.get(encId);
    if (!enc) throw new Error("Encounter not found.");
    if (enc.status !== "draft") throw new Error("Refused: approved records are read-only.");
    mutate(enc);
    if (enc.note) enc.medications = enc.note.medications;
    if (a.oldValue && a.newValue) enc.changeLog = [...(enc.changeLog ?? []), { field: a.field, old: a.oldValue, new: a.newValue, at: c.at }];
    await db.encounters.put(enc);
    await db.audit.add(auditRow(c.by, { ...a, patient, method: c.method, status: "confirmed" }));
    return enc;
  });
}

/** Undo for a confirmed draft change: puts the earlier draft back and logs it. */
export async function restoreDraft(before: Encounter, actor: User, patient: Patient, what: string, method: Method = "voice"): Promise<void> {
  await db.transaction("rw", [db.encounters, db.audit], async () => {
    const now = await db.encounters.get(before.id);
    if (!now || now.status !== "draft") throw new Error("Refused: approved records cannot be undone.");
    await db.encounters.put(before);
    await db.audit.add(auditRow(actor, { patient, action: `Undo: ${what}`, field: "prescription", oldValue: "", newValue: "", method, status: "reverted" }));
  });
}

export async function approveEncounter(encId: string, c: Confirmation, patient: Patient): Promise<Encounter> {
  must(c);
  if (!can(c.by.role, "approve_rx")) throw new Error("Refused: only a doctor can approve prescriptions.");
  return db.transaction("rw", [db.encounters, db.syncQueue, db.audit], async () => {
    const enc = await db.encounters.get(encId);
    if (!enc) throw new Error("Encounter not found.");
    if (enc.status !== "draft") throw new Error("Refused: already approved.");
    const block = approvalBlock(enc.medications);
    if (block) throw new Error(`Refused: ${block}.`);
    enc.status = "approved";
    enc.approvedAt = c.at;
    enc.approvedBy = c.by.name;
    if (enc.note) {
      enc.chiefComplaint = enc.note.chiefComplaint.map((x) => x.text);
      enc.diagnosisAsStated = enc.note.diagnosisAsStated.map((x) => x.text);
      enc.vitals = enc.note.vitals.map(({ kind, value, unit }) => ({ kind, value, unit }));
    }
    await db.encounters.put(enc);
    await db.syncQueue.add(queueRow("encounters", enc.id, patient.id, enc.version - 1));
    await db.audit.add(auditRow(c.by, { patient, action: "Prescription approved", field: "prescription", oldValue: "draft", newValue: `approved v${enc.version} · ${enc.medications.length} medicines`, method: c.method, status: "confirmed" }));
    return enc;
  });
}

/** Approved records are immutable. Revising makes version n+1 as a new draft. */
export async function reviseEncounter(encId: string, c: Confirmation, patient: Patient): Promise<Encounter> {
  must(c);
  if (!can(c.by.role, "approve_rx")) throw new Error("Refused: only a doctor can revise prescriptions.");
  return db.transaction("rw", [db.encounters, db.audit], async () => {
    const old = await db.encounters.get(encId);
    if (!old || old.status !== "approved") throw new Error("Only an approved prescription can be revised.");
    const version = old.version + 1;
    const next: Encounter = {
      ...structuredClone(old),
      id: `${old.id.replace(/-v\d+$/, "")}-v${version}`,
      version, status: "draft", approvedAt: undefined, approvedBy: undefined,
    };
    if (next.note) next.note.encounterId = next.id;
    await db.encounters.put({ ...old, status: "revised" });
    await db.encounters.put(next);
    await db.audit.add(auditRow(c.by, { patient, action: "Prescription revised", field: "prescription", oldValue: `v${old.version} approved`, newValue: `v${version} draft`, method: c.method, status: "confirmed" }));
    return next;
  });
}

/** Sync conflict on vitals: both sets are kept as separate entries. Nothing is overwritten. */
export async function keepBoth(item: SyncItem, actor: User, patient: Patient | undefined): Promise<void> {
  await db.transaction("rw", [db.vitals, db.syncQueue, db.audit], async () => {
    if (item.server) await db.vitals.put(item.server);
    await db.syncQueue.update(item.seq!, { status: "synced" });
    await db.audit.add(auditRow(actor, { patient, action: "Sync conflict resolved", field: "vitals", oldValue: "conflict", newValue: "kept both entries", method: "touch", status: "synced" }));
  });
}

export async function addDictTerm(user: User, term: string): Promise<void> {
  const t = term.trim();
  if (t) await db.dictionary.put({ id: `${user.id}:${t.toLowerCase()}`, userId: user.id, term: t });
}
export async function removeDictTerm(id: string): Promise<void> {
  await db.dictionary.delete(id);
}

export async function addWalkIn(): Promise<Patient> {
  const all = await db.patients.toArray();
  const token = Math.max(0, ...all.map((p) => p.token ?? 0)) + 1;
  const p: Patient = {
    id: `CUR-${4000 + token}`, name: `Walk-in patient ${token}`, age: 40, sex: "M", setting: "opd", token,
    reason: "Walk-in", langPref: "hinglish", conditions: [], currentMeds: [], allergies: [],
  };
  await db.patients.put(p);
  return p;
}
