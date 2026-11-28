import Dexie, { type Table } from "dexie";
import { buildSeed, SEED_VERSION } from "@/data/seed";
import type { AuditEntry, Encounter, LabRecord, Patient, SyncItem, VitalRecord } from "@/types";

// Schema rule (CLAUDE.md 4.2): never edit an existing version(n) block.
// Add a new version(n + 1) block instead; browsers already hold the old one.
class CuraDB extends Dexie {
  patients!: Table<Patient, string>;
  vitals!: Table<VitalRecord, string>;
  labs!: Table<LabRecord, string>;
  encounters!: Table<Encounter, string>;
  audit!: Table<AuditEntry, number>;
  meta!: Table<{ key: string; value: string }, string>;
  syncQueue!: Table<SyncItem, number>;

  constructor() {
    super("cura");
    this.version(1).stores({
      patients: "id, name",
      vitals: "id, patientId, date",
      labs: "id, patientId, date, test",
      encounters: "id, patientId, date, status",
      audit: "++id, at, patientId, action",
      meta: "key",
    });
    // v2: writes waiting to reach the (simulated) server.
    this.version(2).stores({
      syncQueue: "++seq, status, entity, patientId",
    });
  }
}

export const db = new CuraDB();

let seeding: Promise<void> | null = null;

/** Loads the demo patients on first run. Safe to call from every screen. */
export function ensureSeeded(): Promise<void> {
  if (!seeding) {
    seeding = (async () => {
      const mark = await db.meta.get("seed");
      if (mark?.value === SEED_VERSION) return;
      await loadSeed();
    })();
  }
  return seeding;
}

async function loadSeed() {
  const seed = buildSeed();
  await db.transaction("rw", [db.patients, db.vitals, db.labs, db.encounters, db.meta], async () => {
    await db.patients.bulkPut(seed.patients);
    await db.vitals.bulkPut(seed.vitals);
    await db.labs.bulkPut(seed.labs);
    await db.encounters.bulkPut(seed.encounters);
    await db.meta.put({ key: "seed", value: SEED_VERSION });
  });
}

/** Wipes everything and reloads the demo data. For rehearsing the demo. */
export async function resetDemoData() {
  await db.transaction("rw", [db.patients, db.vitals, db.labs, db.encounters, db.audit, db.meta, db.syncQueue], async () => {
    await Promise.all([db.patients.clear(), db.vitals.clear(), db.labs.clear(), db.encounters.clear(), db.audit.clear(), db.meta.clear(), db.syncQueue.clear()]);
  });
  await loadSeed();
}
