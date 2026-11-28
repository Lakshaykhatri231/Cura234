// IndexedDB schema (Dexie). Never edit an existing version(n) block: add version(n+1),
// because teammates' and judges' browsers already hold the old schema (CLAUDE.md 4.2).
import Dexie, { type Table } from "dexie";
import type { AuditEntry, DictTerm, Encounter, Observation, Patient, Report, SyncItem, VitalsRecord } from "@/types";
import { ENCOUNTERS, PATIENTS, REPORTS, SEED_VERSION, wardVitals } from "@/data/seed";

export class CuraDB extends Dexie {
  patients!: Table<Patient, string>;
  encounters!: Table<Encounter, string>;
  vitals!: Table<VitalsRecord, string>;
  observations!: Table<Observation, string>;
  reports!: Table<Report, string>;
  dictionary!: Table<DictTerm, string>;
  syncQueue!: Table<SyncItem, number>;
  audit!: Table<AuditEntry, number>;
  meta!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super("cura-clinic");
    this.version(1).stores({
      patients: "id, name, bed, ward",
      encounters: "id, patientId, date, status",
      vitals: "id, patientId, at",
      observations: "id, patientId, at",
      reports: "id, patientId, date, type",
      dictionary: "id, userId, term",
      syncQueue: "++seq, entity, entityId, status, createdAt",
      audit: "++seq, at, userId, patientId, action",
      meta: "key",
    });
  }
}

export const db = new CuraDB();

let seeding: Promise<void> | null = null;

/** Loads the synthetic patients once per browser (and again when SEED_VERSION changes). */
export function ensureSeeded(): Promise<void> {
  if (typeof indexedDB === "undefined") return Promise.resolve();
  seeding ??= (async () => {
    const current = await db.meta.get("seedVersion");
    if (current?.value === SEED_VERSION) return;
    await db.transaction("rw", [db.patients, db.encounters, db.reports, db.vitals, db.meta], async () => {
      await db.patients.bulkPut(PATIENTS);
      await db.encounters.bulkPut(ENCOUNTERS);
      await db.reports.bulkPut(REPORTS);
      await db.vitals.bulkPut(wardVitals());
      await db.meta.put({ key: "seedVersion", value: SEED_VERSION });
    });
  })();
  return seeding;
}

/** Dev panel: wipe everything on this device and start from the seed again. */
export async function resetDatabase(): Promise<void> {
  db.close();
  await Dexie.delete("cura-clinic");
}
