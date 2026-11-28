// The only place clinical data is written. Every write that the safety rules
// cover takes a Confirmation, so unconfirmed data cannot be saved by mistake,
// and every write adds an audit entry.

import { db } from "@/lib/db/dexie";
import { levenshtein, normalise, uid } from "@/lib/text";
import type { ParsedVitals } from "@/lib/vitals/parse";
import { vitalsReadBack } from "@/lib/vitals/parse";
import { readBack } from "@/lib/safety/policy";
import { EMPTY_NOTE, type AuditEntry, type Confirmation, type Encounter, type Medicine, type Patient, type Role, type VitalRecord } from "@/types";

export interface Actor {
  name: string;
  role: Role;
}

export async function audit(actor: Actor, entry: Omit<AuditEntry, "at" | "actor" | "role" | "id">) {
  await db.audit.add({ ...entry, at: new Date().toISOString(), actor: actor.name, role: actor.role });
}

/** Patients whose name matches what was said. Tolerates small recognition slips. */
export async function findPatients(spoken: string): Promise<Patient[]> {
  const q = normalise(spoken)
    .replace(/\b(patient|mr|mrs|ms|shri|shrimati|ji|ka record|ki file|ka|ki|ko)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!q) return [];
  const all = await db.patients.toArray();
  const byId = all.filter((p) => normalise(p.id) === q || p.id.toLowerCase().replace("p-", "") === q.replace(/\D/g, ""));
  if (byId.length && /\d{4}/.test(q)) return byId;

  const qTokens = q.split(" ");
  const score = (p: Patient): number => {
    const names = [normalise(p.name), p.nameHi ? normalise(p.nameHi) : ""].filter(Boolean);
    let best = 0;
    for (const name of names) {
      const nTokens = name.split(" ");
      const matched = qTokens.filter((qt) => nTokens.some((nt) => nt === qt || (qt.length > 3 && levenshtein(nt, qt) <= 1))).length;
      // Every spoken token must match, and at least half of the name.
      if (matched === qTokens.length) best = Math.max(best, matched / nTokens.length);
    }
    return best;
  };
  const scored = all.map((p) => ({ p, s: score(p) })).filter((x) => x.s >= 0.5);
  const top = Math.max(0, ...scored.map((x) => x.s));
  return scored.filter((x) => x.s === top).map((x) => x.p);
}

export async function todaysPatients(): Promise<Patient[]> {
  const all = await db.patients.toArray();
  return all.filter((p) => p.todaySlot).sort((a, b) => a.todaySlot!.localeCompare(b.todaySlot!));
}

export async function latestVitals(patientId: string): Promise<VitalRecord | undefined> {
  const rows = await db.vitals.where("patientId").equals(patientId).sortBy("date");
  return rows[rows.length - 1];
}

/** Saves confirmed vitals. Throws without a confirmation. */
export async function saveVitals(patient: Patient, v: ParsedVitals, actor: Actor, confirmation: Confirmation): Promise<VitalRecord> {
  if (!confirmation) throw new Error("Vitals cannot be saved without confirmation");
  const now = new Date().toISOString();
  const record: VitalRecord = {
    id: uid("v"),
    patientId: patient.id,
    date: now,
    systolic: v.systolic,
    diastolic: v.diastolic,
    pulse: v.pulse,
    tempF: v.tempF,
    spo2: v.spo2,
    weightKg: v.weightKg,
    respRate: v.respRate,
    recordedBy: actor.name,
    source: "Nurse observation, today",
  };
  await db.vitals.add(record);
  await audit(actor, {
    action: "vitals.save",
    patientId: patient.id,
    resourceId: record.id,
    detail: `Vitals saved for ${patient.name}`,
    newValue: vitalsReadBack(v),
    confirmedBy: confirmation.by,
  });
  return record;
}

export async function startEncounter(patient: Patient, actor: Actor): Promise<Encounter> {
  const enc: Encounter = {
    id: uid("E"),
    patientId: patient.id,
    date: new Date().toISOString(),
    status: "recording",
    doctor: actor.name,
    transcript: [],
    note: { ...EMPTY_NOTE },
    medicines: [],
    changes: [],
    notHeard: [],
  };
  await db.encounters.add(enc);
  await audit(actor, { action: "encounter.start", patientId: patient.id, resourceId: enc.id, detail: `Consultation started for ${patient.name}` });
  return enc;
}

/**
 * Autosaves a draft so nothing is lost if the tab closes. A draft is not a
 * saved record: medicines in it stay "draft" until confirmed one by one.
 * Approved encounters are read-only and are refused here.
 */
export async function saveDraft(enc: Encounter): Promise<void> {
  const stored = await db.encounters.get(enc.id);
  if (stored?.status === "approved") throw new Error("Approved records are read-only");
  await db.encounters.put(enc);
}

export async function confirmMedicine(enc: Encounter, med: Medicine, actor: Actor, confirmation: Confirmation): Promise<Encounter> {
  if (!confirmation) throw new Error("A medicine cannot be saved without confirmation");
  const next: Encounter = {
    ...enc,
    medicines: enc.medicines.map((m) => (m.id === med.id ? { ...m, status: "confirmed" } : m)),
  };
  await saveDraft(next);
  await audit(actor, {
    action: "medicine.confirm",
    patientId: enc.patientId,
    resourceId: enc.id,
    detail: `Medicine confirmed after read-back`,
    newValue: readBack(med),
    confirmedBy: confirmation.by,
  });
  return next;
}

/** Locks the record. Medicines still unconfirmed are left out, never saved. */
export async function approveEncounter(enc: Encounter, actor: Actor, confirmation: Confirmation): Promise<Encounter> {
  if (!confirmation) throw new Error("A record cannot be approved without confirmation");
  const leftOut = enc.medicines.filter((m) => m.status === "draft");
  const kept = enc.medicines.filter((m) => m.status === "confirmed");
  const chief = enc.note.chiefComplaint[0]?.text;
  const dx = enc.note.diagnosis[0]?.text;
  const summary = [chief, dx, kept.length ? kept.map((m) => m.name).join(", ") : ""].filter(Boolean).join("; ") || "Consultation";
  const next: Encounter = {
    ...enc,
    status: "approved",
    approvedAt: new Date().toISOString(),
    summary,
    medicines: enc.medicines.map((m) => (m.status === "draft" ? { ...m, status: "removed" } : m)),
  };
  await db.encounters.put(next);
  await audit(actor, {
    action: "encounter.approve",
    patientId: enc.patientId,
    resourceId: enc.id,
    detail: `Record approved with ${kept.length} medicine${kept.length === 1 ? "" : "s"}${leftOut.length ? `; ${leftOut.length} unconfirmed left out` : ""}`,
    newValue: summary,
    confirmedBy: confirmation.by,
  });
  return next;
}
