// Sync queue processor against a SIMULATED server (there is no real backend in this
// prototype). Latency is artificial and one conflict can be seeded for the demo.
// A conflict never overwrites: both versions are kept until a person decides.
import { db } from "./dexie";
import type { VitalsRecord } from "@/types";

let running = false;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Arms one conflict: the next vitals set to sync will collide with a server copy. */
export async function seedConflict(): Promise<void> {
  await db.meta.put({ key: "seedConflict", value: true });
}

function serverCopy(patientId: string): VitalsRecord {
  const at = new Date();
  at.setHours(14, 0, 0, 0);
  if (at.getTime() > Date.now()) at.setDate(at.getDate() - 1);
  return {
    id: `VIT-SRV-${at.getTime().toString(36)}`,
    patientId, at: at.toISOString(), by: "Nurse Kavita Joshi", role: "nurse",
    readings: [
      { kind: "BP", value: "128/84", unit: "mmHg" },
      { kind: "Pulse", value: "80", unit: "/min" },
      { kind: "SpO2", value: "97", unit: "%" },
    ],
    status: "confirmed", method: "touch", version: 1, origin: "server",
  };
}

/** Pushes pending rows in order. Returns how many conflicts it found. */
export async function processQueue(isOffline: () => boolean): Promise<number> {
  if (running || isOffline()) return 0;
  running = true;
  let conflicts = 0;
  try {
    const pending = await db.syncQueue.where("status").equals("pending").sortBy("seq");
    for (const item of pending) {
      if (isOffline()) break;
      await sleep(300 + Math.random() * 600);
      const armed = (await db.meta.get("seedConflict"))?.value === true;
      if (armed && item.entity === "vitals") {
        await db.meta.put({ key: "seedConflict", value: false });
        await db.syncQueue.update(item.seq!, { status: "conflict", server: serverCopy(item.patientId) });
        conflicts++;
      } else {
        await db.syncQueue.update(item.seq!, { status: "synced" });
      }
    }
  } finally {
    running = false;
  }
  return conflicts;
}
